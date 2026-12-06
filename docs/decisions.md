# Decisions

## Ready-made examples as share links (2026-12-06)

Five tools list four examples. On the four paste-in tools they sit under the
intro, above the tool: inside the input panel they made it too tall to stay
sticky and put links between the input and its buttons in the Tab order. On
Specificity Wars they sit under the duel, so both scoreboards still fit a
phone's first screen. Each example is typed data
beside its engine (`examples.ts`), turned into a share link at build time by
`exampleLinks`, which throws if one doesn't encode, so a broken example can't
ship. No new runtime code: following the link is the same as opening a shared
result, and Specificity Wars loads its examples in place through the existing
`data-try` handler. A unit test per engine checks that each example shows what
its label claims (the finding, the winner, the layer order). Links are
`nofollow`; the parameter URLs canonicalise to the tool page. Selector
Playground has no examples list: it never puts input in a URL, and typing a
selector is already instant.

## Copy report on Specificity Wars: every tool has one (2026-12-04)

Specificity Wars gets Copy report for the duel: the verdict, each selector's
score and result, the fixes for the chosen selector (code in fenced blocks
whose fence outgrows any backtick run), and each selector's breakdown from the
shared `selectorBreakdown`. Nesting and cascade stay behind the share link,
which carries the whole state; the report says so rather than half-reporting
them. The duel is rebuilt from current inputs on click, so a report never lags
behind the render debounce, and any duel change hides a stale report. All six
tools now have Copy report.

## Copy report on Selector Playground; shared selector breakdown (2026-12-04)

Selector Playground gets Copy report: each selector in the list with its part
by part table (kind, the three columns, why) ending in the total, plus
warnings. The playground promises no input in the URL, so its report has no
share link; the selector is in the report itself. `selectorBreakdown` in
`src/lib/app/report.ts` is shared with Specificity Wars so both explain a
selector the same way. The page had no early-click handling; its loader now
holds a Copy report click until the analyzer is ready.

## Copy report on Stylesheet Audit (2026-12-04)

Stylesheet Audit gets Copy report: the numbers, the ten heaviest selectors,
findings by group (first 20 each, with the remaining count), and layer order.
The audit runs in a worker, so a report asked for before it finishes is sent
when it does. If the browser has dropped clipboard permission by then, the
report is shown selected in the read-only field.

## Copy report on Accessible Name Wars (2026-12-04)

Accessible Name Wars gets Copy report: the verdict, element, role, rough
announcement and description, the top-level "which source wins" trace, and
each check with its fix, WCAG link and example. Elements longer than 200
characters are cut in the report, since the share link has the whole markup.
The announcement and WCAG link helpers moved into `views.ts` exports so the
page and the report can't disagree.

## Copy report on Focus Order Trace; one browser helper (2026-12-04)

Focus Order Trace gets Copy report: Tab order table, focusable elements Tab
skips, and each check with its fix and WCAG link. The clipboard and fallback
code now lives in `src/lib/report/copy.ts`, shared with Popover Wiring Map. The
lazy loaders hold an early click and replay it once the tool is ready; they
only held Copy link, so a first click on Copy report was lost. Both loaders
now hold either button, and a browser test makes Copy report the first
interaction.

## Copy report as Markdown, starting with Popover Wiring Map (2026-12-03)

A result is most useful where the fix happens: an issue or a pull request. Popover
Wiring Map now has "Copy report", which copies the same analysis as the page
(verdict, connections, findings with fixes and rule links, stacking) as
Markdown, with the share link when the markup fits in one. Reports quote pasted
markup, so `src/lib/report/markdown.ts` escapes table cells and picks a code
fence longer than any backtick run; a hostile name can't add a column or end a
code span. Backslashes inside code cells are left alone on purpose: code spans
print them literally, and GFM only reads a backslash before a pipe as an escape.
CodeQL's incomplete-escaping rule flagged the first version; the behaviour is
pinned by a unit test instead. Without the Clipboard API, or when permission is refused, the report
is shown selected in a read-only field. Copying a report doesn't change the
page URL. The other tools get a `report.ts` beside their engine in later
changes, reusing the same helpers.

## Grouped navigation sheet at every width (2026-12-03)

From 80rem the header was an inline row of every tool plus About: seven links,
one more for each new tool. The sheet is now the tool menu at every width, with
one labelled list per category built by `groupByCategory` (shared with
`/tools/`), then "The lab" (All tools, Methodology, About). From 48rem the
header row shows only Methodology and About, and the menu button reads "Tools".
Tool URLs stay flat: links, not URL paths, tell search engines the structure,
and moving URLs would break shared `?s=` links. No category hub pages yet; with
one to three tools each they would repeat `/tools/`. The open-time stagger now
steps per group, not per link, because the CSP forbids inline `--i` styles and
`nth-child` rules per link would need editing for every new tool. The script no
longer closes the sheet at 80rem, since the sheet exists at every width.

This supersedes the 80rem inline-row parts of the navigation-sheet entry below.

## Markdown twin of every page (2026-12-01)

`scripts/llms-full.mjs` already turns each indexable page's `<main>` into
Markdown for `llms-full.txt`. It now also writes that text to
`<route>index.html.md`, the llms.txt convention for directory URLs, and each
indexable page links it with `<link rel="alternate" type="text/markdown">`. One
extractor and one noindex rule serve both outputs, so the twin and the full
text can't disagree. The twins stay out of the sitemap. Evidence that crawlers
use them is thin; the cost is a few kilobytes of static files and one link tag.

## Lighthouse in CI (2026-12-01)

Lighthouse was a manual script for three routes, fetched with `npx --yes` at run
time. It is now an exact devDependency (13.6.0), audits every URL in the built
sitemap on mobile and desktop, starts `astro preview` itself, and runs as a CI
job on the verified build. `--check` fails when Accessibility, Best Practices or
SEO is below 100 on any route; those are deterministic for a static page, so one
run is enough. Performance is printed but not gated: on shared runners it moves
with the machine. Run it locally with three runs for real medians.

First local run (one run each): every route scored 100 in all four categories on
desktop, and in Accessibility, Best Practices and SEO on mobile. Mobile
Performance was 100 everywhere except `/` at 99 (TBT 134 ms).

The job is not yet a required check; it becomes one after it has passed on a
few pull requests.

## Home schema, Person subset and dated sitemap (2026-12-01)

The home page described none of its content in JSON-LD; it now has a `WebPage`
whose `mainEntity` is the same `ItemList` of tools as `/tools/`, built by one
helper (`toolItemList`). Items link by URL, not `@id`, because a tool's `#app`
node lives on its own page. Its `dateModified` is the newest tool update, the
same date the sitemap gives `/`.

The `Person` gains `alternateName` and `jobTitle`, copied from
suprabhat-dev.com, which stays canonical. Contact, location, employer and
portrait are left out on purpose: a second copy of personal data drifts. Change
the portfolio first, then mirror it here.

Sitemap dates were already taken from content; a browser test now proves each
`lastmod` equals the tool's `updatedAt` or the value in `freshness.mjs`. The
home description and lead also name the popover checker.

## Guard llms.txt against explainer drift (2026-12-01)

`public/llms.txt` lists every explainer question as a fragment link, but it was
edited by hand and Popover Wiring Map had none. A browser test now requires the
topics listed for each tool to equal that page's explainer question ids, in
order, and Popover's two longest answers were trimmed to the 40-60 word
answer-first range the other tools use. The file stays hand-written: generating
it would need the built pages, and the test catches drift at the same cost.

## Move reading progress to the return link (2026-12-01)

The header bar showed progress but offered no way back. A footer fragment
link combines both tasks without script. Two independent half-rings rotate
inside stationary clips; changing a gradient angle or a stroke offset would
require repainting. Without the timeline the track stays empty rather than
suggesting a false reading position.

The target is the body, not the sticky header. In local Chromium, Firefox
and WebKit checks, targeting the stuck header from the end of About left
the document scrolled; targeting the body returned it to zero. Explicit
`tabindex="0"` on the existing skip link keeps it first even in the tested
WebKit keyboard configuration. At high zoom a fixed circle would cover
content, so the trade-off is a shortcut reached in normal footer flow.

## A mark at text and favicon sizes (2026-12-01)

The old favicon had two strokes while both home links had only text. Keep
the text and add a third stroke, a terminal caret, to tie the mark to the
interactive tools. The header has no italic rule: its Geist Mono 600 slash
runs 300 units across 860 vertically. The mark uses that slope rather than
skewing the letters. An inline SVG rather than an image lets the link move
only the slash and caret. This costs a second copy of the favicon geometry;
the browser test compares the paths so the two cannot silently drift apart.

## 2026-12-01: Publish the same explanations for people and crawlers

Tool metadata and the short text index described the tools but did not connect
each explanation to its page, author or source. The tool frontmatter now owns
the explainer title and citations, shared by the visible pages and linked
structured data. The full text export reads built HTML rather than maintaining
a second set of answers. That adds a postbuild pass, but keeps corrections in
one place. Editorial dates require an explicit update; unlike build timestamps
or shallow-checkout history, they do not imply a change when none occurred.

## Tell each tool's story in its card (2026-12-01)

The old HTML wells showed results but not how to read them. Use five small
SVGs with a common viewBox and hover/focus keyframes instead of video or a
client renderer. A scaled clip reveals the graph without changing its path.
The static frame already contains the result, so nothing autoplays and no
new script is needed. The cost is a little more markup on home; the tools
index keeps the same plain cards. Use real positive tabindex values for the
first four stops in the focus scene rather than implying positive values
follow natural Tab stops.

## 2026-12-01: Predict native wiring without running a pasted page

