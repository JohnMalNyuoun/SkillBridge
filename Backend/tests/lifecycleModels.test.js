const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const CourseSession = require('../models/CourseSession');
const Attendance = require('../models/Attendance');

test('CourseSession supports physical, online, and hybrid sessions', () => {
  const session = new CourseSession({
    course: new mongoose.Types.ObjectId(),
    organisation: new mongoose.Types.ObjectId(),
    title: 'Practical workshop',
    deliveryType: 'hybrid',
    startAt: new Date('2027-01-10T08:00:00.000Z'),
    endAt: new Date('2027-01-10T10:00:00.000Z'),
    venue: 'Kakuma training centre'
  });
  assert.equal(session.deliveryType, 'hybrid');
  assert.equal(session.status, 'scheduled');
});

test('Attendance has unique session/youth records and valid statuses', () => {
  const attendance = new Attendance({
    session: new mongoose.Types.ObjectId(),
    course: new mongoose.Types.ObjectId(),
    organisation: new mongoose.Types.ObjectId(),
    youth: new mongoose.Types.ObjectId(),
    application: new mongoose.Types.ObjectId(),
    status: 'present',
    method: 'code',
    checkedInAt: new Date()
  });
  assert.equal(attendance.status, 'present');
  assert.equal(attendance.method, 'code');
  const index = Attendance.schema.indexes().find(([fields]) => (
    fields.session === 1 && fields.youth === 1
  ));
  assert.ok(index);
  assert.equal(index[1].unique, true);
});
