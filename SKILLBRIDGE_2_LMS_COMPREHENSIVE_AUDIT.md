# SkillBridge 2.0 LMS Comprehensive Audit

## Executive summary

**Recommendation: do not treat the current application as production-ready for high-stakes learner records or assessment delivery.** The primary LMS flows exist, including course authoring, ordered curriculum items, learner classrooms, online assessment submission, instructor grading, attendance, messaging, and certificate issuance. However, the current code has two high-priority security issues and several gaps that prevent the integrated assignment workflow from meeting its stated acceptance criteria.

The most urgent issues are:

1. **Revoked/deactivated user accounts can contninue using previously issued web access tokens.** The authorization middleware does not reject inactive or deleted accounts, and web access tokens default to a 30-day lifetime.
2. **The authenticated learner course catalogue returns full course documents, including assessment answer keys.** The learner-safe assessment serializer is used in the classroom endpoint but not in the catalogue endpoint.
3. **Assignment file submissions, cohort/class targeting, and assignment-specific instructor routing are not enforced end to end.**
4. **Curriculum edits can remove or alter assessment items that have existing submissions without preserving a reviewable published version.**
5. **Current automated checks are mixed:** backend tests and the production frontend build pass, while frontend lint and five Playwright tests fail.

This is a repository-only audit of the current working tree. No application source code was changed for the audit. No live database, production environment, credentials, cloud bucket, email provider, or deployed API was accessed. The configured database name and external-service readiness therefore remain unverified. The worktree contains changes from earlier feature work and Playwright output; this report assesses the code as currently present, not a clean release commit.

## Scope and evidence boundaries

- Primary application: [`Backend/`](Backend/) and [`frontend/`](frontend/).
- A separate nested [`FursaHub/`](FursaHub/) project is also present and uses a different, legacy application structure. It should not be confused with the primary root application when building, testing, or deploying.
- The database connection reads `MONGO_URI`, `MONGODB_URI`, or `DATABASE_URL`; code does **not** enforce that the selected database is named `SkillBridge2`. No secret values were read.
- Browser E2E tests use mocked API responses and a Vite preview. They are useful for UI behavior but do not prove a real API/database/storage workflow.
- Findings below distinguish code-verified behavior from environment-dependent questions.

## Architecture and data model

| Area | Current implementation |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, Axios, TipTap rich-text editing, Socket.IO client, and Capacitor Android support. Installed versions observed locally: React/React DOM 19.2.7 and Vite 8.0.16. |
| Backend | Node.js 24.13.0, Express 5, Mongoose 9, Socket.IO, JWT authentication, bcryptjs, PostHog, and AWS SDK S3 helpers. Installed versions observed locally: Express 5.3.0 and Mongoose 9.11.2. |
| Persistence | MongoDB through Mongoose. Database selection is environment-driven; actual target database and deployment configuration were not verified. |
| Course ownership | Courses carry an organisation owner and optional course-level assigned instructor. Curriculum-management middleware scopes courses to the organisation and checks staff course assignment. |
| Curriculum | Curriculum is embedded in `Course` as ordered sections, then ordered item records (`lesson`, `assignment`, `quiz`, `reading`, `video`, `resource`). Each item can contain ordered typed content blocks, including an `assessment` block. See [`Backend/models/course.js`](Backend/models/course.js). |
| Submissions and grades | Assessment submissions are embedded in each learner's `Application`; submissions reference course item/block IDs. This reuses the existing application/grading data rather than creating a second assessment collection. See [`Backend/models/Application.js`](Backend/models/Application.js). |
| Course media | Author-uploaded PDFs, images, and videos use a staged S3-compatible upload and signed-download service. This does not currently provide a student assignment-attachment upload path. See [`Backend/services/courseMediaStorage.js`](Backend/services/courseMediaStorage.js). |
| Startup | The server calls `connectDB()` without awaiting the connection before it starts listening. The connection helper exits on failure, but there is no explicit readiness gate before accepting requests. See [`Backend/server.js`](Backend/server.js) and [`Backend/config/db.js`](Backend/config/db.js). |

## Findings

### P1 — Deactivated or deleted users can retain API access through an existing JWT

