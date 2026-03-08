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

router.put("/:id/customize", auth, async (req, res) => {
    try {
        let channelId = req.params.id;

        if (channelId === "me") {
            channelId = req.user._id;
        }

        // Verify the user is updating their own channel
        if (channelId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "Not authorized to update this channel" });
        }

        const { dp, banner } = req.body;

        const updateData = {};
        if (dp !== undefined) updateData.dp = dp;
        if (banner !== undefined) updateData.banner = banner;

        const updatedChannel = await User.findByIdAndUpdate(channelId, updateData, { new: true }).select("-password");
        
        if (!updatedChannel) return res.status(404).json({ message: "Channel not found" });

        res.json({ message: "Channel updated successfully", channel: updatedChannel });
    } catch (err) {
        console.error("CHANNEL CUSTOMIZE ERROR:", err);
        res.status(500).json({ message: "Failed to update channel", error: err.message });
    }
});

module.exports = router;