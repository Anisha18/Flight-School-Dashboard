// controllers/mediaController.js
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const {
  minioClient,
  bucketName,
  uploadFileToMinio,
  deleteFileFromMinio,
} = require("../utils/minioUpload");

const Lesson = require("../models/lessonModel");
const {
  ensureTmpDir,
  sofficeConvertToPngs,
  rimraf,
} = require("../utils/sofficeConvert");

/* ---------------------------------------------------------------------- */
/* Helpers                                                                */
/* ---------------------------------------------------------------------- */

/** Read an uploaded file into a Buffer + size (supports express-fileupload & multer) */
async function fileToBuffer(uploaded) {
  if (uploaded?.data && Buffer.isBuffer(uploaded.data)) {
    return {
      buffer: uploaded.data,
      size: uploaded.size ?? uploaded.data.length,
    };
  }
  if (uploaded?.tempFilePath && fs.existsSync(uploaded.tempFilePath)) {
    const buf = await fsp.readFile(uploaded.tempFilePath);
    return { buffer: buf, size: buf.length };
  }
  if (uploaded?.path && fs.existsSync(uploaded.path)) {
    const buf = await fsp.readFile(uploaded.path);
    return { buffer: buf, size: buf.length };
  }
  throw new Error("Unable to read uploaded file buffer");
}

/* ---------------------------------------------------------------------- */
/* Controllers                                                            */
/* ---------------------------------------------------------------------- */

/**
 * POST /api/media/upload
 * Upload original media (pdf/mp4/ppt/pptx) to MinIO.
 * Expects form field name: "file"
 */
async function uploadSingle(req, res) {
  try {
    if (!req.files || !reqfilesPresent(req.files)) {
      return res
        .status(400)
        .json({ message: "No file uploaded. Use form field 'file'." });
    }
    const file = req.files.file;
    const meta = await uploadFileToMinio(file); // { fileName, fileUrl, mime, size, title, uploadedAt }
    return res.status(201).json({ message: "Uploaded", file: meta });
  } catch (err) {
    console.error("uploadSingle error:", err);
    return res.status(500).json({ message: err.message || "Upload failed" });
  }
}

function reqfilesPresent(files) {
  return files && files.file;
}

/**
 * (Optional) POST /api/media/uploadSlideDraft
 * Accept ONE PNG (single slide image) as a draft.
 */
async function uploadSlideDraft(req, res) {
  try {
    if (!req.files || !req.files.file) {
      return res
        .status(400)
        .json({ message: "No file uploaded. Use form field 'file'." });
    }
    const file = req.files.file;

    const mime = String(file.mimetype || file.mime || "").toLowerCase();
    if (mime !== "image/png") {
      return res.status(400).json({ message: "Only PNG slides are accepted." });
    }

    const draftGroupId =
      (req.body.draftGroupId && String(req.body.draftGroupId)) ||
      crypto.randomUUID();

    const rawIndex = Number(req.body.index);
    const idx = Number.isFinite(rawIndex) ? rawIndex : Date.now();

    const objectKey = `slides/drafts/${draftGroupId}/slide-${String(
      idx
    ).padStart(3, "0")}.png`;

    const MAX_SLIDE_BYTES = 10 * 1024 * 1024;
    const { buffer, size } = await fileToBuffer(file);
    if (size > MAX_SLIDE_BYTES) {
      return res
        .status(413)
        .json({ message: "Slide image too large (10MB max)" });
    }

    await minioClient.putObject(bucketName, objectKey, buffer, size, {
      "Content-Type": "image/png",
    });

    return res.status(201).json({
      ok: true,
      objectKey,
      draftGroupId,
      index: idx,
    });
  } catch (err) {
    console.error("uploadSlideDraft error:", err);
    return res.status(500).json({ message: err.message || "Upload failed" });
  }
}

/**
 * POST /api/media/lesson/:lessonId/convertSlides
 * Convert PPT/PPTX to final slide PNGs and populate lesson.media.pages.
 */
