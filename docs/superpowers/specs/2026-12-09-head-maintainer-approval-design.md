# Head maintainer approval for new team members

Status: approved by the user: a platform administrator designates the head from current maintainers.

## Intent

Replace majority approval for adding a tool maintainer with approval from that tool's head maintainer. The applicant must still accept before access begins. Applicant identity continues to come from the private role request automatically.

## Current behavior

Policy 1.0 has a flat maintainer set and no head role. A member's add proposal needs floor(N/2)+1 approvals, including the proposer. A platform administrator can issue an invitation directly. Both routes require candidate acceptance. Public governance events are hashed and signed; pending proposals capture their membership and policy versions.

## Proposed approach

Explicitly record one head maintainer per tool. Appointment method: a platform administrator designates an existing maintainer. This avoids treating ordering, author credit or submission ownership as authority.

For adding members, an ordinary maintainer may prepare a proposal, but their submission does not count as head approval. The current head's approval makes it ready for candidate acceptance. A proposal submitted by the head already includes that approval. Other maintainers cannot substitute several votes for the head's approval. Keep the existing administrator invitation route.

## State, migration and records

Use a versioned policy transition recorded as a new public event; never rewrite existing signed history. Record head appointment/replacement with the actor, public reason and authority reference. Supersede pending proposals affected by the policy or head change so they cannot reuse stale authority. Existing tools must not silently promote their first member to head. Until a head is explicitly appointed under the recommended approach, administrator invitations remain available and member additions explain that head appointment is needed.

A head who leaves or loses membership must cease to have head authority. Do not automatically promote another member. Administrator reassignment restores the approval route.

## Scope

Update backend authorization and proposal evaluation, frontend head labels and approval controls, request-to-proposal handoff messaging, and the maintainer guide flow. Majority rules for removal and handoff are outside this request and remain unchanged unless the user expands scope. Platform administrator assignment is unchanged.

## Verification

Test ordinary member proposals, head proposals and head approval, rejection of non-head approval, applicant acceptance before/after approval, administrator invitations, missing head, reassignment/removal and stale proposals, current private request identity handoff, and append-only evidence consistency. Run relevant backend and frontend regressions and builds.