Invoker attributes can refer to the wrong element, particularly when IDs repeat
or a template introduces a new tree. Rather than opening a live preview, parse
the fragment locally, resolve the native action, and show its source and limits.
Real activation belongs in test-owned browser fixtures. This separates standard
behavior from experimental support and avoids executing code, at the cost of
not observing listeners, computed styles or the live top layer. The tool sits
under HTML because it checks native attributes and activation; naming is one
check rather than the whole subject.

## No React, no shadcn, no Tailwind

- **React and shadcn** would hydrate a framework runtime on a page that needs one small island. The whole interactive part ships about 1.7 KB of gzipped JS before interaction; React alone is several times the 15 KB budget.
- **Tailwind** would hide the cascade behind utility classes. This site teaches specificity and layers, so its CSS is written by hand to show the approach: declared `@layer` order, `:where()` for zero-specificity base styles, no IDs in selectors, no `!important` except inside `prefers-reduced-motion`. The typography, type scale and spacing copy tailwindcss.com's values as plain CSS tokens (the neutrals are a warm grey instead of Tailwind's gray; see "Warm page shell" below); the Tailwind package is still not a dependency.

## Specificity library

`@bramus/specificity` 2.4.3 (MIT): passed all 40 reference vectors, scores each selector in a comma list separately, and is maintained. It doesn't expose per-part data, so `specificity.ts` walks the css-tree AST itself for the anatomy view. We import `@bramus/specificity/core` (its ES source) rather than the bundled entry so that it shares one copy of `css-tree/selector-parser` with our walker. `css-tree` is a direct dependency for that reason. The tests check that the parts always add up to the library's value.

The parser loads on first interaction: about 19 KB gzipped, plus 14 KB for the tool controller.

## Version notes (checked 2026-11-11 with `npm view`; font rows 2026-11-27)

| Package                      | Used                                                                                      | Note                                                                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| astro                        | 7.4.10                                                                                    |                                                                                                                                                 |
| @bramus/specificity          | 2.4.3                                                                                     |                                                                                                                                                 |
| @astrojs/sitemap             | 3.7.4                                                                                     |                                                                                                                                                 |
| astro-og-canvas              | 0.13.3                                                                                    | Loads the Latin Figtree `woff2` directly; no TTF needed.                                                                                        |
| @fontsource-variable/figtree | 5.3.0                                                                                     | Upright `wght` 300-900 only; italics are not copied. OG images only.                                                                            |
| inter-ui                     | 4.1.1 (exact)                                                                             | Official rsms Inter 4.1 variable build; subset at build time, keeping every layout feature.                                                     |
| @fontsource/geist-mono       | 5.3.0 (exact)                                                                             | Fontsource's Latin and Latin Extended files, copied unmodified. Replaced `@ibm/plex-mono` on 2026-11-28.                                        |
| subset-font / fontkitten     | 2.9.0 / 1.0.3 (exact, dev)                                                                | Subsetting and the GSUB/axis assertion. fontkitten was already installed through `@capsizecss/unpack`.                                          |
| vitest                       | 5.1.0                                                                                     |                                                                                                                                                 |
| @playwright/test             | 1.65.0                                                                                    |                                                                                                                                                 |
| @axe-core/playwright         | 4.14.0                                                                                    |                                                                                                                                                 |
| typescript                   | 6.0.3                                                                                     | **Not** the latest (7.0.2): `@astrojs/check` 0.9.12 allows `^5 \|\| ^6` and `typescript-eslint` 8.72.2 allows `<6.1.0`. Move to 7 when they do. |
| eslint / typescript-eslint   | 10.14.0 / 8.72.2                                                                          | `npm audit` reports a moderate `minimatch` advisory in this dev-only chain; the only fix is downgrading ESLint. Nothing ships to users.         |
| Node                         | 24 in CI                                                                                  | Local was 24.x; `engines` allows `>=22.23.4` (Astro's minimum).                                                                                 |
| GitHub Actions               | checkout v7, setup-node v7, upload-artifact v7, upload-pages-artifact v4, deploy-pages v4 | Latest majors at the time.                                                                                                                      |

## Astro settings

- **`compressHTML: true`** instead of the v7 default `'jsx'`. JSX whitespace rules can join words across lines in prose; the lossless mode can't.
- **Markdown syntax highlighting off.** Shiki emits inline styles, which the CSP blocks. Code samples are plain `<pre><code>`.
- **No `<ClientRouter />`.** Cross-document view transitions come from CSS (`@view-transition { navigation: auto; }`), turned off under reduced motion, so pages stay JS-free.
- **CSP** is Astro's built-in `security.csp` (a hashed `<meta>` tag). The pre-paint theme script's hash is also computed in `astro.config.mjs` from the same file the layout inlines. `frame-ancestors` can't be set from `<meta>`, and GitHub Pages can't send headers, so the site can be framed. It has no forms, sign-in or state worth clickjacking, so this is accepted.

## Island split

The first version of the island was 14.6 KB gzipped, right at the budget. It's now an entry (`specificity-app.ts`, about 1.7 KB) that only sets up the tabs, plus the tool controller and the parser, both loaded on first focus, pointer down or input. The controller reads the current form values on start, and a click on an action button made before it loads is replayed. A shared `?s=` link loads everything straight away.

## Design details

- **Numerals** use `clamp(4rem, 30cqi, 11rem)` instead of `14vw`: the selector cards sit side by side and can number up to eight, so sizing against the card (container query units) keeps three huge digits inside it at every width.
- **Fallback fonts** are generated, not hand-tuned. `scripts/font-fallbacks.mjs` (run by `npm run fonts` before `dev` and `build`, after `copy-fonts.mjs`) reads the served Latin files with `@capsizecss/unpack` and writes `src/styles/fonts.generated.css` with Capsize's `createFontStack`: `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` for Inter (Arial, Segoe UI, Helvetica, with Liberation Sans sharing Arial's) and IBM Plex Mono (Consolas, Menlo, also matching DejaVu Sans Mono, and Courier New, also matching the metric-compatible Liberation Mono and Cousine). Courier New's metrics come from `@capsizecss/metrics`; Consolas and Menlo aren't in that collection, so their metrics are written into the script from the font files. `ui-monospace` can't be referenced from `@font-face`, so it stays in the stack after the adjusted faces. An e2e test checks fallback widths stay within 2% of each web font, and that delaying the web fonts by 1.5 s causes no layout shift.
- **Fonts:** `scripts/copy-fonts.mjs` writes everything in `public/fonts/`: the two Inter subsets, IBM's Plex Mono files and both OFL licences. Only `inter-latin.woff2` is preloaded.
- **`[hidden]`** lives in the `utilities` layer. In `reset` it lost to components that set `display`, which is exactly the kind of layer-order surprise the tool explains.
- **Nested `@media` declarations** expand to an `:is()` of the parent list, matching how browsers treat nested declarations blocks.
- **Final review:** removed the boxed background and border from the nesting callout. It's now a plain, slightly larger paragraph.

## Design-system font roles (historical, superseded by Figtree below)

Geist Sans and Geist Mono are self-hosted from Fontsource 5.3.0 (OFL-1.1).
Both served Latin files have unitsPerEm 1000, x-height 530, cap-height 710,
ascent 1005, descent -295 and line-gap 0. The Sans file adds 29,400 bytes;
Mono remains 23,128 bytes. Latin-ext stays demand-loaded.

| Role                                                                    | Family     |
| ----------------------------------------------------------------------- | ---------- |
| Prose, UI, labels, navigation, headings, findings, footer               | Geist Sans |
| Code, CSS/HTML inputs, selectors, scores, numeric table data, lab/ logo | Geist Mono |

The existing copy/Capsize pipeline handles both families. Sans fallbacks use
the installed Arial, Segoe UI and Helvetica metrics; Liberation Sans shares
Arial's overrides. Mono fallbacks are unchanged. Both Latin files are preloaded:
Sans paints the LCP text, and the Mono logo is above the fold on every route.
Preload URLs match the font-face URLs and use anonymous CORS.

Use weights 400/500/600 for body/UI/headings and 700 only for display h1.
Tabular figures are scoped to numeric data; Mono disables ligatures.
The old font tokens remain aliases until the release after the design-system
release, but new styles use `--font-sans` and `--font-mono`.

## Figtree as the sans (historical)

The owner chose Figtree (Fontsource 5.3.0, OFL-1.1) to replace Geist Sans; Geist
Mono stays for code, selectors, numbers and the logo. It is a brand choice, not
a legibility claim, and it saves about 9 KB: Latin Figtree is 20,156 bytes, so a
fresh page loads 43,284 bytes of fonts instead of 52,528. The OG images use the
same Latin file; they render the Bold and Regular instances correctly, so the
Geist Sans package was removed.

Verified in the installed files: one `wght` axis, 300-900, default instance
Light (300); GSUB keeps `tnum`, `pnum`, `frac`, `numr`, `dnom` but not `ss01`,
`ss02` or `case`; Latin and Latin-ext only. Because I and l look alike without
`ss02`, identifiers and data values render in Geist Mono through `code` and
`rich()`. Fallback overrides come from Capsize's Regular entry, since measuring
the variable file would describe Light and put Arial's `size-adjust` about 1.1%
off.

Figtree is lighter at the same number, so sans roles use 400 body, 500 UI, 650
headings and emphasis, and 750 display; Geist Mono keeps 600 for emphasis.
`--step-0` is unchanged: at 16-18px Figtree body text renders clearly on
Windows Chromium, and raising it would break the type ratios without
measurable benefit. The 12px and 14px sub-body steps are now whole pixels.
The prose measure moved from 66ch to 46ch after measuring characters per line.
Italics are synthesised rather than downloaded.

