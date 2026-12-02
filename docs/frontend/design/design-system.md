# AgentClash Design System

Established from the landing page (landing-2). These tokens and patterns apply to every page — landing, dashboard, replay viewer, scorecards, comparison, settings.

## Aesthetic Direction

**Neutral graphite, dev-tool precision.** One sans family for UI, monospace for data, near-monochrome neutral surfaces. The app is dark by default (`<html class="dark">`). Centered layouts for marketing, left-aligned data for dashboards. The product should feel like a well-made instrument, not a flashy SaaS template.

The source of truth is `web/src/app/globals.css` (tokens) and `web/src/app/layout.tsx` (fonts). The tokens follow the shadcn/ui convention, so components consume them through Tailwind utilities (`bg-background`, `text-muted-foreground`, `border-border`, ...).

Inspirations: Linear (hierarchical opacity), Vercel/Geist (neutral restraint), Stripe (confidence through restraint).

---

## Typography

### Sans: Geist

- **Where:** Everything in the product UI: titles, paragraphs, buttons, labels, navigation, form fields
- **Weight range:** 400 (body), 500 (emphasis), 600 (headings, strong labels)
- **CSS variable:** `--font-sans` (applied via `font-sans` on `<html>`; Tailwind `--font-heading` also maps to it)
- **Import:** `Geist` from `next/font/google`

### Mono: Geist Mono

- **Where:** Data tables, scorecard numbers, comparison deltas, replay events, code, terminal output, metric values
- **CSS variable:** `--font-race-mono` (`Geist_Mono`)
- Docs prose code uses `--font-mono` (IBM Plex Mono, weights 400/500)

### Marketing-only faces

`layout.tsx` still loads a few families for the landing page, 404 and docs. They are not part of the app UI system:

- `--font-display`: Instrument Serif (400) for marketing and docs headlines
- `--font-body`: DM Sans
- `--font-race-display`: Fraunces for race mode

Do not use them in workspace pages.

### Usage rules

- Never use mono for marketing copy or descriptions
- Use mono for numeric data in tables
- Page titles, section labels, buttons and navigation use the sans font
- Section labels (uppercase small): sans, weight 600

---

## Color

The app is dark by default. A light token set exists on `:root`, and the `.dark` class (set on `<html>`) overrides it. All core tokens are neutral oklch values with zero chroma (the "Graphite" palette), so there is no warm tint. Vibe Evals surfaces layer their own graphite canvas on top (`--vibe-bg` in `web/src/components/vibe/project-workspace.css`).

### Core tokens (dark, the default)

```css
--background: oklch(0.078 0 0);          /* near-black canvas */
--foreground: oklch(0.985 0 0);          /* primary text */
--card: oklch(0.205 0 0);                /* cards, popovers */
--primary: oklch(0.922 0 0);             /* primary buttons */
--primary-foreground: oklch(0.205 0 0);
--secondary: oklch(0.269 0 0);
--muted: oklch(0.269 0 0);               /* muted surfaces */
--muted-foreground: oklch(0.708 0 0);    /* secondary text */
--accent: oklch(0.269 0 0);              /* hover / selected surface, NOT a brand color */
--accent-foreground: oklch(0.985 0 0);
--destructive: oklch(0.704 0.191 22.216);
--border: oklch(1 0 0 / 10%);
--input: oklch(1 0 0 / 15%);
--ring: oklch(0.556 0 0);
--radius: 0.625rem;
```

Light values on `:root` use the same names (`--background: oklch(1 0 0)`, `--foreground: oklch(0.145 0 0)`, `--border: oklch(0.922 0 0)`, ...). Also defined: `--popover`, `--chart-1..5`, and `--sidebar*` variants.

### Text hierarchy

| Level | Token | When to use |
|---|---|---|
| Primary | `text-foreground` | Headlines, important data, active states |
| Secondary | `text-muted-foreground` | Descriptions, labels, muted information, section headers |

Rule: never hard-code gray hex values. Use the tokens so both themes keep working.

### Accent usage

`--accent` in the app is a neutral hover/selected surface, not a color accent. The old terracotta brand accent (`#D97757`) survives only as `--builder-warn` (with `--builder-warn-soft: rgba(217, 119, 87, 0.12)`), used sparingly for errors and warnings in the challenge-pack builder. The builder also has its own warm `--builder-*` set (`--builder-fg`, `--builder-surface`, `--builder-border`, ...) consumed via `builder-*` utilities.

