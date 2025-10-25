const {
  uploadSingle,
  convertLessonPptToDrafts,
  deleteObject,
  streamImage,
  streamByObjectKey,
} = require("../controllers/mediaController");

const Lesson = require("../models/lessonModel");
const {
  minioClient,
  uploadFileToMinio,
  deleteFileFromMinio,
  bucketName,
} = require("../utils/minioUpload");

jest.mock("../models/lessonModel");
jest.mock("../utils/minioUpload");

const mockReq = (
  body = {},
  files = {},
  params = {},
  query = {},
  headers = {}
) => ({
  body,
  files,
  params,
  query,
  headers,
});

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  res.setHeader = jest.fn();
  res.end = jest.fn();
  return res;
};

describe("Media Controller Tests", () => {
  let req;
  let res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  describe("uploadSingle", () => {
    it("should upload a file and return 201", async () => {
      const mockFile = { name: "test.pdf" };
      const mockMeta = { fileName: "test.pdf", fileUrl: "url" };
      uploadFileToMinio.mockResolvedValue(mockMeta);

      req = mockReq({}, { file: mockFile });

      await uploadSingle(req, res);

      expect(uploadFileToMinio).toHaveBeenCalledWith(mockFile);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: "Uploaded",
        file: mockMeta,
      });
    });

    it("should return 400 if no file uploaded", async () => {
      req = mockReq({}, {});
      await uploadSingle(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "No file uploaded. Use form field 'file'.",
      });
    });

    it("should return 500 if upload fails", async () => {
      const mockFile = { name: "test.pdf" };
      uploadFileToMinio.mockRejectedValue(new Error("Fail"));
      req = mockReq({}, { file: mockFile });

      await uploadSingle(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Fail" });
    });
  });

  describe("convertLessonPptToDrafts", () => {
    it("should return 404 if lesson not found", async () => {
      Lesson.findById.mockResolvedValue(null);
      req = mockReq({}, {}, { lessonId: "lesson1" });
      await convertLessonPptToDrafts(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
    });

    it("should return 400 if lesson media is not PPT/PPTX", async () => {
      Lesson.findById.mockResolvedValue({ media: { kind: "pdf" } });
      req = mockReq({}, {}, { lessonId: "lesson1" });
      await convertLessonPptToDrafts(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Lesson media is not PPT/PPTX",
      });
    });

    it("should return 500 on internal error", async () => {
      Lesson.findById.mockRejectedValue(new Error("DB error"));
      req = mockReq({}, {}, { lessonId: "lesson1" });
      await convertLessonPptToDrafts(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        message: "Server error",
        error: "DB error",
      });
    });
  });

  describe("deleteObject", () => {
    it("should delete object successfully", async () => {
      req = mockReq({}, {}, { objectKey: "key1" });
      deleteFileFromMinio.mockResolvedValue();
      await deleteObject(req, res);
      expect(deleteFileFromMinio).toHaveBeenCalledWith("key1");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ message: "Deleted" });
    });

    it("should return 400 if objectKey missing", async () => {
      req = mockReq({}, {}, {}, {});
      await deleteObject(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "objectKey required" });
    });

    it("should return 500 if delete fails", async () => {
      req = mockReq({}, {}, { objectKey: "key1" });
      deleteFileFromMinio.mockRejectedValue(new Error("Fail"));
      await deleteObject(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Fail" });
    });
  });

  describe("streamImage", () => {
    it("should return 400 if fileName missing", async () => {
      req = mockReq({}, {}, {});
      await streamImage(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "fileName is required",
      });
    });

    it("should stream image successfully", async () => {
      const mockStream = { on: jest.fn(), pipe: jest.fn() };
      minioClient.statObject.mockResolvedValue({
        metaData: { "content-type": "image/png" },
      });
      minioClient.getObject.mockResolvedValue(mockStream);
      req = mockReq({}, {}, { fileName: "img.png" });

      await streamImage(req, res);

      expect(minioClient.statObject).toHaveBeenCalledWith(
        bucketName,
        "img.png"
      );
      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/png");
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });

    it("should return 404 if minio getObject fails", async () => {
      minioClient.statObject.mockResolvedValue({ metaData: {} });
      minioClient.getObject.mockRejectedValue(new Error("Not found"));
      req = mockReq({}, {}, { fileName: "img.png" });

      await streamImage(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Image not found" });
    });
  });

  describe("streamByObjectKey", () => {
    it("should return 400 if key missing", async () => {
      req = mockReq({}, {}, {});
      await streamByObjectKey(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Missing key" });
    });

    it("should stream object successfully", async () => {
      const mockStream = { on: jest.fn(), pipe: jest.fn() };
      minioClient.getObject.mockResolvedValue(mockStream);
      req = mockReq({}, {}, { key: encodeURIComponent("key.png") });

      await streamByObjectKey(req, res);

      expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/png");
      expect(mockStream.pipe).toHaveBeenCalledWith(res);
    });

    it("should return 404 if getObject fails", async () => {
      minioClient.getObject.mockRejectedValue(new Error("Not found"));
      req = mockReq({}, {}, { key: "key.png" });

      await streamByObjectKey(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Object not found" });
    });
  });
});