## Design-system color gate (historical, superseded by Tailwind gray below)

The warm OKLCH ramp uses hue 35 and chroma at most .010. Components consume
semantic tokens, not numbered grays. In light mode the page is a step-2 band
with step-1 paper panels; dark elevation runs from step 1 to 2 to 3.
This implements the light/dark elevation asymmetry without shadows.
Step 6 is decorative only. Required controls on filled surfaces use step 9,
not step 8, whose light inset contrast is below 3:1.

`npm run contrast` reads the actual token declarations, resolves both themes
and increased-contrast overrides, and checks 264 WCAG pairs offline. It runs
in CI and prebuild. Invalid colors, unresolved tokens, cycles, out-of-gamut
values and failed ratios are errors, not fallback values. The warning chroma
is .08 in light mode so it remains in sRGB.

Minimum normal-theme text contrast is 4.77:1 light / 5.01:1 dark across the
documented text roles and their allowed surfaces. Required borders are at
least 3.14:1 light / 3.37:1 dark. Focus reaches 4.89:1 / 4.49:1 even on active
fills. APCA Lc uses the verified 0.0.98G-4g equations as informational output,
never as a WCAG conformance rule.

Accent is reserved for links, focus, current navigation and primary actions.
Scores, syntax underlines and graph marks are neutral; their weights,
underline styles, labels and selected point shapes still convey meaning.
The fixed LiveExample canvas is demonstration content and intentionally
keeps its original white/dark colors.

## Design-system rhythm (historical, superseded by Tailwind gray below)

Type interpolates from 16px at 320px to 18px at 1280px, with ratios 1.2 and
1.25. Section space now uses rem/vi pairs rather than viewport height.
Only display h1 and headings have tightened tracking. Prose originally kept a 66ch
measure (now 46ch, see Figtree); workbench panes do not inherit that constraint.

Zero-specificity flow, stack, cluster and region primitives live in the
utilities layer so a parent can opt into a layout without specificity
escalation. Flow owns prose margins; components use grid/flex gaps. Hidden
siblings do not add flow gaps, and the hidden utility follows all primitives.
Both workbench panes are inline-size containers; metrics and pane grids use
container queries, while page columns still use viewport queries.

## Official Inter and IBM Plex Mono builds (Tailwind typography)

Fontsource builds were dropped because they strip the OpenType features this
design needs. Measured with fontkitten on 2026-11-27:

| File                                           |   Bytes | Axes      | GSUB features | `cv02`-`cv04`, `cv11` | `ss02`, `zero` |
| ---------------------------------------------- | ------: | --------- | ------------: | --------------------- | -------------- |
| Fontsource Inter 5.3.0 `inter-latin-opsz`      |  72,920 | opsz/wght |             8 | none                  | none           |
| Fontsource Geist Mono 5.3.0 Latin              |  23,128 | wght      |             5 | none                  | none           |
| inter-ui 4.1.1 `InterVariable.woff2` (full)    | 352,240 | opsz/wght |            39 | all                   | both           |
| Served `inter-latin.woff2` (our subset)        |  99,004 | opsz/wght |            37 | all                   | both           |
| Served `inter-latin-ext.woff2` (our subset)    |  66,436 | opsz/wght |            14 | `cv11` only           | `ss02` only    |
| IBM `IBMPlexMono-Regular-Latin1.woff2` (as-is) |  17,544 | none      |            20 | n/a                   | both           |

So the previous `font-feature-settings: 'cv11', 'ss01'` did nothing. The site
now copies tailwindcss.com's settings: Inter with `"cv02", "cv03", "cv04",
"cv11"`, `font-variation-settings: normal` and `font-optical-sizing: auto`, and
IBM Plex Mono with `"ss02", "zero"` on every mono element.

`copy-fonts.mjs` subsets Inter with `subset-font`, which keeps every layout
feature, then fails the build unless `opsz`, `wght` and each feature survived.
A subset only keeps a feature if it still holds a glyph the feature acts on.
Shaping with HarfBuzz shows `cv02`, `cv03` and `cv04` change only 4, 6 and 9,
and `zero` changes only 0. So the Latin-ext files can't contain them, and the
script requires them only in the Latin files. The script also checks that the
`unicode-range` in `tokens.css` matches each subset.

IBM Plex Mono is **not** subset. "Plex" is a Reserved Font Name under its OFL
licence, and subsetting counts as modification, which would require renaming.
IBM's own pre-split Latin1/Latin2 files and unicode-ranges are copied
unmodified, with no `local()` source, since an installed copy may lack `ss02`
and `zero`. Both OFL licence files are copied next to the fonts. Only
`inter-latin.woff2` is preloaded. Plex loads on demand (the `lab/` logo uses
SemiBold), and metric-matched fallbacks keep the swap free of layout shift.
Capsize's Arial fallback for Inter is 90.44% / 22.52% / 0% / 107.12%, close to
tailwindcss.com's 89.79% / 22.36% / 0% / 107.89%.

## Tailwind type scale, gray palette and spacing

Values were read from tailwindcss.com's production CSS on 2026-11-27. The fluid
Utopia scale was replaced by Tailwind's fixed `--text-*` scale, which steps up at
breakpoints. The warm hue-35 ramp was replaced by Tailwind gray (`--gray-50`
to `--gray-950`), keeping the semantic token names. Spacing uses fixed
multiples of `--spacing: 0.25rem`. The old `--step-*`, `--weight-heading` and
`--weight-display` names are aliases for one release.

Two pairs in the specified palette failed the contrast gate:

- Light `--text-faint` (gray-500) on `--surface-inset` (gray-100) is 4.39:1, so
  text inputs use `--bg` and faint text is gated on `--bg`, `--surface` and
  `--surface-overlay` only.
- Dark `--accent` on gray-800 is 4.43:1. Accent is no longer link or nav text
  (it marks running-text underlines and the focus ring), so accent text is gated
  on `--bg`, `--surface` and `--accent-subtle`. The focus ring keeps its 3:1 check
  on every surface and fill (at least 4.43:1).

Dark gray-700 fails both muted text (3.96:1) and the 3:1 control border
(2.13:1), so the dark fills are gray-900 / gray-800 / gray-800. Because dark
hover and active share a colour, pressed buttons add an inset ring, selected
tabs keep their 3px border and weight 600, and current nav and TOC links use
weight 600 (the TOC also uses its rail border).

## Workbench surfaces and type (historical baseline)

The elevation scale separates page (`--surface-0`), explainer/footer bands
(`--surface-1`), workbench panels and tool items (`--surface-2`), and code,
input and table-header insets (`--surface-3`). Existing `--bg`, `--bg-2`,
`--surface` and `--bg-3` respectively alias these roles. One-pixel `--line`
borders distinguish zones without shadows.

Geist Mono remains the heading, code, selector, numeric data, brand and
navigation face. Paragraphs, explanation lists, findings and footer prose use
the local system sans stack (`--font-prose`), with no font request or generated
fallback metrics. Default mono line-height is 1.5; prose is 1.6. The existing
mono fallback setup is unchanged; normal builds still run their prebuild hook.

WCAG relative-luminance contrast, light / dark, measured against every surface:

| Foreground         | Surface 0     | Surface 1     | Surface 2     | Surface 3     |
| ------------------ | ------------- | ------------- | ------------- | ------------- |
| `--text`           | 17.28 / 17.98 | 14.93 / 16.36 | 18.05 / 14.37 | 16.36 / 17.64 |
| `--text-2`         | 9.58 / 11.27  | 8.28 / 10.25  | 10.02 / 9.00  | 9.07 / 11.05  |
| `--text-3`         | 6.28 / 7.62   | 5.43 / 6.93   | 6.57 / 6.08   | 5.95 / 7.47   |
| `--accent` / focus | 6.32 / 5.94   | 5.46 / 5.40   | 6.60 / 4.74   | 5.98 / 5.82   |
| `--accent-strong`  | 8.03 / 11.68  | 6.94 / 10.62  | 8.40 / 9.33   | 7.61 / 11.45  |
| `--success`        | 6.21 / 10.48  | 5.37 / 9.53   | 6.49 / 8.37   | 5.88 / 10.28  |
| `--danger`         | 6.40 / 6.76   | 5.53 / 6.15   | 6.69 / 5.40   | 6.06 / 6.63   |
| `--line`           | 4.10 / 6.29   | 3.54 / 5.72   | 4.28 / 5.02   | 3.88 / 6.17   |
| `--control-border` | 3.72 / 4.08   | 3.22 / 3.71   | 3.89 / 3.26   | 3.52 / 4.00   |

All text pairs exceed 4.5:1, including small accent text; every border and focus
pair exceeds 3:1. Surface differences are quiet grouping cues, not the sole
indication of an interactive boundary.

The workbench uses CSS sticky inputs from 64rem and, below 80rem, where the full
five-link header no longer fits reliably, a native popover navigation sheet (it
replaced the original `<details>` disclosure on 2026-11-28; see "Navigation sheet
and inline enhancement" below). The header remains one row, so its sticky offset
stays equal to `--header-height`.

The specificity duel already compares side-by-side inputs. It keeps that layout
and uses the shared workbench's stacked output variant for suggestions and tabs,
without another sticky pane. Its pre-existing automatic URL synchronization is
unchanged, as agreed. Audit and Accessible Name remain Copy-link-only.
Presentation-only view functions were approved for refactoring; computation,
models, parsers and share codecs are unchanged.

Zero-count audit groups remain in the DOM with `hidden`; a single visible
sentence lists their names. Non-zero groups become visible again after edits.
Anatomy tables retain readable columns in their existing keyboard-focusable
scroll containers rather than breaking headings into individual letters.
Home summaries remain complete and wrap when needed instead of being clipped.

### Workbench validation on 2026-11-25

Lint, Astro/TypeScript checks (zero errors, warnings or hints), all 382 unit
tests, and the production build passed. Total CSS is 6.87 KB gzip; the largest
initial page JavaScript is 3.12 KB. Dependency manifests, generated font metrics,
engine computations and asset budgets are unchanged.

The complete Chromium, Firefox and WebKit run passed 316 tests. Its 170 skips
include 168 opt-in screenshot cases and two existing browser-specific skips.
The full 56-image matrix was run separately in Chromium: seven routes including
404, four viewports (1440x900, 1024x768, 768x1024, 320x640), and both themes.
All captures passed the document-overflow assertion and were visually reviewed,
with additional menu-focus and sticky-findings captures. Screenshots are local,
gitignored output under `.shots/review/`; run `SCREENSHOTS=1 npx playwright test
screenshots.spec.ts --project=chromium` to reproduce them.

New browser coverage checks input/result bounds at 1440, sticky source visibility
while reviewing findings, input-before-output order at 320, all header links and
current-page indicators, keyboard-only native disclosure, full-item home links,
per-selector scores and empty-finding groups. Footer links fit within the first
270 pixels of the footer at 1440x900.

Lighthouse 13.6.0, three-run medians (Performance / Accessibility / Best Practices / SEO):

| Route                | Mobile                | Desktop               | CLS, both |
| -------------------- | --------------------- | --------------------- | --------- |
| `/`                  | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 0         |
| `/stylesheet-audit/` | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 0         |
| `/accessible-name/`  | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 0         |

One initial accessible-name mobile performance sample was 97; the other two
were 100. A separate three-run mobile confirmation returned 100, 100, 100,
with CLS 0. Single mobile and desktop checks on `/specificity/`, `/playground/`
and `/about/` also returned all four 100s with CLS 0. These are local
measurements, not a guarantee about every device or run. The intentionally
non-indexable 404 page is covered by browser/accessibility and screenshot tests,
not the public-content Lighthouse SEO gate.

## Explainer

- **"On this page"** is one `<nav>` holding a `<details>`. Below 1024px it's a collapsed disclosure; at 1024px and up, `::details-content` keeps the list visible and the summary is hidden, so it works without JavaScript. A 0.6 KB script, imported only when the explainer comes within 600px of the viewport, marks the current section with `aria-current="location"`.
- **The tool panels section is no longer `content-visibility: auto`.** Its placeholder height was wrong, so deep links such as `/specificity/#layers` landed about 540px off. The explainer itself keeps it; links into it land correctly.
- **Live examples** render inside a declarative shadow root, so their `@layer`, `@scope` and selectors can't touch the page's own cascade, and they work without JavaScript. Each `color` declaration also sets a `--won` custom property with the same importance, and the demo text prints it, so the rendered result names its winner in words, not only colour. The demo `<style>` is allowed by a per-page hash (`Astro.csp.insertStyleHash`). The one demo with a real `style` attribute needs `style-src-attr 'unsafe-hashes'` plus that attribute's exact hash; no other inline style is allowed.
- **Code blocks wrap** instead of scrolling sideways, so none becomes an unfocusable scroll region (axe `scrollable-region-focusable`).
- **Prettier skips prose-heavy Astro files** (`.prettierignore`): the Astro formatter split text from inline elements and introduced stray spaces such as `:is() .`. An e2e test now fails if rendered prose has a space before punctuation.

