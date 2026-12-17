# V19 — Organized community navigation and owner control

## Delivered
- Categorized Spanish sidebars for member and administration portals, with all planned sections visible and clickable.
- Existing home, profile, admin directory, events, notification status and sign-out flows are retained.
- Solicitudes opens the existing pending_verification member filter. Members opens the full directory. Calendar and Events share the existing events module; member Calendar is an agenda, not a new month-grid implementation.
- Planned sections display a clearly labeled Próximamente page, with no simulated administrative controls or new access grants.

## Next implementation requirements (not active yet)
1. Owner and delegated access: owner, administrator, moderator, event coordinator, and member. Each collaborator has a separate login and scoped, server-enforced permissions. Owner alone can grant/revoke privileged roles or transfer ownership through an explicit protected flow. Deny by default. No shared admin password for delegated access. Record role and permission changes; invalidate affected sessions on revocation.
2. Spaces: administrator-managed categories, ordering, space-level membership, and visibility; private support groups must not leak existence or content to unauthorized members. Member directory visibility is opt-in; never publish contact information by default.
3. Post moderation: per-space owner-configured approval policy (default to review before publishing for member-authored posts in initial rollout), pending/approved/rejected/removed states, author feedback, revision and re-review, reviewer identity and timestamps. Pending content must not appear to other members, in search, or notifications. Moderators can only act in assigned spaces.
4. Filtering: member search/status/category; posts by space, author, moderation status, date, tags; report queue by status, priority and space; configurable spam, link and keyword rules with human review. Do not use automated filters as a substitute for contextual moderation.
5. Events: RSVP, capacity, cancellations, waiting list and attendance, with coordinator access only to assigned events.
6. Audit history: permission changes, moderation decisions and administrative actions; limit visibility and sensitive information; retention policy and operational backup/restore tests.
7. Notifications: separate owner notification recipient from test mailbox; approval and event reminders without exposing private content.

## Rollout
Test navigation on desktop/mobile with authenticated test accounts, member and admin sign-out, pending-member filtering, invitation links and existing event/calendar pages. Review production deployment working-tree differences separately. No database migration or service configuration change is required by this navigation release.
