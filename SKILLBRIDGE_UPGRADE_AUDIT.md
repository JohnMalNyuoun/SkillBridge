# SkillBridge Learning Platform Upgrade Audit

**Audit date:** 2026-12-07  
**Scope:** Read-only comparison of the primary `Fursa-Hub` checkout and the local `SkillBridge-2.0` reference checkout. No application code, dependencies, environment files, or database settings were changed. No migration or database operation was run.

## 1. Executive summary

The original SkillBridge is a working React/Express/MongoDB application for course discovery, applications, organisation course administration, outcomes, notifications, and community communication. It already stores course delivery mode values for online, in-person, and hybrid offerings, and already has fields for an assigned instructor and enrolled learners. Those fields are not a complete learning-management system.

The original app does **not** currently implement online curriculum/lessons, learner lesson progress, assessments/quizzes, physical class sessions, attendance records, or certificates. It does support manually marked application completion and outcome forms. Its existing youth and organisation accounts, course applications, and permissions must remain the system of record.

SkillBridge 2.0 demonstrates working LMS patterns: embedded course curriculum, independent enrollment/progress, instructor course workspaces, scheduled physical classes, manual one-time attendance codes, attendance reporting, and completion certificates. It does not implement assessment/quiz APIs or camera-based QR scanning. Its institution dashboard explicitly identifies learner rosters, physical scheduling, attendance, and membership management as not implemented. Its hybrid course mode does not make attendance part of lesson completion or certificate eligibility.

**Do not transplant 2.0 models or authentication into the original app.** The projects use different identity, ownership, application, and enrollment concepts. Both projects map Mongoose `Course` documents to a `courses` collection; both also use an `applications` collection for semantically different records. Directing 2.0 at the original database could cause incompatible reads/writes. Keep the existing primary MongoDB connection and add functionality only through reviewed, additive, backward-compatible changes.

The reference checkout is on `feature/skillbridge-2-foundation`, one commit ahead of its upstream branch, with **56 modified or untracked paths**. Changes touch identity/authentication, course management, admin, instructor UI, shared contracts, tests, and architecture documents. This report describes the current checked-out reference code; it is not a clean-branch or release certification.

**Safest first implementation after approval:** a compatibility-first online-learning pilot. Confirm that accepted youth applications are the enrollment authority, then add optional curriculum and per-learner lesson progress to the existing course/application relationship. Keep existing role guards and APIs intact, avoid new sign-in flows, and prove that legacy course/application documents still read and behave unchanged before scheduling physical classes or adding certificates.

## 2. Architecture of old SkillBridge

| Area | Current implementation and evidence |
|---|---|
| Repository | The primary repository is the current `Fursa-Hub` checkout (`JohnMalNyuoun/SkillBridge`), with top-level `Backend/` and `frontend/`. Its worktree was clean at audit start. |
| Frontend | React, Vite, JSX, React Router, Axios, and ES modules. Route composition and role guards are in `frontend/src/App.jsx`; authentication state is in `frontend/src/context/AuthContext.jsx`; API clients are in `frontend/src/services/`. The web UI also supports Capacitor/Android. |
| Backend | Node.js/Express 5 in JavaScript/CommonJS (`Backend/package.json` has `"type": "commonjs"`). `Backend/server.js` mounts API routers and serves the built SPA. |
| Persistence | MongoDB/Mongoose. `Backend/config/db.js` reads the existing `MONGO_URI`, `MONGODB_URI`, or `DATABASE_URL`; it does not select a replacement database. Main records are defined in `Backend/models/`. |
| Authentication | Existing JWT bearer authentication, youth and organisation login flows, Google authentication, verification, and Android refresh-session support. See `Backend/middleware/auth.js`, `Backend/controllers/auth/`, `Backend/services/authSessionService.js`, and `Backend/models/RefreshSession.js`. |
| Realtime and notifications | Express plus Socket.IO (`Backend/server.js`, `Backend/services/groupChatSocket.js`), persisted `Notification` records, course group chats/calls, and push-notification support. |
| Tests/CI | Backend uses Node’s test runner (`Backend/tests/`, `npm test`); frontend has Playwright tests and a Vite build. `.github/workflows/tests.yml` runs backend tests, frontend build, and E2E tests. |

The reference app is a separate npm-workspaces monorepo. `SkillBridge-2.0/apps/api` is TypeScript, ES modules, Express, and Mongoose; `apps/web` is React/TypeScript/Vite; `packages/shared` contains TypeScript contracts. It has module directories for identity, authorization, applications, courses, enrollments, instructors, institutions, physical classes, certificates, and admin. It is not a drop-in backend or UI package for the original app.

## 3. Architecture of SkillBridge 2.0

**Status: PARTIALLY IMPLEMENTED as a product, with several complete backend-backed learning flows and explicit product gaps.** Concrete evidence is in `apps/api/src/modules/`, `apps/web/src/`, the API tests, and `docs/architecture/learner-learning-workflows.md`; do not infer functionality solely from the screens.

