// routes/course.js
const express = require("express");
const router = express.Router();
const courseController = require("../controllers/courseController");

// Media Library
router.get("/library-lite", courseController.listForLibraryLite);

// Courses
router.get("/basic", courseController.getCoursesBasic);
router.get("/", courseController.getAllCourses);
router.post("/", courseController.createCourse);
router.get("/:id", courseController.getCourseById);
router.put("/:id", courseController.updateCourse);
router.delete("/:id", courseController.deleteCourse);
router.put("/:id/status", courseController.updateCourseStatus);

// Modules
router.post("/:id/modules", courseController.addModule);
router.delete("/modules/:id", courseController.deleteModule);
router.put("/module/:id", courseController.updateModuleTitle); 

// Lessons
router.post("/modules/:id/lessons", courseController.addLesson); 
router.delete("/lessons/:id", courseController.deleteLesson); 
router.put("/lessons/:id", courseController.updateLessonTitle); 
router.put("/lessons/:id/content", courseController.updateLessonContent); 

// Per-slide pages (NO extra /api or /course prefix here)
router.get("/lessons/:lessonId/pages", courseController.getLessonPages); 
router.put("/lessons/:lessonId/pages", courseController.updateLessonPages); 

router.put("/lessons/:id/media", courseController.replaceLessonMedia);

module.exports = router;
