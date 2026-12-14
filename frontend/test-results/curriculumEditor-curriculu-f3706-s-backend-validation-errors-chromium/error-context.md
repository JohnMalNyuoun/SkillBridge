# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: curriculumEditor.spec.js >> curriculum editor displays backend validation errors
- Location: tests\curriculumEditor.spec.js:280:1

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('alert')
Expected substring: "Section title failed backend validation."
Error: strict mode violation: getByRole('alert') resolved to 2 elements:
    1) <p role="alert" class="curriculum-editor__error">Section title failed backend validation.</p> aka getByText('Section title failed backend')
    2) <p role="alert" class="assessment-review__error">Not found.</p> aka getByText('Not found.')

Call log:
  - Expect "toContainText" getByRole('alert') with timeout 5000ms
  - waiting for getByRole('alert')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - generic [ref=e4]:
    - complementary "Workspace navigation" [ref=e5]:
      - generic [ref=e6]:
        - link "SkillBridge home" [ref=e7] [cursor=pointer]:
          - /url: /org/dashboard
          - generic [ref=e8]: SkillBridge
        - button "Collapse navigation" [ref=e9] [cursor=pointer]
      - generic [ref=e11]:
        - generic [aria-hidden] [ref=e12]: PU
        - generic [ref=e13]:
          - generic [ref=e14]: Playwright User
          - generic [ref=e15]: organisation
      - generic [ref=e16]: Workspace
      - navigation "Main navigation" [ref=e17]:
        - link "Dashboard" [ref=e18] [cursor=pointer]:
          - /url: /org/dashboard
        - link "Analytics" [ref=e26] [cursor=pointer]:
          - /url: /org/analytics
        - link "Courses" [ref=e32] [cursor=pointer]:
          - /url: /org/courses
        - link "Applications" [ref=e37] [cursor=pointer]:
          - /url: /org/applications
        - link "Learners" [ref=e44] [cursor=pointer]:
          - /url: /org/learners
        - link "Team" [ref=e52] [cursor=pointer]:
          - /url: /org/team
        - link "Impact" [ref=e60] [cursor=pointer]:
          - /url: /org/impact
        - link "Attendance" [ref=e66] [cursor=pointer]:
          - /url: /org/attendance
        - link "Certificates" [ref=e73] [cursor=pointer]:
          - /url: /org/certificates
        - link "Group Chats" [ref=e78] [cursor=pointer]:
          - /url: /org/group-chats
        - link "Notifications" [ref=e84] [cursor=pointer]:
          - /url: /org/notifications
        - link "Help & Support" [ref=e90] [cursor=pointer]:
          - /url: /help
      - link "Account settings" [ref=e97] [cursor=pointer]:
        - /url: /org/settings
    - banner [ref=e103]:
      - generic [ref=e104]:
        - generic [ref=e105]: Courses
        - generic [ref=e106]: organisation workspace
      - generic [ref=e107]:
        - link "Notifications" [ref=e108] [cursor=pointer]:
          - /url: /org/notifications
        - button "Playwright User, account menu" [ref=e113] [cursor=pointer]:
          - generic [aria-hidden] [ref=e114]: PU
          - generic [ref=e115]: Playwright User
  - generic [ref=e118]:
    - button "Back to Courses" [ref=e119] [cursor=pointer]
    - heading "Course Details" [level=1] [ref=e120]
    - paragraph [ref=e121]: View all details of your posted course.
  - generic [ref=e123]:
    - generic [ref=e124]:
      - heading "Curriculum Test Course" [level=2] [ref=e125]
      - generic [ref=e126]:
        - button "Share" [ref=e128] [cursor=pointer]
        - generic [ref=e132]: draft
    - paragraph [ref=e133]: A course used for curriculum editor tests.
    - generic [ref=e134]:
      - generic [ref=e135]:
        - generic [ref=e136]: Category
        - generic [ref=e137]: Technology
      - generic [ref=e138]:
        - generic [ref=e139]: Target Audience
        - generic [ref=e140]: youth
      - generic [ref=e141]:
        - generic [ref=e142]: Gender
        - generic [ref=e143]: all
      - generic [ref=e144]:
        - generic [ref=e145]: Delivery Mode
        - generic [ref=e146]: online
      - generic [ref=e147]:
        - generic [ref=e148]: Location
        - generic [ref=e149]: Remote
      - generic [ref=e150]:
        - generic [ref=e151]: Total Slots
        - generic [ref=e152]: "20"
      - generic [ref=e153]:
        - generic [ref=e154]: Filled Slots
        - generic [ref=e155]: "0"
      - generic [ref=e156]:
        - generic [ref=e157]: Start Date
        - generic [ref=e158]: N/A
      - generic [ref=e159]:
        - generic [ref=e160]: End Date
        - generic [ref=e161]: N/A
      - generic [ref=e162]:
        - generic [ref=e163]: Deadline
        - generic [ref=e164]: N/A
    - region [ref=e165]:
      - generic [ref=e166]:
        - generic [ref=e167]:
          - heading "Course curriculum" [level=2] [ref=e168]
          - paragraph [ref=e169]: Organise sections, lessons, videos and learning resources.
          - status [ref=e170]: Save failed
        - button "Add section" [ref=e171] [cursor=pointer]
      - alert [ref=e172]: Section title failed backend validation.
      - generic [ref=e173]:
        - heading "New section" [level=3] [ref=e174]
        - generic [ref=e175]:
          - text: Section title
          - textbox "Section title" [ref=e176]: Invalid section
        - generic [ref=e177]:
          - text: Section description
          - textbox "Section description" [ref=e178]
        - generic [ref=e179]:
          - button "Save section" [ref=e180] [cursor=pointer]
          - button "Cancel" [ref=e181] [cursor=pointer]
      - list [ref=e182]:
        - listitem [ref=e183]:
          - group [ref=e184]:
            - generic "Getting started 1 content item(s) Hide" [ref=e185] [cursor=pointer]:
              - generic [ref=e186]: Getting started
              - generic [ref=e187]: 1 content item(s)
              - text: Hide
            - paragraph [ref=e188]: Start here.
            - generic [ref=e189]:
              - button "Edit section" [ref=e190] [cursor=pointer]
              - button "Delete section" [ref=e191] [cursor=pointer]
              - button "Move section up" [disabled] [ref=e192]: Move up
              - button "Move section down" [ref=e193] [cursor=pointer]: Move down
            - list [ref=e194]:
              - listitem [ref=e195]:
                - generic [ref=e196]:
                  - strong [ref=e197]: 📖 Welcome
                  - generic [ref=e198]: Lesson · 1
                - paragraph [ref=e199]: Introduction.
                - paragraph [ref=e200]:
                  - link "Open video" [ref=e201] [cursor=pointer]:
                    - /url: https://example.com/welcome
                - list [ref=e202]:
                  - listitem [ref=e203]:
                    - link "Handout" [ref=e204] [cursor=pointer]:
                      - /url: https://example.com/handout
                - group [ref=e205]:
                  - generic "Preview itemShow" [ref=e206]
                - generic [ref=e207]:
                  - button "Edit lesson" [ref=e208] [cursor=pointer]
                  - button "Duplicate" [ref=e209] [cursor=pointer]
                  - button "Delete item" [ref=e210] [cursor=pointer]
                  - button "Move lesson up" [disabled] [ref=e211]: Move up
                  - button "Move lesson down" [disabled] [ref=e212]: Move down
                  - generic [ref=e213]:
                    - text: Move to module
                    - combobox "Move to module" [ref=e214]:
                      - option "Select module" [selected]
                      - option "Next steps"
            - button "+ Add Content" [ref=e216] [cursor=pointer]
        - listitem [ref=e217]:
          - group [ref=e218]:
            - generic "Next steps 0 content item(s) Hide" [ref=e219] [cursor=pointer]:
              - generic [ref=e220]: Next steps
              - generic [ref=e221]: 0 content item(s)
              - text: Hide
            - generic [ref=e222]:
              - button "Edit section" [ref=e223] [cursor=pointer]
              - button "Delete section" [ref=e224] [cursor=pointer]
              - button "Move section up" [ref=e225] [cursor=pointer]: Move up
              - button "Move section down" [disabled] [ref=e226]: Move down
            - paragraph [ref=e227]: No content items in this module yet.
            - button "+ Add Content" [ref=e229] [cursor=pointer]
    - region [ref=e230]:
      - generic [ref=e231]:
        - generic [ref=e232]:
          - heading "Assessment submissions" [level=2] [ref=e233]
          - paragraph [ref=e234]: Review learner responses and grade assignments that require manual review.
        - button "Refresh" [ref=e235] [cursor=pointer]
      - alert [ref=e236]: Not found.
      - paragraph [ref=e237]: No assessment submissions yet.
    - generic [ref=e238]:
      - link "Back" [ref=e239] [cursor=pointer]:
        - /url: /org/courses
      - link "Edit Course" [ref=e240] [cursor=pointer]:
        - /url: /org/courses/curriculum-course/edit