| Area | Current implementation and evidence |
|---|---|
| API structure | Modular monolith with versioned `/api/v1` routes, controllers, services, repositories, validators, and Mongoose models. `apps/api/src/routes/index.ts` mounts the modules. |
| Web structure | React 19/TypeScript with protected role routes, layouts, shared components, and API clients. `apps/web/src/routes/AppRoutes.tsx`, `apps/web/src/pages/`, and `apps/web/src/services/` are the main entry points. |
| Shared contracts | `packages/shared/src/identity.ts`, `course.ts`, `instructor.ts`, and `admin.ts` define the cross-client types/enums. These are TS-specific contracts and cannot be imported directly by the original JSX/CommonJS app. |
| Database | MongoDB/Mongoose with module-owned models and explicit collection names. `apps/api/src/config/env.ts` names the normal database `SkillBridge2`; the README also describes that database for local development. This is separate from the primary app’s existing `MONGO_URI` configuration. |
| Auth | Separate `Account` model, Argon2 password hashing, JOSE access tokens, account status/auth-version checks, email verification, and platform-admin MFA. `apps/api/src/modules/identity/` and `apps/api/src/middleware/authentication.ts` implement it. The role set is `learner`, `instructor`, `institution_admin`, and `platform_admin`, not the original app’s roles. |
| Operational state | The checked-out branch has many uncommitted changes. Findings and suggested reference components below describe the current working tree, not necessarily the branch’s committed baseline. Do not discard or overwrite those changes. |

## 4. Existing functionality in old SkillBridge

| Feature | Status | Evidence / qualification |
|---|---|---|
| Youth accounts, organisation accounts, and admin accounts | **ALREADY IMPLEMENTED** | `Backend/models/Users.js`, `Organisation.js`; auth routers mounted in `Backend/server.js`; `frontend/src/context/AuthContext.jsx`. |
| Course catalogue and filtering | **ALREADY IMPLEMENTED** | `GET /api/youth/courses` in `Backend/routes/youth/courses.js`; `controllers/youth/courses.js` filters by category, delivery mode, audience, and search. `frontend/src/pages/youth/Home.jsx` and `CourseCard.jsx` render the feed. |
| Organisation course authoring and lifecycle | **ALREADY IMPLEMENTED** | `Course` model; `/api/org/courses` create/list/update/publish/close/delete routes; `frontend/src/pages/organisation/CourseForm.jsx`, `Courses.jsx`, and `CourseDetail.jsx`. |
| Course learning mode | **PARTIALLY IMPLEMENTED** | `Course.deliveryMode` accepts `in_person`, `online`, `hybrid`; the form exposes a mode selector. The value is descriptive; it does not create lessons or classroom operations. |
| Applications and acceptance | **ALREADY IMPLEMENTED** | `Application` stores youth/course/organisation, answers, review status, and history. Youth and organisation application APIs exist under `/api/youth/applications` and `/api/org/applications`. Acceptance updates status, increments existing enrollment membership, adds the learner to group chat, and notifies the learner (`controllers/organisation/applications.js`, `services/courseGroupChatEnrollment.js`). |
| Learner course list | **PARTIALLY IMPLEMENTED** | `frontend/src/pages/youth/MyCourses.jsx` derives courses from accepted applications. This is an admission/enrollment list, not an LMS workspace. |
| Learner progress | **NOT IMPLEMENTED** | No persisted per-lesson progress model/API was found. A profile component has a conditional display for `course.progress`, but `controllers/common/profiles.js` returns accepted/completed course records without calculating lesson progress. |
| Modules, lessons, videos, and learning materials | **NOT IMPLEMENTED** | `Course` has course metadata and cover image only; no curriculum/module/lesson schema or learner lesson API was found. `googleFormLink` is for external application documents, not course content. |
| Physical class schedule and sessions | **NOT IMPLEMENTED** | Course-level `location`, `startDate`, and `endDate` exist. There is no class-session model, class schedule API, or instructor session manager. |
| Attendance/QR | **NOT IMPLEMENTED** | No attendance-record model or check-in route. `completionStatus` is not session attendance. |
| Assessments/quizzes | **NOT IMPLEMENTED** | No assessment model, attempt/submission model, or quiz API/UI was found. |
| Completion and outcomes | **PARTIALLY IMPLEMENTED** | `Application.completionStatus` has enrolled/completed/dropped_out/not_attended values; `/api/org/impact/applications/:id/completion` manually sets it. Closed-course outcome questions and youth outcome submission are supported (`Backend/controllers/organisation/impact.js`, `controllers/youth/outcome.js`). This is staff-entered completion/outcome reporting, not lesson/assessment completion. |
| Certificates | **NOT IMPLEMENTED** | No certificate model, issuance endpoint, or verification page. |
| Organisation team and dashboard | **PARTIALLY IMPLEMENTED** | `/api/org/dashboard`, course/app metrics, team creation for `staff`/`trainee`, group chats, and impact reporting exist. There are no training cohorts, scheduled classes, attendance records, or unified course completion reports. |
| Admin dashboard and operations | **PARTIALLY IMPLEMENTED** | Admin can monitor/manage users, organisations, courses, moderation, broadcasts, and analytics (`frontend/src/pages/admin/`, `Backend/routes/admin/`). No learning progress, attendance, quiz, or certificate monitoring is implemented. |
| Communication and notifications | **ALREADY IMPLEMENTED** for current workflows | `Notification`, `GroupChat`, `GroupChatMessage`, `CallSession`; current application, course, and group-chat events are integrated. New learning/attendance/certificate notification kinds would require deliberate extension of `Notification.type`. |

## 5. Existing functionality in SkillBridge 2.0

