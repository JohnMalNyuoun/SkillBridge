const ExcelJS = require('exceljs');
const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');
const Application = require('../../models/Application');
const Attendance = require('../../models/Attendance');
const Certificate = require('../../models/Certificate');
const Course = require('../../models/course');
const CourseSession = require('../../models/CourseSession');
const Organisation = require('../../models/Organisation');
const User = require('../../models/Users');
const { error, safeServerError, success } = require('../../utils/apiResponse');
const {
  calculateDashboardMetrics,
  resolveReportingPeriod,
  validateDashboardFilters
} = require('./dashboardMetrics');

const courseDeliveryTypes = {
  in_person: 'physical',
  online: 'online',
  hybrid: 'hybrid'
};

const idValue = (value) => String(value?._id || value || '');

const getDashboardData = async (organizationId, query = {}) => {
  const now = new Date();
  const period = resolveReportingPeriod(query, now);
  const filters = validateDashboardFilters(query);
  if (filters.courseId && !mongoose.Types.ObjectId.isValid(filters.courseId)) {
    const invalidIdError = new Error('Choose a valid course.');
    invalidIdError.statusCode = 400;
    throw invalidIdError;
  }

  const [
    organization,
    courses,
    applications,
    sessions,
    attendance,
    certificates,
    members
  ] = await Promise.all([
    Organisation.findById(organizationId).select('name type status logo createdAt').lean(),
    Course.find({ organisation: organizationId })
      .select('title status category deliveryMode assignedInstructor startDate endDate createdAt')
      .populate('assignedInstructor', 'fullName')
      .sort({ createdAt: -1 })
      .lean(),
    Application.find({ organisation: organizationId, status: 'accepted' })
      .select('youth course status completionStatus timeline reviewedAt createdAt completionMarkedAt outcomeSubmitted outcomeSubmittedAt')
      .lean(),
    CourseSession.find({ organisation: organizationId })
      .select('course title deliveryType startAt endAt status')
      .populate('course', 'title')
      .sort({ startAt: 1 })
      .lean(),
    Attendance.find({ organisation: organizationId })
      .select('course session status createdAt')
      .lean(),
    Certificate.find({ organisation: organizationId })
      .select('course status issueDate')
      .lean(),
    User.find({ createdByOrg: organizationId, role: { $in: ['staff', 'trainee'] } })
      .select('role isSuspended isActive')
      .lean()
  ]);

  if (!organization) {
    const organizationError = new Error('Organisation not found.');
    organizationError.statusCode = 404;
    throw organizationError;
  }

  let selectedCourses = courses;
  if (filters.courseId) {
    selectedCourses = selectedCourses.filter((course) => idValue(course._id) === filters.courseId);
    if (!selectedCourses.length) {
      const courseError = new Error('Course not found.');
      courseError.statusCode = 404;
      throw courseError;
    }
  }
  const courseTitleFilter = filters.courseId ? selectedCourses[0].title : null;
  if (filters.deliveryType !== 'all') {
    selectedCourses = selectedCourses.filter((course) => (
      courseDeliveryTypes[course.deliveryMode] === filters.deliveryType
    ));
  }

  const selectedCourseIds = new Set(selectedCourses.map((course) => idValue(course._id)));
  const selectedApplications = applications.filter((application) => (
    selectedCourseIds.has(idValue(application.course))
  ));
  const selectedSessions = sessions.filter((session) => (
    selectedCourseIds.has(idValue(session.course))
    && (filters.deliveryType === 'all' || session.deliveryType === filters.deliveryType)
  ));
  const selectedSessionIds = new Set(selectedSessions.map((session) => idValue(session._id)));
  const selectedAttendance = attendance.filter((record) => (
    selectedCourseIds.has(idValue(record.course))
    && selectedSessionIds.has(idValue(record.session))
  ));
  const selectedCertificates = certificates.filter((certificate) => (
    selectedCourseIds.has(idValue(certificate.course))
  ));
  const allInstructorIds = courses
    .map((course) => idValue(course.assignedInstructor))
    .filter(Boolean);
  const metrics = calculateDashboardMetrics({
    courses: selectedCourses,
    applications: selectedApplications,
    sessions: selectedSessions,
    attendance: selectedAttendance,
    certificates: selectedCertificates,
    members,
    allInstructorIds,
    period,
    now
  });
  const reportingSessions = metrics.sessions.filter((session) => {
    const startAt = session.startAt ? new Date(session.startAt) : null;
    return startAt && !Number.isNaN(startAt.getTime()) && startAt >= period.start && startAt < period.end;
  });

  return {
    organization: {
      name: organization.name,
      type: organization.type,
      status: organization.status,
      logo: organization.logo || null,
      createdAt: organization.createdAt || null
    },
    reportingPeriod: {
      key: period.key,
      label: period.label,
      start: period.start,
      end: period.end,
      generatedAt: now
    },
    filters: {
      ...filters,
      courseTitle: courseTitleFilter
    },
    reportingSessions,
    ...metrics
  };
};

