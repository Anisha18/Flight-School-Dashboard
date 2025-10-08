const express = require("express");
const router = express.Router();
const courseController = require("../controllers/courseController");

// Media Library
router.get("/library-lite", courseController.listForLibraryLite);

// Courses
router.get("/:id", courseController.getCourseById);
router.post("/", courseController.createCourse);
router.get("/", courseController.getAllCourses);
router.put("/:id", courseController.updateCourse);
router.delete("/:id", courseController.deleteCourse);
router.put("/:id/status", courseController.updateCourseStatus);

// Modules
router.post("/:id/modules", courseController.addModule);   // add module to course
router.delete("/modules/:id", courseController.deleteModule); // delete module
router.put("/module/:id", courseController.updateModuleTitle); // update module title

// Lessons
router.post("/modules/:id/lessons", courseController.addLesson); // add lesson to module
router.delete("/lessons/:id", courseController.deleteLesson); // delete lesson
router.put("/lessons/:id", courseController.updateLessonTitle); // update lesson title

// 👈 NEW: LESSON FILE ROUTES
// Upload a file to a specific lesson (lessonId in params)
router.post("/lessons/:lessonId/files", courseController.uploadLessonFile); 

// Get all files for a lesson (lessonId in params)
router.get("/lessons/:lessonId/files", courseController.getLessonFiles); 

// Delete a specific file from a lesson (lessonId and fileName in params)
router.delete("/lessons/:lessonId/files/:fileName", courseController.deleteLessonFile); 


module.exports = router;
