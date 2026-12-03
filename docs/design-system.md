# Design system

Use semantic tokens from [tokens.css](../src/styles/tokens.css), not new local
colours, type sizes or vertical margins. The system is neutral, dark-first, and
progressively enhanced. No decorative motion, shadows or gradients are required.

Tool headings name the task; explainer questions have stable fragment IDs and
start with a direct answer. Bump `updatedAt` when explainer text or engine
output changes, not for styling. Cards and by-lines show the same UTC date.

## Brand

The mark reads `l/_`: an upright stem, a slash, then the short caret of a
waiting prompt. On its 32-unit grid, use a 4-unit stem, an optically equal
slash (6.3 units of run over 18 of rise), a shared baseline at 25 and a tile
with radius 7. Leave at least a stem width of clear space outside the tile.
Use it at 16px or larger, without stretching, cropping, or rotating the tile.

In either theme use `--surface-inset` and `--border` for the tile, `--text`
for the stem and `--accent-solid` for the slash and caret. Forced colors use
Canvas, a CanvasText outline and stem, and LinkText accents. Keep the real
text next to the mark on home links; it is not an image-only label. Only hover
and keyboard focus tilt the slash and blink the caret twice, never page load.

## Fonts

Inter 4.1 for text, as on tailwindcss.com, and Geist Mono for code. IBM Plex
Mono was used for code until 2026-11-28; see the decision log.

| Role                                                                           | Family / token             | Weight                                           |
| ------------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------ |
| Body, explanations, prose                                                      | Inter / `--font-sans`      | `--weight-regular` 400                           |
| Labels, buttons, navigation, summaries, page h1, home h2                       | Inter / `--font-sans`      | `--weight-medium` 500                            |
| Section and card headings, running-text links, `strong`, current/selected      | Inter / `--font-sans`      | `--weight-semibold` 600                          |
| Home hero h1                                                                   | Inter / `--font-sans`      | 500, then 400 from `lg`                          |
| Code, CSS/HTML inputs, selectors, specificity triples, numeric data, lab/ logo | Geist Mono / `--font-mono` | 400; 500 for inline prose code; 600 to emphasise |
| Eyebrow labels (`.toc-title`, `.tool-category`)                                | Geist Mono / `--font-mono` | 500, `--text-xs`, uppercase, `--tracking-widest` |

`--weight-bold` (700) exists, but no role uses it. Tabular numerals belong on
numeric data, not all prose. Mono ligatures are disabled. Font smoothing uses
antialiasing on macOS.

**OpenType features, copied from tailwindcss.com.** `html` sets
`font-feature-settings: "cv02", "cv03", "cv04", "cv11"` (open 4, 6 and 9, and a
single-storey a), `font-variation-settings: normal` and `font-optical-sizing:
auto`. Optical size follows the rendered size; never pin `opsz`. Every mono
element sets `--font-features-mono`, which is `normal`: Geist Mono's default
glyphs already have an upright `#` and a slashed zero. Mono selectors outside
`code` need it too, or they inherit Inter's `cv` settings.

**Identifiers are always mono.** Any string where I, l, 1, 0 and O
must be told apart (selectors, IDs, class names, at-rules, ARIA attributes,
specificity triples and data values) goes in `code` or another mono element.
`rich()` in [h.ts](../src/lib/view/h.ts) wraps backticked text and recognisable
identifiers and triples in `code`, so engine messages need no markup. Native
`<option>` text can't contain markup, so selects that list selectors use mono.

Upright only. The browser synthesises an oblique for `em` and `i`; the site has
no long italic passages, so a separate download isn't justified.

**Files.** `npm run fonts` (run before `dev` and `build`) writes
`public/fonts/` and regenerates
[fonts.generated.css](../src/styles/fonts.generated.css). Never hand-edit
generated adjustments, and never use a font CDN.

- Inter comes from `inter-ui` 4.1.1, the official rsms build. It's subset into
  `inter-latin.woff2` (about 97 KB) and `inter-latin-ext.woff2`. The script fails
  if either loses `opsz`, `wght` or a feature that applies to its glyphs, or if
  the `unicode-range` in `tokens.css` drifts from the subset.
- Geist Mono comes from `@fontsource/geist-mono` 5.3.0: 400/500/600 × Latin and
  Latin Extended, copied **unmodified** with Fontsource's unicode-ranges (about
  10 KB per Latin file, against about 17.5 KB per Plex file). There is no
  `local()` source, so every visitor sees the same version.
- `LICENSE-Inter.txt` and `LICENSE-Geist-Mono.txt` travel with the fonts (OFL-1.1).

Every page preloads only `/fonts/inter-latin.woff2`, with anonymous
`crossorigin` and the exact font-face URL so preload and CSS share one request.
Geist Mono is not preloaded. The same-origin preview disables Vite's CORS
middleware: its `Vary: Origin` header otherwise makes WebKit refetch an
anonymous preload as a CSS font request. Font tests count requests at a local
forwarding origin, because WebKit's automation events also report memory-cache
reads as transfers.