const escapeCsv = (value) => {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const buildCsv = (data) => {
  const headers = [
    'Organization',
    'Reporting period',
    'Generated at (UTC)',
    'Course filter',
    'Delivery type filter',
    'Unique beneficiaries reached',
    'New beneficiaries in period',
    'Active learners',
    'Completed learners',
    'Certificates issued',
    'Course ID',
    'Course',
    'Course status',
    'Course delivery mode',
    'Instructor',
    'Accepted enrollments',
    'Completed enrollments',
    'Completion rate (%)',
    'Class sessions in period'
  ];
  const sessionCounts = new Map();
  for (const session of data.reportingSessions) {
    sessionCounts.set(session.courseId, (sessionCounts.get(session.courseId) || 0) + 1);
  }
  const { summary } = data;
  const rows = data.courses.map((course) => [
    data.organization.name,
    data.reportingPeriod.label,
    data.reportingPeriod.generatedAt.toISOString(),
    data.filters.courseTitle || 'All courses',
    data.filters.deliveryType,
    summary.beneficiariesReached,
    summary.newBeneficiaries,
    summary.activeLearners,
    summary.completedLearners,
    summary.certificates.issued,
    course.id,
    course.title,
    course.status,
    course.deliveryMode,
    course.instructorName,
    course.enrollments,
    course.completedEnrollments,
    course.completionRate,
    sessionCounts.get(course.id) || 0
  ]);
  if (!rows.length) {
    rows.push([
      data.organization.name,
      data.reportingPeriod.label,
      data.reportingPeriod.generatedAt.toISOString(),
      data.filters.courseTitle || 'All courses',
      data.filters.deliveryType,
      summary.beneficiariesReached,
      summary.newBeneficiaries,
      summary.activeLearners,
      summary.completedLearners,
      summary.certificates.issued,
      '',
      '',
      '',
      '',
      '',
      0,
      0,
      '',
      0
    ]);
  }

  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
};

const addWorkbookSheet = (workbook, name, columns, rows) => {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns;
  for (const row of rows) sheet.addRow(row);
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: 'A1',
    to: `${String.fromCharCode(64 + columns.length)}1`
  };
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF174D36' } };
  header.alignment = { vertical: 'middle', wrapText: true };
  sheet.getRow(1).height = 30;
  return sheet;
};