## Hosting

**Accepted static-host risks.** GitHub Pages controls HSTS. Meta tags cannot enforce CSP
`frame-ancestors` or deliver Permissions-Policy. The site has no logins or state-changing server
actions, so we accept the remaining risk rather than introduce another host or proxy. The meta CSP
restricts inline scripts by hash, and pasted input is never executed. See the [security policy](../SECURITY.md)
for scope and private reporting. Dependency review checks PRs, but is not a required merge check.

- **GitHub Pages, not Hostinger FTP.** `lab.suprabhat-dev.com` already resolved to `suprabhat02.github.io`, like the main site, and the domain is verified for GitHub Pages on the account. Pages through Actions needs no stored secrets (OIDC), no DNS changes, and gives free HTTPS and a CDN.
- **What that gives up:** custom response headers. There is no `Strict-Transport-Security`, `Permissions-Policy`, `X-Content-Type-Options` or `frame-ancestors` from us, and caching is GitHub's fixed `max-age=600`, so fingerprinted `/_astro/` files aren't `immutable`. CSP and referrer policy still apply through `<meta>` tags. If headers become necessary, put a CDN that can set them in front, or move to a host that supports them.
- **No `CNAME` file in `public/`.** With an Actions-based Pages deploy the custom domain comes from the repository settings, and a `CNAME` file in the artifact is ignored.
- **IndexNow after each deploy.** The `indexnow` job in `deploy.yml` unpacks the deployed Pages artifact and posts every sitemap URL to `api.indexnow.org`. The key lives at `public/<key>.txt` (the standard location, so no `keyLocation`). It runs only for real pushes, not Dependabot, and a failed ping never fails the deploy.
- **Clean URLs and 404** work without rewrites: `build.format: 'directory'` emits `/<route>/index.html`, and Pages serves `dist/404.html` for missing paths.

## Lighthouse

Medians of five runs against `npm run preview` (`npm run lighthouse 5`):

| Route           | Mobile (perf / a11y / bp / SEO) | Desktop               |
| --------------- | ------------------------------- | --------------------- |
| `/`             | 100 / 100 / 100 / 100           | 100 / 100 / 100 / 100 |
| `/specificity/` | 99 / 100 / 100 / 100            | 100 / 100 / 100 / 100 |
| `/about/`       | 100 / 100 / 100 / 100           | 100 / 100 / 100 / 100 |

The one gap is mobile performance on `/specificity/` (individual runs 96 to 100; LCP about 0.76 s, CLS 0). Under Lighthouse's simulated slow CPU, the web font arrives after first paint and `font-display: swap` triggers one re-layout of the long page, which shows up as about 100 ms of total blocking time. With web fonts blocked the page scores 100. The brief requires `swap`; `font-display: optional` would close the gap at the cost of sometimes showing the fallback font. Below-the-fold sections already use `content-visibility: auto` to keep that re-layout small.

**Update.** A trace showed the bigger cost wasn't the font swap but the island: setting up the tabs hid two panels and a heading right after load, forcing a full re-layout inside a long task. The head script already sets `data-js` before first paint, so CSS now draws the tabbed layout from the start and the island only adds behaviour (no layout change). With that and the generated fallbacks, mobile `/specificity/` scored a median of 100 over five runs (runs 99 to 100, TBT about 90 ms, CLS 0).

**Re-measured.** Later runs score a median of 99 (TBT about 100 to 145 ms, CLS 0). The item 4 commit now measures the same, so the browser changed, not the site. Two tasks remain after first paint. One is the `swap` re-layout described above: with the web font blocked, the page scores 100 with 0 ms TBT. The other is current Chrome rendering the whole page about a second after load, which also lays out the skipped explainer. Laying the explainer out in idle-time slices made that late render cheap (48 ms down to 9 ms), but an interleaved A/B over eight pairs of runs showed it raised Lighthouse's TBT (median 153 ms against 100 ms), because the slices count as extra simulated tasks. So it wasn't kept. Reaching 100 again would need `font-display: optional`.

## Testing notes

Nesting can copy a parent selector more than once, so limiting the pasted CSS alone does not bound the result. Before constructing expanded selectors, reserve their joined length against a 50,000-character budget and count at most 1,024 substitutions (including implicit parents). Both limits apply across rules: the first bounds retained text, the second bounds replacement work even for short parents. Shared links and typed input use the same check.

Local development supports Node 22.23.4 or newer; CI and deploy read the Node major from `.nvmrc`.
CI builds once: the build runs the contrast and size gates, then all three browser jobs test the same artifact.
Each browser cache is keyed by OS, architecture, browser and locked Playwright version. Installation still
runs on cache hits so fresh runners receive system libraries. Workflow action references use release commit SHAs.
Deploy does not rerun browser tests. The intended merge gate is up-to-date required PR checks, rather than a
second browser matrix after merge; enforcement is a separate repository setting.

- Playwright disables JavaScript through DevTools, but Chromium's parser still treats scripting as on, so the no-JS test checks the `<noscript>` markup rather than its visibility. The pre-rendered results are checked directly.
- The axe scans use the WCAG 2.0 to 2.2 A/AA tags plus best practices and fail on any serious or critical violation, on every route in both themes, for each tab panel, and in forced-colors mode.
- **Every e2e test runs in Chromium, Firefox and WebKit.** Differences handled in the tests, not the site:
  - Only Chromium lets a test grant clipboard permissions. Elsewhere the copy test accepts whichever path the browser takes, and two extra tests force the manual-copy fallback (no Clipboard API, and a refused write) in all three browsers.
  - Safari's default Tab order skips links (Option+Tab reaches them), so in WebKit the keyboard test focuses the skip link directly; buttons and fields are still reached with Tab.
  - Firefox and WebKit serialise `content: " " var(--won)` differently from Chromium, so the live-example test compares the words, not the string.
  - In Firefox, a Playwright role-and-name query on a tab panel followed immediately by an axe scan crashes the content process. The panel scan locates the panel by id instead. It doesn't happen in normal browsing.
  - Firefox ignores `@view-transition`; navigation works the same without the animation.

## Stylesheet Audit

