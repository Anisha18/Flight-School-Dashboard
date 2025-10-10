// controllers/courseController.js
const Course = require("../models/courseModel");
const Module = require("../models/moduleModel");
const Lesson = require("../models/lessonModel");
const Enrolment = require("../models/enrolmentModel");
const User = require("../models/userModel");
const { version } = require("mongoose");
const { deleteFileFromMinio } = require("../utils/minioUpload"); 
const escapeRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---- Utility: hydrate course with modules + lessons ----
async function hydrateCourse(courseId) {
  let course = await Course.findById(courseId)
    .populate("accessGroups", "_id name")
    .lean();

  if (!course) return null;

  // Extract Module IDs (DBRef or ObjectId)
  const moduleIds = (course.modules || []).map(m => m?.$id || m?.oid || m);

  // Fetch modules
  let modules = await Module.find({ _id: { $in: moduleIds } }).lean();

  // For each module, fetch lessons
  for (let mod of modules) {
    const lessonIds = (mod.lessons || []).map(l => l?.$id || l?.oid || l);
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
      accessGroups: accessGroups || [],
    });
    await newCourse.save();

    // Optional module
    if (moduleTitle) {
      const newModule = new Module({
        title: moduleTitle.trim(),
        courseId: newCourse._id,
        lessons: [],
        order: 0,
      });
      await newModule.save();

      if (lessonTitle) {
        const newLesson = new Lesson({
          title: lessonTitle.trim(),
          moduleId: newModule._id,
          order: 0,
          completed: false,
          tags: [],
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
      course: hydrated,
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

      if (!newTitle) {
        return res
          .status(400)
          .json({ message: "Course title cannot be empty." });
      }

      // Check if another course already has this title
      const existing = await Course.findOne({
        _id: { $ne: id },
        title: { $regex: `^${escapeRx(newTitle)}$`, $options: "i" },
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

    for (const mod of modules) {
      const lessonIds = (mod.lessons || []).map(l => l?.$id || l);
      await Lesson.deleteMany({ _id: { $in: lessonIds } });
    }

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
    const { id } = req.params; // courseId
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Module title is required." });
    }

    const course = await Course.findById(id).lean();
    if (!course) return res.status(404).json({ message: "Course not found" });

    // Prevent duplicate titles (case-insensitive) within the same course
    const attempted = (title || "").trim();
    const dup = await Module.findOne({
      courseId: id,
      title: { $regex: `^${escapeRx(attempted)}$`, $options: "i" },
    }).lean();

    if (dup) {
      return res.status(400).json({
        message: `A module with "${dup.title}" already exists in this course.`,
      });
    }

    // order = current max + 1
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

    const lessonIds = (module.lessons || []).map(l => l?.$id || l);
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

// ---- Update module title ----
exports.updateModuleTitle = async (req, res) => {
  try {
    const { id } = req.params; // moduleId
    let { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }
    title = title.trim();

    const mod = await Module.findById(id).lean();
    if (!mod) return res.status(404).json({ message: "Module not found" });

    const attempted = (title || "").trim();
    const dup = await Module.findOne({
      _id: { $ne: id },
      courseId: mod.courseId,
      title: { $regex: `^${escapeRx(attempted)}$`, $options: "i" },
    }).lean();

    if (dup) {
      return res.status(400).json({
        message: `A module with "${dup.title}" already exists in this course.`,
      });
    }

    await Module.findByIdAndUpdate(id, { title }, { new: true });

    const hydrated = await hydrateCourse(mod.courseId);
    res.status(200).json({ message: "Module updated", course: hydrated });
  } catch (error) {
    console.error("Error updating module:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Add a lesson (now supports optional media from MinIO) ----
exports.addLesson = async (req, res) => {
  try {
    const { id } = req.params; // moduleId
    const { title, file } = req.body; // file?: { fileName, fileUrl, mime, size }

    const module = await Module.findById(id);
    if (!module) return res.status(404).json({ message: "Module not found" });

    const trimmed = (title || "").trim();
    if (!trimmed) {
      return res.status(400).json({ message: "Lesson title is required." });
    }

    // Duplicate check within this module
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

    // Optional media subdocument (comes from /api/media/upload result)
    let media = null;
    if (file?.fileName && file?.mime) {
      const m = String(file.mime).toLowerCase();
      let kind = null;
      if (m === "video/mp4") kind = "mp4";
      else if (m === "application/pdf") kind = "pdf";
      else if (m === "application/vnd.ms-powerpoint") kind = "ppt";
      else if (m === "application/vnd.openxmlformats-officedocument.presentationml.presentation") kind = "pptx";

      if (kind) {
        media = {
          kind,                 // "mp4" | "pdf" | "ppt" | "pptx"
          mime: file.mime,
          size: Number(file.size || 0),
          objectKey: file.fileName,      // MinIO object key from /media/upload
          fileUrl: file.fileUrl || "",   // optional (public-read buckets)
          pages: [],                     // future: per page for slides
        };
      }
    }

    const order = await Lesson.countDocuments({ moduleId: id });
    const newLesson = await Lesson.create({
      title: trimmed,
      moduleId: id,
      order,
      media, // attach if present
    });

    await Module.updateOne({ _id: id }, { $push: { lessons: newLesson._id } });

    const hydrated = await hydrateCourse(module.courseId);
    res
      .status(201)
      .json({ message: "Lesson added", lesson: newLesson, course: hydrated });
  } catch (err) {
    console.error("addLesson error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ---- Delete a lesson (also delete media object in MinIO if present) ----
exports.deleteLesson = async (req, res) => {
  try {
    const { id } = req.params; // lessonId

    const lesson = await Lesson.findById(id).lean();
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    // Find parent module to hydrate its course
    const moduleDoc = await Module.findById(lesson.moduleId)
      .select("courseId")
      .lean();
    if (!moduleDoc)
      return res.status(404).json({ message: "Parent module not found" });

    // Best-effort cleanup in MinIO
    if (lesson.media?.objectKey) {
      try {
        await deleteFileFromMinio(lesson.media.objectKey);
      } catch (e) {
        console.warn("MinIO cleanup:", e.message);
      }
    }

    await Lesson.findByIdAndDelete(id);
    await Module.updateOne(
      { _id: lesson.moduleId },
      { $pull: { lessons: lesson._id } }
    );

    const hydrated = await hydrateCourse(moduleDoc.courseId);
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

    // Grab the module title and courseId for nicer error/hydrate
    const moduleDoc = await Module.findById(lesson.moduleId)
      .select("title courseId")
      .lean();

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

    const hydrated = await hydrateCourse(
      moduleDoc?.courseId || lesson.moduleId?.courseId
    );
    res.status(200).json({ message: "Lesson updated", course: hydrated });
  } catch (error) {
    console.error("Error updating lesson:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Get a single lesson by ID ----
exports.getLessonById = async (req, res) => {
  try {
    const courses = await Course.find({})
      .populate("accessGroups", "_id name")
      .lean();

    res.status(200).json({
      lesson,
      module: moduleDoc ? { _id: moduleDoc._id, title: moduleDoc.title } : null,
    });
  } catch (error) {
    console.error("Error fetching lesson:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// ---- Upload or update lesson content ----
exports.uploadLessonContent = async (req, res) => {
  try {
    const { id } = req.params;
    const { editorJs, tags, completed } = req.body;

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    // Basic validation
    if (!editorJs || typeof editorJs !== "object") {
      return res.status(400).json({ message: "Invalid or missing editorJs content." });
    }

    // Update fields
    lesson.editorJs = editorJs;
    if (Array.isArray(tags)) {
      lesson.tags = tags;
    } else if (!tags) {
      // Optional: extract tags from <editorjs-style> IDs
      const extractedTags = [];
      for (const block of editorJs.blocks || []) {
        if (block.type === "paragraph" && block.data?.text?.includes("editorjs-style")) {
          const match = block.data.text.match(/id="([^"]+)"/);
          if (match) extractedTags.push(match[1]);
        }
      }
      lesson.tags = extractedTags;
    }

    if (typeof completed === "boolean") {
      lesson.completed = completed;
    }

    await lesson.save();

    res.status(200).json({
      message: "Lesson content updated successfully",
      lesson,
    });
  } catch (error) {
    console.error("Error uploading lesson content:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// === Media Library: DISTINCT enabled users per course via accessGroups (simple) ===
exports.listForLibraryLite = async (req, res) => {
  try {
    const rows = await Course.aggregate([
      {
        $project: {
          title: 1,
          published: 1,
          version: 1,
          updatedAt: 1,
          accessGroups: { $ifNull: ["$accessGroups", []] },
        },
      },
      {
        $lookup: {
          from: "user",
          let: { ag: "$accessGroups" },
          pipeline: [
            { $match: { enabled: true } },
            {
              $match: {
                $expr: {
                  $gt: [
                    {
                      $size: {
                        $setIntersection: [
                          { $ifNull: ["$groups", []] },
                          { $ifNull: ["$$ag", []] },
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
          studentsEnrolled: {
            $ifNull: [{ $arrayElemAt: ["$userCounts.n", 0] }, 0],
          },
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
  try {
    const { id } = req.params;
    const { status } = req.body; // expected "Active" or "Inactive"

    if (!["Active", "Inactive"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const published = status === "Active";

    const updatedCourse = await Course.findByIdAndUpdate(
      id,
      { published },
      { new: true }
    );

    if (!updatedCourse)
      return res.status(404).json({ message: "Course not found" });

    res.status(200).json({
      message: "Course status updated successfully",
      course: {
        id: updatedCourse._id,
        title: updatedCourse.title,
        published: updatedCourse.published,
        status: updatedCourse.published ? "Active" : "Inactive",
      },
    });
  } catch (error) {
    console.error("Error updating course status:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