Capsize generates fallbacks from the served Latin files. Inter gets Arial,
Segoe UI and Helvetica (Liberation Sans shares Arial's), measured at the
default instance (opsz 14, wght 400). Geist Mono gets Consolas, Menlo and Courier New.
Matching metrics reduces layout shifts but does not guarantee zero shift.

Inter does not cover Arabic. Arabic and RTL roots use a system font stack, and
Arabic headings reset `letter-spacing` to 0 because negative tracking breaks
letter joining. The site is English-only today.

## Colour

### Warm greys

The neutrals are a warm grey at hue 55, not Tailwind's blue-tinted gray. There
are no primitive steps: components use the semantic tokens below, and the hex
values live only in `tokens.css`.

The light page is white with `#fbf8f7` panels. Dark elevation gets lighter:
page `#0c0a09` → panel `#13100f` → inset `#1b1816`. Don't introduce drop shadows.

### Surfaces and boundaries

In the contrast table below, **S** means `--bg`, `--surface`, `--surface-inset`,
`--surface-overlay`. **F** means `--fill`, `--fill-hover`, `--fill-active`.

| Token                                                                      | Light / dark                                                      | Use / allowed foreground                                   | Never use for                                 |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| `--bg`                                                                     | `#ffffff` / `#0c0a09`                                             | Page, header, text inputs, hero panel; S foregrounds below | Text                                          |
| `--surface`                                                                | `#fbf8f7` / `#13100f`                                             | Panels, cards, explainer/footer bands; S foregrounds       | An input's only visual boundary               |
| `--surface-overlay`                                                        | `#ffffff` / `#13100f`                                             | Native menu surface; S foregrounds                         | A translucent effect                          |
| `--surface-inset`                                                          | `#f6f1ef` / `#1b1816`                                             | Code blocks, inline code, table headers                    | Input backgrounds                             |
| `--fill`, `--fill-hover`, `--fill-active`                                  | `#f6f1ef`, `#eee9e6`, `#e5dfdb` / `#1b1816`, `#221f1d`, `#2a2624` | Controls, nav hover pill; `--text` / `--text-muted`        | A selected or pressed state with no other cue |
| `--accent-tint`                                                            | `#fff7f4` / `#1c0f0c`                                             | Callout and eyebrow backgrounds; `--accent-text`           | Status meaning                                |
| `--accent-subtle`                                                          | unchanged                                                         | Accent context; `--accent` / `--accent-hover`              | Decorative score or syntax colours            |
| `--success-subtle`, `--warning-subtle`, `--danger-subtle`, `--info-subtle` | unchanged                                                         | Matching status foreground                                 | Unrelated status colours                      |
| `--pattern-fg` (`--border-subtle`)                                         | `#1c1714` at 7% / white at 7% (`color-mix`)                       | Hatched rails, full-bleed hairlines, decorative outlines   | The only outline of an input                  |
| `--border`                                                                 | `#d2cbc6` / `#403b37`                                             | Nonessential separators, hero contender cards              | Essential control identification              |

Pressed buttons add an inset ring, selected tabs keep a 3px border and weight
600, and the current nav link adds weight 600 and an accent bar, so no state
relies on a fill change alone.

### Foreground contrast contract

Numbers are **minimum WCAG ratios across every allowed background**, normal
contrast preference. APCA columns are the smallest-magnitude signed Lc across
the same backgrounds (informational, not a gate). Text passes 4.5:1; essential
borders and focus indicators pass 3:1.

| Token                      | Light / dark          | Use / allowed backgrounds                                      | WCAG light | WCAG dark | Lc light | Lc dark | Never use for                 |
| -------------------------- | --------------------- | -------------------------------------------------------------- | ---------: | --------: | -------: | ------: | ----------------------------- |
| `--text`                   | `#1c1714` / `#f0ecea` | Headings, links, primary text; S + F                           |      13.46 |     12.77 |     86.3 |   -92.7 | Disabled-state concealment    |
| `--text` on selection      |                       | Selected text on `--selection-bg`                              |      12.85 |     10.11 |     83.6 |   -88.2 |                               |
| `--text-body`              | `#3d3631` / `#d6d0cc` | Prose and intro paragraphs; S                                  |      10.59 |     11.57 |     89.4 |   -77.5 | Headings                      |
| `--text-muted`             | `#58514c` / `#bbb4b0` | Explanations, labels, nav at rest; S + F                       |       5.90 |      7.33 |     68.8 |   -59.2 | Hiding necessary instructions |
| `--text-faint`             | `#706862` / `#8c847f` | Metadata, placeholders; S                                      |       4.88 |      4.81 |     69.5 |   -36.2 | Text on fills                 |
| `--accent-text`            | `#b42300` / `#ff9874` | Eyebrows, winner label; bg, surface, accent-tint, inset        |       5.89 |      8.41 |     73.1 |   -60.3 | Error or "loser" meaning      |
| `--accent`                 | `#b42300` / `#ff4d2a` | Alias of `--accent-solid`; as text only on bg, surface, subtle |       5.67 |      5.01 |     70.6 |   -40.7 | Link or nav text              |
| `--accent-hover`           |                       | Interactive hover; bg, surface, accent-subtle                  |       7.18 |      7.93 |     77.2 |   -59.6 | Passive decoration            |
| `--success`                |                       | Success text; S + success-subtle                               |       6.16 |      8.54 |     74.7 |   -64.1 | Meaning without words/icon    |
| `--warning`                |                       | Warning text; S + warning-subtle                               |       6.49 |      8.74 |     76.0 |   -64.8 | Meaning without words/icon    |
| `--danger`                 |                       | Error text; S + danger-subtle                                  |       6.97 |      7.57 |     76.2 |   -57.3 | Losing specificity scores     |
| `--info`                   |                       | Informational status; S + info-subtle                          |       6.49 |      8.23 |     75.8 |   -60.2 | Ordinary prose                |
| `--on-accent`              | `#ffffff` / `#0c0a09` | Text on accent, accent-hover, accent-solid(-hover)             |       6.60 |      5.97 |    -86.1 |    44.7 | Text on neutral surfaces      |
| `--accent-border`          | `#ee4b2b` / `#b94129` | Meaningful borders (the hero winner card); bg, surface         |       3.50 |      3.47 |     59.5 |   -25.0 | Text                          |
| `--border-strong`          | `#78706a` / `#8c847f` | Essential boundary; bg, surface                                |       4.60 |      5.16 |     69.8 |   -36.9 | Light text                    |
| `--border-control-on-fill` | `#78706a` / `#8c847f` | Form-control boundary; S + F                                   |       3.68 |      4.08 |     55.5 |   -34.1 | Body text                     |
| `--focus-ring`             | `#b42300` / `#ff4d2a` | Focus colour; S + F                                            |       5.00 |      4.53 |     62.7 |   -39.4 | An outline shorthand          |

Light faint text is `#706862`, not `#78706a`: `#78706a` is 4.34:1 on the inset
surface. Focus uses `--focus-shadow` (see Focus below); `--focus-outline` is
only for native controls and SVG. Scores, charts and syntax stay neutral, and a deciding score also has a
non-colour indicator. Status always has readable wording. With
`prefers-contrast: more`, body, secondary and faint text become primary, and
borders and control borders become `#3d3631` / `#d6d0cc`.

Run `npm run contrast` for all 81 foreground/background pairs, both themes,
plus the increased-contrast variant: **324 checks**. It resolves actual tokens,
converts OKLCH to sRGB using CSS Color 4 matrices, and fails on missing tokens,
cycles, out-of-gamut colours or low WCAG contrast. `color-mix()` tokens
(`--pattern-fg`, `--border-subtle`, `--marker`) are decorative and not gated.
A translucent wash that text sits on is gated as `wash/backdrop`: `--link-tint`
(`color-mix(in oklab, var(--accent-vivid) 16%, transparent)`) is composited over
`--bg` and `--surface` in encoded sRGB, as browsers paint it, and `--text` /
`--text-body` must pass 4.5:1 on it (lowest: 9.27 light, 10.36 dark). A wash
without a backdrop, or a backdrop on an opaque token, is an error.
The APCA calculation reports 0.0.98G-4g / apca-w3 0.1.9 signed Lc but never
changes pass/fail. Build-time consumers must pass imported raw token CSS to
`readTokens`; do not depend on a bundled module's filesystem-relative default.

### Accent

Vermilion, used in a few fixed places only:

| Token                  | Light / dark          | Use                                                      |
| ---------------------- | --------------------- | -------------------------------------------------------- |
| `--accent-solid`       | `#b42300` / `#ff4d2a` | `.button-primary` fill, nav current bar, `accent-color`  |
| `--accent-solid-hover` | `#981c00` / `#ff6e4a` | `.button-primary` hover and active                       |
| `--on-accent`          | `#ffffff` / `#0c0a09` | Text on the solid fills                                  |
| `--accent-text`        | `#b42300` / `#ff9874` | Small accent text: eyebrows, the hero "Wins" label       |
| `--accent-vivid`       | `#ff4d2a`             | Decorative only: link underlines and the link hover tint |
| `--accent-tint`        | `#fff7f4` / `#1c0f0c` | Callout and eyebrow backgrounds                          |
| `--accent-border`      | `#ee4b2b` / `#b94129` | Meaningful borders                                       |
| `--glow`               | `#ffe0d8` / `#521a0f` | The hero's radial glow (decorative)                      |
| `--selection-bg`       | `#ffd1c6` / `#642114` | `::selection`, with `--text`                             |
| `--focus-ring`         | `#b42300` / `#ff4d2a` | The solid line of the focus ring (`--focus-shadow`)      |

The places: one primary button per view; eyebrow labels (`.tool-category`,
`.toc-title`); running-text link underlines; the focus ring (a box-shadow over a
transparent outline, which forced-colors mode paints); text selection; native checkboxes, radios and
ranges through `accent-color` on the root; the hero glow; and the current nav
link's bar.

- `#ff4d2a` is never small text in light mode (3.31:1 on white), never the
  light focus ring (2.92:1 on the tints), and white never sits on it.
- Vermilion never means "error" or "loser". Errors keep `--danger` plus an icon
  and text; a losing score stays neutral.
- The hero duel marks its winner with the text "Wins" and `--accent-text`, never
  colour alone. `--primary`, `--primary-hover` and `--on-primary` are now
  deprecated aliases of the solid accent tokens.

### Links

As on tailwindcss.com, **only links inside running text are underlined**, and
they stay underlined at rest (WCAG 1.4.1): the accent against body text is only
about 2.7:1, so colour alone can't mark a link. The base `a` rule gives `--text`
colour, weight 600 and a 1px `--accent-vivid` underline at a 3px offset.

On hover the underline stays 1px and the text colour doesn't change. A
`--link-tint` wash fills upward from the underline: `background-size` goes from
`100% 0%` to `100% 100%` over 150ms `cubic-bezier(0.4, 0, 0.2, 1)`, anchored at
the bottom. `box-decoration-break: clone` (with the `-webkit-` prefix) repeats it
on every line of a wrapped link. Under `prefers-reduced-motion: reduce` it
appears instantly; under `forced-colors: active` there is no tint and the link
is `LinkText` with its native underline. Every opt-out below also sets
`background-image: none`, so the tint never reaches navigation.

- Header nav: `--text-sm` in `--text-muted`, never underlined. Hover turns the
  text `--text` on a `--fill-hover` pill (0.5rem radius); only `color` and
  `background-color` transition, for 150ms, under
  `prefers-reduced-motion: no-preference`. `aria-current="page"` is `--text`,
  weight 600 and a 2px `--accent-solid` `border-block-end` (a border, not a
  shadow, so forced colors keep it).
- Footer: muted, never underlined; hover turns it `--text`.
- Brand, breadcrumbs, results nav: no underline at rest, underline on hover.
  Breadcrumb separators are a decorative `chevron-right` icon.
- TOC: Tailwind's docs-sidebar rail (see `.toc-link`).
- Buttons: never underlined, except `.button-link`.
- Links inside headings (including the card title link): no underline, no tint.
- Links to suprabhat-dev.com end with a decorative `arrow-up-right` icon
  (`.icon-external`, mirrored in RTL).

Selector-anatomy `.part` underlines, `.numeral[data-decided]` and the decided
ladder outcome are state indicators, not link styling. Keep them.

### Icons

Lucide via `@lucide/astro` (pinned, ISC; see [third-party.md](./third-party.md)),
rendered at build time as inline SVG. It adds no client JS.

- Use `<Icon name size label? />` (`src/components/Icon.astro`). `name` is an
  `IconName` from `src/lib/icons.ts`. Icon.astro maps every name to a per-icon
  import (`@lucide/astro/icons/<name>`) with `satisfies Record<IconName, …>`, so
  an unregistered name or a missing mapping fails `astro check`.
- `size` is 16, 20 (default) or 24; stroke width 1.75; colour `currentColor`.
- Decorative by default (`aria-hidden="true"`, `focusable="false"`). Pass
  `label` only when the icon carries meaning on its own; it then renders
  `role="img"` and `aria-label`. An icon next to visible text is decorative.
- Registered icons and their only uses: `sun` / `moon` (theme toggle, swapped
  by `[data-state]` in CSS), `copy` (Copy link buttons), `check` (registered for
  copy feedback, unused for now), `plus` (Add selector, Add declaration),
  `arrow-up-right` (card corner, external links and link rows),
  `chevron-right` (breadcrumbs, internal link rows), one per tool category, and
  the section-header chips: `layout-grid` (home Tools), `book-open` (tool
  explainers), `link` (Related tools), `shield-check`, `hammer`, `user` (About),
  `list-checks`, `flask-conical`, `package`, `flag` (Methodology).
- Category icons: `CATEGORY_ICONS` (`CSS` → `braces`, `Accessibility` →
  `accessibility`) `satisfies Record<ToolCategory, IconName>`, and
  `ToolCategory` comes from the collection's `z.enum`. A new category fails the
  build until it has an icon.
- Lucide's template leaves whitespace text nodes inside each `<svg>`. They are
  never rendered or read, but text checks over `textContent` must skip SVGs.

### Buttons

One shape (a pill, `--radius-pill`), one set of states and six variants, all on
`.button`. Inputs, selects and textareas are not buttons: they keep
`--radius-control` and a 3:1 `--border-control-on-fill` border.

| Variant (`.button` +) | Rest                                                            | Hover                                                   | Pressed (`:active`, `[aria-pressed='true']`) |
| --------------------- | --------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------- |
| `.button-primary`     | `--accent-solid`, `--on-accent`, top highlight and small shadow | `--accent-solid-hover`, `translateY(-1px)`, accent glow | `translateY(0)`, no glow, `--on-accent` ring |
| `.button-secondary`   | `--fill`, `--stroke-hairline` `--border` ring (the default)     | `--fill-hover`, `--accent-border` ring                  | `--fill-active`, `--text` ring               |
| `.button-outline`     | transparent, `--border-strong` ring                             | `--fill`, `--accent-border` ring                        | `--fill-active`, `--text` ring               |
| `.button-ghost`       | transparent, no ring                                            | `--fill`                                                | `--fill-active`, `--text` ring               |
| `.button-link`        | a 1px `--accent-vivid` underline, no fill                       | its icon moves 2px (`arrow-up-right` moves up and out)  | no ring                                      |
| `.button-icon`        | square at its size; a circle with the pill                      | per the variant it's combined with                      | per the variant                              |

| Size         | Height                    | Inline padding | Text          |
| ------------ | ------------------------- | -------------- | ------------- |
| `.button-sm` | `--control-compact` 2rem  | 0.75rem        | `--text-sm`   |
| default      | `--control-size` 2.75rem  | 1.125rem       | `--text-sm`   |
| `.button-lg` | `--control-large` 3.25rem | 1.5rem         | `--text-base` |

- The ring is `box-shadow: inset 0 0 0 var(--stroke-hairline)`, not a border. Every button also has
  a transparent `--stroke-hairline` border and `background-clip: padding-box`, so
  `forced-colors: active` can swap in a real `ButtonText` border, with no box
  shadow, without changing the size.
- Icon-to-label gap is `--space-2xs`. Targets are at least 24×24 CSS px (WCAG
  2.5.8); the default is 44px.
- `:focus-visible` adds `--focus-shadow` after the button's own inner ring, so
  the focus ring sits outside the pill. Don't put a button in a box that clips
  overflow without padding for the ring.
- `:disabled` and `[aria-disabled='true']`: opacity 0.55, `cursor: not-allowed`,
  and no hover or pressed styles.
- Transitions: only `background-color`, `box-shadow`, `transform` and `color`,
  150ms `cubic-bezier(0.4, 0, 0.2, 1)`, under
  `prefers-reduced-motion: no-preference`. With `reduce`, no transform and no
  transition.
- One `.button-primary` per view.
- `.button-icon` has no visible text, so it **must** have `aria-label` or
  visually hidden text. `tests/e2e/a11y.spec.ts` fails any `.button-icon`
  without an accessible name.
- Uses: Compare selectors (primary); Add selector, Add declaration and Copy link
  (secondary, with an icon); Remove and Sort by specificity (ghost, small); the
  theme toggle (secondary, small, sun or moon icon; icon-only below 30rem, with
  its accessible name kept); the home link strip (outline, full-width in a
  three-column strip); the tool aside's checks, report and related-tool rows
  (link).

### Cards

`.tool-item` on the home page and the tools index. The whole-card link overlay
(`.tool-title a::after`) stays the only link.

- A category chip at the top-left: the category icon (and, on the home page,
  the category name) in `--accent-text` on `--accent-tint`. On the tools index
  the chip is the icon alone and `aria-hidden`, because the section heading
  names the category.
- `arrow-up-right` at the top-right in `--text-muted` at 60% opacity.
- `:hover`, `:focus-within` and `:has(a:focus-visible)`: border `--accent-border`,
  shadow `--shadow-card-hover`, arrow at full opacity and moved
  `translate(2px, -2px)` (motion only without `reduce`). Only `:hover` lifts,
  `translateY(-2px)`, and only inside `(hover: hover) and (pointer: fine)` with
  no reduced-motion preference, so touch screens never keep a stuck hover.
- `forced-colors: active`: no shadow; the border turns `Highlight` on hover and
  focus.
- No JS: the hover is pure CSS. The pointer spotlight was left out of this
  release, because it would have added client JS to the zero-JS home page.

## Type and rhythm

Tailwind's fixed scale. Sizes step up at breakpoints instead of using `clamp()`.
Every size has a matching `--text-<size>--line-height`.

| Token         |     Size | Line height | Typical role                                     |
| ------------- | -------: | ----------: | ------------------------------------------------ |
| `--text-xs`   |   .75rem |        1rem | Eyebrow labels (with a 1.5rem line height)       |
| `--text-sm`   |  .875rem |     1.25rem | Metadata, nav, TOC, code blocks, explainer prose |
| `--text-base` |     1rem |      1.5rem | Body, UI, card titles, tool intro                |
| `--text-lg`   | 1.125rem |     1.75rem | Home lead, inner-page and explainer h2           |
| `--text-xl`   |  1.25rem |     1.75rem | Logo, tabs, verdicts                             |
| `--text-2xl`  |   1.5rem |        2rem | Metric values, accessible-name verdict           |
| `--text-3xl`  | 1.875rem |     2.25rem | Tool and inner-page h1, explainer title          |
| `--text-4xl`  |  2.25rem |      2.5rem | Home hero h1 (base), footer slogan               |
| `--text-5xl`  |     3rem |           1 | Home hero h1 from `sm`, home footer slogan       |
| `--text-6xl`  |  3.75rem |           1 | Home hero h1 at `xl`                             |
| `--text-7xl`  |   4.5rem |           1 | Home hero h1 from 90rem                          |
| `--text-8xl`  |     6rem |           1 | Unused since the two-column hero                 |

Breakpoints (literals in `@media`): sm 40rem, md 48rem, lg 64rem, xl 80rem,
2xl 96rem. Tracking: `--tracking-tight` -.025em (h1, h2), `--tracking-tighter`
-.05em (home hero and home h2), `--tracking-widest` .1em (eyebrows). `html` sets
line-height 1.5; other line-height tokens are UI 1.4, body 1.6 and code 1.5.

The explainer body follows Tailwind's `.prose`: .875rem with line-height 2 in
`--text-body`, `h2` at `--text-lg` / 1.5556 with 5rem above, `h3` at
`--text-base` with 4rem above (1.5rem straight after an h2), square `ul`
markers in `--marker`, decimal `ol` markers in `--text` at 600. Inline code has
no pill, and its backticks are drawn with `content: "`" / ""` so screen readers
don't announce them. Home and card paragraphs keep their own roles.

Specificity score numerals use a separate container-relative data-display scale.

Spacing is fixed multiples of `--spacing: 0.25rem`:

| Space token (`--space-`) |  Value | Pair token | Below `sm` | From `sm` |
| ------------------------ | -----: | ---------- | ---------: | --------: |
| 3xs                      | .25rem | s-m        |       1rem |    1.5rem |
| 2xs                      |  .5rem | m-l        |     1.5rem |      2rem |
| xs                       | .75rem | l-xl       |       2rem |      3rem |
| s                        |   1rem | xl-2xl     |       3rem |      4rem |
| m                        | 1.5rem |            |            |           |
| l                        |   2rem |            |            |           |
| xl                       |   3rem |            |            |           |
| 2xl                      |   4rem |            |            |           |
| 3xl                      |   6rem |            |            |           |
| section                  |   5rem |            |            |           |

`--gutter` is `clamp(1rem, 4vw, 2.5rem)`.

The parent owns rhythm:

- `.flow`: normal siblings get `s`; preceding space for h2 is `l-xl`, for h3 `m`;
  heading-to-content is `xs`. Override with `--flow-space` for a group, or set
  `--flow-heading-space` on a heading (or on the element after one) to change
  its own preceding space.
- `.stack`: column flex with `--stack-space` (default `s`).
- `.cluster`: wrapping inline group with `--cluster-space` (default `2xs`).
- `.region`: block padding `xl-2xl`, never viewport-height sections.
- Group-to-group space should be at least 1.5 times within-group space.
  Do not add child top/bottom margins to compensate for a missing parent primitive.

Use logical properties, `minmax(0, 1fr)` and `min-inline-size: 0` in grids.
Workbench panes are query containers: internal layouts respond to available
pane width, not the viewport. DOM order stays input, then output.
Tables/code may scroll internally; code regions must be named and keyboard
focusable. Use [codeBlock](../src/lib/view/code.ts) for dynamic snippets.
Do not clip an outline to hide overflow.

## Layout

The page should never look like a narrow column in an empty window. Fix "half
width" by composing the page (a header or contents column, an aside, a demo
beside the text), never by stretching paragraphs: no paragraph is wider than
75 characters.

