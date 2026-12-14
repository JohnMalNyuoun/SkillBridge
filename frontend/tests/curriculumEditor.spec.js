import { expect, test } from '@playwright/test';

const courseId = 'curriculum-course';
const coursePath = `/org/courses/${courseId}`;
const initialSections = [
  {
    id: 'section-one',
    order: 0,
    title: 'Getting started',
    description: 'Start here.',
    lessons: [
      {
        id: 'lesson-one',
        order: 0,
        title: 'Welcome',
        description: 'Introduction.',
        videoUrl: 'https://example.com/welcome',
        resources: [{ title: 'Handout', url: 'https://example.com/handout' }]
      }
    ]
  },
  {
    id: 'section-two',
    order: 1,
    title: 'Next steps',
    description: '',
    lessons: []
  }
];

const respond = (route, status, body) => route.fulfill({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body)
});

const setupPage = async (page, role = 'organisation', options = {}) => {
  const state = {
    sections: JSON.parse(JSON.stringify(initialSections)),
    calls: [],
    rejectSectionCreation: Boolean(options.rejectSectionCreation),
    blockLessonDelete: Boolean(options.blockLessonDelete)
  };

  await page.addInitScript((userRole) => {
    sessionStorage.setItem('token', 'playwright-token');
    sessionStorage.setItem('user', JSON.stringify({
      _id: `playwright-${userRole}`,
      name: 'Playwright User',
      role: userRole
    }));
  }, role);

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const markerIndex = pathname.indexOf(coursePath);
    if (markerIndex < 0) {
      await respond(route, 200, { success: true, data: [] });
      return;
    }

    const relativePath = pathname.slice(markerIndex + coursePath.length);
    const method = request.method();
    const body = ['POST', 'PATCH', 'PUT'].includes(method)
      ? request.postDataJSON()
      : undefined;
    state.calls.push({ method, path: pathname, body });

    if (!relativePath && method === 'GET') {
      await respond(route, 200, {
        success: true,
        data: {
          _id: courseId,
          title: 'Curriculum Test Course',
          description: 'A course used for curriculum editor tests.',
          category: 'Technology',
          targetAudience: 'youth',
          gender: 'all',
          deliveryMode: 'online',
          location: 'Remote',
          totalSlots: 20,
          filledSlots: 0,
          status: 'draft',
          applicationQuestions: []
        }
      });
      return;
    }

    if (relativePath === '/curriculum' && method === 'GET') {
      await respond(route, 200, { success: true, data: state.sections });
      return;
    }

    if (relativePath === '/assessments/submissions' && method === 'GET') {
      await respond(route, 200, { success: true, data: [] });
      return;
    }

    if (relativePath === '/curriculum/sections' && method === 'POST') {
      if (state.rejectSectionCreation) {
        await respond(route, 400, {
          success: false,
          message: 'Section title failed backend validation.'
        });
        return;
      }
      const section = {
        id: 'section-created',
        order: state.sections.length,
        title: body.title,
        description: body.description,
        lessons: []
      };
      state.sections.push(section);
      await respond(route, 201, { success: true, data: section });
      return;
    }

    const segments = relativePath.split('/').filter(Boolean);
    if (segments[0] !== 'curriculum' || segments[1] !== 'sections') {
      await respond(route, 404, { success: false, message: 'Not found.' });
      return;
    }

    if (segments[2] === 'order' && method === 'PATCH') {
      state.sections = body.sectionIds.map((id, order) => ({
        ...state.sections.find((section) => section.id === id),
        order
      }));
      await respond(route, 200, { success: true, data: state.sections });
      return;
    }

    const section = state.sections.find((item) => item.id === segments[2]);
    if (!section) {
      await respond(route, 404, { success: false, message: 'Section not found.' });
      return;
    }

    if (segments.length === 3 && method === 'PATCH') {
      Object.assign(section, body);
      await respond(route, 200, { success: true, data: section });
      return;
    }

    if (segments.length === 3 && method === 'DELETE') {
      state.sections = state.sections.filter((item) => item.id !== section.id);
      await respond(route, 200, { success: true, data: state.sections });
      return;
    }

    if (segments[3] === 'lessons' && segments.length === 4 && method === 'POST') {
      const lesson = {
        id: 'lesson-created',
        order: section.lessons.length,
        ...body
      };
      section.lessons.push(lesson);
      await respond(route, 201, { success: true, data: lesson });
      return;
    }

    if (
      segments[3] === 'lessons'
      && segments[4] === 'order'
      && method === 'PATCH'
    ) {
      section.lessons = body.lessonIds.map((id, order) => ({
        ...section.lessons.find((lesson) => lesson.id === id),
        order
      }));
      await respond(route, 200, { success: true, data: section.lessons });
      return;
    }

    if (segments[3] === 'lessons' && segments.length === 5) {
      const lesson = section.lessons.find((item) => item.id === segments[4]);
      if (!lesson) {
        await respond(route, 404, { success: false, message: 'Lesson not found.' });
        return;
      }
      if (method === 'PATCH') {
        Object.assign(lesson, body);
        await respond(route, 200, { success: true, data: lesson });
        return;
      }
      if (method === 'DELETE' && state.blockLessonDelete) {
        await respond(route, 409, {
          success: false,
          message: 'Cannot delete curriculum items while learner progress exists.'
        });
        return;
      }
      if (method === 'DELETE') {
        section.lessons = section.lessons.filter((item) => item.id !== lesson.id);
        await respond(route, 200, { success: true, data: section.lessons });
        return;
      }
    }

    await respond(route, 404, { success: false, message: 'Not found.' });
  });

  return state;
};

