// controllers/mediaController.js
const {
  minioClient,
  bucketName,
  uploadFileToMinio,
  deleteFileFromMinio,
} = require("../utils/minioUpload");
const Lesson = require("../models/lessonModel");
// POST /api/media/upload
async function uploadSingle(req, res) {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).json({ message: "No file uploaded. Use form field 'file'." });
    }
    const file = req.files.file;
    const meta = await uploadFileToMinio(file); // { fileName, fileUrl, mime, size, title, uploadedAt }
    return res.status(201).json({ message: "Uploaded", file: meta });
  } catch (err) {
    console.error("uploadSingle error:", err);
    return res.status(500).json({ message: err.message || "Upload failed" });
  }
}
// DELETE /api/media/:objectKey
async function deleteObject(req, res) {
  try {
    const { objectKey } = req.params;
    if (!objectKey) return res.status(400).json({ message: "objectKey required" });
    await deleteFileFromMinio(objectKey);
    return res.status(200).json({ message: "Deleted" });
  } catch (err) {
    console.error("deleteObject error:", err);
    return res.status(500).json({ message: err.message || "Delete failed" });
  }
}
// GET /api/media/lesson/:lessonId/stream
// Streams lesson media from MinIO. Supports Range (video/mp4) for seeking.
async function streamLessonMedia(req, res) {
  try {
    const { lessonId } = req.params;
    const lesson = await Lesson.findById(lessonId).lean();
    const objectKey = lesson?.media?.objectKey;
    const mime = lesson?.media?.mime || "application/octet-stream";
    if (!objectKey) {
      return res.status(404).json({ message: "Media not found for this lesson" });
    }
    // Stat the object to get its size for Range handling
    const stat = await minioClient.statObject(bucketName, objectKey);
    const totalSize = Number(stat.size || 0);
    // Videos: handle HTTP Range
    const isVideo = mime === "video/mp4";
    const range = req.headers.range;
    if (isVideo && range) {
      // Example Range: "bytes=START-END"
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!m) {
        res.setHeader("Accept-Ranges", "bytes");
        return res.status(416).end();
      }
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? parseInt(m[2], 10) : Math.max(totalSize - 1, 0);
      if (start >= totalSize || end >= totalSize || start > end) {
        res.setHeader("Content-Range", `bytes */${totalSize}`);
        return res.status(416).end();
      }
      const length = end - start + 1;
      res.status(206);
      res.setHeader("Content-Type", mime);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", String(length));
      res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
      const stream = await minioClient.getPartialObject(bucketName, objectKey, start, length);
      stream.on("error", (err) => {
        console.error("MinIO partial stream error:", err);
        if (!res.headersSent) res.status(500).end("Stream error");
      });
      return stream.pipe(res);
    }
    // PDFs: inline display
    if (mime === "application/pdf") {
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Disposition", 'inline; filename="lesson.pdf"');
    } else {
      res.setHeader("Content-Type", mime);
    }
    if (totalSize) {
      res.setHeader("Content-Length", String(totalSize));
      res.setHeader("Accept-Ranges", "bytes");
    }
    const stream = await minioClient.getObject(bucketName, objectKey);
    stream.on("error", (err) => {
      console.error("MinIO stream error:", err);
      if (!res.headersSent) res.status(500).end("Stream error");
    });
    return stream.pipe(res);
  } catch (e) {
    console.error("streamLessonMedia error:", e);
    if (!res.headersSent) {
      res.status(500).json({ message: "Server error", error: e.message });
    }
  }
}
// GET /api/media/image/:fileName
// Streams an image file from MinIO (png, jpg, jpeg, webp, etc.)
async function streamImage(req, res) {
  try {
    const { fileName } = req.params;
    if (!fileName) return res.status(400).json({ message: "fileName is required" });

    // Try to get file info first to determine mime type
    const stat = await minioClient.statObject(bucketName, fileName);
    const mime = stat.metaData?.["content-type"] || "image/jpeg";

    const stream = await minioClient.getObject(bucketName, fileName);
    res.setHeader("Content-Type", mime);
    stream.on("error", (err) => {
      console.error("MinIO image stream error:", err);
      if (!res.headersSent) res.status(500).end("Stream error");
    });

    stream.pipe(res);
  } catch (err) {
    console.error("streamImage error:", err);
    return res.status(404).json({ message: "Image not found" });
  }
}

module.exports = {
  uploadSingle,
  deleteObject,
  streamLessonMedia,
  streamImage,
};