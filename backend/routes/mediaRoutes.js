const express = require("express");
const router = express.Router();
const mediaController = require("../controllers/mediaController");
router.post("/media/upload", mediaController.uploadSingle);
router.delete("/media/:objectKey", mediaController.deleteObject);
router.get("/media/lesson/:lessonId/stream", mediaController.streamLessonMedia);
router.get("/media/image/:fileName", mediaController.streamImage);
module.exports = router;