- **Privacy:** pasted CSS may be proprietary. Parsing and analysis are local, with no input persistence, analytics or resource fetching. Only an explicit Copy link action encodes CSS in the URL; incoming links restore it. Base64url is not encryption, and opening a shared URL may expose its contents to browser history or server logs.
- **Display scale:** graph height is `min(A, 9) * 100 + min(B, 9) * 10 + min(C, 9)`. Capping makes a compact visualization, not a substitute for column-by-column ordering. The caption states this; sorting, maxima, medians and spike findings use full triples. Squares mark important entries, circles normal entries, and dashed lines mark layer changes. A labelled SVG and the full data table provide alternatives to color and position.
- **Parser compatibility:** css-tree 3.2.1's installed source and the repository's minimal type declarations were inspected. Its block parser recognizes nested selectors starting with `&`, but recovers implicit nesting as raw declarations. An offset-preserving prelude mask lets it parse the structure; original selectors still go through `expandNesting` and `calculate`. No replacement specificity engine or new runtime dependency is needed.
- **Bounds and responsiveness:** validate 100 KB before parsing, score at most 5,000 entries, retain at most 200 findings, and allow at most 8 KB of CSS in share links. A debounced worker keeps parsing off the main thread and shows a polite working state; superseded work is terminated and ten-second jobs fail explicitly. Existing selector/nesting limits are not raised.
- **Interpretation:** the agreed spike definition compares against every available following entry in a ten-entry window, not any one entry. Duplicates are scoped to the exact selector, layer and conditional chain. No claim is made that the selectors actually match the same element or declare the same property. Layer order statements distinguish normal from important declarations and acknowledge reversed important precedence.

### Audit validation on 2026-11-25

Lint, type checks, all 382 unit tests (69 audit cases), and the production build passed. The complete Chromium, Firefox and WebKit suite passed 295 tests, with 50 existing skips. This includes real 5,000-entry graph/table checks, keyboard sorting and cross-highlighting, both-theme axe scans, share restoration, no automatic URL state, and no requests for pasted imports or resource URLs.

Initial audit JavaScript is 2.44 KB gzip and total site CSS is 6.24 KB, within the unchanged budgets. The parser runs in a lazy 28.30 KB worker; the audit controller is 4.43 KB. There are no dependency changes.

Lighthouse 13.6.0 measured 100 in Performance, Accessibility, Best Practices and SEO in three mobile and three desktop audit runs. A further mobile/desktop pair confirmed all four 100s on the final build (LCP 916/258 ms, CLS 0, TBT 0). One mobile and one desktop run on each existing public route (`/`, `/specificity/`, `/playground/`, `/accessible-name/`, `/about/`) also scored all four 100s. These are local measurements, not a promise that every future environment will reproduce them.

A screenshot with a trial navigation link at 320 px showed that it wrapped onto another row. The trial was browser-only and removed; the header remains unchanged. The tool is discoverable through the generated home-page listing.

## Accessible name adapters and oracle

