const Minio = require('minio');

// Initialize the MinIO client
const minioClient = new Minio.Client({
  endPoint: '100.103.158.223',  // MinIO server IP
  port: 9000,                   // MinIO API port
  useSSL: false,                // If you are not using HTTPS
  accessKey: 'admin',           // MinIO access key
  secretKey: 'Admin123',        // MinIO secret key
});

module.exports = minioClient;
