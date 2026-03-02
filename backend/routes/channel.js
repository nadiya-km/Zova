const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Video = require("../models/Video");
const auth = require("../middleware/auth");

router.get("/:id", auth, async (req, res) => {
    try {
        let channelId = req.params.id;

        if (channelId === "me") {
            channelId = req.user._id;
        }

        const channel = await User.findById(channelId).select("-password");
        if (!channel) return res.status(404).json({ message: "Channel not found" });

        const videos = await Video.find({ owner: channelId });

        res.json({ channel, videos });
    } catch (err) {
        console.error("CHANNEL ROUTE ERROR:", err);
        res.status(500).json({ message: "Failed to fetch channel", error: err.message });
    }
});

module.exports = router;