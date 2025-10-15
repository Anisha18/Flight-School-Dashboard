const express = require("express");
const router = express.Router();
const mediaController = require("../controllers/mediaController");

// Uploads
router.post("/media/upload", mediaController.uploadSingle);
router.post("/media/uploadSlideDraft", mediaController.uploadSlideDraft);

// Convert PPT/PPTX -> draft slides
router.post("/media/lesson/:lessonId/convertSlides", mediaController.convertLessonPptToDrafts);

// Finalize draft slides into lesson pages
router.post("/media/lesson/:lessonId/finalizeSlides", mediaController.finalizeSlides);

// Deletes
router.delete("/media/:objectKey", mediaController.deleteObject);
router.delete("/media", mediaController.deleteObject);

// Streams
router.get("/media/lesson/:lessonId/stream", mediaController.streamLessonMedia);
router.get("/media/image/:fileName", mediaController.streamImage);
router.get("/media/lesson/:lessonId/slide/:index", mediaController.streamLessonSlide);

// Stream by exact MinIO objectKey (works even if the slide is hidden)
router.get("/media/object/:key/stream", mediaController.streamByObjectKey);


module.exports = router;
