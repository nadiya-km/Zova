import React, { useEffect, useState } from 'react';
import VideoCard from '../components/VideoCard';
import api from '../services/api';
import './Home.css';

const PUBLIC_R2_BASE = 'https://pub-b67976539ba9409a89b0a179e192c74f.r2.dev';
const OLD_R2_BASE = 'https://4dcef9e02c634ace5902ea032491d192.r2.cloudflarestorage.com';

const formatDuration = (seconds) => {
	if (!seconds || seconds <= 0) return '0:00';
	const m = Math.floor(seconds / 60);
	const s = seconds % 60;
	return `${m}:${s < 10 ? '0' : ''}${s}`;
};

const convertToPublicUrl = (url) => {
	if (!url) return '';

	// If it's already a URL (including signed URLs), don't rewrite it.
	// Rewriting a signed URL breaks the signature and causes 403.
	if (url.startsWith('http://') || url.startsWith('https://')) {
		return url;
	}

	// Already using the new public base
	if (url.startsWith(PUBLIC_R2_BASE)) {
		return url;
	}

	// Old private R2 base -> new public base
	if (url.startsWith(OLD_R2_BASE)) {
		return url.replace(OLD_R2_BASE, PUBLIC_R2_BASE);
	}

	// Only the key/path is stored in DB
	if (url.startsWith('processed-videos/')) {
		return `${PUBLIC_R2_BASE}/${url}`;
	}

	// Fallback: return as-is
	return url;
};

const Home = () => {
	const [videos, setVideos] = useState([]);
	const [loading, setLoading] = useState(true);

	const categories = [
		'All',
		'Gaming',
		'Music',
		'Live',
		'React routers',
		'Web Design',
		'Mixes',
		'Computer programming',
		'Podcasts',
		'Recently uploaded',
	];

	useEffect(() => {
		const fetchVideos = async () => {
			try {
				const { data } = await api.get('/videos');

				const formattedVideos = (data.videos || []).map((v) => ({
					...v,
					thumbnail: convertToPublicUrl(v.thumbnail?.url || v.thumbnail),
					video: convertToPublicUrl(v.video?.url || v.video),
					duration: formatDuration(v.duration),
					owner: v.owner || {},
				}));

				setVideos(formattedVideos);
			} catch (err) {
				console.error('Failed to fetch videos:', err);
			} finally {
				setLoading(false);
			}
		};

		fetchVideos();
	}, []);

	return (
		<div className="home-page">
			<div className="category-scroll">
				{categories.map((category, index) => (
					<button key={index} className={`category-btn ${index === 0 ? 'active' : ''}`}>
						{category}
					</button>
				))}
			</div>

			{loading ? (
				<p>Loading videos...</p>
			) : (
				<div className="video-grid">
					{videos.map((video) => (
						<VideoCard key={video._id} video={video} />
					))}
				</div>
			)}
		</div>
	);
};

export default Home;
