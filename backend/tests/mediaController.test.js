const {
  streamLessonMedia,
  uploadSlideDraft,
  uploadSingle,
  convertLessonPptToDrafts,
  deleteObject,
  streamImage,
  streamByObjectKey,
} = require("../controllers/mediaController");
// Import the Lesson model
const Lesson = require("../models/lessonModel");
const {
  minioClient,
  uploadFileToMinio,
  deleteFileFromMinio,
  bucketName,
} = require("../utils/minioUpload");
// Mock the Lesson model and minioUpload utils
jest.mock("../models/lessonModel");
jest.mock("../utils/minioUpload");
// Helper to create mock request and response objects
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
// Mock response object
const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnThis();
  res.json = jest.fn().mockReturnThis();
  res.setHeader = jest.fn();
  res.end = jest.fn();
  return res;
};
// Tests for mediaController
describe("Media Controller Tests", () => {
  let req;
  let res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });
// Tests for uploadSingle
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
// Test: 400 if no file uploaded
    it("should return 400 if no file uploaded", async () => {
      req = mockReq({}, {});
      await uploadSingle(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "No file uploaded. Use form field 'file'.",
      });
    });
// Test: 500 if upload fails
    it("should return 500 if upload fails", async () => {
      const mockFile = { name: "test.pdf" };
      uploadFileToMinio.mockRejectedValue(new Error("Fail"));
      req = mockReq({}, { file: mockFile });

      await uploadSingle(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ message: "Fail" });
    });
  });
// Tests for convertLessonPptToDrafts
  describe("convertLessonPptToDrafts", () => {
    it("should return 404 if lesson not found", async () => {
      Lesson.findById.mockResolvedValue(null);
      req = mockReq({}, {}, { lessonId: "lesson1" });
      await convertLessonPptToDrafts(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
    });
// Test: 400 if lesson media not PPT/PPTX
    it("should return 400 if lesson media is not PPT/PPTX", async () => {
      Lesson.findById.mockResolvedValue({ media: { kind: "pdf" } });
      req = mockReq({}, {}, { lessonId: "lesson1" });
      await convertLessonPptToDrafts(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "Lesson media is not PPT/PPTX",
      });
    });
// Test: 500 on internal error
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
// Test: Happy path conversion
    it("should convert PPTX to PNGs and save pages (happy path)", async () => {
      const os = require("os");
      const p = require("path");
      const fspLocal = require("fs/promises");
      const soffice = require("../utils/sofficeConvert");

      const lesson = {
        media: {
          kind: "pptx",
          objectKey: "uploads/lesson1.pptx",
          pages: [{ objectKey: "lessons/lesson1/slides/old.png" }],
        },
        save: jest.fn().mockResolvedValue(true),
      };
      Lesson.findById.mockResolvedValue(lesson);

      const tmpDir = p.join(os.tmpdir(), `pptconv-${Date.now()}`);
      await fspLocal.mkdir(tmpDir, { recursive: true });
      const outDir = p.join(tmpDir, "out");
      await fspLocal.mkdir(outDir, { recursive: true });

      jest.spyOn(soffice, "ensureTmpDir").mockResolvedValue(tmpDir);

      const png1 = p.join(outDir, "slide-000.png");
      const png2 = p.join(outDir, "slide-001.png");
      await fspLocal.writeFile(png1, Buffer.from([1]));
      await fspLocal.writeFile(png2, Buffer.from([2]));

      jest
        .spyOn(soffice, "sofficeConvertToPngs")
        .mockResolvedValue([png1, png2]);
      jest.spyOn(soffice, "rimraf").mockResolvedValue();

      const readStream = {
        pipe: (ws) => {
          ws.end(Buffer.from("dummy"));
          return ws;
        },
        on: jest.fn(),
      };
      minioClient.getObject.mockResolvedValue(readStream);

      minioClient.putObject.mockResolvedValue();
      minioClient.removeObject.mockResolvedValue();

      req = mockReq({}, {}, { lessonId: "lesson1" });

      await convertLessonPptToDrafts(req, res);

      expect(minioClient.putObject).toHaveBeenCalled();

      expect(minioClient.removeObject).toHaveBeenCalledWith(
        bucketName,
        "lessons/lesson1/slides/old.png"
      );

      expect(lesson.save).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ ok: true, pagesCount: expect.any(Number) })
      );

      const arg = res.json.mock.calls[0][0];
      expect(arg.pagesCount).toBeGreaterThanOrEqual(1);

      try {
        await fspLocal.rm(tmpDir, { recursive: true, force: true });
      } catch (e) {}
    }, 20000);

    it("should return 400 if no media objectKey on lesson", async () => {
      Lesson.findById.mockResolvedValue({ media: { kind: "pptx" } });
      req = mockReq({}, {}, { lessonId: "lesson1" });
      await convertLessonPptToDrafts(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "No media objectKey on lesson",
      });
    });
  });
