import React, { useEffect, useState } from 'react';
import VideoCard from '../components/VideoCard';
import api from '../services/api';
import './Home.css';

const formatDuration = (seconds) => {
  if (!seconds || seconds <= 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

const Home = () => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  const categories = [
    "All", "Gaming", "Music", "Live", "React routers", "Web Design",
    "Mixes", "Computer programming", "Podcasts", "Recently uploaded"
  ];

  useEffect(() => {
    const fetchVideos = async () => {
      try {
        const { data } = await api.get('/videos');
        // Map duration to formatted string
        const formattedVideos = (data.videos || []).map(v => ({
          ...v,
          duration: formatDuration(v.duration)
        }));
        setVideos(formattedVideos);
      } catch (err) {
        console.error("Failed to fetch videos:", err);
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
          {videos.map(video => (
            <VideoCard key={video._id} video={video} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Home;