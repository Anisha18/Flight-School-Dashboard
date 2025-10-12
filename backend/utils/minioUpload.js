require("dotenv").config();
const Minio = require('minio');
const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT,
  port: Number(process.env.MINIO_PORT || 9000),
  useSSL: String(process.env.MINIO_USE_SSL) === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY,
  secretKey: process.env.MINIO_SECRET_KEY,
});
const bucketName = process.env.MINIO_BUCKET || 'aviationacademy';
// keep only what you accept
const allowedFileTypes = new Set([
  'application/pdf',
  'video/mp4',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/jpg',
]);
async function ensureBucket() {
  const exists = await minioClient.bucketExists(bucketName).catch(() => false);
  if (!exists) {
    await minioClient.makeBucket(bucketName, 'us-east-1');
    console.log('[MinIO] Bucket created:', bucketName);
  } else {
    console.log('[MinIO] Bucket exists:', bucketName);
  }
}
// builds public HTTP URL (only works if bucket is public read; otherwise use presign-get later)
function buildFileUrl(objectKey) {
  const proto = String(process.env.MINIO_USE_SSL) === 'true' ? 'https' : 'http';
  const port  = Number(process.env.MINIO_PORT || 9000);
  return `${proto}://${process.env.MINIO_ENDPOINT}:${port}/${bucketName}/${encodeURIComponent(objectKey)}`;
}

function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9.\-_]/g, '_');
}
function uploadFileToMinio(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file provided.'));
    if (!allowedFileTypes.has(file.mimetype)) {
      return reject(new Error(`Invalid file type: ${file.mimetype}. Allowed: pdf, mp4, ppt, pptx`));
    }
    const objectKey = `${Date.now()}-${sanitize(file.name)}`;
    // express-fileupload with useTempFiles:true gives file.tempFilePath
    minioClient.fPutObject(
      bucketName,
      objectKey,
      file.tempFilePath,
      { 'Content-Type': file.mimetype },
      (err, etag) => {
        if (err) return reject(new Error(`MinIO upload failed: ${err.message}`));
        resolve({
          fileName: objectKey,            // MinIO object key
          fileUrl: buildFileUrl(objectKey), // may be 403 if bucket not public
          mime: file.mimetype,
          size: file.size,
          title: file.name,
          uploadedAt: new Date(),
        });
      }
    );
  });
}
function deleteFileFromMinio(objectKey) {
  return new Promise((resolve, reject) => {
    if (!objectKey) return resolve();
    minioClient.removeObject(bucketName, objectKey, (err) => {
      if (err && err.code !== 'NoSuchKey') {
        return reject(new Error(`MinIO delete failed: ${err.message}`));
      }
      resolve();
    });
  });
}
module.exports = {
  minioClient,
  ensureBucket,
  uploadFileToMinio,
  deleteFileFromMinio,
  bucketName,
};
