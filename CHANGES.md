# Changes in this version
**Design**
- Glass (glassmorphism) theme: frosted translucent panels over drifting colour blobs, floating pill header, glass dialogs and toasts.
- Interactive: cursor-following glow on cards, 3D tilt on item tags, slight background parallax, pop-in dialogs. All motion is turned off for users who prefer reduced motion.
- Luggage-tag item cards, red (lost) / teal (found) colour coding, visible keyboard focus.
- New fonts: Bricolage Grotesque (headings) and Atkinson Hyperlegible (body).

**Features**
- Pagination on the item list, plus a stats strip (open lost, open found, returned).
- New "returned" status with a Mark returned / Reopen button on My reports.
- Item categories fixed to a list (shared by server and form); optional department on sign-up.
- Approving a claim marks the item claimed and auto-rejects the other pending claims.
- Claim rules: cannot claim your own item, only open items, one claim per user per item.
- Admin page: counts, status dropdown per report, approve/reject any claim, delete.

**Security and code quality**
- All user text is HTML-escaped on the page (prevents XSS).
- Regex input is escaped in search; role cannot be set at registration; passwords need 8+ characters.
- Upload filenames are random; old images are deleted on replace or delete.
- Deleting an item also deletes its claims.
- Postman collection reduced to 10 requests with automatic token and ID capture.