| Token              | Value                                | Use                                                          |
| ------------------ | ------------------------------------ | ------------------------------------------------------------ |
| `--container-wide` | 90rem                                | `.wrap`: every page, header and footer                       |
| `--measure`        | 68ch                                 | Running text: `.prose`, explainers, leads, workbench `p`     |
| `--measure-lead`   | 46rem                                | `.tool-lead` (about 73ch of Inter at 16px; rem for the swap) |
| `--rail`           | 2.5rem                               | Hatched side rails                                           |
| `--gutter`         | `clamp(1rem, 4vw, 2.5rem)`           | Inline padding inside every container                        |
| `--section-space`  | `clamp(4rem, 8vw, 8rem)`             | Block padding at both ends of every `.section` band          |
| `--seam`           | 1.5rem                               | The hatched strip between bands                              |
| `--dots`           | `radial-gradient(--pattern-fg 1px…)` | The dot grid in card previews, at 16px                       |
| `--pattern-fg`     | see Colour                           | Rails, hairlines, seams, dots, the hero stage outline        |

- **Shell.** `BaseLayout` wraps header, main and footer in `.page-shell`. From
  `md` it is a three-column grid,
  `var(--rail) minmax(0, var(--container-wide)) var(--rail)`. The rails are empty
  `aria-hidden` elements that run the full page height, with a `--stroke-hairline` (2px)
  `--pattern-fg` inline border and a fixed 10px `--hatch`. Below `md` there are
  no rails.
