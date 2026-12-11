# Invitation Notifications Implementation Plan

> Execute inline using superpowers:executing-plans.

**Goal:** Let signed-in users find their pending maintainer invitations from a notification page and shortcut.
**Architecture:** Add an authenticated backend projection over existing governance proposals. Reuse account chrome, server reads, the narrow proxy allowlist and existing governance acceptance UI. No migration or duplicate invitation store.
**Tech Stack:** Next.js, React, TypeScript, PostgreSQL and existing Node/fixture tests.
**Spec:** ../specs/2026-12-05-invitation-notifications-design.md

## Constraints and review focus

Only the session owner can read their notifications; reject anonymous and bearer access. Exclude expired, superseded and no-longer-current invitations. Preserve direct login destinations, pagination, zero/error distinctions, public-safe fields and existing grants. Never manufacture notifications when the service is unavailable.

## Tasks

- [x] Add failing backend tests for private invitation projection, lifecycle, pagination and authorization.
- [x] Implement GET v2/me/notifications and permit its account login destination.
- [x] Add notification types/service, account page, shortcut with pending count and private GET proxy routing.
- [x] Test inbox, empty/failure states, login, account navigation, badge and direct proposal links.
- [x] Run backend integration/security tests, frontend suites and both builds; inspect actual desktop/mobile flows using isolated data.
- [x] Record deployment needs and final verification. No production changes or deployment.


## Verification and handoff

- Frontend: `npm test` passed 153/153 with no skipped tests; production build passed after the mobile header adjustment.
- Backend: governance/security/restructure regression passed 52/52, then the expanded notification suite passed 4/4 including a Google candidate and rejection of query-string recipient overrides. Backend production build passed.
- Browser: checked a real local fixture invitation in the notification page, followed its link to the exact proposal with Accept invitation visible, and verified desktop, 390px and 320px layouts. Header controls fit on phones; the normal viewport was restored.
- Local demonstration: http://127.0.0.1:3065/preview sets a cookie for an isolated fixture account and opens the preview on port 3064. It uses temporary local PostgreSQL data and sends no real invitations.
- Backend source: `/Users/jre2000kr/Desktop/projects/CrossOmics-notifications-api`, branch `codex/invitation-notifications`. This is an independent shared clone from backend origin/main, preserving the original backend checkout. Deploy the new endpoint and return-path allowlist with the frontend; no database migration is required. Production deployment has not been performed.
