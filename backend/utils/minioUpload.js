// utils/minioUpload.js
require("dotenv").config();
const Minio = require("minio");
// MinIO client setup
const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT,
  port: Number(process.env.MINIO_PORT || 9000),
  useSSL: String(process.env.MINIO_USE_SSL) === "true",
  accessKey: process.env.MINIO_ACCESS_KEY,
  secretKey: process.env.MINIO_SECRET_KEY,
});

const bucketName = process.env.MINIO_BUCKET || "aviationacademy";
// Allowed MIME types for upload
const allowedFileTypes = new Set([
  "application/pdf",
  "video/mp4",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/jpg",
]);
// Max upload size in bytes
const MAX_UPLOAD_BYTES = Number(
  process.env.MAX_UPLOAD_BYTES || 1024 * 1024 * 1024
); 

async function ensureBucket() {
  const exists = await minioClient.bucketExists(bucketName).catch(() => false);
  if (!exists) {
    await minioClient.makeBucket(bucketName, "us-east-1");
    console.log("[MinIO] Bucket created:", bucketName);
  } else {
    console.log("[MinIO] Bucket exists:", bucketName);
  }
}

// Build file URL for accessing the object
function buildFileUrl(objectKey) {
  const proto = String(process.env.MINIO_USE_SSL) === "true" ? "https" : "http";
  const port = Number(process.env.MINIO_PORT || 9000);
  const host = process.env.MINIO_ENDPOINT;


  const omitPort =
    (proto === "http" && port === 80) || (proto === "https" && port === 443);


  const safeKey = String(objectKey)
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  const base = omitPort ? `${proto}://${host}` : `${proto}://${host}:${port}`;
  return `${base}/${bucketName}/${safeKey}`;
}
// Sanitize file name to avoid problematic characters
function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9.\-_]/g, "_");
}
// Upload file to MinIO
async function uploadFileToMinio(file) {
  if (!file) throw new Error("No file provided.");


  const mimetype = String(file.mimetype || "").toLowerCase();

  if (!allowedFileTypes.has(mimetype)) {
    throw new Error(
      `Invalid file type: ${file.mimetype}. Allowed: pdf, mp4, ppt, pptx`
    );
  }
  if (typeof file.size === "number" && file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File exceeds server limit of ${MAX_UPLOAD_BYTES} bytes`);
  }

  
  await ensureBucket();

  const objectKey = `${Date.now()}-${sanitize(file.name)}`;

  
  if (file.tempFilePath) {
    await new Promise((resolve, reject) => {
      minioClient.fPutObject(
        bucketName,
        objectKey,
        file.tempFilePath,
        { "Content-Type": mimetype },
        (err) =>
          err
            ? reject(new Error(`MinIO upload failed: ${err.message}`))
            : resolve()
      );
    });

    return {
      fileName: objectKey,
      fileUrl: buildFileUrl(objectKey), 
      mime: mimetype,
      size: file.size,
      title: file.name,
      uploadedAt: new Date(),
    };
  }

 
  const data = file.data;
  if (!Buffer.isBuffer(data)) {
    throw new Error("No temp file path or buffer found for upload.");
  }

  await new Promise((resolve, reject) => {
    minioClient.putObject(
      bucketName,
      objectKey,
      data,
      data.length,
      { "Content-Type": mimetype },
      (err) =>
        err
          ? reject(new Error(`MinIO upload failed: ${err.message}`))
          : resolve()
    );
  });

  return {
    fileName: objectKey,
    fileUrl: buildFileUrl(objectKey),
    mime: mimetype,
    size: file.size,
    title: file.name,
    uploadedAt: new Date(),
  };
}
// Delete file from MinIO
function deleteFileFromMinio(objectKey) {
  return new Promise((resolve, reject) => {
    if (!objectKey) return resolve();
    minioClient.removeObject(bucketName, objectKey, (err) => {
      if (err && err.code !== "NoSuchKey") {
        return reject(new Error(`MinIO delete failed: ${err.message}`));
      }
      resolve();
    });
  });
}

// Safe stat: returns null if object doesn't exist
async function statSafe(objectKey) {
  try {
    return await minioClient.statObject(bucketName, objectKey);
  } catch (e) {
    return null;
  }
}

async function copySafe(destKey, srcKey) {
  try {
    await minioClient.copyObject(
      bucketName,
      destKey,
      `/${bucketName}/${srcKey}`
    );
    return true;
  } catch (e) {
    return false;
  }
}


async function presignGet(objectKey, expirySeconds = 3600) {
  return minioClient.presignedGetObject(bucketName, objectKey, expirySeconds);
}

module.exports = {
  minioClient,
  ensureBucket,
  uploadFileToMinio,
  deleteFileFromMinio,
  buildFileUrl,
  statSafe,
  copySafe,
  bucketName,

};