| Feature | Status | Evidence / qualification |
|---|---|---|
| Course catalog and delivery modes | **ALREADY IMPLEMENTED** | `packages/shared/src/course.ts` defines `online`, `physical`, `hybrid`; `Course` model stores mode, objectives, ordered curriculum, and direct HTTPS lesson/video/resource references. API: `GET /api/v1/courses` and `/api/v1/courses/:courseId`; web: `CourseCataloguePage`, `CourseDetailsPage`. |
| Course authoring | **ALREADY IMPLEMENTED** | Instructor APIs under `/api/v1/courses/mine`; institutional course APIs under `/api/v1/courses/institutions/:institutionId/courses`; `CourseDraftForm` and `CourseCurriculumEditor`. Management, validation, publish/archive, and review code exists. |
| Learner self-enrollment | **ALREADY IMPLEMENTED** | `/api/v1/enrollments` creates a unique learner/course record; `/api/v1/enrollments/me` lists it. This differs from the original app’s application-then-accept flow. |
| Online lesson completion/progress | **ALREADY IMPLEMENTED** | `/api/v1/enrollments/:enrollmentId/lessons/:lessonId/complete` verifies learner ownership and lesson membership; `Enrollment` stores completed lesson IDs and progress is derived. Legacy objective progress exists but is documented as not contributing to lesson completion/certificate eligibility. |
| Classroom UI | **ALREADY IMPLEMENTED** for text/video lessons and linked materials | `LearnerClassroomPage` displays course curriculum and records lesson completion; browser-native video uses external HTTPS URLs. No video hosting/transcoding or file upload is configured (`docs/architecture/learner-learning-workflows.md`). |
| Physical/hybrid session scheduling | **PARTIALLY IMPLEMENTED** | `PhysicalClass` and `POST /api/v1/physical-classes` support future classes on an instructor’s own published physical/hybrid courses. However, the physical-class service excludes institution-owned courses (`institutionId: { $exists: false }`). |
| Attendance records and learner history | **PARTIALLY IMPLEMENTED** | Learners list sessions and attendance, instructor dashboard reports present/late/absent. Check-in uses a one-time random code whose SHA-256 hash is stored; enrollment and time window are checked; one attendance record per learner/session is enforced. |
| QR attendance | **NOT IMPLEMENTED** | The reference documents and UI require learners to type a one-time code; no camera/QR scanning path is present. A code could be displayed as a QR later, but that is not current behavior. |
| Unified hybrid completion | **PARTIALLY IMPLEMENTED** | Online curriculum and physical sessions share the course/enrollment relationship, but class attendance does not gate completion or certificates. Current certificate service requires all lessons in a non-empty published curriculum. |
| Assessments/quizzes | **NOT IMPLEMENTED** | No assessment module, model, route, or web page was found. `assessment.grade` exists as an institution permission string only; a permission name is not an implemented assessment workflow. |
| Certificates | **ALREADY IMPLEMENTED** for lesson-completion rules | Certificate is issued idempotently after every lesson in a non-empty published curriculum is completed. Private learner list and public verification endpoint exist. No assessment-based or attendance-based eligibility is wired. |
| Instructor workspace | **ALREADY IMPLEMENTED** for core self-owned instructor activity | `InstructorDashboardPage` and `/api/v1/instructor/overview`, `/students`, `/attendance` show courses, enrollment/progress, upcoming classes, attendance, and analytics. Course CRUD, announcements, profile, and class scheduling are also wired. Assessments are absent. |
| Institution workspace | **PARTIALLY IMPLEMENTED** | `RoleDashboardPage` and `/api/v1/institutions/me` expose approved memberships and course management subject to permissions. The page itself says learner rosters, class scheduling, attendance, and institutional membership management are not implemented (see `apps/web/src/pages/RoleDashboardPage.tsx`). |
| Platform admin | **ALREADY IMPLEMENTED** for core moderation/overview | `AdminOverviewPage`, admin routes/services, and tests provide platform metrics plus management of applications, courses, users, institutions, activity, and settings. This is new 2.0 auth and data, not the original administrator panel. |
| UI/API linkage | **ALREADY IMPLEMENTED** for core learner/instructor/admin routes; **PARTIALLY IMPLEMENTED** for institution operations | Learner pages call enrollment, class, certificate, and notification APIs. Instructor screens call instructor/course/class APIs. Tests exist for services and route behavior. Institution UI presents explicit missing-feature caveats above. |

## 6. Dashboard comparison

| Dashboard | Old SkillBridge | SkillBridge 2.0 | Safe mapping for the primary app |
|---|---|---|---|
| Learner | **PARTIALLY IMPLEMENTED:** youth `Home` feed and `MyCourses`; applications, group chats, notifications, profile, and outcomes. No progress, classes, attendance, assessments, or certificates. | **PARTIALLY IMPLEMENTED:** `LearnerDashboardPage` reads enrollment, certificate, physical-class, and notification APIs; separate my-learning/classroom/attendance/certificate pages. Quiz/assessment page absent. | Keep old `User.role === 'youth'` and `YouthRoute`. Build the learning dashboard under the existing youth route/account, and scope all records to `req.user.id`. Do not map all organization `trainee` accounts to youth. |
| Instructor | **PARTIALLY IMPLEMENTED:** `Course.assignedInstructor` references `User`; organisation dashboard populates it and uses it to identify ongoing courses. No UI/API to assign instructors or manage a teaching workspace. | **ALREADY IMPLEMENTED** for individual instructor courses, learners, progress, classes, attendance, announcements, and analytics. | Prefer an existing organization-associated `User` with role `staff` as instructor, after approval. Reuse existing login/session and `createdByOrg`; add course-scoped authorization. `staff` is not currently authorized to create/update courses through the organization course routes. |
| Organisation | **PARTIALLY IMPLEMENTED:** organisation course/app dashboard, team member creation (`staff`, `trainee`), impact, notifications, group chat. No programme cohorts, class schedule, attendance, or course progress reporting. | **PARTIALLY IMPLEMENTED:** institution memberships/permissions and course management; learner roster, classes, attendance, and membership administration explicitly missing in current UI. | Use the existing `Organisation` model and `req.organizationId`; keep organization approval/suspension checks. Do not substitute 2.0 `Institution`/`InstitutionMembership` records. |
| Platform administrator | **PARTIALLY IMPLEMENTED:** existing admin user/organisation/course moderation, analytics, notifications, broadcasts. No LMS activity monitor. | **ALREADY IMPLEMENTED** for 2.0-specific applications, institutions, users, courses, activity, settings, and metrics. | Extend existing `User.role === 'admin'` pages and `/api/admin/*` boundaries. Never trust a client-provided role or reuse 2.0’s `platform_admin` token/permission checks. |