//  describe tests for deleteObject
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
// Tests for streamImage
  describe("streamImage", () => {
    it("should return 400 if fileName missing", async () => {
      req = mockReq({}, {}, {});
      await streamImage(req, res);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        message: "fileName is required",
      });
    });
// Test: Successful image streaming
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
// Tests for streamByObjectKey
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
// Test: 404 if getObject fails
    it("should return 404 if getObject fails", async () => {
      minioClient.getObject.mockRejectedValue(new Error("Not found"));
      req = mockReq({}, {}, { key: "key.png" });

      await streamByObjectKey(req, res);
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({ message: "Object not found" });
    });
// Test: does not call status if headers already sent
    it("should not call status if headers already sent", async () => {
      const stream = {
        on: jest.fn(),
        pipe: jest.fn(() => {
          res.headersSent = true;
        }),
      };
      minioClient.getObject.mockResolvedValue(stream);
      req = mockReq({}, {}, { key: "k.png" });
      await streamByObjectKey(req, res);
      expect(res.status).not.toHaveBeenCalled();
    });
//  test: handles error event in stream
    it("should handle error event in streamByObjectKey", async () => {
      const mockStream = {
        on: jest.fn((e, cb) => {
          if (e === "error") cb(new Error("stream fail"));
          return mockStream;
        }),
        pipe: jest.fn(),
      };
      minioClient.getObject.mockResolvedValue(mockStream);
      req = mockReq({}, {}, { key: encodeURIComponent("slides/test.png") });
      await streamByObjectKey(req, res);
      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
//  unit tests for uploadSlideDraft
describe("uploadSlideDraft", () => {
  it("should return 400 if no file is uploaded", async () => {
    const req = mockReq({}, {});
    const res = mockRes();
    await uploadSlideDraft(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "No file uploaded. Use form field 'file'.",
    });
  });

  it("should return 400 if file is not PNG", async () => {
    const req = mockReq({}, { file: { mimetype: "image/jpeg" } });
    const res = mockRes();
    await uploadSlideDraft(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Only PNG slides are accepted.",
    });
  });
// Test: Successful PNG slide draft upload
  it("should upload a PNG slide draft successfully", async () => {
    const buf = Buffer.from([1, 2, 3, 4]);
    const req = mockReq(
      { draftGroupId: "dg1", index: "1" },
      { file: { data: buf, size: buf.length, mimetype: "image/png" } }
    );
    const res = mockRes();

    minioClient.putObject.mockResolvedValue();

    await uploadSlideDraft(req, res);

    const expectedKey = `slides/drafts/dg1/slide-001.png`;
    expect(minioClient.putObject).toHaveBeenCalledWith(
      bucketName,
      expectedKey,
      buf,
      buf.length,
      { "Content-Type": "image/png" }
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ok: true,
        objectKey: expectedKey,
        draftGroupId: "dg1",
        index: 1,
      })
    );
  });
// Test: Upload from tempFilePath
  it("should read from tempFilePath and upload successfully", async () => {
    const os = require("os");
    const p = require("path");
    const fspLocal = require("fs/promises");

    const tmpDir = os.tmpdir();
    const tmpFile = p.join(tmpDir, `test-slide-${Date.now()}.png`);
    const buf = Buffer.from([9, 8, 7]);
    await fspLocal.writeFile(tmpFile, buf);

    const req = mockReq(
      { draftGroupId: "dg2", index: "2" },
      { file: { tempFilePath: tmpFile, mimetype: "image/png" } }
    );
    const res = mockRes();

    minioClient.putObject.mockResolvedValue();

    await uploadSlideDraft(req, res);

    const expectedKey = `slides/drafts/dg2/slide-002.png`;
    expect(minioClient.putObject).toHaveBeenCalledWith(
      bucketName,
      expectedKey,
      expect.any(Buffer),
      buf.length,
      { "Content-Type": "image/png" }
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        ok: true,
        objectKey: expectedKey,
        draftGroupId: "dg2",
        index: 2,
      })
    );

    await fspLocal.unlink(tmpFile);
  });
