const multer = require('multer');

const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];

const fileFilter = (req, file, cb) => {
  if (allowedMimeTypes.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('Only JPG, PNG, and WEBP images are allowed'));
};

const commonConfig = {
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
};

const uploadProfile = multer(commonConfig);
const uploadLogo = multer(commonConfig);
const uploadCourseImage = multer(commonConfig);

const detectImageMimeType = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) return null;
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8
    && buffer[0] === 0x89
    && buffer[1] === 0x50
    && buffer[2] === 0x4e
    && buffer[3] === 0x47
    && buffer[4] === 0x0d
    && buffer[5] === 0x0a
    && buffer[6] === 0x1a
    && buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12
    && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
};

const validateUploadedImage = (req, res, next) => {
  if (!req.file) return next();
  const detectedType = detectImageMimeType(req.file.buffer);
  if (!detectedType || req.file.mimetype !== detectedType) {
    return res.status(400).json({
      success: false,
      message: 'The uploaded file is not a valid JPG, PNG, or WEBP image.'
    });
  }
  req.file.mimetype = detectedType;
  return next();
};

const allowedGroupChatAttachmentTypes = [
  ...allowedMimeTypes,
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

const groupChatAttachmentFilter = (req, file, cb) => {
  if (allowedGroupChatAttachmentTypes.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('Use an image, PDF, text, CSV, Word, or Excel file.'));
};

const uploadGroupChatAttachment = multer({
  storage: multer.memoryStorage(),
  fileFilter: groupChatAttachmentFilter,
  limits: { fileSize: 10 * 1024 * 1024 }
});

module.exports = {
  uploadProfile,
  uploadLogo,
  uploadCourseImage,
  uploadGroupChatAttachment,
  validateUploadedImage,
  detectImageMimeType
};
