import { expect, test } from "@playwright/test";
import { Buffer } from "node:buffer";
import { loadEnv } from "vite";

const viteEnvironment = loadEnv("development", globalThis.process.cwd(), "VITE_");

const roleRoutes = {
  youth: [
    "/home",
    "/courses",
    "/courses/playwright-course",
    "/applications",
    "/notifications",
    "/profile",
    "/settings",
    "/account",
    "/quick-access",
    "/preferences",
    "/outcomes",
  ],
  organisation: [
    "/org/dashboard",
    "/org/analytics",
    "/org/courses",
    "/org/courses/new",
    "/org/courses/playwright-course",
    "/org/courses/playwright-course/edit",
    "/org/courses/playwright-course/outcomes",
    "/org/applications",
    "/org/profile",
    "/org/settings",
    "/org/notifications",
    "/org/impact",
  ],
  admin: [
    "/admin/dashboard",
    "/admin/organisations",
    "/admin/courses",
    "/admin/courses/playwright-course",
    "/admin/users",
    "/admin/notifications",
    "/admin/updates",
    "/admin/settings",
  ],
};

const authenticateAs = async (page, role) => {
  page.pageErrors = [];
  page.on("pageerror", (error) => page.pageErrors.push(error));

  await page.addInitScript((userRole) => {
    sessionStorage.setItem("token", "playwright-token");
    sessionStorage.setItem(
      "user",
      JSON.stringify({
        _id: `playwright-${userRole}`,
        name: "Playwright User",
        role: userRole,
      }),
    );
  }, role);

  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    let data = [];

    if (pathname.includes("/youth/courses/playwright-course")) {
      data = {
        _id: "playwright-course",
        title: "Playwright Course",
        location: "Kakuma",
        deliveryMode: "in_person",
        startDate: "2026-01-01",
        endDate: "2026-02-01",
        applicationDeadline: "2099-01-01",
        filledSlots: 0,
        totalSlots: 20,
        targetAudience: "youth",
        gender: "all",
        applicationQuestions: [],
        organisation: {
          _id: "playwright-org",
          name: "Playwright Organisation",
        },
      };
    } else if (
      pathname.includes("/org/impact/courses/") &&
      pathname.endsWith("/outcomes")
    ) {
      data = { course: { title: "Playwright Course" }, outcomes: [] };
    } else if (pathname.endsWith("/impact/dashboard")) {
      data = {
        applications: {
          total: 0,
          accepted: 0,
          completed: 0,
          droppedOut: 0,
          outcomeSubmitted: 0,
        },
        completionRate: 0,
        demographics: { refugee: 0, hostCommunity: 0, female: 0, male: 0 },
      };
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data }),
    });
  });
};

