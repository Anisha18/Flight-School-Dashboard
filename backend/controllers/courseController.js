const Course = require("../models/courseModel");
const Module = require("../models/moduleModel");
const Lesson = require("../models/lessonModel");

// ---- Utility: hydrate course with modules + lessons ----
async function hydrateCourse(courseId) {
  let course = await Course.findById(courseId)
    .populate("accessGroups", "_id name") // ✅ Populate groups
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

    const newCourse = new Course({
      title,
      modules: [],
      accessGroups: accessGroups || [] // default empty array
    });
    await newCourse.save();

    // Optional module
    if (moduleTitle) {
      const newModule = new Module({
        title: moduleTitle,
        courseId: newCourse._id,
        lessons: [],
        order: 0 // 👈 default order for first module
      });
      await newModule.save();

      // Optional lesson
      if (lessonTitle) {
        const newLesson = new Lesson({
          title: lessonTitle,
          moduleId: newModule._id,
          order: 0, // 👈 default order for first lesson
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

    if (req.body.title) updateData.title = req.body.title;
    if (req.body.description) updateData.description = req.body.description;
    if (req.body.shortTitle) updateData.shortTitle = req.body.shortTitle;
    if (req.body.accessGroups) updateData.accessGroups = req.body.accessGroups; // ✅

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
// Add Module
exports.addModule = async (req, res) => {
  try {
    const { id } = req.params; // courseId
    const { title } = req.body;

    const course = await Course.findById(id).populate("modules");
    if (!course) return res.status(404).json({ message: "Course not found" });

    const order = course.modules.length; // next index

    const newModule = new Module({ title, courseId: id, lessons: [], order });
    await newModule.save();

    course.modules.push(newModule._id);
    await course.save();

    const hydrated = await hydrateCourse(id);
    res.status(201).json({ message: "Module added", course: hydrated });
  } catch (err) {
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

// ---- Add a lesson ----
// Add Lesson
exports.addLesson = async (req, res) => {
  try {
    const { id } = req.params; // moduleId
    const { title } = req.body;

    const module = await Module.findById(id).populate("lessons");
    if (!module) return res.status(404).json({ message: "Module not found" });

    const order = module.lessons.length; // next index

    const newLesson = new Lesson({ title, moduleId: id, order });
    await newLesson.save();

    module.lessons.push(newLesson._id);
    await module.save();

    const hydrated = await hydrateCourse(module.courseId);
    res.status(201).json({ message: "Lesson added", course: hydrated });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};


// ---- Delete a lesson ----
exports.deleteLesson = async (req, res) => {
  try {
    const { id } = req.params; // lessonId

    const lesson = await Lesson.findById(id);
    if (!lesson) return res.status(404).json({ message: "Lesson not found" });

    await Lesson.findByIdAndDelete(id);
    await Module.updateOne({ _id: lesson.moduleId }, { $pull: { lessons: lesson._id } });

    const hydrated = await hydrateCourse(lesson.courseId || lesson.moduleId?.courseId);
    res.status(200).json({ message: "Lesson deleted", course: hydrated });
  } catch (error) {
    console.error("Error deleting lesson:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
exports.getAllCourses = async (req, res) => {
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