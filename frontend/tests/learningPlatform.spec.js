import { expect, test } from '@playwright/test';

const respond = (route, body, status = 200) => route.fulfill({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body)
});

const authenticateAs = async (page, role, id = `test-${role}`) => {
  await page.addInitScript(({ userRole, userId }) => {
    sessionStorage.setItem('token', 'playwright-token');
    sessionStorage.setItem('user', JSON.stringify({
      _id: userId,
      id: userId,
      name: 'Playwright User',
      role: userRole
    }));
  }, { userRole: role, userId: id });
};

test('public catalogue and information routes load published course API content', async ({ page }) => {
  let requestedLevel = '';
  await page.route('https://example.org/course-cover.svg', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#dcebe4"/></svg>'
    });
  });
  await page.route('**/api/public/courses**', async (route) => {
    requestedLevel = new URL(route.request().url()).searchParams.get('difficultyLevel') || '';
    await respond(route, {
      success: true,
      data: {
        courses: [{
          _id: 'live-course',
          title: 'Live Digital Skills',
          description: 'A published course with a practical introduction to digital skills. Learners will work through guided examples, explore accessible tools, and practice key techniques that can be used in everyday work.',
          category: 'technology',
          difficultyLevel: 'beginner',
          estimatedDuration: { value: 8, unit: 'weeks' },
          deliveryMode: 'online',
          location: 'Kakuma',
          totalSlots: 20,
          filledSlots: 3,
          coverImage: 'https://example.org/course-cover.svg',
          applicationDeadline: '2099-01-01T00:00:00.000Z',
          organisation: { name: 'Community Organisation' }
        }],
        pagination: { page: 1, limit: 12, total: 1, pageCount: 1 }
      }
    });
  });
  await page.goto('/catalogue');

  await expect(page.getByRole('heading', { name: 'Explore Courses' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Live Digital Skills' })).toBeVisible();
  await expect(page.locator('.published-course-rating__empty')).toBeVisible();
  await expect(page.getByRole('link', { name: /view course/i }).first()).toBeVisible();

  const grid = page.locator('.published-course-grid');
  const courseCard = grid.locator('.published-course-card').first();
  await expect(courseCard).toContainText('Beginner');
  await expect(courseCard).toContainText('8 weeks');
  await expect(courseCard.locator('.published-course-card__description')).toHaveCSS('-webkit-line-clamp', '3');
  await expect(courseCard.locator('.published-course-card__cover img')).toHaveCSS('object-fit', 'contain');
  const cardBody = courseCard.locator('.published-course-card__body');
  for (const [width, columns] of [[1280, 3], [1100, 3], [800, 2], [400, 1]]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => grid.evaluate((element) => (
      getComputedStyle(element).gridTemplateColumns.split(' ').length
    ))).toBe(columns);
    await expect.poll(() => courseCard.evaluate((element) => {
      const { width: cardWidth, height: cardHeight } = element.getBoundingClientRect();
      return Math.abs(cardWidth - cardHeight);
    })).toBeLessThan(2);
    await expect.poll(() => cardBody.evaluate((element) => (
      element.scrollHeight - element.clientHeight
    ))).toBeLessThan(3);
    if (width === 1280) {
      await expect.poll(() => courseCard.evaluate((element) => (
        element.getBoundingClientRect().width
      ))).toBeGreaterThan(320);
    }
  }

  await page.getByLabel('Course level').selectOption('beginner');
  await expect.poll(() => requestedLevel).toBe('beginner');

  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Privacy policy publication pending' })).toBeVisible();
});

