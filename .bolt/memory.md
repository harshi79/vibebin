# Project memory

## Product intent & audience

- **VibeBin** — a social pastebin app on Next.js 15 + React 19 + Tailwind, with a local database layer.
- Features: user accounts, profiles, pastes with syntax highlighting, reactions, follows, bookmarks, notifications, stickers, admin tools.
- Audience: creators/developers sharing code snippets socially; a mature app, not a prototype.
- Has an unusually thorough test suite (50+ test files: auth, notifications, stickers, editor behavior).

## Brand personality & voice

- Playful, expressive, community-oriented ("vibe" culture) but with serious engineering discipline underneath.
- Signature fun feature: 40+ animated name effects for profiles (neon, glitch, aurora, gold, etc.) — a key differentiator.

## Visual design & UX direction

- **"VibeBin Brutal" skin**: flat dark panels, 2px ink borders, hard offset shadows (~6px 6px), sharp radius scale, monospace eyebrows, violet + cyan accent pair.
- Centralized design tokens (colors, radii, animations) with shared classes: `.card`, `.btn-primary`, `.input`, `.pill`, `.feedback-*`.
- Button press physics (shift on hover/active), card hover lift.
- Accessibility: global focus-visible ring, `prefers-reduced-motion` disables ambient animation, `aria-hidden` on decorations, aria-labels.
- Custom syntax highlighting theme matched to UI; scoped editor scrollbar styling.
- Known weaknesses identified: homepage is thin (3 feature cards, no demo paste/screenshot); heavy shadows make dense card grids feel bulky; system-only fonts lack a characterful display face.

## Decisions, constraints & rationale

- Keep the token system as the single source of styling truth — changes propagate cleanly; recommended accent swap is low-cost because of this.
- Design critique delivered: suggested considering a more distinctive accent than violet (violet reads as generic "AI-app" color; acid green or amber suggested) — not yet decided.
- Suggested improvements pending user decision: showcase demo paste on homepage, lighter shadow variant for list items vs. primary panels, optional display font for headings.

## Open questions & assumptions

- Accent color: stay violet or trial an alternative palette for comparison? (Awaiting user.)
- Should the homepage be redesigned to showcase a demo paste and profile name effects?
- No `.bolt/prompt` present — no explicit global user instructions beyond this conversation.
- User is highly invested in design quality (explicitly paid for premium help) — prioritize polish and honest, high-standard design feedback.