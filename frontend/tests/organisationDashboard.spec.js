import { expect, test } from '@playwright/test';

const now = new Date();
const courseId = '507f1f77bcf86cd799439012';

const course = {
  _id: courseId,
  title: 'Digital Skills for Work',
  status: 'published',
  deliveryMode: 'online',
  startDate: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString()
};

const dashboardOverview = {
  organization: {
    name: 'Community Learning Organization',
    type: 'NGO',
    status: 'approved',
    logo: null
  },
  reportingPeriod: {
    key: '30d',
    label: 'Last 30 days',
    start: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    end: now.toISOString(),
    generatedAt: now.toISOString()
  },
  filters: { courseId: null, deliveryType: 'all' },
  summary: {
    beneficiariesReached: 24,
    newBeneficiaries: 4,
    activeLearners: 15,
    completedLearners: 9,
    acceptedEnrollments: 31,
    acceptedEnrollmentsInPeriod: 7,
    courses: { total: 3, published: 2, drafts: 1, closed: 0, ongoing: 1, completed: 1 },
    classes: { total: 5, upcoming: 1, ongoing: 0, completed: 3, cancelled: 1, inReportingPeriod: 2 },
    team: { totalMembers: 6, staff: 3, activeStaff: 3, instructors: 2, trainees: 1 },
    outcomes: { completedEnrollments: 9, completedLearners: 9, completionRate: 29, outcomeFormsSubmittedInPeriod: 5 },
    attendance: { records: 40, rate: 87 },
    certificates: { issued: 9, issuedInPeriod: 3, revoked: 0 }
  },
  courses: [{
    id: courseId,
    title: course.title,
    status: course.status,
    deliveryMode: course.deliveryMode,
    category: 'Technology',
    instructorName: 'Alex Trainer',
    createdAt: now.toISOString(),
    startDate: course.startDate,
    endDate: course.endDate,
    enrollments: 20,
    completedEnrollments: 9,
    completionRate: 45,
    isOngoing: true,
    isCompleted: false
  }],
  sessions: [],
  upcomingSessions: [{
    id: '507f1f77bcf86cd799439014',
    title: 'Portfolio workshop',
    courseTitle: course.title,
    courseId,
    deliveryType: 'online',
    startAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    endAt: new Date(now.getTime() + 25 * 60 * 60 * 1000).toISOString(),
    status: 'scheduled',
    attendanceRecords: 0,
    attendanceRate: null
  }],
  monthlyBeneficiaries: [
    { month: 'Oct', year: now.getFullYear(), count: 2 },
    { month: 'Nov', year: now.getFullYear(), count: 3 },
    { month: 'Dec', year: now.getFullYear(), count: 4 },
    { month: 'Jan', year: now.getFullYear() + 1, count: 1 },
    { month: 'Feb', year: now.getFullYear() + 1, count: 5 },
    { month: 'Mar', year: now.getFullYear() + 1, count: 4 }
  ],
  deliveryMix: { physical: 1, online: 3, hybrid: 1 },
  recentActivity: [{
    type: 'course_completion',
    label: 'Learner completion recorded: Digital Skills for Work',
    date: now.toISOString(),
    courseTitle: course.title
  }],
  evidence: {
    acceptedLearnerIds: 24,
    acceptedEnrollments: 31,
    completedEnrollments: 9,
    outcomeFormsSubmittedInPeriod: 5
  }
};

const authenticateAndMockOrganization = async (page) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('token', 'playwright-token');
    sessionStorage.setItem('user', JSON.stringify({
      _id: 'playwright-organization',
      name: 'Community Learning Organization',
      role: 'organisation'
    }));
  });

  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let data = [];
    if (pathname === '/api/org/courses') {
      data = [course];
    } else if (pathname === '/api/org/applications') {
      data = [{
        _id: '507f1f77bcf86cd799439016',
        status: 'submitted',
        createdAt: now.toISOString(),
        youth: { fullName: 'Taylor Learner' },
        course: { _id: courseId, title: course.title }
      }];
    } else if (pathname === '/api/org/dashboard') {
      data = { activeGroupChats: [] };
    } else if (pathname === '/api/org/dashboard/overview') {
      data = dashboardOverview;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data })
    });
  });
};

test('organization dashboard shows scoped metrics, operations, and remains usable on mobile', async ({ page }) => {
  await authenticateAndMockOrganization(page);
  await page.goto('/org/dashboard');

  await expect(page.getByRole('heading', { name: 'Community Learning Organization' })).toBeVisible();
  await expect(page.getByText('Unique learners reached')).toBeVisible();
  await expect(page.getByText('24', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Application pipeline' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent applications' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Course performance' })).toBeVisible();
  await expect(page.getByText('Portfolio workshop')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download report' })).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('heading', { name: 'Course performance' })).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test('organization dashboard uses the walking learner loader while workspace data loads', async ({ page }) => {
  await authenticateAndMockOrganization(page);
  let releaseCourseRequest;
  const courseRequestGate = new Promise((resolve) => {
    releaseCourseRequest = resolve;
  });
  await page.route('**/api/org/courses', async (route) => {
    await courseRequestGate;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [course] })
    });
  });

  await page.goto('/org/dashboard', { waitUntil: 'domcontentloaded' });
  try {
    await expect(page.getByText('Loading your organisation dashboard...')).toBeVisible();
    await expect(page.locator('.skillbridge-loader__character')).toBeVisible();
  } finally {
    releaseCourseRequest();
  }
  await expect(page.getByRole('heading', { name: 'Community Learning Organization' })).toBeVisible();
});

test('organization course listings use square explorer-style cards on desktop and mobile', async ({ page }) => {
  await authenticateAndMockOrganization(page);
  await page.goto('/org/courses');

  const card = page.locator('.org-course-grid .published-course-card').first();
  await expect(card).toBeVisible();

  const desktopBox = await card.boundingBox();
  expect(desktopBox).not.toBeNull();
  expect(Math.abs(desktopBox.width - desktopBox.height)).toBeLessThanOrEqual(2);

  await page.setViewportSize({ width: 375, height: 812 });
  const mobileBox = await card.boundingBox();
  expect(mobileBox).not.toBeNull();
  expect(Math.abs(mobileBox.width - mobileBox.height)).toBeLessThanOrEqual(2);

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(hasHorizontalOverflow).toBe(false);
});
