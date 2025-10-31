// controllers/courseController.js
const Course = require("../models/courseModel");
const Module = require("../models/moduleModel");
const Lesson = require("../models/lessonModel");
const Enrolment = require("../models/enrolmentModel");
const mongoose = require("mongoose");
const User = require("../models/userModel");
const { version } = require("mongoose");
const {
  deleteFileFromMinio,
  minioClient,
  bucketName,
} = require("../utils/minioUpload");
const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pdfPoppler = require("pdf-poppler");
const os = require("os");
const path = require("path");
const fs = require("fs");



// Bulk delete everything under a prefix (e.g., lessons/<lessonId>/slides/)
async function deleteAllWithPrefix(prefix) {
  return new Promise((resolve) => {
    const names = [];
    const stream = minioClient.listObjectsV2(bucketName, prefix, true);
    stream.on("data", (obj) => obj?.name && names.push(obj.name));
    stream.on("error", (err) => {
      console.warn(
        "MinIO listObjectsV2 error for prefix",
        prefix,
        err?.message || err
      );
      resolve(0);
    });
    stream.on("end", async () => {
      if (names.length === 0) return resolve(0);
      const BATCH = 1000;
      let removed = 0;
      for (let i = 0; i < names.length; i += BATCH) {
        const chunk = names.slice(i, i + BATCH);
        try {
          await minioClient.removeObjects(bucketName, chunk);
          removed += chunk.length;
        } catch (e) {
          console.warn(
            "MinIO removeObjects error, falling back:",
            e?.message || e
          );
          for (const k of chunk) {
            try {
              await minioClient.removeObject(bucketName, k);
              removed += 1;
            } catch (e2) {
              console.warn("MinIO removeObject error:", k, e2?.message || e2);
            }
          }
        }
      }
      resolve(removed);
    });
  });
}

// Delete all slide images for a lesson and the original uploaded object
async function cleanupLessonMediaBlobs(lesson) {
  try {
    const prefix = `lessons/${lesson._id}/slides/`;
    await deleteAllWithPrefix(prefix);
  } catch (e) {
    console.warn(
      "MinIO cleanup slides prefix failed:",
      lesson?._id,
      e?.message || e
    );
  }

  try {
    if (lesson?.media?.objectKey) {
      await deleteFileFromMinio(lesson.media.objectKey);
    }
  } catch (e) {
    console.warn(
      "MinIO cleanup original object failed:",
      lesson?.media?.objectKey,
      e?.message || e
    );
  }
}




async function hydrateCourse(courseId) {
  let course = await Course.findById(courseId)
    .populate("accessGroups", "_id name")
    .lean();

  if (!course) return null;

  const moduleIds = (course.modules || []).map((m) => m?.$id || m?.oid || m);
  let modules = await Module.find({ _id: { $in: moduleIds } }).lean();

  for (let mod of modules) {
    const lessonIds = (mod.lessons || []).map((l) => l?.$id || l?.oid || l);
    mod.lessons = await Lesson.find({ _id: { $in: lessonIds } }).lean();
  }

  course.modules = modules;
  return course;
}


function triggerSlideConversion(req, lessonId) {
  try {
    const base = `${req.protocol}://${req.get("host")}`;
    
    fetch(`${base}/api/media/lesson/${lessonId}/convertSlides`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    }).catch((err) => {
      console.warn(
        "[convertSlides] background trigger failed:",
        err?.message || err
      );
    });
  } catch (e) {
    console.warn("[convertSlides] trigger error:", e?.message || e);
  }
}



