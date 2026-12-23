const { v2: cloudinary } = require('cloudinary');
const multer = require('multer');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const hasCloudinaryConfig = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error('Only JPG, PNG, and WebP images are allowed');
      err.status = 400;
      cb(err);
    }
  },
});

const uploadImageToCloudinary = (file, folder = 'trek_expeditions') => {
  if (!file || !file.buffer) {
    return Promise.resolve(null);
  }

  if (!hasCloudinaryConfig()) {
    // Graceful local/dev fallback when Cloudinary keys aren't configured
    const base64 = file.buffer.toString('base64');
    return Promise.resolve(`data:${file.mimetype};base64,${base64}`);
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        transformation: [{ width: 1200, height: 800, crop: 'limit', quality: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result.secure_url);
      }
    );
    stream.end(file.buffer);
  });
};

upload.uploadImageToCloudinary = uploadImageToCloudinary;
module.exports = upload;
