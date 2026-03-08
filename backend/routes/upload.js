const express = require("express");
const router = express.Router();
const uploadController = require("../controllers/upload");
const videoProcessor = require("../controllers/videoProcessor");

router.get("/secure-url", uploadController.getSecureUploadUrl);
router.get("/secure-image-url", uploadController.getSecureImageUrl);
router.post("/processing", videoProcessor.processingUpload);

module.exports = router;