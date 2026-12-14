# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: learningPlatform.spec.js >> landing page avoids fabricated impact metrics and explains learning availability
- Location: tests\learningPlatform.spec.js:94:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: 'Course content and opportunities, in one place' })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: 'Course content and opportunities, in one place' }) with timeout 5000ms
  - waiting for getByRole('heading', { name: 'Course content and opportunities, in one place' })

```

```yaml
- banner:
  - navigation "Main navigation":
    - link "SkillBridge home":
      - /url: /
      - text: SkillBridge
    - link "Learning formats":
      - /url: /learning-formats
    - link "Updates":
      - /url: /updates
    - link "About":
      - /url: /about
    - link "Help":
      - /url: /help
    - link "Sign in":
      - /url: /login
    - link "Join SkillBridge":
      - /url: /register
- main:
  - paragraph: A bridge to what comes next
  - heading "Your next step starts here." [level=1]
  - paragraph: Discover learning opportunities, develop practical skills, and connect with organisations through one platform built to support youth in Kakuma and beyond.
  - link "Explore opportunities":
    - /url: /catalogue
  - link "Get to know us":
    - /url: /about
  - text: Built for youth in Kakuma and host communities
  - strong: Make room for your next chapter
  - text: Learning starts with a first step.
  - region "A platform with room to grow":
    - paragraph: Explore SkillBridge
    - heading "A platform with room to grow" [level=2]
    - paragraph: Start with what you need today. Find learning, follow what is new, or connect your organisation with the community.
    - article:
      - link "Explore courses":
        - /url: /catalogue
        - img "Learner following an online lesson on a computer"
        - text: "01"
      - paragraph: LEARN
      - heading "Find a course that moves you forward" [level=3]
      - paragraph: Explore course listings and learning pathways shared by participating organisations.
      - link "Explore courses":
        - /url: /catalogue
    - article:
      - link "Read the latest":
        - /url: /updates
        - img "A teacher leading a lesson in a classroom"
        - text: "02"
      - paragraph: DISCOVER
      - heading "See what is happening on SkillBridge" [level=3]
      - paragraph: Catch up on platform news, new features, and community updates.
      - link "Read the latest":
        - /url: /updates
    - article:
      - link "Join as an organisation":
        - /url: /org/register
        - img "An educator standing in a classroom"
        - text: "03"
      - paragraph: PARTNER
      - heading "Bring your organisation closer to talent" [level=3]
      - paragraph: Share learning programmes and opportunities with youth through one workspace.
      - link "Join as an organisation":
        - /url: /org/register
  - region "From finding an opportunity to following your progress.":
    - img "A learner studying online with a laptop"
    - text: A place to begin
    - paragraph: Your journey, your pace
    - heading "From finding an opportunity to following your progress." [level=2]
    - paragraph: SkillBridge brings course listings and opportunities shared by participating organisations into one place. Create an account to apply and keep track of your application updates.
    - list:
      - listitem:
        - text: "01"
        - strong: Explore
        - text: Browse courses and opportunities.
      - listitem:
        - text: "02"
        - strong: Apply
        - text: Send your application through the platform.
      - listitem:
        - text: "03"
        - strong: Keep moving
        - text: Follow your application status in your account.
    - link "Browse the course catalogue":
      - /url: /catalogue
  - region "Different journeys. One place to connect.":
    - paragraph: Made for shared progress
    - heading "Different journeys. One place to connect." [level=2]
    - paragraph: SkillBridge helps young people discover what is available and gives organisations a place to share programmes and manage applications.
    - article:
      - paragraph: For youth
      - heading "Make your next move" [level=3]
      - paragraph: Find learning opportunities, apply, and follow your progress from your account.
      - link "Create a youth account":
        - /url: /register
    - article:
      - paragraph: For organisations
      - heading "Share what you offer" [level=3]
      - paragraph: Publish course listings, connect with applicants, and manage your programmes.
      - link "Register your organisation":
        - /url: /org/register
  - paragraph: Your future is not one-size-fits-all
  - heading "Find the opportunity that feels right for you." [level=2]
  - link "Start exploring":
    - /url: /catalogue
- contentinfo:
  - link "SkillBridge home":
    - /url: /
    - text: SkillBridge
  - paragraph: Connecting youth with learning and opportunity.
  - group "Social media placeholders":
    - strong: Follow us
    - text: Facebook Instagram YouTube X
  - link "Courses":
    - /url: /catalogue
  - link "Updates":
    - /url: /updates
  - link "About":
    - /url: /about
  - link "Help":
    - /url: /help
  - link "Contact":
    - /url: /contact
  - link "For organisations":
    - /url: /org/register
  - text: © 2026 SkillBridge
  - link "Privacy":
    - /url: /privacy
  - link "Terms":
    - /url: /terms
  - link "Sign in":
    - /url: /login
