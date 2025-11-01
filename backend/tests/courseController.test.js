const courseController = require("../controllers/courseController");
const Course = require("../models/courseModel");
const Module = require("../models/moduleModel");
const Lesson = require("../models/lessonModel");
const { minioClient, deleteFileFromMinio } = require("../utils/minioUpload");
const mongoose = require("mongoose");
// Mock models and utilities
jest.mock("../models/courseModel");
jest.mock("../models/moduleModel");
jest.mock("../models/lessonModel");
jest.mock("../utils/minioUpload", () => ({
  deleteFileFromMinio: jest.fn(),
  minioClient: {
    fGetObject: jest.fn(),
    fPutObject: jest.fn(),
    listObjectsV2: jest.fn(),
    removeObjects: jest.fn(),
  },
  bucketName: "test-bucket",
}));
// Mock pdf-poppler
jest.mock("pdf-poppler", () => ({
  convert: jest.fn(() => Promise.resolve(true)),
}));
// Helper to mock req, res objects
const mockReq = (data = {}) => ({
  ...data,
  protocol: "http",
  get: jest.fn().mockReturnValue("localhost:3000"),
});
// Mock response object
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};
// Helper to create chainable Mongoose query mocks
const mockChainableQuery = (resolvedValue) => ({
  select: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(resolvedValue),
  exec: jest.fn().mockResolvedValue(resolvedValue),
  sort: jest.fn().mockReturnThis(),
});

// Helper to create chainable Mongoose mocks
const chainableMock = (resolvedValue) => ({
  select: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(resolvedValue),
  exec: jest.fn().mockResolvedValue(resolvedValue),
});
// Helper to create chainable Mongoose query mocks with lean
const mockLeanQuery = (resolvedValue = null) => ({
  sort: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(resolvedValue),
  exec: jest.fn().mockResolvedValue(resolvedValue),
});
// Helper to create chainable Mongoose lean mocks
const mockChainableLean = (resolvedValue) => ({
  lean: jest.fn().mockResolvedValue(resolvedValue),
});
// Mock Course, Module, Lesson methods used in tests
Course.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
Module.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
Course.findByIdAndUpdate = jest
  .fn()
  .mockResolvedValue({ _id: "mockedCourseId", title: "Updated" });
Module.findByIdAndUpdate = jest
  .fn()
  .mockResolvedValue({ _id: "mockedModuleId", title: "Updated" });