// size limit test
  it("should read from path property and return 413 when too large", async () => {
    const fspLocal = require("fs/promises");
    const p = require("path");
    const os = require("os");

    const tmpDir = os.tmpdir();
    const tmpFile = p.join(tmpDir, `large-slide-${Date.now()}.png`);

    const large = Buffer.alloc(10 * 1024 * 1024 + 10, 0);
    await fspLocal.writeFile(tmpFile, large);

    const req = mockReq(
      {},
      { file: { tempFilePath: tmpFile, mimetype: "image/png" } }
    );
    const res = mockRes();

    await uploadSlideDraft(req, res);

    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith({
      message: "Slide image too large (10MB max)",
    });

    await fspLocal.unlink(tmpFile);
  });

  it("should return 500 if MinIO upload fails", async () => {
    const buf = Buffer.from([1]);
    const req = mockReq(
      { draftGroupId: "dg1", index: "1" },
      { file: { data: buf, size: buf.length, mimetype: "image/png" } }
    );
    const res = mockRes();
    minioClient.putObject.mockRejectedValue(new Error("upload fail"));
    await uploadSlideDraft(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: "upload fail" });
  });
});
// streamLessonMedia tests
describe("streamLessonMedia", () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      setHeader: jest.fn(),
      end: jest.fn(),
    };
    req = {
      params: { lessonId: "lesson1" },
      headers: {},
    };
  });
// status 404 if lesson not found
  it("should return 404 if lesson not found", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(null),
    }));

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
// 404 if media not found
  it("should return 404 if media not found", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve({ media: {} }),
    }));

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      message: "Media not found for this lesson",
    });
  });

  it("should return 404 if media file not found in MinIO", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve({ media: { objectKey: "lesson-media-key" } }),
    }));
    const notFoundErr = new Error("NoSuchKey");
    notFoundErr.code = "NoSuchKey";
    minioClient.statObject.mockRejectedValue(notFoundErr);

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.end).toHaveBeenCalledWith("Media file not found in storage.");
  });
// 206 for range request
  it("should return 206 and stream video with range request", async () => {
    const lesson = {
      media: { objectKey: "lesson-media-key", mime: "video/mp4" },
    };
    const stat = { size: 1000 };
    const stream = { on: jest.fn(), pipe: jest.fn() };
    req.headers.range = "bytes=0-499";

    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue(stat);
    minioClient.getPartialObject.mockResolvedValue(stream);

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(206);
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Range",
      "bytes 0-499/1000"
    );
    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "video/mp4");
    expect(stream.pipe).toHaveBeenCalledWith(res);
  });
// 416 for invalid range
  it("should return 416 for invalid range request", async () => {
    const lesson = {
      media: { objectKey: "lesson-media-key", mime: "video/mp4" },
    };
    const stat = { size: 1000 };

    req.headers.range = "bytes=1000-2000";

    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue(stat);

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(416);
    expect(res.end).toHaveBeenCalled();
  });
// correct headers for PDF and PPTX
  it("should stream PDF with correct headers", async () => {
    const lesson = {
      media: { objectKey: "lesson-media-key", mime: "application/pdf" },
    };
    const stat = { size: 1000 };
    const stream = { on: jest.fn(), pipe: jest.fn() };

    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue(stat);
    minioClient.getObject.mockResolvedValue(stream);

    await streamLessonMedia(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "application/pdf"
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Disposition",
      'inline; filename="lesson.pdf"'
    );
    expect(res.setHeader).toHaveBeenCalledWith("Content-Length", "1000");
    expect(stream.pipe).toHaveBeenCalledWith(res);
  });
// correct headers for PPTX
  it("should stream PPTX with correct headers", async () => {
    const lesson = {
      media: {
        objectKey: "lesson-media-key",
        mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      },
    };
    const stat = { size: 1000 };
    const stream = { on: jest.fn(), pipe: jest.fn() };

    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue(stat);
    minioClient.getObject.mockResolvedValue(stream);

    await streamLessonMedia(req, res);

    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      "Content-Disposition",
      'attachment; filename="lesson.pptx"'
    );
    expect(res.setHeader).toHaveBeenCalledWith("Content-Length", "1000");
    expect(stream.pipe).toHaveBeenCalledWith(res);
  });
// Error during statObject
  it("should return 500 on error during streaming", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve({ media: { objectKey: "lesson-media-key" } }),
    }));
    minioClient.statObject.mockRejectedValue(
      new Error("Error during statObject")
    );

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.end).toHaveBeenCalledWith(
      "Server error during media stream setup."
    );
  });
