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

test('public catalogue and information routes load as sample content', async ({ page }) => {
  await page.goto('/catalogue');

  await expect(page.getByRole('heading', { name: 'Course catalogue' })).toBeVisible();
  await expect(page.getByText('Preview catalogue — sample data only.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View example' }).first()).toBeVisible();

  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Privacy policy publication pending' })).toBeVisible();
});

test('landing page avoids fabricated impact metrics and explains learning availability', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Course content and opportunities, in one place' })).toBeVisible();
  await expect(page.getByText(/class scheduling, attendance tracking, and hybrid-session coordination are not available/i)).toBeVisible();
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
  await expect(page.getByRole('link', { name: 'Lesson notes' })).toBeVisible();
  await expect(page.getByText('Completion saved')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Completion tracking unavailable' })).toBeDisabled();
  expect(classroomMethods).toEqual(['GET']);
});

test('My Courses uses accepted Applications as the only classroom entry authority', async ({ page }) => {
  await authenticateAs(page, 'youth');
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname.endsWith('/youth/applications')) {
      await respond(route, {
        success: true,
        data: [
          {
            status: 'accepted',
            completionStatus: 'enrolled',
            course: { _id: 'accepted-course', title: 'Accepted course' },
            organisation: { name: 'Training organisation' }
          },
          {
            status: 'submitted',
            completionStatus: 'enrolled',
            course: { _id: 'submitted-course', title: 'Submitted course' }
          }
        ]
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