## 7. Learning functionality comparison

| Learning capability | Old app status | 2.0 status | Compatibility conclusion |
|---|---|---|---|
| Online curriculum (modules/sections and lessons) | **NOT IMPLEMENTED** | **ALREADY IMPLEMENTED** as ordered sections/lessons embedded in `Course.curriculum` | Adapt the concept and UX; choose bounded embedded curriculum or separate content documents for the original schema. Do not copy the Mongoose model blindly. |
| Video lessons/resources | **NOT IMPLEMENTED** | **PARTIALLY IMPLEMENTED:** external HTTPS video/resource links; no hosting or transcoding | Primary may reuse its existing authorized media pipeline for small assets, but large videos need an approved hosting/storage strategy. No media migration is implied. |
| Enrollment | **PARTIALLY IMPLEMENTED:** accepted `Application` and `Course.enrolledStudents` are the current authority | **ALREADY IMPLEMENTED:** separate `Enrollment` collection and direct self-enrollment | Resolve whether the primary remains application/acceptance-based or gains direct enrollment before adding a second relationship model. Preserve existing applications either way. |
| Progress/completion | **PARTIALLY IMPLEMENTED:** organisation marks application completion, and outcome forms follow | **PARTIALLY IMPLEMENTED:** lesson progress is server-recorded; certificate completion is lesson-based, but objective progress is a separate compatibility path | Use one server-authoritative progress model. Define whether staff completion override remains and how it interacts with recorded lessons. |
| Assessments | **NOT IMPLEMENTED** | **NOT IMPLEMENTED** despite an institution permission constant and architecture goals | Requires new domain models, routes, attempt/grading policy, and tests; not reusable as a completed 2.0 feature. |
| Physical sessions | **NOT IMPLEMENTED** beyond course-level location/date | **PARTIALLY IMPLEMENTED** for instructor-owned (not institution-owned) courses | Adapt schedule, timezone, session ownership, and learner list behavior to original organisation ownership. |
| Attendance | **NOT IMPLEMENTED** | **PARTIALLY IMPLEMENTED:** code-based check-in, attendance history and reports; no QR camera scanning | Design replay-safe, session-scoped check-in and audit permissions. “QR” is not a current reference capability. |
| Hybrid delivery | **PARTIALLY IMPLEMENTED:** mode enum only | **PARTIALLY IMPLEMENTED:** online curriculum plus physical sessions, but attendance not integrated with completion | Original mode field can be retained; explicit completion/attendance policy is needed before hybrid certification. |
| Certificates | **NOT IMPLEMENTED** | **PARTIALLY IMPLEMENTED:** unique verified certificates based on lesson completion only | Reuse the concept; decide completion, attendance, assessment, revocation, and historical-application rules for the primary app. |
| Communication | **ALREADY IMPLEMENTED** in original app for groups/calls/notifications | **PARTIALLY IMPLEMENTED** in 2.0 via request-based notifications and announcements | Preserve original group chat/call and notification functionality; add learning event types through existing notification infrastructure if approved. |

## 8. Authentication and permission compatibility

### Primary app: preserve as-is

- Youth authentication uses existing `User` records and `role: 'youth'`; organisation credentials are on `Organisation`; admins are `User` records with `role: 'admin'`.
- Existing routes are mounted at `/api/auth/youth`, `/api/auth/org`, `/api/auth/google`, and `/api/auth/session` in `Backend/server.js`. Existing access JWTs are validated in `Backend/middleware/auth.js`.
- Existing roles in `Backend/models/Users.js` are `youth`, `trainee`, `staff`, `org_admin`, and `admin`; the separate organisation account uses `role: 'organisation'`.
- `isOrgAdmin` and `isOrgApplicantReviewer` validate active/approved organisations and resolve organization-member accounts through `User.createdByOrg`. Existing `staff` is a viable **candidate** instructor identity; no new global instructor role or login is required.
- `isYouth` explicitly accepts only `youth`. Keep the learner dashboard on that existing role. `trainee` is an organization-created team account and is not interchangeable with youth.
- Authorization is not consistently sufficient for instructor authoring today: `/api/org/courses` create/update/publish routes use `isOrganisation`; staff and org-admin course visibility uses `isOrgApplicantReviewer`; many course controllers scope with `req.user.id` instead of `req.organizationId`. An instructor implementation must correct/scoped-check the relevant call paths without broadening access to all organization courses.
- Existing login regression tests (`Backend/tests/authRegression.test.js`) verify the current session response and bearer-token compatibility; preserve that contract.