**Evidence:** [`Backend/middleware/auth.js`](Backend/middleware/auth.js) verifies the token and checks only `isSuspended` for user roles. It does not reject an absent user record or check `isActive`. [`Backend/controllers/admin/users.js`](Backend/controllers/admin/users.js) deactivates an account by setting `isActive = false`. [`Backend/utils/generateToken.js`](Backend/utils/generateToken.js) defaults tokens to 30 days. The admin-role middleware trusts the JWT role claim.

**Impact:** a deactivated user, including an administrator, can continue making protected requests with the existing token until it expires. A token for a deleted user also passes the central check when the database lookup returns no user. This undermines account deactivation and can leave administrative or learner data accessible after revocation.

**Recommended correction:** make authentication fail closed when the account no longer exists; validate current `isActive`, suspension, and role state centrally; invalidate relevant sessions when access is revoked; and shorten web access-token lifetimes or move web clients to revocable refresh sessions. Add regression tests for inactive, suspended, deleted, and role-changed accounts.

### P1 — Learner course catalogue can disclose quiz answer keys and internal course fields

**Evidence:** `GET /api/youth/courses` is protected for youth users in [`Backend/routes/youth/courses.js`](Backend/routes/youth/courses.js), but [`getAllCourses`](Backend/controllers/youth/courses.js) loads course documents and returns `courseDoc.toObject()` without a learner-safe projection or curriculum sanitization. That response includes assessment content and other course fields. The `learnerSafeContentBlocks` helper removes `correctAnswer`, but it is applied in the accepted-learner classroom response, not in this course-list path. The public catalogue uses a safer summary builder in [`Backend/routes/publicCourses.js`](Backend/routes/publicCourses.js).

**Impact:** any authenticated youth account can query the course catalogue and receive configured assessment answer keys before enrollment or an attempt. The unprojected course object also includes internal fields such as enrolled learner identifiers.

**Recommended correction:** make the youth catalogue return an explicit summary projection, omit curriculum and private/internal fields, and apply a shared learner-safe serializer to every learner-facing curriculum response. Add a route-level serialization test that asserts answer keys and learner IDs never appear.

### P1 — Assignment attachments are presented as accepted formats but cannot be submitted safely

**Evidence:** [`frontend/src/components/CurriculumEditor.jsx`](frontend/src/components/CurriculumEditor.jsx) lets authors choose accepted formats such as PDF, Word, PowerPoint, images, and video. [`frontend/src/components/LearningContentBlock.jsx`](frontend/src/components/LearningContentBlock.jsx) presents a required written-answer field for assignments but no file input or upload flow. [`Backend/controllers/youth/assessments.js`](Backend/controllers/youth/assessments.js) accepts caller-supplied `files` metadata and URLs in the JSON body; it does not upload bytes, bind the file to the course/learner, enforce `allowedFormats`, or verify that the URL is a stored submission asset. The S3 service is for course content media, not learner submissions.

**Impact:** students cannot complete the advertised document-based workflow in the classroom. If a client submits file metadata directly, the backend stores untrusted URLs rather than a verified attachment, leaving instructors without a dependable private document-review path.

**Recommended correction:** implement a separate authenticated submission-upload flow with allowlisted MIME/signature checks, size limits, private object keys tied to learner/application/assessment, signed instructor downloads, and ownership checks. Enforce the configured accepted formats at submission time. Do not treat arbitrary URLs as uploaded files.

### P1 — Assignment audience and instructor targeting are stored but not enforced

**Evidence:** the authoring UI supports `audienceScope` (`course`, `cohort`, `class`), cohort/class ID text fields, and an `assignedInstructor` ID in [`frontend/src/components/CurriculumEditor.jsx`](frontend/src/components/CurriculumEditor.jsx). The validator accepts these values in [`Backend/utils/courseContentBlocks.js`](Backend/utils/courseContentBlocks.js). However, learner assessment listing and submission in [`Backend/controllers/youth/assessments.js`](Backend/controllers/youth/assessments.js) select assessments based on an accepted course application and do not filter by those assignment fields. Instructor review authorization in [`Backend/controllers/organisation/assessments.js`](Backend/controllers/organisation/assessments.js) checks course ownership and the course-level assigned instructor, not the assessment's `assignedInstructor`.

**Impact:** a cohort/class-only assignment can appear to all accepted learners, and an assignment-specific instructor selection does not route grading responsibility. The UI can therefore save targeting metadata that has no effect on access or workflow.

