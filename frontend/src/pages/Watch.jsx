import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ThumbsUp, ThumbsDown, Share, Download, MoreHorizontal } from 'lucide-react';
import videojs from 'video.js';
import api from '../services/api';
import './Watch.css';
import VideoCard from '../components/VideoCard';
import 'video.js/dist/video-js.css';

const Watch = () => {
	const { id } = useParams();
	const navigate = useNavigate();
	const videoRef = useRef(null);
	const playerRef = useRef(null);

	const [videoData, setVideoData] = useState(null);
	const [recommendedVideos, setRecommendedVideos] = useState([]);
	const [loading, setLoading] = useState(true);

	// 1. Fetch data and Scroll to top when ID changes
	useEffect(() => {
		const fetchVideo = async () => {
			try {
				setLoading(true);
				const { data } = await api.get(`/videos/${id}`);
				if (!data.video) {
					setVideoData(null);
					return;
				}
				setVideoData(data.video);

				const rec = await api.get(`/videos?limit=8&exclude=${id}`);
				setRecommendedVideos(rec.data.videos || []);
				window.scrollTo(0, 0);
			} catch (err) {
				console.error('Failed to fetch video:', err);
				setVideoData(null);
			} finally {
				setLoading(false);
			}
		};
		fetchVideo();
	}, [id]);

	// 2. Strict Player Lifecycle Management (New Logic)
	useEffect(() => {
		if (loading || !videoData || !videoRef.current) return;

		if (playerRef.current) {
			playerRef.current.dispose();
			playerRef.current = null;
		}

		if (videoData.status !== 'ready') return;

		const hlsSrc = `${api.defaults.baseURL}/videos/${id}/hls/index.m3u8`;
		const posterSrc = `${api.defaults.baseURL}/videos/${id}/hls/thumbnail.png`;

		const player = videojs(videoRef.current, {
			controls: true,
			fluid: true,
			autoplay: true,
			preload: 'auto',
			poster: posterSrc,
			sources: [{ src: hlsSrc, type: 'application/x-mpegURL' }],
		});

		playerRef.current = player;

		return () => {
			if (playerRef.current) {
				playerRef.current.dispose();
				playerRef.current = null;
			}
		};
	}, [id, videoData, loading]);

	if (loading)
		return (
			<div className="loading-container">
				<p>Loading video...</p>
			</div>
		);
	if (!videoData)
		return (
			<div className="error-container">
				<p>Video not found.</p>
			</div>
		);

	return (
		<div className="watch-page">
			<div className="watch-main">
				{/* Video Player Section or Processing State */}
				{videoData.status !== 'ready' ? (
					<div className="video-player-container processing-state">
						<div className="processing-message">
							<h2>Video is Processing</h2>
							<p>This video is currently being processed in the background. Please check back later.</p>
						</div>
					</div>
				) : (
					<div className="video-player-container" key={id}>
						<div data-vjs-player>
							<video ref={videoRef} className="video-js vjs-big-play-centered vjs-theme-city" />
						</div>
					</div>
				)}

				<h1 className="watch-title">{videoData.title}</h1>

				{/* Meta Bar - Old UI Style */}
				<div className="watch-info-bar">
					<div className="channel-info-wrapper">
						<Link to={`/channel/${videoData.owner?._id}`}>
							<img
								src={videoData.owner?.dp || videoData.owner?.avatar || '/default-avatar.png'}
								alt={videoData.owner?.name}
								className="watch-avatar"
							/>
						</Link>
						<div className="watch-channel-details">
							<Link to={`/channel/${videoData.owner?._id}`} className="watch-channel-name">
								{videoData.owner?.name || 'Anonymous'}
							</Link>
							<div className="watch-channel-subs">1.2M subscribers</div>
						</div>
						<button className="subscribe-btn">Subscribe</button>
					</div>

					<div className="watch-actions">
						<div className="action-group">
							<button className="action-btn action-btn-left">
								<ThumbsUp size={20} />
								<span>124K</span>
							</button>
							<div className="action-divider"></div>
							<button className="action-btn action-btn-right">
								<ThumbsDown size={20} />
							</button>
						</div>
						<button className="action-btn secondary-action">
							<Share size={20} />
							<span>Share</span>
						</button>
						<button className="action-btn secondary-action hidden-mobile">
							<Download size={20} />
							<span>Download</span>
						</button>
						<button className="icon-btn action-more">
							<MoreHorizontal size={20} />
						</button>
					</div>
				</div>

				{/* Description - Old UI Style */}
				<div className="watch-description">
					<div className="desc-stats">
						{videoData.views} views • {new Date(videoData.createdAt).toLocaleDateString()}
					</div>
					<p>{videoData.description || 'No description'}</p>
				</div>
			</div>

			{/* Sidebar Recommended */}
			<aside className="watch-sidebar">
				<h3>Recommended</h3>
				<div className="recommended-list">
					{recommendedVideos.map((v) => (
						<VideoCard key={v._id} video={v} />
					))}
				</div>
			</aside>
		</div>
	);
};

export default Watch;