### Reference app: incompatible identity boundary

2.0 uses a separate `Account` record with a different role/status vocabulary and authentication stack (`argon2`, `jose`, `authVersion`, optional platform-admin MFA). Its `Application` records are instructor/institution approval applications; its learner-course participation is a separate `Enrollment`. Its protected routes and frontend role guards expect those new roles. Do not copy `Account`, authentication middleware, registration, token, or MFA logic into the primary app.

## 9. Database compatibility

1. **Keep the original MongoDB connection.** Primary connection selection is in `Backend/config/db.js` and reads the established URI aliases. Do not edit environment files or change the configured database.
2. **Existing primary schemas already cover part of the domain.** `Course` has organization ownership, `assignedInstructor: User`, `enrolledStudents`, `deliveryMode`, location, dates, status, and application/outcome questions. `Application` has a unique youth/course pair, accepted status, completion status, timestamps, and outcome responses. `User` already has organization-member roles and `createdByOrg`.
3. **2.0 schemas are not compatible replacements.** 2.0 `Course` expects `ownerAccountId`, `learningMode`, objectives, and curriculum; original `Course` requires fields such as `organisation`, `targetAudience`, application dates, and slots. 2.0’s `Application` is a provider-approval record, while original `Application` is a youth/course application.
4. **Collection collision is material.** Both Mongoose models bind to a `courses` collection, and both app-application models bind to `applications`. The 2.0 models explicitly select these names (`apps/api/src/modules/courses/models/course.model.ts`, `applications/models/application.model.ts`); the original Mongoose models use `Course` and `Application` (`Backend/models/course.js`, `Application.js`). Running the reference API against the original DB is unsafe even though 2.0 stores `Account` separately.
5. **Additive design only.** Optional fields with safe defaults or clearly distinct collections can be backward compatible when validators, indexes, query projections, and old document behavior are tested. Do not rename collections, rewrite old status enums, backfill, drop indexes, or assume migration of the old application records.
6. **No database changes were executed.** Before implementation, produce a reviewed mapping and migration/rollout plan; test legacy documents in a disposable copy using existing database configuration patterns. Any index creation/unique constraint must first be checked against existing data and approved.

## 10. Features requiring implementation in the primary app

| Feature | Status | Implementation gap |
|---|---|---|
| Learner learning workspace, continue-learning, progress indicators | **NOT IMPLEMENTED** as an LMS | Extend the existing youth home/My Courses pages and authenticated course/application APIs. |
| Modules, lessons, media/resource links | **NOT IMPLEMENTED** | Add validated course curriculum persistence and organisation authoring UI; add enrollment-only learner delivery and access checks. |
| Lesson completion/progress | **NOT IMPLEMENTED** | Persist progress against the accepted learner/course relationship (or an explicitly approved separate enrollment model) and compute progress server-side. |
| Assessment/quiz authoring and attempts | **NOT IMPLEMENTED** | New schemas, endpoints, frontend, grading/retake policy, server validation, and audit trail. |
| Physical sessions, calendars, instructor assignment | **NOT IMPLEMENTED** beyond course-level instructor/location/date fields | Add organization-scoped session scheduling and roster management; wire existing `assignedInstructor` field through secure writes. |
| Attendance/QR | **NOT IMPLEMENTED** | Attendance model/API and session-specific one-time check-in; QR is a product decision, not existing code. |
| Unified hybrid completion | **NOT IMPLEMENTED** | Define how lesson completion, attendance, assessments, manual staff override, dropped-out, and historical applications affect completion. |
| Certificate issue/list/verify | **NOT IMPLEMENTED** | Add idempotent issuance and immutable verification records after eligibility policy is approved. |
| Organization learner/progress/attendance reports | **PARTIALLY IMPLEMENTED** | Current app reports applications and manually marked outcomes, not LMS progress/session data. |
| Platform-level learning activity monitoring | **PARTIALLY IMPLEMENTED** | Extend existing admin aggregates only after new records and privacy/retention rules exist. |

## 11. Recommended integration architecture

1. **Keep the old app as the only deployed application and identity authority.** Continue React JSX + Vite + Express CommonJS + the existing MongoDB connection.
2. **Use an adapter, not a port.** Translate the 2.0 UX and tested domain ideas into the primary app’s response format (`success`/`data`), route conventions, Mongoose models, error handling, API client, and existing permissions. Do not copy TS-only imports or 2.0 account middleware.
3. **Retain current `Course` ownership and applications.** Course content should belong to the existing organisation-owned course. The accepted primary `Application` is the current evidence that a youth is enrolled. Reuse it for progress only after deciding how to represent direct enrollment, if desired; do not silently create a parallel relationship.
4. **Represent instructors through existing accounts.** Candidate mapping: organization-created `User.role === 'staff'`, `createdByOrg` matching the owning `Organisation`, and existing `Course.assignedInstructor`. Require explicit server-side checks for each course, organization, instructor, and action. Never trust a supplied `organisation` or instructor ID.
5. **Add separately bounded domain data where needed.** Curriculum may be embedded as optional bounded sections/lessons or stored as separate course-owned records; class sessions, attendance, assessments/attempts, and certificates have distinct lifecycle/uniqueness requirements and are candidates for separate collections. Final choice requires approval.
6. **Reuse existing communication and file services.** Retain `Notification`, `GroupChat`, `CallSession`, and the existing image/GridFS services. Avoid storing large video binaries in course documents; choose external HTTPS video hosting or a separately approved object-storage arrangement.
7. **Build learner, instructor, organisation, and admin workspaces into current routes/layouts.** Use current `YouthRoute`, `OrgRoute`, and `AdminRoute`, current auth context and role maps, and backend middleware on every protected API. Dashboard visibility is not authorization.
8. **Roll out in small additive phases.** Preserve existing routes and legacy fields; use compatibility reads and no destructive migration. Verify old flows before adding the next domain.