test('public catalogue reuses cached results after SPA navigation', async ({ page }) => {
  let catalogueRequests = 0;
  await page.route('**/api/**', async (route) => {
    await respond(route, { success: true, data: [] });
  });
  await page.route('**/api/public/courses**', async (route) => {
    catalogueRequests += 1;
    await respond(route, {
      success: true,
      data: { courses: [], pagination: { page: 1, limit: 12, total: 0, pageCount: 1 } }
    });
  });

  await page.goto('/catalogue');
  await expect(page.getByRole('heading', { name: 'Explore Courses' })).toBeVisible();
  await page.getByRole('link', { name: 'About', exact: true }).first().click();
  await expect(page).toHaveURL(/\/about$/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Explore Courses' })).toBeVisible();
  expect(catalogueRequests).toBe(1);
});

test('learner dashboard summary is reused when returning through SPA navigation', async ({ page }) => {
  await authenticateAs(page, 'youth', 'cached-summary-learner');
  let fullSummaryRequests = 0;
  let courseSummaryRequests = 0;
  await page.route('**/api/**', async (route) => {
    await respond(route, { success: true, data: [] });
  });
  await page.route('**/api/youth/dashboard/summary**', async (route) => {
    const sections = new URL(route.request().url()).searchParams.get('sections');
    if (sections === 'courses') {
      courseSummaryRequests += 1;
      await respond(route, { success: true, data: { courses: [], sectionErrors: [] } });
      return;
    }
    fullSummaryRequests += 1;
    await respond(route, {
      success: true,
      data: {
        courses: [],
        upcomingSessions: [],
        upcomingAssessments: [],
        recentActivities: [],
        certificates: { issuedCount: 0, recent: [] },
        sectionErrors: []
      }
    });
  });

  await page.goto('/home');
  await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
  await page.locator('a[href="/my-courses"]').first().click();
  await expect(page.getByRole('heading', { name: 'My Courses' })).toBeVisible();
  await page.locator('a[href="/home"]').first().click();
  await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();

  expect(fullSummaryRequests).toBe(1);
  expect(courseSummaryRequests).toBe(1);
});

test('landing page shows course discovery messaging without fabricated impact metrics', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /your next step starts here/i })).toBeVisible();
  await expect(page.getByText(/discover learning opportunities, develop practical skills/i)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Find a course that moves you forward' })).toBeVisible();
  await expect(page.getByText('1,247')).toHaveCount(0);
  await expect(page.getByText('87%')).toHaveCount(0);
});

test('workspace navigation adapts across target widths without horizontal overflow', async ({ page }) => {
  await authenticateAs(page, 'youth');
  await page.route('**/api/**', async (route) => {
    await respond(route, { success: true, data: [] });
  });

  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/my-courses');

    await expect(page.getByRole('link', { name: 'My Courses' }).first()).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow, `horizontal overflow at ${width}px`).toBe(false);
  }
});

test('accepted learner classroom reads saved progress without sending a mutation', async ({ page }) => {
  await authenticateAs(page, 'youth');
  const classroomMethods = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname.endsWith('/youth/courses/course-123/classroom')) {
      classroomMethods.push(request.method());
      await respond(route, {
        success: true,
        data: {
          course: {
            _id: 'course-123',
            title: 'Digital Skills',
            description: 'Learn core digital skills.',
            curriculum: [{
              id: 'section-1',
              order: 0,
              title: 'Getting started',
              description: 'The basics.',
              lessons: [{
                id: 'lesson-1',
                order: 0,
                title: 'Welcome lesson',
                description: 'An introduction.',
                videoUrl: 'https://example.com/welcome',
                resources: [{ title: 'Lesson notes', url: 'https://example.com/notes' }]
              }]
            }]
          },
          learningProgress: {
            completedLessons: [{ lessonId: 'lesson-1', completedAt: '2026-01-01T00:00:00.000Z' }],
            updatedAt: '2026-01-01T00:00:00.000Z'
          }
        }
      });
      return;
    }
    await respond(route, { success: true, data: [] });
  });

  await page.goto('/courses/course-123/classroom');

  await expect(page.getByRole('heading', { name: 'Digital Skills' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome lesson' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open lesson video' })).toHaveAttribute(
    'href',
    'https://example.com/welcome'
  );
  await expect(page.getByRole('link', { name: 'Lesson notes' })).toBeVisible();
  await expect(page.getByText('Completion saved')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Completed' })).toBeDisabled();
  expect(classroomMethods).toEqual(['GET']);
});