// Get course according to ID with full modules + lessons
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
// Create a new course (with optional first module + lesson)
exports.createCourse = async (req, res) => {
  try {
    
    const { title, moduleTitle, lessonTitle, accessGroups, file } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Course title is required." });
    }

    
    const existing = await Course.findOne({
      title: { $regex: `^${escapeRx(title.trim())}$`, $options: "i" },
    }).lean();
    if (existing) {
      return res
        .status(400)
        .json({ message: "A course with this title already exists." });
    }

    
    const hasLessonData =
      (lessonTitle && lessonTitle.trim()) || (file?.fileName && file?.mime);

    if (hasLessonData && (!moduleTitle || !moduleTitle.trim())) {
      return res.status(400).json({
        message: "Cannot create a lesson without a module name.",
      });
    }

    // Create course
    const newCourse = await Course.create({
      title: title.trim(),
      modules: [],
      accessGroups: accessGroups || [],
    });

   
    if (moduleTitle && moduleTitle.trim()) {
      const attemptedModule = moduleTitle.trim();

      const dupMod = await Module.findOne({
        courseId: newCourse._id,
        title: { $regex: `^${escapeRx(attemptedModule)}$`, $options: "i" },
      }).lean();
      if (dupMod) {
        return res.status(400).json({
          message: `A module with "${dupMod.title}" already exists in this course.`,
        });
      }

      
      const last = await Module.find({ courseId: newCourse._id })
        .sort({ order: -1 })
        .limit(1)
        .lean();
      const order = (last[0]?.order ?? -1) + 1;

      const newModule = await Module.create({
        title: attemptedModule,
        courseId: newCourse._id,
        lessons: [],
        order,
      });

      
      const hasUpload = file?.fileName && file?.mime;
      if ((lessonTitle && lessonTitle.trim()) || hasUpload) {
        
        const baseLessonTitle =
          (lessonTitle && lessonTitle.trim()) || file?.fileName || "New Lesson";

        
        const dupLesson = await Lesson.findOne({
          moduleId: newModule._id,
          title: { $regex: `^${escapeRx(baseLessonTitle)}$`, $options: "i" },
        }).lean();

        
        let media = null;
        if (hasUpload) {
          const m = String(file.mime).toLowerCase();
          let kind = null;
          if (m === "video/mp4") kind = "mp4";
          else if (m === "application/pdf") kind = "pdf";
          else if (m === "application/vnd.ms-powerpoint") kind = "ppt";
          else if (
            m ===
            "application/vnd.openxmlformats-officedocument.presentationml.presentation"
          )
            kind = "pptx";

          if (kind) {
            media = {
              kind, 
              mime: file.mime,
              size: Number(file.size || 0),
              objectKey: file.fileName, 
              fileUrl: file.fileUrl || "",
              pages: [],
            };
          }
        }

        let finalTitle = baseLessonTitle;
        if (dupLesson) {
          let i = 2;
          while (
            await Lesson.findOne({
              moduleId: newModule._id,
              title: { $regex: `^${escapeRx(finalTitle)}$`, $options: "i" },
            }).lean()
          ) {
            finalTitle = `${baseLessonTitle} (${i++})`;
          }
        }

        const createdLesson = await Lesson.create({
          title: finalTitle,
          moduleId: newModule._id,
          order: 0,
          completed: false,
          tags: [],
          media,
        });

        // trigger conversion if ppt/pptx
        if (media && (media.kind === "ppt" || media.kind === "pptx")) {
          triggerSlideConversion(req, createdLesson._id);
        }

        await Module.updateOne(
          { _id: newModule._id },
          { $push: { lessons: createdLesson._id } }
        );
      }

      
      await Course.updateOne(
        { _id: newCourse._id },
        { $push: { modules: newModule._id } }
      );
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

// Update course details (Including modules/lessons)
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

    const updated = await Course.findByIdAndUpdate(id, updateData, {
      new: true,
    });
    if (!updated) return res.status(404).json({ message: "Course not found" });

    const hydrated = await hydrateCourse(id);
    res.status(200).json({ message: "Course updated", course: hydrated });
  } catch (error) {
    console.error("Error updating course:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Delete a course (and all its modules + lessons + media in MinIO)
exports.deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;

    const course = await Course.findById(id).lean();
    if (!course) return res.status(404).json({ message: "Course not found" });

    const moduleIds = (course.modules || []).map((m) => m?.$id || m);
    const modules = await Module.find({ _id: { $in: moduleIds } }).lean();

    
    const allLessonIds = [];
    for (const mod of modules) {
      const lessonIds = (mod.lessons || []).map((l) => l?.$id || l);
      allLessonIds.push(...lessonIds);
    }

    
    const allLessons = await Lesson.find({ _id: { $in: allLessonIds } }).lean();

   
    for (const les of allLessons) {
      await cleanupLessonMediaBlobs(les);
    }

    
    if (allLessonIds.length) {
      await Lesson.deleteMany({ _id: { $in: allLessonIds } });
    }
    if (moduleIds.length) {
      await Module.deleteMany({ _id: { $in: moduleIds } });
    }
    await Course.findByIdAndDelete(id);

    res.status(200).json({ message: "Course deleted" });
  } catch (error) {
    console.error("Error deleting course:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};



// Add a new module (with optional first lesson + media)
exports.addModule = async (req, res) => {
  try {
    const { id } = req.params; // courseId
    const { title, lessonTitle, file } = req.body;
    

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Module title is required." });
    }

    const course = await Course.findById(id).lean();
    if (!course) return res.status(404).json({ message: "Course not found" });

    
    const attempted = title.trim();
    const dup = await Module.findOne({
      courseId: id,
      title: { $regex: `^${escapeRx(attempted)}$`, $options: "i" },
    }).lean();
    if (dup) {
      return res.status(400).json({
        message: `A module with "${dup.title}" already exists in this course.`,
      });
    }

   
    const last = await Module.find({ courseId: id })
      .sort({ order: -1 })
      .limit(1)
      .lean();
    const order = (last[0]?.order ?? -1) + 1;

   
    const newModule = await Module.create({
      title: attempted,
      courseId: id,
      lessons: [],
      order,
    });

    
    if (file?.fileName && file?.mime) {
     
      const baseLessonTitle =
        (lessonTitle && lessonTitle.trim()) || file.fileName || "New Lesson";

   
      const m = String(file.mime).toLowerCase();
      let kind = null;
      if (m === "video/mp4") kind = "mp4";
      else if (m === "application/pdf") kind = "pdf";
      else if (m === "application/vnd.ms-powerpoint") kind = "ppt";
      else if (
        m ===
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      )
        kind = "pptx";

      const media = kind
        ? {
            kind, 
            mime: file.mime,
            size: Number(file.size || 0),
            objectKey: file.fileName, 
            fileUrl: file.fileUrl || "",
            pages: [],
          }
        : null;

      
      const dupLesson = await Lesson.findOne({
        moduleId: newModule._id,
        title: { $regex: `^${escapeRx(baseLessonTitle)}$`, $options: "i" },
      }).lean();
      if (dupLesson) {
       
        let candidate = baseLessonTitle;
        let i = 2;
        while (
          await Lesson.findOne({
            moduleId: newModule._id,
            title: { $regex: `^${escapeRx(candidate)}$`, $options: "i" },
          }).lean()
        ) {
          candidate = `${baseLessonTitle} (${i++})`;
        }
        const created = await Lesson.create({
          title: candidate,
          moduleId: newModule._id,
          order: 0,
          media,
        });

       
        if (media && (media.kind === "ppt" || media.kind === "pptx")) {
          triggerSlideConversion(req, created._id);
        }

        await Module.updateOne(
          { _id: newModule._id },
          { $push: { lessons: created._id } }
        );
      } else {
        const created = await Lesson.create({
          title: baseLessonTitle,
          moduleId: newModule._id,
          order: 0,
          media,
        });

        
        if (media && (media.kind === "ppt" || media.kind === "pptx")) {
          triggerSlideConversion(req, created._id);
        }

        await Module.updateOne(
          { _id: newModule._id },
          { $push: { lessons: created._id } }
        );
      }
    }

   
    await Course.updateOne({ _id: id }, { $push: { modules: newModule._id } });

    const hydrated = await hydrateCourse(id);
    res.status(201).json({ message: "Module added", course: hydrated });
  } catch (err) {
    console.error("addModule error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// Delete a module (and all its lessons + media in MinIO)
exports.deleteModule = async (req, res) => {
  try {
    const { id } = req.params; 

    const module = await Module.findById(id);
    if (!module) return res.status(404).json({ message: "Module not found" });

    
    const lessonIds = (module.lessons || []).map((l) => l?.$id || l);
    const lessons = await Lesson.find({ _id: { $in: lessonIds } }).lean();

   
    for (const les of lessons) {
      await cleanupLessonMediaBlobs(les);
    }

 
    await Lesson.deleteMany({ _id: { $in: lessonIds } });
    await Module.findByIdAndDelete(id);


    await Course.updateOne(
      { _id: module.courseId },
      { $pull: { modules: module._id } }
    );

    const hydrated = await hydrateCourse(module.courseId);
    res.status(200).json({ message: "Module deleted", course: hydrated });
  } catch (error) {
    console.error("Error deleting module:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Uopdate module title
exports.updateModuleTitle = async (req, res) => {
  try {
    const { id } = req.params;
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



// ---- Add a lesson (supports optional media from MinIO) ----
exports.addLesson = async (req, res) => {
  try {
    const { id } = req.params; 
    const { title, file } = req.body; 

    const module = await Module.findById(id);
    if (!module) return res.status(404).json({ message: "Module not found" });

    const trimmed = (title || "").trim();
    if (!trimmed) {
      return res.status(400).json({ message: "Lesson title is required." });
    }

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

    let media = null;
    if (file?.fileName && file?.mime) {
      const m = String(file.mime).toLowerCase();
      let kind = null;
      if (m === "video/mp4") kind = "mp4";
      else if (m === "application/pdf") kind = "pdf";
      else if (m === "application/vnd.ms-powerpoint") kind = "ppt";
      else if (
        m ===
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      )
        kind = "pptx";

      if (kind) {
        media = {
          kind, 
          mime: file.mime,
          size: Number(file.size || 0),
          objectKey: file.fileName,
          fileUrl: file.fileUrl || "", 
          pages: [], 
        };
      }
    }

    const order = await Lesson.countDocuments({ moduleId: id });
    const newLesson = await Lesson.create({
      title: trimmed,
      moduleId: id,
      order,
      media,
    });

    
    if (media && (media.kind === "ppt" || media.kind === "pptx")) {
      triggerSlideConversion(req, newLesson._id);
    }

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

// Delete a lesson (and its media in MinIO)
exports.deleteLesson = async (req, res) => {
  try {
    const { id } = req.params; 

    const lesson = await Lesson.findById(id).lean();
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const moduleDoc = await Module.findById(lesson.moduleId)
      .select("courseId")
      .lean();
    if (!moduleDoc)
      return res.status(404).json({ message: "Parent module not found" });

    
    await cleanupLessonMediaBlobs(lesson);

 
    for (const item of lesson.savedItems || []) {
      if (item.type === "image" && item.imageUrl) {
        try {
          await deleteFileFromMinio(path.basename(item.imageUrl));
        } catch (e) {
          console.warn("MinIO cleanup (lesson.savedItems):", e.message);
        }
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

// update lesson title
exports.updateLessonTitle = async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: "Lesson title is required." });
    }

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const trimmedTitle = title.trim();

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

function extractObjectKey(maybeUrlOrKey) {
  try {
    if (!maybeUrlOrKey) return null;

    
    if (/^https?:\/\//i.test(maybeUrlOrKey)) {
      const u = new URL(maybeUrlOrKey);
     
      const key = u.pathname.replace(/^\/+|\/+$/g, ""); 
      const after = key.replace(/^api\/media\/image\//, ""); 
      return decodeURIComponent(after);
    }

    
    if (maybeUrlOrKey.startsWith("/api/media/image/")) {
      return decodeURIComponent(
        maybeUrlOrKey.replace(/^\/?api\/media\/image\//, "")
      );
    }

    
    return path.basename(maybeUrlOrKey);
  } catch (e) {
    console.warn("extractObjectKey parse failed:", maybeUrlOrKey, e.message);
    return String(maybeUrlOrKey);
  }
}
//update lesson content (savedItems)
exports.updateLessonContent = async (req, res) => {
  try {
    const { id } = req.params;

    
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        code: "DRAFT_LESSON_NOT_PERSISTED",
        message:
          "This is a draft lesson. Keep edits on the client and finalize them on Save Course.",
      });
    }

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const newItems = Array.isArray(req.body.savedItems)
      ? req.body.savedItems
      : [];
    const oldItems = Array.isArray(lesson.savedItems) ? lesson.savedItems : [];

   
    const oldImageKeys = new Set(
      oldItems
        .filter(
          (o) =>
            o?.type === "image" && typeof o.imageUrl === "string" && o.imageUrl
        )
        .map((o) => o.imageUrl)
    );
    const newImageKeys = new Set(
      newItems
        .filter(
          (n) =>
            n?.type === "image" && typeof n.imageUrl === "string" && n.imageUrl
        )
        .map((n) => n.imageUrl)
    );

    const removedKeys = [...oldImageKeys].filter((k) => !newImageKeys.has(k));

    for (const origKey of removedKeys) {
      const objectKey = extractObjectKey(origKey); 
      if (!objectKey) continue;
      try {
        await deleteFileFromMinio(objectKey);
        console.log("Deleted from MinIO:", objectKey);
      } catch (e) {
        console.warn(
          "MinIO cleanup (updateLessonContent) failed for:",
          objectKey,
          e?.message || e
        );
      }
    }

    
    const updatedItems = newItems
      .map((item, idx) => {
        const isImage = item?.type === "image";
        const isText = !isImage;

        const base = {
          type: isImage ? "image" : "text",
          content: typeof item?.content === "string" ? item.content : "",
          
          imageUrl:
            isImage &&
            typeof item?.imageUrl === "string" &&
            item.imageUrl &&
            !item.imageUrl.startsWith("blob:")
              ? item.imageUrl
              : undefined,
          order: Number.isFinite(item?.order) ? item.order : idx,
        };

        if (isText) {
          if (!base.content.trim()) return null;
          delete base.imageUrl;
        } else {
          if (!base.imageUrl) return null; 
        }
        return base;
      })
      .filter(Boolean);

    lesson.savedItems = updatedItems;
    await lesson.save();

    return res.json({ message: "Lesson content updated", lesson });
  } catch (err) {
    console.error("Error updating lesson:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// Get all courses with access group names populated
exports.getAllCourses = async (req, res) => {
  try {
    const courses = await Course.find({})
      .populate("accessGroups", "_id name")
      .lean();

    res.status(200).json(courses);
  } catch (error) {
    console.error("Error fetching courses:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// get all courses but only _id and title
exports.getCoursesBasic = async (req, res) => {
  try {
    const courses = await Course.find({}, "_id title").lean();
    res.status(200).json(courses);
  } catch (error) {
    console.error("Error fetching courses:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// list courses for library with student counts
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
// Update course status (Active/Inactive)
exports.updateCourseStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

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



// get lesson pages (for pdf/ppt lessons)
exports.getLessonPages = async (req, res) => {
  try {
    const { lessonId } = req.params;
    console.log(`[getLessonPages] Request received for lessonId: ${lessonId}`);

    const lesson = await Lesson.findById(lessonId).lean();
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const kind = String(lesson.media?.kind || "").toLowerCase();
    console.log(`[getLessonPages] Lesson media kind: ${kind}`);

   
    if (kind === "pdf") {
      const fileName = path.basename(lesson.media.objectKey);
      const tmpDir = path.join(os.tmpdir(), lessonId);
      fs.mkdirSync(tmpDir, { recursive: true });
      const tmpPdf = path.join(tmpDir, fileName);

      console.log(
        `[getLessonPages] Downloading PDF from MinIO: ${lesson.media.objectKey}`
      );
      await minioClient.fGetObject(bucketName, lesson.media.objectKey, tmpPdf);

     
      if (Array.isArray(lesson.media.pages) && lesson.media.pages.length > 0) {
        console.log(
          `[getLessonPages] Already stored ${lesson.media.pages.length} pages.`
        );
        return res.json({ pages: lesson.media.pages });
      }

      console.log(`[getLessonPages] Converting PDF with pdf-poppler...`);
      const outputDir = path.join(tmpDir, "converted");
      fs.mkdirSync(outputDir, { recursive: true });

      const options = {
        format: "png",
        out_dir: outputDir,
        out_prefix: `page`,
        page: null, 
      };

      await pdfPoppler.convert(tmpPdf, options);

      
      const files = fs.readdirSync(outputDir).filter((f) => f.endsWith(".png"));
      const pages = [];

      for (let i = 0; i < files.length; i++) {
        const localFile = path.join(outputDir, files[i]);
        const objectKey = `lessons/${lessonId}/${files[i]}`;
        await minioClient.fPutObject(bucketName, objectKey, localFile);
        pages.push({ title: `Page ${i + 1}`, objectKey });
      }

      await Lesson.findByIdAndUpdate(lessonId, { "media.pages": pages });
      console.log(`[getLessonPages] Uploaded ${pages.length} pages to MinIO.`);

      return res.json({ pages });
    }

    
    if (["ppt", "pptx"].includes(kind)) {
      const pages = Array.isArray(lesson.media?.pages)
        ? lesson.media.pages
        : [];
      console.log(
        `[getLessonPages] Returning ${pages.length} PowerPoint slides.`
      );
      return res.json({ pages });
    }

    console.warn(
      `[getLessonPages] No page extraction available for kind "${kind}"`
    );
    return res.json({ pages: [] });
  } catch (err) {
    console.error("getLessonPages error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// update lesson pages (for ppt/pptx lessons)
exports.updateLessonPages = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const { pages } = req.body;

    if (!Array.isArray(pages)) {
      return res.status(400).json({ message: "pages must be an array" });
    }

    const lesson = await Lesson.findById(lessonId);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const kind = String(lesson.media?.kind || "").toLowerCase();
    if (!["ppt", "pptx"].includes(kind)) {
      return res
        .status(400)
        .json({ message: "Pages can be updated only for PPT/PPTX lessons" });
    }

    const prefix = `lessons/${lessonId}/slides/`;

    const nextPages = pages
      .map((p, i) => ({
        index: Number.isFinite(p.index) ? p.index : i,
        title: typeof p.title === "string" ? p.title : `Slide ${i + 1}`,
        visible: typeof p.visible === "boolean" ? p.visible : true,
        objectKey: typeof p.objectKey === "string" ? p.objectKey : "",
      }))
      .filter((p) => p.objectKey && p.objectKey.startsWith(prefix));

    nextPages.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

    lesson.media = lesson.media || {};
    lesson.media.pages = nextPages;
    await lesson.save();

    res.status(200).json({ ok: true, pages: lesson.media.pages });
  } catch (err) {
    console.error("updateLessonPages error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};
// Replace lesson media (and clean up previous media in MinIO)
exports.replaceLessonMedia = async (req, res) => {
  try {
    const { id } = req.params;
    const { file } = req.body;

    if (!file?.fileName || !file?.mime) {
      return res
        .status(400)
        .json({ message: "file {fileName, mime} is required" });
    }

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    const moduleDoc = await Module.findById(lesson.moduleId)
      .select("courseId")
      .lean();

    
    await cleanupLessonMediaBlobs(lesson);

    
    const m = String(file.mime).toLowerCase();
    let kind = null;
    if (m === "video/mp4") kind = "mp4";
    else if (m === "application/pdf") kind = "pdf";
    else if (m === "application/vnd.ms-powerpoint") kind = "ppt";
    else if (
      m ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    )
      kind = "pptx";

    lesson.media = {
      kind,
      mime: file.mime,
      size: Number(file.size || 0),
      objectKey: file.fileName,
      fileUrl: file.fileUrl || "",
      pages: [],
    };
    await lesson.save();

    if (kind === "ppt" || kind === "pptx") {
      
      triggerSlideConversion(req, lesson._id);
    }

    const hydrated = await hydrateCourse(moduleDoc.courseId);
    return res
      .status(200)
      .json({ message: "Lesson media updated", lesson, course: hydrated });
  } catch (err) {
    console.error("replaceLessonMedia error:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};