**Recommended correction:** define the canonical cohort/class membership model and enforce targeting on every learner list, classroom, submission, and grading endpoint. Validate assignment instructor IDs against active organization staff and use them in instructor queue authorization/routing. If cohort/class targeting is not ready, remove or clearly disable those controls rather than implying enforcement.

### P1 — Published course edits can orphan existing submissions and grades

**Evidence:** [`Backend/controllers/organisation/curriculum.js`](Backend/controllers/organisation/curriculum.js) replaces curriculum content on update. Section/item deletion checks learner lesson-completion records, but does not check `Application.assessmentSubmissions`. The instructor submission query in [`Backend/controllers/organisation/assessments.js`](Backend/controllers/organisation/assessments.js) builds a map from the *current* curriculum and filters submissions to assessment block IDs still in that map. The course model has no published curriculum-version snapshot. Course editing is permitted again after closing a published course.

**Impact:** deleting or replacing an assessment with existing submissions can leave the submission/grade data in the database but make it invisible in the instructor review workspace. Reusing an assessment ID while changing its instructions/questions can also make historical work appear against changed content. This does not meet the requirement that published grades and submissions remain reviewable and never be silently overwritten.

**Recommended correction:** introduce immutable published curriculum versions or an equivalent assessment snapshot linked from every submission. Before deleting or changing an item with submissions, block the operation or require an explicit migration/archive workflow. Ensure grading history remains visible even when the current curriculum no longer contains the item.

### P2 — Saved drafts and returned assignments are not resumable in the learner classroom

**Evidence:** [`Backend/controllers/youth/courses.js`](Backend/controllers/youth/courses.js) returns assessment submission statuses, including drafts, in the classroom response. [`frontend/src/components/LearningContentBlock.jsx`](frontend/src/components/LearningContentBlock.jsx) treats any matching submission as final display state and hides the form. It does not distinguish `draft` or `returned` from a completed submission.

**Impact:** after a learner saves an assignment draft and reloads the classroom, the answer form is hidden; a returned assignment likewise has no visible resubmission path. The backend has a `returned` state, but the normal classroom UI cannot act on it.

**Recommended correction:** return editable draft data to the learner and hydrate the form from it. Keep the form enabled for returned work, preserve the attempt/revision history, and only lock the form for statuses that are truly final.

### P2 — Assignment grading scale and rubric configuration are inconsistent

**Evidence:** authors can configure `maxMarks` up to 100,000 in [`Backend/utils/courseContentBlocks.js`](Backend/utils/courseContentBlocks.js) and the curriculum UI. The grading endpoint and instructor forms accept scores only from 0 to 100 in [`Backend/controllers/organisation/assessments.js`](Backend/controllers/organisation/assessments.js) and [`frontend/src/pages/instructor/Assessments.jsx`](frontend/src/pages/instructor/Assessments.jsx). The learner gradebook calculates `score / maxMarks` and labels the result as a percentage in [`Backend/controllers/youth/assessments.js`](Backend/controllers/youth/assessments.js). Rubric criteria can be authored, and the API accepts `rubricResults`, but the instructor grading forms submit only score and feedback.

**Impact:** a configured maximum other than 100 produces contradictory marks and percentages. For example, an instructor-entered score of 80 is stored on a 100-point scale even if the assignment maximum is 50. Rubric criteria are visible configuration but are not actually scored in the instructor workflow.

**Recommended correction:** choose and document one score model (raw marks bounded by `maxMarks`, or normalized percentages with consistent display conversion); validate passing marks against the maximum; and either implement criterion-level rubric grading end to end or remove the rubric claim from the UI.

### P2 — Assignment grading and late-submission selections do not consistently control behavior

**Evidence:** assignment content accepts `gradingMethod` and late-submission policies in [`Backend/utils/courseContentBlocks.js`](Backend/utils/courseContentBlocks.js). In [`Backend/controllers/youth/assessments.js`](Backend/controllers/youth/assessments.js), assignments are excluded from automatic grading regardless of the configured grading method. The late check rejects only `not_allowed`; `allowed_with_penalty` has no penalty handling. The UI offers `automatic`, `mixed`, and `allowed_with_penalty`.

**Impact:** configuration can promise automatic/mixed grading or late penalties that are not applied. The author cannot reliably predict whether a submission will be auto-graded or what a late submission will do.

**Recommended correction:** define the supported behavior for each setting, enforce it server-side, and disable unavailable choices until implemented. Include tests for manual/automatic/mixed modes and each late policy at and after the deadline.