test.describe("public app", () => {
  test("public catalogue loads live API courses and course details", async ({ page }) => {
    await page.route("**/api/public/courses**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/public/courses/live-course")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              _id: "live-course",
              title: "Digital Skills",
              description: "Build practical digital skills.",
              category: "technology",
              deliveryMode: "online",
              location: "Online",
              applicationDeadline: "2099-01-01T00:00:00.000Z",
              totalSlots: 20,
              filledSlots: 3,
              organisation: { name: "Verified Test Organisation" },
              applicationQuestions: [],
              curriculum: [],
            },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            courses: [{
              _id: "live-course",
              title: "Digital Skills",
              description: "Build practical digital skills.",
              category: "technology",
              deliveryMode: "online",
              location: "Online",
              applicationDeadline: "2099-01-01T00:00:00.000Z",
              totalSlots: 20,
              filledSlots: 3,
              organisation: { name: "Verified Test Organisation" },
            }],
            pagination: { page: 1, limit: 12, total: 1, pageCount: 1 },
          },
        }),
      });
    });

    await page.goto("/catalogue");
    await expect(page.getByRole("heading", { name: "Digital Skills" })).toBeVisible();
    await expect(page.getByText("Verified Test Organisation")).toBeVisible();
    await expect(page.getByText(/sample|example/i)).toHaveCount(0);

    await page.getByRole("link", { name: /view course/i }).click();
    await expect(page).toHaveURL(/\/catalogue\/live-course$/);
    await expect(page.getByRole("heading", { name: "Digital Skills" })).toBeVisible();
  });

  test("landing page exposes the main entry points", async ({ page }) => {
    await page.goto("/");
    const expectedSiteOrigin = viteEnvironment.VITE_SITE_URL
      ? new URL(viteEnvironment.VITE_SITE_URL).origin
      : new URL(page.url()).origin;

    await expect(page).toHaveTitle(
      "SkillBridge | Courses and Opportunities in Kakuma",
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Discover learning opportunities and connect with organisations/,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "index, follow",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `${expectedSiteOrigin}/skillbridge-logo.jpg`,
    );
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      "content",
      `${expectedSiteOrigin}/skillbridge-logo.jpg`,
    );
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      "SkillBridge logo",
    );
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", {
        name: "SkillBridge home",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /your next step starts here/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", {
        name: "Sign in",
      }),
    ).toHaveAttribute("href", "/login");
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", {
        name: "Updates",
      }),
    ).toHaveAttribute("href", "/updates");
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", {
        name: "Join SkillBridge",
      }),
    ).toHaveAttribute("href", "/register");
  });

  test("website does not show manual install or update prompts", async ({
    page,
  }) => {
    for (const route of ["/", "/login"]) {
      await page.goto(route);
      await expect(
        page.getByRole("button", { name: /install|download update|update now/i }),
      ).toHaveCount(0);
      await expect(
        page.getByText(/new version of skillbridge|install skillbridge/i),
      ).toHaveCount(0);
    }
  });

  test("website keeps its PWA manifest available", async ({ page }) => {
    await page.goto("/");

    const manifestLink = page.locator('link[rel="manifest"]');
    await expect(manifestLink).toHaveCount(1);
    const manifestUrl = await manifestLink.getAttribute("href");
    const manifestResponse = await page.request.get(manifestUrl);

    expect(manifestResponse.ok()).toBeTruthy();
    const manifest = await manifestResponse.json();
    expect(manifest.name).toBe("SkillBridge");
    expect(manifest.start_url).toBeTruthy();

    const workerResponse = await page.request.get("/sw.js");
    expect(workerResponse.ok()).toBeTruthy();
    expect(workerResponse.headers()["content-type"]).not.toContain("text/html");
    const workerSource = await workerResponse.text();
    expect(workerSource).toContain("ACTIVATE_IF_SAFE");
    expect(workerSource).toContain("skipWaiting");
    await expect.poll(async () => page.evaluate(async () => (
      (await navigator.serviceWorker.getRegistrations()).length
    ))).toBeGreaterThan(0);
  });

  test("app entry continues to resolve React Router routes", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("heading", { name: "Sign in to your account" }),
    ).toBeVisible();
  });

  test("unknown routes show a recovery page", async ({ page }) => {
    await page.goto("/not-a-real-route");
    await expect(page).toHaveURL(/\/not-a-real-route$/);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Return to SkillBridge" })).toHaveAttribute("href", "/");
  });

  test("updates page renders when the public feed is empty", async ({
    page,
  }) => {
    await page.route("**/api/broadcasts", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    });

    await page.goto("/updates");

    await expect(page).toHaveTitle(
      "SkillBridge Updates | Courses and Opportunities in Kakuma",
    );
    await expect(
      page.getByRole("heading", { name: "Latest Updates" }),
    ).toBeVisible();
    await expect(
      page.getByText("No updates yet. Check back soon."),
    ).toBeVisible();
  });

  test("updates page shows the admin profile picture on each post", async ({
    page,
  }) => {
    await page.route("https://images.example.com/admin.png", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lWQAAAAASUVORK5CYII=",
          "base64",
        ),
      });
    });
    await page.route("**/api/broadcasts", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              _id: "broadcast-1",
              title: "New opportunity",
              message: "Applications are open.",
              createdAt: "2026-01-01T00:00:00.000Z",
              author: {
                fullName: "SkillBridge Admin",
                photo: "https://images.example.com/admin.png",
              },
            },
          ],
        }),
      });
    });

    await page.goto("/updates");

    await expect(page.getByRole("heading", { name: "New opportunity" })).toBeVisible();
    await expect(
      page.getByRole("img", { name: "SkillBridge Admin profile picture" }),
    ).toHaveAttribute("src", "https://images.example.com/admin.png");
  });

  test("youth login form exposes required controls", async ({ page }) => {
    await page.goto("/login");

    await expect(
      page.getByRole("heading", { name: "Sign in to your account" }),
    ).toBeVisible();
    await expect(page.getByPlaceholder("your@email.com")).toHaveAttribute(
      "type",
      "email",
    );
    await expect(page.getByPlaceholder("Enter your password")).toHaveAttribute(
      "type",
      "password",
    );
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  });

  test("organisation login form is reachable", async ({ page }) => {
    await page.goto("/org/login");

    await expect(
      page.getByRole("heading", { name: "Sign in to your organisation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Register your organisation" }),
    ).toHaveAttribute("href", "/org/register");
  });
});