- **Hairlines.** `.hairlines` draws `--stroke-hairline` (2px) `--pattern-fg` rules above and below a
  row with `200vw` pseudo-elements from `-100vw`. They are symmetric, so RTL
  needs nothing. The heroes' inner rows use them.
- **Clipping.** `.page-shell` has `overflow-x: clip`. Never `hidden`: that makes
  it a scroll container and the sticky `.site-header` stops sticking.
- **Home hero.** From `lg`, `minmax(0, 5fr) minmax(0, 7fr)`: the h1 and lede on
  the left, and on the right a Specificity duel rendered at build time with
  `buildDuel` and the `scoreView`/`verdictView` helpers (`HeroDuel.astro`). The
  duel sits on a hatched double bezel (1rem outer radius and 0.5rem padding,
  0.5rem inner radius, `--stroke-hairline` `--pattern-fg` outlines) over a decorative
  `--glow`. The h1 is three fixed lines so the font swap can't change its line
  count. Its caps are in em, because `ch` follows the fallback's "0": the h1 at
  11em (about 18ch) and the lede at 48em (about 75ch at 18px; in two columns the
  5/12 column is narrower, so the column sets the width).
- **Hero pair picker.** `HERO_PAIRS` (`src/lib/app/defaults.ts`) holds three
  labelled pairs; `HeroDuel.astro` builds a duel for each at build time and
  throws if any is invalid. Above the stage, a `<fieldset>` with the visible
  legend "Try a pair" holds three real radios (visually hidden), each followed by
  its `.hero-chip` label: the `button-sm` look (32px pill, `--fill`, a `--stroke-hairline`
  `--border` ring, `--accent-border` ring on hover). Checked is `--accent-tint`,
  an `--accent-border` ring, `--accent-text`, weight 600 and a check icon, so it
  never relies on colour alone. The focus ring is `--focus-shadow` after the
  chip's own ring, drawn on `:focus` because WebKit drops `:focus-visible` when arrow keys
  move through a radio group. Radios, labels and the stage are siblings, so
  `.hero-pair:nth-of-type(n):checked ~ .hero-stage > .hero-panel:nth-child(n)`
  shows the matching panel without `:has()` or JavaScript; the others are
  `display: none`, out of the accessibility tree. The stage is
  `aria-live="polite"` (whether a `display` change is announced varies by
  screen reader). Forced colors: chips get a `ButtonText` border, the checked
  one a `Highlight` border (not a fill: some platforms' `HighlightText` on
  `Highlight` is under 4.5:1). The picker styles at most three pairs; `HeroDuel.astro`
  refuses more. The Specificity card runs its own two-selector example.