### P2 — Login and registration routes lack application-level rate limits

**Evidence:** [`Backend/routes/auth/youthAuth.js`](Backend/routes/auth/youthAuth.js) and [`Backend/routes/auth/orgAuth.js`](Backend/routes/auth/orgAuth.js) expose public registration/login routes without route-level limiters. Rate limiting is present on selected Google-auth, session, call, and push-token routes, but not these password endpoints. No failed-login counter or lockout is defined on the user model.

**Impact:** absent a separate verified gateway control, password endpoints can be repeatedly attempted, increasing credential-stuffing and brute-force risk.

**Recommended correction:** add tested rate limits for login, registration, password reset, and verification flows. Use trusted proxy configuration and combine IP limits with account-aware throttling without enabling easy account-lockout denial of service. Confirm any upstream WAF controls separately.

### P2 — Organization suspension is not consistently enforced on course-management routes

**Evidence:** [`Backend/middleware/isOrganisation.js`](Backend/middleware/isOrganisation.js) immediately allows any token whose role claim is `organisation`, without reloading current organization status. Some sensitive paths correctly re-check status (`publishCourse`, `isCurriculumManager`, `isOrgAdmin`), but routes such as create/update/close/archive/delete and publication-readiness use `isOrganisation` and their handlers do not consistently re-check that the organization is active and approved.

**Impact:** an organization with an already-issued token can continue some course-management operations after suspension/deactivation, even though it cannot log in again and cannot use routes that perform explicit status checks.

**Recommended correction:** have the organization authorization middleware validate current `isActive` and approved status centrally, and test that suspension blocks all organization write/read paths consistently.

### P2 — Learner catalogue query is unbounded and interprets raw search input as a regex

**Evidence:** [`getAllCourses`](Backend/controllers/youth/courses.js) has no pagination or result limit and places the supplied search string directly into case-insensitive MongoDB `$regex` filters. The public catalogue in [`Backend/routes/publicCourses.js`](Backend/routes/publicCourses.js) already escapes search input, bounds its length, and paginates results.

**Impact:** a youth caller can trigger expensive regex matching and large unbounded result reads as the catalogue grows. Returning full documents compounds response size and data exposure.

**Recommended correction:** route clients through the bounded public catalogue where appropriate, or bring equivalent escaping, input length caps, projections, and pagination to the youth endpoint.

### P2 — Instructor queue can silently omit submissions

**Evidence:** [`getAssessmentSubmissions`](Backend/controllers/organisation/assessments.js) limits its application query to 100 records without pagination. [`frontend/src/pages/instructor/Assessments.jsx`](frontend/src/pages/instructor/Assessments.jsx) catches per-course submission-fetch errors and converts them to empty lists.

**Impact:** courses with more than 100 recently updated applications can have older submissions omitted; authorization or network failures can be displayed as “No assessment submissions are pending.”

**Recommended correction:** paginate the instructor queue and report partial course-load failures explicitly instead of converting them into empty success results.

### P2 — Database readiness is not gated before the HTTP server starts

**Evidence:** [`Backend/server.js`](Backend/server.js) invokes `connectDB()` without awaiting it and starts listening immediately afterward. [`Backend/config/db.js`](Backend/config/db.js) exits the process after a connection failure, but no readiness state prevents requests from arriving during connection setup.

**Impact:** deployment probes may see an HTTP listener before the database is ready, and initial requests may hang or fail while Mongoose is connecting. There is no separate readiness endpoint shown in the server setup.

**Recommended correction:** await the initial database connection before listening, expose liveness/readiness separately, and ensure the deployment platform gates traffic on readiness.

### P2 — Request body limit is much smaller than the curriculum's advertised size

**Evidence:** [`Backend/server.js`](Backend/server.js) uses `express.json()` with its default body-size limit. The curriculum schema and content validator permit serialized curriculum payloads up to 10 MiB in [`Backend/models/course.js`](Backend/models/course.js) and [`Backend/utils/courseContentBlocks.js`](Backend/utils/courseContentBlocks.js).

**Impact:** large but schema-valid rich-text/curriculum updates can be rejected by the JSON parser before reaching the curriculum validator. The application therefore has conflicting effective limits.

**Recommended correction:** define an intentional request-size limit consistent with the accepted curriculum maximum (or lower the schema/UI maximum consistently), and test oversized requests at the boundary.

### P2 — Several platform-admin navigation routes are explicit placeholders

