const express = require("express");
const router = express.Router();
const mediaController = require("../controllers/mediaController");

// Uploads
router.post("/media/upload", mediaController.uploadSingle);
router.post("/media/uploadSlideDraft", mediaController.uploadSlideDraft);

// Convert PPT/PPTX -> draft slides
router.post(
  "/media/lesson/:lessonId/convertSlides",
  mediaController.convertLessonPptToDrafts
);

// Finalize draft slides into lesson pages
router.post(
  "/media/lesson/:lessonId/finalizeSlides",
  mediaController.finalizeSlides
);

// Deletes
router.delete("/media/:objectKey", mediaController.deleteObject);
router.delete("/media", mediaController.deleteObject);

// Streams
router.get("/media/lesson/:lessonId/stream", mediaController.streamLessonMedia);
router.get("/media/image/:fileName", mediaController.streamImage);
router.get(
  "/media/lesson/:lessonId/slide/:index",
  mediaController.streamLessonSlide
);

// Stream by exact MinIO objectKey (works even if the slide is hidden)
router.get("/media/object/:key/stream", mediaController.streamByObjectKey);

router.get(/^\/media\/stream\/(.+)$/, async (req, res) => {
  try {
    const { minioClient, bucketName } = require("../utils/minioUpload");
    // The (.+) capture gives us req.params[0]
    const objectKey = decodeURIComponent(req.params[0]);
    console.log(`[stream-any] Fetching from MinIO: ${objectKey}`);

    const stream = await minioClient.getObject(bucketName, objectKey);

    // Detect content type
    if (objectKey.endsWith(".png")) res.type("image/png");
    else if (objectKey.endsWith(".jpg") || objectKey.endsWith(".jpeg"))
      res.type("image/jpeg");
    else if (objectKey.endsWith(".pdf")) res.type("application/pdf");
    else res.type("application/octet-stream");

    stream.pipe(res);
  } catch (err) {
    console.error("[stream-any] error:", err.message);
    res.status(404).json({ message: "File not found" });
  }
});

module.exports = router;
