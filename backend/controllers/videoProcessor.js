const fs = require('fs');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const { GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { promisify } = require('util');
const stream = require('stream');
const crypto = require('crypto');

const pipeline = promisify(stream.pipeline);
const r2 = require('../config/r2');
const Video = require('../models/Video');

const extractR2Key = (value) => {
	if (!value || typeof value !== 'string') return '';

	// If it's already a key we store (preferred)
	if (value.startsWith('processed-videos/')) return value;

	// If a full URL was stored, extract the object key from the path
	if (value.startsWith('http://') || value.startsWith('https://')) {
		try {
			const u = new URL(value);
			let p = u.pathname.replace(/^\/+/, ''); // remove leading slashes

			// Cloudflare R2 path-style: /<bucket>/<key>
			const bucket = process.env.R2_BUCKET_NAME;
			if (bucket && p.startsWith(`${bucket}/`)) {
				p = p.slice(bucket.length + 1);
			}

			return p;
		} catch {
			// If URL parsing fails, return original string
			return value;
		}
	}

	return value;
};

const streamToString = async (readable) => {
	const chunks = [];
	for await (const chunk of readable) {
		chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
	}
	return Buffer.concat(chunks).toString('utf-8');
};

const contentTypeForKey = (key) => {
	if (key.endsWith('.m3u8')) return 'application/vnd.apple.mpegurl';
	if (key.endsWith('.ts')) return 'video/MP2T';
	if (key.endsWith('.mp4')) return 'video/mp4';
	if (key.endsWith('.png')) return 'image/png';
	if (key.endsWith('.jpg') || key.endsWith('.jpeg')) return 'image/jpeg';
	return 'application/octet-stream';
};

// HLS renditions
const renditions = [
	{ name: '240p', resolution: '426x240', bitrate: '400k' },
	{ name: '360p', resolution: '640x360', bitrate: '800k' },
	{ name: '480p', resolution: '854x480', bitrate: '1200k' },
	{ name: '720p', resolution: '1280x720', bitrate: '2500k' },
	{ name: '1080p', resolution: '1920x1080', bitrate: '5000k' },
];

// Convert video to HLS + return all file paths
const processVideoToHLS = async (inputPath, outputDir) => {
	if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

	for (const r of renditions) {
		const rendDir = path.join(outputDir, r.name);
		fs.mkdirSync(rendDir, { recursive: true });

		await new Promise((resolve, reject) => {
			ffmpeg(inputPath)
				.size(r.resolution)
				.outputOptions([
					`-b:v ${r.bitrate}`,
					'-c:a aac',
					'-ar 48000',
					'-b:a 128k',
					'-hls_time 6',
					'-hls_list_size 0',
					'-hls_flags independent_segments',
				])
				.output(path.join(rendDir, 'index.m3u8'))
				.on('end', resolve)
				.on('error', reject)
				.run();
		});
	}

	// Master playlist
	const masterPlaylist = renditions
		.map(
			(r) =>
				`#EXT-X-STREAM-INF:BANDWIDTH=${parseInt(r.bitrate) * 1000},RESOLUTION=${r.resolution}\n${r.name}/index.m3u8`
		)
		.join('\n');

	const masterPath = path.join(outputDir, 'index.m3u8');
	fs.writeFileSync(masterPath, `#EXTM3U\n${masterPlaylist}`);
	return outputDir;
};

// Generate thumbnail
const generateThumbnail = (inputPath, outputPath) => {
	return new Promise((resolve, reject) => {
		ffmpeg(inputPath)
			.screenshots({
				count: 1,
				folder: path.dirname(outputPath),
				filename: path.basename(outputPath),
				size: '320x180',
			})
			.on('end', resolve)
			.on('error', reject);
	});
};

// Upload directory to R2
const uploadDirectory = async (localDir, r2BaseKey) => {
	const files = fs.readdirSync(localDir);
	for (const file of files) {
		const fullPath = path.join(localDir, file);
		const stat = fs.lstatSync(fullPath);

		if (stat.isDirectory()) {
			await uploadDirectory(fullPath, `${r2BaseKey}/${file}`);
		} else {
			const contentType = file.endsWith('.m3u8')
				? 'application/vnd.apple.mpegurl'
				: file.endsWith('.ts')
					? 'video/MP2T'
					: file.endsWith('.png')
						? 'image/png'
						: 'application/octet-stream';

			await r2.send(
				new PutObjectCommand({
					Bucket: process.env.R2_BUCKET_NAME,
					Key: `${r2BaseKey}/${file}`,
					Body: fs.readFileSync(fullPath),
					ContentType: contentType,
				})
			);
		}
	}
};

// Get duration
const getVideoDuration = (inputPath) =>
	new Promise((resolve, reject) => {
		ffmpeg.ffprobe(inputPath, (err, metadata) => {
			if (err) return reject(err);
			resolve(Math.floor(metadata.format.duration));
		});
	});

const { videoQueue } = require('../config/queue');

// Upload processing controller
exports.processingUpload = async (req, res) => {
	try {
		const { title, owner, video: videoKey, description, tags, category, thumbnail } = req.body;
		if (!videoKey || !owner) return res.status(400).json({ message: 'Video & owner required' });

		// 1. Create the video document with status processing
		const newVideo = await Video.create({
			title: title || 'Untitled',
			owner,
			status: 'processing', // explicitly marking it
			description: description || 'No description',
			tags: tags || [],
			category: category || 'General',
			...(thumbnail && { thumbnail }), // Add custom thumbnail if provided
		});

		// 2. Add job to the queue
		await videoQueue.add('encodeHLS', {
			videoId: newVideo._id,
			videoKey: videoKey,
			customThumbnail: !!thumbnail, // Let worker know we have a custom thumbnail
		});

		// 3. Immediately unblock and return 202 Accepted
		res.status(202).json({ 
			success: true, 
			message: 'Video upload accepted and is processing in the background.',
			video: newVideo 
		});
	} catch (err) {
		console.error('PROCESS VIDEO ERROR:', err);
		res.status(500).json({ message: 'Failed to process video', error: err.message });
	}
};

// Generate signed URL for streaming
exports.getVideoSignedUrls = async (req, res) => {
	try {
		const videoId = req.params.videoId || req.params.id;
		const video = await Video.findById(videoId).populate('owner', 'name dp');
		if (!video) return res.status(404).json({ message: 'Video not found' });
		if (video.status !== 'ready') return res.status(400).json({ message: 'Video is still processing' });

		const videoKey = extractR2Key(video.video); // stored key (or url) in R2
		const thumbnailKey = extractR2Key(video.thumbnail);

		const masterUrl = await getSignedUrl(
			r2,
			new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: videoKey }),
			{ expiresIn: 3600 }
		);

		const thumbUrl = await getSignedUrl(
			r2,
			new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: thumbnailKey }),
			{ expiresIn: 3600 }
		);

		res.json({
			video: { ...video.toObject(), video: masterUrl, thumbnail: thumbUrl },
		});
	} catch (err) {
		console.error(err);
		res.status(500).json({ message: 'Failed to generate signed URLs', error: err.message });
	}
};