Use `--destructive` for destructive actions and failure states.

### Semantic colors

For UI that needs explicit pass/fail/warning states, reuse the existing status mapping in components (see `web/src/components/ui/badge.tsx` and `web/src/app/(workspace)/workspaces/[workspaceId]/compare/verdict-config.ts`) instead of adding new hex values. Pass is green, fail uses `--destructive`, warn uses `--builder-warn`.

---

## Spacing

No rigid spacing scale. Instead, follow these principles:

- **Sections:** 64px vertical padding between major sections
- **Within sections:** 24-36px between title and content
- **Content max-width:** 640px for reading content, 960px for nav/wide layouts
- **Padding:** 32px horizontal padding on content containers
- **Table cells:** 7-10px vertical, 16px horizontal
- **Buttons:** 12px vertical, 28px horizontal

---

## Borders and Surfaces

- **Border color:** `var(--border)` — very subtle, just enough to separate
- **Border radius:** derived from `--radius` (0.625rem): `rounded-md`/`rounded-lg` for buttons and panels, smaller for badges
- **Surface background:** `bg-muted` / `bg-card` for table headers and panel backgrounds

---

## Data Table Pattern

This is the most important pattern — it appears in scorecards, comparisons, replays, and run details.

### Structure

```
┌─ Header bar (surface bg, 10px 16px padding) ──────────────────┐
│  [window dots]  title                           context label  │
├─ Column headers (10px font, uppercase, muted) ───────────────┤
│                              base      cand      delta         │
├─ Data rows (mono font, 13px, 7px 16px padding) ──────────────┤
│  correctness                1.0000    1.0000      0.00         │
│  reliability                1.0000    0.8000     −0.20  ←destructive│
│  tokens                       847     1,178      +331          │
├─ Footer bar (surface bg) ─────────────────────────────────────┤
│  label                                    VERDICT VALUE        │
└───────────────────────────────────────────────────────────────┘
```

### Rules

- Entire table uses `--font-mono`
- Numbers are right-aligned
- Labels are left-aligned, lowercase
- Column headers are uppercase, 10-11px, `text-muted-foreground`
- Header bar has three dot circles (window chrome) + title
- Footer bar has verdict/summary
- Negative deltas in `--destructive` color
- Positive/neutral deltas in `--muted-foreground` or `--muted-foreground`
- Border between rows: `1px solid var(--border)`
- Border radius on outer container: 10px

---

## Section Label Pattern

Used throughout landing and dashboard pages to introduce sections:

```
WHAT AGENTCLASH DOES          ← 11px, font-weight 600
                                 letter-spacing 0.14em
                                 text-transform uppercase
                                 color: var(--muted-foreground)
                                 margin-bottom: 24px
```

---

## Button Patterns

### Primary (landing page)

```css
background: var(--foreground);
color: var(--background);
border-radius: 6px;
font-size: 14px;
font-weight: 500;
padding: 12px 28px;
```

### Primary (dashboard)

Same as landing page primary.

### Secondary / Ghost

```css
background: transparent;
border: 1px solid var(--border);
color: var(--muted-foreground);
border-radius: 6px;
font-size: 13px;
padding: 8px 20px;
```

### Destructive (rare)

```css
background: var(--destructive);
color: var(--foreground);
```

---

## Badge Pattern

For status indicators (run status, scorecard verdict, replay state):

```css
font-family: var(--font-mono);
font-size: 11px;
font-weight: 600;
text-transform: uppercase;
letter-spacing: 0.06em;
padding: 4px 10px;
border-radius: 4px;
```

Variants:
- **Pass:** `color: #22C55E; background: rgba(34,197,94,0.1)`
- **Fail:** `color: #EF4444; background: rgba(239,68,68,0.1)`
- **Warn:** `color: var(--builder-warn); background: var(--builder-warn-soft)`
- **Pending:** `color: var(--muted-foreground); background: var(--muted)`

---

## Theme Toggle

The workspace app is always dark (`.dark` on `<html>`). There is no user-facing theme toggle.

---

## What This Does NOT Cover

- Component library / React component API (build as needed)
- Animation specifications (add when dashboard pages ship)
- Responsive breakpoints (establish during dashboard build)
- Icon set (choose when needed — Lucide is a good default)
- Form input styling (establish when settings/creation pages are built)
