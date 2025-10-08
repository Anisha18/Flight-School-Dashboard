const Course = require("../models/courseModel");
const Module = require("../models/moduleModel");
const Lesson = require("../models/lessonModel");
const Enrolment = require("../models/enrolmentModel"); 
const User = require("../models/userModel");           
const { version } = require("mongoose");
const escapeRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 👈 NEW: Import MinIO Utility Functions
const { uploadFileToMinio, deleteFileFromMinio } = require('../utils/uploadutils'); // ADJUST PATH AS NEEDED

// ---- Utility: hydrate course with modules + lessons ----
async function hydrateCourse(courseId) {
  let course = await Course.findById(courseId)
    .populate("accessGroups", "_id name") // Populate groups
    .lean();

  if (!course) return null;

  // Extract Module IDs (DBRef or ObjectId)
  const moduleIds = (course.modules || []).map(m => m?.$id || m?.oid || m);

  // Fetch modules
  let modules = await Module.find({ _id: { $in: moduleIds } }).lean();

  // For each module, fetch lessons
  for (let mod of modules) {
    const lessonIds = (mod.lessons || []).map(l => l?.$id || l?.oid || l);
    // NOTE: The Lesson schema now includes 'files' metadata
    mod.lessons = await Lesson.find({ _id: { $in: lessonIds } }).lean();
  }

  course.modules = modules;
  return course;
}