async function convertLessonPptToDrafts(req, res) {
  const { lessonId } = req.params;

  try {
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const kind = String(lesson.media?.kind || "").toLowerCase();
    const mime = String(lesson.media?.mime || "").toLowerCase();
    const isPptLike =
      ["ppt", "pptx"].includes(kind) ||
      [
        "application/vnd.ms-powerpoint",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ].includes(mime);

    if (!isPptLike) {
      return res.status(400).json({ message: "Lesson media is not PPT/PPTX" });
    }

    const objectKey = lesson.media?.objectKey;
    if (!objectKey) {
      return res.status(400).json({ message: "No media objectKey on lesson" });
    }

    // 1) temp workspace
    const tmpDir = await ensureTmpDir("pptconv-");
    const srcPath = path.join(
      tmpDir,
      path.basename(objectKey).replace(/\//g, "_")
    );
    const outDir = path.join(tmpDir, "out");
    await fsp.mkdir(outDir, { recursive: true });

    // 2) download PPT/PPTX from MinIO
    const readStream = await minioClient.getObject(bucketName, objectKey);
    await new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(srcPath);
      readStream.pipe(ws);
      readStream.on("error", reject);
      ws.on("finish", resolve);
      ws.on("error", reject);
    });

    // 3) convert via LibreOffice → PNGs
    const pngPaths = await sofficeConvertToPngs(srcPath, outDir);
    console.log(
      `[convertSlides] lesson ${lessonId}: generated ${pngPaths.length} PNG(s)`
    );

    // 4) remove previous final pages (avoid orphans)
    if (Array.isArray(lesson.media?.pages)) {
      for (const p of lesson.media.pages) {
        if (p?.objectKey) {
          try {
            await minioClient.removeObject(bucketName, p.objectKey);
          } catch {}
        }
      }
    }

    // 5) upload PNGs to final keys and build media.pages
    const finalPrefix = `lessons/${lessonId}/slides/`;
    const pages = [];
    for (let i = 0; i < pngPaths.length; i++) {
      const filePath = pngPaths[i];
      const data = await fsp.readFile(filePath);
      const key = `${finalPrefix}slide-${String(i).padStart(3, "0")}.png`;
      await minioClient.putObject(bucketName, key, data, data.length, {
        "Content-Type": "image/png",
      });
      pages.push({
        index: i,
        title: `Slide ${i + 1}`,
        visible: true,
        objectKey: key,
      });
    }

    // 6) save lesson.pages
    lesson.media = {
      ...(lesson.media || {}),
      pages,
      kind: lesson.media?.kind || "pptx",
      mime:
        lesson.media?.mime ||
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    };
    await lesson.save();

    // 7) cleanup temp
    await rimraf(tmpDir);

    return res.json({ ok: true, pagesCount: pages.length });
  } catch (e) {
    console.error("convertLessonPptToDrafts error:", e);
    return res.status(500).json({ message: "Server error", error: e.message });
  }
}

/**
 * (Optional) POST /api/media/lesson/:lessonId/finalizeSlides
 */
async function finalizeSlides(req, res) {
  try {
    const { lessonId } = req.params;
    const { draftGroupId, keepDrafts = false } = req.body || {};
    if (!draftGroupId) {
      return res.status(400).json({ message: "draftGroupId required" });
    }

    const lesson = await Lesson.findById(lessonId);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const draftPrefix = `slides/drafts/${draftGroupId}/`;
    const objects = [];
    const listStream = minioClient.listObjects(bucketName, draftPrefix, false);
    await new Promise((resolve, reject) => {
      listStream.on("data", (obj) => objects.push(obj));
      listStream.on("end", resolve);
      listStream.on("error", reject);
    });

    if (objects.length === 0) {
      return res.status(400).json({ message: "No draft slide images found" });
    }

    const draftSlides = objects
      .map((o) => {
        const m = /slide-(\d+)\.png$/i.exec(o.name || "");
        return {
          name: o.name,
          idx: m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER,
        };
      })
      .sort((a, b) => a.idx - b.idx);

    if (Array.isArray(lesson.media?.pages)) {
      for (const p of lesson.media.pages) {
        if (p?.objectKey) {
          try {
            await minioClient.removeObject(bucketName, p.objectKey);
          } catch {}
        }
      }
    }

    const finalPrefix = `lessons/${lessonId}/slides/`;
    const pages = [];
    for (let i = 0; i < draftSlides.length; i++) {
      const srcKey = draftSlides[i].name;
      const destKey = `${finalPrefix}slide-${String(i).padStart(3, "0")}.png`;
      await minioClient.copyObject(
        bucketName,
        destKey,
        `/${bucketName}/${srcKey}`
      );
      pages.push({
        index: i,
        title: `Slide ${i + 1}`,
        visible: true,
        objectKey: destKey,
      });
    }

    lesson.media = {
      ...(lesson.media || {}),
      kind: lesson.media?.kind || "pptx",
      mime:
        lesson.media?.mime ||
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      pages,
    };
    await lesson.save();

    if (!keepDrafts) {
      for (const s of draftSlides) {
        try {
          await minioClient.removeObject(bucketName, s.name);
        } catch {}
      }
    }

    return res.json({ ok: true, pagesCount: pages.length });
  } catch (e) {
    console.error("finalizeSlides error:", e);
    return res.status(500).json({ message: "Server error", error: e.message });
  }
}

/**
 * DELETE /api/media/:objectKey
 */
async function deleteObject(req, res) {
  try {
    const objectKey = req.params.objectKey || req.query.objectKey;
    if (!objectKey)
      return res.status(400).json({ message: "objectKey required" });
    await deleteFileFromMinio(objectKey);
    return res.status(200).json({ message: "Deleted" });
  } catch (err) {
    console.error("deleteObject error:", err);
    return res.status(500).json({ message: err.message || "Delete failed" });
  }
}

/**
 * GET /api/media/lesson/:lessonId/stream
 * Streams primary lesson media.
 */