## 12. File-by-file implementation map

| Primary-app path | Likely change or reuse |
|---|---|
| `Backend/models/course.js` | Extend existing organisation-owned course schema with bounded optional curriculum and, if approved, learning-specific publication metadata. Preserve required fields, modes, statuses, and existing records. |
| `Backend/models/Application.js` | Candidate progress/completion relationship because it already uniquely links youth/course and is accepted before enrollment. Avoid conflating application review, lesson progress, attendance, and certificate state without explicit subdocuments/policies. |
| `Backend/models/Users.js`, `Organisation.js` | Prefer no auth schema changes. Existing `role`, `createdByOrg`, `assignedInstructor` references, and organization records may be sufficient. |
| `Backend/models/` (new models, only if approved) | Consider `ClassSession`, `AttendanceRecord`, `Assessment`, `AssessmentAttempt`, and `Certificate`. No new user/instructor authentication model is required. |
| `Backend/routes/organisation/courses.js`, `controllers/organisation/courses.js` | Add scoped curriculum authoring and instructor assignment; resolve organization ID consistently and keep published-course behavior compatible. |
| `Backend/routes/youth/courses.js`, `controllers/youth/courses.js` | Add enrollment-authorized curriculum/classroom retrieval; do not expose private lessons to non-enrolled youth. |
| `Backend/routes/youth/applications.js`, `controllers/youth/applications.js` | Preserve application submission/withdrawal and expose learner progress only for the authenticated youth’s accepted relationship. |
| `Backend/routes/organisation/impact.js`, `controllers/organisation/impact.js` | Integrate learning completion and attendance reporting without removing manual outcome workflows; validate status transitions. |
| `Backend/routes/organisation/dashboard.js`, `controllers/organisation/dashboard.js` | Extend the existing organization dashboard with instructor/learner/schedule aggregates using owner-scoped queries. |
| `Backend/routes/admin/`, `controllers/admin/` | Add platform learning metrics and moderation controls only after policy and new domain records are established. |
| `Backend/server.js` | Mount any new API routers while preserving auth routes, Mongo connection, Socket.IO, and notification setup. |
| `Backend/services/notificationService.js`, `models/Notification.js` | Add explicit notification types and references for course lessons/classes/certificates only as required; retain existing notification enum/types. |
| `Backend/tests/` | Add model compatibility, access-boundary, progress/idempotency, attendance replay, and certificate eligibility tests. Existing tests to extend include `userCourseSchema.test.js`, `orgDashboard.test.js`, `courseGroupChatEnrollment.test.js`, and auth regression tests. |
| `frontend/src/App.jsx`, `components/common/Navbar.jsx` | Add routes/nav entries inside current role guards; do not create auth screens or change route identity semantics. |
| `frontend/src/pages/youth/MyCourses.jsx`, `pages/youth/Home.jsx`, `pages/youth/CourseDetail.jsx` | Adapt for enrolled/in-progress learning and classroom links while retaining course discovery and application UX. |
| `frontend/src/pages/organisation/CourseForm.jsx`, `CourseDetail.jsx`, `Dashboard.jsx`, `Impact.jsx` | Add curriculum authoring, course-scoped instructor management, schedule/attendance, and LMS reporting. Keep current applications/outcomes. |
| `frontend/src/pages/admin/Dashboard.jsx` and existing admin pages | Add LMS-level overview/reporting without replacing existing user/org moderation. |
| `frontend/src/services/courseService.js`, `applicationService.js`, `impactService.js`, `orgDashboardService.js` | Add API functions in the existing Axios/auth-interceptor pattern. |
| `frontend/src/components/` (new classroom, curriculum, session, attendance, assessment, certificate UI as approved) | Adapt design concepts from 2.0, especially `CourseCurriculumEditor`, `LearnerClassroomPage`, `InstructorPhysicalClassManager`, and certificate views; reimplement in existing JSX and styling conventions. |

## 13. API endpoints that may need extension or creation

Existing primary endpoints to preserve:

- Youth: `GET /api/youth/courses`, `GET /api/youth/courses/:id`, `POST /api/youth/applications/:courseId`, `GET /api/youth/applications`, `GET/POST /api/youth/outcomes`.
- Organisation: `POST/GET /api/org/courses`, `GET/PUT /api/org/courses/:id`, publish/close, `/api/org/applications`, `/api/org/dashboard`, and `/api/org/impact/*`.
- Admin: `/api/admin/courses/*`, `/api/admin/users/*`, `/api/admin/organisations/*`, and `/api/admin/analytics/*`.

Candidate endpoints (proposals, **not implemented**):