// Error during stream.pipe
  it("should handle error during stream.pipe", async () => {
    const lesson = {
      media: { objectKey: "lesson-media-key", mime: "application/pdf" },
    };
    const stat = { size: 1000 };
    const stream = {
      on: jest.fn((event, cb) => {
        if (event === "error") cb(new Error("stream error"));
        return stream;
      }),
      pipe: jest.fn(),
    };

    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue(stat);
    minioClient.getObject.mockResolvedValue(stream);

    await streamLessonMedia(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.end).toHaveBeenCalledWith("Stream error");
  });
// Full video stream when no range header
  it("should stream full video when no range header", async () => {
    const lesson = { media: { objectKey: "lesson.mp4", mime: "video/mp4" } };
    const stat = { size: 2000 };
    const stream = { pipe: jest.fn(), on: jest.fn() };

    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue(stat);
    minioClient.getObject.mockResolvedValue(stream);

    await streamLessonMedia(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "video/mp4");
    expect(stream.pipe).toHaveBeenCalledWith(res);
  });
// headers already sent case
  it("should skip setting status when headers already sent", async () => {
    res.headersSent = true;
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve({ media: { objectKey: "lesson-media-key" } }),
    }));
    minioClient.statObject.mockRejectedValue(new Error("generic error"));
    await streamLessonMedia(req, res);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("should return 416 for invalid range format", async () => {
    const lesson = { media: { objectKey: "lesson.mp4", mime: "video/mp4" } };
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(lesson),
    }));
    minioClient.statObject.mockResolvedValue({ size: 1000 });
    req.headers.range = "invalid";
    await streamLessonMedia(req, res);
    expect(res.status).toHaveBeenCalledWith(416);
  });
});
// Tests for streamLessonSlide
describe("streamLessonSlide", () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  it("should return 400 for invalid index", async () => {
    req = mockReq({}, {}, { lessonId: "lesson1", index: "-1" });
    await require("../controllers/mediaController").streamLessonSlide(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Invalid slide index" });
  });
// 404 if lesson not found
  it("should return 404 if lesson not found", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve(null),
    }));
    req = mockReq({}, {}, { lessonId: "lesson1", index: "0" });
    await require("../controllers/mediaController").streamLessonSlide(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
// 404 if slide or objectKey missing
  it("should return 404 if slide or object missing", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve({ media: { kind: "pptx", pages: [] } }),
    }));
    req = mockReq({}, {}, { lessonId: "lesson1", index: "0" });
    await require("../controllers/mediaController").streamLessonSlide(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Slide not found" });

    Lesson.findById.mockImplementation(() => ({
      lean: () =>
        Promise.resolve({ media: { kind: "pptx", pages: [{ index: 0 }] } }),
    }));
    await require("../controllers/mediaController").streamLessonSlide(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Slide object missing" });
  });
// Successful slide streaming
  it("should stream slide PNG successfully", async () => {
    const mockStream = { on: jest.fn(), pipe: jest.fn() };
    Lesson.findById.mockImplementation(() => ({
      lean: () =>
        Promise.resolve({
          media: {
            kind: "pptx",
            pages: [
              { index: 0, objectKey: "lessons/lesson1/slides/slide-000.png" },
            ],
          },
        }),
    }));
    minioClient.getObject.mockResolvedValue(mockStream);

    req = mockReq({}, {}, { lessonId: "lesson1", index: "0" });
    await require("../controllers/mediaController").streamLessonSlide(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/png");
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      "no-store, max-age=0"
    );
    expect(mockStream.pipe).toHaveBeenCalledWith(res);
  });
// 400 if lesson kind not ppt/pptx/pdf
  it("should return 400 if lesson kind is not ppt/pptx/pdf", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () => Promise.resolve({ media: { kind: "mp4" } }),
    }));
    req = mockReq({}, {}, { lessonId: "lesson1", index: "0" });
    await require("../controllers/mediaController").streamLessonSlide(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Slides are only available for PDF or PPT/PPTX lessons",
    });
  });
// 500 if getObject fails
  it("should return 500 when getObject throws error", async () => {
    Lesson.findById.mockImplementation(() => ({
      lean: () =>
        Promise.resolve({
          media: { kind: "pptx", pages: [{ objectKey: "x.png" }] },
        }),
    }));
    minioClient.getObject.mockRejectedValue(new Error("MinIO fail"));
    req = mockReq({}, {}, { lessonId: "lesson1", index: "0" });
    await require("../controllers/mediaController").streamLessonSlide(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Server error" })
    );
  });
});
// Tests for finalizeSlides
describe("finalizeSlides", () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    res = mockRes();
  });

  it("should return 400 if draftGroupId missing", async () => {
    req = mockReq({}, {}, { lessonId: "lesson1" });
    await require("../controllers/mediaController").finalizeSlides(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "draftGroupId required" });
  });
