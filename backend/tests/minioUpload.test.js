const path = require("path");
const os = require("os");
const fsp = require("fs/promises");

const {
  minioClient,
  ensureBucket,
  uploadFileToMinio,
  deleteFileFromMinio,
  buildFileUrl,
  statSafe,
  copySafe,
  bucketName,
} = require("../utils/minioUpload");
// Mock MinIO client methods
jest.mock("../utils/minioUpload", () => {
  const original = jest.requireActual("../utils/minioUpload");
  return { ...original };
});
// Tests for MinIO upload utilities
describe("minioUpload utils", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });
//  buildFileUrl encodes path and respects http/https
  test("buildFileUrl encodes path and respects http/https", () => {
    const oldEnv = { ...process.env };
    process.env.MINIO_USE_SSL = "true";
    process.env.MINIO_PORT = "9000";
    process.env.MINIO_ENDPOINT = "example.com";

    const url = buildFileUrl("folder/my file.png");
    expect(url).toContain("https://example.com");
    expect(url).toContain(bucketName);
    expect(url).toContain("my%20file.png");

    process.env.MINIO_USE_SSL = "false";
    process.env.MINIO_PORT = "80";
    const url2 = buildFileUrl("a/b");

    expect(url2).toContain("http://");

    process.env = oldEnv;
  });
// uploadFileToMinio validations
  test("uploadFileToMinio throws when no file or invalid mimetype", async () => {
    await expect(uploadFileToMinio()).rejects.toThrow("No file provided.");

    const bad = {
      name: "x.exe",
      mimetype: "application/x-msdownload",
      size: 10,
    };
    await expect(uploadFileToMinio(bad)).rejects.toThrow("Invalid file type");
  });
// uploadFileToMinio with tempFilePath
  test("uploadFileToMinio uses fPutObject when tempFilePath present", async () => {
    minioClient.bucketExists = jest.fn().mockResolvedValue(true);
    minioClient.fPutObject = jest.fn((b, key, p, meta, cb) => cb(null));

    const file = {
      name: "test.pdf",
      mimetype: "application/pdf",
      tempFilePath: "/tmp/x.pdf",
      size: 123,
    };
    const res = await uploadFileToMinio(file);
    expect(minioClient.fPutObject).toHaveBeenCalled();
    expect(res.fileName).toBeDefined();
    expect(res.mime).toBe("application/pdf");
  });
// uploadFileToMinio with buffer
  test("uploadFileToMinio uses putObject when buffer provided", async () => {
    minioClient.bucketExists = jest.fn().mockResolvedValue(true);
    minioClient.putObject = jest.fn((b, key, data, len, meta, cb) => cb(null));

    const buf = Buffer.from([1, 2, 3]);
    const file = {
      name: "img.png",
      mimetype: "image/png",
      data: buf,
      size: buf.length,
    };
    const res = await uploadFileToMinio(file);
    expect(minioClient.putObject).toHaveBeenCalled();
    expect(res.fileUrl).toContain(bucketName);
  });
// deleteFileFromMinio handles NoSuchKey gracefully
  test("deleteFileFromMinio resolves for empty key and handles NoSuchKey", async () => {
    await expect(deleteFileFromMinio()).resolves.toBeUndefined();

    minioClient.removeObject = jest.fn((b, k, cb) => cb({ code: "NoSuchKey" }));
    await expect(deleteFileFromMinio("missing.png")).resolves.toBeUndefined();

    minioClient.removeObject = jest.fn((b, k, cb) => cb(new Error("boom")));
    await expect(deleteFileFromMinio("x")).rejects.toThrow(
      "MinIO delete failed"
    );
  });
// statSafe returns null on error and value on success
  test("statSafe returns null on error and value on success", async () => {
    minioClient.statObject = jest.fn().mockRejectedValue(new Error("nope"));
    await expect(statSafe("k")).resolves.toBeNull();

    const info = { metaData: { "content-type": "image/png" } };
    minioClient.statObject = jest.fn().mockResolvedValue(info);
    await expect(statSafe("k")).resolves.toBe(info);
  });

  test("copySafe returns boolean based on copyObject outcome", async () => {
    minioClient.copyObject = jest.fn().mockResolvedValue();
    await expect(copySafe("dest", "src")).resolves.toBe(true);

    minioClient.copyObject = jest.fn().mockRejectedValue(new Error("bad"));
    await expect(copySafe("d", "s")).resolves.toBe(false);
  });
// ensureBucket creates bucket if not exists
  test("ensureBucket creates bucket if not exists", async () => {
    minioClient.bucketExists = jest.fn().mockResolvedValue(false);
    minioClient.makeBucket = jest.fn().mockResolvedValue();
    console.log = jest.fn();
    await ensureBucket();
    expect(minioClient.makeBucket).toHaveBeenCalledWith(
      bucketName,
      "us-east-1"
    );
    expect(console.log).toHaveBeenCalledWith(
      "[MinIO] Bucket created:",
      bucketName
    );
  });
// uploadFileToMinio rejects oversized files
  test("uploadFileToMinio throws when file exceeds max size", async () => {
    const bigFile = {
      name: "big.pdf",
      mimetype: "application/pdf",
      size: 2 * 1024 * 1024 * 1024,
    };
    await expect(uploadFileToMinio(bigFile)).rejects.toThrow(
      /File exceeds server limit/
    );
  });
// uploadFileToMinio rejects if no buffer and no temp path
  test("uploadFileToMinio throws if no buffer and no temp path", async () => {
    const badFile = {
      name: "file.pdf",
      mimetype: "application/pdf",
      size: 123,
      data: "not-buffer",
    };
    minioClient.bucketExists = jest.fn().mockResolvedValue(true);
    await expect(uploadFileToMinio(badFile)).rejects.toThrow(
      "No temp file path or buffer found for upload."
    );
  });
// deleteFileFromMinio rejects for generic error without code
  test("deleteFileFromMinio rejects for generic error without code", async () => {
    minioClient.removeObject = jest.fn((b, k, cb) => cb(new Error("failure")));
    await expect(deleteFileFromMinio("somekey")).rejects.toThrow(
      "MinIO delete failed: failure"
    );
  });
});