The tool displays author-facing implicit roles, not platform accessibility API roles.
From [ARIA in HTML, semantics table](https://www.w3.org/TR/html-aria/#docconformance), the implicit-role cells read:

- `header`: “If not a descendant of an article, aside, main, nav or section element, or an element with role=article, complementary, main, navigation or region then role=banner” / “Otherwise, role=generic”.
- `footer`: “If not a descendant of an article, aside, main, nav or section element, or an element with role=article, complementary, main, navigation or region then role=contentinfo” / “Otherwise, role=generic”.
- Both rows: “Naming Prohibited if exposed as generic.”
- `search`: “role=search”.
- `form`: “role=form”. “A form is not exposed as a landmark region unless it has been provided an accessible name.”

The corresponding [HTML-AAM element mappings](https://www.w3.org/TR/html-aam-1.0/#el-header) distinguish platform exposure:

| HTML Specification | WAI-ARIA mapping cell |
| --- | --- |
| header (scoped to the body element) | banner role |
| header (scoped to the main element, or a sectioning content element) | sectionheader role |
| footer (scoped to the body element) | contentinfo role |
| footer (scoped to the main element, or a sectioning content element) | sectionfooter role |
| search | search role |
| form | form role |

The form comment says: “If a form has no accessible name, do not expose the element as a landmark.”
An unnamed form therefore still shows its role, but is not a named landmark. The role oracle does not scope header/footer,
allows their labels in sectioning contexts, and has no implicit search mapping. Tests pin those differences explicitly.

Sharing pasted HTML is opt-in: rendering and editing never encode it into the URL. Only pressing "Copy link" updates the URL and offers the share link; incoming `?s=` links still restore their saved state. Pasted markup may contain sensitive content, and URL-encoded data can persist in browser history or reach server logs when a link is opened. Base64url is not encryption.

The headless naming engine uses read-only snapshots rather than DOM globals. The browser adapter wraps an inert document created with `DOMParser`; the build adapter uses parse5 8.1.1, checked with `npm view`. This avoids shipping a second HTML parser to visitors. No pasted nodes are adopted into the live page. Unit tests use a script-capable jsdom environment with intercepted resources; browser tests separately assert no markup-triggered requests or dialogs.

The oracle dependencies are development-only: dom-accessibility-api 0.7.1 and jsdom 29.1.1, with declaration files inspected before use. jsdom 31.0.1 was checked but requires a newer Node 24 minor than the local environment; 29.1.1 supports the existing runtime. No runtime dependency other than parse5 was added.

The calculation follows the [published AccName 1.2 Working Draft of 4 November 2026](https://www.w3.org/TR/2026/WD-accname-1.2-20261104/#computation-steps) and the referenced HTML-AAM editor's draft as read on 2026-11-25, not a promise that every browser already implements every draft change. Section 4.3.2 lists Embedded Control third, AriaLabel fourth, and Host Language Label fifth. The trace's letter-based IDs therefore remain `2C`, `2D`, and `2E`, respectively; neither renumbering nor an execution-order change is warranted. Regression tests pin these IDs, native/ARIA precedence, and an embedded value competing with an aria-label.

The engine cannot evaluate stylesheet rules, generated content, layout, shadow trees, or script-mutated values. A class or style element triggers an additional notice. Inline hiding is recognized from markup; competing CSS declarations and visibility overrides still need verification on the rendered page.

The oracle is a cross-check, not authority. Both adapters must match every fixture, and expected engine results remain hand-specified. The following differences are pinned explicitly in the oracle tests, not skipped:

| Fixture or rule                             | Engine expectation           | Oracle result      | Specification                                                                                               |
| ------------------------------------------- | ---------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| Title already used as name (three fixtures) | No repeated description      | Repeats title      | [Description precedence](https://w3c.github.io/accname/#mapping_additional_nd_description)                  |
| Text input with only a placeholder          | Uses placeholder             | Empty name         | [HTML-AAM text controls](https://w3c.github.io/html-aam/#accname-computation)                               |
| ARIA-named table with caption               | Caption is description       | Empty description  | [Native descriptions](https://w3c.github.io/html-aam/#accdesc-computation)                                  |
| Hidden referenced label with hidden child   | Includes both text portions  | Omits hidden child | [Hidden reference traversal](https://w3c.github.io/accname/#comp_hidden_not_referenced)                     |
| Focusable button with presentation role     | Keeps button name            | Empty name         | [Presentation conflicts](https://www.w3.org/TR/wai-aria-1.2/#presentational-roles-conflict-resolution)      |
| Generic div with aria-label                 | Naming prohibited            | Uses aria-label    | [Generic role](https://www.w3.org/TR/wai-aria-1.2/#generic)                                                 |
| Whitespace at an inline text boundary       | `Save this file`             | `Savethis file`    | [Text nodes](https://w3c.github.io/accname/#comp_text_node); also verified in Chromium, Firefox, and WebKit |
| Empty aria-labelledby target                | Falls through to aria-label  | Empty name         | [LabelledBy step](https://w3c.github.io/accname/#comp_labelledby)                                           |
| Empty applicable description (two fixtures) | Stops with empty description | Uses title         | [Description precedence](https://w3c.github.io/accname/#mapping_additional_nd_description)                  |

### Validation on 2026-11-25

Lint, type checks, all 311 unit tests, and the production build passed. The complete Chromium, Firefox, and WebKit suite passed 247 tests, with 50 existing skips. Initial JavaScript for `/accessible-name/` is 2.24 KB gzip; total CSS is 5.58 KB. Existing budgets are unchanged. Traversing all 22 client modules, including lazy imports, found no parse5 or oracle dependencies.

Lighthouse 13.6.0 against the local preview measured:

| Route               | Mobile performance samples | Mobile median | Desktop performance samples |
| ------------------- | -------------------------- | ------------- | --------------------------- |
| `/accessible-name/` | 96, 100, 100               | 100           | 100, 100, 100               |
| `/specificity/`     | 98, 99, 99                 | 99            | 100                         |
| `/about/`           | 89, 100, 98                | 98            | 100                         |

Accessibility, Best Practices, and SEO scored 100 in every measured run. Home and `/playground/` scored 100 in all four categories in one mobile and one desktop run each. The new page therefore has three-run medians of 100 in all four categories on both presets, but these measurements do **not** establish site-wide 100 performance. The existing-route results were accepted for this feature's scope; no existing-page performance behavior, budgets, or assertions were relaxed.

## Scaffold clean-up

The Astro template's `AGENTS.md` and `favicon.ico` were removed, and the template's initial commit was re-attributed to the repository author before anything was pushed.

## Warm page shell (2026-11-27)

Step 1 of the warm redesign: hatched rails, full-bleed hairlines, a hero with a real duel, warm greys and a defined accent. Values come from reading tailwindcss.com's live CSS on 2026-11-27; every colour pair is in the contrast gate.

- **Warm hue-55 greys replace Tailwind gray.** Tailwind's gray ramp is tinted blue (hue about 260), and on a mostly white and near-black site that tint is what made the pages feel cold. A warm grey at hue 55 sits next to the vermilion accent instead of fighting it. The semantic token names didn't change, so no component did either, and the `--gray-*` primitives are gone. Light faint text is `#706862`, not the more obvious `#78706a`, because `#78706a` measures 4.34:1 on the inset surface; with the darker value `--text-faint` passes on every surface, so the contrast gate checks it on `surface-inset` again.
- **No animation library.** The only motion is the nav links' 150ms colour and background transition, under `prefers-reduced-motion: no-preference`. CSS does that with no runtime, no extra JS and nothing that can shift layout. Scroll and page-transition motion is a later step, and CSS (`@view-transition`, scroll-driven animations) comes before any dependency.
- **`overflow-x: clip`, not `hidden`, on `.page-shell`.** The hairlines are `200vw` wide and must not widen the page at 320px. `overflow: hidden` would contain them too, but it makes the wrapper a scroll container, and a sticky element sticks to its nearest scroll container, so `.site-header` would stop sticking to the viewport. `clip` clips without creating a scroll container. Note that `content-visibility: auto` also clips paint, so a `.section-deferred` can't carry full-bleed hairlines.
- **The hero duel is computed, not typed.** `HeroDuel.astro` runs `buildDuel` with the real `calculate` at build time and renders it with the tool's own `scoreView` and `verdictView`. `Duel.astro` itself wasn't reused: it's the editable form, with inputs, ids and buttons that belong on the tool page. An e2e test reads the selectors from the page, runs `buildDuel` again and compares every numeral.
- **The hero h1 is three fixed lines, with caps in em.** The metric-matched Inter fallback is up to 11% wider at display sizes, so with free wrapping the swap changed the line count at many widths (2 to 3 lines at 320px, 3 to 4 at 1280px) and shifted the page by 0.02 to 0.04. With fixed lines, and sizes stepped (`5xl` → `6xl` at 80rem → `7xl` at 90rem) so the widest line still fits the 5/12 column in the fallback, CLS is 0 from 320 to 1720px. The "about 18ch / 50ch" caps are written as 11em / 32em: `ch` is measured from the current font's "0", so a `ch` cap also changes width during the swap.

## Icons, link hover, one button system and card hover (2026-11-27)

Step 2 of the warm redesign.

- **Lucide for icons.** `@lucide/astro` (ISC, licence in [third-party.md](./third-party.md)) is the only new dependency, pinned to an exact version. Each icon is a server-only Astro component, so it renders to inline `<svg>` at build time. The built pages load the same 14 JS files as `main`, and the per-page inline script got smaller (0.99 → 0.77 KB gzipped), because the theme toggle no longer rewrites SVG paths. Icons are imported one by one (`@lucide/astro/icons/<name>`), never through the barrel of about 2,100. The registry is a plain name list in `src/lib/icons.ts`, and the Lucide imports live in `Icon.astro`. Lucide ships `.ts` that imports `.astro`, which plain `tsc` can't resolve, so `.ts` files never import it.
- **The category is an enum.** `category` was `z.string()`; it is now `z.enum(['CSS', 'Accessibility'])`, and `CATEGORY_ICONS satisfies Record<ToolCategory, IconName>`, so a new category fails `astro check` until it has an icon. Nothing else reads the field as anything but text (the tools index grouping and its e2e test); JSON-LD, OG images, the sitemap and `llms.txt` don't use it.
- **The link underline stays at rest.** It's WCAG 1.4.1, not decoration: vermilion against body text is about 2.7:1, so without the underline colour alone would mark the link. Hover used to thicken it to 2px, which looked heavy and moved the text's ink. Now the underline stays 1px and a translucent tint fills up from it. The tint is composited over its real backdrops in the contrast gate (lowest 9.27:1). The tint animates `background-size`, the one exception to "transform, opacity and colour only". A pseudo-element with `transform` can't follow a link across line wraps, and `box-decoration-break: clone` only applies to backgrounds. `background-size` causes repaint, not layout, and it's off under reduced motion.
- **One button shape.** Buttons were a mix: 6px-radius boxes with a hard border, a black then vermilion pill for the primary, and an unstyled `.button-quiet`. That made rank depend on shape as well as colour. Now every button is a pill, and variants differ only in fill, ring and shadow, while inputs keep their 6px radius and real border, so a button never looks like a field. The ring is an inset `box-shadow` over a transparent border, so forced-colors mode can swap in a real `ButtonText` border without a size change.
- **No pointer spotlight.** The planned card spotlight needed a small script, about 0.5 KB gzipped. The home page is under a zero-client-JS budget (`report-sizes.mjs` and a "static pages ship no JavaScript" e2e test), and the owner chose to keep that budget and drop the spotlight. The card hover (accent border, shadow, arrow and, for fine pointers only, a 2px lift) is pure CSS.

## Section rhythm, split layouts and bento tool cards (2026-11-27)

Step 3 of the redesign. These are the calls made while building it, with the reason for each.

- **Explicit tone attributes.** Each page writes `data-tone` on its top-level bands rather than computing it; CSS can't count siblings by kind, and a script would be new JS. An e2e test checks the plain/tint alternation on every route.
- **The seam hangs off the earlier band.** It is the `::after` of every band followed by another, inside that band's end padding. On the next band's `::before` it would be clipped, because the specificity explainer and the home Tools band are `content-visibility: auto`, which clips paint to their own box.
- **The sticky head column always has a height cap.** "Sticky when the section is taller than the viewport" needs no detection: a sticky item in a shorter section never moves. The column is capped at the viewport and scrolls itself, so a tall head (the specificity contents list plus the tool aside) is still reachable.
- **About, Methodology and the Tools index use the wide container.** `--container-page` (64rem) and `.wrap-page` are gone. A 64rem cap was the "half width" problem at 1920px, and the 4/8 split now keeps prose at `--measure` instead.
- **About and Methodology are one band each.** The brief puts an "On this page" list in the left column, and a single sticky list can only sit beside one band's body. So Methodology's per-tool sections became header-led blocks in one band. The headings, ids and text didn't change; the SEO test now finds each tool's block instead of its `<section>`. About's h2s gained ids for the list.
- **Tool explainers carry the tool's links.** The by-line, "How this tool is checked", "Report a wrong result" and Related tools moved from under the workbench and the end of the page into the explainer's left column (`ToolAside`), in DOM order: header, contents list, aside. `ToolLayout` now throws without an explainer, so those links can't disappear. Related tools is an h3 inside that `aside` landmark, so it doesn't become the parent of the explainer's own h3s. The specificity contents list moved from the right of the body to the left column, and its own sticky was dropped; the explainer test now expects it on the left.
- **Eyebrows only from existing text.** "Explainer" on tool explainers, the tool's category on Methodology blocks, and the computed tool count on the Tools index. About and the home Tools band have none, because any text there would be new content.
- **Inspect band keeps a short end gap.** `specificity.spec.ts` requires the inspect panels to end within 80px of their band, whichever tab is open; the brief's `--section-space` would make it 156px. The code wins, so `.section-tools` ends `--space-l` after its panels (plus the seam).
- **The home Tools band is deferred.** The bento cards and previews made the first style, layout and paint about 100ms longer under Lighthouse's mobile throttling, which lowered home's mobile Performance from 100 to 99. `.section-deferred` (the same `content-visibility: auto` the specificity explainer uses) brings TBT back to 0 and the score to 100 in 5 of 5 runs, with no JS.
- **The preview registry fails closed at build time.** `slug` is a plain string in the schema, so a `satisfies` over slugs can't see a new tool. `PREVIEW_SLUGS` lists the previews, `ToolPreview.astro` maps each to a component with `satisfies Record<PreviewSlug, …>`, and `previewFor()` throws for any other slug from every `ToolCard`. A Vitest test, rather than an e2e test, checks the registry against the collection and the throw, because a build failure can't be observed from a browser.
- **Preview inputs are the tools' own.** The specificity preview and the hero share `HERO_SELECTORS`. The playground preview uses the tool's starting selector, moved into `defaults.ts` as `PLAYGROUND_SELECTOR`. The audit preview audits the tool's `DEFAULT_CSS`. The accessible-name preview names a fixed `<button aria-label="Close">×</button>`, the one input chosen for it, because the tool's default is an input, not a button. Every shown value comes from `buildDuel`, `calculate`, `analyze` or the AccName code at build time.
- **Audit bars use six steps.** The CSP (`style-src 'self'`) blocks inline style attributes, so bar heights are `data-level` 1–6 from the real triples, capped at nine per column like the tool's graph. The peak bar is labelled with its exact triple.
- **The preview stays in the card's DOM order.** It comes after the summary and before "Updated". Large cards place it in a second column spanning the card; it is `aria-hidden` with nothing focusable, so reading and focus order are unaffected. It takes no pointer events, so the whole-card link still gets clicks over it.
- **Measures.** `--measure-lead` went from 48rem (76ch) to 46rem (73ch). The home lede went from 32em to 48em (about 75ch at 18px), still in em because `ch` changes during the font swap. Workbench paragraphs and `.message` notes now keep `--measure`: two tool outputs measured 76–77ch, because a 14px note inherited a cap measured in 16px `ch`.
- **Home link strip wording.** "Why this lab exists" and "More work on suprabhat-dev.com" are the brief's labels for the old "Read why this lab exists" and "see more work on" links. The lead keeps the two existing sentences.
- **Ten section icons registered** (`book-open`, `flag`, `flask-conical`, `hammer`, `layout-grid`, `link`, `list-checks`, `package`, `shield-check`, `user`). They're Lucide icons through the existing per-icon imports; no new dependency.
- **The footer stays outside the bands.** It isn't a `main` section; it keeps its own `--surface` and top border.

## Navigation sheet and inline enhancement (2026-11-28)

Step 4 of the redesign. The owner found the `<details>` dropdown "generic and old".

- **Popover first.** The sheet is a `<div popover>` opened by `popovertarget` on the menu button. The browser does open, close, Esc, light dismiss (the backdrop, where the sheet doesn't fill the screen), the top layer and focus return, with or without JavaScript. A bundled dialog script would have broken the zero-bundled-JS budget on `/` and `/about/` for things the platform already does.
- **One wrapper, a clean `nav`.** The popover wraps a sheet header (brand and close button), a tool-count eyebrow, the `<nav aria-label="Main">` and a footer. From 80rem, and wherever `:popover-open` isn't supported, the wrapper is `display: contents` and the sheet-only parts are hidden, so the nav is the same inline row as before and `.site-nav a` is still exactly the nav links. DOM order (brand, sheet, theme toggle, menu button) is the visual order at every width.
- **Inline scripts get their own budget.** "Zero JS" on `/` and `/about/` always meant zero bundled JS (`external > 0` in `report-sizes.mjs`); the theme script was already inline. `src/scripts/enhance-inline.js` is inlined at the end of `<body>` the same way, hashed into the CSP by the same `inlineScriptHash()` helper in `astro.config.mjs`, and `report-sizes.mjs` now fails any page whose inline JS exceeds 2.5 KB gzipped. Theme plus enhance is 1.82 KB.
- **An inline module, not a classic script.** It is `<script type="module">` with the same hash. A classic inline script at the end of `<body>` blocks the parser until the stylesheet has loaded, and in Firefox that moved the scroll to a deep link (`/specificity/#layers`) about 22px past its heading, under the sticky header. Inline module scripts run after parsing without blocking it.
- **What the script adds, and only that.** On open it makes every element outside the sheet's ancestor path `inert` (so Tab and screen readers stay in the sheet) and moves focus to the first link; on `beforetoggle` to closed it removes `inert` first, so the browser can return focus to the menu button; it closes an open sheet when the viewport reaches 80rem, where the sheet would otherwise be stuck in the top layer. Elements that were already inert are left alone.
- **The card spotlight is back.** It was dropped in step 2 because it needed JS on zero-JS pages. Under the inline budget it costs a few hundred bytes: one delegated `pointermove` per `[data-spotlight]` grid, one `requestAnimationFrame` per frame, `--mx`/`--my` written through the CSSOM (allowed by the CSP, unlike style attributes). Only for `(hover: hover) and (pointer: fine)` without reduced motion. Until the script writes the variables the gradient is invalid and draws nothing, so without JS the cards keep the plain CSS hover.
- **Category or description under each link.** It is CSS generated content from `data-meta` with empty alt text (`content: attr(data-meta) / ''`), so it isn't part of the link's accessible name or its text. Browsers without the alt-text syntax use the plain declaration above it.
- **Per-tool nav icons fail soft.** `toolNavIcon()` maps slugs to icons and falls back to the category icon, so a new tool gets a sensible icon instead of a build error; the category icon map itself still fails closed.
- **Header buttons stay at 2rem.** The menu button matches the theme toggle (`button-sm`, 32px), which passes WCAG 2.5.8 (24px). Sheet rows are 64px and the close button 44px.
- **Fallback is checked by its rules.** Every engine under test supports the Popover API, so the e2e test reads the `@supports not selector(:popover-open)` rules and asserts they hide the menu button and lay the links out inline.

## Motion layer and the hero pair picker (2026-11-28)

Step 5 of the redesign, answering "everything is static". CSS and build-time Astro only: no new dependency, and `report-sizes.mjs` reports byte-identical JS before and after.

- **Transform-only reveals.** Nothing is ever below full opacity because the user hasn't scrolled to it or the page is still loading. Axe and the contrast gate judge whatever state the page is in, find-in-page and print must see everything, and fade-up-on-scroll is the template look the owner asked us to avoid. The bento cards settle with `translate`, and the hero's ticks with `translate` and colour. The only opacity fade is the View Transition snapshot of the whole old and new page. An e2e test walks every visible text element up its ancestor chain at six moments of the load.
- **A new `numeral-settle`, not `numeral-tick`.** The brief said to reuse `numeral-tick`, but that keyframe starts at `opacity: 0`, which breaks the rule above. The hero uses a translate-only copy, and the specificity tool keeps `numeral-tick` for its user-triggered roll.
- **Sibling combinators, not `:has()`.** The radios, their labels and the stage are siblings in one `<fieldset>`, so `.hero-pair:nth-of-type(n):checked ~ .hero-stage > .hero-panel:nth-child(n)` picks the panel in every engine that runs the rest of the site, with no JavaScript. Hidden panels are `display: none`, so exactly one is in the accessibility tree. The stage is `aria-live="polite"`; whether a `display` change is announced varies by screen reader. Because the picker's CSS covers three positions, `HeroDuel.astro` throws for more than three pairs.
- **The three pairs, verified by the engine.** `HERO_PAIRS` replaces `HERO_SELECTORS`, and the Specificity card preview uses `HERO_PAIRS[0]`, so it hasn't changed. `src/lib/__tests__/hero-pairs.test.ts` asserts each one with `buildDuel` and `calculate`:
  - "IDs vs classes": `#nav .link` (1,1,0) beats `nav ul li a:hover` (0,1,4), decided in the IDs column.
  - "`:where()` adds nothing": `:where(#nav) .link` (0,1,0) loses to `nav .link` (0,1,1), decided in the types column. `:where(#nav)` scores (0,0,0), and with the plain `#nav` the first selector would win.
  - "`:is()` takes its strongest": `:is(#nav, .menu) a` (1,0,1) beats `.menu .link a` (0,2,1), decided in the IDs column. It scores the same as `#nav a`, and `:is(.menu) a` alone would lose.
- **The chip focus ring is on `:focus`.** WebKit stops matching `:focus-visible` when arrow keys move through a radio group, which would leave keyboard users without a ring. The cost is a ring after a mouse click in Chromium and Firefox, where clicking a label focuses its radio.
- **Forced colours: Highlight on the checked chip's border, not its fill.** In the Firefox and WebKit emulations, `HighlightText` on `Highlight` measured 2.9:1 and 3.9:1, and axe failed it. So the checked chip keeps the forced `Canvas`/`CanvasText`, with a `Highlight` border, its check icon and weight 600.
- **Longhands for the scroll-linked header and progress bar.** The minifier merged `animation: name linear both` and `animation-timeline` into one shorthand with the timeline inside it, which Chromium rejects as a whole, so the header didn't animate. Longhands can't be merged. Rules that have a `var()` in the shorthand aren't merged, so they keep the shorthand.
- **The header shadow animates only its colour.** `--shadow-header` keeps the same geometry from start to end and goes from transparent to its final colour, which stays within the colour-only rule. (Superseded by "Smooth scrolling" below: colour on a scroll timeline still repaints every frame.)
- **Reading progress.** A build-time `progress` prop on `BaseLayout` sets `data-progress` on the header for tool pages (through `ToolLayout`), About and Methodology. `transform-origin` has no `inline-start` keyword, so the bar uses `left` and switches to `right` under `:dir(rtl)`. The bar only exists when scroll-driven animations are supported, motion isn't reduced, colours aren't forced and the header is sticky (height of at least 32rem). A finished bar with no scroll link would misreport the reader's position.
- **Durations.** The hero ticks and winner use `--duration-page` (280ms), with a literal 60ms column stagger. The winner starts after the last column (`120ms + --duration-page`), so the moment ends at 680ms. The bento settle passes `--duration-reveal` as its duration; on a `view()` timeline it is scaled to the `entry 0% entry 60%` range.
- **The home Tools band stays deferred.** At 1440×900 the first page load in a fresh headless browser stalled about 1.4s. That looked like `content-visibility` interacting with `view()` timelines, but `main` stalls the same way, as does `/tools/` on a cold start. It's an artifact of a cold browser, so the band keeps its `content-visibility: auto` and the Lighthouse result that depends on it.
- **Bento cards in view at load.** At 1440×900 and 390×844 the first card starts below the fold, so nothing visible is offset at load (e2e). On taller viewports, such as 1920×1080, the top of the first row peeks in and is still partway through its settle.

## Smooth scrolling (2026-11-28)

The owner reported that on a Windows laptop the page often didn't move when scrolled, then caught up a moment later. Measured with Playwright and Chromium at 4x CPU throttle, scrolling `/`, `/specificity/` and `/tools/` at 1440×900 and 390×844, and disabling one suspect at a time.

- **The cause was `background-attachment: fixed` on the hatched side rails.** Chromium's scroll-bottleneck overlay marked the whole viewport "main thread scroll repaint": with a fixed background on screen, every scroll frame is repainted on the main thread, so any main-thread work (a style recalculation, a section rendering, a script) holds the scroll until it finishes. That matches the report exactly. With the rails' background scrolling normally, the overlay shows no main-thread scroll region. The hatch now moves with the page, as the band seams already did.
- **The `/specificity/` explainer's placeholder height was a quarter of the real height.** `contain-intrinsic-size` used one `--deferred-block` of 100rem for every deferred section; the explainer is about 470rem tall on desktop and about 700 to 800rem on phones. When it rendered mid-scroll the page grew from about 5,400 to 11,100px (desktop) and 5,800 to 15,300px (390px wide), so the scrollbar jumped and the end of the page moved away. Each deferred section now sets its own measured height per width band (`.section-home-tools`, `.section-explainer` in `layout.css`), and an e2e test fails when any drifts more than 15% from the real height at seven widths. `content-visibility: auto` stays, because the `/specificity/` Performance score depends on it.
- **The header's scroll effect is now opacity only.** It animated `border-color` and `box-shadow`, which repaint every scroll frame. The darker rule and shadow moved to a decorative `::before` layer under the header's content whose only animated property is `opacity`, which scroll timelines run on the compositor.
- **What wasn't the cause.** Turning off the bento card `view()` settle, the hatch patterns and the pointer spotlight one at a time changed nothing measurable, so they stay. No element has a `wheel`, `touchstart` or `touchmove` listener, so nothing can make the compositor wait for script before scrolling.
- **What remains.** When the explainer first renders, Chromium spends one frame of about 85 to 110ms at 4x throttle (about 25ms unthrottled) laying it out. That frame no longer holds the scroll, because scrolling is on the compositor; it only delays the explainer's own first paint. Splitting the explainer into smaller deferred parts would spread that cost, but deep links and the scroll position above a target would then depend on several estimates instead of one.

## Code font, 2px lines and tool icon tiles (2026-11-28)

The owner found code text and numbers ugly ("even the id selector looks horrible"), 1px borders thin and odd, and the card icons small, generic and silent about what each tool does.

- **Geist Mono replaces IBM Plex Mono.** Rendering `#nav .link`, `(0,1,4)`, `:is(#nav, .menu) a` and `<button aria-label="Close">` at the site's sizes showed that Plex's `ss02` and `zero` settings barely change anything; the look comes from Plex itself: a slanted `#`, slab serifs on `i`, `l` and `r`, and a dotted zero, all of which turn to noise at 13 to 16px on Windows. JetBrains Mono and Geist Mono both have an upright `#` and plain stems. Geist Mono was chosen because it is narrower (long selectors wrap less), its proportions sit closer to Inter, and its Latin files are about 10 KB against Plex's 17.5 KB. It ships unmodified from `@fontsource/geist-mono` (OFL-1.1), pinned like Plex was, with the same Capsize fallbacks and e2e checks. `--font-features-mono` is now `normal`. Geist Mono has no plain-zero alternate, so the large score numerals keep the slashed zero; Inter's tabular numerals were tried for them, but at display size Inter's `0` reads as a capital `O`, which is worse in a specificity score.
- **The line ladder is 2px / 3px / 4px.** Only raising `--stroke-hairline` to 2px would have made it equal to `--stroke-emphasis` and erased the difference between a hairline and an emphasised line, so emphasis went to 3px and focus to 4px. Focus outlines (`--focus-outline` uses emphasis) are 3px. Lines at 2px look twice as strong, so `--pattern-fg` went to 7% white in dark (was 10%) and 7% ink in light (was 5%; at 4% the light cards lost their edges), and `--border` is lighter in both themes. Interactive boundaries use `--border-strong`, which is unchanged and still checked at 3:1.
- **Underlines aren't lines.** Running-text links keep a 1px underline (`--underline-thickness`): a 2px link underline was tried in step 2 and read as heavy. The selector anatomy markers (ID / class / type) use `--marker-thickness` (2px, was 3px) with `text-decoration-skip-ink`. The three visually-hidden patterns use a literal 1px, which is the size the technique needs, not a stroke.
- **Each card shows its tool's own icon** in a 3rem tile (accent tint, a 2px accent-border line at 45%, the icon at 24px in `--accent-text`, which the contrast gate already checks on `--accent-tint`). The icon comes from `toolNavIcon()`, so the card and the navigation sheet always show the same mark, and the marks now describe the tool: swords for Specificity Wars, a text cursor in a field for the Playground, a searched file for the Stylesheet Audit, a tag for Accessible Name. The category is visible text beside it on home cards; the tools index groups cards under category headings, so its cards don't repeat it.
- **Previews fill their well.** On the wide bento cards the preview well is as tall as the card, and its 14px content sat small in the middle, so after a partial scroll the well looked empty. Preview content is now sized in `em` from `--preview-size`, which the wide cards raise to `--text-base`. In the accessible-name preview the HTML breaks between tokens instead of at the hyphen in `aria-label`, once a container query (`19.5em`, measured in the well's own font size) shows the longest token fits; narrower wells still break anywhere rather than overflow.

## Deferring the /specificity/ panels (2026-11-29)

**Reverted the same day; see "Small page stylesheets inline, footer at the foot".** The measurements below stand, but the change broke deep links.

`/specificity/` read 98 to 99 for mobile Performance on the owner's machine, against 100 on every other page. Lighthouse now runs in the build sandbox (Chrome has to be started with `--no-proxy-server`, otherwise every local URL fails with `CHROME_INTERSTITIAL_ERROR`), so this was measured, not guessed. There, with a faster CPU, every page reads 100; the margin that a slower machine loses is Total Blocking Time, and on this page most of it is the first layout, which at 4x CPU throttle took about 220ms (median of 5).

- No single part of the page caused it: hiding the header, the hero, either panel, the explainer, the footer or the rails one at a time (the style injected into the HTML, so it applies before the first layout) each took off a share. The first layout is simply the whole page above the explainer.
- The two bands under the hero ("Want a different winner?" and the inspect tabs) were laid out at load although on phones and tablets the hero alone fills the first screen. Their workbenches are now deferred like the explainer (`ToolWorkbench deferred`), with measured placeholder heights per width band, held to 15% by `tests/e2e/scroll.spec.ts`. On desktop they start at the fold and render straight away.
- The deferral sits on the workbench, not the band, because `content-visibility` brings paint containment, which would clip the band's 200vw seam to the column.
- Result, same build sandbox, `main` against this change: first layout at 4x throttle 222ms → 170ms (median of 5); mobile TBT median 29ms → 2ms over 5 Lighthouse runs; LCP unchanged at about 0.9s.
- The home tools band's placeholder class was renamed `.section-home-tools`: `.section-tools` was already the inspect band's class in `ToolPanels.astro`.

## Small page stylesheets inline, footer at the foot (2026-11-29)

A Lighthouse pass over every page (mobile and desktop) read 100 in all four categories except the 404's SEO, which is 66 on purpose: it is `noindex`. The remaining insight was render-blocking CSS.

- **`build.inlineStylesheets` is `'auto'`** (was `'never'`). Tool pages loaded two blocking stylesheets: the shared `BaseLayout` file (about 13 KB) and a page file of about 1 KB, whose separate request cost a round trip. Astro now inlines stylesheets under Vite's 4 KB limit, so tool pages block on one file. Mobile LCP on `/stylesheet-audit/` and `/accessible-name/` went from about 905ms to about 753ms (3 runs each). Astro's CSP adds a hash for every inlined `<style>`; a check of the built pages found no `<style>` without its hash, and no page logs a CSP violation.
- **`BaseLayout` stays external.** Inlining it too would save about 150ms on a first visit, but every page would then carry those 13 KB again instead of reusing the cached file, and LCP is already about 0.75s.
- **The `/specificity/` panels are no longer deferred.** Deferring them (PR 28) put two `content-visibility` blocks above the explainer. A deep link such as `/specificity/#layers` jumps straight past them; they render afterwards, their real height differs from the placeholder by a few pixels, and the heading ends up under the sticky header (Chromium, about 1 run in 4; CI caught it). No placeholder can be exact across fonts and widths, so the rule is structural: no deferred block may sit above a heading or in-page link target outside it. `tests/e2e/scroll.spec.ts` checks that on every route; against the PR 28 build it reports 30 offenders. Mobile TBT on `/specificity/` goes back to a median of about 29ms in the sandbox, which still scores 100 there; the first layout is the whole page above the explainer, with no single part to cut.
- **The footer sits at the bottom on short pages.** `.page-column` is a flex column at least `100dvh` tall and `main` takes the spare height. On every page longer than the screen, every section and the footer keep their exact positions (checked at 1440 and 390px); only the 404's footer moves, from halfway up the screen to its foot.

## Focus Order Trace (2026-11-29)

The fifth tool, and the second accessibility one. It answers "where does Tab go next?" from pasted HTML.

- **Markup only, like Accessible Name Wars.** The same `AccNode` adapters and 4 KB cap; pasted HTML is parsed, never rendered or executed. Rendering it would give a truer order (stylesheets, scrollable areas) but would run untrusted markup on this origin, so the tool reads attributes and says plainly what that misses.
- **The HTML standard, not a heuristic.** What can be focused and in what order follow the standard's focusable areas and sequential focus navigation. A radio group gets one stop: the checked radio, or the first when none is checked (Shift+Tab enters at the last; the list shows the forward order).
- **A real-browser oracle.** Unit tests have hand-written expectations, and an e2e spec renders fixtures in Chromium, Firefox and WebKit, presses Tab and compares. WebKit, like Safari, doesn't tab to links or summaries by default; the test checks the stops it does visit.
- **Names come from the accname engine.** Each stop shows the role and name Accessible Name Wars computes, and "no name" is reported only outside `aria-hidden`, because inside it the name is empty by definition and a separate finding covers that.
- **Visual order is flagged, not judged.** Inline `order`, reversed flex directions, grid placement, absolute or fixed position and floats can put the visual order out of step with the Tab order. Without layout the tool can't know, so those findings say to confirm on the rendered page (WCAG 1.3.2 and 2.4.3). Stylesheet rules aren't seen at all; a notice says so when the HTML has classes or a style element.
- **Icon:** `list-ordered`, a numbered list, shared by the card and the navigation sheet. On the home bento the fifth card takes the full width, with its preview beside the text, which the grid already did for an odd last card.
