# Expense Tally — Visual Design System

*Source of truth: the nine reference screenshots in `/Screenshots` ("Finly" finance-app concept kit, 2025). Per user direction (2026-07-14), the UI replicates these screens' elements faithfully — this supersedes the original brief's green palette (see decisions.md #11). The shots are angled 3D presentation mockups, so "pixel-by-pixel" means: exact palette, shapes, component anatomy, and hierarchy, reproduced at standard flat mobile dimensions.*

## 1. Palette (sampled from the reference images)

| Token | Hex | Use |
|---|---|---|
| `bg` | `#F2F3E8` | App background (warm cream) |
| `surface` | `#FBFCF8` | Cards, sheets, chips (off-white) |
| `ink` | `#171717` | Primary text |
| `pill` | `#080807` | Black pill buttons, active chips, dark cards |
| `accent` | `#E7FE55` | Lime — hero chart cards, highlights, notification dot, avatar ring |
| `accent-deep` | `#D3E84D` | Lime pressed/secondary, chart fills |
| `info` | `#BEE7EB` | Pastel blue — secondary data cards |
| `muted` | `#A4A69C` | Secondary text, placeholders (warm gray) |
| `positive-badge` | `#0F172A`-on-`#E7FE55` | Value pills on charts |
| `alert` | ~`#E8663F` | Small % badges (estimated — tiny sample area; confirm against source file if available) |
| `pastel-peach` | ~`#F5C9A4` | Tertiary chart bars (estimated) |

Text on lime is always ink/black. Text on black pills is `surface` white.

## 2. Shape & component language

- **Radii:** cards ~24–28px; buttons/chips fully rounded (pill); stat tiles squircle-ish 20px.
- **Primary button:** full-width black pill (`#080807`), white label, ~56px tall (screens 1, 2, 4).
- **Segmented chips:** horizontal row; active = black pill with white label, inactive = `surface` pill with ink label (Weekly/Monthly/Yearly, All Categories/Automated/Manual).
- **Selection cards:** list options as large rounded cards; selected = black card with white text + lime radio dot on the right; unselected = `surface` card with ink text + hollow radio (screens 1, 2).
- **Stat card:** `surface`, two columns (big number + label each), circular lime arrow-launch button top-right ("$54.00 Total Expenses | 12 Categories").
- **Hero chart card:** lime (`accent`) with diagonal-hatch texture zones, black rounded-capsule bars/area, floating black value pill with dot pointer ("$120", "85%"), weekday axis in ink.
- **Secondary chart card:** pastel blue (`info`) with mini bar clusters + % labels.
- **Icon buttons:** circular `surface` with 1px hairline border; kebab and bell top-right; bell carries a lime dot when unread.
- **Bottom nav:** floating row of circular icon buttons; active = black circle with white glyph, inactive = `surface` circles (5 slots).
- **Header pattern:** avatar with lime ring (top-left) or back chevron in a circle; large greeting/title in ink, two lines, regular weight with tight leading.
- **Success modal:** bottom sheet, white, centered lime scalloped-burst check icon, title + body, black pill "Done", floating ✕ chip above the sheet (screen 4).
- **Forms:** label above field; fields as `surface` rounded inputs with muted placeholder + chevron for selects (screen 4).

## 3. Typography

Geometric rounded sans throughout (reference appears to be a Poppins/Urbanist-class face). **Implementation: Urbanist (Google Fonts)** unless the actual kit font is provided — one family, weights 400/500/600.
- Page title: ~28–30px / 500, tight leading, two-line stacks ("Budget Tracking & Financial Goal").
- Stat number: ~26px / 600. Card section title: ~15px / 500 with leading icon in a small circle.
- Body/labels: ~14px. Chips: ~13px / 500. Muted secondary: `muted` color, ~13px.

## 4. Reference screen → Expense Tally screen mapping

| Reference | Our screen | Notes |
|---|---|---|
| 5, 9 — "Hello Robert!" home | Dashboard (mobile) | Greeting header, period chips, lime Expense Overview chart, pastel-blue Top Categories, bottom nav. |
| 6, 8 — "Expense Tracking" | Expenses List (analytics header) | Stat card + category-bars card above the expense list; chips filter All/Automated/Manual (maps to origin: matched/transaction vs manual/receipt). |
| 3 — "Budget Tracking & Financial Goal" | Budgets | Two-tab chips → our Overall/Per-category; total + count stat card; per-category progress bars. V1 has no "financial goals" feature — the tab pattern hosts budget views only. |
| 4 — "Add New Expenses" + Successful | Manual Entry + save confirmation | Same form anatomy and success sheet; also the save confirmation for the receipt review screen. |
| 1 — "Add Account or Card" | Bank Connections: add | Selection-card pattern for choosing connection type before provider Link opens. |
| 2 — "Saved Cards" | Bank Connections: list | Row anatomy (logo, name, masked detail, radio/status) reused for connected institutions. We never store card numbers — rows show institution + connection status. |
| 7 — AI chat ("Talk with Sundae") | **Not built.** Chat/assistant is out of V1 scope per the brief. Component styles (prompt chips, colored feature tiles) may be reused elsewhere. |

Screens the kit doesn't cover — **Capture (camera), Receipt Review, Expense Detail, Reports, Settings, Onboarding/Auth** — are composed strictly from the tokens and components above (black pills, cream bg, lime hero surfaces, chip rows, circular icon buttons), so the app reads as one product.

## 5. Fidelity rules

1. Element anatomy, palette, radii, and hierarchy: replicate exactly.
2. Copy/strings: ours (plain-spoken; no "Finly", "Sundae", or kit copy).
3. Data-viz: same visual treatment, driven by real user data.
4. Web dashboard: same tokens translated to desktop density; no separate web brand.
5. Accessibility: contrast on lime and cream surfaces must pass WCAG AA for text sizes used; where the kit's muted-on-cream fails, darken `muted` a step — accessibility is a non-negotiable over fidelity.

*License note: the kit appears to be a studio's published concept work. Confirm usage rights for commercial release before launch (logged as decisions.md #11 open item).*