test.describe("admin profile picture", () => {
  test("admin can view, change, and remove their profile picture", async ({
    page,
  }) => {
    await authenticateAs(page, "admin");

    let photo = "/api/images/507f1f77bcf86cd799439011";
    await page.route("**/api/admin/profile", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            _id: "playwright-admin",
            fullName: "Playwright Admin",
            email: "admin@example.test",
            role: "admin",
            photo,
          },
        }),
      });
    });
    await page.route("**/api/admin/profile/photo", async (route) => {
      if (route.request().method() === "PUT") {
        photo = "/api/images/507f1f77bcf86cd799439012";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: { photo } }),
        });
        return;
      }
      photo = null;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { photo: null } }),
      });
    });
    await page.route("**/api/images/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=",
          "base64",
        ),
      });
    });

    await page.goto("/admin/settings");

    const profilePicture = page.getByRole("img", {
      name: "Playwright Admin profile picture",
    });
    await expect(profilePicture).toBeVisible();
    await expect(profilePicture).toHaveAttribute(
      "src",
      /507f1f77bcf86cd799439011/,
    );

    await page.getByLabel("Choose profile picture").setInputFiles({
      name: "updated-avatar.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await expect(page.getByText("Profile picture updated.")).toBeVisible();
    await expect(profilePicture).toHaveAttribute(
      "src",
      /507f1f77bcf86cd799439012/,
    );

    await page.getByRole("button", { name: "Remove picture" }).click();
    await expect(page.getByText("Profile picture removed.")).toBeVisible();
    await expect(profilePicture).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Remove picture" }),
    ).toHaveCount(0);
  });
});

