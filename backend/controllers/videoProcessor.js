const fs = require("fs");
const path = require("path");
const ffmpeg = require("fluent-ffmpeg");
const { GetObjectCommand, PutObjectCommand } = require("@aws-sdk/client-s3");
const { promisify } = require("util");
const stream = require("stream");
const pipeline = promisify(stream.pipeline);

const r2 = require("../config/r2");
const Video = require("../models/Video");

// Adaptive HLS renditions
const renditions = [
    { name: "240p", resolution: "426x240", bitrate: "400k" },
    { name: "360p", resolution: "640x360", bitrate: "800k" },
    { name: "480p", resolution: "854x480", bitrate: "1200k" },
    { name: "720p", resolution: "1280x720", bitrate: "2500k" },
    { name: "1080p", resolution: "1920x1080", bitrate: "5000k" },
];

// Process adaptive HLS
const processVideoToAdaptiveHLS = async (inputPath, outputDir, baseUrl) => {
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

    // Generate each rendition
    for (const r of renditions) {
        const rendDir = path.join(outputDir, r.name);
        fs.mkdirSync(rendDir, { recursive: true });

        await new Promise((resolve, reject) => {
            ffmpeg(inputPath)
                .size(r.resolution)
                .outputOptions([
                    `-b:v ${r.bitrate}`,
                    "-c:a aac",
                    "-ar 48000",
                    "-b:a 128k",
                    "-hls_time 6",
                    "-hls_list_size 0",
                    "-hls_flags independent_segments",
                ])
                .output(path.join(rendDir, "index.m3u8"))
                .on("end", resolve)
                .on("error", reject)
                .run();
        });
    }

    // Master playlist with absolute URLs
    const masterPlaylist = renditions
        .map(
            (r) =>
                `#EXT-X-STREAM-INF:BANDWIDTH=${parseInt(r.bitrate) * 1000},RESOLUTION=${r.resolution}\n${baseUrl}/${r.name}/index.m3u8`
        )
        .join("\n");

    fs.writeFileSync(path.join(outputDir, "index.m3u8"), `#EXTM3U\n${masterPlaylist}`);
};

// Thumbnail
const generateThumbnail = (inputPath, outputPath) => {
    return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
            .screenshots({
                count: 1,
                folder: path.dirname(outputPath),
                filename: path.basename(outputPath),
                size: "320x180",
            })
            .on("end", resolve)
            .on("error", reject);
    });
};

// Upload folder recursively
const uploadDirectory = async (localDir, r2BaseKey) => {
    const files = fs.readdirSync(localDir);
    for (const file of files) {
        const fullPath = path.join(localDir, file);
        const stat = fs.lstatSync(fullPath);
        if (stat.isDirectory()) {
            await uploadDirectory(fullPath, `${r2BaseKey}/${file}`);
        } else {
            const contentType = file.endsWith(".m3u8")
                ? "application/vnd.apple.mpegurl"
                : file.endsWith(".ts")
                    ? "video/MP2T"
                    : "application/octet-stream";

            await r2.send(
                new PutObjectCommand({
                    Bucket: process.env.R2_BUCKET_NAME,
                    Key: `${r2BaseKey}/${file}`,
                    Body: fs.readFileSync(fullPath),
                    ContentType: contentType,
                })
            );
        }
    }
};

// Video duration
const getVideoDuration = (inputPath) => {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
            if (err) return reject(err);
            resolve(Math.floor(metadata.format.duration));
        });
    });
};

// Controller: process upload
exports.processingUpload = async (req, res) => {
    try {
        const { title, owner, video: videoKey, description, tags, category } = req.body;
        if (!videoKey || !owner) return res.status(400).json({ message: "Video & owner required" });

        const tmpDir = "/tmp";
        const videoName = path.parse(videoKey).name;
        const localInput = path.join(tmpDir, path.basename(videoKey));
        const localOutputDir = path.join(tmpDir, videoName);
        const localThumbnail = path.join(tmpDir, `${videoName}.png`);

        // Download raw video from R2
        const response = await r2.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: videoKey }));
        await pipeline(response.Body, fs.createWriteStream(localInput));

        // Base URL for HLS streams
        const baseUrl = `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com/processed-videos/${videoName}`;

        // Process adaptive HLS
        await processVideoToAdaptiveHLS(localInput, localOutputDir, baseUrl);

        // Generate thumbnail
        await generateThumbnail(localInput, localThumbnail);

        // Upload HLS folder
        await uploadDirectory(localOutputDir, `processed-videos/${videoName}`);

        // Upload thumbnail (single file)
        await r2.send(
            new PutObjectCommand({
                Bucket: process.env.R2_BUCKET_NAME,
                Key: `processed-videos/${videoName}/thumbnail.png`,
                Body: fs.readFileSync(localThumbnail),
                ContentType: "image/png",
            })
        );

        // URLs
        const videoUrl = `${baseUrl}/index.m3u8`;
        const thumbnailUrl = `${baseUrl}/thumbnail.png`;

        const duration = await getVideoDuration(localInput);

        // Save video metadata
        const newVideo = await Video.create({
            title: title || "Untitled",
            owner,
            video: videoUrl,
            thumbnail: thumbnailUrl,
            duration,
            description: description || "No description",
            tags: tags || [],
            category: category || "General",
        });

        // Cleanup
        fs.rmSync(localInput, { force: true });
        fs.rmSync(localOutputDir, { recursive: true, force: true });
        fs.rmSync(localThumbnail, { force: true });

        res.json({ success: true, video: newVideo });
    } catch (err) {
        console.error("PROCESS VIDEO ERROR:", err);
        res.status(500).json({ message: "Failed to process video", error: err.message });
    }
};