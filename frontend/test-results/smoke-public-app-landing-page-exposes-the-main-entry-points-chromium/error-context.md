# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: smoke.spec.js >> public app >> landing page exposes the main entry points
- Location: tests\smoke.spec.js:173:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('link', { name: 'SkillBridge home' })
Expected: visible
Error: strict mode violation: getByRole('link', { name: 'SkillBridge home' }) resolved to 2 elements:
    1) <a href="/" data-discover="true" class="landing-brand" aria-label="SkillBridge home">…</a> aka getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'SkillBridge home' })
    2) <a href="/" data-discover="true" class="landing-brand" aria-label="SkillBridge home">…</a> aka getByRole('contentinfo').getByRole('link', { name: 'SkillBridge home' })

Call log:
  - Expect "toBeVisible" getByRole('link', { name: 'SkillBridge home' }) with timeout 5000ms
  - waiting for getByRole('link', { name: 'SkillBridge home' })

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - navigation "Main navigation" [ref=e5]:
      - link "SkillBridge home" [ref=e6] [cursor=pointer]:
        - /url: /
        - generic [ref=e7]: SkillBridge
      - generic [ref=e8]:
        - link "Learning formats" [ref=e9] [cursor=pointer]:
          - /url: /learning-formats
        - link "Updates" [ref=e10] [cursor=pointer]:
          - /url: /updates
        - link "About" [ref=e11] [cursor=pointer]:
          - /url: /about
        - link "Help" [ref=e12] [cursor=pointer]:
          - /url: /help
        - link "Sign in" [ref=e13] [cursor=pointer]:
          - /url: /login
        - link "Join SkillBridge" [ref=e14] [cursor=pointer]:
          - /url: /register
  - main [ref=e15]:
    - generic [ref=e16]:
      - generic [ref=e17]:
        - paragraph [ref=e18]: A bridge to what comes next
        - heading "Your next step starts here." [level=1] [ref=e20]: Your next stepstarts here.
        - paragraph [ref=e21]: Discover learning opportunities, develop practical skills, and connect with organisations through one platform built to support youth in Kakuma and beyond.
        - generic [ref=e22]:
          - link "Explore opportunities" [ref=e23] [cursor=pointer]:
            - /url: /catalogue
          - link "Get to know us" [ref=e24] [cursor=pointer]:
            - /url: /about
        - generic [ref=e25]: Built for youth in Kakuma and host communities
      - generic:
        - generic:
          - generic [aria-hidden]: "01"
          - generic:
            - strong: Make room for your next chapter
            - generic: Learning starts with a first step.
    - region [ref=e26]:
      - generic [ref=e27]:
        - generic [ref=e28]:
          - paragraph [ref=e29]: Explore SkillBridge
          - heading "A platform with room to grow" [level=2] [ref=e30]
        - paragraph [ref=e31]: Start with what you need today. Find learning, follow what is new, or connect your organisation with the community.
      - generic [ref=e32]:
        - article [ref=e33]:
          - link "Explore courses" [ref=e34] [cursor=pointer]:
            - /url: /catalogue
            - img "Learner following an online lesson on a computer" [ref=e35]
            - generic [ref=e36]: "01"
          - generic [ref=e37]:
            - paragraph [ref=e38]: LEARN
            - heading "Find a course that moves you forward" [level=3] [ref=e39]
            - paragraph [ref=e40]: Explore course listings and learning pathways shared by participating organisations.
            - link "Explore courses" [ref=e41] [cursor=pointer]:
              - /url: /catalogue
        - article [ref=e42]:
          - link "Read the latest" [ref=e43] [cursor=pointer]:
            - /url: /updates
            - img "A teacher leading a lesson in a classroom" [ref=e44]
            - generic [ref=e45]: "02"
          - generic [ref=e46]:
            - paragraph [ref=e47]: DISCOVER
            - heading "See what is happening on SkillBridge" [level=3] [ref=e48]
            - paragraph [ref=e49]: Catch up on platform news, new features, and community updates.
            - link "Read the latest" [ref=e50] [cursor=pointer]:
              - /url: /updates
        - article [ref=e51]:
          - link "Join as an organisation" [ref=e52] [cursor=pointer]:
            - /url: /org/register
            - img "An educator standing in a classroom" [ref=e53]
            - generic [ref=e54]: "03"
          - generic [ref=e55]:
            - paragraph [ref=e56]: PARTNER
            - heading "Bring your organisation closer to talent" [level=3] [ref=e57]
            - paragraph [ref=e58]: Share learning programmes and opportunities with youth through one workspace.
            - link "Join as an organisation" [ref=e59] [cursor=pointer]:
              - /url: /org/register
    - region [ref=e60]:
      - generic [ref=e61]:
        - img "A learner studying online with a laptop" [ref=e62]
        - generic [ref=e63]: A place to begin
      - generic [ref=e64]:
        - paragraph [ref=e65]: Your journey, your pace
        - heading "From finding an opportunity to following your progress." [level=2] [ref=e66]
        - paragraph [ref=e67]: SkillBridge brings course listings and opportunities shared by participating organisations into one place. Create an account to apply and keep track of your application updates.
        - list [ref=e68]:
          - listitem [ref=e69]:
            - generic [ref=e70]: "01"
            - generic [ref=e71]:
              - strong [ref=e72]: Explore
              - generic [ref=e73]: Browse courses and opportunities.
          - listitem [ref=e74]:
            - generic [ref=e75]: "02"
            - generic [ref=e76]:
              - strong [ref=e77]: Apply
              - generic [ref=e78]: Send your application through the platform.
          - listitem [ref=e79]:
            - generic [ref=e80]: "03"
            - generic [ref=e81]:
              - strong [ref=e82]: Keep moving
              - generic [ref=e83]: Follow your application status in your account.
        - link "Browse the course catalogue" [ref=e84] [cursor=pointer]:
          - /url: /catalogue
    - region [ref=e85]:
      - generic [ref=e86]:
        - paragraph [ref=e87]: Made for shared progress
        - heading "Different journeys. One place to connect." [level=2] [ref=e88]
        - paragraph [ref=e89]: SkillBridge helps young people discover what is available and gives organisations a place to share programmes and manage applications.
      - generic [ref=e90]:
        - article [ref=e91]:
          - generic [aria-hidden] [ref=e92]: "Y"
          - paragraph [ref=e93]: For youth
          - heading "Make your next move" [level=3] [ref=e94]
          - paragraph [ref=e95]: Find learning opportunities, apply, and follow your progress from your account.
          - link "Create a youth account" [ref=e96] [cursor=pointer]:
            - /url: /register
        - article [ref=e97]:
          - generic [aria-hidden] [ref=e98]: P
          - paragraph [ref=e99]: For organisations
          - heading "Share what you offer" [level=3] [ref=e100]
          - paragraph [ref=e101]: Publish course listings, connect with applicants, and manage your programmes.
          - link "Register your organisation" [ref=e102] [cursor=pointer]:
            - /url: /org/register
    - generic [ref=e103]:
      - generic [ref=e104]:
        - paragraph [ref=e105]: Your future is not one-size-fits-all
        - heading "Find the opportunity that feels right for you." [level=2] [ref=e106]
      - link "Start exploring" [ref=e107] [cursor=pointer]:
        - /url: /catalogue
  - contentinfo [ref=e108]:
    - generic [ref=e109]:
      - generic [ref=e110]:
        - link "SkillBridge home" [ref=e111] [cursor=pointer]:
          - /url: /
          - generic [ref=e112]: SkillBridge
        - paragraph [ref=e113]: Connecting youth with learning and opportunity.
        - group "Social media placeholders" [ref=e114]:
          - strong [ref=e115]: Follow us
          - generic [ref=e116]:
            - generic [ref=e117]: Facebook
            - generic [ref=e120]: Instagram
            - generic [ref=e125]: YouTube
            - generic [ref=e129]: X
      - generic "Footer navigation" [ref=e132]:
        - link "Courses" [ref=e133] [cursor=pointer]:
          - /url: /catalogue
        - link "Updates" [ref=e134] [cursor=pointer]:
          - /url: /updates
        - link "About" [ref=e135] [cursor=pointer]:
          - /url: /about
        - link "Help" [ref=e136] [cursor=pointer]:
          - /url: /help
        - link "Contact" [ref=e137] [cursor=pointer]:
          - /url: /contact
        - link "For organisations" [ref=e138] [cursor=pointer]:
          - /url: /org/register
    - generic [ref=e139]:
      - generic [ref=e140]: © 2026 SkillBridge
      - generic [ref=e141]:
        - link "Privacy" [ref=e142] [cursor=pointer]:
          - /url: /privacy
        - link "Terms" [ref=e143] [cursor=pointer]:
          - /url: /terms
        - link "Sign in" [ref=e144] [cursor=pointer]:
          - /url: /login
