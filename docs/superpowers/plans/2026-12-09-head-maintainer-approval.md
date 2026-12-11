# Head Maintainer Approval Implementation Plan

> Execute inline with superpowers:executing-plans, task by task.

**Goal:** Administrators appoint a head; only that head approves member additions before candidate acceptance.

**Architecture:** Policy 2.0 records a head actor and appointment event in signed governance state. Existing state upgrades through an appended policy event and supersedes open legacy proposals. Add proposals snapshot the head; administrator invitations and majority-based transfer/removal remain available.

**Tech Stack:** TypeScript, Next.js, PostgreSQL JSON projections, Node test runner.

**Spec:** ../specs/2026-12-09-head-maintainer-approval-design.md

## Global constraints

- Preserve historical hashes/signatures and current private request identity handoff.
- Never infer head authority from member ordering or author credits.
- Require applicant acceptance and administrator-only head designation.

## Review focus

- Non-head votes must not satisfy an add proposal.
- Reassignment, departure and revocation must invalidate stale head authority.
- Tools without a head require appointment or an administrator invitation.
- Existing signed state needs an explicit migration event, not an in-place history rewrite.
- Frontend controls must match backend enforcement, including private request handoff.

### Task 1: Versioned backend policy

Files: backend governance-types.ts, governance-policy.ts, governance-store.ts; tests/governance-policy.mjs and governance-integration.mjs.

- [x] Add and run failing tests for head-only add approval, admin designation, stale authority and legacy migration.
- [x] Implement policy 2.0 state and set_head command, head proposal snapshots and signed migration events.
- [x] Run policy and integration regressions, fix failures, and verify evidence.

### Task 2: Governance UI and guide

Files: frontend lib/community/governance.ts, GovernanceForms.tsx, GovernanceTeam.tsx, tool-maintainer guide; tests/governance.mjs and governance-forms.mjs.

- [x] Add and run failing capability/form tests for head assignment and approval.
- [x] Implement head labels, admin assignment, accurate proposal controls and approval wording.
- [x] Update the maintainer workflow and retain automatic applicant identity.

### Task 3: Complete verification

- [x] Run full frontend suite, relevant backend suites and both builds.
- [x] Verify actual local API flow using disposable accounts, including ordinary member rejection and candidate acceptance.
- [x] Record rollout notes and verification evidence.

## Verification and review

- Frontend full suite: 165/165; isolated production build passed; TypeScript passed.
- Backend relevant regression suite: 68/68 including head policy, real API flow, notifications, private applications, governance history and legacy migration; production build and TypeScript passed.
- Independent read-only review found no important authorization, stale-head or notification/UI mismatch. Improved the policy reference after its audit-detail finding: a failing dependency test reproduced the missing policy 2.0 reference, then the event references were fixed and the full relevant backend suite passed.
- Migration test starts a legacy policy 1.0 publisher, records an open majority proposal, restarts with current code and checks the historical event prefix is byte-for-byte unchanged. The new policy event supersedes that proposal; later authority dependencies include the migration event.
- Browser verified the local head receives Head approval needed, the link opens the correct proposal with only one required head approval, team membership shows Head maintainer, and the guide explains the two routes. Screenshot: head-approval-notification.png in the session visualization directory.
- Local disposable test fixture only; no production role grants or deployment. User's previous uncommitted work remains intact.