**Evidence:** [`frontend/src/App.jsx`](frontend/src/App.jsx) routes platform analytics, applications, learning, attendance, certificates, reports, and activity to [`frontend/src/pages/admin/PlannedFeature.jsx`](frontend/src/pages/admin/PlannedFeature.jsx). The page explicitly says “Feature unavailable.” Some organisation-level attendance and certificate APIs exist, but these do not provide the corresponding platform-wide admin oversight.

**Impact:** the admin navigation presents areas that are not implemented as usable administration features. This is a readiness gap if platform-wide oversight is a launch requirement.

**Recommended correction:** either implement and test the required platform-level workflows or remove/label unavailable navigation before launch. Keep admin functions distinct from organisation-owned data access.

### P3 — Typed curriculum content remains an explicit allowlist, not arbitrary content types

**Evidence:** [`Backend/utils/courseContentBlocks.js`](Backend/utils/courseContentBlocks.js) and [`Backend/models/course.js`](Backend/models/course.js) allow known block types only. Text documents are accepted as a `doc` with an array of child nodes; rendering is handled by the known learner content components.

**Impact:** a new/custom block type is rejected until both the backend contract and learner/editor rendering support it. This is safer than accepting arbitrary block types but differs from a promise that every possible type is accepted.

**Recommended correction:** document the supported content contract and extend it intentionally as a versioned type. Avoid bypassing validation or rendering arbitrary HTML to address “unsupported type” errors.

## Feature and workflow matrix

| Capability | Audit status | Notes |
|---|---|---|
| Organisation draft course creation and publication | **Implemented, partially verified** | Course draft, readiness, publish, close/archive, and ownership paths exist. Publication requires an active approved organisation and readiness checks. Live publication was not exercised. |
| Ordered modules and curriculum items | **Implemented** | Sections and typed items are persisted in course curriculum; items can be reordered and moved between modules. |
| Add/edit/preview/delete lessons, assignments, quizzes, reading, video, and resources | **Implemented, with content-contract limits** | Assignment and quiz are assessment-backed curriculum items. New arbitrary block types still require schema and renderer support. |
| Student classroom access | **Implemented** | Classroom endpoint requires an accepted application and returns ordered curriculum. Student course metadata/detail APIs are separate. |
| Assignment written answers | **Implemented, partially verified** | Written answer and comment are stored in the existing application submission architecture. |
| Assignment file submissions | **Not implemented end to end** | Accepted formats are author-configurable, but the learner classroom has no upload control or secure storage workflow. |
| Cohort/class targeting | **Metadata only; enforcement missing** | UI and schema carry targeting values, but learner assessment listing and submission do not enforce them. |
| Assignment-specific instructor routing | **Metadata only; enforcement missing** | Course-level instructor assignment is used; block-level instructor is not used by review authorization or queue routing. |
| Quiz auto grading | **Implemented, with configuration caveats** | Objective questions can be auto-graded. Assignment grading-method selection and penalty choices do not have matching behavior. |
| Manual grading and grade publication | **Implemented, partially verified** | Score/feedback drafts, publication, returned state, and learner gradebook APIs exist. Custom max-mark scales and rubric entry are inconsistent. |
| Student draft and returned-work resubmission | **Incomplete** | The classroom hides the form when a draft or returned submission is present. |
| Preserve grades/submissions through course edits | **Incomplete** | Curriculum mutations do not guard against existing assessment submissions or preserve published curriculum versions. |
| Online/physical/hybrid assessment metadata | **Partially implemented** | Assessment delivery mode is stored. Physical results can be recorded by an authorized curriculum manager; actual attendance/class association is not implied by this field. |
| Attendance and scheduled sessions | **Implemented, not live-verified** | Session, attendance-code, check-in, and instructor record routes exist. |
| Group messaging and calls | **Implemented, not live-verified** | Course group chat, attachments, membership, moderators, and calls are present in routes/services. |
| Certificates | **Implemented at organisation/learner level** | Templates, issue/revoke/download, learner listing, and public verification exist. Platform-wide admin certificate oversight is a placeholder. |
| Notifications and analytics | **Partial** | Notification routes and PostHog integration exist; platform admin reporting has explicit unavailable pages. |
| Real end-to-end acceptance flow | **Not verified** | Playwright uses API mocks; there was no live/non-production database and storage-backed acceptance run. |

## Acceptance-test assessment

