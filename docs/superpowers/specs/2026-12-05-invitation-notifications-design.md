# Invitation notifications

The user requested a notification page and a shortcut for received maintainer invitations.

Provide a Notifications shortcut beside the signed-in account control, with the number of actionable invitations. Also add Notifications to account navigation. The private page lists the tool, inviter, public reason, expiry and a View invitation link directly to the existing proposal in Team and proposals. Preserve the existing candidate acceptance and authorization flow.

Derive pending invitations from governance state instead of duplicating invitation records. A private authenticated GET v2/me/notifications returns only the signed-in candidate's unexpired awaiting_acceptance invite/add/transfer proposals whose membership and policy snapshots remain current. Accepted, superseded, expired, voting-only and other users' proposals are excluded. Paginate twenty per page and expose an accurate total. Do not introduce an unread/read state or describe the badge as an unread count.

The header refreshes the count when focused and periodically while visible. Anonymous viewers see no notification shortcut or private counts. Older services and failures produce an explicit unavailable page, never a false empty inbox. No email delivery, real invitations, permission changes or production writes are included.

The paired backend implementation uses an independent checkout at /Users/jre2000kr/Desktop/projects/CrossOmics-notifications-api on codex/invitation-notifications. The managed-worktree creation tool did not return and created no checkout; the original backend checkout and branch remain untouched.
