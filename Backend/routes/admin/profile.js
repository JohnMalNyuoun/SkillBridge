const express = require('express');
const router = express.Router();
const { getProfile, removePhoto, updatePhoto } = require('../../controllers/admin/profile');
const { protect } = require('../../middleware/auth');
const { isAdmin } = require('../../middleware/isAdmin');
const { uploadProfile, validateUploadedImage } = require('../../middleware/upload');

router.get('/', protect, isAdmin, getProfile);
router.put('/photo', protect, isAdmin, uploadProfile.single('photo'), validateUploadedImage, updatePhoto);
router.delete('/photo', protect, isAdmin, removePhoto);

module.exports = router;
