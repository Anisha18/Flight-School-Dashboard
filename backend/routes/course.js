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
router.post("/:id/modules", courseController.addModule);   // add module to course
router.delete("/modules/:id", courseController.deleteModule); // delete module
router.put("/module/:id", courseController.updateModuleTitle); // update module title

// Lessons
router.post("/modules/:id/lessons", courseController.addLesson); // add lesson to module
router.delete("/lessons/:id", courseController.deleteLesson); // delete lesson
router.put("/lessons/:id", courseController.updateLessonTitle); // update lesson title
router.put("/lessons/:id/content", courseController.updateLessonContent); // update lesson content

// Per-slide pages (NO extra /api or /course prefix here)
router.get("/lessons/:lessonId/pages", courseController.getLessonPages);   // GET /api/course/lessons/:lessonId/pages
router.put("/lessons/:lessonId/pages", courseController.updateLessonPages);// PUT /api/course/lessons/:lessonId/pages

router.put("/lessons/:id/media", courseController.replaceLessonMedia);    

module.exports = router;