# Governance team page simplification

The user requested a less cluttered team/governance page while retaining all functions. Keep the existing blue and white site style, use one reading column, show compact member rows and pending proposals, and reveal secondary tasks inline. Remove the duplicate overview counters and sidebar. Keep existing authorization, command handlers, candidate prefill, evidence links and public log routes.

Implemented:
- Member rows retain profiles, public record IDs and authority links under Details.
- Pending proposals keep reasons, dates and status. Approval counts, snapshots and event links move under Proposal details. Approval/acceptance forms open only on request.
- Management, Update reviews, recommendations and membership policy use native disclosures. Pending review counts and service unavailability remain visible on the summary.
- Management links open the form on initial and repeated hash navigation; a linked reviewed request opens its prefilled form immediately. Hash IDs live outside details to avoid browser fragment expansion before React hydration.
- Existing command handlers, admin/head checks, receipt handling and privacy boundaries are unchanged.

Verification:
- Full frontend suite passed 166/166; production build and TypeScript passed.
- Disclosure navigation test reproduced repeated same-hash failure before the fix, then passed. Existing submission/candidate acceptance/request handoff regressions still pass.
- Browser verified desktop and 390px mobile layouts, no horizontal overflow, proposal form expansion, management deep links, recommendations and Update review disclosures. Reloading the management hash has no new hydration errors.
- Saved governance-simple-desktop.png and governance-simple-mobile.png in the session visualization directory.

## Selected direction: task first

The user selected 待办优先 from the four governance layout studies. Implemented a main pending-work column with blue proposal surfaces, status above the title, proposer and expiry metadata, and the existing approval/acceptance controls. Team membership is a quiet sidebar on desktop and follows pending work on mobile. Update reviews sit beneath proposals and open automatically when the returned queue is nonempty. Previous proposals remain available even when empty. Management, recommendations and membership rules retain their existing disclosures below the workspace. The heading says Needs your review only when every displayed open proposal is actionable by the viewer; otherwise it says Open proposals.

Verification: full frontend suite passed 166/166, TypeScript and isolated production build passed. Browser checked the proposal disclosure, sidebar management link, desktop composition and 390px mobile order/width (no horizontal overflow). Saved governance-task-first-desktop.png and governance-task-first-mobile.png. No backend authority or command changes.
