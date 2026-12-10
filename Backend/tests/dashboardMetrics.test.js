const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateDashboardMetrics,
  resolveReportingPeriod,
  validateDashboardFilters
} = require('../controllers/organisation/dashboardMetrics');

const now = new Date('2026-03-15T12:00:00.000Z');

test('reporting periods validate custom dates and include the selected end date', () => {
  const period = resolveReportingPeriod({
    period: 'custom',
    from: '2026-03-01',
    to: '2026-03-15'
  }, now);

  assert.equal(period.label, '2026-03-01 to 2026-03-15');
  assert.equal(period.start.toISOString(), '2026-03-01T00:00:00.000Z');
  assert.equal(period.end.toISOString(), '2026-03-16T00:00:00.000Z');
  assert.throws(
    () => resolveReportingPeriod({ period: 'custom', from: '2026-02-31', to: '2026-03-15' }, now),
    { statusCode: 400 }
  );
});

test('dashboard counts unique accepted learners separately from enrollments and course closure', () => {
  const period = resolveReportingPeriod({ period: '30d' }, now);
  const metrics = calculateDashboardMetrics({
    period,
    now,
    courses: [
      { _id: 'course-a', title: 'Course A', status: 'closed', deliveryMode: 'online' },
      { _id: 'course-b', title: 'Course B', status: 'published', deliveryMode: 'online', startDate: '2026-03-01', endDate: '2026-04-01' }
    ],
    applications: [
      {
        _id: 'app-a1',
        youth: 'learner-a',
        course: 'course-a',
        status: 'accepted',
        completionStatus: 'enrolled',
        timeline: [{ status: 'accepted', timestamp: '2026-03-01T00:00:00.000Z' }]
      },
      {
        _id: 'app-a2',
        youth: 'learner-a',
        course: 'course-b',
        status: 'accepted',
        completionStatus: 'completed',
        timeline: [{ status: 'accepted', timestamp: '2026-03-02T00:00:00.000Z' }]
      },
      {
        _id: 'app-a3',
        youth: 'learner-b',
        course: 'course-b',
        status: 'submitted',
        completionStatus: null
      }
    ],
    sessions: [],
    attendance: [],
    certificates: [],
    members: []
  });

  assert.equal(metrics.summary.beneficiariesReached, 1);
  assert.equal(metrics.summary.newBeneficiaries, 1);
  assert.equal(metrics.summary.acceptedEnrollments, 2);
  assert.equal(metrics.summary.activeLearners, 1);
  assert.equal(metrics.summary.completedLearners, 1);
  assert.equal(metrics.summary.outcomes.completionRate, 50);
  assert.equal(metrics.summary.courses.completed, 1);
  assert.equal(metrics.summary.courses.closed, 1);
  assert.equal(metrics.courses.find((course) => course.id === 'course-a').isCompleted, false);
});

test('attendance excludes excused records and delivery filters reject unsupported values', () => {
  const period = resolveReportingPeriod({ period: '30d' }, now);
  const metrics = calculateDashboardMetrics({
    period,
    now,
    courses: [{ _id: 'course-a', title: 'Course A', status: 'published' }],
    applications: [],
    sessions: [{
      _id: 'session-a',
      course: 'course-a',
      title: 'Class',
      deliveryType: 'physical',
      startAt: '2026-03-10T09:00:00.000Z',
      endAt: '2026-03-10T10:00:00.000Z',
      status: 'completed'
    }],
    attendance: [
      { session: 'session-a', course: 'course-a', status: 'present', createdAt: '2026-03-10T09:00:00.000Z' },
      { session: 'session-a', course: 'course-a', status: 'absent', createdAt: '2026-03-10T09:00:00.000Z' },
      { session: 'session-a', course: 'course-a', status: 'excused', createdAt: '2026-03-10T09:00:00.000Z' }
    ],
    certificates: [],
    members: []
  });

  assert.equal(metrics.summary.attendance.records, 2);
  assert.equal(metrics.summary.attendance.rate, 50);
  assert.equal(metrics.deliveryMix.physical, 1);
  assert.throws(() => validateDashboardFilters({ deliveryType: 'invalid' }), { statusCode: 400 });
});