- **Forced colors.** The hatch, glow, hairlines and dot grid are hidden; seams
  become a real `CanvasText` rule; the hero stage and previews get real borders,
  and cards and panes keep theirs.
- Every grid track uses `minmax(0, …)`. Workbenches keep their own tracks, at
  full width; their paragraphs still keep `--measure`.

### Navigation

- **Header row:** the brand, then (from 48rem) a `<nav aria-label="Site">` list
  with Methodology and About as `.nav-link`s: no underline, a pill on hover,
  and the current page in weight 600 with a 2px `--accent-solid` bar under it.
  Then the theme toggle and the `.menu-button`, which reads "Tools" from 48rem
  and "Menu" below (the hidden word is `display: none`, so the accessible name
  is always the visible one).
- **The sheet, at every width:** a native popover (`.nav-sheet`, `popover`),
  opened by the `.menu-button` (`button-secondary button-sm`) with
  `popovertarget`. It is `min(--menu-width, 100vi)` wide (26rem), full height,
  from the inline end, on `--surface-overlay` with a `--stroke-hairline`
  `--border` edge and `--shadow-sheet`, over a blurred 72% `--bg` backdrop.
  Inside: the brand and a 44px close button, a hatched strip, a mono tool-count
  eyebrow in `--accent-text`, then `<nav aria-label="Main">` with one group per
  category (`groupByCategory`, the same helper as `/tools/`): a muted label with
  the category icon and a `ul[role=list]` labelled by it, of 48px rows (an
  `--accent-tint` icon chip, the label, a chevron). A rule sets off "The lab":
  All tools, Methodology, About. A `--surface` footer holds the slogan and the
  report link. The current page gets weight 600 and a 2px `--accent-solid` bar
  on the inline-start edge.
