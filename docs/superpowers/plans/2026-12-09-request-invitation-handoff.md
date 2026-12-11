# Request-to-invitation handoff

The user identified that applications already carry the applicant's Contributor ID. Connect a reviewed maintainer request to the governance form so authorized reviewers do not retype it. The public URL carries only the request UUID. Resolve candidate identity server-side through the existing private request-detail API, gated by current tool-management rights, matching tool, reviewed status, applicant not viewer, and no existing grant. Prefill a read-only Contributor ID and editable public name. Do not copy the private request reason into a public governance event.

Preserve policy 1.0: administrator invitations need administrator approval and candidate acceptance; member proposals need strict majority (the proposer's yes vote counts) and candidate acceptance. No backend permission or voting changes.

- Add failing client submission and route tests for identity handoff and private-reason isolation.
- Connect the private request link, server resolution and governance form props.
- Revise the guide to describe automatic identity and distinguish the two approval rules.
- Run relevant suites/build and verify the local reviewed-request handoff with disposable accounts.

## Verification

- Full frontend suite passed 162/162; isolated production build passed.
- Route tests cover current manager-only resolution, matching Tool, reviewed status, rejection of pending/declined/admin-role/wrong-Tool requests, and no private application reason in the governance page.
- Client test verifies the read-only ID and prefilled public name are sent by the existing governance command handler while its public reason starts blank.
- Verified the live local administrator's reviewed-request link to the real governance form: the URL contains only the request UUID, the candidate ID/name are filled, and the public reason is empty.
- Backend voting and authorization policy is unchanged: administrator invitations use one administrator approval; member proposals require floor(N/2)+1, including the proposer; candidate acceptance is required.
