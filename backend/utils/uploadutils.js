const Minio = require('minio');

// MinIO Client Configuration
const minioClient = new Minio.Client({
  endPoint: '100.103.158.223',
  port: 9000,
  useSSL: false,
  accessKey: 'admin',
  secretKey: 'Admin123'
});

const bucketName = 'aviationacademy';

// Allowed file types (MIME types)
const allowedFileTypes = [
  'application/pdf', 
  'video/mp4', 
  'application/vnd.ms-powerpoint', 
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', 
  'image/jpeg', 
  'image/png', 
  'image/gif', 
  'application/msword', 
  'application/vnd.ms-excel', 
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 
  'audio/mpeg',  
  'audio/wav', 
  'application/zip', 
  'text/plain'
];

/**
 * Utility function to generate the public file URL.
 * @param {string} fileName - The unique file name in the MinIO bucket.
 * @returns {string} The full HTTP URL.
 */
const generateFileUrl = (fileName) => {
  return `https://100.103.153.201:9000/${bucketName}/${fileName}`;
};

/**
 * Uploads a file to MinIO, handling validation and unique naming.
 * @param {Object} file - The file object from express-fileupload (req.files.file).
 * @returns {Promise<Object>} A promise that resolves to file metadata.
 */
const uploadFileToMinio = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      return reject(new Error('No file provided.'));
    }

    // Check if file type is allowed
    if (!allowedFileTypes.includes(file.mimetype)) {
      return reject(new Error(`Invalid file type: ${file.mimetype}.`));
    }

    // Generate a unique file name using timestamp and original name
    const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9-.]/g, '_')}`;
    const filePath = file.tempFilePath;

    // Upload the file to MinIO
    minioClient.fPutObject(bucketName, fileName, filePath, (err, etag) => {
      if (err) {
        return reject(new Error(`Failed to upload file to MinIO: ${err.message}`));
      }

      // File metadata to save to MongoDB
      const fileMetadata = {
        title: file.name,
        size: file.size,
        fileName: fileName, // CRITICAL: Used for MinIO deletion
        fileUrl: generateFileUrl(fileName),
        uploadedAt: new Date(),
      };
      resolve(fileMetadata);
    });
  });
};

/**
 * Deletes a file from MinIO using its unique file name.
 * @param {string} fileName - The unique file name (key) in the bucket.
 * @returns {Promise<void>} A promise that resolves on successful deletion.
 */
const deleteFileFromMinio = (fileName) => {
  return new Promise((resolve, reject) => {
    minioClient.removeObject(bucketName, fileName, (err) => {
      if (err) {
        // If the file doesn't exist, we still resolve to avoid breaking the DB delete
        if (err.code === 'NoSuchKey') {
            console.warn(`MinIO file ${fileName} not found for deletion, proceeding.`);
            return resolve();
        }
        return reject(new Error(`Failed to delete file from MinIO: ${err.message}`));
      }
      resolve();
    });
  });
};

module.exports = {
  uploadFileToMinio,
  deleteFileFromMinio,
  generateFileUrl,
  allowedFileTypes,
};