- **Growth:** one level of groups by technology. Add a category hub page only
  when a category has about four tools and unique explanatory content; until
  then `/tools/#category-*` is the hub. Tool URLs stay flat.
- **Motion:** the sheet slides in over `--duration-sheet` (240ms, `--ease-out`)
  with `@starting-style` and `allow-discrete`; groups follow 30ms apart, so the
  stagger doesn't grow with the tool count. With
  reduced motion it fades, at most. The page behind doesn't scroll while it is
  open (`:root:has(.nav-sheet:popover-open) { overflow: clip }`).
- **Without the Popover API** the menu button and the header-row list are
  hidden and the sheet's lists wrap on their own rows under the brand. Without JavaScript the sheet still opens and
  closes natively.
- **Inline scripts:** only `theme-inline.js` (in `<head>`) and
  `enhance-inline.js` (end of `<body>`, as an inline `type="module"` script so it
  never blocks parsing), each hashed into the CSP. Together they
  must stay under 2.5 KB gzipped per page (`report-sizes.mjs`). Nothing else
  goes inline; anything bigger is a bundled script on the page that needs it.
- Card spotlight: `[data-spotlight]` grids get a 240px accent radial under the
  pointer on fine pointers (`.tool-item::before`, behind the content,
  `pointer-events: none`); none in forced colors or with reduced motion.

### Tone bands and seams

- Every direct child of `main` is a band with `data-tone="plain"` (`--bg`) or
  `data-tone="tint"` (`--surface`, the full column width between the rails).
  Bands alternate in DOM order, starting with `plain` for the hero. Set the
  attribute in the page's markup; `tests/e2e/a11y.spec.ts` checks the
  alternation on every route.
- On a tint band, cards (`.tool-item`) and workbench panes step back to `--bg`
  so they stay separate from it. Every text colour on `--bg` and `--surface` is
  in the contrast gate.
- Every band that has a band after it draws the seam on its own `::after`: a
  `--seam` (1.5rem) strip of `--hatch` with `--stroke-hairline` `--pattern-fg` hairlines above
  and below, full bleed (`200vw` from `-100vw`, clipped by `.page-shell`), inside
  the band's end padding. No extra DOM. It hangs off the earlier band because a
  deferred (`content-visibility: auto`) band would clip its own top edge.
- Rhythm: `--section-space` at both ends inside a band, plus `--seam` at the
  foot of a band that is followed by another. Heroes keep their own padding. The
  specificity inspect band (`.section-tools`) ends `--space-l` after its panels,
  so switching tabs doesn't open a gap (its e2e test).
- Sections are not numbered; they aren't a sequence.
- Below-the-fold bands that are heavy to render use `.section-deferred` (the
  home Tools band, the specificity explainer), which keeps Lighthouse's blocking
  time at 0.

### Section header

`SectionHeader.astro` (`title` or a default slot for markup such as a link,
`id`, `icon`, optional `eyebrow` and `lead`, `level` 2 or 3, `size`
`default` / `compact` / `display`) renders, in order:

1. A decorative icon chip: `--accent-tint` fill, `--accent-text` icon, and a
   faint accent ring. The icon is a registered `IconName`.
2. An optional eyebrow in `--font-mono`, `--text-sm`, `--accent-text`, in
   sentence case. It passes on `--bg`, `--surface` and `--accent-tint`. Use an
   eyebrow only for text the page already has or computes (the tool category, a
   tool count, "Explainer"), never for new claims.