test('organisation curriculum editor loads and manages sections, lessons, resources, and order', async ({ page }) => {
  const state = await setupPage(page);
  await page.goto(`/org/courses/${courseId}`);

  await expect(page.getByRole('heading', { name: 'Curriculum Test Course' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Course curriculum' })).toBeVisible();
  await expect(page.getByText('Getting started')).toBeVisible();
  const firstSection = page.locator('[data-section-id="section-one"]');
  await expect(
    firstSection.locator('[data-lesson-id="lesson-one"] .curriculum-lesson__heading')
  ).toContainText('Welcome');
  await expect(page.getByRole('link', { name: 'Handout' })).toHaveAttribute(
    'href',
    'https://example.com/handout'
  );

  await page.getByRole('button', { name: 'Add section' }).click();
  await page.getByLabel('Section title').fill('New section');
  await page.getByLabel('Section description').fill('A new section description.');
  await page.getByRole('button', { name: 'Save section' }).click();

  const createdSection = page.locator('[data-section-id="section-created"]');
  await expect(createdSection).toContainText('New section');
  await createdSection.getByRole('button', { name: 'Move section up' }).click();
  await expect.poll(() => state.calls.some((call) => (
    call.path.endsWith('/curriculum/sections/order')
    && call.body.sectionIds.join(',') === 'section-one,section-created,section-two'
  ))).toBe(true);

  await createdSection.getByRole('button', { name: 'Edit section' }).click();
  await page.getByLabel('Section title').fill('Updated section');
  await page.getByRole('button', { name: 'Save section' }).click();
  await expect(createdSection).toContainText('Updated section');

  await firstSection.getByRole('button', { name: '+ Add Content' }).click();
  await firstSection.getByLabel('Content type for Getting started').selectOption('lesson');
  await page.getByLabel('Lesson title').fill('New lesson');
  await page.getByLabel('Content description').fill('Lesson details.');
  await page.getByLabel('Video URL (HTTPS)').fill('https://example.com/new-video');
  await page.getByRole('button', { name: 'Add resource' }).click();
  await page.getByLabel('Resource title').fill('Workbook');
  await page.getByLabel('Resource URL (HTTPS)').fill('https://example.com/workbook');
  await page.getByRole('button', { name: 'Save lesson' }).click();
  const createdLesson = firstSection.locator('[data-lesson-id="lesson-created"]');
  await expect(createdLesson).toContainText('New lesson');
  await expect(createdLesson.getByRole('link', { name: 'Workbook' })).toHaveAttribute(
    'href',
    'https://example.com/workbook'
  );

  const existingLesson = firstSection.locator('[data-lesson-id="lesson-one"]');
  await existingLesson.getByRole('button', { name: 'Edit lesson' }).click();
  await page.getByLabel('Lesson title').fill('Updated welcome');
  await page.getByLabel('Resource title').fill('Updated handout');
  await page.getByRole('button', { name: 'Save lesson' }).click();
  await expect(existingLesson).toContainText('Updated welcome');
  await expect(existingLesson.getByRole('link', { name: 'Updated handout' })).toBeVisible();

  await existingLesson.getByRole('button', { name: 'Move lesson down' }).click();
  await expect.poll(() => state.calls.some((call) => (
    call.path.endsWith('/sections/section-one/lessons/order')
    && call.body.lessonIds.join(',') === 'lesson-created,lesson-one'
  ))).toBe(true);

  await createdLesson.getByRole('button', { name: 'Edit lesson' }).click();
  await page.getByRole('button', { name: 'Remove resource' }).click();
  await page.getByRole('button', { name: 'Save lesson' }).click();
  const savedLesson = state.sections[0].lessons.find((lesson) => lesson.id === 'lesson-created');
  expect(savedLesson.resources).toEqual([]);

  page.on('dialog', (dialog) => dialog.accept());
  await createdLesson.getByRole('button', { name: 'Delete item' }).click();
  await expect(createdLesson).toHaveCount(0);

  const secondSection = page.locator('[data-section-id="section-two"]');
  await secondSection.getByRole('button', { name: 'Delete section' }).click();
  await expect(secondSection).toHaveCount(0);
});

test('curriculum editor displays backend validation errors', async ({ page }) => {
  const state = await setupPage(page, 'organisation', { rejectSectionCreation: true });
  await page.goto(`/org/courses/${courseId}`);

  await page.getByRole('button', { name: 'Add section' }).click();
  await page.getByLabel('Section title').fill('Invalid section');
  await page.getByRole('button', { name: 'Save section' }).click();

  await expect.poll(() => state.calls.some((call) => (
    call.method === 'POST' && call.path.endsWith('/curriculum/sections')
  ))).toBe(true);
  await expect(
    page.getByRole('alert').getByText('Section title failed backend validation.', { exact: true })
  ).toBeVisible();
});

test('curriculum editor explains deletion conflicts and retains the lesson', async ({ page }) => {
  await setupPage(page, 'organisation', { blockLessonDelete: true });
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(`/org/courses/${courseId}`);

  const lesson = page.locator('[data-lesson-id="lesson-one"]');
  await lesson.getByRole('button', { name: 'Delete item' }).click();
  await expect(
    page.getByText('Cannot delete curriculum items while learner progress exists.', { exact: true })
  ).toBeVisible();
  await expect(lesson).toContainText('Welcome');
});

test('trainee accounts do not receive the curriculum editor or request its API', async ({ page }) => {
  const state = await setupPage(page, 'trainee');
  await page.goto(`/org/courses/${courseId}`);

  await expect(page.getByRole('heading', { name: 'Curriculum Test Course' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Course curriculum' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add section' })).toHaveCount(0);
  expect(state.calls.some((call) => call.path.includes(`${coursePath}/curriculum`))).toBe(false);
});