async function streamLessonMedia(req, res) {
  try {
    // --- CORS FIX ---
    // Allow access from any origin. This is necessary when the frontend is on a different
    // port or domain than the backend (e.g., http://localhost:3000 fetching from http://localhost:3001).
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Range, Content-Type, Authorization"
    );
    // --- END CORS FIX ---

    const { lessonId } = req.params;
    // NOTE: Lesson is assumed to be imported from "../models/lessonModel"
    const lesson = await Lesson.findById(lessonId).lean();
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const objectKey = lesson?.media?.objectKey;
    const mime = lesson?.media?.mime || "application/octet-stream";
    if (!objectKey) {
      return res
        .status(404)
        .json({ message: "Media not found for this lesson" });
    }

    // NOTE: minioClient and bucketName are assumed to be available in the controller's scope
    const stat = await minioClient.statObject(bucketName, objectKey);
    const totalSize = Number(stat.size || 0);

    const isVideo = mime === "video/mp4";
    const range = req.headers.range;
    if (isVideo && range) {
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
      const stream = await minioClient.getPartialObject(
        bucketName,
        objectKey,
        start,
        length
      );
      stream.on("error", (err) => {
        console.error("MinIO partial stream error:", err);
        if (!res.headersSent) res.status(500).end("Stream error");
      });
      return stream.pipe(res);
    }

    if (mime === "application/pdf") {
      // PDF-specific headers for browser inline display
      res.setHeader("Content-Type", mime);
      res.setHeader("Content-Disposition", 'inline; filename="lesson.pdf"');
    } else if (
      mime === "application/vnd.ms-powerpoint" ||
      mime ===
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    ) {
      // PPT/PPTX specific headers
      res.setHeader("Content-Type", mime);
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="lesson.pptx"'
      );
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
      // If headers haven't been sent, the error happened during lookup (statObject)
      // or initial file opening (getObject). Returning JSON here breaks media viewers.
      // We check for a common MinIO "Not Found" error to return 404, otherwise 500.
      const isNotFoundError =
        e.message?.toLowerCase().includes("not found") ||
        (e.code && e.code === "NoSuchKey");

      if (isNotFoundError) {
        // Return a simple 404 plain text response
        return res.status(404).end("Media file not found in storage.");
      }

      // Return a 500 plain text response for other server errors
      return res.status(500).end("Server error during media stream setup.");
    }
  }
}

// GET /api/media/image/:fileName
// Streams an image file from MinIO (png, jpg, jpeg, webp, etc.)
async function streamImage(req, res) {
  try {
    const { fileName } = req.params;
    if (!fileName)
      return res.status(400).json({ message: "fileName is required" });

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

/**
 * GET /api/media/lesson/:lessonId/slide/:index
 * Streams a single slide PNG — ppt/pptx only.
 * NOTE: We intentionally DO NOT block hidden slides here so the admin can preview them.
 */
async function streamLessonSlide(req, res) {
  try {
    const { lessonId, index } = req.params;
    const i = parseInt(index, 10);
    if (!Number.isFinite(i) || i < 0) {
      return res.status(400).json({ message: "Invalid slide index" });
    }

    const lesson = await Lesson.findById(lessonId).lean();
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const kind = String(lesson.media?.kind || "").toLowerCase();
    if (!["ppt", "pptx", "pdf"].includes(kind)) {
      return res
        .status(400)
        .json({
          message: "Slides are only available for PDF or PPT/PPTX lessons",
        });
    }

    const pages = Array.isArray(lesson.media?.pages) ? lesson.media.pages : [];
    const page = pages[i];
    if (!page) return res.status(404).json({ message: "Slide not found" });

    const objectKey = page.objectKey;
    if (!objectKey) {
      return res.status(404).json({ message: "Slide object missing" });
    }

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "no-store, max-age=0");

    const stream = await minioClient.getObject(bucketName, objectKey);
    stream.on("error", (err) => {
      console.error("MinIO slide stream error:", err);
      if (!res.headersSent) res.status(500).end("Stream error");
    });
    return stream.pipe(res);
  } catch (err) {
    console.error("streamLessonSlide error:", err);
    if (!res.headersSent) {
      res.status(500).json({ message: "Server error", error: err.message });
    }
  }
}

/**
 * GET /api/media/object/:key/stream
 * Stream an image by exact MinIO objectKey (useful for previews after reorders).
 */
async function streamByObjectKey(req, res) {
  try {
    const key = decodeURIComponent(req.params.key || "");
    if (!key) return res.status(400).json({ message: "Missing key" });

    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "no-store, max-age=0");

    const stream = await minioClient.getObject(bucketName, key);
    stream.on("error", (e) => {
      console.error("minio getObject error", e);
      if (!res.headersSent) res.status(500).end("Stream error");
    });
    stream.pipe(res);
  } catch (e) {
    console.error("streamByObjectKey error:", e);
    if (!res.headersSent) res.status(404).json({ message: "Object not found" });
  }
}

/* ---------------------------------------------------------------------- */
/* Exports                                                                */
/* ---------------------------------------------------------------------- */

module.exports = {
  uploadSingle,
  uploadSlideDraft, // optional
  convertLessonPptToDrafts, // ppt/pptx -> pages
  finalizeSlides, // optional: draft -> final
  deleteObject,
  streamLessonMedia,
  streamImage,
  streamLessonSlide,
  streamByObjectKey, // NEW
};
