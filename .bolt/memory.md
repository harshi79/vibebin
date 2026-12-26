# Project memory

## Product intent & audience

- **VibeBin** — a social pastebin app on Next.js 15 + React 19 + Tailwind, with a local database layer.
- Features: user accounts, profiles, pastes with syntax highlighting, reactions, follows, bookmarks, notifications, stickers, admin tools, and public paste search.
- Audience: creators/developers sharing code snippets socially; a mature app, not a prototype.
- Unusually thorough test suite (50+ files, ~556 tests) — all expected green after changes.

## Brand personality & voice

- Playful, expressive, community-oriented ("vibe" culture) with serious engineering discipline underneath.
- Signature fun feature: 40+ animated profile name effects (neon, glitch, aurora, gold, etc.) — a key differentiator.
- User explicitly wants next-generation, non-generic design: shaders, 3D, cinematic motion, intelligent interactions — while preserving all functionality, APIs, DB, and security. Autonomous ownership encouraged; ship one high-impact feature fully rather than many half-done.

## Visual design & UX direction

- **"VibeBin Brutal" skin**: flat dark panels, 2px ink borders, hard offset shadows (~6px 6px), sharp radius scale, monospace eyebrows, violet + cyan accent pair.
- Centralized design tokens with shared classes: `.card`, `.btn-primary`, `.input`, `.pill`, `.feedback-*`; button press physics, card hover lift.
- Search results reuse the standard paste-card component in a responsive grid — visual consistency with browse pages is the pattern.
- Accessibility: global focus-visible ring, `prefers-reduced-motion` support, aria-labels on icon-only nav controls.
- **New: shader hero on homepage** — animated field of small green code symbols (terminal-like drift) with pointer-driven density + amber highlight and click ripple; dark scrim behind headline for readability, effect fades on scroll; pauses off-screen/hidden tab; static fallback under reduced-motion or no shader support. First step toward richer immersive visuals; motif (green code glyphs + amber interaction highlights) may extend to profile banners etc.
- Known weaknesses: homepage previously thin (partly addressed by hero); heavy shadows feel bulky in dense grids; system-only fonts lack a characterful display face.

## Decisions, constraints & rationale

- Token system is the single source of styling truth; accent swap is low-cost if chosen.
- **Search** (`/search`): server-side query over public pastes matching title + full content, case-insensitive; 24/page with Previous/Next paging; nav search icon (desktop + mobile menu); included in sitemap.
- **Privacy by design**: unlisted, password-protected, and expired pastes are hard-excluded from search results.
- Input safety: query length caps and SQLite wildcard escaping (explicit ESCAPE clause required).
- Editing lesson learned: complex file edits via chained string replacement corrupted a file twice; prefer rewriting mangled blocks with python for tricky multi-line edits.
- **Build environment limitation**: sandbox cannot download Google Fonts, so full build/type checks failed for unrelated reasons — verify visual changes in preview instead of trusting build output alone. Agent can't view rendered pages; ask user for visual feedback on brightness/speed of effects.
- Pending design suggestions (awaiting user): distinct accent color (acid green/amber vs violet), homepage demo paste showcase, lighter shadow variant for list items, optional display font for headings.
- Proposed next features (not yet requested): 3D tilt on homepage code card, shader effect on profile banners, live name-effect preview on homepage.

## Open questions & assumptions

- Does the shader hero's brightness/speed feel right? (Awaiting user visual feedback.)
- Accent color: stay violet or trial an alternative palette? Amber is now present via hero interactions — does that shift the answer?
- Homepage: add a demo paste showcase alongside the hero?
- Possible future search upgrades raised but not requested: language filters and matched-text highlighting in result cards.
- No `.bolt/prompt` present — no explicit global user instructions beyond the conversation.
- User values polish and honest, high-standard design feedback (invested in design quality).