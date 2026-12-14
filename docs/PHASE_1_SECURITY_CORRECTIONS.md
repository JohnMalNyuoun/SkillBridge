# Phase 1 Security Corrections

## Scope

This phase implements the two requested corrections: authoritative account checks for protected requests and explicit learner-safe course/assessment serialization. It does not replace the authentication system, create new grading models, reset data, or change the web token lifetime.

## Problems corrected

### Account authorization and token revocation

- Protected requests previously trusted the JWT role, did not reject a missing user record, and did not consistently check `isActive`.
- Account state is now loaded from the database for each protected request. Missing accounts, inactive or suspended users, and organizations that are not active and approved are rejected. The database role must match the JWT role.
- User and organization accounts now have a `tokenVersion` field, defaulting to `0`. New access tokens carry that version; legacy tokens without the claim are treated as version `0`.
- User deactivation, organization rejection/suspension, and organization-member role or suspension changes increment the version and revoke associated refresh sessions. An old access token therefore remains invalid after reactivation or reinstatement.
- Invalid JWT identifiers and unsupported roles are rejected before authorization proceeds. If the account lookup fails because of a database error, the request fails closed.
- A physically deleted account is rejected because the database lookup returns no account. There is no soft-delete field or account-deletion endpoint in the inspected models/routes.

### Learner course and assessment data

- Learner catalogue responses now use a narrow database projection and an explicit serializer rather than returning a full course document.
- Learner course detail and public course responses share explicit safe projections for organizations, application questions, and curriculum summaries. Private organization contact details, assigned-instructor account records, enrolled learner IDs, and internal course fields are omitted.
- Classroom curriculum content is serialized by content type. Assessment questions retain learner-facing prompts/options but omit answer keys and private grading configuration.
- Catalogue course comments no longer expose the commenting learner's database ID.
- Learner assessment and gradebook endpoints continue to expose grades only when `gradePublished` is true. Authorized instructor grading responses retain the answer keys required for grading.

## Root causes

- Central authentication checked only a subset of user status and allowed authorization to continue when the user lookup returned no record. Role checks then relied on JWT claims.
- The web JWT had a 30-day lifetime and no refresh-session record, so revoking Android refresh sessions alone could not revoke an already-issued web access token.
- The youth course catalogue projected too broadly and serialized course documents wholesale. Other learner course responses had incomplete or inconsistent serialization.

## Files changed

### Authentication and account state

- `Backend/middleware/auth.js`
- `Backend/utils/generateToken.js`
- `Backend/services/authSessionService.js`
- `Backend/models/Users.js`
- `Backend/models/Organisation.js`
- `Backend/controllers/admin/users.js`
- `Backend/controllers/admin/organisations.js`
- `Backend/controllers/organisation/dashboard.js`

### Learner-safe serialization

- `Backend/controllers/youth/courses.js`
- `Backend/routes/publicCourses.js`
- `Backend/utils/learnerCourseSerializer.js` (new)

### Regression tests

- `Backend/tests/authRegression.test.js`
- `Backend/tests/accountRevocation.test.js` (new)
- `Backend/tests/authSession.test.js`
- `Backend/tests/orgDashboard.test.js`
- `Backend/tests/userCourseSchema.test.js`
- `Backend/tests/youthCourseClassroom.test.js`
- `Backend/tests/youthCourseSecurity.test.js` (new)

## Compatibility and migration

- No database reset or record migration is required. Existing accounts without a stored `tokenVersion` are treated as version `0`; the Mongoose schema supplies that default for new accounts.
- Existing JWTs without a `tokenVersion` claim continue to work for unchanged, active accounts. Status changes block them immediately; revocation/version increments keep them invalid after reactivation.
- Web access tokens remain at their existing 30-day lifetime to avoid breaking active sessions. Android retains its existing 15-minute access token and rotating 30-day refresh-session behavior.
- No deployment-time token migration is required. Future status/role mutation paths, including any external administrative scripts, must increment `tokenVersion` and revoke refresh sessions when the account is disabled or its privileges change.

## Verification

| Command | Result |
| --- | --- |
| `Set-Location Backend; npm test` | Passed: 165 tests, 0 failures. |
| `Set-Location frontend; npm run lint` | Failed: 13 errors and 8 warnings in frontend files unrelated to this backend-only phase (including existing React effect and Fast Refresh rules). |
| `Set-Location frontend; npm run build` | Passed. Vite reported the existing large-chunk warning and deprecated `inlineDynamicImports` option. |
| Frontend type check | Not configured in `frontend/package.json`; no type-check script is available. |
| `git diff --check` | Passed; no whitespace errors. |

The backend suite logs an intentionally simulated curriculum-save failure from its rollback test; the test passes and the final suite result is green.

Focused regression coverage verifies active and legacy tokens, inactive/suspended/missing accounts, role and token-version changes, administrator deactivation, organization status checks, learner-safe catalogue/detail/classroom/assessment responses, published-grade privacy, and instructor access to grading answers. These tests exercise controller response shapes without connecting to a live MongoDB instance.

## Remaining concerns and recommendations

- The web JWT remains valid for up to 30 days when no account state changes. The new database check supports immediate account revocation, but shortening the lifetime should wait until a compatible web refresh/renewal flow is implemented and deployed.
- There is no account deletion endpoint or soft-delete model in the inspected code. Missing accounts are denied; any future soft-delete implementation must also make the account ineligible and increment its token version.
- Every future account role/status mutation path—including scripts and administrative tools outside these controllers—must preserve the version-increment and refresh-session-revocation behavior.
- The full frontend lint command remains blocked by the listed unrelated lint errors. The production frontend build passes.