The authoring and classroom code paths support the broad sequence of creating a draft course, adding a module, adding ordered lessons/assignments, reordering, and publishing. The persisted curriculum representation is ordered and includes assignment items.

The remaining acceptance criteria are not fully met:

1. **Create and save a draft assignment:** authoring and persistence paths exist; not verified against a live database.
2. **Show it in the chosen module position:** learner classroom sorts curriculum items by stored order and requires an accepted application.
3. **Submit student work:** written answers are supported; document/image/video upload requirements are not.
4. **Grade and publish:** score/feedback publication exists, but rubric grading and custom marks are inconsistent.
5. **Show results in the learner course:** only published grades are intended to be returned, but draft/returned workflow is not resumable and curriculum edits can orphan existing records.
6. **Target only a cohort/class and route to an assignment-specific instructor:** currently not enforced.
7. **Edit a published course without disturbing historical work:** no published curriculum snapshot/version workflow was found.

## Validation results

| Check | Result | Interpretation |
|---|---|---|
| Backend test suite | **148 passed** | Useful unit/controller coverage; does not establish a live database, object storage, or complete production workflow. |
| Frontend production build | **Passed** | Vite reports a main bundle of approximately 1.36 MB and a deprecated `inlineDynamicImports` option; review code splitting and update the deprecated configuration. |
| Frontend ESLint | **Failed** | 13 errors and 8 warnings across the current frontend. Resolve the errors before making lint a release gate. |
| Playwright | **31 passed, 5 failed** | Failures include duplicated “Welcome” text, ambiguous alert matching, a test expecting “Delete lesson” while the UI says “Delete item,” an obsolete landing-page heading, and duplicate “SkillBridge home” links. These appear to include test/UI expectation drift, but should be reconciled and rerun rather than waived. |
| Live integration / deployment | **Not run** | No live database or external service was contacted, so production configuration and real API/storage behavior are unverified. |

## Prioritized roadmap

### P1 — Immediate security and assessment-integrity blockers

1. **Fix central account-state authorization.** Reject missing, inactive, suspended, or role-changed accounts for every protected request; invalidate sessions on deactivation.
2. **Remove answer keys and private fields from learner catalogue responses.** Use explicit response projections and shared learner-safe serializers.
3. **Add regression tests** for deactivation/deletion and learner catalogue serialization.

### P1 — Complete the assignment workflow and preserve academic records

1. Implement secure private assignment uploads and instructor-only signed access; enforce accepted formats.
2. Enforce cohort/class audience rules and assignment-specific instructor ownership in the API, not only in editor metadata.
3. Add immutable published curriculum/assessment snapshots or equivalent safeguards; prevent deletion/replacement when submissions exist unless an explicit archive/migration operation is performed.
4. Make assignment drafts editable after reload and returned work resubmittable.
5. Normalize score/max-mark behavior and implement actual rubric scoring or remove the unused rubric controls.
6. Enforce configured grading and late-submission policies consistently.
7. Add a real non-production acceptance run using a disposable database, test users, and private storage. Exercise author → publish → learner submit → instructor grade/publish → learner result.

### P2 — Reliability, abuse controls, and operational completeness

1. Add login/registration/reset rate limits and verify any upstream controls.
2. Await database readiness before listening; add readiness/liveness checks.
3. Bound and paginate the youth course catalogue; escape search input and restrict response fields.
4. Paginate instructor submissions and surface per-course errors.
5. Align Express request-size and curriculum limits.
6. Decide whether platform-admin attendance, certificate, reporting, and audit screens are launch requirements; implement them or remove placeholder navigation.
7. Clear all frontend lint errors and reconcile the five failing Playwright expectations; rerun CI after changes.

### P3 — Maintainability and product clarity

1. Document the supported content-block contract and the extension process for new block types.
2. Split the main frontend bundle and remove the deprecated Vite option.
3. Clearly identify the root application versus the nested legacy `FursaHub/` project in developer and deployment documentation.

## Final recommendation

The core LMS foundation is present, and the integrated curriculum model is a sound starting point. The current implementation is **not yet ready for a production launch that depends on trustworthy assessment answers, reliable account revocation, secure assignment attachments, cohort-specific assignment access, or durable published grades**. Address the P1 security findings first, complete the P1 assignment/record-preservation work, then rerun the failing quality gates and execute a real non-production end-to-end acceptance test before approving launch.