```

# Test source

```ts
  1   | import { expect, test } from '@playwright/test';
  2   | 
  3   | const respond = (route, body, status = 200) => route.fulfill({
  4   |   status,
  5   |   contentType: 'application/json',
  6   |   body: JSON.stringify(body)
  7   | });
  8   | 
  9   | const authenticateAs = async (page, role, id = `test-${role}`) => {
  10  |   await page.addInitScript(({ userRole, userId }) => {
  11  |     sessionStorage.setItem('token', 'playwright-token');
  12  |     sessionStorage.setItem('user', JSON.stringify({
  13  |       _id: userId,
  14  |       id: userId,
  15  |       name: 'Playwright User',
  16  |       role: userRole
  17  |     }));
  18  |   }, { userRole: role, userId: id });
  19  | };
  20  | 
  21  | test('public catalogue and information routes load published course API content', async ({ page }) => {
  22  |   let requestedLevel = '';
  23  |   await page.route('https://example.org/course-cover.svg', async (route) => {
  24  |     await route.fulfill({
  25  |       status: 200,
  26  |       contentType: 'image/svg+xml',
  27  |       body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#dcebe4"/></svg>'
  28  |     });
  29  |   });
  30  |   await page.route('**/api/public/courses**', async (route) => {
  31  |     requestedLevel = new URL(route.request().url()).searchParams.get('difficultyLevel') || '';
  32  |     await respond(route, {
  33  |       success: true,
  34  |       data: {
  35  |         courses: [{
  36  |           _id: 'live-course',
  37  |           title: 'Live Digital Skills',
  38  |           description: 'A published course with a practical introduction to digital skills. Learners will work through guided examples, explore accessible tools, and practice key techniques that can be used in everyday work.',
  39  |           category: 'technology',
  40  |           difficultyLevel: 'beginner',
  41  |           estimatedDuration: { value: 8, unit: 'weeks' },
  42  |           deliveryMode: 'online',
  43  |           location: 'Kakuma',
  44  |           totalSlots: 20,
  45  |           filledSlots: 3,
  46  |           coverImage: 'https://example.org/course-cover.svg',
  47  |           applicationDeadline: '2099-01-01T00:00:00.000Z',
  48  |           organisation: { name: 'Community Organisation' }
  49  |         }],
  50  |         pagination: { page: 1, limit: 12, total: 1, pageCount: 1 }
  51  |       }
  52  |     });
  53  |   });
  54  |   await page.goto('/catalogue');
  55  | 
  56  |   await expect(page.getByRole('heading', { name: 'Explore Courses' })).toBeVisible();
  57  |   await expect(page.getByRole('heading', { name: 'Live Digital Skills' })).toBeVisible();
  58  |   await expect(page.locator('.published-course-rating__empty')).toBeVisible();
  59  |   await expect(page.getByRole('link', { name: /view course/i }).first()).toBeVisible();
  60  | 
  61  |   const grid = page.locator('.published-course-grid');
  62  |   const courseCard = grid.locator('.published-course-card').first();
  63  |   await expect(courseCard).toContainText('Beginner');
  64  |   await expect(courseCard).toContainText('8 weeks');
  65  |   await expect(courseCard.locator('.published-course-card__description')).toHaveCSS('-webkit-line-clamp', '3');
  66  |   await expect(courseCard.locator('.published-course-card__cover img')).toHaveCSS('object-fit', 'contain');
  67  |   const cardBody = courseCard.locator('.published-course-card__body');
  68  |   for (const [width, columns] of [[1280, 3], [1100, 3], [800, 2], [400, 1]]) {
  69  |     await page.setViewportSize({ width, height: 900 });
  70  |     await expect.poll(() => grid.evaluate((element) => (
  71  |       getComputedStyle(element).gridTemplateColumns.split(' ').length
  72  |     ))).toBe(columns);
  73  |     await expect.poll(() => courseCard.evaluate((element) => {
  74  |       const { width: cardWidth, height: cardHeight } = element.getBoundingClientRect();
  75  |       return Math.abs(cardWidth - cardHeight);
  76  |     })).toBeLessThan(2);
  77  |     await expect.poll(() => cardBody.evaluate((element) => (
  78  |       element.scrollHeight - element.clientHeight
  79  |     ))).toBeLessThan(3);
  80  |     if (width === 1280) {
  81  |       await expect.poll(() => courseCard.evaluate((element) => (
  82  |         element.getBoundingClientRect().width
  83  |       ))).toBeGreaterThan(320);
  84  |     }
  85  |   }
  86  | 
  87  |   await page.getByLabel('Course level').selectOption('beginner');
  88  |   await expect.poll(() => requestedLevel).toBe('beginner');
  89  | 
  90  |   await page.goto('/privacy');
  91  |   await expect(page.getByRole('heading', { name: 'Privacy policy publication pending' })).toBeVisible();
  92  | });
  93  | 
  94  | test('landing page avoids fabricated impact metrics and explains learning availability', async ({ page }) => {
  95  |   await page.goto('/');
  96  | 
> 97  |   await expect(page.getByRole('heading', { name: 'Course content and opportunities, in one place' })).toBeVisible();
      |                                                                                                       ^ Error: expect(locator).toBeVisible() failed
  98  |   await expect(page.getByText(/organisations can schedule physical, online, and hybrid sessions/i)).toBeVisible();
  99  |   await expect(page.getByText('1,247')).toHaveCount(0);
  100 |   await expect(page.getByText('87%')).toHaveCount(0);
  101 | });
  102 | 
  103 | test('workspace navigation adapts across target widths without horizontal overflow', async ({ page }) => {
  104 |   await authenticateAs(page, 'youth');
  105 |   await page.route('**/api/**', async (route) => {
  106 |     await respond(route, { success: true, data: [] });
  107 |   });
  108 | 
  109 |   for (const width of [360, 390, 768, 1024, 1440]) {
  110 |     await page.setViewportSize({ width, height: 900 });
  111 |     await page.goto('/my-courses');
  112 | 
  113 |     await expect(page.getByRole('link', { name: 'My Courses' }).first()).toBeVisible();
  114 |     const hasHorizontalOverflow = await page.evaluate(
  115 |       () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  116 |     );
  117 |     expect(hasHorizontalOverflow, `horizontal overflow at ${width}px`).toBe(false);
  118 |   }
  119 | });
  120 | 
  121 | test('accepted learner classroom reads saved progress without sending a mutation', async ({ page }) => {
  122 |   await authenticateAs(page, 'youth');
  123 |   const classroomMethods = [];
  124 |   await page.route('**/api/**', async (route) => {
  125 |     const request = route.request();
  126 |     const pathname = new URL(request.url()).pathname;
  127 |     if (pathname.endsWith('/youth/courses/course-123/classroom')) {
  128 |       classroomMethods.push(request.method());
  129 |       await respond(route, {
  130 |         success: true,
  131 |         data: {
  132 |           course: {
  133 |             _id: 'course-123',
  134 |             title: 'Digital Skills',
  135 |             description: 'Learn core digital skills.',
  136 |             curriculum: [{
  137 |               id: 'section-1',
  138 |               order: 0,
  139 |               title: 'Getting started',
  140 |               description: 'The basics.',
  141 |               lessons: [{
  142 |                 id: 'lesson-1',
  143 |                 order: 0,
  144 |                 title: 'Welcome lesson',
  145 |                 description: 'An introduction.',
  146 |                 videoUrl: 'https://example.com/welcome',
  147 |                 resources: [{ title: 'Lesson notes', url: 'https://example.com/notes' }]
  148 |               }]
  149 |             }]
  150 |           },
  151 |           learningProgress: {
  152 |             completedLessons: [{ lessonId: 'lesson-1', completedAt: '2026-01-01T00:00:00.000Z' }],
  153 |             updatedAt: '2026-01-01T00:00:00.000Z'
  154 |           }
  155 |         }
  156 |       });
  157 |       return;
  158 |     }
  159 |     await respond(route, { success: true, data: [] });
  160 |   });
  161 | 
  162 |   await page.goto('/courses/course-123/classroom');
  163 | 
  164 |   await expect(page.getByRole('heading', { name: 'Digital Skills' })).toBeVisible();
  165 |   await expect(page.getByRole('heading', { name: 'Welcome lesson' })).toBeVisible();
  166 |   await expect(page.getByRole('link', { name: 'Lesson notes' })).toBeVisible();
  167 |   await expect(page.getByText('Completion saved')).toBeVisible();
  168 |   await expect(page.getByRole('button', { name: 'Completed' })).toBeDisabled();
  169 |   expect(classroomMethods).toEqual(['GET']);
  170 | });
  171 | 
  172 | test('My Courses uses accepted Applications as the only classroom entry authority', async ({ page }) => {
  173 |   await authenticateAs(page, 'youth');
  174 |   await page.route('**/api/**', async (route) => {
  175 |     const pathname = new URL(route.request().url()).pathname;
  176 |     if (pathname.endsWith('/youth/applications')) {
  177 |       await respond(route, {
  178 |         success: true,
  179 |         data: [
  180 |           {
  181 |             status: 'accepted',
  182 |             completionStatus: 'enrolled',
  183 |             course: { _id: 'accepted-course', title: 'Accepted course' },
  184 |             organisation: { name: 'Training organisation' }
  185 |           },
  186 |           {
  187 |             status: 'submitted',
  188 |             completionStatus: 'enrolled',
  189 |             course: { _id: 'submitted-course', title: 'Submitted course' }
  190 |           }
  191 |         ]
  192 |       });
  193 |       return;
  194 |     }
  195 |     await respond(route, { success: true, data: [] });
  196 |   });
  197 | 
```