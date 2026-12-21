# Project memory

## Product intent & audience

- **VibeBin** — a social pastebin app on Next.js 15 + React 19 + Tailwind, with a local database layer.
- Features: user accounts, profiles, pastes with syntax highlighting, reactions, follows, bookmarks, notifications, stickers, admin tools, and public paste search.
- Audience: creators/developers sharing code snippets socially; a mature app, not a prototype.
- Unusually thorough test suite (50+ files, ~556 tests) — all expected green after changes.

## Brand personality & voice

- Playful, expressive, community-oriented ("vibe" culture) with serious engineering discipline underneath.
- Signature fun feature: 40+ animated profile name effects (neon, glitch, aurora, gold, etc.) — a key differentiator.

## Visual design & UX direction

- **"VibeBin Brutal" skin**: flat dark panels, 2px ink borders, hard offset shadows (~6px 6px), sharp radius scale, monospace eyebrows, violet + cyan accent pair.
- Centralized design tokens with shared classes: `.card`, `.btn-primary`, `.input`, `.pill`, `.feedback-*`; button press physics, card hover lift.
- Search results reuse the standard paste-card component in a responsive grid — visual consistency with browse pages is the pattern.
- Accessibility: global focus-visible ring, `prefers-reduced-motion` support, aria-labels on icon-only nav controls.
- Known weaknesses: homepage is thin (no demo paste/screenshot); heavy shadows feel bulky in dense grids; system-only fonts lack a characterful display face.

## Decisions, constraints & rationale

- Token system is the single source of styling truth; accent swap is low-cost if chosen.
- **Search implemented** (`/search`): server-side query over public pastes matching title + full content, case-insensitive; 24/page with Previous/Next paging; nav search icon (desktop + mobile menu); included in sitemap.
- **Privacy by design**: unlisted, password-protected, and expired pastes are hard-excluded from search results.
- Input safety: query length caps and SQLite wildcard escaping (explicit ESCAPE clause required — SQLite needs it for wildcard escaping to work).
- Editing lesson learned: complex file edits via chained string replacement corrupted a file twice; fix was rewriting the mangled block with python — prefer that approach for tricky multi-line edits.
- Pending design suggestions (awaiting user): distinct accent color (acid green/amber vs violet), homepage demo paste showcase, lighter shadow variant for list items, optional display font for headings.

## Open questions & assumptions

- Accent color: stay violet or trial an alternative palette? (Awaiting user.)
- Homepage redesign to showcase a demo paste and name effects? (Awaiting user.)
- Possible future search upgrades raised but not requested: language filters and matched-text highlighting in result cards.
- No `.bolt/prompt` present — no explicit global user instructions beyond the conversation.
- User values polish and honest, high-standard design feedback (invested in design quality).