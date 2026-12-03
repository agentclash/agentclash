# Component Patterns

Reusable UI patterns that appear across multiple pages. Not a component library — just the patterns to follow when building components. Tokens refer to the shadcn-style variables in `web/src/app/globals.css` (see `design-system.md`); shared primitives live in `web/src/components/ui/`.

## Data Table

The primary data display pattern. Used in: scorecards, comparisons, run agent lists, replay step lists.

### Anatomy

```
┌─ Header ──────────────────────────────────────────────────────┐
│  [●●●]  Title                                  Context label  │
├─ Column headers ──────────────────────────────────────────────┤
│  (uppercase, mono, 10-11px, muted-foreground)                           │
├─ Rows ────────────────────────────────────────────────────────┤
│  label          value        value        delta               │
│  label          value        value        delta               │
├─ Footer ──────────────────────────────────────────────────────┤
│  summary label                            verdict/status      │
└───────────────────────────────────────────────────────────────┘
```

### Rules

- Font: `--font-mono` for the entire table body
- Numbers: right-aligned, `font-variant-numeric: tabular-nums`
- Labels: left-aligned, lowercase
- Header/footer: `var(--muted)` background
- Row borders: `1px solid var(--border)`
- Container: `border-radius: 10px`, `overflow: hidden`
- Window dots in header: three 8px circles in `text-muted-foreground`

---

## State Banner

Shows the state of an async resource (replay, scorecard, comparison). Three states:

### Ready

Content is available. Show the data directly. No banner needed.

### Pending

Resource is still being generated.

- **HTTP status:** 202
- **Display:** Muted message explaining what's happening
- **Text color:** `--muted-foreground`

### Errored

Resource generation failed.

- **HTTP status:** 409
- **Display:** Error message with explanation
- `--destructive` color for the error message

---

## Status Badge

Compact inline indicator. Used for: run status, agent status, verdict, scoring state.

### Variants

| State | Text color | Background |
|---|---|---|
| Pass / Completed | `#22C55E` | `rgba(34,197,94,0.1)` |
| Fail / Failed | `#EF4444` | `rgba(239,68,68,0.1)` |
| Warn | `var(--builder-warn)` | `var(--builder-warn-soft)` |
| Pending / Running | `var(--muted-foreground)` | `var(--muted)` |

### Style

```css
font-family: var(--font-mono);
font-size: 11px;
font-weight: 600;
text-transform: uppercase;
letter-spacing: 0.06em;
padding: 4px 10px;
border-radius: 4px;
```

---

## Section Header

Uppercase label that introduces a content section.

```css
font-family: var(--font-sans);
font-size: 11px;
font-weight: 600;
letter-spacing: 0.14em;
text-transform: uppercase;
color: var(--muted-foreground);
margin-bottom: 24px;
```

---

## Page Title

Uses the sans font (`--font-sans`, Geist). The display serif is marketing-only.

```css
font-family: var(--font-sans);
font-weight: 600;
font-size: clamp(1.6rem, 3.5vw, 2.4rem);
line-height: 1.1;
color: var(--foreground);
```

---

## Eyebrow Label

Small muted label above a page title.

```css
font-size: 12px;
font-weight: 500;
letter-spacing: 0.12em;
text-transform: uppercase;
color: var(--muted-foreground);
```

With a decorative line:
```
── Agent evaluation
```
The line is 28px wide, 1.5px tall, `var(--muted-foreground)` color.

---

## Replay Step Item

A single step in the replay timeline.

### Information shown

- Step number (position in list)
- Headline ("Model call to gpt-4.1", "Tool call: submit")
- Type badge (system / provider / tool / scoring)
- Status badge (completed / running / failed / interrupted)
- Timestamp
- Duration (if completed_at exists)
- Expandable details: provider key, model ID, tool name, error message, artifact IDs

### Layout

Vertical list, each item separated by `var(--border)`. Step number on the left, headline and badges on the right. Details expand on click.

---

## Scorecard Dimension Row

A single dimension in a scorecard view.

### Information shown

- Dimension name (correctness, reliability, latency, cost)
- Score value (numeric or "—" if nil)
- State badge (available / unavailable / error)
- Reason text (when unavailable or error)

### Layout

Horizontal row matching the data table pattern. Score in mono font, right-aligned.

---

## Comparison Delta

A single dimension delta in a comparison view.

### Information shown

- Dimension name
- Baseline value
- Candidate value
- Delta with direction indicator
- Better direction (higher/lower)
- State (available / unavailable / error)

### Layout

Matches the data table pattern. Delta column uses `--destructive` when the value indicates a regression.

---

## Empty State

When a page has no data yet.

- Centered text
- `--muted-foreground` color
- Brief explanation of what will appear here
- Optional CTA to create the first resource

---

## Loading State

When data is being fetched.

- Same layout as the populated state but with placeholder blocks
- Use `var(--muted)` background for placeholder blocks
- Subtle pulse animation (CSS only)

---

## What This Does NOT Cover

- Form inputs (text fields, selects, checkboxes) — define when building creation pages
- Navigation / sidebar layout — define when building the app shell
- Modal / dialog patterns — define when needed
- Toast / notification patterns — define when needed
- Chart / visualization patterns — define when comparison or analytics pages are built