3. The heading: `--text-3xl` medium (`display`: 2.5rem, the home Tools heading;
   `compact`: `--text-lg` semibold, for a side column).
4. An optional lead in `--text-muted`, at `--measure`.

The header sits `--space-m` from its content. It's used for every section
heading on home, the tools index, About, Methodology and the tool pages'
explainer and related tools.

### Split layout

`.section-split` holds a `.split-head` and a `.split-body`. From `lg` it is
`minmax(0, 4fr) minmax(0, 8fr)` with `--space-l` between; below `lg` it is one
column, header first. DOM order is visual order.

- The head column is `position: sticky` below the site header, with a
  `max-block-size` and its own scrolling, so a head taller than the viewport is
  still reachable. It only sticks when the section is taller than the viewport.
- **About and Methodology:** one tint band. The head is a static "On this page"
  list (`PageToc.astro`) of the page's h2s, built from the same items the
  headings are rendered from (an e2e test compares them). It's hidden below
  `lg` (`.split-head-toc`); current-section highlighting is not wired. The body
  is a column of `.split-block`s, each a `SectionHeader` and prose at
  `--measure`.
- **Tool explainers:** `ExplainerBand.astro` takes the title, lead and tool. The
  head holds the section header, then the specificity explainer's "On this page"
  list (it no longer sticks by itself), then `ToolAside.astro`: the by-line, the
  "How this tool is checked" and "Report a wrong result" `.button-link` rows and
  the Related tools `aside` (an h3, so it doesn't become the parent of the
  explainer's own h3s). The body is the explainer prose. `ToolLayout` requires an
  explainer for that reason.
- **Tools index:** each category band is a split: the section header (category
  icon, computed tool count as eyebrow) beside its plain card list.

### Bento tool cards (home only)

- `.tool-list-bento`: one column, two from `sm` (a lone last card spans both),
  six from `lg` with spans 4 + 2, then 2 + 4, repeating by `:nth-child(4n + …)`,
  and a lone last card spanning all six. No `grid-auto-flow: dense`, so reading
  and focus order stay DOM order.
- Card anatomy: category chip, arrow, title (the whole-card link overlay),
  summary, preview, "Updated" line. Large cards (the 4-span ones) put the preview
  in a second column the full height of the card; small cards keep it below the
  summary.
- Hover and focus are as in Cards above. The illustration plays its short
  story without changing the size of the card or the illustration.
- Each card settles the last `--reveal-distance` as it scrolls in (see Motion).
- The tools index keeps plain cards without previews.

### Card scenes

The home cards share a 320 by 160 drawing surface. Position wrapper groups
with SVG attributes and animate their children in `scenes.css`. Show the
answer at rest, including on touch; do not make someone play an animation
to read it. Scores, underlines, graph points, names and stop numbers come
from the tool engines. Use short fixtures, not hand-written verdicts.

The scenes are decorative and non-interactive. Only hover or keyboard focus
plays the story; reduced motion and forced colors keep the finished drawing.
Use semantic text and marker colours (dotted types, dashed classes), and
CanvasText and Highlight in forced colors. Keep text in the page's mono font.

## Motion

Motion is a layer on top of a finished, static page. Every rule below sits in
`@media (prefers-reduced-motion: no-preference)`, and every scroll-linked one
also in `@supports (animation-timeline: …)`, so reduced motion and browsers
without scroll-driven animations (Firefox today) get the final state. The
global override in `utilities.css` stays as the safety net.

| Token               | Value                            | Use                                            |
| ------------------- | -------------------------------- | ---------------------------------------------- |
| `--duration-fast`   | 150ms                            | Hover and state transitions                    |
| `--duration-sheet`  | 240ms                            | The navigation sheet                           |
| `--duration-page`   | 280ms                            | Page transitions, the hero's ticks and winner  |
| `--duration-reveal` | 600ms                            | Bento card settle (scaled to its scroll range) |
| `--ease-standard`   | `cubic-bezier(0.4, 0, 0.2, 1)`   | Hover and state transitions                    |
| `--ease-out`        | `cubic-bezier(0.2, 0.7, 0.2, 1)` | The sheet, the tool's numeral roll             |
| `--ease-emphasis`   | `cubic-bezier(0.2, 0, 0, 1)`     | Page transitions, the hero load moment         |
| `--reveal-distance` | 1.5rem                           | How far a bento card travels as it settles     |

Rules:

- Animate only `transform`, `translate`, `scale`, `opacity` and colour, never
  `transition: all`.
- **Scroll-linked animations are stricter: `opacity` and transforms only.**
  Those are the properties a scroll timeline can run on the compositor; colour
  or `box-shadow` would repaint on every scroll frame. `tests/e2e/scroll.spec.ts`
  reads each scroll-linked animation's keyframes and fails otherwise.
- **Never `background-attachment: fixed`.** It moves scrolling to the main
  thread in Chromium, so the whole viewport repaints per frame and a busy main
  thread stalls the scroll. The same spec checks every route.
- **The opacity rule.** Nothing is ever below full opacity because the user
  hasn't scrolled to it, or while the page loads. Axe and the contrast checks
  run on whatever state the page is in, and find-in-page and print must see
  everything. Scroll reveals use `translate` and `scale` only. The one opacity
  fade is the page transition's snapshot of the old and new page.
- At most one orchestrated load moment per page, ending within 900ms.

Where motion is used:

- **Page transitions** (`base.css`): cross-document View Transitions. The old
  page fades out and rises 0.5rem, the new one fades in from 0.75rem below, over
  `--duration-page` with `--ease-emphasis`. The header is its own group
  (`view-transition-name: site-header`) with its group animation off, so it holds
  still. View transition names must be unique per page or the browser skips the
  transition; an e2e test checks every route.
- **Home hero load moment** (`components.css`): both score triples settle in
  column by column (IDs, classes, types, 60ms apart, a `--score-tick-offset`
  translate), then the winner's border draws from `--border` to
  `--accent-border` with a `scale` from 0.98, and "Wins" goes from `--text-muted`
  to `--accent-text`. Done by 680ms. Choosing another pair replays it on the new
  panel, because `display: none` restarts its animations.
- **Header on scroll** (`layout.css`): a decorative `::before` layer behind the
  header's content carries the darker `--border` rule and `--shadow-header`, and
  only its opacity goes from 0 to 1 over the first 8rem of scroll. The height
  never changes; the layer is absent in forced colors.
- **Back to top:** the 3rem footer link has a quiet track. On a root scroll
  timeline, two clipped half-rings rotate in sequence, each covering half the
  page. Only the fixed control fades and translates in over the first 40vh:
  it is a shortcut, not content, and keyboard focus disables the entrance.
  Reduced motion, forced colors and the static fallback do not animate the
  ring. At 320px or below 32rem high the link takes its place after the footer
  links. The 48px target exceeds the
  [24px target-size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- **Bento cards** (`components.css`): each card translates from
  `--reveal-distance` to 0 on its `view()` timeline over `entry 0% entry 60%`.
  A card that is only partly in view at load is still mid-settle; at 1440×900
  and 390×844 the cards start below the fold, and an e2e test checks that any
  card in view at load is in its final position.

Nothing else gets scroll motion: no reveals on headings, paragraphs or sections.

## Adding a tool: ten steps

1. Add a collection entry with title, slug, summary (148-160 characters), status,
   category, keywords, publishedAt, updatedAt, explainerTitle, term and citations.
   The first citation defines the term. The social-image title (`ogTitle`) is optional.
2. Set a unique numeric `order` and concise `navLabel`. Add the slug to
   `SCENE_SLUGS` and its component to `ToolScene.astro`'s typed map;
   `sceneFor()` rejects an unregistered slug when the cards build.
3. Add two or three distinct `related` references, excluding the tool itself.
   [getTools](../src/lib/seo/tools.ts) validates and sorts these records.
4. Create the route with [ToolLayout](../src/layouts/ToolLayout.astro), passing
   the collection entry, title, heading and lead. It owns metadata, breadcrumbs,
   the single h1, WebApplication schema, no-JS notice and related links.
5. Put `ToolWorkbench` in the default slot. Supply a short `inputLabel` such as
   "CSS source", distinct from the form control's own label. It names the group
   through `aria-labelledby`; input goes before output, never CSS-reordered.
6. Place limits, units and privacy/sharing behaviour immediately under the input.
   Do not change existing URL behaviour as part of visual work.
7. Pre-render a useful result. Add labeled output sections and plain anchor
   navigation; reserve live regions for concise updates, not entire reports.
8. Use `ExplainerBand` in the `explainer` slot with measured inner prose.
   Keep headings sequential. The optional `after-tool` slot supports larger tools.
9. Keep engines headless, escape user data through the shared renderer, and
   enhance with a small controller. Add the collection summary to `llms.txt`,
   the title to the wrong-result issue form, and a methodology entry (checks and
   known limits). `/tools/` and the tool page's trust links are automatic.
10. Add route coverage for metadata, fonts, headings, keyboard use, both themes,
    no-JS and reflow. Run lint/check/tests/contrast/build/e2e and inspect screenshots.

The HTML category uses the cable icon. On Popover Wiring Map the table is the
accessible representation; the adjacent SVG repeats its numbered connections
and is hidden from assistive technology. Dashes distinguish inactive paths
without depending on colour. The tab-focusable table scrolls within its own
region at narrow widths.

## Deprecated aliases and exceptions

Every alias below is removed **in the release after the design-system release**.
Do not use them for new work.

| Alias                                  | Replacement                                                       |
| -------------------------------------- | ----------------------------------------------------------------- |
| `--font`                               | `--font-sans`                                                     |
| `--font-prose`                         | `--font-sans`                                                     |
| `--surface-0`                          | `--bg`                                                            |
| `--surface-1`, `--surface-2`, `--bg-2` | `--surface`                                                       |
| `--surface-3`, `--bg-3`                | `--surface-inset`                                                 |
| `--text-2`                             | `--text-muted`                                                    |
| `--text-3`                             | `--text-faint`                                                    |
| `--line`                               | `--border-subtle`                                                 |
| `--control-border`                     | `--border-strong` (filled inputs need `--border-control-on-fill`) |
| `--accent-strong`                      | `--accent-hover`                                                  |
| `--max-width`                          | `--container-wide`                                                |
| `--primary`, `--primary-hover`         | `--accent-solid`, `--accent-solid-hover`                          |
| `--on-primary`                         | `--on-accent`                                                     |

Legitimate numeric exceptions: font-face descriptors/generated metrics,
media/container query thresholds (custom properties cannot be used there),
structural zero/100%/grid counts, SVG geometry, and fixed-pixel OG canvases.
OG typography and colours still derive from tokens and use the Latin Figtree file; the image library selects the Bold and Regular instances from the variable axis. The image
library's single-colour `bgGradient` option creates a solid background.
`LiveExample` intentionally keeps fixed demo canvas colours and example CSS
inside a shadow root: these teach the cascade, not the site's palette. System
colours remain in forced-colour overrides. Accessibility-only reduced-motion
overrides and visually-hidden geometry are not ordinary UI spacing.

## Focus

One ring, never a border plus an outline.

- **Everything focusable:** `--focus-shadow`, a solid 2px `--focus-ring` line
  (3:1 on every surface, checked by the contrast gate) and a 4px
  `--focus-halo` (28% of the ring colour) outside it. It follows the element's
  radius. Elements with their own `box-shadow` (buttons, hero chips, tool
  cards) list theirs first and `--focus-shadow` after it, or the ring would be
  overridden.
- **Inputs and textareas:** no ring outside the border. The border itself turns
  `--focus-ring` and the halo sits outside it, so there is one line.
- **Links in running text** (`p`, `li`, `dd`, `td`, `figcaption`,
  `blockquote`): the halo fills `0.15em` around the words and a 2px
  `--focus-ring` outline sits on its edge. A box-shadow can't leave that room
  clear without knowing the surface colour. Links have no border, so this is
  still one line.
- **Tool cards:** the card shows the ring; the title link inside draws none.
- **Native checkboxes, radios, selects, ranges and anything inside an SVG** keep
  `--focus-outline`: Safari draws native controls itself and SVG has no
  box-shadow.
- **Forced colors** drops every box-shadow, so each ring sits over a
  transparent `--focus-outline-hidden`, which forced-colors mode paints in
  `Highlight`. `tests/e2e/a11y.spec.ts` checks inputs, buttons and links there.
