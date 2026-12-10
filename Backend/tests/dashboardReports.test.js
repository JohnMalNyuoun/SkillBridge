const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const Application = require('../models/Application');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const Course = require('../models/course');
const CourseSession = require('../models/CourseSession');
const Organisation = require('../models/Organisation');
const User = require('../models/Users');
const {
  getOrgDashboardOverview,
  downloadOrgDashboardReport
} = require('../controllers/organisation/dashboardReports');

const makeResponse = () => ({
  statusCode: null,
  body: null,
  headers: {},
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
  setHeader(name, value) {
    this.headers[name] = value;
    return this;
  },
  send(body) {
    this.body = body;
    return this;
  }
});

const withDashboardData = async (run) => {
  const organizationId = '507f1f77bcf86cd799439011';
  const courseId = '507f1f77bcf86cd799439012';
  const learnerId = '507f1f77bcf86cd799439013';
  const sessionId = '507f1f77bcf86cd799439014';
  const now = new Date();
  const acceptedAt = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const originals = {
    organizationFindById: Organisation.findById,
    courseFind: Course.find,
    applicationFind: Application.find,
    sessionFind: CourseSession.find,
    attendanceFind: Attendance.find,
    certificateFind: Certificate.find,
    userFind: User.find
  };
  const assertOrgFilter = (filter) => assert.equal(filter.organisation, organizationId);
  const query = (rows, checks = {}) => ({
    select(fields) {
      if (checks.select) checks.select(fields);
      return this;
    },
    populate(path, fields) {
      if (checks.populate) checks.populate(path, fields);
      return this;
    },
    sort(sort) {
      if (checks.sort) checks.sort(sort);
      return this;
    },
    lean: async () => rows
  });

  Organisation.findById = (id) => {
    assert.equal(String(id), organizationId);
    return {
      select: () => ({
        lean: async () => ({
          name: 'Scoped Training Organization',
          type: 'NGO',
          status: 'approved',
          logo: null
        })
      })
    };
  };
  Course.find = (filter) => {
    assertOrgFilter(filter);
    return query([{
      _id: courseId,
      title: 'Digital Skills',
      status: 'published',
      category: 'technology',
      deliveryMode: 'online',
      assignedInstructor: { _id: '507f1f77bcf86cd799439015', fullName: 'Instructor' },
      createdAt: acceptedAt,
      startDate: acceptedAt,
      endDate: new Date(now.getTime() + 24 * 60 * 60 * 1000)
    }]);
  };
  Application.find = (filter) => {
    assertOrgFilter(filter);
    assert.equal(filter.status, 'accepted');
    return query([{
      _id: '507f1f77bcf86cd799439016',
      youth: learnerId,
      course: courseId,
      status: 'accepted',
      completionStatus: 'completed',
      timeline: [{ status: 'accepted', timestamp: acceptedAt }],
      completionMarkedAt: acceptedAt,
      outcomeSubmitted: false
    }]);
  };
  CourseSession.find = (filter) => {
    assertOrgFilter(filter);
    return query([{
      _id: sessionId,
      course: { _id: courseId, title: 'Digital Skills' },
      title: 'Workshop 1',
      deliveryType: 'online',
      startAt: acceptedAt,
      endAt: acceptedAt,
      status: 'completed'
    }]);
  };
  Attendance.find = (filter) => {
    assertOrgFilter(filter);
    return query([{
      course: courseId,
      session: sessionId,
      status: 'present',
      createdAt: acceptedAt
    }]);
  };
  Certificate.find = (filter) => {
    assertOrgFilter(filter);
    return query([{
      course: courseId,
      status: 'issued',
      issueDate: acceptedAt
    }]);
  };
  User.find = (filter) => {
    assert.equal(String(filter.createdByOrg), organizationId);
    assert.deepEqual(filter.role, { $in: ['staff', 'trainee'] });
    return query([{ _id: '507f1f77bcf86cd799439017', role: 'staff', isActive: true }]);
  };

  try {
    await run({ organizationId, courseId, learnerId });
  } finally {
    Organisation.findById = originals.organizationFindById;
    Course.find = originals.courseFind;
    Application.find = originals.applicationFind;
    CourseSession.find = originals.sessionFind;
    Attendance.find = originals.attendanceFind;
    Certificate.find = originals.certificateFind;
    User.find = originals.userFind;
  }
};

test('overview returns aggregated organization-scoped metrics without learner identifiers', async () => {
  await withDashboardData(async ({ organizationId, learnerId }) => {
    const response = makeResponse();
    await getOrgDashboardOverview({
      organizationId,
      query: { period: '30d' }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.summary.beneficiariesReached, 1);
    assert.equal(response.body.data.summary.completedLearners, 1);
    assert.equal(response.body.data.summary.certificates.issued, 1);
    assert.equal(response.body.data.sessions[0].title, 'Workshop 1');
    assert.equal(JSON.stringify(response.body.data).includes(learnerId), false);
  });
});

test('organization report supports PDF, XLSX, and CSV downloads with private cache headers', async () => {
  await withDashboardData(async () => {
    const expectedTypes = {
      pdf: 'application/pdf',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      csv: 'text/csv; charset=utf-8'
    };

    for (const format of Object.keys(expectedTypes)) {
      const response = makeResponse();
      await downloadOrgDashboardReport({
        organizationId: '507f1f77bcf86cd799439011',
        query: { period: '30d', format }
      }, response);

      assert.equal(response.statusCode, 200);
      assert.equal(response.headers['Content-Type'], expectedTypes[format]);
      assert.equal(response.headers['Cache-Control'], 'private, no-store');
      assert.ok(Buffer.isBuffer(response.body));
      if (format === 'pdf') assert.equal(response.body.subarray(0, 4).toString(), '%PDF');
      if (format === 'xlsx') {
        assert.equal(response.body.subarray(0, 2).toString(), 'PK');
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(response.body);
        assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), [
          'Executive summary',
          'Course delivery',
          'Class delivery'
        ]);
      }
      if (format === 'csv') assert.match(response.body.toString('utf8'), /Unique beneficiaries reached/);
      assert.equal(response.body.toString('utf8').includes('507f1f77bcf86cd799439013'), false);
    }
  });
});

test('report rejects unsupported formats before querying organization data', async () => {
  const response = makeResponse();
  await downloadOrgDashboardReport({
    organizationId: '507f1f77bcf86cd799439011',
    query: { format: 'html' }
  }, response);

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, 'Choose PDF, XLSX, or CSV as the report format.');
});