// ---- Get course by ID ----
exports.getCourseById = async (req, res) => {
  try {
    const course = await hydrateCourse(req.params.id);
    if (!course) return res.status(404).json({ message: "Course not found" });
    res.status(200).json(course);
  } catch (error) {
    console.error("Error fetching course:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Create a new course (optionally with module + lesson) ----
exports.createCourse = async (req, res) => {
  try {
    const { title, moduleTitle, lessonTitle, accessGroups } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Course title is required." });
    }

    // Check if course with same title already exists (case-insensitive)
    const existing = await Course.findOne({
      title: { $regex: `^${escapeRx(title.trim())}$`, $options: "i" },
    }).lean();

    if (existing) {
      return res
        .status(400)
        .json({ message: "A course with this title already exists." });
    }

    const newCourse = new Course({
      title: title.trim(),
      modules: [],
      accessGroups: accessGroups || [] // default empty array
    });
    await newCourse.save();

    // Optional module
    if (moduleTitle) {
      const newModule = new Module({
        title: moduleTitle.trim(),
        courseId: newCourse._id,
        lessons: [],
        order: 0
      });
      await newModule.save();

      if (lessonTitle) {
        const newLesson = new Lesson({
          title: lessonTitle.trim(),
          moduleId: newModule._id,
          order: 0,
          completed: false,
          tags: []
        });
        await newLesson.save();

        newModule.lessons.push(newLesson._id);
        await newModule.save();
      }

      newCourse.modules.push(newModule._id);
      await newCourse.save();
    }

    const hydrated = await hydrateCourse(newCourse._id);
    res.status(201).json({
      message: "Course created successfully",
      course: hydrated
    });
  } catch (error) {
    console.error("Error creating course:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};



// ---- Update course ----
exports.updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = {};

    if (req.body.title) {
      const newTitle = req.body.title.trim();

      // Prevent empty title
      if (!newTitle) {
        return res.status(400).json({ message: "Course title cannot be empty." });
      }

      // Check if another course already has this title
      const existing = await Course.findOne({
        _id: { $ne: id }, // exclude the current course
        title: { $regex: `^${escapeRx(newTitle)}$`, $options: "i" }
      }).lean();

      if (existing) {
        return res
          .status(400)
          .json({ message: "A course with this title already exists." });
      }

      updateData.title = newTitle;
    }

    if (req.body.description) updateData.description = req.body.description;
    if (req.body.shortTitle) updateData.shortTitle = req.body.shortTitle;
    if (req.body.accessGroups) updateData.accessGroups = req.body.accessGroups;
    updateData.$inc = { version: 1 };

    const updated = await Course.findByIdAndUpdate(id, updateData, { new: true });
    if (!updated) return res.status(404).json({ message: "Course not found" });

    const hydrated = await hydrateCourse(id);
    res.status(200).json({ message: "Course updated", course: hydrated });
  } catch (error) {
    console.error("Error updating course:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


// ---- Delete course (cascade modules + lessons) ----
exports.deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;

    const course = await Course.findById(id).lean();
    if (!course) return res.status(404).json({ message: "Course not found" });

    const moduleIds = (course.modules || []).map(m => m?.$id || m);
    const modules = await Module.find({ _id: { $in: moduleIds } });

    // 1. Cascade delete lessons and their files
    for (const mod of modules) {
      const lessonIds = (mod.lessons || []).map(l => l?.$id || l);
      
      const lessonsToDelete = await Lesson.find({ _id: { $in: lessonIds } });
      
      for (const lesson of lessonsToDelete) {
          // Delete associated files from MinIO
          if (lesson.files && lesson.files.length > 0) {
              for (const file of lesson.files) {
                  // Use utility for MinIO delete
                  await deleteFileFromMinio(file.fileName).catch(err => {
                      console.error(`Failed to cleanup MinIO file ${file.fileName} during course delete: ${err.message}`);
                      // Continue loop to ensure DB cleanup happens
                  });
              }
          }
      }
      
      await Lesson.deleteMany({ _id: { $in: lessonIds } });
    }

    // 2. Delete modules and course
    await Module.deleteMany({ _id: { $in: moduleIds } });
    await Course.findByIdAndDelete(id);

    res.status(200).json({ message: "Course deleted" });
  } catch (error) {
    console.error("Error deleting course:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Add a module ----
exports.addModule = async (req, res) => {
  try {
    const { id } = req.params;              // courseId
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Module title is required." });
    }

    const course = await Course.findById(id).lean();
    if (!course) return res.status(404).json({ message: "Course not found" });

    // Prevent duplicate titles (case-insensitive) within the same course
    // Prevent duplicate titles (case-insensitive) within the same course
    const attempted = (title || "").trim();
    const dup = await Module.findOne({
      courseId: id,
      title: { $regex: `^${escapeRx(attempted)}$`, $options: "i" },
    }).lean();

    if (dup) {
      return res
        .status(400)
        .json({ message: `A module with "${dup.title}" already exists in this course.` });
    }

    // Append at the end: order = current max + 1
    const last = await Module.find({ courseId: id })
      .sort({ order: -1 })
      .limit(1)
      .lean();
    const order = (last[0]?.order ?? -1) + 1;

    const newModule = await Module.create({
      title: title.trim(),
      courseId: id,
      lessons: [],
      order,
    });

    // attach to course.modules 
    await Course.updateOne({ _id: id }, { $push: { modules: newModule._id } });

    const hydrated = await hydrateCourse(id);
    res.status(201).json({ message: "Module added", course: hydrated });
  } catch (err) {
    console.error("addModule error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ---- Delete a module ----
exports.deleteModule = async (req, res) => {
  try {
    const { id } = req.params; // moduleId

    const module = await Module.findById(id);
    if (!module) return res.status(404).json({ message: "Module not found" });

    // 1. Get lessons and delete their files
    const lessonIds = (module.lessons || []).map(l => l?.$id || l);
    const lessonsToDelete = await Lesson.find({ _id: { $in: lessonIds } });
    
    for (const lesson of lessonsToDelete) {
        if (lesson.files && lesson.files.length > 0) {
            for (const file of lesson.files) {
                await deleteFileFromMinio(file.fileName).catch(err => {
                    console.error(`Failed to cleanup MinIO file ${file.fileName} during module delete: ${err.message}`);
                });
            }
        }
    }

    // 2. Delete DB documents
    await Lesson.deleteMany({ _id: { $in: lessonIds } });
    await Module.findByIdAndDelete(id);

    await Course.updateOne({ _id: module.courseId }, { $pull: { modules: module._id } });

    const hydrated = await hydrateCourse(module.courseId);
    res.status(200).json({ message: "Module deleted", course: hydrated });
  } catch (error) {
    console.error("Error deleting module:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update module title
exports.updateModuleTitle = async (req, res) => {
  try {
    const { id } = req.params; // moduleId
    let { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }
    title = title.trim();

    // Find module first to get its courseId
    const mod = await Module.findById(id).lean();
    if (!mod) return res.status(404).json({ message: "Module not found" });

    // Prevent duplicate titles in the same course (case-insensitive)
    const attempted = (title || "").trim();
    const dup = await Module.findOne({
      _id: { $ne: id },
      courseId: mod.courseId,
      title: { $regex: `^${escapeRx(attempted)}$`, $options: "i" },
    }).lean();

    if (dup) {
      return res
        .status(400)
        .json({ message: `A module with "${dup.title}" already exists in this course.` });
    }

    const updatedModule = await Module.findByIdAndUpdate(
      id,
      { title },
      { new: true }
    );

    // Hydrate the parent course so UI refreshes
    const hydrated = await hydrateCourse(mod.courseId);
    res.status(200).json({ message: "Module updated", course: hydrated });
  } catch (error) {
    console.error("Error updating module:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


// ---- Add a lesson ----
exports.addLesson = async (req, res) => {
  try {
    const { id } = req.params; // moduleId
    const { title } = req.body;

    const module = await Module.findById(id); // keep the real doc (not .lean yet)
    if (!module) return res.status(404).json({ message: "Module not found" });

    const trimmed = (title || "").trim();
    if (!trimmed) {
      return res.status(400).json({ message: "Lesson title is required." });
    }

    // Duplicate check (case-insensitive) within this module
    const dup = await Lesson.findOne({
      moduleId: id,
      title: { $regex: `^${escapeRx(trimmed)}$`, $options: "i" },
    }).lean();

    if (dup) {
      const modTitle = module.title || "this module";
      return res.status(400).json({
        message: `A lesson titled "${dup.title}" already exists in module "${modTitle}".`,
        moduleTitle: modTitle,
        duplicateTitle: dup.title,
        code: "DUPLICATE_LESSON_TITLE",
      });
    }

    const order = await Lesson.countDocuments({ moduleId: id });
    const newLesson = await Lesson.create({ title: trimmed, moduleId: id, order });

    await Module.updateOne({ _id: id }, { $push: { lessons: newLesson._id } });

    const hydrated = await hydrateCourse(module.courseId);
    res.status(201).json({ message: "Lesson added", course: hydrated });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};


// ---- Delete a lesson (UPDATED for MinIO cleanup) ----
exports.deleteLesson = async (req, res) => {
  try {
    const { id } = req.params; // lessonId

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    // 1. Delete associated files from MinIO
    if (lesson.files && lesson.files.length > 0) {
        for (const file of lesson.files) {
            await deleteFileFromMinio(file.fileName).catch(err => {
                console.error(`Failed to cleanup MinIO file ${file.fileName} during lesson delete: ${err.message}`);
                // Proceed to delete DB record even if file deletion fails
            });
        }
    }
    
    // 2. Delete DB records
    await Lesson.findByIdAndDelete(id);
    await Module.updateOne({ _id: lesson.moduleId }, { $pull: { lessons: lesson._id } });

    // Find course ID (assuming moduleId contains courseId, as implied by hydrateCourse)
    const moduleDoc = await Module.findById(lesson.moduleId).select('courseId').lean();
    const courseId = moduleDoc?.courseId;

    const hydrated = await hydrateCourse(courseId);
    res.status(200).json({ message: "Lesson deleted", course: hydrated });
  } catch (error) {
    console.error("Error deleting lesson:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Update lesson title ----
exports.updateLessonTitle = async (req, res) => {
  try {
    const { id } = req.params; // lessonId
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Lesson title is required." });
    }

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const trimmedTitle = title.trim();

    // Grab the module title for nicer error text
    const moduleDoc = await Module.findById(lesson.moduleId).select("title courseId").lean();

    const duplicate = await Lesson.findOne({
      _id: { $ne: id },
      moduleId: lesson.moduleId,
      title: { $regex: `^${escapeRx(trimmedTitle)}$`, $options: "i" },
    }).lean();

    if (duplicate) {
      const modTitle = moduleDoc?.title || "this module";
      return res.status(400).json({
        message: `A lesson titled "${duplicate.title}" already exists in module "${modTitle}".`,
        moduleTitle: modTitle,
        duplicateTitle: duplicate.title,
        code: "DUPLICATE_LESSON_TITLE",
      });
    }

    await Lesson.findByIdAndUpdate(id, { title: trimmedTitle }, { new: true });

    const hydrated = await hydrateCourse(moduleDoc?.courseId || lesson.moduleId?.courseId);
    res.status(200).json({ message: "Lesson updated", course: hydrated });
  } catch (error) {
    console.error("Error updating lesson:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


// === NEW FILE UPLOAD/DELETE HANDLERS ===

/**
 * POST /api/lessons/:lessonId/files
 * Uploads a file, saves it to MinIO, and updates the lesson document.
 */
exports.uploadLessonFile = async (req, res) => {
  const { lessonId } = req.params;
  // Assume the file is sent under the field name 'file'
  const file = req.files ? req.files.file : null; 
  let fileMetadata = null; 

  if (!file) {
    return res.status(400).json({ message: 'No file uploaded. Please ensure the file field is named "file".' });
  }

  try {
    // 1. Upload the file to MinIO (using the utility function)
    fileMetadata = await uploadFileToMinio(file); 
    
    // 2. Update the lesson document in MongoDB
    const updatedLesson = await Lesson.findByIdAndUpdate(
      lessonId,
      { $push: { files: fileMetadata } },
      { new: true, runValidators: true }
    ).select('moduleId'); // Only need moduleId for hydration

    if (!updatedLesson) {
      // If lesson not found, file uploaded, so must clean up MinIO
      await deleteFileFromMinio(fileMetadata.fileName);
      return res.status(404).json({ message: 'Lesson not found. File upload aborted and cleaned up.' });
    }

    // 3. Hydrate and respond
    const moduleDoc = await Module.findById(updatedLesson.moduleId).select('courseId').lean();
    const courseId = moduleDoc?.courseId;
    const hydrated = await hydrateCourse(courseId);

    res.status(200).json({
      message: 'File uploaded and metadata saved successfully',
      course: hydrated,
      file: fileMetadata,
    });
  } catch (error) {
    console.error('Upload lesson file error:', error);
    
    // CRITICAL: Clean up MinIO if database save failed or validation failed
    if (fileMetadata && fileMetadata.fileName) {
        deleteFileFromMinio(fileMetadata.fileName).catch(err => console.error("Cleanup failed after DB error:", err));
    }
    
    const statusCode = error.message.includes('Invalid file type') ? 400 : 500;
    res.status(statusCode).json({ 
        message: 'Server error during file upload', 
        error: error.message 
    });
  }
};

/**
 * DELETE /api/lessons/:lessonId/files/:fileName
 * Deletes a file from MinIO and removes its metadata from the lesson document.
 */
exports.deleteLessonFile = async (req, res) => {
  const { lessonId, fileName } = req.params; 

  try {
    // 1. Remove the file metadata from the lesson document
    const updatedLesson = await Lesson.findByIdAndUpdate(
      lessonId,
      { $pull: { files: { fileName: fileName } } }, // Match using the unique MinIO key
      { new: true }
    ).select('moduleId'); // Only need moduleId for hydration

    if (!updatedLesson) {
      return res.status(404).json({ message: 'Lesson not found.' });
    }

    // 2. Delete the file from MinIO (utility handles "file not found" gracefully)
    await deleteFileFromMinio(fileName);

    // 3. Hydrate and respond
    const moduleDoc = await Module.findById(updatedLesson.moduleId).select('courseId').lean();
    const courseId = moduleDoc?.courseId;
    const hydrated = await hydrateCourse(courseId);

    res.status(200).json({ 
        message: 'File deleted successfully from lesson and MinIO', 
        course: hydrated 
    });
  } catch (error) {
    console.error('Delete lesson file error:', error);
    res.status(500).json({ 
        message: 'Server error during file deletion', 
        error: error.message 
    });
  }
};

/**
 * GET /api/lessons/:lessonId/files
 * Retrieves all file metadata for a specific lesson (optional, data already comes with hydrateCourse)
 */
exports.getLessonFiles = async (req, res) => {
    try {
        const { lessonId } = req.params;
        const lesson = await Lesson.findById(lessonId).select('files title moduleId').lean();

        if (!lesson) {
            return res.status(404).json({ message: 'Lesson not found.' });
        }
        
        // Find course ID to return the whole course for UI consistency
        const moduleDoc = await Module.findById(lesson.moduleId).select('courseId').lean();
        const courseId = moduleDoc?.courseId;
        const hydrated = await hydrateCourse(courseId);


        res.status(200).json({
            message: "Lesson files retrieved successfully",
            lessonTitle: lesson.title,
            files: lesson.files,
            course: hydrated // Return hydrated course for easy UI update
        });
    } catch (error) {
        console.error('Retrieve lesson files error:', error);
        res.status(500).json({ message: 'Server error while retrieving files', error: error.message });
    }
};


// ---- Get all courses (list view) ----
exports.getAllCourses = async (req, res) => {
// ... (no changes needed)
  try {
    const courses = await Course.find({})
      .populate("accessGroups", "_id name") // optional: include group names
      .lean();

    res.status(200).json(courses);
  } catch (error) {
    console.error("Error fetching courses:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// === Media Library: DISTINCT enabled users per course via accessGroups (simple) ===
exports.listForLibraryLite = async (req, res) => {
// ... (no changes needed)
  try {
    const rows = await Course.aggregate([
      {
        $project: {
          title: 1,
          published: 1,
          version: 1,
          updatedAt: 1,
          accessGroups: { $ifNull: ["$accessGroups", []] }, // ObjectId[]
        },
      },
      {
        $lookup: {
          from: "user",                         
          let: { ag: "$accessGroups" },
          pipeline: [
            { $match: { enabled: true } },      // count only enabled users
            {
              $match: {
                $expr: {
                  $gt: [
                    {
                      $size: {
                        $setIntersection: [
                          { $ifNull: ["$groups", []] }, // ObjectId[] on user
                          { $ifNull: ["$$ag", []] },    // ObjectId[] from course
                        ],
                      },
                    },
                    0,
                  ],
                },
              },
            },
            { $count: "n" },
          ],
          as: "userCounts",
        },
      },
      {
        $addFields: {
          studentsEnrolled: { $ifNull: [{ $arrayElemAt: ["$userCounts.n", 0] }, 0] },
        },
      },
      {
        $project: {
          _id: 1,
          title: 1,
          published: 1,
          version: 1,
          updatedAt: 1,
          studentsEnrolled: 1,
        },
      },
    ]);

    const payload = rows.map((c) => ({
      id: String(c._id),
      name: c.title,
      studentsEnrolled: c.studentsEnrolled,
      status: c.published ? "Active" : "Inactive",
      version: c.version,
      updatedAt: c.updatedAt,
    }));

    res.status(200).json(payload);
  } catch (err) {
    console.error("listForLibraryLite error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

exports.updateCourseStatus = async (req, res) => {
// ... (no changes needed)
  try {
    const { id } = req.params;
    const { status } = req.body; // expected "Active" or "Inactive"

    if (!["Active", "Inactive"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const published = status === "Active"; // convert to boolean

    const updatedCourse = await Course.findByIdAndUpdate(
      id,
      { published },
      { new: true }
    );

    if (!updatedCourse) return res.status(404).json({ message: "Course not found" });

    res.status(200).json({
      message: "Course status updated successfully",
      course: {
        id: updatedCourse._id,
        title: updatedCourse.title,
        published: updatedCourse.published,
        status: updatedCourse.published ? "Active" : "Inactive"
      }
    });
  } catch (error) {
    console.error("Error updating course status:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
