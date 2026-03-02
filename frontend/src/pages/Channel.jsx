import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import VideoCard from '../components/VideoCard';
import api from '../services/api';
import './Channel.css';

const Channel = () => {
  const { id } = useParams();
  const [channelVideos, setChannelVideos] = useState([]);
  const [channelInfo, setChannelInfo] = useState(null);

  useEffect(() => {
    const fetchChannel = async () => {
      try {
        const token = localStorage.getItem("token");
        const { data } = await api.get(`/channels/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setChannelInfo(data.channel || null);
        setChannelVideos(data.videos || []);
      } catch (err) {
        console.error('Failed to fetch channel data:', err);
      }
    };
    fetchChannel();
    window.scrollTo(0, 0);
  }, [id]);

  if (!channelInfo) return <p>Loading channel...</p>;

  return (
    <div className="channel-page">
      <div className="channel-banner">
        <img src={channelInfo.bannerUrl} alt={`${channelInfo.name} banner`} />
      </div>

      <div className="channel-header-container">
        <div className="channel-header">
          <div className="channel-avatar-large bg-gradient">
            {channelInfo.avatar && <img src={channelInfo.avatar} alt={channelInfo.name} />}
          </div>
          <div className="channel-info">
            <h1 className="channel-title">{channelInfo.name}</h1>
            <div className="channel-stats">
              <span className="channel-handle">@{channelInfo.name.toLowerCase()}</span>
              <span>{channelInfo.subscribers} subscribers</span>
              <span>{channelVideos.length} videos</span>
            </div>
            <p className="channel-desc">{channelInfo.description}</p>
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
          {channelVideos.map(video => (
            <VideoCard key={video._id} video={video} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Channel;