```

# Test source

```ts
  104 | 
  105 |     await route.fulfill({
  106 |       status: 200,
  107 |       contentType: "application/json",
  108 |       body: JSON.stringify({ data }),
  109 |     });
  110 |   });
  111 | };
  112 | 
  113 | test.describe("public app", () => {
  114 |   test("public catalogue loads live API courses and course details", async ({ page }) => {
  115 |     await page.route("**/api/public/courses**", async (route) => {
  116 |       const url = new URL(route.request().url());
  117 |       if (url.pathname.endsWith("/public/courses/live-course")) {
  118 |         await route.fulfill({
  119 |           status: 200,
  120 |           contentType: "application/json",
  121 |           body: JSON.stringify({
  122 |             data: {
  123 |               _id: "live-course",
  124 |               title: "Digital Skills",
  125 |               description: "Build practical digital skills.",
  126 |               category: "technology",
  127 |               deliveryMode: "online",
  128 |               location: "Online",
  129 |               applicationDeadline: "2099-01-01T00:00:00.000Z",
  130 |               totalSlots: 20,
  131 |               filledSlots: 3,
  132 |               organisation: { name: "Verified Test Organisation" },
  133 |               applicationQuestions: [],
  134 |               curriculum: [],
  135 |             },
  136 |           }),
  137 |         });
  138 |         return;
  139 |       }
  140 |       await route.fulfill({
  141 |         status: 200,
  142 |         contentType: "application/json",
  143 |         body: JSON.stringify({
  144 |           data: {
  145 |             courses: [{
  146 |               _id: "live-course",
  147 |               title: "Digital Skills",
  148 |               description: "Build practical digital skills.",
  149 |               category: "technology",
  150 |               deliveryMode: "online",
  151 |               location: "Online",
  152 |               applicationDeadline: "2099-01-01T00:00:00.000Z",
  153 |               totalSlots: 20,
  154 |               filledSlots: 3,
  155 |               organisation: { name: "Verified Test Organisation" },
  156 |             }],
  157 |             pagination: { page: 1, limit: 12, total: 1, pageCount: 1 },
  158 |           },
  159 |         }),
  160 |       });
  161 |     });
  162 | 
  163 |     await page.goto("/catalogue");
  164 |     await expect(page.getByRole("heading", { name: "Digital Skills" })).toBeVisible();
  165 |     await expect(page.getByText("Verified Test Organisation")).toBeVisible();
  166 |     await expect(page.getByText(/sample|example/i)).toHaveCount(0);
  167 | 
  168 |     await page.getByRole("link", { name: /view course/i }).click();
  169 |     await expect(page).toHaveURL(/\/catalogue\/live-course$/);
  170 |     await expect(page.getByRole("heading", { name: "Digital Skills" })).toBeVisible();
  171 |   });
  172 | 
  173 |   test("landing page exposes the main entry points", async ({ page }) => {
  174 |     await page.goto("/");
  175 |     const expectedSiteOrigin = viteEnvironment.VITE_SITE_URL
  176 |       ? new URL(viteEnvironment.VITE_SITE_URL).origin
  177 |       : new URL(page.url()).origin;
  178 | 
  179 |     await expect(page).toHaveTitle(
  180 |       "SkillBridge | Courses and Opportunities in Kakuma",
  181 |     );
  182 |     await expect(page.locator('meta[name="description"]')).toHaveAttribute(
  183 |       "content",
  184 |       /Discover learning opportunities and connect with organisations/,
  185 |     );
  186 |     await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
  187 |       "content",
  188 |       "index, follow",
  189 |     );
  190 |     await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
  191 |       "content",
  192 |       `${expectedSiteOrigin}/skillbridge-logo.jpg`,
  193 |     );
  194 |     await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
  195 |       "content",
  196 |       `${expectedSiteOrigin}/skillbridge-logo.jpg`,
  197 |     );
  198 |     await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
  199 |       "content",
  200 |       "SkillBridge logo",
  201 |     );
  202 |     await expect(
  203 |       page.getByRole("link", { name: "SkillBridge home" }),
> 204 |     ).toBeVisible();
      |       ^ Error: expect(locator).toBeVisible() failed
  205 |     await expect(
  206 |       page.getByRole("heading", {
  207 |         name: /your next opportunity starts here/i,
  208 |       }),
  209 |     ).toBeVisible();
  210 |     await expect(
  211 |       page.getByRole("navigation").getByRole("link", { name: "Sign In" }),
  212 |     ).toHaveAttribute("href", "/login");
  213 |     await expect(
  214 |       page.getByRole("navigation").getByRole("link", { name: "Updates" }),
  215 |     ).toHaveAttribute("href", "/updates");
  216 |     await expect(
  217 |       page.getByRole("navigation").getByRole("link", { name: "Get Started" }),
  218 |     ).toHaveCount(0);
  219 |     await expect(
  220 |       page.getByRole("link", { name: "Get Started" }).first(),
  221 |     ).toHaveAttribute("href", "/register");
  222 |   });
  223 | 
  224 |   test("website does not show manual install or update prompts", async ({
  225 |     page,
  226 |   }) => {
  227 |     for (const route of ["/", "/login"]) {
  228 |       await page.goto(route);
  229 |       await expect(
  230 |         page.getByRole("button", { name: /install|download update|update now/i }),
  231 |       ).toHaveCount(0);
  232 |       await expect(
  233 |         page.getByText(/new version of skillbridge|install skillbridge/i),
  234 |       ).toHaveCount(0);
  235 |     }
  236 |   });
  237 | 
  238 |   test("website keeps its PWA manifest available", async ({ page }) => {
  239 |     await page.goto("/");
  240 | 
  241 |     const manifestLink = page.locator('link[rel="manifest"]');
  242 |     await expect(manifestLink).toHaveCount(1);
  243 |     const manifestUrl = await manifestLink.getAttribute("href");
  244 |     const manifestResponse = await page.request.get(manifestUrl);
  245 | 
  246 |     expect(manifestResponse.ok()).toBeTruthy();
  247 |     const manifest = await manifestResponse.json();
  248 |     expect(manifest.name).toBe("SkillBridge");
  249 |     expect(manifest.start_url).toBeTruthy();
  250 | 
  251 |     const workerResponse = await page.request.get("/sw.js");
  252 |     expect(workerResponse.ok()).toBeTruthy();
  253 |     expect(workerResponse.headers()["content-type"]).not.toContain("text/html");
  254 |     const workerSource = await workerResponse.text();
  255 |     expect(workerSource).toContain("ACTIVATE_IF_SAFE");
  256 |     expect(workerSource).toContain("skipWaiting");
  257 |     await expect.poll(async () => page.evaluate(async () => (
  258 |       (await navigator.serviceWorker.getRegistrations()).length
  259 |     ))).toBeGreaterThan(0);
  260 |   });
  261 | 
  262 |   test("app entry continues to resolve React Router routes", async ({
  263 |     page,
  264 |   }) => {
  265 |     await page.goto("/login");
  266 | 
  267 |     await expect(page).toHaveURL(/\/login$/);
  268 |     await expect(
  269 |       page.getByRole("heading", { name: "Sign in to your account" }),
  270 |     ).toBeVisible();
  271 |   });
  272 | 
  273 |   test("unknown routes show a recovery page", async ({ page }) => {
  274 |     await page.goto("/not-a-real-route");
  275 |     await expect(page).toHaveURL(/\/not-a-real-route$/);
  276 |     await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  277 |     await expect(page.getByRole("link", { name: "Return to SkillBridge" })).toHaveAttribute("href", "/");
  278 |   });
  279 | 
  280 |   test("updates page renders when the public feed is empty", async ({
  281 |     page,
  282 |   }) => {
  283 |     await page.route("**/api/broadcasts", async (route) => {
  284 |       await route.fulfill({
  285 |         status: 200,
  286 |         contentType: "application/json",
  287 |         body: JSON.stringify({ data: [] }),
  288 |       });
  289 |     });
  290 | 
  291 |     await page.goto("/updates");
  292 | 
  293 |     await expect(page).toHaveTitle(
  294 |       "SkillBridge Updates | Courses and Opportunities in Kakuma",
  295 |     );
  296 |     await expect(
  297 |       page.getByRole("heading", { name: "Latest Updates" }),
  298 |     ).toBeVisible();
  299 |     await expect(
  300 |       page.getByText("No updates yet. Check back soon."),
  301 |     ).toBeVisible();
  302 |   });
  303 | 
  304 |   test("updates page shows the admin profile picture on each post", async ({
```