// 404 if lesson not found
  it("should return 404 if lesson not found", async () => {
    Lesson.findById.mockResolvedValue(null);
    req = mockReq({ draftGroupId: "dg1" }, {}, { lessonId: "lesson1" });
    await require("../controllers/mediaController").finalizeSlides(req, res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Lesson not found" });
  });
// 400 if no draft slides found
  it("should return 400 if no draft slides found", async () => {
    Lesson.findById.mockResolvedValue({ media: {} });

    minioClient.listObjects.mockImplementation(() => {
      const handlers = {};
      const stream = {
        on: (ev, cb) => {
          handlers[ev] = cb;
          return stream;
        },
      };
      process.nextTick(() => {
        if (handlers.end) handlers.end();
      });
      return stream;
    });

    req = mockReq({ draftGroupId: "dg1" }, {}, { lessonId: "lesson1" });
    await require("../controllers/mediaController").finalizeSlides(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "No draft slide images found",
    });
  });
// Successful finalize with and without keeping drafts
  it("should finalize slides and remove drafts when keepDrafts is false", async () => {
    const lesson = {
      media: { pages: [{ objectKey: "lessons/lesson1/slides/old.png" }] },
      save: jest.fn().mockResolvedValue(),
    };
    Lesson.findById.mockResolvedValue(lesson);

    minioClient.listObjects.mockImplementation(() => {
      const handlers = {};
      const stream = {
        on: (ev, cb) => {
          handlers[ev] = cb;
          return stream;
        },
      };
      process.nextTick(() => {
        if (handlers.data)
          handlers.data({ name: "slides/drafts/dg1/slide-000.png" });
        if (handlers.data)
          handlers.data({ name: "slides/drafts/dg1/slide-001.png" });
        if (handlers.end) handlers.end();
      });
      return stream;
    });

    minioClient.copyObject.mockResolvedValue();
    minioClient.removeObject.mockResolvedValue();

    req = mockReq({ draftGroupId: "dg1" }, {}, { lessonId: "lesson1" });
    await require("../controllers/mediaController").finalizeSlides(req, res);

    expect(minioClient.copyObject).toHaveBeenCalledTimes(2);

    expect(minioClient.removeObject).toHaveBeenCalledWith(
      bucketName,
      "lessons/lesson1/slides/old.png"
    );

    expect(minioClient.removeObject).toHaveBeenCalledWith(
      bucketName,
      "slides/drafts/dg1/slide-000.png"
    );
    expect(minioClient.removeObject).toHaveBeenCalledWith(
      bucketName,
      "slides/drafts/dg1/slide-001.png"
    );

    expect(lesson.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ ok: true, pagesCount: 2 });
  });

  it("should finalize slides and keep drafts when keepDrafts is true", async () => {
    const lesson = { media: {}, save: jest.fn().mockResolvedValue() };
    Lesson.findById.mockResolvedValue(lesson);

    minioClient.listObjects.mockImplementation(() => {
      const handlers = {};
      const stream = {
        on: (ev, cb) => {
          handlers[ev] = cb;
          return stream;
        },
      };
      process.nextTick(() => {
        if (handlers.data)
          handlers.data({ name: "slides/drafts/dg1/slide-000.png" });
        if (handlers.end) handlers.end();
      });
      return stream;
    });

    minioClient.copyObject.mockResolvedValue();
    minioClient.removeObject.mockResolvedValue();

    req = mockReq(
      { draftGroupId: "dg1", keepDrafts: true },
      {},
      { lessonId: "lesson1" }
    );
    await require("../controllers/mediaController").finalizeSlides(req, res);

    expect(minioClient.copyObject).toHaveBeenCalledTimes(1);

    expect(lesson.save).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ ok: true, pagesCount: 1 });
  });

  it("should return 500 on internal error in finalizeSlides", async () => {
    Lesson.findById.mockRejectedValue(new Error("DB fail"));
    req = mockReq({ draftGroupId: "dgx" }, {}, { lessonId: "lesson1" });
    await require("../controllers/mediaController").finalizeSlides(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: "DB fail" })
    );
  });
// 500 if copyObject fails
  it("should return 500 if finalize operation fails", async () => {
    Lesson.findById.mockResolvedValue({ save: jest.fn() });
    minioClient.copyObject.mockRejectedValue(new Error("copy fail"));
    req = mockReq({ draftGroupId: "dg1" }, {}, { lessonId: "lesson1" });
    await require("../controllers/mediaController").finalizeSlides(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Server error",
      error: "copy fail",
    });
  });
});