test('learner classroom hides video when the course has no lesson video', async ({ page }) => {
  await authenticateAs(page, 'youth');
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/youth/courses/course-without-video/classroom')) {
      await respond(route, {
        success: true,
        data: {
          course: {
            _id: 'course-without-video',
            title: 'Reading Course',
            description: 'Learn through reading.',
            curriculum: [{
              id: 'section-1',
              order: 0,
              title: 'Getting started',
              lessons: [{
                id: 'lesson-1',
                order: 0,
                title: 'Welcome lesson',
                description: 'An introduction.'
              }]
            }]
          },
          learningProgress: { completedLessons: [] }
        }
      });
      return;
    }
    await respond(route, { success: true, data: [] });
  });

  await page.goto('/courses/course-without-video/classroom');

  await expect(page.getByRole('heading', { name: 'Reading Course' })).toBeVisible();
  await expect(page.locator('.classroom-video')).toHaveCount(0);
  await expect(page.getByText('No video is attached to this lesson.')).toHaveCount(0);
});

test('My Courses uses accepted Applications as the only classroom entry authority', async ({ page }) => {
  await authenticateAs(page, 'youth');
  const requestedYouthPaths = [];
  const requestedSummarySections = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/youth/')) requestedYouthPaths.push(url.pathname);
    if (url.pathname === '/api/youth/dashboard/summary') {
      requestedSummarySections.push(url.searchParams.get('sections'));
    }
  });
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/youth/dashboard/summary')) {
      await respond(route, {
        success: true,
        data: {
          courses: [{
            applicationId: 'accepted-application',
            courseId: 'accepted-course',
            title: 'Accepted course',
            organisationName: 'Training organisation',
            completionStatus: 'enrolled',
            progress: {
              completedLessons: 1,
              totalLessons: 3,
              percent: 33,
              lastAccessedAt: null
            }
          }],
          upcomingSessions: [],
          upcomingAssessments: [],
          recentActivities: [],
          certificates: { issuedCount: 0, recent: [] },
          sectionErrors: []
        }
      });
      return;
    }
    await respond(route, { success: true, data: [] });
  });

  await page.goto('/my-courses');

  await expect(page.getByRole('link', { name: 'Continue learning' })).toHaveAttribute(
    'href',
    '/courses/accepted-course/classroom'
  );
  await expect(page.getByText('Submitted course')).toHaveCount(0);
  expect(requestedYouthPaths.filter((path) => path === '/api/youth/dashboard/summary')).toHaveLength(1);
  expect(requestedSummarySections).toEqual(['courses']);
  expect(requestedYouthPaths.some((path) => (
    path === '/api/youth/applications' || path.endsWith('/classroom')
  ))).toBe(false);
});

test('instructor workspace limits its table to courses assigned to the signed-in staff account', async ({ page }) => {
  await authenticateAs(page, 'staff', 'staff-1');
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/org/courses')) {
      await respond(route, {
        success: true,
        data: [
          {
            _id: 'assigned-course',
            title: 'Assigned course',
            category: 'technology',
            deliveryMode: 'online',
            status: 'published',
            assignedInstructor: 'staff-1',
            curriculum: [{ id: 'section-1', lessons: [{ id: 'lesson-1' }] }]
          },
          {
            _id: 'unassigned-course',
            title: 'Unassigned course',
            category: 'business',
            deliveryMode: 'hybrid',
            status: 'published',
            assignedInstructor: 'staff-2',
            curriculum: []
          }
        ]
      });
      return;
    }
    await respond(route, { success: true, data: [] });
  });

  await page.goto('/instructor/dashboard');

  await expect(page.getByRole('heading', { name: 'Instructor dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Assigned course' })).toBeVisible();
  await expect(page.getByText('Unassigned course')).toHaveCount(0);
  await expect(page.getByText('Learner registrations')).toBeVisible();
  await expect(page.getByText('Learning outcomes')).toBeVisible();
});

test('trainee accounts cannot enter the instructor workspace', async ({ page }) => {
  await authenticateAs(page, 'trainee');
  await page.route('**/api/**', async (route) => {
    await respond(route, { success: true, data: [] });
  });

  await page.goto('/instructor/dashboard');

  await expect(page).toHaveURL(/\/org\/courses$/);
});