const buildExcel = async (data) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SkillBridge';
  workbook.created = data.reportingPeriod.generatedAt;
  workbook.subject = 'Organisation impact and operations report';

  const { summary } = data;
  addWorkbookSheet(workbook, 'Executive summary', [
    { header: 'Metric', key: 'metric', width: 38 },
    { header: 'Value', key: 'value', width: 24 },
    { header: 'Basis', key: 'basis', width: 75 }
  ], [
    { metric: 'Organization', value: data.organization.name, basis: 'Current organisation profile.' },
    { metric: 'Reporting period', value: data.reportingPeriod.label, basis: 'Period-sensitive metrics use this range; current totals are a snapshot.' },
    { metric: 'Selected filters', value: `${data.filters.courseTitle || 'All courses'}; ${data.filters.deliveryType} delivery`, basis: 'Filters are applied consistently to course and session records.' },
    { metric: 'Generated at (UTC)', value: data.reportingPeriod.generatedAt.toISOString(), basis: 'Report generation timestamp.' },
    { metric: 'Unique beneficiaries reached', value: summary.beneficiariesReached, basis: 'Distinct learner accounts with an accepted application in the selected courses.' },
    { metric: 'New beneficiaries in period', value: summary.newBeneficiaries, basis: 'Distinct learners whose first accepted application falls within the reporting period.' },
    { metric: 'Active learners', value: summary.activeLearners, basis: 'Unique learners with at least one accepted enrollment that is still active; this may overlap with learners who completed another course.' },
    { metric: 'Completed learners', value: summary.completedLearners, basis: 'Distinct learners with at least one completed accepted enrollment.' },
    { metric: 'Accepted enrollments', value: summary.acceptedEnrollments, basis: 'Accepted application records; not a unique-learner count.' },
    { metric: 'Enrollment completion rate', value: summary.outcomes.completionRate === null ? 'Not available' : `${summary.outcomes.completionRate}%`, basis: 'Completed accepted enrollments divided by all accepted enrollments.' },
    { metric: 'Outcome forms submitted in period', value: summary.outcomes.outcomeFormsSubmittedInPeriod, basis: 'Accepted applications with a submitted outcome form timestamp in the period.' },
    { metric: 'Team members', value: summary.team.totalMembers, basis: 'Distinct staff, trainees, and instructors assigned to selected courses.' },
    { metric: 'Staff', value: summary.team.staff, basis: 'Staff accounts created for this organisation.' },
    { metric: 'Active staff', value: summary.team.activeStaff, basis: 'Staff accounts not suspended or inactive.' },
    { metric: 'Assigned instructors', value: summary.team.instructors, basis: 'Distinct instructors assigned to selected courses.' },
    { metric: 'Trainees', value: summary.team.trainees, basis: 'Trainee accounts created for this organisation.' },
    { metric: 'Certificates currently issued', value: summary.certificates.issued, basis: 'Certificates with current status issued; revoked certificates excluded.' },
    { metric: 'Certificates issued in period', value: summary.certificates.issuedInPeriod, basis: 'Issued certificates whose issue date falls within the reporting period.' },
    { metric: 'Attendance rate in period', value: summary.attendance.rate === null ? 'Not available' : `${summary.attendance.rate}%`, basis: 'Present and late records divided by present, late, and absent records created in the period; excused records excluded.' },
    { metric: 'Class sessions in period', value: summary.classes.inReportingPeriod, basis: 'Class session start dates fall within the reporting period.' },
    { metric: 'Methodology', value: 'Aggregated, organisation-scoped records', basis: 'No learner names, email addresses, or individual assessment answers are included.' }
  ]);

  const sessionCounts = new Map();
  for (const session of data.reportingSessions) {
    sessionCounts.set(session.courseId, (sessionCounts.get(session.courseId) || 0) + 1);
  }
  addWorkbookSheet(workbook, 'Course delivery', [
    { header: 'Course ID', key: 'id', width: 28 },
    { header: 'Course', key: 'title', width: 36 },
    { header: 'Category', key: 'category', width: 24 },
    { header: 'Status', key: 'status', width: 18 },
    { header: 'Delivery mode', key: 'deliveryMode', width: 18 },
    { header: 'Instructor', key: 'instructorName', width: 26 },
    { header: 'Start date', key: 'startDate', width: 16 },
    { header: 'End date', key: 'endDate', width: 16 },
    { header: 'Accepted enrollments', key: 'enrollments', width: 20 },
    { header: 'Completed enrollments', key: 'completedEnrollments', width: 22 },
    { header: 'Enrollment completion rate (%)', key: 'completionRate', width: 28 },
    { header: 'Class sessions in period', key: 'sessionCount', width: 24 }
  ], data.courses.map((course) => ({
    ...course,
    startDate: course.startDate ? new Date(course.startDate).toISOString().slice(0, 10) : '',
    endDate: course.endDate ? new Date(course.endDate).toISOString().slice(0, 10) : '',
    completionRate: course.completionRate === null ? 'Not available' : course.completionRate,
    sessionCount: sessionCounts.get(course.id) || 0
  })));

  addWorkbookSheet(workbook, 'Class delivery', [
    { header: 'Session ID', key: 'id', width: 28 },
    { header: 'Session', key: 'title', width: 32 },
    { header: 'Course', key: 'courseTitle', width: 34 },
    { header: 'Delivery type', key: 'deliveryType', width: 16 },
    { header: 'Start', key: 'startAt', width: 24 },
    { header: 'End', key: 'endAt', width: 24 },
    { header: 'Status', key: 'status', width: 16 },
    { header: 'Attendance records', key: 'attendanceRecords', width: 20 },
    { header: 'Attendance rate (%)', key: 'attendanceRate', width: 20 }
  ], data.reportingSessions.map((session) => ({
    ...session,
    startAt: session.startAt ? new Date(session.startAt).toISOString() : '',
    endAt: session.endAt ? new Date(session.endAt).toISOString() : '',
    attendanceRate: session.attendanceRate === null ? 'Not available' : session.attendanceRate
  })));

  return workbook.xlsx.writeBuffer();
};