// Proxy HLS (playlist + segments) through backend.
// This avoids issues where the master playlist is signed but the segment URLs are not.
exports.proxyHls = async (req, res) => {
	try {
		const { id } = req.params;
		const splat = req.params.splat;

		// 1. MANDATORY CORS HEADERS
		res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
		res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
		res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');

		// Handle the browser's "pre-check" (fixes Status 0)
		if (req.method === 'OPTIONS') {
			return res.sendStatus(204);
		}

		const video = await Video.findById(id);
		if (!video) return res.status(404).json({ message: 'Video not found' });
		if (video.status !== 'ready') return res.status(400).json({ message: 'Video is still processing' });

		// Determine filename
		let fileName = Array.isArray(splat) ? splat.join('/') : splat || 'index.m3u8';
		fileName = fileName.replace(/^\/+/, '');

		// Build the correct Key using the DB path
		const basePath = video.video.substring(0, video.video.lastIndexOf('/') + 1);
		const key = fileName === 'index.m3u8' ? video.video : `${basePath}${fileName}`;

		// Set HLS MIME Types
		if (fileName.endsWith('.m3u8')) {
			res.setHeader('Content-Type', 'application/x-mpegURL');
		} else if (fileName.endsWith('.ts')) {
			res.setHeader('Content-Type', 'video/MP2T');
		}

		const command = new GetObjectCommand({
			Bucket: process.env.R2_BUCKET_NAME,
			Key: key,
		});

		const response = await r2.send(command);
		response.Body.pipe(res);
	} catch (error) {
		console.error('HLS PROXY ERROR:', error);
		if (!res.headersSent) res.status(404).json({ message: 'File not found' });
	}
};