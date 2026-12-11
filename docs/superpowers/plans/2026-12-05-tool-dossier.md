# Tool Dossier Implementation Plan

> Execute inline using superpowers:executing-plans. This is one cohesive UI change in the current branch.

**Goal:** Apply the user-selected sidebar dossier to the Tool detail page.
**Architecture:** Extend the server-rendered ToolOverview to own the header layout. Pass navigation and authorized actions as React slots; reuse CompactCredits and existing lineage state.
**Tech Stack:** Next.js, React, TypeScript, existing CSS and Node tests.
**Spec:** ../specs/2026-12-05-tool-dossier-design.md

## Constraints and review focus

No fabricated credits or metrics, no new dependencies, no separators, no permission changes. Check absent authors, long lists, citations equal to zero, optional modalities, long repository/tool text, and narrow layouts.

## Task: Apply and verify the dossier

- [x] Extend the existing overview interaction test to require separated introduction/authors and a facts/maintainers aside; observe failure.
- [x] Update ToolOverview.tsx and page.tsx to render the selected layout with existing action controls.
- [x] Replace the superseded overview CSS with a responsive header/dossier layout.
- [x] Run focused tests, the complete isolated suite and the production build.
- [x] Inspect desktop, author expansion, mobile, lineage and repository navigation; record results here.

## Verification

- The existing overview interaction test first failed because no facts aside existed, then passed after the selected layout was applied.
- Focused repository/overview interactions: 10/10; full isolated suite: 149/149. Production build and git diff whitespace check passed.
- Browser verified the actual STAR header, nine-author expansion/collapse, lineage reveal/hide and View details navigation to NuSTAR.
- At 390px the facts card stacks below the introduction and actions; document scroll width equals viewport width. The temporary viewport override was reset.
- Reviewed changes against the selected prototype: no divider lines, no full-width metadata panel, no new data or permissions. No deployment performed.