test.describe("route guards", () => {
  test("redirect unauthenticated users to the correct login page", async ({
    page,
  }) => {
    const redirects = [
      ["/home", "/login"],
      ["/courses", "/login"],
      ["/org/dashboard", "/org/login"],
      ["/org/courses", "/org/login"],
      ["/admin/dashboard", "/login"],
      ["/admin/users", "/login"],
    ];

    for (const [path, expectedPath] of redirects) {
      await page.goto(path);
      await expect(page).toHaveURL(
        new RegExp(`${expectedPath.replace("/", "\\/")}$`),
      );
      if (path === "/home") {
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
          "content",
          "noindex, nofollow",
        );
      }
    }
  });

  test.describe("youth feeds", () => {
    test("student home shows personal learning progress instead of course listings", async ({
      page,
    }) => {
      await authenticateAs(page, "youth");
      await page.route("**/api/youth/applications", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{
              _id: "application-1",
              status: "accepted",
              completionStatus: "enrolled",
              createdAt: "2026-01-02T00:00:00.000Z",
              course: {
                _id: "home-course",
                title: "My Accepted Course",
                category: "technology",
              },
              organisation: { name: "Learning Organisation" },
              learningProgress: {
                completedLessons: [{
                  lessonId: "lesson-1",
                  completedAt: "2026-10-01T10:00:00.000Z",
                }],
                currentLessonId: "lesson-2",
                lastAccessedAt: "2026-10-02T10:00:00.000Z",
              },
            }],
          }),
        });
      });
      await page.route("**/api/youth/certificates", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{
              _id: "certificate-1",
              status: "issued",
              issueDate: "2026-10-03T10:00:00.000Z",
              snapshot: { courseTitle: "My Accepted Course" },
            }],
          }),
        });
      });
      await page.route("**/api/youth/courses/home-course/classroom", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              course: {
                _id: "home-course",
                title: "My Accepted Course",
                coverImage: "",
                curriculum: [{
                  id: "section-1",
                  lessons: [
                    { id: "lesson-1", title: "Course introduction", contentBlocks: [] },
                    {
                      id: "lesson-2",
                      title: "Your next lesson",
                      contentBlocks: [{
                        id: "assessment-1",
                        type: "assessment",
                        content: { title: "First quiz", kind: "quiz" },
                      }],
                    },
                  ],
                }],
              },
              learningProgress: {
                completedLessons: [{
                  lessonId: "lesson-1",
                  completedAt: "2026-10-01T10:00:00.000Z",
                }],
                currentLessonId: "lesson-2",
                lastAccessedAt: "2026-10-02T10:00:00.000Z",
                assessmentSubmissions: [],
              },
            },
          }),
        });
      });
      await page.route("**/api/youth/courses/home-course/sessions", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{
              _id: "session-1",
              title: "Upcoming workshop",
              deliveryType: "physical",
              startAt: "2099-05-01T10:00:00.000Z",
              status: "scheduled",
            }],
          }),
        });
      });

      await page.goto("/home");

      await expect(page.getByRole("heading", { name: "Welcome back, Playwright User" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Overall learning progress" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Continue learning" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Upcoming activities" })).toBeVisible();
      await expect(page.locator(".learning-progress-panel__percent")).toHaveText("50%");
      await expect(page.locator(".learning-stat").filter({ hasText: "Enrolled courses" })).toContainText("1");
      await expect(page.locator(".learning-stat").filter({ hasText: "In progress" })).toContainText("1");
      await expect(page.locator(".learning-stat").filter({ hasText: "Certificates" })).toContainText("1");
      await expect(page.getByRole("heading", { name: "My Accepted Course" })).toBeVisible();
      await expect(page.getByText("Certificate earned")).toBeVisible();
      await expect(page.getByText("Upcoming workshop")).toBeVisible();
      await expect(page.getByText("First quiz")).toBeVisible();
      await expect(page.getByRole("link", { name: "Discover Courses" })).toHaveAttribute("href", "/courses");
      await expect(page.getByRole("link", { name: "View all my courses" })).toHaveAttribute("href", "/my-courses");
      await expect(page.getByRole("heading", { name: "Explore Courses" })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Latest Updates" })).toHaveCount(0);
      for (const [width, statColumns] of [[1280, 4], [768, 4], [390, 2]]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.locator(".learning-dashboard__stats").evaluate((element) => (
          getComputedStyle(element).gridTemplateColumns.split(" ").length
        ))).toBe(statColumns);
        await expect.poll(() => page.evaluate(() => (
          document.documentElement.scrollWidth - document.documentElement.clientWidth
        ))).toBeLessThan(2);
      }
      expect(page.pageErrors).toEqual([]);
    });

    test("youth profile uses a flat social profile layout", async ({ page }) => {
      await authenticateAs(page, "youth");
      await page.route("**/api/profiles/youth/profile-youth", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              _id: "profile-youth",
              fullName: "Amina Youth",
              username: "amina",
              bio: "Learning and building new skills.",
              communityType: "host_community",
              gender: "female",
              language: "English",
              attendedCourses: [{ _id: "course-1", title: "Digital Skills" }],
            },
          }),
        });
      });
      await page.route("**/api/follow/count/profile-youth/User", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { count: 8 } }),
        });
      });
      await page.route("**/api/follow/status/profile-youth/User", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { isFollowing: false } }),
        });
      });

      await page.goto("/profiles/youth/profile-youth");

      const profile = page.getByTestId("youth-profile");
      await expect(profile.getByRole("heading", { name: "Amina Youth" })).toBeVisible();
      await expect(profile.getByRole("heading", { name: "Intro" })).toBeVisible();
      await expect(profile.getByRole("heading", { name: "Details" })).toBeVisible();
      await expect(profile.getByRole("heading", { name: "Courses" })).toBeVisible();
      await expect(profile.getByText("8 followers")).toBeVisible();
      for (const section of await profile.locator("section").all()) {
        await expect(section).toHaveCSS("border-radius", "0px");
        await expect(section).toHaveCSS("box-shadow", "none");
      }
      expect(page.pageErrors).toEqual([]);
    });

    test("organisation profile uses flat page sections", async ({
      page,
    }) => {
      await authenticateAs(page, "youth");
      await page.route("**/api/profiles/organisation/profile-org", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              _id: "profile-org",
              name: "Community Organisation",
              type: "Non-profit",
              description: "Supporting learning and opportunity in the community.",
              location: "Kakuma",
              website: "https://example.org",
              email: "hello@example.org",
              phoneNumber: "+254700000000",
              logo: "https://example.org/logo.png",
              posts: [
                {
                  _id: "org-course-1",
                  title: "Digital Skills Course",
                  description: "A course posted by this organisation.",
                  status: "published",
                  createdAt: new Date().toISOString(),
                  applicationDeadline: new Date(
                    Date.now() + 30 * 24 * 60 * 60 * 1000,
                  ).toISOString(),
                  category: "technology",
                  location: "Kakuma",
                  deliveryMode: "in_person",
                  filledSlots: 2,
                  totalSlots: 20,
                  engagement: {
                    reactionsCount: 7,
                    commentsCount: 1,
                    reactedByMe: false,
                    recentComments: [
                      {
                        _id: "comment-1",
                        text: "Looking forward to this course.",
                        user: { fullName: "Community Member" },
                      },
                    ],
                  },
                },
              ],
            },
          }),
        });
      });
      await page.route("**/api/follow/count/profile-org/Organisation", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { count: 12 } }),
        });
      });
      await page.route("**/api/follow/status/profile-org/Organisation", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { isFollowing: false } }),
        });
      });
      await page.route(
        "**/api/youth/courses/org-course-1/reaction",
        async (route) => {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              data: { reacted: true, reactionsCount: 8, commentsCount: 1 },
            }),
          });
        },
      );

      await page.goto("/profiles/organisation/profile-org");

      const profile = page.getByTestId("organisation-profile");
      await expect(page.getByRole("heading", { name: "Community Organisation" })).toBeVisible();
      await expect(profile.getByRole("heading", { name: "About" })).toBeVisible();
      await expect(
        profile.getByRole("heading", { name: "Organisation details" }),
      ).toBeVisible();
      await expect(profile.getByRole("heading", { name: "Posts" })).toBeVisible();
      const posts = profile.getByTestId("organisation-post");
      await expect(posts).toHaveCount(1);
      await expect(posts.getByText("Digital Skills Course")).toBeVisible();
      await expect(posts.getByText("Applications open")).toHaveCount(0);
      await expect(posts).toContainText("Community Organisation");
      await expect(posts).toContainText("Kakuma");
      await expect(posts.getByRole("link", { name: "Apply" })).toHaveAttribute(
        "href",
        "/courses/org-course-1",
      );
      await expect(
        posts.getByRole("button", { name: "React (7)" }),
      ).toBeEnabled();
      await expect(
        posts.getByRole("button", { name: "Comment (1)" }),
      ).toBeEnabled();
      await posts.getByRole("button", { name: "React (7)" }).click();
      await expect(
        posts.getByRole("button", { name: "Reacted (8)" }),
      ).toBeVisible();
      await posts.getByRole("button", { name: "Comment (1)" }).click();
      await expect(posts.getByPlaceholder("Write a comment")).toBeVisible();
      await expect(posts).toContainText("Looking forward to this course.");
      await expect(posts).toHaveCSS("border-radius", "0px");
      await expect(posts).toHaveCSS("box-shadow", "none");
      await expect(profile.locator("section")).toHaveCount(4);
      for (const section of await profile.locator("section").all()) {
        await expect(section).toHaveCSS("border-radius", "0px");
        await expect(section).toHaveCSS("box-shadow", "none");
      }
      expect(page.pageErrors).toEqual([]);
    });

    test("courses page lists courses without mixing in updates", async ({
      page,
    }) => {
      await authenticateAs(page, "youth");
      let broadcastsRequested = false;
      await page.route("**/api/youth/courses", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                _id: "courses-page-course",
                title: "Dedicated Course Listing",
                description: "Only courses belong on this page.",
                createdAt: "2026-01-02T00:00:00.000Z",
                applicationDeadline: "2099-01-01",
                filledSlots: 0,
                totalSlots: 10,
                organisation: { _id: "courses-org", name: "Community Organisation" },
                engagement: { reactionsCount: 0, commentsCount: 0, recentComments: [] },
              },
            ],
          }),
        });
      });
      await page.route("**/api/broadcasts**", async (route) => {
        broadcastsRequested = true;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{ _id: "excluded-update", title: "Update excluded from courses" }],
          }),
        });
      });

      await page.goto("/courses");

      await expect(
        page.getByRole("heading", { name: "Dedicated Course Listing" }),
      ).toBeVisible();
      const coursePost = page.locator("article").filter({
        has: page.getByRole("heading", { name: "Dedicated Course Listing" }),
      });
      await expect(coursePost).toHaveClass(/published-course-card/);
      await expect(coursePost).toContainText("Not yet rated");
      await expect(coursePost.getByRole("link", { name: /view course/i })).toBeVisible();
      await expect(coursePost).toHaveCSS("border-radius", "12px");
      await expect(page.getByText("Update excluded from courses")).toHaveCount(0);
      expect(broadcastsRequested).toBe(false);
      expect(page.pageErrors).toEqual([]);
    });
  });

  test("authenticated role can enter its dashboard", async ({ page }) => {
    await authenticateAs(page, "youth");

    await page.goto("/home");

    await expect(page).toHaveURL(/\/home$/);
  });

  for (const [role, routes] of Object.entries(roleRoutes)) {
    test(`${role} role can reach every declared route`, async ({ page }) => {
      await authenticateAs(page, role);

      for (const route of routes) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await expect(page).toHaveURL(
          new RegExp(`${route.replaceAll("/", "\\/")}$`),
        );
        expect(page.pageErrors).toEqual([]);
        await expect(page.locator("body")).not.toContainText(
          "Unexpected Application Error",
        );
      }
    });
  }
});