const makePdfReport = (data) => new Promise((resolve, reject) => {
  const document = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
  const chunks = [];
  document.on('data', (chunk) => chunks.push(chunk));
  document.on('end', () => resolve(Buffer.concat(chunks)));
  document.on('error', reject);

  const ensureRoom = (height = 54) => {
    if (document.y + height > 745) document.addPage();
  };
  const heading = (text) => {
    ensureRoom(42);
    document.moveDown(0.7);
    document.fillColor('#174d36').fontSize(13).font('Helvetica-Bold').text(text);
    document.moveDown(0.35);
  };
  const line = (label, value) => {
    ensureRoom(24);
    document.fillColor('#25352d').fontSize(9).font('Helvetica-Bold').text(`${label}: `, { continued: true });
    document.font('Helvetica').text(String(value));
  };

  document.fillColor('#174d36').fontSize(22).font('Helvetica-Bold').text('Organisation Impact Report');
  document.moveDown(0.35);
  document.fillColor('#25352d').fontSize(12).font('Helvetica-Bold').text(data.organization.name);
  document.fontSize(9).font('Helvetica').text(`Reporting period: ${data.reportingPeriod.label}`);
  document.text(`Generated (UTC): ${data.reportingPeriod.generatedAt.toISOString()}`);
  document.text(`Organization status: ${data.organization.status}`);
  document.moveDown(0.7);

  heading('Executive summary');
  line('Unique beneficiaries reached', data.summary.beneficiariesReached);
  line('Selected filters', `${data.filters.courseTitle || 'All courses'}; ${data.filters.deliveryType} delivery`);
  line('New beneficiaries in period', data.summary.newBeneficiaries);
  line('Active learners', data.summary.activeLearners);
  line('Completed learners', data.summary.completedLearners);
  line('Accepted enrollments', data.summary.acceptedEnrollments);
  line('Courses in scope', data.summary.courses.total);
  line('Courses currently operating', data.summary.courses.ongoing);
  line('Class sessions in period', data.summary.classes.inReportingPeriod);
  line('Team members', data.summary.team.totalMembers);
  line('Staff / instructors / trainees', `${data.summary.team.staff} / ${data.summary.team.instructors} / ${data.summary.team.trainees}`);
  line('Enrollment completion rate', data.summary.outcomes.completionRate === null ? 'Not available' : `${data.summary.outcomes.completionRate}%`);
  line('Certificates currently issued', data.summary.certificates.issued);
  line('Certificates issued in period', data.summary.certificates.issuedInPeriod);
  line('Attendance rate in period', data.summary.attendance.rate === null ? 'Not available' : `${data.summary.attendance.rate}%`);

  heading('Course delivery');
  if (!data.courses.length) {
    document.font('Helvetica').fontSize(9).fillColor('#526158').text('No course records match the selected filters.');
  } else {
    data.courses.slice(0, 30).forEach((course) => {
      ensureRoom(48);
      document.font('Helvetica-Bold').fontSize(9).fillColor('#25352d')
        .text(`${course.title} (${course.status})`);
      document.font('Helvetica').fontSize(8).fillColor('#526158')
        .text(`Accepted enrollments: ${course.enrollments} | Completed: ${course.completedEnrollments} | Enrollment completion rate: ${course.completionRate === null ? 'Not available' : `${course.completionRate}%`} | Sessions in period: ${data.reportingSessions.filter((session) => session.courseId === course.id).length}`);
      document.moveDown(0.35);
    });
    if (data.courses.length > 30) {
      document.font('Helvetica').fontSize(8).text(`${data.courses.length - 30} additional courses are included in the spreadsheet export.`);
    }
  }

  heading('Class delivery and attendance');
  if (!data.reportingSessions.length) {
    document.font('Helvetica').fontSize(9).fillColor('#526158').text('No class session records match the selected filters.');
  } else {
    data.reportingSessions.slice(0, 30).forEach((session) => {
      ensureRoom(48);
      document.font('Helvetica-Bold').fontSize(9).fillColor('#25352d')
        .text(`${session.title} - ${session.courseTitle}`);
      document.font('Helvetica').fontSize(8).fillColor('#526158')
        .text(`${session.deliveryType} | ${session.status} | ${session.startAt ? new Date(session.startAt).toLocaleString('en', { timeZone: 'UTC' }) : 'No start date'} | Attendance records: ${session.attendanceRecords}`);
      document.moveDown(0.35);
    });
    if (data.reportingSessions.length > 30) {
      document.font('Helvetica').fontSize(8).text(`${data.reportingSessions.length - 30} additional sessions are included in the spreadsheet export.`);
    }
  }

  heading('Definitions and limitations');
  document.font('Helvetica').fontSize(8).fillColor('#526158')
    .text('Beneficiaries are distinct learner accounts with accepted applications in the selected courses. Enrollment counts are application records and may include the same learner in multiple courses. A course is considered completed only when it has accepted enrollments and every accepted enrollment has an explicit completed status. Closed or cancelled course status is not treated as course completion. Attendance excludes excused records. Current totals are a snapshot; the reporting period is applied to new beneficiaries, attendance records, certificate issue dates, outcome form submissions, and class session start dates. The report contains aggregate data only and excludes learner names, contact details, and individual outcome answers.');

  document.end();
});

