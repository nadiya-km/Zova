import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Camera } from 'lucide-react';
import axios from 'axios';
import VideoCard from '../components/VideoCard';
import api from '../services/api';
import './Channel.css';

const Channel = () => {
	const { id } = useParams();
	const [channelVideos, setChannelVideos] = useState([]);
	const [channelInfo, setChannelInfo] = useState(null);
	const [uploadingImage, setUploadingImage] = useState(false);

	const bannerInputRef = useRef(null);
	const avatarInputRef = useRef(null);

	const PUBLIC_R2_BASE = 'https://pub-b67976539ba9409a89b0a179e192c74f.r2.dev';
	const OLD_R2_BASE = 'https://4dcef9e02c634ace5902ea032491d192.r2.cloudflarestorage.com';

	const makePublicUrl = (url) => {
		if (!url) return '';

		// Signed/absolute URLs should not be rewritten
		if (url.startsWith('http://') || url.startsWith('https://')) {
			return url;
		}

		if (url.startsWith(PUBLIC_R2_BASE)) {
			return url;
		}

		if (url.startsWith(OLD_R2_BASE)) {
			return url.replace(OLD_R2_BASE, PUBLIC_R2_BASE);
		}

		if (url.startsWith('processed-videos/')) {
			return `${PUBLIC_R2_BASE}/${url}`;
		}

		return url;
	};

	const handleImageUpload = async (e, type) => {
		const file = e.target.files[0];
		if (!file) return;

		if (!file.type.startsWith('image/')) {
			alert('Please select a valid image file.');
			return;
		}

		setUploadingImage(true);
		try {
			const token = localStorage.getItem('token');
			
			// 1. Get pre-signed URL
			const { data } = await api.get(`/upload/secure-image-url?filename=${encodeURIComponent(file.name)}&contentType=${encodeURIComponent(file.type)}`, {
				headers: { Authorization: `Bearer ${token}` }
			});
			const { uploadUrl, fileKey } = data;

			// 2. Upload to R2
			await axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type } });

			// 3. Update Channel Document
			const updatePayload = type === 'banner' ? { banner: fileKey } : { dp: fileKey };
			const updateRes = await api.put(`/channels/${channelInfo._id}/customize`, updatePayload, {
				headers: { Authorization: `Bearer ${token}` }
			});

			// 4. Update UI
			const updatedChannel = updateRes.data.channel;
			setChannelInfo({
				...channelInfo,
				...updatedChannel,
				bannerUrl: makePublicUrl(updatedChannel.banner || updatedChannel.bannerUrl),
				avatar: makePublicUrl(updatedChannel.dp || updatedChannel.avatar),
			});

		} catch (error) {
			console.error("Image upload failed:", error);
			alert("Failed to upload image.");
		} finally {
			setUploadingImage(false);
		}
	};

	useEffect(() => {
		const fetchChannel = async () => {
			try {
				const token = localStorage.getItem('token');

				const { data } = await api.get(`/channels/${id}`, {
					headers: { Authorization: `Bearer ${token}` },
				});

				const channel = data.channel || null;

				if (!channel) {
					setChannelInfo(null);
					return;
				}

				// Fix banner + avatar URLs
				const fixedChannel = {
					...channel,
					bannerUrl: makePublicUrl(channel.bannerUrl || channel.banner),
					avatar: makePublicUrl(channel.dp),
				};

				// Fix video thumbnails + video URLs
				const fixedVideos = (data.videos || []).map((v) => ({
					...v,
					thumbnail: makePublicUrl(v.thumbnail),
					video: makePublicUrl(v.video),
				}));

				setChannelInfo(fixedChannel);
				setChannelVideos(fixedVideos);
			} catch (err) {
				console.error('Failed to fetch channel data:', err);
			}
		};

		fetchChannel();
		window.scrollTo(0, 0);
	}, [id]);

	if (!channelInfo) return <p>Loading channel...</p>;

	const currentUser = JSON.parse(localStorage.getItem('user'));
	const isOwner = currentUser && (currentUser._id === channelInfo._id || id === 'me');

	return (
		<div className="channel-page">
			{/* Hidden file inputs */}
			<input type="file" ref={bannerInputRef} onChange={(e) => handleImageUpload(e, 'banner')} accept="image/*" style={{ display: 'none' }} />
			<input type="file" ref={avatarInputRef} onChange={(e) => handleImageUpload(e, 'avatar')} accept="image/*" style={{ display: 'none' }} />

			<div className={`channel-banner ${isOwner ? 'editable' : ''}`} onClick={() => isOwner && bannerInputRef.current.click()}>
				<img src={channelInfo.bannerUrl || '/default-banner.png'} alt={`${channelInfo.name} banner`} />
				{isOwner && (
					<div className="edit-overlay">
						<Camera size={32} />
						<span>{uploadingImage ? 'Uploading...' : 'Change Banner'}</span>
					</div>
				)}
			</div>

			<div className="channel-header-container">
				<div className="channel-header">
					<div className={`channel-avatar-large bg-gradient ${isOwner ? 'editable' : ''}`} onClick={() => isOwner && avatarInputRef.current.click()}>
						{channelInfo.avatar ? (
							<img src={channelInfo.avatar} alt={channelInfo.name} />
						) : (
							<img src="/default-avatar.png" alt="Default Avatar" />
						)}
						{isOwner && (
							<div className="edit-overlay avatar-overlay">
								<Camera size={24} />
							</div>
						)}
					</div>
					<div className="channel-info">
						<h1 className="channel-title">{channelInfo.name}</h1>
						<div className="channel-stats">
							<span className="channel-handle">@{channelInfo.name.toLowerCase()}</span>
							<span>{channelInfo.subscribers || 0} subscribers</span>
							<span>{channelVideos.length} videos</span>
						</div>
						<p className="channel-desc">{channelInfo.description || 'No description available.'}</p>
					</div>
				</div>

				<div className="channel-tabs">
					<button className="tab active">Home</button>
					<button className="tab">Videos</button>
					<button className="tab">Playlists</button>
					<button className="tab">Community</button>
					<button className="tab">Channels</button>
					<button className="tab">About</button>
				</div>
			</div>

			<div className="channel-content">
				<h3 className="section-title">Latest Videos</h3>
				<div className="video-grid">
					{channelVideos.map((video) => (
						<VideoCard key={video._id} video={video} />
					))}
				</div>
			</div>
		</div>
	);
};

export default Channel;