```

# Test source

```ts
  188 |         });
  189 |         return;
  190 |       }
  191 |       if (method === 'DELETE') {
  192 |         section.lessons = section.lessons.filter((item) => item.id !== lesson.id);
  193 |         await respond(route, 200, { success: true, data: section.lessons });
  194 |         return;
  195 |       }
  196 |     }
  197 | 
  198 |     await respond(route, 404, { success: false, message: 'Not found.' });
  199 |   });
  200 | 
  201 |   return state;
  202 | };
  203 | 
  204 | test('organisation curriculum editor loads and manages sections, lessons, resources, and order', async ({ page }) => {
  205 |   const state = await setupPage(page);
  206 |   await page.goto(`/org/courses/${courseId}`);
  207 | 
  208 |   await expect(page.getByRole('heading', { name: 'Curriculum Test Course' })).toBeVisible();
  209 |   await expect(page.getByRole('heading', { name: 'Course curriculum' })).toBeVisible();
  210 |   await expect(page.getByText('Getting started')).toBeVisible();
  211 |   await expect(page.getByText('Welcome')).toBeVisible();
  212 |   await expect(page.getByRole('link', { name: 'Handout' })).toHaveAttribute(
  213 |     'href',
  214 |     'https://example.com/handout'
  215 |   );
  216 | 
  217 |   await page.getByRole('button', { name: 'Add section' }).click();
  218 |   await page.getByLabel('Section title').fill('New section');
  219 |   await page.getByLabel('Section description').fill('A new section description.');
  220 |   await page.getByRole('button', { name: 'Save section' }).click();
  221 | 
  222 |   const createdSection = page.locator('[data-section-id="section-created"]');
  223 |   await expect(createdSection).toContainText('New section');
  224 |   await createdSection.getByRole('button', { name: 'Move section up' }).click();
  225 |   await expect.poll(() => state.calls.some((call) => (
  226 |     call.path.endsWith('/curriculum/sections/order')
  227 |     && call.body.sectionIds.join(',') === 'section-one,section-created,section-two'
  228 |   ))).toBe(true);
  229 | 
  230 |   await createdSection.getByRole('button', { name: 'Edit section' }).click();
  231 |   await page.getByLabel('Section title').fill('Updated section');
  232 |   await page.getByRole('button', { name: 'Save section' }).click();
  233 |   await expect(createdSection).toContainText('Updated section');
  234 | 
  235 |   const firstSection = page.locator('[data-section-id="section-one"]');
  236 |   await firstSection.getByRole('button', { name: 'Add lesson' }).click();
  237 |   await page.getByLabel('Lesson title').fill('New lesson');
  238 |   await page.getByLabel('Lesson description').fill('Lesson details.');
  239 |   await page.getByLabel('Video URL (HTTPS)').fill('https://example.com/new-video');
  240 |   await page.getByRole('button', { name: 'Add resource' }).click();
  241 |   await page.getByLabel('Resource title').fill('Workbook');
  242 |   await page.getByLabel('Resource URL (HTTPS)').fill('https://example.com/workbook');
  243 |   await page.getByRole('button', { name: 'Save lesson' }).click();
  244 |   const createdLesson = firstSection.locator('[data-lesson-id="lesson-created"]');
  245 |   await expect(createdLesson).toContainText('New lesson');
  246 |   await expect(createdLesson.getByRole('link', { name: 'Workbook' })).toHaveAttribute(
  247 |     'href',
  248 |     'https://example.com/workbook'
  249 |   );
  250 | 
  251 |   const existingLesson = firstSection.locator('[data-lesson-id="lesson-one"]');
  252 |   await existingLesson.getByRole('button', { name: 'Edit lesson' }).click();
  253 |   await page.getByLabel('Lesson title').fill('Updated welcome');
  254 |   await page.getByLabel('Resource title').fill('Updated handout');
  255 |   await page.getByRole('button', { name: 'Save lesson' }).click();
  256 |   await expect(existingLesson).toContainText('Updated welcome');
  257 |   await expect(existingLesson.getByRole('link', { name: 'Updated handout' })).toBeVisible();
  258 | 
  259 |   await existingLesson.getByRole('button', { name: 'Move lesson down' }).click();
  260 |   await expect.poll(() => state.calls.some((call) => (
  261 |     call.path.endsWith('/sections/section-one/lessons/order')
  262 |     && call.body.lessonIds.join(',') === 'lesson-created,lesson-one'
  263 |   ))).toBe(true);
  264 | 
  265 |   await createdLesson.getByRole('button', { name: 'Edit lesson' }).click();
  266 |   await page.getByRole('button', { name: 'Remove resource' }).click();
  267 |   await page.getByRole('button', { name: 'Save lesson' }).click();
  268 |   const savedLesson = state.sections[0].lessons.find((lesson) => lesson.id === 'lesson-created');
  269 |   expect(savedLesson.resources).toEqual([]);
  270 | 
  271 |   page.on('dialog', (dialog) => dialog.accept());
  272 |   await createdLesson.getByRole('button', { name: 'Delete lesson' }).click();
  273 |   await expect(createdLesson).toHaveCount(0);
  274 | 
  275 |   const secondSection = page.locator('[data-section-id="section-two"]');
  276 |   await secondSection.getByRole('button', { name: 'Delete section' }).click();
  277 |   await expect(secondSection).toHaveCount(0);
  278 | });
  279 | 
  280 | test('curriculum editor displays backend validation errors', async ({ page }) => {
  281 |   await setupPage(page, 'organisation', { rejectSectionCreation: true });
  282 |   await page.goto(`/org/courses/${courseId}`);
  283 | 
  284 |   await page.getByRole('button', { name: 'Add section' }).click();
  285 |   await page.getByLabel('Section title').fill('Invalid section');
  286 |   await page.getByRole('button', { name: 'Save section' }).click();
  287 | 
> 288 |   await expect(page.getByRole('alert')).toContainText(
      |                                         ^ Error: expect(locator).toContainText(expected) failed
  289 |     'Section title failed backend validation.'
  290 |   );
  291 | });
  292 | 
  293 | test('curriculum editor explains deletion conflicts and retains the lesson', async ({ page }) => {
  294 |   await setupPage(page, 'organisation', { blockLessonDelete: true });
  295 |   page.on('dialog', (dialog) => dialog.accept());
  296 |   await page.goto(`/org/courses/${courseId}`);
  297 | 
  298 |   const lesson = page.locator('[data-lesson-id="lesson-one"]');
  299 |   await lesson.getByRole('button', { name: 'Delete lesson' }).click();
  300 |   await expect(page.getByRole('alert')).toContainText(
  301 |     'Cannot delete curriculum items while learner progress exists.'
  302 |   );
  303 |   await expect(lesson).toContainText('Welcome');
  304 | });
  305 | 
  306 | test('trainee accounts do not receive the curriculum editor or request its API', async ({ page }) => {
  307 |   const state = await setupPage(page, 'trainee');
  308 |   await page.goto(`/org/courses/${courseId}`);
  309 | 
  310 |   await expect(page.getByRole('heading', { name: 'Curriculum Test Course' })).toBeVisible();
  311 |   await expect(page.getByRole('heading', { name: 'Course curriculum' })).toHaveCount(0);
  312 |   await expect(page.getByRole('button', { name: 'Add section' })).toHaveCount(0);
  313 |   expect(state.calls.some((call) => call.path.includes(`${coursePath}/curriculum`))).toBe(false);
  314 | });
  315 | 
```