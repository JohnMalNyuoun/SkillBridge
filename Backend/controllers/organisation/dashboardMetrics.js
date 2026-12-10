const DAY_IN_MS = 24 * 60 * 60 * 1000;
const allowedPeriods = new Set(['7d', '30d', '90d', '365d', 'custom']);
const allowedDeliveryTypes = new Set(['all', 'physical', 'online', 'hybrid']);

const dateValue = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

const idValue = (value) => String(value?._id || value || '');

const isWithinPeriod = (value, period) => {
  const date = dateValue(value);
  return Boolean(date && date >= period.start && date < period.end);
};

const getAcceptedAt = (application) => {
  const acceptedEvents = (application.timeline || [])
    .filter((event) => event.status === 'accepted')
    .map((event) => dateValue(event.timestamp))
    .filter(Boolean)
    .sort((left, right) => left - right);

  return acceptedEvents[0] || dateValue(application.reviewedAt) || dateValue(application.createdAt);
};

const resolveReportingPeriod = (query = {}, now = new Date()) => {
  const periodKey = query.period || '30d';
  if (!allowedPeriods.has(periodKey)) {
    const error = new Error('Choose a valid reporting period.');
    error.statusCode = 400;
    throw error;
  }

  if (periodKey === 'custom') {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(query.from || '') || !datePattern.test(query.to || '')) {
      const error = new Error('A valid start and end date are required for a custom period.');
      error.statusCode = 400;
      throw error;
    }

    const start = new Date(`${query.from}T00:00:00.000Z`);
    const inclusiveEnd = new Date(`${query.to}T00:00:00.000Z`);
    if (
      Number.isNaN(start.getTime())
      || Number.isNaN(inclusiveEnd.getTime())
      || start.toISOString().slice(0, 10) !== query.from
      || inclusiveEnd.toISOString().slice(0, 10) !== query.to
      || start > inclusiveEnd
      || inclusiveEnd.getTime() - start.getTime() > 5 * 366 * DAY_IN_MS
    ) {
      const error = new Error('The custom reporting period is invalid or longer than five years.');
      error.statusCode = 400;
      throw error;
    }

    return {
      key: periodKey,
      label: `${query.from} to ${query.to}`,
      start,
      end: new Date(inclusiveEnd.getTime() + DAY_IN_MS)
    };
  }

  const days = Number(periodKey.slice(0, -1));
  const end = new Date(now);
  return {
    key: periodKey,
    label: `Last ${days} days`,
    start: new Date(end.getTime() - days * DAY_IN_MS),
    end
  };
};

const validateDashboardFilters = (query = {}) => {
  const deliveryType = query.deliveryType || 'all';
  if (!allowedDeliveryTypes.has(deliveryType)) {
    const error = new Error('Choose a valid delivery type.');
    error.statusCode = 400;
    throw error;
  }

  return {
    courseId: query.courseId && query.courseId !== 'all' ? query.courseId : null,
    deliveryType
  };
};

