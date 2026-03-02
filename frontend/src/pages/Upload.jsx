import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle, AlertCircle } from 'lucide-react';
import axios from 'axios';
import api from '../services/api';
import './Upload.css';

const Upload = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const fileInputRef = useRef(null);

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith('video/')) {
      setError("Please select a valid video file.");
      return;
    }

    setFile(selectedFile);
    setError(null);
    setSuccess(false);
    setProgress(0);
    setUploading(true);

    try {
      // Get logged-in user from localStorage (set during Google login)
      const user = JSON.parse(localStorage.getItem("user"));
      if (!user || !user._id) {
        setError("You must be logged in to upload videos.");
        setUploading(false);
        return;
      }

      // Step 1: Get pre-signed URL from backend
      const { data } = await api.get(`/upload/secure-url?filename=${encodeURIComponent(selectedFile.name)}&contentType=${encodeURIComponent(selectedFile.type)}`);
      const { uploadUrl, fileKey } = data;

      // Step 2: Upload to Cloudflare R2 directly
      await axios.put(uploadUrl, selectedFile, {
        headers: {
          'Content-Type': selectedFile.type,
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setProgress(percentCompleted);
        },
      });

      // Step 3: Save video metadata to backend
      await api.post('/upload/processing', {
        title: selectedFile.name,
        owner: user._id,    // now defined
        video: fileKey,     // R2 object key
        description: "",    // optional
        thumbnail: "",      // optional
        duration: 0,        // optional, can calculate later
        tags: [],           // optional
        category: "General",
      });

      setSuccess(true);
    } catch (err) {
      console.error(err);
      if (err.response) {
        setError(`Upload Failed: ${err.response.status} - ${err.response.data?.message || err.response.statusText}`);
      } else if (err.request) {
        setError("Upload Failed: Network error or CORS blocked.");
      } else {
        setError(`Upload Failed: ${err.message}`);
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-page">
      <div className="upload-container">
        <h1 className="upload-title">Upload Video</h1>

        <div className="dropzone">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="video/*"
            style={{ display: 'none' }}
          />

          {success ? (
            <div className="upload-success">
              <CheckCircle size={64} color="#3ea6ff" className="mb-4" />
              <h2>Upload Complete!</h2>
              <p>Your video is safely stored in the cloud.</p>
              <button className="select-files-btn mt-4" onClick={() => setSuccess(false)}>Upload Another</button>
            </div>
          ) : error ? (
            <div className="upload-error">
              <AlertCircle size={64} color="#ff4e4e" className="mb-4" />
              <h2>Upload Failed</h2>
              <p>{error}</p>
              <button className="select-files-btn mt-4" onClick={() => setError(null)}>Try Again</button>
            </div>
          ) : uploading ? (
            <div className="upload-progress-container">
              <h2>Uploading {file?.name}...</h2>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
              </div>
              <p className="progress-text">{progress}%</p>
            </div>
          ) : (
            <>
              <div className="dropzone-icon-container">
                <UploadCloud size={64} color="#aaaaaa" />
              </div>
              <h2>Drag and drop video files to upload</h2>
              <p>Your videos will be private until you publish them.</p>
              <button className="select-files-btn" onClick={handleFileClick}>Select Files</button>
            </>
          )}
        </div>

        <div className="upload-footer">
          <p>By submitting your videos, you agree to the Terms of Service and Community Guidelines.</p>
        </div>
      </div>
    </div>
  );
};

export default Upload;