const getOrgDashboardOverview = async (req, res) => {
  try {
    const data = await getDashboardData(req.organizationId, req.query);
    const {
      courses,
      sessions,
      reportingSessions,
      evidence,
      ...overview
    } = data;
    return success(res, 200, 'Organisation dashboard overview fetched.', {
      ...overview,
      courses,
      sessions: sessions.slice(0, 12),
      evidence
    });
  } catch (err) {
    return safeServerError(res, err, 'Unable to load organisation dashboard overview.');
  }
};

const downloadOrgDashboardReport = async (req, res) => {
  try {
    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : '';
    if (!['pdf', 'xlsx', 'csv'].includes(format)) {
      return error(res, 400, 'Choose PDF, XLSX, or CSV as the report format.');
    }

    const data = await getDashboardData(req.organizationId, req.query);
    const dateStamp = data.reportingPeriod.generatedAt.toISOString().slice(0, 10);
    const filename = `skillbridge-impact-${dateStamp}.${format}`;
    let content;
    let contentType;

    if (format === 'pdf') {
      content = await makePdfReport(data);
      contentType = 'application/pdf';
    } else if (format === 'xlsx') {
      content = await buildExcel(data);
      contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    } else {
      content = Buffer.from(`\uFEFF${buildCsv(data)}`, 'utf8');
      contentType = 'text/csv; charset=utf-8';
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(200).send(content);
  } catch (err) {
    return safeServerError(res, err, 'Unable to generate the organisation impact report.');
  }
};

module.exports = {
  getOrgDashboardOverview,
  downloadOrgDashboardReport
};
