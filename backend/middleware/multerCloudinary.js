// const multer = require("multer");
// const { CloudinaryStorage } = require("multer-storage-cloudinary");
// const cloudinary = require("../config/cloudinary");

// const videoStorage = new CloudinaryStorage({
//     cloudinary: cloudinary,
//     params: {
//         folder: "zova/videos",
//         resource_type: "video",
//         formats:["mp4","mov","avi","mkv","webm"],
//     },
// });
// const videoSize = multer({ 
//     storage: videoStorage, 
//     limits: { fileSize: 500 * 1024 * 1024 } 
// });
// const thumbnailStorage = new CloudinaryStorage({
//     cloudinary: cloudinary,
//     params: {
//         folder: "zova/thumbnails",
//         resource_type: "image",
//         formats:["jpg","jpeg","png","webp"],
//     },
// });

// const thumbnailSize = multer({
//     storage: thumbnailStorage,
//     limits: { fileSize: 5 * 1024 * 1024 } 
// });
// module.exports = {thumbnailSize,videoSize};