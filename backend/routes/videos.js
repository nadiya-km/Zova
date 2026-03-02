// routes/videoRoutes.js
const express = require("express");
const router = express.Router();
const Video = require("../models/Video");
const auth = require("../middleware/auth");

// GET all videos
router.get("/", async (req, res) => {
  try {
    const videos = await Video.find().sort({ createdAt: -1 });
    res.json({ videos });
  } catch (err) {
    console.error("GET VIDEOS ERROR:", err);
    res.status(500).json({ message: "Failed to fetch videos", error: err.message });
  }
});

// GET single video by ID
router.get("/:id", async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ message: "Video not found" });
    res.json({ video });
  } catch (err) {
    console.error("GET VIDEO BY ID ERROR:", err);
    res.status(500).json({ message: "Failed to fetch video", error: err.message });
  }
});

module.exports = router;