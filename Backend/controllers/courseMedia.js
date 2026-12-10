const mongoose = require('mongoose');
const Application = require('../models/Application');
const Course = require('../models/course');
const {
  MediaStorageError,
  createDownloadUrl,
  createUploadRequest,
  deleteAsset,
  getMediaType,
  verifyAndPromoteUpload
} = require('../services/courseMediaStorage');
const { success, error } = require('../utils/apiResponse');

const managerRoles = new Set(['organisation', 'org_admin', 'staff']);

const courseBlocks = (course) => (course.curriculum || []).flatMap((section) => (
  (section.lessons || []).flatMap((lesson) => lesson.contentBlocks || [])
));

const loadManagerCourse = async (req, res) => {
  const actor = req.curriculumActor;
  if (!actor || !req.organizationId || !managerRoles.has(actor.role)) {
    error(res, 403, 'Access denied. Organisation curriculum managers only.');
    return null;
  }
  if (!mongoose.isObjectIdOrHexString(req.params.courseId)) {
    error(res, 400, 'Invalid course ID.');
    return null;
  }
  const course = await Course.findOne({
    _id: req.params.courseId,
    organisation: req.organizationId
  });
  if (!course) {
    error(res, 404, 'Course not found.');
    return null;
  }
  if (
    actor.role === 'staff'
    && String(course.assignedInstructor?._id || course.assignedInstructor) !== String(actor._id)
  ) {
    error(res, 403, 'Staff may manage media only for courses assigned to them.');
    return null;
  }
  return course;
};

const createCourseMediaUpload = async (req, res) => {
  try {
    const course = await loadManagerCourse(req, res);
    if (!course) return;
    const { fileName, mimeType, sizeBytes } = req.body || {};
    const upload = await createUploadRequest({
      organisationId: String(req.organizationId),
      courseId: String(course._id),
      fileName,
      mimeType,
      sizeBytes: Number(sizeBytes)
    });
    return success(res, 201, 'Course media upload authorized.', upload);
  } catch (err) {
    if (err instanceof MediaStorageError) return error(res, err.statusCode, err.message);
    console.error('Unable to create course media upload:', err?.name || 'Unknown error');
    return error(res, 502, 'Unable to prepare the course media upload.');
  }
};

const completeCourseMediaUpload = async (req, res) => {
  try {
    const course = await loadManagerCourse(req, res);
    if (!course) return;
    const { key, fileName, mimeType, sizeBytes } = req.body || {};
    const asset = await verifyAndPromoteUpload({
      organisationId: String(req.organizationId),
      courseId: String(course._id),
      key,
      fileName,
      mimeType,
      sizeBytes: Number(sizeBytes)
    });
    return success(res, 201, 'Course media upload verified.', asset);
  } catch (err) {
    if (err instanceof MediaStorageError) return error(res, err.statusCode, err.message);
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') {
      return error(res, 400, 'Uploaded media was not found. Upload the file before completing it.');
    }
    console.error('Unable to verify course media upload:', err?.name || 'Unknown error');
    return error(res, 502, 'Unable to verify the course media upload.');
  }
};

const getReferencedAsset = (course, assetKey) => {
  for (const block of courseBlocks(course)) {
    if (block.content?.assetKey === assetKey) return block;
  }
  return null;
};

const createCourseMediaDownload = async (req, res, course) => {
  const assetKey = req.query.assetKey;
  const expectedPrefix = `course-media/${course.organisation}/${course._id}/assets/`;
  if (typeof assetKey !== 'string' || !assetKey.startsWith(expectedPrefix)) {
    return error(res, 404, 'Course media asset not found.');
  }
  const block = getReferencedAsset(course, assetKey);
  if (!block) return error(res, 404, 'Course media asset not found.');
  const mimeType = block.content.mimeType
    || (block.type === 'video' && /\.(webm)$/i.test(block.content.fileName || '') ? 'video/webm' : null);
  if (!getMediaType(mimeType)) return error(res, 404, 'Course media asset metadata is unavailable.');

  try {
    const url = await createDownloadUrl({
      assetKey,
      fileName: block.content.fileName,
      mimeType
    });
    return success(res, 200, 'Course media download link created.', { url, expiresIn: 300 });
  } catch (err) {
    if (err instanceof MediaStorageError) return error(res, err.statusCode, err.message);
    console.error('Unable to sign course media download:', err?.name || 'Unknown error');
    return error(res, 502, 'Unable to create a course media download link.');
  }
};

const getManagerCourseMediaDownload = async (req, res) => {
  try {
    const course = await loadManagerCourse(req, res);
    if (!course) return;
    return createCourseMediaDownload(req, res, course);
  } catch (err) {
    console.error('Unable to load course media:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to load course media.');
  }
};

const getLearnerCourseMediaDownload = async (req, res) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.courseId)) {
      return error(res, 400, 'Invalid course ID.');
    }
    const application = await Application.findOne({
      youth: req.user.id,
      course: req.params.courseId,
      status: 'accepted'
    }).select('course');
    if (!application) return error(res, 404, 'Accepted course application not found.');

    const course = await Course.findById(application.course);
    if (!course) return error(res, 404, 'Course not found.');
    return createCourseMediaDownload(req, res, course);
  } catch (err) {
    console.error('Unable to load learner course media:', err?.name || 'Unknown error');
    return error(res, 500, 'Unable to load course media.');
  }
};

const deleteCourseMedia = async (req, res) => {
  try {
    const course = await loadManagerCourse(req, res);
    if (!course) return;
    const { assetKey } = req.body || {};
    if (typeof assetKey !== 'string' || !assetKey.startsWith(
      `course-media/${req.organizationId}/${course._id}/assets/`
    )) {
      return error(res, 400, 'Invalid course media key.');
    }
    if (getReferencedAsset(course, assetKey)) {
      return error(res, 409, 'Remove this asset from the curriculum before deleting it.');
    }
    await deleteAsset(assetKey);
    return success(res, 200, 'Course media asset deleted.');
  } catch (err) {
    if (err instanceof MediaStorageError) return error(res, err.statusCode, err.message);
    console.error('Unable to delete course media:', err?.name || 'Unknown error');
    return error(res, 502, 'Unable to delete the course media asset.');
  }
};

module.exports = {
  createCourseMediaUpload,
  completeCourseMediaUpload,
  deleteCourseMedia,
  getManagerCourseMediaDownload,
  getLearnerCourseMediaDownload
};