| Capability | Candidate endpoint shape |
|---|---|
| Course curriculum authoring/retrieval | `PUT /api/org/courses/:courseId/curriculum`; `GET /api/youth/courses/:courseId/curriculum` guarded to accepted learners. |
| Progress | `GET /api/youth/applications/:applicationId/progress`; `POST /api/youth/applications/:applicationId/lessons/:lessonId/complete`. |
| Instructor assignment/roster | `PATCH /api/org/courses/:courseId/instructor`; `GET /api/org/courses/:courseId/learners`, with owner-organization and member checks. |
| Physical class sessions | `POST/GET /api/org/courses/:courseId/classes`; `GET /api/youth/classes`; `POST /api/youth/classes/check-in`. |
| Attendance reports | `GET /api/org/courses/:courseId/attendance`; any manual correction must record actor and reason. |
| Assessments | `POST/GET /api/org/courses/:courseId/assessments`; `POST /api/youth/assessments/:assessmentId/attempts`; `GET /api/youth/assessments/:assessmentId/results`. |
| Certificates | `GET /api/youth/certificates`; `GET /api/certificates/verify/:verificationId`. |
| Admin monitoring | Extend `/api/admin/analytics/*` or add an admin learning report route with bounded pagination and aggregate-only access where possible. |

Endpoint names should be finalized against existing route conventions and API response helpers before implementation. This list does not authorize creating routes or changing data.

## 14. Models that may need extension or creation

| Model | Status in primary | Recommendation |
|---|---|---|
| `Course` | **ALREADY IMPLEMENTED**, LMS fields missing | Extend additively for curriculum and resource metadata. Existing `deliveryMode`, `location`, dates, `assignedInstructor`, and organization ownership are reusable. |
| `Application` | **ALREADY IMPLEMENTED**, learner-course admission relationship | Reuse accepted applications as the starting enrollment authority. Add only reviewed progress fields or a normalized related record; keep application status/history intact. |
| `User`, `Organisation` | **ALREADY IMPLEMENTED** | No new login model, provider, or global role. Use current accounts and organization membership fields. |
| `ClassSession` | **NOT IMPLEMENTED** | Likely new, course/organisation/instructor-scoped record with absolute timestamps, display timezone, location, lifecycle, and a bounded check-in window. |
| `AttendanceRecord` | **NOT IMPLEMENTED** | Likely new, unique session/application (or session/user) record with status, timestamp, actor/source, and audit-safe correction semantics. |
| `Assessment` / `AssessmentAttempt` | **NOT IMPLEMENTED** | New, separately bounded records for definitions, attempts, grading, and eligibility; do not place unbounded attempts in a course/application array. |
| `Certificate` | **NOT IMPLEMENTED** | New immutable issuance record with unique learner/course eligibility and unguessable verification identifier; define revocation before public verification. |
| `Notification` | Existing model | Add only necessary enum types/references if new events are introduced; no replacement notification store. |

## 15. Frontend components that can be reused or adapted

**Primary-app reuse:** `frontend/src/components/common/Navbar.jsx`, `Button.jsx`, `Input.jsx`, `Loader.jsx`, `CourseCard.jsx`, and the existing learner/organisation/admin page shells. Existing auth context and Axios services already attach the primary JWT. Keep current application, notifications, profile, group chat, and course-call components operational.

**2.0 as design/behavior references only:**

- `apps/web/src/components/CourseCurriculumEditor.tsx` and `CourseDraftForm.tsx` for bounded curriculum authoring.
- `apps/web/src/pages/LearnerDashboardPage.tsx`, `LearnerClassroomPage.tsx`, `LearnerClassesPage.tsx`, and `LearnerCertificatesPage.tsx` for learner learning UI.
- `apps/web/src/components/InstructorPhysicalClassManager.tsx` and `pages/InstructorDashboardPage.tsx` for instructor workflows.
- `apps/web/src/pages/RoleDashboardPage.tsx` for institution workspace shape, including its explicit caveats.
- `apps/web/src/pages/AdminOverviewPage.tsx` for admin overview patterns.

These are TypeScript/ES-module components that consume 2.0-specific contracts, API paths, auth context, roles, and visual styles. Rebuild/adapt the UX in the original app’s JSX, existing routes, design tokens, and services; do not copy files verbatim.

## 16. Security and data-integrity risks

1. **Authentication replacement/role drift:** adopting 2.0 account roles or token checks would strand existing users and break current permission guards. Keep old JWT/session contracts.
2. **Cross-tenant access:** every new course, roster, curriculum, class, attendance, assessment, and certificate operation must verify course ownership and authenticated learner/member identity. Existing controller differences between `req.user.id` and `req.organizationId` make a route-by-route permission review necessary.
3. **Collection collision:** 2.0 `courses` and `applications` overlap by collection name but not by schema meaning. Never point 2.0 at the primary database.
4. **Enrollment split-brain:** old accepted `Application` versus 2.0 self-service `Enrollment` has different admission semantics. Do not create two sources of truth.
5. **Non-atomic capacity/application operations:** existing course application logic checks capacity and increments `filledSlots` in separate operations. Any new enrollment path must not bypass the existing unique `{ youth, course }` constraint or create oversubscription.
6. **Progress forgery:** lesson IDs, course completion, assessment scores, attendance, and certificate eligibility must be verified server-side. Do not accept client-computed percentages or completion flags.
7. **Attendance replay/impersonation:** one-time check-in must be session-bound, time-limited, enrollment-checked, rate-limited, and idempotent. QR scanning is not currently in either primary or 2.0 UI.
8. **Certificate integrity:** issuance must be idempotent; verification IDs must not leak learner private data; edits to curriculum or account state must not silently rewrite an issued record.
9. **Media safety:** old GridFS support is used for images/chat attachments; 2.0 uses direct HTTPS URLs and has no media upload configured. Validate URL schemes/host rules and avoid accepting unsafe arbitrary embeds.
10. **Notifications/contracts:** current notification type/reference enums are constrained. New event types must preserve old notification records and client behavior.
11. **Uncommitted reference state:** 2.0 currently has broad uncommitted code and documentation changes. It is not a stable baseline for copying or comparing only against upstream.
12. **No data changes in this audit:** all database recommendations are design-only pending developer approval.