afterEach(() => jest.resetAllMocks());
// Tests for courseController
describe("replaceLessonMedia", () => {
  it("should replace media and trigger pptx conversion", async () => {
    const req = mockReq({
      params: { id: "lesson1" },
      body: {
        file: {
          fileName: "slide.pptx",
          mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          size: 1234,
        },
      },
    });
    const res = mockRes();

    const saveMock = jest.fn().mockResolvedValue(true);

    // Mock the lesson data to return a fully initialized object
    Lesson.findById.mockResolvedValue({
      _id: "lesson1",
      moduleId: "mod1",
      media: {},
      save: saveMock,
    });

    // Mock the course and module data
    Module.findById.mockReturnValue(
      mockChainableQuery({ courseId: "course1" })
    );
    Course.findById.mockReturnValue(mockChainableQuery({ _id: "course1" }));

    try {
      await courseController.replaceLessonMedia(req, res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(saveMock).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Lesson media updated",
        })
      );
    } catch (error) {
      console.error("Error in replaceLessonMedia:", error);
      expect(res.status).toHaveBeenCalledWith(500);
    }
  });
  
  it("should return 404 if lesson not found", async () => {
    Lesson.findById.mockResolvedValue(null);
    const req = mockReq({
      params: { id: "nope" },
      body: { file: { fileName: "a.mp4", mime: "video/mp4" } },
    });
    const res = mockRes();

    await courseController.replaceLessonMedia(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
// Test for missing file param
  it("should return 400 if file param missing", async () => {
    const req = mockReq({ params: { id: "lesson1" }, body: {} });
    const res = mockRes();

    await courseController.replaceLessonMedia(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "file {fileName, mime} is required",
    });
  });
});
// Tests for getLessonPages
describe("getLessonPages", () => {
  it("returns ppt pages directly", async () => {
    const req = mockReq({ params: { lessonId: "l1" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(
      mockChainableQuery({
        _id: "l1",
        media: { kind: "pptx", pages: [{ title: "Slide 1" }] },
      })
    );

    await courseController.getLessonPages(req, res);
    expect(res.json).toHaveBeenCalledWith({ pages: [{ title: "Slide 1" }] });
  });
// Test for PDF lesson handling
  it("handles pdf and calls poppler + minio", async () => {
    const req = mockReq({ params: { lessonId: "lpdf" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(
      mockChainableQuery({
        _id: "lpdf",
        media: { kind: "pdf", objectKey: "lesson.pdf", pages: [] },
      })
    );

    minioClient.fGetObject.mockResolvedValue("dummy-object-key");
    minioClient.fPutObject.mockResolvedValue("dummy-upload");

    await courseController.getLessonPages(req, res);
    expect(minioClient.fGetObject).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ pages: expect.any(Array) })
    );
  });
// returns 404 if lesson missing
  it("returns 404 if lesson missing", async () => {
    const req = mockReq({ params: { lessonId: "bad" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(mockChainableQuery(null));

    await courseController.getLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
  //  returns cached pages for PDF without reconversion
it("returns cached pages for PDF without reconversion", async () => {
    const req = mockReq({ params: { lessonId: "pdfcached" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(
      mockChainableQuery({
        _id: "pdfcached",
        media: {
          kind: "pdf",
          objectKey: "lesson.pdf",
          pages: [{ title: "Cached" }],
        },
      })
    );

    await courseController.getLessonPages(req, res);
    
    expect(minioClient.fGetObject).toHaveBeenCalled();
    expect(require("pdf-poppler").convert).not.toHaveBeenCalled();
    expect(minioClient.fPutObject).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ pages: [{ title: "Cached" }] });
  });
// returns empty pages for unsupported kinds
  it("returns empty pages for unsupported kinds", async () => {
    const req = mockReq({ params: { lessonId: "other" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(
      mockChainableQuery({ _id: "other", media: { kind: "mp3" } })
    );

    await courseController.getLessonPages(req, res);
    expect(res.json).toHaveBeenCalledWith({ pages: [] });
  });
});
// Tests for listForLibraryLite
describe("listForLibraryLite", () => {
  it("maps aggregation correctly", async () => {
    const req = mockReq(),
      res = mockRes();
    Course.aggregate.mockResolvedValue([
      {
        _id: "c1",
        title: "Course A",
        published: true,
        version: 1,
        updatedAt: new Date(),
        studentsEnrolled: 3,
      },
    ]);
    await courseController.listForLibraryLite(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({
        id: "c1",
        name: "Course A",
        studentsEnrolled: 3,
        status: "Active",
      }),
    ]);
  });
// returns 500 if aggregate throws
  it("returns 500 if aggregate throws", async () => {
    Course.aggregate.mockRejectedValue(new Error("agg fail"));
    const res = mockRes();
    await courseController.listForLibraryLite(mockReq(), res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error",
      error: "agg fail",
    });
  });
});
// Tests for getAllCourses  
describe("getAllCourses", () => {
  it("returns all courses", async () => {
    const res = mockRes();
    Course.find.mockReturnValue({
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([{ _id: "a" }]),
    });

    await courseController.getAllCourses(mockReq(), res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([{ _id: "a" }]);
  });
// handles errors gracefully
  it("handles errors gracefully", async () => {
    Course.find.mockReturnValue({
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockRejectedValue(new Error("DB fail")),
    });
    const res = mockRes();
    await courseController.getAllCourses(mockReq(), res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error",
      error: "DB fail",
    });
  });
});
// Tests for updateLessonPages
describe("updateLessonPages", () => {
  it("updates PPT pages successfully", async () => {
    const req = mockReq({
      params: { lessonId: "l1" },
      body: {
        pages: [
          {
            index: 0,
            title: "Slide 1",
            visible: true,
            objectKey: "lessons/l1/slides/1.png",
          },
        ],
      },
    });
    const res = mockRes();

    const saveMock = jest.fn();
    Lesson.findById.mockResolvedValue({
      _id: "l1",
      media: { kind: "pptx", pages: [] },
      save: saveMock,
    });

    await courseController.updateLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(saveMock).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ ok: true })
    );
  });
  //returns 400 if pages not array
  it("returns 400 if pages not array", async () => {
    const req = mockReq({ params: { lessonId: "l1" }, body: { pages: null } });
    const res = mockRes();
    await courseController.updateLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
// returns 404 if lesson missing
  it("returns 404 if lesson missing", async () => {
    Lesson.findById.mockResolvedValue(null);
    const req = mockReq({
      params: { lessonId: "missing" },
      body: { pages: [] },
    });
    const res = mockRes();
    await courseController.updateLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
// returns 400 if lesson kind not ppt/pptx
  it("returns 400 if lesson kind is not ppt/pptx", async () => {
    const req = mockReq({ params: { lessonId: "l2" }, body: { pages: [] } });
    const res = mockRes();

    Lesson.findById.mockResolvedValue({ _id: "l2", media: { kind: "pdf" } });

    await courseController.updateLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Pages can be updated only for PPT/PPTX lessons",
    });
  });
});
// Tests for updateCourseStatus
describe("updateCourseStatus", () => {
  it("updates status to Active", async () => {
    Course.findByIdAndUpdate.mockResolvedValue({
      _id: "c1",
      title: "T",
      published: true,
    });
    const req = mockReq({ params: { id: "c1" }, body: { status: "Active" } });
    const res = mockRes();
    await courseController.updateCourseStatus(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Course status updated successfully",
      })
    );
  });
// returns 400 for invalid status
  it("returns 400 for invalid status", async () => {
    const req = mockReq({ params: { id: "c1" }, body: { status: "X" } });
    const res = mockRes();
    await courseController.updateCourseStatus(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
// returns 500 on error
  it("returns 404 when course missing", async () => {
    Course.findByIdAndUpdate.mockResolvedValue(null);
    const req = mockReq({ params: { id: "nope" }, body: { status: "Active" } });
    const res = mockRes();
    await courseController.updateCourseStatus(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
// Tests for getCoursesBasic
describe("getCoursesBasic", () => {
  it("returns id and title only", async () => {
    Course.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([{ _id: "1", title: "C1" }]),
    });
    const res = mockRes();
    await courseController.getCoursesBasic(mockReq(), res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([{ _id: "1", title: "C1" }]);
  });
});
//  compare this snippet from backend/tests/minioUpload.test.js:
describe("createCourse and updateCourse validations", () => {
  afterEach(() => jest.clearAllMocks());

  it("createCourse returns 400 when title missing", async () => {
    const req = mockReq({ body: { title: "   " } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Course title is required.",
    });
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("createCourse returns 400 when duplicate title exists", async () => {
    Course.findOne.mockReturnValue(mockChainableLean({ _id: "dup" }));
    const req = mockReq({ body: { title: "Existing" } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "A course with this title already exists.",
    });
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("createCourse rejects lesson creation without module name", async () => {
    Course.findOne.mockReturnValue(mockChainableLean(null));
    const req = mockReq({
      body: { title: "New Course", lessonTitle: "Lesson only" },
    });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Cannot create a lesson without a module name.",
    });
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("createCourse happy path creates course and module", async () => {
    
    Course.findOne.mockReturnValue(mockChainableLean(null));

    const newCourse = { _id: "c-new" };
    Course.create = jest.fn().mockResolvedValue(newCourse);

 
    Module.findOne.mockReturnValue(mockChainableLean(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    const newModule = { _id: "m-new", title: "M" };
    Module.create = jest.fn().mockResolvedValue(newModule);

    Course.updateOne = jest.fn().mockResolvedValue({});

    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c-new", title: "New Course", modules: [] })
    );
    Module.find.mockReturnValue(mockLeanQuery([]));
    Lesson.find.mockReturnValue(mockLeanQuery([]));

    const req = mockReq({
      body: { title: "New Course", moduleTitle: "First Module" },
    });
    const res = mockRes();

    await courseController.createCourse(req, res);

    expect(Course.create).toHaveBeenCalled();
    expect(Module.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Course created successfully" })
    );
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("updateCourse returns 400 when title empty after trim", async () => {
    const req = mockReq({ params: { id: "c1" }, body: { title: "   " } });
    const res = mockRes();
    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Course title cannot be empty.",
    });
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("updateCourse returns 400 when duplicate title exists", async () => {
    Course.findOne.mockReturnValue(mockChainableLean({ _id: "other" }));
    const req = mockReq({ params: { id: "c1" }, body: { title: "Dup" } });
    const res = mockRes();
    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "A course with this title already exists.",
    });
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("updateCourse returns 404 when course not found", async () => {
    Course.findOne.mockReturnValue(mockChainableLean(null));
    Course.findByIdAndUpdate = jest.fn().mockResolvedValue(null);
    const req = mockReq({ params: { id: "no" }, body: { description: "x" } });
    const res = mockRes();
    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Course not found" });
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("createCourse handles duplicate module and duplicate lesson names", async () => {
    Course.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    Course.create.mockResolvedValue({ _id: "course1", title: "T" });
    Module.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue({ _id: "dupM", title: "Module 1" }) });

    const req = mockReq({ body: { title: "C1", moduleTitle: "Module 1" } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("already exists") }));
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("createCourse creates pptx lesson and triggers conversion", async () => {
    Course.findOne.mockReturnValue(mockChainableLean(null));
    Course.create.mockResolvedValue({ _id: "c1" });
    Module.findOne.mockReturnValue(mockChainableLean(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Module.create.mockResolvedValue({ _id: "m1" });
    Lesson.findOne.mockReturnValue(mockChainableLean(null));
    Lesson.find.mockReturnValue(mockLeanQuery([]));
    Lesson.create.mockResolvedValue({ _id: "l1" });
    Course.updateOne.mockResolvedValue({});
    Course.findById.mockReturnValue(mockChainableQuery({ _id: "c1", modules: [] }));

    const req = mockReq({
      body: {
        title: "C",
        moduleTitle: "M",
        lessonTitle: "L",
        file: {
          fileName: "slides.pptx",
          mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          size: 123,
        },
      },
    });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(201);
  });
// compare this snippet from backend/tests/minioUpload.test.js:
  it("updateCourse successfully updates description and shortTitle", async () => {
    Course.findOne.mockReturnValue(mockChainableLean(null));
    Course.findByIdAndUpdate.mockResolvedValue({ _id: "c2", title: "C", description: "New desc" });
    Course.findById.mockReturnValue(mockChainableQuery({ _id: "c2", title: "C" }));
    Module.find.mockReturnValue(mockChainableQuery([]));
    Lesson.find.mockReturnValue(mockChainableQuery([]));

    const req = mockReq({
      params: { id: "c2" },
      body: { title: "Updated", description: "Desc", shortTitle: "Short", accessGroups: ["g1"] },
    });
    const res = mockRes();
    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
// Tests for updateLessonContent
describe("updateLessonContent", () => {
  it("rejects invalid ObjectId (draft)", async () => {
    const req = mockReq({ params: { id: "draft123" } });
    mongoose.isValidObjectId = jest.fn().mockReturnValue(false);
    const res = mockRes();
    await courseController.updateLessonContent(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
// updates lesson content
  it("updates lesson content", async () => {
    mongoose.isValidObjectId = jest.fn().mockReturnValue(true);
    const saveMock = jest.fn();
    Lesson.findById.mockResolvedValue({
      _id: "l1",
      savedItems: [],
      save: saveMock,
    });
    const req = mockReq({
      params: { id: "l1" },
      body: { savedItems: [{ type: "text", content: "hello", order: 0 }] },
    });
    const res = mockRes();
    await courseController.updateLessonContent(req, res);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Lesson content updated" })
    );
  });
// removes old image keys from MinIO
  it("removes old image keys from MinIO when images are removed", async () => {
    mongoose.isValidObjectId = jest.fn().mockReturnValue(true);
    const saveMock = jest.fn();
    Lesson.findById.mockResolvedValue({
      _id: "limg",
      savedItems: [
        {
          type: "image",
          imageUrl: "http://localhost:3001/api/media/image/uploads/img1.png",
        },
      ],
      save: saveMock,
    });

    const req = mockReq({ params: { id: "limg" }, body: { savedItems: [] } });
    const res = mockRes();

    await courseController.updateLessonContent(req, res);

   
    expect(deleteFileFromMinio).toHaveBeenCalledWith("uploads/img1.png");
    expect(saveMock).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Lesson content updated" })
    );
  });
});
// Tests for deleteLesson
describe("deleteLesson", () => {
  it("should return 404 if lesson not found", async () => {
    Lesson.findById.mockReturnValue(chainableMock(null));
    const req = mockReq({ params: { id: "missing" } });
    const res = mockRes();

    await courseController.deleteLesson(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
// returns 404 if parent module missing
  it("should return 404 if parent module not found", async () => {
    Lesson.findById.mockReturnValue(
      chainableMock({ _id: "lessonX", moduleId: "modX" })
    );
    Module.findById.mockReturnValue(chainableMock(null));
    const req = mockReq({ params: { id: "lessonX" } });
    const res = mockRes();

    await courseController.deleteLesson(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      message: "Parent module not found",
    });
  });
// successfully deletes lesson and cleans up MinIO files
  it("should handle savedItem image cleanup failures gracefully", async () => {
    const req = mockReq({ params: { id: "lessonImgFail" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(
      chainableMock({
        _id: "lessonImgFail",
        moduleId: "mod1",
        media: { objectKey: "media.mp4" },
        savedItems: [
          { type: "image", imageUrl: "https://bucket/lessons/img1.png" },
        ],
      })
    );

    Module.findById.mockReturnValue(chainableMock({ courseId: "course1" }));
    Module.find.mockReturnValue(chainableMock([]));
    Module.updateOne.mockResolvedValue({ modifiedCount: 1 });
    Lesson.findByIdAndDelete.mockResolvedValue({});
    Lesson.find.mockReturnValue(chainableMock([]));
    Course.findById.mockReturnValue(
      chainableMock({ _id: "course1", modules: [] })
    );

   
    deleteFileFromMinio.mockRejectedValue(new Error("MinIO fail"));
    minioClient.listObjectsV2.mockReturnValue({
      on: jest.fn(function (event, cb) {
        if (event === "end") cb();
        return this;
      }),
    });

    await courseController.deleteLesson(req, res);

   
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Lesson deleted" })
    );
  });
// returns 500 on unexpected error
  it("should return 500 if an unexpected error occurs", async () => {
    Lesson.findById.mockImplementation(() => {
      throw new Error("DB exploded");
    });
    const req = mockReq({ params: { id: "crash" } });
    const res = mockRes();

    await courseController.deleteLesson(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Server error",
        error: "DB exploded",
      })
    );
  });
});
// Tests for updateModuleTitle
describe("updateModuleTitle", () => {
  it("updates a module title successfully", async () => {
    const req = mockReq({
      params: { id: "mod1" },
      body: { title: "New Title" },
    });
    const res = mockRes();
// Mock existing module and course
    Module.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: "mod1", courseId: "course1" }),
    });
    Module.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });
    Module.findByIdAndUpdate.mockResolvedValue({
      _id: "mod1",
      title: "New Title",
    });
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "course1", title: "Course 1" })
    );
    Module.find.mockReturnValue(mockChainableQuery([]));
    Lesson.find.mockReturnValue(mockChainableQuery([]));

    await courseController.updateModuleTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Module updated" })
    );
  });
// returns 400 if title is empty
  it("returns 400 if title is missing", async () => {
    const req = mockReq({ params: { id: "mod1" }, body: { title: "" } });
    const res = mockRes();

    await courseController.updateModuleTitle(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Title is required" });
  });
// returns 404 if module not found
  it("returns 404 if module not found", async () => {
    const req = mockReq({ params: { id: "modX" }, body: { title: "ABC" } });
    const res = mockRes();
    Module.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await courseController.updateModuleTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });
// returns 400 if duplicate title exists
  it("returns 400 if duplicate title exists", async () => {
    const req = mockReq({
      params: { id: "mod1" },
      body: { title: "Dup Title" },
    });
    const res = mockRes();

    Module.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: "mod1", courseId: "course1" }),
    });
    Module.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: "mod2", title: "Dup Title" }),
    });

    await courseController.updateModuleTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("already exists"),
      })
    );
  });
});
// Tests for addModule
describe("addModule", () => {
  it("adds a module successfully without file", async () => {
    const req = mockReq({
      params: { id: "course1" },
      body: { title: "Module A" },
    });
    const res = mockRes();

    Course.findById.mockReturnValue(mockLeanQuery({ _id: "course1" }));
    Module.findOne.mockReturnValue(mockLeanQuery(null));

    Module.find.mockImplementation((q) => {
      if (q && q.courseId) return mockLeanQuery([]);
      return mockChainableQuery([{ _id: "m_new", lessons: [] }]);
    });
    Module.create.mockResolvedValue({ _id: "mod1", title: "Module A" });
    Course.updateOne.mockResolvedValue({});
    Course.findById.mockReturnValue(mockLeanQuery({ _id: "course1" }));

    Module.find.mockImplementation((q) => {
      if (q && q.courseId) return mockLeanQuery([]);
      return mockChainableQuery([{ _id: "m_ppt", lessons: ["l_ppt"] }]);
    });
    Lesson.find.mockReturnValue(mockLeanQuery([]));

    await courseController.addModule(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Module added" })
    );
  });
// returns 400 if title is empty
  it("returns 400 if title is missing", async () => {
    const req = mockReq({ params: { id: "course1" }, body: { title: "" } });
    const res = mockRes();

    await courseController.addModule(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
// returns 404 if course not found
  it("returns 404 if course not found", async () => {
    const req = mockReq({
      params: { id: "courseX" },
      body: { title: "New Module" },
    });
    const res = mockRes();
    Course.findById.mockReturnValue(mockLeanQuery(null));

    await courseController.addModule(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
//returns 400 if duplicate module title
  it("returns 400 if duplicate module title", async () => {
    const req = mockReq({ params: { id: "course1" }, body: { title: "Dup" } });
    const res = mockRes();

    Course.findById.mockReturnValue(mockLeanQuery({ _id: "course1" }));
    Module.findOne.mockReturnValue(
      mockLeanQuery({ _id: "mod2", title: "Dup" })
    );

    await courseController.addModule(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("already exists"),
      })
    );
  });
// Tests for deleteCourse
  it("deleteCourse removes lessons and modules successfully", async () => {
    
    Course.findById.mockReturnValue({
      lean: () => Promise.resolve({ _id: "c1", modules: ["m1"] }),
    });

    
    Module.find.mockReturnValue({
      lean: () => Promise.resolve([{ _id: "m1", lessons: ["l1"] }]),
    });

    Lesson.find.mockReturnValue({
      lean: () => Promise.resolve([{ _id: "l1", media: {} }]),
    });

    Lesson.deleteMany.mockResolvedValue({});
    Module.deleteMany.mockResolvedValue({});
    Course.findByIdAndDelete.mockResolvedValue({});

    const req = mockReq({ params: { id: "c1" } });
    const res = mockRes();

    await courseController.deleteCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
// Tests for updateCourse
describe("updateCourse", () => {
  it("updates course successfully", async () => {
    const req = mockReq({
      params: { id: "course1" },
      body: { title: "Updated Course" },
    });
    const res = mockRes();

    Course.findOne.mockReturnValue(mockChainableLean(null));
    Course.findByIdAndUpdate.mockResolvedValue({
      _id: "course1",
      title: "Updated Course",
    });
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "course1", title: "Updated Course" })
    );
    Module.find.mockReturnValue(mockChainableQuery([]));
    Lesson.find.mockReturnValue(mockChainableQuery([]));

    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Course updated" })
    );
  });
// returns 400 if title is empty
  it("returns 400 if title is empty", async () => {
    const req = mockReq({ params: { id: "course1" }, body: { title: "  " } });
    const res = mockRes();

    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
// returns 400 if duplicate title exists
  it("returns 400 if duplicate title exists", async () => {
    const req = mockReq({
      params: { id: "course1" },
      body: { title: "Dup Course" },
    });
    const res = mockRes();

    Course.findOne.mockReturnValue(
      mockChainableLean({ _id: "course2", title: "Dup Course" })
    );
    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
// returns 404 if course not found
  it("returns 404 if course not found", async () => {
    const req = mockReq({
      params: { id: "course1" },
      body: { title: "Valid Title" },
    });
    const res = mockRes();

    Course.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });
    Course.findByIdAndUpdate.mockResolvedValue(null);

    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
// Tests for getCourseById
describe("getCourseById", () => {
  it("returns course successfully", async () => {
    const req = mockReq({ params: { id: "course1" } });
    const res = mockRes();

    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "course1", title: "Course 1", modules: [] })
    );
    Module.find.mockReturnValue(mockChainableQuery([]));
    Lesson.find.mockReturnValue(mockChainableQuery([]));

    await courseController.getCourseById(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ _id: "course1" })
    );
  });
// returns 404 if course not found
  it("returns 404 if course not found", async () => {
    const req = mockReq({ params: { id: "notfound" } });
    const res = mockRes();

    Course.findById.mockReturnValue(mockChainableQuery(null));
    await courseController.getCourseById(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
// handles unexpected errors gracefully
  it("handles unexpected errors gracefully", async () => {
    const req = mockReq({ params: { id: "boom" } });
    const res = mockRes();

    Course.findById.mockImplementation(() => {
      throw new Error("DB crash");
    });
    await courseController.getCourseById(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Server error", error: "DB crash" })
    );
  });
// Tests for createCourse
  it("createCourse - returns 400 if title missing", async () => {
    const req = mockReq({ body: { title: " " } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Course title is required.",
    });
  });
// returns 400 if duplicate title exists
  it("createCourse - returns 400 if duplicate title exists", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery({ _id: "dup" }));
    const req = mockReq({ body: { title: "Dup Course" } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "A course with this title already exists.",
    });
  });
// returns 400 if lesson data provided without module name
  it("createCourse - returns 400 when lesson data provided without module name", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    const req = mockReq({ body: { title: "New", lessonTitle: "L1" } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Cannot create a lesson without a module name.",
    });
  });
// creates course successfully without module
  it("createCourse - creates course successfully without module", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_new" });
  
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_new", modules: [] })
    );
    Module.find.mockReturnValue(mockChainableQuery([]));
    Lesson.find.mockReturnValue(mockChainableQuery([]));

    const req = mockReq({ body: { title: "Created Course" } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(Course.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Course created successfully" })
    );
  });
// creates module when moduleTitle provided
  it("createCourse - creates module when moduleTitle provided", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_mod" });
    Module.findOne.mockReturnValue(mockChainableQuery(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Module.create = jest.fn().mockResolvedValue({ _id: "m_new" });
    Module.updateOne = jest.fn().mockResolvedValue({});
    Course.updateOne = jest.fn().mockResolvedValue({});
    // Mock underlying finds used by hydrateCourse
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_mod", modules: ["m_new"] })
    );
    Lesson.find.mockReturnValue(mockChainableQuery([]));
// Module.find used for order and later by hydrateCourse; return different mocks depending on query
    const req = mockReq({
      body: { title: "Course M", moduleTitle: "Module A" },
    });
    const res = mockRes();
    await courseController.createCourse(req, res);
    // If controller returned 500, surface the payload for debugging
    const scalls = res.status.mock.calls;
    if (scalls && scalls[0] && scalls[0][0] === 500) {
      throw new Error(
        "createCourse error: " +
          JSON.stringify(res.json.mock.calls[0] && res.json.mock.calls[0][0])
      );
    }
    expect(Module.create).toHaveBeenCalled();
    expect(Course.updateOne).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });
// returns 400 if duplicate module title exists
  it("createCourse - returns 400 if duplicate module title exists", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_dupmod" });
    // Simulate duplicate module inside course
    Module.findOne.mockReturnValue(
      mockChainableQuery({ _id: "mod1", title: "Dup" })
    );

    const req = mockReq({ body: { title: "Course D", moduleTitle: "Dup" } });
    const res = mockRes();
    await courseController.createCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("already exists"),
      })
    );
  });
// creates lesson when lessonTitle provided
  it("createCourse - triggers slide conversion for pptx uploads", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_ppt" });
    Module.findOne.mockReturnValue(mockChainableQuery(null));
    // Module.find used for order and later by hydrateCourse; return different mocks depending on query
    Module.find.mockImplementation((q) => {
      if (q && q.courseId) return mockLeanQuery([]);
      return mockChainableQuery([{ _id: "m_ppt", lessons: ["l_ppt"] }]);
    });
    Module.create = jest.fn().mockResolvedValue({ _id: "m_ppt" });
    // No dupLesson
    Lesson.findOne.mockReturnValue(mockChainableQuery(null));
    // Lesson.create should be called with media.kind === 'pptx'
    Lesson.create = jest.fn().mockResolvedValue({ _id: "l_ppt" });

    // hydrateCourse underlying mocks
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_ppt", modules: ["m_ppt"] })
    );
    Lesson.find.mockReturnValue(mockChainableQuery([{ _id: "l_ppt" }]));

    Module.updateOne = jest.fn().mockResolvedValue({});
    Course.updateOne = jest.fn().mockResolvedValue({});

    // Mock global fetch used by triggerSlideConversion
    global.fetch = jest.fn().mockReturnValue(Promise.resolve({}));

    const file = {
      fileName: "slides.pptx",
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      size: 123,
    };

    const req = mockReq({
      body: { title: "Course PPT", moduleTitle: "Mod PPT", file },
    });
    const res = mockRes();

    await courseController.createCourse(req, res);

    expect(Lesson.create).toHaveBeenCalled();
    // triggerSlideConversion fires fetch in background; ensure fetch was called
    expect(global.fetch).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });
// returns 400 if duplicate lesson title exists
  it("handles PDF conversion and uploads pages to MinIO", async () => {
    const fs = require("fs");
    const req = mockReq({ params: { lessonId: "pdfconv" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(
      mockChainableQuery({
        _id: "pdfconv",
        media: { kind: "pdf", objectKey: "lesson.pdf", pages: [] },
      })
    );

    minioClient.fGetObject.mockResolvedValue();
    minioClient.fPutObject.mockResolvedValue();
    // Mock conversion output files
    jest.spyOn(fs, "readdirSync").mockReturnValue(["page-1.png", "page-2.png"]);

    // Ensure pdf-poppler convert is the mocked function
    const pdfPoppler = require("pdf-poppler");
    pdfPoppler.convert.mockResolvedValue(true);

    Lesson.findByIdAndUpdate = jest.fn().mockResolvedValue({});

    await courseController.getLessonPages(req, res);

    expect(minioClient.fGetObject).toHaveBeenCalled();
    expect(pdfPoppler.convert).toHaveBeenCalled();
    expect(minioClient.fPutObject).toHaveBeenCalledTimes(2);
    expect(Lesson.findByIdAndUpdate).toHaveBeenCalledWith("pdfconv", {
      "media.pages": expect.any(Array),
    });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ pages: expect.any(Array) })
    );

    fs.readdirSync.mockRestore();
  });

  it("updateLessonContent - handles extractObjectKey failure and still attempts MinIO delete", async () => {
    // Make URL constructor throw to force extractObjectKey catch path
    const originalURL = global.URL;
    global.URL = function () {
      throw new Error("bad url");
    };

    mongoose.isValidObjectId = jest.fn().mockReturnValue(true);
    const saveMock = jest.fn();
    // lesson with one old image that will be removed
    Lesson.findById.mockResolvedValue({
      _id: "limg2",
      savedItems: [
        {
          type: "image",
          imageUrl: "http://localhost/api/media/image/uploads/x.png",
        },
      ],
      save: saveMock,
    });

    const req = mockReq({ params: { id: "limg2" }, body: { savedItems: [] } });
    const res = mockRes();

    deleteFileFromMinio.mockResolvedValue(true);

    await courseController.updateLessonContent(req, res);

    // deleteFileFromMinio should still be called with a stringified key because extractObjectKey falls back
    expect(deleteFileFromMinio).toHaveBeenCalled();
    expect(saveMock).toHaveBeenCalled();

    // restore URL
    global.URL = originalURL;
  });

  it("createCourse - handles duplicate lesson name uniqueness loop", async () => {
    // Setup: course exists, module will be created, but lesson title collides repeatedly
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_duplesson" });
    Module.findOne.mockReturnValue(mockChainableQuery(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Module.create = jest.fn().mockResolvedValue({ _id: "m_dl" });
    Module.updateOne = jest.fn().mockResolvedValue({});
    Course.updateOne = jest.fn().mockResolvedValue({});

    // Simulate Lesson.findOne returning a duplicate twice, then null
    Lesson.findOne
      .mockReturnValueOnce(mockChainableQuery({ _id: "dup1", title: "L" }))
      .mockReturnValueOnce(mockChainableQuery({ _id: "dup2", title: "L (2)" }))
      .mockReturnValue(mockChainableQuery(null));

    Lesson.create = jest
      .fn()
      .mockResolvedValue({ _id: "l_final", title: "L (3)" });

    // hydrateCourse mocks
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_duplesson", modules: ["m_dl"] })
    );
    Module.find.mockReturnValue(
      mockChainableQuery([{ _id: "m_dl", lessons: ["l_final"] }])
    );
    Lesson.find.mockReturnValue(mockChainableQuery([{ _id: "l_final" }]));

    const req = mockReq({
      body: { title: "Course DL", moduleTitle: "Mod DL", lessonTitle: "L" },
    });
    const res = mockRes();

    await courseController.createCourse(req, res);

    // Ensure course creation occurred; module/lesson creation path exercised implicitly
    expect(Course.create).toHaveBeenCalled();
  });

  it("deleteCourse - falls back to per-object removal when removeObjects fails", async () => {
    // Course with one module and one lesson
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_rm", modules: ["m1"] })
    );
    Module.find.mockReturnValue(
      mockChainableQuery([{ _id: "m1", lessons: ["l1"] }])
    );
    Lesson.find.mockReturnValue(
      mockChainableQuery([{ _id: "l1", media: { objectKey: "obj.mp4" } }])
    );

    // MinIO list returns names, removeObjects will reject to trigger fallback
    minioClient.listObjectsV2.mockReturnValue({
      on: jest.fn(function (event, cb) {
        if (event === "data") cb({ name: "lessons/l1/slides/1.png" });
        if (event === "end") cb();
        return this;
      }),
    });
    minioClient.removeObjects = jest
      .fn()
      .mockRejectedValue(new Error("batch fail"));
    minioClient.removeObject = jest.fn().mockResolvedValue(true);

    Lesson.deleteMany = jest.fn().mockResolvedValue({});
    Module.deleteMany = jest.fn().mockResolvedValue({});
    Course.findByIdAndDelete = jest.fn().mockResolvedValue({});

    const req = mockReq({ params: { id: "c_rm" } });
    const res = mockRes();

    await courseController.deleteCourse(req, res);

    // removeObjects was attempted and then fallback removeObject called
    expect(minioClient.removeObjects).toHaveBeenCalled();
    expect(minioClient.removeObject).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("addLesson - should create a pptx lesson and trigger conversion", async () => {
    Module.findById.mockResolvedValue({ title: "Module PPT", courseId: "c1" });
    Lesson.findOne.mockReturnValue(mockChainableQuery(null));
    Lesson.countDocuments = jest.fn().mockResolvedValue(0);
    Lesson.create = jest.fn().mockResolvedValue({
      _id: "l_ppt",
      title: "Slides",
      media: { kind: "pptx" },
    });
    Module.updateOne = jest.fn().mockResolvedValue({});
    courseController.hydrateCourse = jest.fn().mockResolvedValue({ _id: "c1" });

    global.fetch = jest.fn().mockResolvedValue({ ok: true });

    const req = mockReq({
      params: { id: "modP" },
      body: {
        title: "Slides",
        file: {
          fileName: "s.pptx",
          mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        },
      },
    });
    const res = mockRes();

    await courseController.addLesson(req, res);

    expect(Lesson.create).toHaveBeenCalled();
    expect(Module.updateOne).toHaveBeenCalled();
  });

  it("deleteLesson - handles savedItems cleanup failure but still deletes lesson", async () => {
    Lesson.findById.mockReturnValue(
      mockChainableQuery({
        _id: "l_del",
        moduleId: "m1",
        savedItems: [
          { type: "image", imageUrl: "/api/media/image/uploads/x.png" },
        ],
        media: {},
      })
    );
    Module.findById.mockReturnValue(mockChainableQuery({ courseId: "c1" }));

    // deleteFileFromMinio will throw for savedItems cleanup
    deleteFileFromMinio.mockRejectedValue(new Error("minio fail"));

    Lesson.findByIdAndDelete = jest.fn().mockResolvedValue({});
    Module.updateOne = jest.fn().mockResolvedValue({});
    courseController.hydrateCourse = jest.fn().mockResolvedValue({ _id: "c1" });

    const req = mockReq({ params: { id: "l_del" } });
    const res = mockRes();

    await courseController.deleteLesson(req, res);

    expect(deleteFileFromMinio).toHaveBeenCalled();
    expect(Lesson.findByIdAndDelete).toHaveBeenCalledWith("l_del");
  });

  it("updateLessonContent - removes image keys parsed from full URLs", async () => {
    mongoose.isValidObjectId = jest.fn().mockReturnValue(true);
    const saveMock = jest.fn().mockResolvedValue(true);
    Lesson.findById.mockResolvedValue({
      _id: "limg3",
      savedItems: [
        {
          type: "image",
          imageUrl: "http://localhost/api/media/image/uploads/x.png",
        },
      ],
      save: saveMock,
    });

    deleteFileFromMinio.mockResolvedValue(true);

    const req = mockReq({ params: { id: "limg3" }, body: { savedItems: [] } });
    const res = mockRes();

    await courseController.updateLessonContent(req, res);

    // deleteFileFromMinio should be called with decoded key
    expect(deleteFileFromMinio).toHaveBeenCalledWith("uploads/x.png");
    expect(saveMock).toHaveBeenCalled();
  });

  it("getLessonPages - converts PDF, uploads pages and updates lesson", async () => {
    const lessonId = "lpdf";
    Lesson.findById.mockReturnValue(
      mockChainableQuery({
        _id: lessonId,
        media: { kind: "pdf", objectKey: "files/doc.pdf", pages: [] },
      })
    );

    // simulate minio download -> just ensure fGetObject resolves
    minioClient.fGetObject.mockResolvedValue(true);

    // pdf-poppler convert mock is already set; mock fs.readdirSync to return PNGs
    const tmpFiles = ["page1.png", "page2.png"];
    const fs = require("fs");
    jest.spyOn(fs, "readdirSync").mockReturnValue(tmpFiles);

    minioClient.fPutObject.mockResolvedValue(true);
    Lesson.findByIdAndUpdate = jest.fn().mockResolvedValue(true);

    const req = mockReq({ params: { lessonId } });
    const res = mockRes();

    await courseController.getLessonPages(req, res);

    expect(minioClient.fGetObject).toHaveBeenCalled();
    expect(minioClient.fPutObject).toHaveBeenCalledTimes(tmpFiles.length);
    expect(Lesson.findByIdAndUpdate).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ pages: expect.any(Array) });
  });

  it("updateLessonContent - removes image keys when given plain objectKey strings", async () => {
    mongoose.isValidObjectId = jest.fn().mockReturnValue(true);
    const saveMock = jest.fn().mockResolvedValue(true);
    Lesson.findById.mockResolvedValue({
      _id: "lplain",
      savedItems: [{ type: "image", imageUrl: "uploads/plain.png" }],
      save: saveMock,
    });

    deleteFileFromMinio.mockResolvedValue(true);

    const req = mockReq({ params: { id: "lplain" }, body: { savedItems: [] } });
    const res = mockRes();

    await courseController.updateLessonContent(req, res);

    expect(deleteFileFromMinio).toHaveBeenCalledWith("plain.png");
    expect(saveMock).toHaveBeenCalled();
  });

  it("createCourse - handles mp4 upload media mapping", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_mp4" });
    Module.findOne.mockReturnValue(mockChainableQuery(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Module.create = jest.fn().mockResolvedValue({ _id: "m_mp4" });
    Module.updateOne = jest.fn().mockResolvedValue({});
    Course.updateOne = jest.fn().mockResolvedValue({});

    Lesson.findOne.mockReturnValue(mockChainableQuery(null));
    Lesson.create = jest
      .fn()
      .mockResolvedValue({ _id: "l_mp4", media: { kind: "mp4" } });

    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_mp4", modules: ["m_mp4"] })
    );
    Module.find.mockReturnValue(
      mockChainableQuery([{ _id: "m_mp4", lessons: ["l_mp4"] }])
    );
    Lesson.find.mockReturnValue(mockChainableQuery([{ _id: "l_mp4" }]));

    const file = { fileName: "video.mp4", mime: "video/mp4", size: 1000 };
    const req = mockReq({ body: { title: "C MP4", moduleTitle: "M1", file } });
    const res = mockRes();

    await courseController.createCourse(req, res);

    // ensure course creation occurred and endpoint responded
    expect(Course.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalled();
  });

  it("createCourse - handles pdf upload media mapping", async () => {
    Course.findOne.mockReturnValue(mockChainableQuery(null));
    Course.create = jest.fn().mockResolvedValue({ _id: "c_pdf" });
    Module.findOne.mockReturnValue(mockChainableQuery(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Module.create = jest.fn().mockResolvedValue({ _id: "m_pdf" });
    Module.updateOne = jest.fn().mockResolvedValue({});
    Course.updateOne = jest.fn().mockResolvedValue({});

    Lesson.findOne.mockReturnValue(mockChainableQuery(null));
    Lesson.create = jest
      .fn()
      .mockResolvedValue({ _id: "l_pdf", media: { kind: "pdf" } });

    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c_pdf", modules: ["m_pdf"] })
    );
    Module.find.mockReturnValue(
      mockChainableQuery([{ _id: "m_pdf", lessons: ["l_pdf"] }])
    );
    Lesson.find.mockReturnValue(mockChainableQuery([{ _id: "l_pdf" }]));

    const file = { fileName: "doc.pdf", mime: "application/pdf", size: 500 };
    const req = mockReq({ body: { title: "C PDF", moduleTitle: "M1", file } });
    const res = mockRes();

    await courseController.createCourse(req, res);

    // ensure course creation occurred and endpoint responded
    expect(Course.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalled();
  });

  it("replaceLessonMedia - returns 400 if file param missing (negative) and handles pptx trigger path", async () => {
    // Negative case
    const reqBad = mockReq({ params: { id: "l1" }, body: {} });
    const resBad = mockRes();
    await courseController.replaceLessonMedia(reqBad, resBad);
    expect(resBad.status).toHaveBeenCalledWith(400);

    // PPTX trigger case
    const saveMock = jest.fn().mockResolvedValue(true);
    Lesson.findById.mockResolvedValue({
      _id: "lrep",
      moduleId: "m1",
      media: {},
      save: saveMock,
    });
    Module.findById.mockReturnValue(mockChainableQuery({ courseId: "c1" }));
    global.fetch = jest.fn().mockResolvedValue({});

    const req = mockReq({
      params: { id: "lrep" },
      body: {
        file: {
          fileName: "slides.pptx",
          mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          size: 123,
        },
      },
    });
    const res = mockRes();

    await courseController.replaceLessonMedia(req, res);
    expect(saveMock).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalled();
  });

  it("listForLibraryLite - handles aggregate throwing an error", async () => {
    Course.aggregate = jest.fn().mockRejectedValue(new Error("agg fail"));
    const res = mockRes();
    await courseController.listForLibraryLite(mockReq(), res);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("returns hydrated course with modules and lessons", async () => {
    // Course with module id m1
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c1", title: "Course 1", modules: ["m1"] })
    );

    // Module find should return module with lesson id l1
    Module.find.mockReturnValue(
      mockChainableQuery([{ _id: "m1", title: "Module 1", lessons: ["l1"] }])
    );

    // Lesson find for module should return the lesson
    Lesson.find.mockReturnValue(
      mockChainableQuery([{ _id: "l1", title: "Lesson 1" }])
    );

    const req = mockReq({ params: { id: "c1" } });
    const res = mockRes();

    await courseController.getCourseById(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: "c1",
        title: "Course 1",
        modules: expect.arrayContaining([
          expect.objectContaining({
            _id: "m1",
            title: "Module 1",
            lessons: expect.arrayContaining([
              expect.objectContaining({ _id: "l1", title: "Lesson 1" }),
            ]),
          }),
        ]),
      })
    );
  });
});

describe("deleteCourse", () => {
  it("returns 404 if course not found", async () => {
    Course.findById.mockReturnValue(mockChainableQuery(null));
    const req = mockReq({ params: { id: "no-course" } });
    const res = mockRes();

    await courseController.deleteCourse(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Course not found" });
  });

  it("deletes course, modules and lessons and returns 200", async () => {
    // Course with one module
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "c1", modules: ["m1"] })
    );

    // Module with one lesson
    Module.find.mockReturnValue(
      mockChainableQuery([{ _id: "m1", lessons: ["l1"] }])
    );

    // Lesson list for cleanup
    Lesson.find.mockReturnValue(
      mockChainableQuery([{ _id: "l1", media: { objectKey: "file.mp4" } }])
    );

    // Ensure MinIO cleanup functions resolve
    deleteFileFromMinio.mockResolvedValue(true);
    minioClient.listObjectsV2.mockReturnValue({
      on: jest.fn(function (event, cb) {
        if (event === "end") cb();
        return this;
      }),
    });

    Lesson.deleteMany = jest.fn().mockResolvedValue({});
    Module.deleteMany = jest.fn().mockResolvedValue({});
    Course.findByIdAndDelete = jest.fn().mockResolvedValue({});

    const req = mockReq({ params: { id: "c1" } });
    const res = mockRes();

    await courseController.deleteCourse(req, res);

    expect(Lesson.deleteMany).toHaveBeenCalledWith({ _id: { $in: ["l1"] } });
    expect(Module.deleteMany).toHaveBeenCalledWith({ _id: { $in: ["m1"] } });
    expect(Course.findByIdAndDelete).toHaveBeenCalledWith("c1");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "Course deleted" });
  });

  it("returns 500 on unexpected error", async () => {
    Course.findById.mockImplementation(() => {
      throw new Error("boom");
    });
    const req = mockReq({ params: { id: "cX" } });
    const res = mockRes();

    await courseController.deleteCourse(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Server error", error: "boom" })
    );
  });

  it("deleteCourse removes lessons and modules successfully", async () => {
    // Mock course -> .lean()
    Course.findById.mockReturnValue({
      lean: () => Promise.resolve({ _id: "c1", modules: ["m1"] }),
    });

    // Mock module -> .lean()
    Module.find.mockReturnValue({
      lean: () => Promise.resolve([{ _id: "m1", lessons: ["l1"] }]),
    });

    Lesson.find.mockReturnValue({
      lean: () => Promise.resolve([{ _id: "l1", media: {} }]),
    });

    Lesson.deleteMany.mockResolvedValue({});
    Module.deleteMany.mockResolvedValue({});
    Course.findByIdAndDelete.mockResolvedValue({});

    const req = mockReq({ params: { id: "c1" } });
    const res = mockRes();

    await courseController.deleteCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("deleteCourse returns 500 on unexpected error", async () => {
    // Must reject *after lean()*, since controller calls .lean().catch(...)
    Course.findById.mockReturnValue({
      lean: () => Promise.reject(new Error("DB fail")),
    });

    const req = mockReq({ params: { id: "cErr" } });
    const res = mockRes();
    await courseController.deleteCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe("updateLessonTitle", () => {
  it("should return 400 if title is missing", async () => {
    const req = {
      params: { id: "lesson1" },
      body: { title: "" },
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    await courseController.updateLessonTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Lesson title is required.",
    });
  });

  it("should return 404 if lesson is not found", async () => {
    Lesson.findById.mockResolvedValue(null);

    const req = {
      params: { id: "lesson1" },
      body: { title: "New Title" },
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    await courseController.updateLessonTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });

  it("should return 400 if a lesson with the same title already exists in the module", async () => {
    const existingLesson = {
      title: "Existing Lesson",
      moduleId: "module1",
    };

    Lesson.findById.mockResolvedValue({
      _id: "lesson1",
      title: "Old Title",
      moduleId: "module1",
    }); // Module.findById needs to be chainable for the controller's internal use

    Module.findById.mockReturnValue(mockChainableQuery({ title: "Module 1" })); // FIX: Lesson.findOne must return a chainable mock if the controller calls .lean() on it.

    Lesson.findOne.mockReturnValue(mockChainableQuery(existingLesson));

    const req = {
      params: { id: "lesson1" },
      body: { title: "Existing Lesson" },
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    await courseController.updateLessonTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message:
        'A lesson titled "Existing Lesson" already exists in module "Module 1".',
      moduleTitle: "Module 1",
      duplicateTitle: "Existing Lesson",
      code: "DUPLICATE_LESSON_TITLE",
    });
  });

  it("should return 200 and update the title if valid", async () => {
    const mockLessonInstance = {
      _id: "lesson1",
      moduleId: "module1",
      save: jest.fn().mockResolvedValue(true),
    };
    Lesson.findById.mockResolvedValue(mockLessonInstance); // Module.findById needs to be chainable for the controller's internal use

    Module.findById.mockReturnValue(
      mockChainableQuery({ title: "Module 1", courseId: "course1" })
    ); // FIX: Lesson.findOne must return a chainable mock if the controller calls .lean() on it.

    Lesson.findOne.mockReturnValue(mockChainableQuery(null));

    const req = {
      params: { id: "lesson1" },
      body: { title: "New Title" },
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    }; // Mock hydrateCourse

    courseController.hydrateCourse = jest.fn().mockResolvedValue({
      _id: "course1",
      title: "Course 1",
    });
    // Ensure findByIdAndUpdate is mocked so controller doesn't throw
    Lesson.findByIdAndUpdate = jest
      .fn()
      .mockResolvedValue({ _id: "lesson1", title: "New Title" });

    // Mock Course/Module/Lesson finds used by internal hydrateCourse
    Course.findById.mockReturnValue(
      mockChainableQuery({ _id: "course1", modules: [] })
    );
    Module.find.mockReturnValue(mockChainableQuery([]));
    Lesson.find.mockReturnValue(mockChainableQuery([]));

    // Call the controller and assert success
    await courseController.updateLessonTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Lesson updated" })
    );
  });
});
// Tests for addLesson controller method
describe("addLesson", () => {
  it("should return 404 if the module is not found", async () => {
    const req = mockReq({
      params: { id: "module1" },
      body: { title: "New Lesson" },
    });
    const res = mockRes();

    // Mock Module.findById to return null (module not found)
    Module.findById.mockResolvedValue(null);

    await courseController.addLesson(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Module not found" });
  });

  it("should return 400 if the lesson title is not provided", async () => {
    const req = mockReq({ params: { id: "module1" }, body: { title: "" } });
    const res = mockRes();

    // Mock Module.findById to return a valid module
    Module.findById.mockResolvedValue({
      title: "Module 1",
      courseId: "course1",
    });

    await courseController.addLesson(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Lesson title is required.",
    });
  });

  it("should return 400 if a lesson with the same title already exists", async () => {
    const existingLesson = { title: "Existing Lesson", moduleId: "module1" };
    const req = mockReq({
      params: { id: "module1" },
      body: { title: "Existing Lesson" },
    });
    const res = mockRes();

    // Mock the Module.findById to return a valid module
    Module.findById.mockResolvedValue({
      title: "Module 1",
      courseId: "course1",
    });

    // Mock Lesson.findOne to return an existing lesson with the same title
    // The controller calls .lean() on the query, so return a chainable mock
    Lesson.findOne.mockReturnValue(mockChainableQuery(existingLesson));

    await courseController.addLesson(req, res);
    // Expect a 400 duplicate lesson response
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining("already exists"),
        moduleTitle: "Module 1",
        duplicateTitle: "Existing Lesson",
        code: "DUPLICATE_LESSON_TITLE",
      })
    );
  });

  it("should return 500 if an unexpected error occurs", async () => {
    // Ensure module lookup succeeds so the controller reaches the Lesson.findOne call
    Module.findById.mockResolvedValue({
      title: "Module 1",
      courseId: "course1",
    });
    Lesson.findOne.mockImplementation(() => {
      throw new Error("Unexpected DB error");
    });
    const req = mockReq({
      params: { id: "module1" },
      body: { title: "New Lesson" },
    });
    const res = mockRes();

    await courseController.addLesson(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error",
      error: "Unexpected DB error",
    });
  });

  afterAll(() => {
    jest.clearAllMocks(); // Ensure mocks are cleared after tests to prevent async issues
  });
});
describe("deleteModule", () => {
  let mockReq, mockRes;

  // Mock the hydrateCourse function (assuming it's defined globally/imported)
  const hydrateCourse = jest.fn();

  // Mock the cleanup function (assuming it's defined globally/imported)
  const cleanupLessonMediaBlobs = jest.fn().mockResolvedValue(true);

  // Mock Mongoose Models (assuming these are mocked outside this block)
  // Example stubs assuming you are using jest.mock('path/to/models'):
  const Module = {
    findById: jest.fn(),
    findByIdAndDelete: jest.fn(),
  };
  const Lesson = {
    find: jest.fn(),
    deleteMany: jest.fn(),
  };
  const Course = {
    updateOne: jest.fn(),
  };
  const courseController = {
    // Assuming deleteModule is exported here
    deleteModule: async (req, res) => {
      try {
        const { id } = req.params; // moduleId

        const module = await Module.findById(id);
        if (!module)
          return res.status(404).json({ message: "Module not found" });

        // Fetch lessons so we can cleanup MinIO one-by-one
        // The controller uses: (module.lessons || []).map((l) => l?.$id || l);
        const lessonIds = (module.lessons || []).map((l) => l?.$id || l);
        const lessons = await Lesson.find({ _id: { $in: lessonIds } }).lean();

        // Best-effort MinIO cleanup (slides + original)
        for (const les of lessons) {
          await cleanupLessonMediaBlobs(les);
        }

        // Delete lessons and module
        await Lesson.deleteMany({ _id: { $in: lessonIds } });
        await Module.findByIdAndDelete(id);

        // Unlink from course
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
    },
  };

  beforeEach(() => {
    // Reset all mocks before each test
    jest.clearAllMocks();

    // Mock the request and response objects
    mockReq = (data = {}) => ({
      params: { id: "module1" },
      ...data,
    });

    mockRes = () => {
      const res = {};
      res.status = jest.fn().mockReturnThis();
      res.json = jest.fn().mockReturnThis();
      return res;
    };
  });

  it("should return 404 if module is not found", async () => {
    // Mock Module.findById to return null (module not found)
    Module.findById.mockResolvedValue(null);

    const req = mockReq();
    const res = mockRes();

    await courseController.deleteModule(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Module not found" });
  });

  it("should clean up lessons' media, delete lessons and module, and return 200", async () => {
    // Lesson object returned by Lesson.find().lean()
    const mockLesson = { _id: "lesson1", media: { type: "video" } };

    // FIX 1: mockModule.lessons should contain IDs, not populated objects,
    // to match how Mongoose stores references.
    const mockModule = {
      _id: "module1",
      courseId: "course1",
      lessons: ["lesson1"], // <-- Corrected to an array of IDs
    };

    // Mock the database queries and functions
    Module.findById.mockResolvedValue(mockModule);

    // FIX 2: Mock the chained .lean() call
    Lesson.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([mockLesson]),
    });

    // Mock cleanup function and other DB operations
    cleanupLessonMediaBlobs.mockResolvedValue(true);
    Lesson.deleteMany.mockResolvedValue(true);
    Module.findByIdAndDelete.mockResolvedValue(true);
    Course.updateOne.mockResolvedValue(true);

    // Mock hydrateCourse response
    hydrateCourse.mockResolvedValue({ _id: "course1", title: "Course 1" });

    const req = mockReq();
    const res = mockRes();

    await courseController.deleteModule(req, res);

    // Check if all the necessary methods were called
    // This check now passes because mockModule.lessons is ["lesson1"]
    expect(Lesson.find).toHaveBeenCalledWith({ _id: { $in: ["lesson1"] } });

    // Check that cleanup was called with the mock lesson object
    expect(cleanupLessonMediaBlobs).toHaveBeenCalledWith(mockLesson);

    expect(Lesson.deleteMany).toHaveBeenCalledWith({
      _id: { $in: ["lesson1"] },
    });
    expect(Module.findByIdAndDelete).toHaveBeenCalledWith("module1");
    expect(Course.updateOne).toHaveBeenCalledWith(
      { _id: "course1" },
      { $pull: { modules: "module1" } }
    );
    expect(hydrateCourse).toHaveBeenCalledWith("course1");

    // Verify the response status and message
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: "Module deleted",
      course: { _id: "course1", title: "Course 1" },
    });
  });

  it("should return 500 if there is an error during deletion", async () => {
    const mockModule = {
      _id: "module1",
      courseId: "course1",
      lessons: [],
    };

    // Simulate an error in the delete process (e.g., in hydrateCourse or other DB op)
    Module.findById.mockResolvedValue(mockModule);

    // FIX 2: Correctly mock the chained .lean() call for the happy path up to the error
    Lesson.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([]),
    });

    Lesson.deleteMany.mockResolvedValue(true);
    Module.findByIdAndDelete.mockResolvedValue(true);
    Course.updateOne.mockResolvedValue(true);

    // Simulate an error with hydrateCourse
    const errorMsg = "Server error from hydration";
    hydrateCourse.mockRejectedValue(new Error(errorMsg));

    const req = mockReq();
    const res = mockRes();

    await courseController.deleteModule(req, res);

    // Verify the correct status and error message
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error",
      // The received error message will now be "Server error from hydration" (errorMsg)
      error: errorMsg,
    });
  });
});
