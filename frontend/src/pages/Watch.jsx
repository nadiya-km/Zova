import React, { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import videojs from "video.js";
import Hls from "hls.js";
import api from "../services/api";
import "./Watch.css";
import VideoCard from "../components/VideoCard";

const Watch = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const playerRef = useRef(null);
  const [videoData, setVideoData] = useState(null);
  const [recommendedVideos, setRecommendedVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch video & recommended videos
  useEffect(() => {
    const fetchVideo = async () => {
      try {
        const { data } = await api.get(`/videos/${id}`);
        setVideoData(data.video || null);

        const rec = await api.get(`/videos?limit=6&exclude=${id}`);
        setRecommendedVideos(rec.data.videos || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchVideo();
  }, [id]);

  // HLS + video.js
  useEffect(() => {
    if (!videoData || !videoRef.current) return;

    const video = videoRef.current;

    if (Hls.isSupported()) {
      const hls = new Hls({
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        backBufferLength: 15,
        enableWorker: true,
      });
      hls.loadSource(videoData.video);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => video.play().catch(() => { }));
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = videoData.video;
    }

    playerRef.current = videojs(video, {
      controls: true,
      fluid: true,
      autoplay: false,
    });

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [videoData]);

  if (loading) return <p>Loading video...</p>;
  if (!videoData) return <p>Video not found.</p>;

  return (
    <div className="watch-page">
      {/* Navigation */}
      <nav className="watch-nav">
        <button onClick={() => navigate("/")}>Home</button>
        <button onClick={() => navigate("/videos")}>Videos</button>
        <button onClick={() => navigate("/upload")}>Upload</button>
      </nav>

      <div className="watch-main">
        <h1>{videoData.title || "Untitled"}</h1>

        <div className="video-player-container">
          <video
            ref={videoRef}
            className="video-js vjs-big-play-centered"
            poster={videoData.thumbnail || "/default-thumbnail.png"}
          />
        </div>

        <p>Uploaded by: {videoData.owner?.name || "Anonymous"}</p>
        <p>
          {videoData.views || 0} views • {videoData.duration || "0:00"}
        </p>
        <p>{videoData.description || "No description"}</p>
      </div>

      {/* Recommended Videos */}
      <aside className="watch-sidebar">
        {recommendedVideos.map((v) => (
          <div
            key={v._id}
            className="recommended-card"
            onClick={() => navigate(`/watch/${v._id}`)}
          >
            <img
              className="rec-thumbnail"
              src={v.thumbnail || "/default-thumbnail.png"}
              alt={v.title}
            />
            <div className="rec-details">
              <h4>{v.title}</h4>
              <span className="rec-channel">{v.owner?.name}</span>
              <span className="rec-stats">{v.views || 0} views</span>
            </div>
          </div>
        ))}
      </aside>
    </div>
  );
};

export default Watch;