## 17. Testing strategy

- **Compatibility baseline:** run existing backend tests and existing frontend build/E2E suite before any implementation; retain `authRegression.test.js`, `userCourseSchema.test.js`, `orgDashboard.test.js`, application, group-chat, notification, and call tests.
- **Model/backward compatibility:** instantiate/read legacy Course and Application shapes with new schemas; assert defaults do not change status, old serialization, existing unique indexes, or existing UI workflows.
- **Authorization:** test youth reads only own accepted-course learning data; organization staff see only assigned/owned courses; org admins are scoped to `createdByOrg`; organisation and admin privileges remain as they are today.
- **Progress:** test lesson belonging to course, enrollment ownership, idempotent completion, server-derived percentages, course edits, and status transitions.
- **Physical classes:** test timezone boundaries, future/ended session windows, invalid codes, non-enrolled users, duplicate check-in, replay, present/late/absent reporting, and instructor/organisation isolation.
- **Assessments/certificates:** test server-side grading, retake policy, threshold eligibility, idempotent issuance, public verification privacy, and immutable issuance records.
- **Frontend:** add focused tests to current React/Playwright harness for youth/instructor/org/admin routes, role guard navigation, legacy applications, and error/loading states.
- **Integration:** use a disposable test database/replica set where transaction/index behavior is relevant. Never point tests or migrations at production. Do not adopt 2.0 fixtures against the primary database.
- **2.0 evidence reviewed:** its API tests include course, enrollment, physical-class, certificate, auth, and admin tests; the reference test/build commands were inspected but not run as part of this audit.

## 18. Phased implementation roadmap

1. **Phase 0 — approve semantics and boundaries.** Decide application-to-enrollment mapping, instructor identity (`staff` candidate), trainee treatment, organization permissions, hybrid completion policy, and media hosting. Establish a clean source revision for the reference snapshot and keep the original app’s DB configuration unchanged.
2. **Phase 1 — online learning pilot.** Add optional course curriculum and learner lesson progress using accepted primary applications; reuse current youth and organisation accounts. Add server authorization, legacy-document compatibility tests, and a small learner classroom flow.
3. **Phase 2 — instructor and organisation workspace.** Add course-scoped staff assignment, learner roster/progress views, and organization reports. Correct organization scoping consistently before granting staff write access.
4. **Phase 3 — physical sessions and attendance.** Add schedule/session and attendance records, instructor controls, learner upcoming/history views, and secure check-in. Confirm whether manual code is sufficient or a QR UI is approved.
5. **Phase 4 — assessments and certificates.** Implement assessment/attempt/grading only with approved scoring/retake rules; issue certificates from server-verified evidence with idempotent unique records and verification.
6. **Phase 5 — hybrid rules and platform monitoring.** Define and implement unified lesson/attendance/assessment completion policy, then add admin-level aggregates and audit visibility. Preserve existing application, outcome, notification, chat, and call workflows at every phase.

## 19. Outstanding questions and decisions requiring developer approval

1. Does a learner continue to apply and wait for organisation acceptance, or should any courses support direct enrollment? Is accepted `Application` the durable enrollment record?
2. Should instructors be only organization-created `staff` accounts, may an `org_admin` teach, or are independent instructors required? The last option conflicts with “no new auth role/flow” unless a mapping is explicitly approved.
3. Are organization-created `trainee` accounts internal staff trainees, or should they ever receive the youth learner experience? Current authorization treats them as organization members/reviewers, not `youth`.
4. Which exact actions may `staff` perform (teach, edit curriculum, schedule classes, record attendance, mark completion)? How does `assignedInstructor` constrain those rights?
5. For hybrid courses, is attendance mandatory for completion/certificates? Do assessments, staff override, or application outcome answers count toward eligibility?
6. What assessment type, grading, pass threshold, retake, and learner-result visibility policies are required?
7. Are manual one-time attendance codes sufficient, or is camera-based QR scanning required? What offline, late-arrival, correction, and dispute policies apply?
8. How should old accepted, completed, withdrawn, and not-attended application records appear in a new LMS dashboard? Should any existing completion produce a certificate (default recommendation: no automatic historical issuance)?
9. Should curriculum be embedded in `Course` or held in separate module/lesson collections? What edit/versioning behavior is needed after learners have started?
10. What is the approved lesson video/resource hosting model? Can resources use external HTTPS URLs, or is an existing/new media service required?
11. Are certificates public-verifiable, revocable, downloadable, branded by organisation, or platform-wide?
12. What organization report visibility/retention rules apply to learner progress and attendance?
13. The reference worktree is dirty on `feature/skillbridge-2-foundation`. Which commit/working tree should be treated as the official 2.0 design reference after its pending changes are reviewed?
14. Confirm that no migration, new collection/index creation, database switch, environment change, auth change, or source implementation proceeds before reviewing and approving this audit.
                                                              