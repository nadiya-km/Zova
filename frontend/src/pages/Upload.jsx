import React, { useState, useRef } from 'react';
import { UploadCloud, CheckCircle, AlertCircle } from 'lucide-react';
import axios from 'axios';
import api from '../services/api';
import './Upload.css';

const Upload = () => {
  const [file, setFile] = useState(null);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const fileInputRef = useRef(null);
  const thumbnailInputRef = useRef(null);

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleThumbnailClick = () => {
    thumbnailInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith('video/')) {
      setError("Please select a valid video file.");
      return;
    }

    setFile(selectedFile);
    setTitle(selectedFile.name.replace(/\.[^/.]+$/, "")); // remove extension as default title
    setError(null);
    setSuccess(false);
  };

  const handleThumbnailChange = (e) => {
    const selectedThumb = e.target.files[0];
    if (!selectedThumb) return;
    
    if (!selectedThumb.type.startsWith('image/')) {
       setError('Please select a valid image file for the thumbnail.');
       return;
    }
    setThumbnailFile(selectedThumb);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;

    setError(null);
    setProgress(0);
    setUploading(true);

    try {
      const user = JSON.parse(localStorage.getItem("user"));
      if (!user || !user._id) {
        throw new Error("You must be logged in to upload videos.");
      }

      let finalThumbnailKey = "";

      // Step 1: Upload custom thumbnail if provided
      if (thumbnailFile) {
         const thumbRes = await api.get(`/upload/secure-image-url?filename=${encodeURIComponent(thumbnailFile.name)}&contentType=${encodeURIComponent(thumbnailFile.type)}`);
         const { uploadUrl: thumbUploadUrl, fileKey: thumbKey } = thumbRes.data;
         
         await axios.put(thumbUploadUrl, thumbnailFile, {
            headers: { 'Content-Type': thumbnailFile.type }
         });
         finalThumbnailKey = thumbKey;
      }

      // Step 2: Get pre-signed URL for video
      const { data } = await api.get(`/upload/secure-url?filename=${encodeURIComponent(file.name)}&contentType=${encodeURIComponent(file.type)}`);
      const { uploadUrl, fileKey } = data;

      // Step 3: Upload video to Cloudflare R2
      await axios.put(uploadUrl, file, {
        headers: {
          'Content-Type': file.type,
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setProgress(percentCompleted);
        },
      });

      // Step 4: Save video metadata to backend
      await api.post('/upload/processing', {
        title: title || file.name,
        owner: user._id,    
        video: fileKey,     
        description,    
        thumbnail: finalThumbnailKey, // Custom or blank (ffmpeg will fallback eventually)
        category,
        tags: [],
      });

      setSuccess(true);
      
      // Reset form
      setFile(null);
      setThumbnailFile(null);
      setTitle('');
      setDescription('');
    } catch (err) {
      console.error(err);
      if (err.response) {
        setError(`Upload Failed: ${err.response.data?.message || err.response.statusText}`);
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
          <input 
            type="file"
            ref={thumbnailInputRef}
            onChange={handleThumbnailChange}
            accept="image/*"
            style={{ display: 'none' }}
          />

          {success ? (
            <div className="upload-success">
              <CheckCircle size={64} color="#3ea6ff" className="mb-4" />
              <h2>Upload Complete!</h2>
              <p>Your video is safely stored in the cloud.</p>
              <button className="select-files-btn mt-4" onClick={() => setSuccess(false)}>Upload Another</button>
            </div>
          ) : error && !file ? (
             // Initial select error state (before picking valid file)
            <div className="upload-error">
              <AlertCircle size={64} color="#ff4e4e" className="mb-4" />
              <h2>Error</h2>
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
          ) : file ? (
             // Metadata Form
             <form className="video-metadata-form" onSubmit={handleUploadSubmit}>
               {error && <div className="form-error"><AlertCircle size={16}/> {error}</div>}
               
               <div className="form-group">
                 <label>Title (required)</label>
                 <input 
                    type="text" 
                    value={title} 
                    onChange={(e) => setTitle(e.target.value)} 
                    required 
                    placeholder="Add a title that describes your video"
                 />
               </div>

               <div className="form-group">
                 <label>Description</label>
                 <textarea 
                    value={description} 
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell viewers about your video"
                    rows="4"
                 />
               </div>

               <div className="form-row">
                 <div className="form-group">
                   <label>Custom Thumbnail</label>
                   <div className="thumbnail-upload" onClick={handleThumbnailClick}>
                      {thumbnailFile ? (
                         <div className="thumb-preview">
                            <CheckCircle size={20} color="#4caf50" />
                            <span>{thumbnailFile.name}</span>
                         </div>
                      ) : (
                         <span>Select Image</span>
                      )}
                   </div>
                 </div>

                 <div className="form-group">
                   <label>Category</label>
                   <select value={category} onChange={(e) => setCategory(e.target.value)}>
                     <option>General</option>
                     <option>Gaming</option>
                     <option>Music</option>
                     <option>Education</option>
                     <option>Entertainment</option>
                   </select>
                 </div>
               </div>

               <div className="form-actions">
                  <button type="button" className="cancel-btn" onClick={() => setFile(null)}>Cancel</button>
                  <button type="submit" className="select-files-btn">Upload</button>
               </div>
             </form>
          ) : (
             // Initial Select File State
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