const calculateDashboardMetrics = ({
  courses = [],
  applications = [],
  sessions = [],
  attendance = [],
  certificates = [],
  members = [],
  allInstructorIds,
  period,
  now = new Date()
}) => {
  const courseById = new Map(courses.map((course) => [String(course._id), course]));
  const applicationCounts = new Map();
  const completedCounts = new Map();
  const firstAcceptedDate = new Map();
  const activeLearners = new Set();
  const completedLearners = new Set();
  const acceptedLearners = new Set();
  let completedEnrollments = 0;
  let acceptedInPeriod = 0;
  let completedOutcomeForms = 0;

  for (const application of applications) {
    if (application.status !== 'accepted') continue;

    const youthId = idValue(application.youth);
    const courseId = idValue(application.course);
    const acceptedAt = getAcceptedAt(application);
    acceptedLearners.add(youthId);
    applicationCounts.set(courseId, (applicationCounts.get(courseId) || 0) + 1);
    if (acceptedAt) {
      const currentFirstDate = firstAcceptedDate.get(youthId);
      if (!currentFirstDate || acceptedAt < currentFirstDate) firstAcceptedDate.set(youthId, acceptedAt);
      if (isWithinPeriod(acceptedAt, period)) acceptedInPeriod += 1;
    }

    if (application.completionStatus === 'completed') {
      completedEnrollments += 1;
      completedLearners.add(youthId);
      completedCounts.set(courseId, (completedCounts.get(courseId) || 0) + 1);
    } else if (!['dropped_out', 'not_attended'].includes(application.completionStatus)) {
      activeLearners.add(youthId);
    }
    if (application.outcomeSubmitted && isWithinPeriod(application.outcomeSubmittedAt, period)) {
      completedOutcomeForms += 1;
    }
  }

  const courseRows = courses.map((course) => {
    const id = idValue(course._id);
    const enrollments = applicationCounts.get(id) || 0;
    const completed = completedCounts.get(id) || 0;
    const startDate = dateValue(course.startDate);
    const endDate = dateValue(course.endDate);
    const isOngoing = course.status === 'published' && startDate && endDate && startDate <= now && endDate >= now;
    const assignedInstructor = course.assignedInstructor;

    return {
      id,
      title: course.title || 'Untitled course',
      status: course.status || 'unknown',
      deliveryMode: course.deliveryMode || 'not set',
      category: course.category || 'Not specified',
      instructorName: assignedInstructor?.fullName || 'Not assigned',
      instructorId: assignedInstructor?._id ? idValue(assignedInstructor._id) : null,
      createdAt: course.createdAt || null,
      startDate: course.startDate || null,
      endDate: course.endDate || null,
      enrollments,
      completedEnrollments: completed,
      completionRate: enrollments ? Math.round((completed / enrollments) * 100) : null,
      isOngoing: Boolean(isOngoing),
      isCompleted: enrollments > 0 && completed === enrollments
    };
  });

  const selectedCourseIds = new Set(courseRows.map((course) => course.id));
  const selectedApplications = applications.filter((application) => (
    application.status === 'accepted' && selectedCourseIds.has(idValue(application.course))
  ));
  const selectedSessions = sessions.filter((session) => selectedCourseIds.has(idValue(session.course)));
  const attendanceBySession = new Map();
  for (const record of attendance) {
    const sessionId = idValue(record.session);
    const counts = attendanceBySession.get(sessionId) || { attended: 0, expected: 0, records: 0 };
    counts.records += 1;
    if (record.status === 'present' || record.status === 'late') {
      counts.attended += 1;
      counts.expected += 1;
    } else if (record.status === 'absent') {
      counts.expected += 1;
    }
    attendanceBySession.set(sessionId, counts);
  }

  const sessionRows = selectedSessions.map((session) => {
    const sessionId = idValue(session._id);
    const counts = attendanceBySession.get(sessionId) || { attended: 0, expected: 0, records: 0 };
    return {
      id: sessionId,
      title: session.title || 'Class session',
      courseTitle: session.course?.title || courseById.get(idValue(session.course))?.title || 'Course',
      courseId: idValue(session.course),
      deliveryType: session.deliveryType || 'not set',
      startAt: session.startAt || null,
      endAt: session.endAt || null,
      status: session.status || 'unknown',
      attendanceRecords: counts.records,
      attendanceRate: counts.expected ? Math.round((counts.attended / counts.expected) * 100) : null
    };
  });

  const validAttendance = attendance.filter((record) => (
    selectedCourseIds.has(idValue(record.course))
    && isWithinPeriod(record.createdAt, period)
    && ['present', 'late', 'absent'].includes(record.status)
  ));
  const attendedCount = validAttendance.filter((record) => ['present', 'late'].includes(record.status)).length;
  const certificatesForCourses = certificates.filter((certificate) => (
    selectedCourseIds.has(idValue(certificate.course))
  ));
  const issuedCertificates = certificatesForCourses.filter((certificate) => certificate.status === 'issued');
  const issuedInPeriod = issuedCertificates.filter((certificate) => isWithinPeriod(certificate.issueDate, period));
  const staffCount = members.filter((member) => member.role === 'staff').length;
  const traineeCount = members.filter((member) => member.role === 'trainee').length;
  const instructorIds = new Set(allInstructorIds || courseRows.map((course) => course.instructorId).filter(Boolean));
  const allMemberIds = new Set(members.map((member) => idValue(member._id)));
  instructorIds.forEach((id) => allMemberIds.add(id));

  const monthlyBeneficiaries = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset + 1, 1));
    const count = [...firstAcceptedDate.values()].filter((date) => date >= monthStart && date < nextMonth).length;
    monthlyBeneficiaries.push({
      month: monthStart.toLocaleString('en', { month: 'short', timeZone: 'UTC' }),
      year: monthStart.getUTCFullYear(),
      count
    });
  }

  const deliveryCounts = { physical: 0, online: 0, hybrid: 0 };
  for (const session of selectedSessions) {
    if (Object.prototype.hasOwnProperty.call(deliveryCounts, session.deliveryType)) {
      deliveryCounts[session.deliveryType] += 1;
    }
  }

  const activities = [];
  for (const course of courseRows) {
    if (course.createdAt) {
      activities.push({
        type: 'course_created',
        label: `Course added: ${course.title}`,
        date: course.createdAt,
        courseTitle: course.title
      });
    }
  }
  for (const application of selectedApplications) {
    if (application.completionStatus === 'completed' && application.completionMarkedAt) {
      const courseTitle = courseById.get(idValue(application.course))?.title || 'Course';
      activities.push({
        type: 'course_completion',
        label: `Learner completion recorded: ${courseTitle}`,
        date: application.completionMarkedAt,
        courseTitle
      });
    }
  }
  for (const certificate of issuedCertificates) {
    const courseTitle = courseById.get(idValue(certificate.course))?.title || 'Course';
    activities.push({
      type: 'certificate_issued',
      label: `Certificate issued: ${courseTitle}`,
      date: certificate.issueDate,
      courseTitle
    });
  }
  for (const session of sessionRows) {
    if (session.status === 'completed') {
      activities.push({
        type: 'session_completed',
        label: `Class completed: ${session.title}`,
        date: session.endAt || session.startAt,
        courseTitle: session.courseTitle
      });
    }
  }
  activities.sort((left, right) => (dateValue(right.date)?.getTime() || 0) - (dateValue(left.date)?.getTime() || 0));

  const acceptedUniqueInPeriod = [...firstAcceptedDate.entries()]
    .filter(([, date]) => isWithinPeriod(date, period))
    .length;
  const completedCourses = courseRows.filter((course) => course.isCompleted).length;
  const ongoingCourses = courseRows.filter((course) => course.isOngoing).length;
  const upcomingSessions = sessionRows
    .filter((session) => session.status === 'scheduled' && dateValue(session.startAt) > now)
    .sort((left, right) => dateValue(left.startAt) - dateValue(right.startAt));
  const ongoingSessions = sessionRows.filter((session) => (
    session.status === 'scheduled'
    && dateValue(session.startAt) <= now
    && dateValue(session.endAt) >= now
  ));
  const completedSessions = sessionRows.filter((session) => session.status === 'completed');
  const cancelledSessions = sessionRows.filter((session) => session.status === 'cancelled');
  const classesInPeriod = sessionRows.filter((session) => isWithinPeriod(session.startAt, period));
  const completedOutcomeApplications = selectedApplications.filter((application) => (
    application.completionStatus === 'completed'
  ));

  return {
    summary: {
      beneficiariesReached: acceptedLearners.size,
      newBeneficiaries: acceptedUniqueInPeriod,
      activeLearners: activeLearners.size,
      completedLearners: completedLearners.size,
      acceptedEnrollments: selectedApplications.length,
      acceptedEnrollmentsInPeriod: acceptedInPeriod,
      courses: {
        total: courseRows.length,
        published: courseRows.filter((course) => course.status === 'published').length,
        drafts: courseRows.filter((course) => course.status === 'draft').length,
        closed: courseRows.filter((course) => course.status === 'closed').length,
        cancelled: courseRows.filter((course) => course.status === 'cancelled').length,
        ongoing: ongoingCourses,
        completed: completedCourses
      },
      classes: {
        total: sessionRows.length,
        upcoming: upcomingSessions.length,
        ongoing: ongoingSessions.length,
        completed: completedSessions.length,
        cancelled: cancelledSessions.length,
        inReportingPeriod: classesInPeriod.length
      },
      team: {
        totalMembers: allMemberIds.size,
        staff: staffCount,
        activeStaff: members.filter((member) => member.role === 'staff' && !member.isSuspended && member.isActive !== false).length,
        instructors: instructorIds.size,
        trainees: traineeCount
      },
      outcomes: {
        completedEnrollments: completedEnrollments,
        completedLearners: completedLearners.size,
        completionRate: selectedApplications.length
          ? Math.round((completedOutcomeApplications.length / selectedApplications.length) * 100)
          : null,
        outcomeFormsSubmittedInPeriod: completedOutcomeForms
      },
      attendance: {
        records: validAttendance.length,
        rate: validAttendance.length ? Math.round((attendedCount / validAttendance.length) * 100) : null
      },
      certificates: {
        issued: issuedCertificates.length,
        issuedInPeriod: issuedInPeriod.length,
        revoked: certificatesForCourses.filter((certificate) => certificate.status === 'revoked').length
      }
    },
    courses: courseRows,
    sessions: sessionRows,
    upcomingSessions: upcomingSessions.slice(0, 6),
    monthlyBeneficiaries,
    deliveryMix: deliveryCounts,
    recentActivity: activities.slice(0, 8),
    evidence: {
      acceptedLearnerIds: acceptedLearners.size,
      acceptedEnrollments: selectedApplications.length,
      completedEnrollments: completedOutcomeApplications.length,
      outcomeFormsSubmittedInPeriod: completedOutcomeForms
    }
  };
};

module.exports = {
  calculateDashboardMetrics,
  resolveReportingPeriod,
  validateDashboardFilters
};
