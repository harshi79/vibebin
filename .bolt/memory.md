# Project memory

## Product intent & audience

- **VibeBin** — a social pastebin app on Next.js 15 + React 19 + Tailwind, with a local database layer.
- Features: user accounts, profiles, pastes with syntax highlighting, reactions, follows, bookmarks, notifications, stickers, admin tools, public paste search.
- Audience: creators/developers sharing code snippets socially; mature app, not a prototype.
- Large test suite (~603 tests, 50+ files) — all green after latest changes.

## Brand personality & voice

- Playful, expressive, community-oriented ("vibe" culture) with serious engineering discipline.
- Signature feature: 40+ animated profile name effects (neon, glitch, aurora, gold, etc.).
- User wants next-generation, non-generic design — feels like a futuristic OS, not a website. Full creative ownership granted; ship complete features, preserve all functionality/APIs/DB/security.

## Visual design & UX direction

- **"Liquid Glass / Glassmorphism" identity** (replaced the previous "VibeBin Brutal" skin entirely):
  - Live liquid-glass shader background app-wide, reacting gently to pointer and scroll; pauses when tab hidden; lighter blur on mobile.
  - Frosted panels with color-shifting (iridescent) edges, pointer-following glare, layered cinematic depth instead of hard offset shadows.
  - Floating glass dock navigation; in Chrome/Edge it refracts background via filter, plain frost elsewhere.
  - New palette: aqua, amber, sky. New refined display heading font. New glass logo, favicon, app install colors.
  - Homepage hero: code-glyph field seen through moving liquid glass (glyphs refract/bend), based on the three3d "liquid-glass" preset technique.
  - Existing 3D scenes, cursor trail, profile banners recolored to match.
- Centralized design tokens remain the styling source of truth (`.card`, `.btn-primary`, `.input`, `.pill`, `.feedback-*`); screens draw from shared classes so restyling is mostly system-level, with a few hard-coded exceptions (homepage, admin, 3D scene colors, scrim) that were swept.
- Accessibility/fallbacks: solid panels under reduced-transparency/more-contrast or no blur support; animations stop under reduced-motion; focus-visible ring, aria-labels retained.
- Pattern: search results reuse the standard paste-card in responsive grids.

## Decisions, constraints & rationale

- Redesign executed fully: all pages, editor, profiles, admin, modals, nav unified into one glass system; all 603 tests + build pass.
- One test checked old scrim color; refactored to check overlay presence (behavior, not color) — prefer behavior-based selectors for visual assertions.
- Sandbox cannot download Google Fonts, so full build/type checks may fail for unrelated reasons; verify visual changes in preview. Agent can't view rendered pages — ask user for visual feedback (brightness, blur strength, motion speed).
- Editing lesson: chained string replacement corrupted files; prefer rewriting mangled blocks with python for tricky multi-line edits.
- **MCP usage:** three3d (liquid-glass preset installed and rebuilt for background, hero, banner sheen). Motion3D, ShadcnSpace, DeepWiki, Context7 not called for this round.
- Privacy: unlisted, password-protected, expired pastes hard-excluded from search (`/search`: server-side, title+content, case-insensitive, 24/page, sitemap-listed). Query caps + SQLite wildcard escaping (ESCAPE clause).
- Prior suggestions superseded: Brutal-era debates (accent swap, lighter shadow variant, display font) resolved by the redesign.

## Open questions & assumptions

- User hasn't seen the glass redesign on screen yet — blur strength, brightness, motion speed, and readability of translucent panels need their confirmation.
- Do the 3D scenes and name effects integrate well with the new aqua/amber/sky palette, or need tuning?
- Possible future search upgrades (not requested): language filters, matched-text highlighting.
- No `.bolt/prompt` present — no explicit global user instructions beyond the conversation.
- User values polish and honest, high-standard design feedback.