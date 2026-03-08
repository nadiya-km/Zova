// routes/videoRoutes.js
const express = require('express');
const router = express.Router();
const cors = require('cors');
const Video = require('../models/Video');
const auth = require('../middleware/auth');
const r2 = require('../config/r2');
const { GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { getVideoSignedUrls, proxyHls } = require('../controllers/videoProcessor');

const extractR2Key = (value) => {
	if (!value || typeof value !== 'string') return '';
	if (value.startsWith('processed-videos/')) return value;

	if (value.startsWith('http://') || value.startsWith('https://')) {
		try {
			const u = new URL(value);
			let p = u.pathname.replace(/^\/+/, '');
			const bucket = process.env.R2_BUCKET_NAME;
			if (bucket && p.startsWith(`${bucket}/`)) {
				p = p.slice(bucket.length + 1);
			}
			return p;
		} catch {
			return value;
		}
	}

	return value;
};

const signIfKey = async (maybeKey) => {
	if (!maybeKey || typeof maybeKey !== 'string') return '';

	const key = extractR2Key(maybeKey);
	if (!key || typeof key !== 'string') return '';

	// If we couldn't extract a key and it's already a URL, just return it
	if (key.startsWith('http://') || key.startsWith('https://')) return key;

	// Treat as R2 object key
	return await getSignedUrl(
		r2,
		new GetObjectCommand({
			Bucket: process.env.R2_BUCKET_NAME,
			Key: key,
		}),
		{ expiresIn: 3600 }
	);
};

// GET all videos
router.get('/', async (req, res) => {
	try {
		const { limit, exclude } = req.query;
		const query = exclude ? { _id: { $ne: exclude } } : {};

		let dbQuery = Video.find(query).populate('owner', 'name dp').sort({ createdAt: -1 });

		if (limit) {
			const n = Number(limit);
			if (!Number.isNaN(n) && n > 0) {
				dbQuery = dbQuery.limit(n);
			}
		}

		const videos = await dbQuery;

		const videosWithSignedThumbs = await Promise.all(
			(videos || []).map(async (v) => {
				const obj = v.toObject ? v.toObject() : v;
				return {
					...obj,
					thumbnail: await signIfKey(obj.thumbnail),
				};
			})
		);

		res.json({ videos: videosWithSignedThumbs });
	} catch (err) {
		console.error('GET VIDEOS ERROR:', err);
		res.status(500).json({ message: 'Failed to fetch videos', error: err.message });
	}
});

// HLS proxy (playlist + segments) – use query param for path to avoid wildcard route issues

router.get('/:id/hls{/*splat}', proxyHls);

// GET signed (streamable) URLs for a single video
router.get('/:id/signed', getVideoSignedUrls);

// GET single video by ID
router.get('/:id', async (req, res) => {
	try {
		const video = await Video.findById(req.params.id).populate('owner', 'name dp');
		if (!video) return res.status(404).json({ message: 'Video not found' });
		res.json({ video });
	} catch (err) {
		console.error('GET VIDEO BY ID ERROR:', err);
		res.status(500).json({ message: 'Failed to fetch video', error: err.message });
	}
});

module.exports = router;
