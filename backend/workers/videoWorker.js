const { Worker } = require('bullmq');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ffmpeg = require('fluent-ffmpeg');
const { GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { promisify } = require('util');
const stream = require('stream');
const pipeline = promisify(stream.pipeline);

const { connection } = require('../config/queue');
const r2 = require('../config/r2');
const Video = require('../models/Video');

// Shared logic from videoProcessor
const renditions = [
	{ name: '360p', resolution: '640x360', bitrate: '800k' },
	{ name: '720p', resolution: '1280x720', bitrate: '2500k' },
];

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
					'-preset ultrafast', // Use ultrafast preset to ease CPU load
					'-threads 2',        // Limit ffmpeg to 2 threads per rendition
				])
				.output(path.join(rendDir, 'index.m3u8'))
				.on('end', resolve)
				.on('error', reject)
				.run();
		});
	}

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

const getVideoDuration = (inputPath) =>
	new Promise((resolve, reject) => {
		ffmpeg.ffprobe(inputPath, (err, metadata) => {
			if (err) return reject(err);
			resolve(Math.floor(metadata.format.duration));
		});
	});

console.log('Video worker started... listening for jobs.');

const worker = new Worker('videoProcessing', async (job) => {
    console.log(`[Worker] Started processing video job: ${job.id}`);
    const { videoId, videoKey } = job.data;
    const tmpDir = '/tmp';
    const videoName = crypto.randomBytes(8).toString('hex');
    const localInput = path.join(tmpDir, `${videoName}.mp4`);
    const localOutputDir = path.join(tmpDir, videoName);
    const localThumbnail = path.join(tmpDir, `${videoName}.png`);

    try {
        // Download raw video from R2
        console.log(`[Worker] Downloading ${videoKey} from R2...`);
        const response = await r2.send(
            new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: videoKey })
        );
        await pipeline(response.Body, fs.createWriteStream(localInput));

        // Process HLS
        console.log(`[Worker] Encoding HLS...`);
        await processVideoToHLS(localInput, localOutputDir);
        
        // Generate Thumbnail
        console.log(`[Worker] Generating thumbnail...`);
        await generateThumbnail(localInput, localThumbnail);

        // Upload processed files back to R2
        console.log(`[Worker] Uploading processed files...`);
        await uploadDirectory(localOutputDir, `processed-videos/${videoName}`);
        await r2.send(
            new PutObjectCommand({
                Bucket: process.env.R2_BUCKET_NAME,
                Key: `processed-videos/${videoName}/thumbnail.png`,
                Body: fs.readFileSync(localThumbnail),
                ContentType: 'image/png',
            })
        );

        const duration = await getVideoDuration(localInput);

        // Update database with success
        await Video.findByIdAndUpdate(videoId, {
            status: 'ready',
            video: `processed-videos/${videoName}/index.m3u8`,
            thumbnail: `processed-videos/${videoName}/thumbnail.png`,
            duration,
        });
        
        console.log(`[Worker] Finished processing job: ${job.id}`);
        
    } catch (error) {
        console.error(`[Worker] Error processing job ${job.id}:`, error);
        
        // Mark video as failed
        await Video.findByIdAndUpdate(videoId, { status: 'failed' });
        
        throw error;
    } finally {
        // Cleanup local files
        if (fs.existsSync(localInput)) fs.rmSync(localInput, { force: true });
        if (fs.existsSync(localOutputDir)) fs.rmSync(localOutputDir, { recursive: true, force: true });
        if (fs.existsSync(localThumbnail)) fs.rmSync(localThumbnail, { force: true });
    }
}, { connection });

worker.on('failed', (job, err) => {
    console.error(`Job ${job.id} has failed with ${err.message}`);
});

module.exports = worker;
