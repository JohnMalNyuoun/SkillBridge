const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Course = require('../models/course');
const { isSafeHttpsUrl, validateOptionalHttpsUrl } = require('../utils/safeUrl');
const { detectImageMimeType } = require('../middleware/upload');
const {
  reserveCourseApplicationSlot,
  releaseCourseApplicationSlot
} = require('../controllers/youth/applications');

test('debug token route is not registered', () => {
  const serverSource = fs.readFileSync(
    path.join(__dirname, '..', 'server.js'),
    'utf8'
  );
  assert.doesNotMatch(serverSource, /\/api\/debug\/token/);
  assert.doesNotMatch(serverSource, /jwt\.verify\([^)]*process\.env\.JWT_SECRET/);
});

test('resource URL validation accepts HTTPS and rejects unsafe schemes', () => {
  assert.equal(isSafeHttpsUrl('https://videos.example.org/lesson.mp4'), true);
  assert.equal(isSafeHttpsUrl('http://videos.example.org/lesson.mp4'), false);
  assert.equal(isSafeHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpsUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpsUrl('https://user:password@example.org/video'), false);
  assert.equal(validateOptionalHttpsUrl('', 'Google Form link'), null);
  assert.equal(
    validateOptionalHttpsUrl('http://example.org/form', 'Google Form link'),
    'Google Form link must be a valid HTTPS URL without embedded credentials.'
  );
});

test('image signature detection rejects disguised and unsupported files', () => {
  assert.equal(detectImageMimeType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(detectImageMimeType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  const webp = Buffer.alloc(12);
  webp.write('RIFF', 0, 'ascii');
  webp.write('WEBP', 8, 'ascii');
  assert.equal(detectImageMimeType(webp), 'image/webp');
  assert.equal(detectImageMimeType(Buffer.from('<script>alert(1)</script>')), null);
});

test('course capacity reservation uses an atomic update', async () => {
  const original = Course.findOneAndUpdate;
  let capturedFilter;
  let capturedUpdate;
  const course = {
    _id: new mongoose.Types.ObjectId()
  };
  Course.findOneAndUpdate = async (filter, update) => {
    capturedFilter = filter;
    capturedUpdate = update;
    return { ...course, filledSlots: 1 };
  };

  try {
    const reserved = await reserveCourseApplicationSlot(course);
    assert.ok(reserved);
    assert.equal(String(capturedFilter._id), String(course._id));
    assert.equal(capturedFilter.status, 'published');
    assert.ok(capturedFilter.applicationDeadline.$gte instanceof Date);
    assert.ok(capturedFilter.$expr);
    assert.deepEqual(capturedUpdate, { $inc: { filledSlots: 1 } });
  } finally {
    Course.findOneAndUpdate = original;
  }
});

test('course capacity release uses a guarded atomic decrement', async () => {
  const original = Course.findOneAndUpdate;
  let capturedFilter;
  let capturedUpdate;
  const courseId = new mongoose.Types.ObjectId();
  Course.findOneAndUpdate = async (filter, update) => {
    capturedFilter = filter;
    capturedUpdate = update;
    return { _id: courseId, filledSlots: 0 };
  };

  try {
    await releaseCourseApplicationSlot(courseId);
    assert.equal(String(capturedFilter._id), String(courseId));
    assert.ok(capturedFilter.$expr);
    assert.deepEqual(capturedUpdate, { $inc: { filledSlots: -1 } });
  } finally {
    Course.findOneAndUpdate = original;
  }
});
