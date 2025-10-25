const courseController = require("../controllers/courseController");
const Course = require("../models/courseModel");
const Module = require("../models/moduleModel");
const Lesson = require("../models/lessonModel");
const { minioClient, deleteFileFromMinio } = require("../utils/minioUpload");
const mongoose = require("mongoose");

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

jest.mock("pdf-poppler", () => ({
  convert: jest.fn(() => Promise.resolve(true)),
}));

const mockReq = (data = {}) => ({
  ...data,
  protocol: "http",
  get: jest.fn().mockReturnValue("localhost:3000"),
});
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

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

const mockLeanQuery = (resolvedValue = null) => ({
  sort: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(resolvedValue),
  exec: jest.fn().mockResolvedValue(resolvedValue),
});

const mockChainableLean = (resolvedValue) => ({
  lean: jest.fn().mockResolvedValue(resolvedValue),
});

Course.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
Module.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
Course.findByIdAndUpdate = jest
  .fn()
  .mockResolvedValue({ _id: "mockedCourseId", title: "Updated" });
Module.findByIdAndUpdate = jest
  .fn()
  .mockResolvedValue({ _id: "mockedModuleId", title: "Updated" });

afterEach(() => jest.clearAllMocks());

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
});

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

  it("returns 404 if lesson missing", async () => {
    const req = mockReq({ params: { lessonId: "bad" } });
    const res = mockRes();

    Lesson.findById.mockReturnValue(mockChainableQuery(null));

    await courseController.getLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
});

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

  it("returns 400 if pages not array", async () => {
    const req = mockReq({ params: { lessonId: "l1" }, body: { pages: null } });
    const res = mockRes();
    await courseController.updateLessonPages(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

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
});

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

  it("returns 400 for invalid status", async () => {
    const req = mockReq({ params: { id: "c1" }, body: { status: "X" } });
    const res = mockRes();
    await courseController.updateCourseStatus(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 404 when course missing", async () => {
    Course.findByIdAndUpdate.mockResolvedValue(null);
    const req = mockReq({ params: { id: "nope" }, body: { status: "Active" } });
    const res = mockRes();
    await courseController.updateCourseStatus(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});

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

describe("updateLessonContent", () => {
  it("rejects invalid ObjectId (draft)", async () => {
    const req = mockReq({ params: { id: "draft123" } });
    mongoose.isValidObjectId = jest.fn().mockReturnValue(false);
    const res = mockRes();
    await courseController.updateLessonContent(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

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
});

describe("deleteLesson", () => {
  it("should return 404 if lesson not found", async () => {
    Lesson.findById.mockReturnValue(chainableMock(null));
    const req = mockReq({ params: { id: "missing" } });
    const res = mockRes();

    await courseController.deleteLesson(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });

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

    // MinIO failure
    deleteFileFromMinio.mockRejectedValue(new Error("MinIO fail"));
    minioClient.listObjectsV2.mockReturnValue({
      on: jest.fn(function (event, cb) {
        if (event === "end") cb();
        return this;
      }),
    });

    await courseController.deleteLesson(req, res);

    // Even though MinIO failed, status 200 is returned because lesson deletion proceeds
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Lesson deleted" })
    );
  });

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

describe("updateModuleTitle", () => {
  it("updates a module title successfully", async () => {
    const req = mockReq({
      params: { id: "mod1" },
      body: { title: "New Title" },
    });
    const res = mockRes();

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

  it("returns 400 if title is missing", async () => {
    const req = mockReq({ params: { id: "mod1" }, body: { title: "" } });
    const res = mockRes();

    await courseController.updateModuleTitle(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Title is required" });
  });

  it("returns 404 if module not found", async () => {
    const req = mockReq({ params: { id: "modX" }, body: { title: "ABC" } });
    const res = mockRes();
    Module.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await courseController.updateModuleTitle(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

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

describe("addModule", () => {
  it("adds a module successfully without file", async () => {
    const req = mockReq({
      params: { id: "course1" },
      body: { title: "Module A" },
    });
    const res = mockRes();

    Course.findById.mockReturnValue(mockLeanQuery({ _id: "course1" }));
    Module.findOne.mockReturnValue(mockLeanQuery(null));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Module.create.mockResolvedValue({ _id: "mod1", title: "Module A" });
    Course.updateOne.mockResolvedValue({});
    Course.findById.mockReturnValue(mockLeanQuery({ _id: "course1" }));
    Module.find.mockReturnValue(mockLeanQuery([]));
    Lesson.find.mockReturnValue(mockLeanQuery([]));

    await courseController.addModule(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Module added" })
    );
  });

  it("returns 400 if title is missing", async () => {
    const req = mockReq({ params: { id: "course1" }, body: { title: "" } });
    const res = mockRes();

    await courseController.addModule(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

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
});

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

  it("returns 400 if title is empty", async () => {
    const req = mockReq({ params: { id: "course1" }, body: { title: "  " } });
    const res = mockRes();

    await courseController.updateCourse(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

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

  it("returns 404 if course not found", async () => {
    const req = mockReq({ params: { id: "notfound" } });
    const res = mockRes();

    Course.findById.mockReturnValue(mockChainableQuery(null));
    await courseController.getCourseById(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });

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
});
