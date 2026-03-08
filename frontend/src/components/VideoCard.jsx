import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreVertical } from 'lucide-react';
import './VideoCard.css';

const VideoCard = ({ video }) => {
  if (!video) return null;

  const owner = video.owner || {};

  const isReady = video.status === 'ready';

  return (
    <div className="video-card">
      <Link to={`/watch/${video._id}`} className="thumbnail-container">
        <img
          src={isReady && video.thumbnail ? video.thumbnail : '/default-thumbnail.png'}
          alt={video.title || 'Untitled'}
          className="thumbnail"
        />
        <span className="duration">{!isReady ? 'Processing...' : (video.duration || '0:00')}</span>
      </Link>

      <div className="video-info">
        <Link to={`/channel/${owner._id}`} className="channel-avatar-link">
          <img
            src={owner.dp || owner.avatar || '/default-avatar.png'}
            alt={owner.name || 'User'}
            className="avatar"
          />
        </Link>

        <div className="video-details">
          <h3 className="video-title">
            <Link to={`/watch/${video._id}`}>{video.title || 'Untitled'}</Link>
          </h3>
          <div className="channel-name">
            <Link to={`/channel/${owner._id}`}>{owner.name || 'Anonymous'}</Link>
          </div>
          <div className="video-stats">
            {video.views || 0} views •{' '}
            {video.createdAt ? new Date(video.createdAt).toLocaleDateString() : ''}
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