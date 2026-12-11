# Role access requests implementation plan

> Implement inline with superpowers:executing-plans. Keep the existing frontend checkout and the dedicated CrossOmics-notifications-api backend branch, preserving all prior work.

**Goal:** Users submit role applications from the role guides; authorized administrators/maintainers receive actionable website notifications and can respond.

**Architecture:** Add private persisted role requests and a read-only reviewer authorization projection over existing admin/maintainer bindings. Extend the authenticated notification feed with pending review requests and unread responses. Reviewed applications continue into the existing invitation/acceptance or operator admin-grant workflows; this feature does not grant roles.

**Tech stack:** Existing Next.js/React/TypeScript and PostgreSQL. No new libraries or external messaging service.

## Decisions and constraints

- Two application types: tool maintainer for a published tool; platform administrator for a GitHub account.
- Applicant identity comes from the web session, not submitted IDs. Reasons are private to the applicant and authorized reviewers.
- Platform admins can review both types; current tool maintainers can review requests for their assigned tools. No self-review. Reviewer access follows current permissions, including revocation.
- Pending requests reach reviewers through Notifications; reviewed/declined responses reach the applicant. Notification counts represent items needing attention, not email or instant push delivery.
- Statuses: pending, reviewed (continue with the existing role workflow), declined. Responses never write role bindings or grant permissions.
- Duplicate pending applications, retry idempotency, bounded input, no available reviewer and old/unavailable backend states must be handled explicitly.
- Keep the existing invitation notifications working when the new migration has not been applied. No production deployment or real applications during testing.

## Tasks

- [x] Add failing backend tests for create/retry/duplicate, recipient scope, revocation, response delivery, ownership, CSRF, read receipts and no automatic role grant.
- [x] Add migration 008, private application store and session-only GET/POST endpoints, plus login return destinations.
- [x] Extend notification projection while preserving invitation behavior and pagination.
- [x] Add typed frontend service/proxy support, application form, personal/reviewer queue, detail/review page and notification rendering.
- [x] Link the application form from the two role guides and revise their flowcharts to use the site application process.
- [x] Run backend integration/security regression, frontend form/route tests and isolated builds; inspect desktop/mobile application and review flows using disposable local data.
- [x] Record required paired deployment and migration; clean up temporary test servers after verification.

## Review focus

Spoofed applicant/recipient IDs; revoked reviewers and self-review; concurrent duplicate creates/reviews; platform-admin requests from non-GitHub accounts; missing migration or zero eligible recipients; responses mistaken for role grants; applicant identifiers leaking in notification/list responses; private reasons copied into public governance automatically.


## Verification and deployment handoff

- Frontend suite: 159/159 passed, no skips, including the application form retry/provider behavior, reviewer actions, private routes and generalized notification rendering.
- Backend integration/security suites: 61/61 passed, no skips. The inherited Data API grant test failed first, then passed after applying the explicit revoke block in migration 008. Missing-table fallback, pagination and authorization revocation are covered.
- Both production builds pass. Frontend builds run in a disposable checkout so the active development server stays intact.
- Browser walkthrough used only disposable local accounts: submitted a STAR maintainer application, observed the maintainer notification, sent a private review response, observed it as the applicant, and marked it read (badge cleared). Submitted an administrator application and observed it in the administrator notification feed and review queue. Checked a 390px mobile form without horizontal overflow; restored the normal viewport.
- The single frontend preview remains on port 3064, connected to an isolated local backend. The account-switch helper on 3065 exposes only local demo users. Test runners have cleaned up their API servers/databases; the demonstration backend/database remain available for review.
- Local applicant preview: http://127.0.0.1:3065/applicant ; maintainer: http://127.0.0.1:3065/maintainer ; administrator: http://127.0.0.1:3065/admin . These are not production accounts.
- Backend source: `/Users/jre2000kr/Desktop/projects/CrossOmics-notifications-api`, branch `codex/invitation-notifications`. Apply migration 008 and deploy the paired backend/frontend to enable production use. See `docs/access-requests.md` in the backend checkout. No production deployment or actual role grants have been performed.
