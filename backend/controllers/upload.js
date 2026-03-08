const { PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const crypto = require("crypto");
const r2 = require("../config/r2");

// Generate pre-signed URL for direct video upload to Cloudflare R2
exports.getSecureUploadUrl = async (req, res) => {
  try {
    const { filename, contentType } = req.query;
    if (!filename || !contentType)
      return res.status(400).json({ message: "filename and contentType are required" });

    const uniqueId = crypto.randomBytes(16).toString("hex");
    const extension = filename.split(".").pop();
    const fileKey = `raw-videos/${uniqueId}.${extension}`;

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: fileKey,
      ContentType: contentType,
    });

    const signedUrl = await getSignedUrl(r2, command, { expiresIn: 3600 });
    res.json({ uploadUrl: signedUrl, fileKey });
  } catch (err) {
    console.error("PRESIGNED URL ERROR:", err);
    res.status(500).json({ message: "Could not generate upload URL", error: err.message });
  }
};

// Generate pre-signed URL for direct image upload to Cloudflare R2 (DPs, banners, thumbnails)
exports.getSecureImageUrl = async (req, res) => {
  try {
    const { filename, contentType } = req.query;
    if (!filename || !contentType)
      return res.status(400).json({ message: "filename and contentType are required" });

    const uniqueId = crypto.randomBytes(16).toString("hex");
    const extension = filename.split(".").pop();
    const fileKey = `images/${uniqueId}.${extension}`; // Different folder for static images

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: fileKey,
      ContentType: contentType,
    });

    const signedUrl = await getSignedUrl(r2, command, { expiresIn: 3600 });
    
    // Instead of just giving the key, give the public URL since images don't need 'processing'
    // Assuming the R2 bucket is public, or we fetch them using signed URLs later.
    res.json({ uploadUrl: signedUrl, fileKey });
  } catch (err) {
    console.error("PRESIGNED IMAGE URL ERROR:", err);
    res.status(500).json({ message: "Could not generate image upload URL", error: err.message });
  }
};