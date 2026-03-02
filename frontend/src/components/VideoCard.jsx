import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreVertical } from 'lucide-react';
import './VideoCard.css';

const VideoCard = ({ video }) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      className="video-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link to={`/watch/${video.id}`} className="thumbnail-container">
        <img
          src={isHovered ? (video.previewUrl || video.thumbnailUrl) : video.thumbnailUrl}
          alt={video.title}
          className="thumbnail"
        />
        <span className="duration">{video.duration}</span>
      </Link>

      <div className="video-info">
        <Link to={`/channel/${video.channelId}`} className="channel-avatar-link">
          <img src={video.channelAvatar} alt={video.channelName} className="avatar" />
        </Link>

        <div className="video-details">
          <h3 className="video-title">
            <Link to={`/watch/${video.id}`}>{video.title}</Link>
          </h3>
          <div className="channel-name">
            <Link to={`/channel/${video.channelId}`}>{video.channelName}</Link>
          </div>
          <div className="video-stats">
            {video.views} views • {video.timestamp}
          </div>
        </div>

        <button className="icon-btn more-btn">
          <MoreVertical size={20} />
        </button>
      </div>
    </div>
  );
};

export default VideoCard;
