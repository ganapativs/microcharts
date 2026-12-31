# @microcharts/react

## 0.20.0

### Minor Changes

- [#202](https://github.com/ganapativs/microcharts/pull/202) [`3b1677b`](https://github.com/ganapativs/microcharts/commit/3b1677b07ef2adc035783b24a043b3ac0eec442e) Thanks [@ganapativs](https://github.com/ganapativs)! - Catalog, motion, accessibility, MCP, and docs polish pass.
  
  `@microcharts/react`:
  
  - Fixed invisible white-on-gray text in `mono` and `eink` presets for `PartitionStrip` and `SegmentedBar`, aligned
    `defineTheme()` WCAG contrast across 360 degrees of hue, added `editorial` dark twin, hardened `@media print` and
    `forced-colors: active` mappings, and deepened `modern`/`vivid`/`eink` neutral contrast.
  - Clamped hostile `width`/`height` dimensions across 42 charts and prevented negative rect/radius geometry on tiny boxes
    (`1e-9`).
  - Batched entrance layout reads before writes in `motion-engine`, scaled choreography beats by `--mc-duration`, synced
    live crosshair/dot scrub glides on 11 charts, added `animate` to `BreathingDot`, `CometTrail`, and `HeartbeatBlip`,
    and fixed `useActivePicker` listener churn, `useScalarActive` touch hover, and `MinimapStrip` pointer capture and
    keyboard handling.
  - Merged high-N SVG marks in `ControlStrip`, `MusicStaff`, and `BumpStrip`, added `maxPoints = 120` peak-preserving
    downsampling to `SparkBar`, cached hex paths in `Honeycomb`, and fixed 2-dp rounding leaks.
  - Shrank `sparkline/interactive` to 6,883 B gzip (117 B under the 7,000 B ceiling) and removed unused `useSeatHoist`.
  
  `@microcharts/mcp`:
  
  - Fixed standalone SVG XML validity across all 104 SVG charts by splitting static CSS rules, wrapping embedded `<style>`
    in CDATA, and pruning CSS per rendered chart (avg 1,767 B embedded CSS).
  - Added `theme`, `preset`, `accent`, `density`, and `annotations` options to `render_microchart`, plus non-fatal
    `warnings` past `maxWidth`/`maxHeight`.
  - Upgraded MCP support to `2025-11-25` with `serverInfo` icons/metadata, `maxToolInputElements`, `resource_link` blocks,
    resource annotations, `microcharts://charts/{slug}` template, `setup-microcharts` and `choose-and-render` prompts, CLI
    `--version`/`--help` and graceful shutdown, and AI SDK v7.1 `compactModelOutput` and `inputExamples`.
  - Improved `find_microchart` ranking and warm latency (0.75 ms to 0.10 ms), hardened `extractSummary` against regex
    metacharacters, and eliminated hostile-shape React crashes.

## 0.19.1

### Patch Changes

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`702aba9`](https://github.com/ganapativs/microcharts/commit/702aba9a109f9f2fb96fe4d3adba8d44b6712542) Thanks [@ganapativs](https://github.com/ganapativs)! - A catalog-wide sweep for four defect classes, each already found once in a sibling chart:
  
  - **Labels gated against the wrong bound.** BumpStrip, SegmentedBar, ShiftHistogram, TreeRings, Honeycomb, MicroDonut,
    CitySkyline, DataDiff, DotPlot, VolumeProfile, Thermometer (horizontal), TapeGauge (rate chevrons), Ohlc, Sparkline
    and SparkBar (`label="last"`), BreathingDot, Funnel and BubbleRow now drop a label the box cannot seat instead of
    painting it past the viewBox, stacking it on a neighbour, or collapsing the mark under it. NetFlow columns honour the
    `domain` clamp like the paths.
  - **Gates that counted inputs, not painted marks.** Slope's label density counts rows with a finite endpoint;
    DualWindowMeter paints the fast reading alone when the slow window is unfilled.
  - **No fabricated numbers.** ChangePoint reads `—` (never `0%`/`NaN%`) for a shift with no basis; PercentileLadder
    states no multiple over a zero median; Delta with `from={0}` shows the absolute change; Sparkline/DualSparkline
    summaries state the absolute change when the ratio overflows; ConfusionGrid, HeatCell, TreeRings, TraceFold,
    CitySkyline, DicePips, Waterfall, ErrorBudget, Hourglass and Thermometer (`±Infinity`) no longer announce, chip or
    report a value the paint does not show. RetentionCurve, QueueDepth and ShiftHistogram format the value the data holds,
    not a 2-dp rounding of it. ActivityGrid and GardenGrid paint a positive value under `domain[0]` at level 1. PolarClock
    accepts a fractional `now`. A NaN `width`/`height` no longer leaks into the markup of GradedBand, HeartbeatBlip,
    HistogramStrip, Horizon, Hypnogram, IconArray or MicroBox.
  - **Interactive basis matches the static.** BurnChart, ParetoStrip, RateVolume, ForecastCone, ShiftHistogram, EtaBar and
    EnsembleGhosts reserve (or drop) the label gutter exactly as their static twin does, so the pointer map is never
    scaled past the rendered viewBox. ABStrips announces the shown row's own side of the median gap.

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`b177f9c`](https://github.com/ganapativs/microcharts/commit/b177f9cc64365d13310dbf3bf11daa40085182cf) Thanks [@ganapativs](https://github.com/ganapativs)! - BalanceBeam: the lone value label no longer disappears when the other pan holds a non-finite value (NaN, ±Infinity, or
  null). The two equivalent spellings of one known value — `[{label, value}]` and `[{label, value}, {label, NaN}]` — now
  render the same numeral at every width, restoring the pre-`e406804` symmetry. The both-finite tilt-convergence
  separation gate is unchanged.

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`c438f76`](https://github.com/ganapativs/microcharts/commit/c438f76a7459fb51d068ca2f66c315bae53a7105) Thanks [@ganapativs](https://github.com/ganapativs)! - `GradeProfile` readout fabricated a `0%` grade for a pitch whose `rise/run` overflows to `Infinity` (sub-normal run),
  announcing `"0%, N gained."` — the exact string a real flat pitch renders, beside a non-zero climb. Screen-reader users,
  who get only the live region (no painted bin/ink to disambiguate), had no signal the grade was the documented
  placeholder rather than a genuine flat. The grade slot now substitutes a sentence-internal `gradeProfileUnrepresentable`
  token ("unrepresentable"), keeping `dEnd` and `cumGain` announced as-painted. Adds `gradeProfileUnrepresentable` to
  `SummaryStrings` (sentence-internal, no terminal punctuation so it never collides with the `gradeProfileAt` template's
  commas).

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`e97d97c`](https://github.com/ganapativs/microcharts/commit/e97d97cd6f782090d5b872e4c2a618c1fbb4deac) Thanks [@ganapativs](https://github.com/ganapativs)! - Interactive `<Honeycomb>` announced a redundant `aria-live` count when its `value` flipped between `0` and `-0` — a
  transition whose painted comb and summary string are identical ("0 of N seats filled."). The announce now keys on the
  same `resolveValue` the comb, chip, and summary already use, so the live region stays quiet until the count the reader
  perceives actually moves. The `value={NaN}` mount-silence from the shared `useAnnounceOnChange` hook is preserved.

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`4adf346`](https://github.com/ganapativs/microcharts/commit/4adf346b5826cb1fd9227aa8062350842671b773) Thanks [@ganapativs](https://github.com/ganapativs)! - `<IconArray label="percent">` reserves its label gutter from the widest string the caller's `format` can produce over
  the grid's own values (k/n), not from `pct(1)`. "100%" is the widest percent, but a `format` that replaces the style
  (`{ style: "decimal" }`, `{ style: "unit" }`) renders its narrowest form at 1 ("1", "1 km") and "0.05 km" at k=1, so the
  reserve under-measured and the label painted past the viewBox at narrow widths.
  
  Interactive charts no longer re-announce a live-region sentence that did not change. `useAnnounceOnChange` keyed on the
  raw value, so a move that leaves the spoken text identical (`0 → -0`, `3.4 → 3.2` under a rounding chart) spoke the same
  sentence again. The region now speaks only when the sentence itself changes.

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`759bf32`](https://github.com/ganapativs/microcharts/commit/759bf32b4fb38eab391f895d04ee9409751c0121) Thanks [@ganapativs](https://github.com/ganapativs)! - `SproutRow` with two or more named items at the default labeled height and `label="value"` rendered zero-height plant
  glyphs — the chart's primary growth-stage encoding was absent in its default configuration. The stage numeral's band is
  now dropped when carving it would leave no room for plants, so the plants render at heights 39–42 (including the default
  40); the numeral stays on from 43 up where both it and the plants fit.

- [#173](https://github.com/ganapativs/microcharts/pull/173) [`cd629e1`](https://github.com/ganapativs/microcharts/commit/cd629e16af497c28ca12a5967aee3861e0db8a96) Thanks [@ganapativs](https://github.com/ganapativs)! - `<TimeInRange orientation="vertical" label="all">` no longer stacks adjacent small zones' percent labels on top of each
  other.
  
  In vertical mode the along-strip (Y) fit gate was `labelFitsY(cy, fontSize, height)`, which bounds the label's em-box
  against the full viewBox `height`. Two adjacent short zones whose centres sit mid-box both clear that gate, so both
  labels paint with their centres only `(h1 + h2) / 2 + g` apart — far less than the font size — and stack on each other.
  The chart now gates the vertical along-strip axis with `labelFitsBand(z.height, fontSize)` instead, the per-zone band
  check the library already uses elsewhere: a band shorter than the font DROPS its label, so two adjacent short mid-box
  zones no longer print on top of each other — the same degradation horizontal already gets from the cross-strip `span`
  gate along its own X axis. Cross-strip X containment is unchanged; a band that fits still seats its label inside the
  viewBox as a corollary.

## 0.19.0

### Minor Changes

- [#157](https://github.com/ganapativs/microcharts/pull/157)
  [`3b29ce9`](https://github.com/ganapativs/microcharts/commit/3b29ce9b55482d348a12c8d12679e5f8accc69d3) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **Breaking:** `<ControlStrip>` no longer accepts `limits`. The band is
  always ±3σ̂ estimated from the moving range, which is what `limits="sigma"` (the default) already did.

  `limits="percentile"` cut the band from the empirical p0.135/p99.865 of the same sample it then tested, and the R-7
  estimator lands strictly inside the observed range — so the series minimum and maximum satisfied the out-of-control
  test by construction, on any data whose extremes are not tied. On `[12, 14, 9, 16, 11, 13, 15, 10, 17, 8]` the band
  came out `[8.01, 16.99]` and flagged both `17` and `8`; the ±3σ̂ default flags neither. The same `out` array drives the
  ringed dots, the crosshair classification, the readout chip and the accessible summary, so every surface reported
  excursions that were not there.

  Correct percentile limits need a Phase I reference window the chart's data contract does not carry. Rather than ship a
  band with near-zero specificity, the option is removed; drop the prop, and the chart renders as it did on the default.
  A reference-window API can land later.

### Patch Changes

- [#154](https://github.com/ganapativs/microcharts/pull/154)
  [`b0325ac`](https://github.com/ganapativs/microcharts/commit/b0325aca3106c54ef3c74f5ba8b77c3a91360059) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Eight charts announced something they did not paint. `PartitionStrip`
  described the whole tree while the strip caps at 24 segments, so a wide bundle breakdown named a group count — and a
  "largest" — that was never drawn. `Constellation` announced a largest event on jittered data, where the geometry
  deliberately rings none. `ConfusionGrid` formatted the raw accuracy in the gutter and the 2-dp-rounded one in the
  summary, so a matrix landing on a `.xx5` boundary painted 58% and said 57%. `BurnChart` painted a red `+7 d` schedule
  verdict for a chart with no plan recorded. `ForecastCone` counted raw array lengths for the horizon, inflating it by
  every non-finite entry the chart dropped. `Waterfall` showed `0` for a flat step in the chip and `+0` in the live
  region and in the `formatted` a consumer lifts into its own KPI card. `GradeProfile` announced `∞%` and handed
  `Infinity` to `onActive` for a pitch over a subnormal run. `Hourglass` read a value dropout as a threshold crossing
  and announced the same sentence a real drain to 0% does.

  Adds `constellationPlain` to `SummaryStrings` — the sentence for sparse events with no ranking channel.

- [#150](https://github.com/ganapativs/microcharts/pull/150)
  [`5591e2f`](https://github.com/ganapativs/microcharts/commit/5591e2fa8e879ba454bcbb24d9fc3f5ff276ca9b) Thanks
  [@detail-app](https://github.com/apps/detail-app)! - `CoverageStrip` now rounds the coverage percent the same way its
  k-of-n siblings do. The summary aria-label and the `label="percent"` gutter text fed `Intl` a `round2`-pre-rounded
  fraction, so a true half like 57.5% (`23/40`) collapsed to `0.57` via IEEE-754 `Math.round` before `Intl` saw it,
  announcing and painting "57%" where `Progress` announces "58%" for the same ratio. The formatter now receives the raw
  `measured / expected` fraction and lets `Intl` do the rounding, matching `progress`.

- [#153](https://github.com/ganapativs/microcharts/pull/153)
  [`f7f1540`](https://github.com/ganapativs/microcharts/commit/f7f1540c55ec10b98de3957a73b86e8d9a58c5ee) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Interactive entries now resolve the same box as the static twin they
  compose. Four entries laid their overlay or pointer map against a box the static never used: `Sparkline` skipped the
  `chartSide` clamp, so a `width={NaN}` off a collapsed container ringed a coordinate that was not on the line;
  `NetFlow` withheld `labelSize` from the label rule, and `ErrorBudget` skipped the seat test that drops the label
  gutter, so both mapped the pointer over a width wider than the one they rendered and the crosshair ran ahead of the
  cursor; `Waveform` dropped `locale` from the sample-count formatter, so the accessible name announced the tally in the
  runtime's locale rather than the caller's.

- [#155](https://github.com/ganapativs/microcharts/pull/155)
  [`e406804`](https://github.com/ganapativs/microcharts/commit/e406804964ce8d6c72efa190085fc8604eb1a977) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Eight charts painted a label outside the box that reserved room for
  it, or on top of another mark. `.mc-root` is `overflow: visible`, so each of these lands in the page rather than
  clipping.

  `FillWord` sized its viewBox from the 0.62 em/char digits estimate while the word renders at its natural width —
  `SNOWPACK` ran 4 units onto the sentence beside it, and the caps-aware extent the chart already computes now sets the
  box. `StarSpoke` measured caller-supplied metric names on the same digits rate instead of the published prose bound.
  `IconArray` reserved five characters for its percent label, which is `"100%"` — a `format` asking for fractional
  digits ran past the edge; the reserve is now measured off the caller's own formatter. `WindBarb` painted a label
  taller than its box when `labelSize` raised the floor above it, where the prop's contract (and its sibling
  `TrendArrow`) says the label drops. `Dumbbell` bounded the from-value against the viewBox origin rather than the
  row-name gutter, so a `from` on the domain minimum overprinted the row name. `SproutRow` grew its plants through the
  stage numeral's own line. `BalanceBeam` gated its numerals on the box width alone, so a tilted beam stacked them on
  each other. `BreathingDot` cut its reserved gutter for a four-character `"100%"`, so in locales that write `"100 %"`
  the line resized when the feed dropped out.

- [#156](https://github.com/ganapativs/microcharts/pull/156)
  [`c2647cb`](https://github.com/ganapativs/microcharts/commit/c2647cb9600a8e1042a34c79e024157926a4571b) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Fixes five picking and scale bugs. `IconArray`'s keyboard step applied
  its idle rule ("a first arrow from nothing focuses unit 0") ahead of the key filter, so the first `Tab` or letter
  after an idle reset activated unit 0, fired `onActive`, and swallowed the keystroke. `TimeInRange`'s hit test matched
  each zone's painted extent and ignored the separator the geometry lays between them, so a pointer sweep hit a dead
  band at every boundary and the hover outline, chip and live region dropped and re-lit; the geometry now reports the
  separator it actually laid and the hit box swallows it. `Horizon`'s `foldedY` wrapped past the top fold into a band
  that is never drawn, teleporting the interactive dot the height of the strip for a value one epsilon over the ceiling.
  `niceDomain` dropped the zero anchor for an all-zero series, so a zero-anchored `Sparkline` fill drew its baseline
  across the midline instead of the floor. `CalendarStrip`'s `color` prop skipped zero-valued days, which kept the
  default accent beside recoloured neighbours.

- [#159](https://github.com/ganapativs/microcharts/pull/159)
  [`10ebc5c`](https://github.com/ganapativs/microcharts/commit/10ebc5cdd6abd9f7943c0e08e136780c2c483bf5) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Replaces the announce-on-change and pulse-on-change effects with two
  shared hooks, `useAnnounceOnChange` and `usePulseOnChange`. Fourteen interactive charts each kept their own `useRef` +
  `useEffect` that called `setState` synchronously, which costs a second render — and a committed intermediate frame —
  on every value change. Both hooks derive the state during render instead, so React re-runs the component before
  committing and the intermediate frame never happens. Announcement semantics are unchanged: still silent on mount,
  still quiet while `live` is false, still keyed on the same value per chart.

  `usePrefersReducedMotion` now reads `matchMedia` through `useSyncExternalStore`. It used to seed `false` and correct
  itself in a mount effect, so a reader who asked for reduced motion got one committed frame of the animated state
  first.

- [#151](https://github.com/ganapativs/microcharts/pull/151)
  [`6531194`](https://github.com/ganapativs/microcharts/commit/653119456ff5ba10014d53a06f9bb5ab44cb0ec4) Thanks
  [@detail-app](https://github.com/apps/detail-app)! - `<TimeInRange orientation="vertical">` no longer paints its
  in-zone percent outside the SVG when the strip is thinner than the label.

  The fit gate measures the label's horizontal glyph extent, and the `<text>` is unrotated in both orientations — so
  that extent always runs along the SVG X axis. In vertical mode the gate compared it against `z.height` (the
  along-strip length) instead of `z.width` (the cross-strip thickness), so a thin vertical strip still painted a label
  wider than itself and it escaped the viewBox on both X edges. The gate now bounds the glyph extent against `z.width`
  regardless of orientation; a label the strip can no longer seat drops rather than spilling, the same degradation the
  horizontal mode already had.

## 0.18.1

### Patch Changes

- [#132](https://github.com/ganapativs/microcharts/pull/132)
  [`0389185`](https://github.com/ganapativs/microcharts/commit/03891859521d32a8f1d28872214e378312738bcb) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Stroke weight is now a token everywhere, at every render scale.

  **Ink holds its weight.** Charts spelled `vector-effect: non-scaling-stroke` per mark and 39 of the 106 missed at
  least one, 14 of them on some marks but not others. The same ink rendered up to 15× heavier in a wide container than a
  narrow one. The pin moves into `styles.css`, keyed on where the stroke width comes from: sized from `--mc-sw` it is
  ink and holds; sized from viewBox geometry it stays geometry, so a MicroDonut wedge and a ProgressRing arc still grow
  with the box.

  **Every stroke reaches `prefers-contrast` and `--mc-density`.** Sixteen widths were bare numbers, so they stayed
  hairline for a reader who asked the OS for heavier contrast while every stroke around them thickened. Seven were
  inert, and the rest now come from the ramp or, for the reference hairlines that are deliberately density-exempt, from
  `--mc-stroke-width`.

  **The width ramp has a top end.** `data-mc-w` gains `heavy` (4/3) and `anchor` (3/2), which is where the seventeen
  inline `calc()` multipliers actually clustered. Fifteen moved onto it, so a preset now retunes the emphasis marks with
  everything else. Two literals remain and say why.

  **Square-cornered marks rasterize on the pixel grid.** `crispEdges` moves to `rect:not([rx])`, covering all 148 square
  rects rather than the 133 that remembered the attribute. Rounded corners keep their anti-aliasing.

  **`--mc-duration` reaches entrance motion.** It scales the per-motion durations rather than replacing them, so the
  tuning between them survives.

  **EtaBar draws its label at its default size.** A `height < 9` gate put it one unit out of reach of EtaBar's own 80×8
  box, so the prop was accepted and did nothing.

  No API change. The catalog is 4 kB of gzip smaller across 163 subpaths.

## 0.18.0

### Minor Changes

- [#123](https://github.com/ganapativs/microcharts/pull/123)
  [`f3a0b4a`](https://github.com/ganapativs/microcharts/commit/f3a0b4a3526004fd90c5e783928392609c3bba3a) Thanks
  [@ganapativs](https://github.com/ganapativs)! - The twenty single-unit charts share one activation kernel, and Escape
  now works on all of them.

  Every scalar client (Progress, MoonPhase, Delta, WindBarb, Thermometer, and the rest of the family) used to carry its
  own copy of the same block: an edge-gated activate(), six listeners, and an Enter/Space handler. The copies had
  drifted — nine of them preventDefaulted Enter with no `onSelect` to fire — and none offered a way to lower the
  hover/focus reveal without leaving the chart. They now share `useScalarActive`: hover and focus report one `onActive`
  edge, click/Enter/Space report the same datum through `onSelect`, and Escape lowers the chip with focus unmoved, the
  same exit the picker kernel gives a pin. The five chip-less scalars memoize their static SVG, so a hover edge no
  longer re-renders the mark.

  `SparkGroup` renders a `<span>` instead of a `<div>`. `.mc-group` is `inline-flex` either way, but a div is flow
  content: HTML forbids it inside `<p>`, the parser re-parents it out of the paragraph, and hydrating a server-rendered
  group in prose failed with a full client re-render. Word-sized charts live in sentences; their group wrapper is now
  phrasing content like they are.

  Consistency behind the scenes: the four charts that hand-rolled `aria-live` regions render the shared `LiveRegion`
  (MinimapStrip gains the inline seat hoist it was missing), 36 static entries resolve their accessible name through
  `resolveSummary` instead of hand-rolled ternaries, `format` is typed by one shared `Format` alias in the six files
  that spelled it another way, and `deltaModel` — the one chart model with no unit tests — has them now, property tests
  included.

  Sizes: the LiveRegion unification let the bundler merge the interactive kernel into one chunk, and ~90 multi-unit
  interactive entries shrank 9–23 B each (`sparkline/interactive` 6985 → 6973 B against its 7 kB wall). The scalar
  entries pay +31–81 B for the shared hook; minimap-strip absorbs +223 B of merge cost. The RSC fixture now imports 24
  real chart entries from their subpaths instead of a hand-assembled stand-in, and the Tailwind cascade-layer trade-offs
  are documented from measurement in Theming.

### Patch Changes

- [#123](https://github.com/ganapativs/microcharts/pull/123)
  [`f3a0b4a`](https://github.com/ganapativs/microcharts/commit/f3a0b4a3526004fd90c5e783928392609c3bba3a) Thanks
  [@ganapativs](https://github.com/ganapativs)! - A table cell holding only a Delta or TokenConfidence keeps its font
  strut in both entries.

  The chart-only-cell rule in `styles.css` removes the line-height strut so a lone SVG mark seats the row. Its selectors
  matched the two HTML-text charts through their live wrappers (`data-mc-host`, the `-live` class) and never their
  static twins, so a server-rendered row lost 2px the moment the interactive entry hydrated. Text charts are excluded
  from the strut removal now — their marks are text, so the strut is load-bearing — and a hydrating cell no longer
  moves.

## 0.17.0

### Minor Changes

- [#116](https://github.com/ganapativs/microcharts/pull/116)
  [`b80156e`](https://github.com/ganapativs/microcharts/commit/b80156e6278a384694fdeebd18e972923d775a3f) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Labels you can size, marks too small to see, and a hook for a box that
  changes width.

  **`labelSize` raises the label floor.** In-chart labels size themselves from the mark and floor at 7 viewBox units,
  which is below the legibility floor of most design systems, and nothing let you lift it. The token that looked like
  the lever was not one: 83 charts wrote their own computed size to `--mc-label-size` on their own host, so setting it
  on a wrapper worked on charts with no labels and was silently overridden on the 79 that have them. Charts now pin
  `--mc-label-px`, `--mc-label-size` is yours, and `labelSize` raises the floor through geometry — which is where the
  label's gutter is reserved, so the reserved room moves with the type instead of being outgrown by it. A label the box
  cannot seat at the raised floor drops rather than shrinking back under it, so a bigger number can mean fewer labels,
  never smaller ones. On 79 of the 81 charts that paint text; FatDigits and FillWord are excluded, because there the
  text is the mark and it is sized from the box.

  **Sub-unit marks paint again.** Several charts floor a magnitude-encoding rect at 0.5 viewBox units so a
  small-but-real value stays visible, and every one of those rects also carried `shapeRendering: crispEdges`. The hint
  snaps each edge to the device pixel grid, and a word-sized chart renders at about one unit per pixel, so the floor and
  the hint cancelled: measured in Chromium at 1u = 1px, a 30×0.5 rect painted **0.00 ink** with the hint and 7.09
  without it. `<SparkBar data={[1000, 4, 0]} />` drew the 4 and the 0 pixel-identically. Worse, below one unit survival
  depended on where the edges fell on the grid — the same bar measured 0.00, 0.00, 16.78 and 17.66 across four sub-pixel
  offsets, so it painted nothing at half of them and twice its honest weight at the others. Sub-unit marks now get their
  anti-aliasing back. A true zero still paints nothing, which is the other half of the contract. HistogramStrip gained
  the visibility floor it never had.

  **SparkBar could paint outside its own viewBox.** `y` and `height` were rounded independently, so each could round up
  by 0.005 and a bar the clamp had seated flush on the frame came back as `y + height = 20.01` in a 20-unit box — and
  `.mc-root` is `overflow: visible`, so that is a spill into the page, not a clip. Rounding the two edges and deriving
  the extent makes `y + height <= y1` hold by construction. Found by the property test, which was red on main. An audit
  of the catalog found no second instance.

  **New: `@microcharts/react/fluid`.** `useFluidWidth` measures a container and hands you a number for a chart's
  `width`. Static charts are hook-free, listener-free and observer-free by architecture, so this cannot live inside one;
  it is a separate entry that nothing else imports, and you pay 403 B only when you use it. It answers the three things
  every hand-written version has to decide: what to render before the first measurement, what to do when the box
  measures 0 (a collapsed disclosure and an inactive tab both do, and a chart 0 units wide draws nothing, so the last
  real width holds), and what to do where `ResizeObserver` does not exist.

  **The catalog says how big a chart is meant to be.** 90 charts now carry `maxWidth`/`maxHeight`, and 90 carry a
  `gotchas` array — the facts that do not fit a prop description, including every documented cap that previously existed
  only as a dev warning in the source. `EventTimeline` at 823×658 draws a 6-unit bar in 658 units of whitespace because
  it caps internally, and nothing in the types or the catalog said so.

- [#116](https://github.com/ganapativs/microcharts/pull/116)
  [`b80156e`](https://github.com/ganapativs/microcharts/commit/b80156e6278a384694fdeebd18e972923d775a3f) Thanks
  [@ganapativs](https://github.com/ganapativs)! - A `format` prop can change how a number reads. It can no longer change
  what it means.

  **Chart formatting defaults merge instead of being replaced.** `makeFormatter` resolved its options as
  `format ?? defaults`, so a chart's defaults were consulted only when you passed nothing at all. Those defaults carry
  the chart's UNIT — `{ style: "percent" }` on the share labels of Funnel, Progress, ProgressRing, StackedArea, OHLC,
  LikertStrip, IconArray, ConfusionGrid, EventTimeline, BreathingDot, BiasStrip, Honeycomb, DualWindowMeter,
  VolumeProfile and HistogramStrip — so `format={{ notation: "compact" }}`, written to shorten six-figure counts,
  deleted `style: "percent"` in the same breath and rendered three percent as `0.03`. A plausible wrong number, in the
  label a reader is most likely to quote, with nothing to warn you. Options now merge per key, so the unit survives a
  change to notation or precision, and an explicit `{ style: "decimal" }` still opts out of it. Changing the unit drops
  the chart's digit defaults with it: `maximumFractionDigits: 0` is calibrated for "3%", and carried into
  `style: "decimal"` it rounded 0.03 to 0.

  **A caller's bound no longer throws.** `Intl` rejects `minimumFractionDigits` above `maximumFractionDigits` with a
  `RangeError`, which a merge can now produce from two individually reasonable numbers. Where the crossing comes from
  the chart's default, the chart's number yields. Where both numbers come from your own object, it still throws — that
  one is visible to you.

  **BREAKING: `makeFormatter` takes two arguments.** The exported helper's third parameter — documented in the
  formatting guide as "the fallback used when `format` is undefined" — is the mechanism behind the defect above, and it
  is gone. Charts with unit defaults call a new internal `makeUnitFormatter`. If you passed a third argument, merge it
  yourself: `makeFormatter({ ...defaults, ...format }, locale)`. The two-argument call is unchanged, which is every use
  in the docs apart from that one line.

  The split is also why the fix costs nothing on charts that format a bare number: subpaths are bundled standalone, so
  routing all ~75 of them through the merging path would charge each one 95 B gzip for a branch it can never reach —
  enough to push `./sparkline/interactive` through the 7 kB wall.

  **Charts that print their own sign no longer print two.** Delta formats a magnitude and prepends the direction itself,
  so `format={{ signDisplay: "always" }}` — a legal thing to write — rendered `++0.7 pp`, and a negative rendered
  `−+3%`. The same shape was in ten more places: Waterfall (five), DataDiff (two), Bullet, TrendArrow and WinProbWorm.
  Each now strips a sign the formatter already emitted. TrendArrow's case was the quietest: it prints no sign of its
  own, so a signed formatter put `+5` beside a down arrow.

  A source-level gate now fails any chart that concatenates a sign onto a formatted absolute value without passing it
  through `unsigned` or `withPlus`, so this class cannot come back.

## 0.16.0

### Minor Changes

- [#113](https://github.com/ganapativs/microcharts/pull/113)
  [`e87cd0d`](https://github.com/ganapativs/microcharts/commit/e87cd0dd9933e61023bc49c8d11f78c004d97c66) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Every interactive chart now lets go of a selection.

  **A pin dismisses from outside the chart.** Selecting a unit pins its readout, and that pin survives blur on purpose —
  it is what makes a chart useful next to a table or a KPI card. Until now it survived everything else too: re-selecting
  the same unit cleared it, and `Escape` cleared it, but only on a chart that still held keyboard focus. A decorative
  chart (`summary={false}`, no `title`) never takes focus at all, so it had no exit. The thing a reader tries first —
  clicking somewhere else — did nothing, and the mark stayed ringed with every other mark dimmed around it.

  While a unit is pinned, and only then, the shared picker binds `pointerdown` and `keydown` on the window. A pointer
  press that is not the chart's own drops the selection, `Escape` drops it from anywhere on the page, and both report
  `onSelect(null)` — the same callback a re-tap already fired. Nothing changes for an idle chart: no pin, no listeners.
  Blur is still not a dismissal, so tabbing from a chart to a panel that reads the pinned value keeps the value. A
  controlled chart (`selectedIndex`) reports the dismissal and leaves the selection to your state.

  **`Escape` answers on a chart whose data went away.** A live series can empty out under a pin. The keyboard handler
  returned early on a chart with nothing to rove between, `Escape` included, which left one state the keyboard could not
  leave.

  **Sparkline stops announcing a pin that outlived its series.** Shrink `data` under a selected index and the readout
  indexed straight past the end, so the live region read "Point 0 of 3: NaN" and the crosshair pointed at an undefined
  coordinate. A `selectedIndex` aimed at a gap did the same. Both now read as nothing shown.

  Interactive subpaths grow about 50 B gzip for this; statics are untouched, and the 7 kB interactive ceiling still
  holds. Sparkline sits at that ceiling, so its share was paid for inside the entry rather than added to it: the wrapper
  cache is a plain object, `navOrder` indexes its order array directly, the dismissal stamp reuses the ref the tap/drag
  test already kept, and the chart's crosshair helper is inlined into its only caller. It measures 6991 B against a 7000
  B budget.

## 0.15.0

### Minor Changes

- [#111](https://github.com/ganapativs/microcharts/pull/111)
  [`4985dd9`](https://github.com/ganapativs/microcharts/commit/4985dd94070e7facaa94812e11db3014109c2e2f) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Slope and PercentileLadder stop losing the label you needed.

  **Slope budgets label names by width.** Truncation was pinned at six characters — the truncator's own default, applied
  at every size — so two rows whose names shared a six-character prefix both painted the same string, and a 300-unit
  chart showed no more of a name than a 40-unit one. The budget now scales with the width, the way DotPlot, Dumbbell and
  RubricStrip already do: at 300×54 a twenty-character name renders fourteen characters and an ellipsis, so rows that
  shared a prefix read as different rows.

  **Slope seats a label on its own line, or drops it.** Labels were spread to a full glyph pitch from their neighbours,
  which moved them up to 36% of the chart height away from the line they named — measured on six rows, three of them
  ended up nearer another row's line than their own. Each label now sits at its own endpoint, nudged only far enough to
  clear the label above it, and is dropped when it cannot sit within half a pitch of its line. Expect fewer labels on a
  crowded chart and every remaining one attached to the right line: six endpoints spanning 27 units cannot carry six
  eight-unit labels, and a label 19 units from its line was not naming anything.

  **PercentileLadder keeps the middle rung.** Labels were placed tail first, then p50, then the interiors, so a
  collision always cost an interior label: `ps={[50, 90, 99]}` rendered 50 and 99 and dropped p90, the one you act on.
  At the default width of 80 it dropped p90 as well, so the chart never showed all three of its own default percentiles
  at its own default size. Labels are now spread to a minimum pitch first, which seats all of them at up to four rungs,
  and only a spread that would put a label nearer another rung falls back to seating at the tick — interiors first, so a
  drop lands on an end. Across 62,832 configurations, cases with a label nearer a foreign tick went from 18,153 to none,
  and three-rung charts keeping every interior label went from 17% to 84%.

- [#111](https://github.com/ganapativs/microcharts/pull/111)
  [`4985dd9`](https://github.com/ganapativs/microcharts/commit/4985dd94070e7facaa94812e11db3014109c2e2f) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Interactive readouts stay on screen, and a CSS width fills the box.

  **The readout can no longer be clipped.** It was `position: absolute; bottom: 100%`, so any ancestor with `overflow`
  other than `visible` cut it off — a chart in a scrolling rail showed a sliver of its label — and it opened upward even
  with no room above. It now renders in the top layer and is placed by CSS anchor positioning: it flips below the chart
  when there is no room above, stops at the window edge and grows the other way instead of running off-screen, and hides
  once its chart scrolls out of view. No measurement, no portal, no scroll listener, and no new props. Chrome, Edge and
  Safari place it this way; Firefox has no anchor positioning yet and keeps the previous placement.

  If you set `readout={false}`, reserved headroom, or raised a `z-index` to work around a clipped chip, you can drop it.

  **Behavior change:** the chip is centered on the chart rather than on the hovered datum. The per-datum offset was an
  inline `left`, and an inline `left` outranks the stylesheet — it is what prevented the browser from clamping the chip
  to the screen. The crosshair inside the chart still marks the exact datum. `crosshairReadoutStyle` and
  `rowReadoutStyle` are gone from the shared entry; neither was documented.

  **A CSS width now fills the box.** Charts emitted `width` and `height` as SVG attributes, so a `className="w-full"`
  replaced only the width and `preserveAspectRatio` fitted the drawing to the axis you had not touched: an 80×6 Bullet
  painted 80px wide, centered, inside a 335px rail, with dead space either side. `.mc-root` now carries `height: auto`,
  so the height follows the width, and `max-width: 100%`, so a chart shrinks inside a container narrower than itself
  instead of spilling out of it.

  **The readout's shadow no longer glows on dark.** It mixed `CanvasText`, which inverts with the theme, so on a dark
  surface the blur painted a pale halo around the chip and bled onto the mark beneath it. The new `--mc-surface-shadow`
  token is dark in every theme, because a shadow is occlusion; on dark it goes quiet and the chip's 1px edge carries the
  separation. Override it like any other token if your surface wants a different weight.

- [#111](https://github.com/ganapativs/microcharts/pull/111)
  [`4985dd9`](https://github.com/ganapativs/microcharts/commit/4985dd94070e7facaa94812e11db3014109c2e2f) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Five charts now use the box they are given, without changing what a
  mark means.

  **OrbitStatus reads against a stated reference.** The default latency domain was `[0, 2 × latency]` and the default
  rate domain `[0, 2 × rate]`, so every input landed at exactly half the radius range and in the middle dash step: the
  glyph drew the same circle for a 40 ms service and a 4 s one, and only the summary carried the number. The radius now
  spans 0–1000 ms, or 0–2× `threshold` when you set one, which puts the alert edge on the halfway orbit. Dash density
  steps by decade: under 1 call/s, then 1, 10, 100, and 1000 or more. `domain` is accepted as the grammar-standard
  spelling of `latencyDomain`.

  **BumpStrip plots the ranks the series holds.** Rank 1 was a hard top anchor, so a run that never placed better than
  [#4](https://github.com/ganapativs/microcharts/issues/4) spent the top half of the box on ranks it never held. The
  band is now the occupied rank range: better is still up, worse still down, and the "#" end labels name what each edge
  stands for. `maxRank` is unchanged and still pins the top band at
  [#1](https://github.com/ganapativs/microcharts/issues/1), which is what small multiples need to share a scale.

  **QuadrantDot keeps the box its marks do not need.** The plot was inset by the focal halo, and that halo carried a
  flat 1.4-unit rim at every size, so the 24-unit default plotted its field into 16.4 of its 24 units. The rim is now
  30% of the focal it wraps and still stops at 1.4, and the inset is that radius alone rather than a 3-unit floor on top
  of it. The default box gains 1.6 units of plot per axis, an 8-unit glyph gains 1.8, and the halo stays inside the
  viewBox.

  **PercentileTrace and WinProbWorm take `domain`.** Both keep the full fixed frame as the default, because truncating a
  percentile or a probability inflates a small move into a rout. Pass a narrower extent when you are reading a run that
  lives in one corner of it; anything outside lands on the plot edge, never past it.

## 0.14.0

### Minor Changes

- [#109](https://github.com/ganapativs/microcharts/pull/109)
  [`bd8632c`](https://github.com/ganapativs/microcharts/commit/bd8632ca9c30a69305e01aa4674803de7c2b4af6) Thanks
  [@ganapativs](https://github.com/ganapativs)! - `SparkBar`'s interactive entry takes a `labels` prop, so the hover
  readout can name the period it shows instead of only its value: `<SparkBar data={mrr} labels={months} />` reads "Aug
  2026 · 1.1K" in the chip and announces "Aug 2026. Point 3 of 12: 1.1K." The name also arrives on `onActive` /
  `onSelect` as `MicroDatum.label`. Hosts previously had to set `readout={false}` and rebuild the chip themselves to
  show a period.

  `labels` is indexed like the data. A hole or an empty string leaves that unit on the positional wording, and the two
  joins are localizable through the new `named` / `namedChip` string templates.

  Also fixes a geometry-parity bug in `Sparkline`'s interactive entry: it reserved the `label="last"` gutter whenever a
  label existed, skipping the height check the static entry applies, so on a short chart the two computed different plot
  boxes and the crosshair drifted off the painted line.

- [#109](https://github.com/ganapativs/microcharts/pull/109)
  [`bd8632c`](https://github.com/ganapativs/microcharts/commit/bd8632ca9c30a69305e01aa4674803de7c2b4af6) Thanks
  [@ganapativs](https://github.com/ganapativs)! - The active/hovered unit's treatment is now a supported `--mc-*`
  channel, and its default is visible on marks the chart emphasizes.

  Every interaction overlay carries `data-mc-active`, and `styles.css` paints it from four opt-in tokens:
  `--mc-active-stroke` (ring color), `--mc-active-fill` + `--mc-active-fill-opacity` (the wash inside the ring, `0` for
  a bare outline), and `--mc-rest-opacity` (every other mark, while something is active). Restyling the hover state used
  to mean scoping CSS onto `data-mc-*` attributes from outside the package, and moving `--mc-accent` to recolor a ring
  also repainted endpoint dots and emphasis bars. "Lift the picked unit, dim the rest" is now two declarations on the
  host.

  Fixes: the overlay was invisible on any mark the chart inks with `--mc-accent` — SparkBar's endpoint bar, Pareto's
  leader, Thermometer's reading — because an accent outline over an accent fill cancels out. The default now adds a
  20%-opacity `--mc-on-fill` wash inside the ring, which is the token defined as the ink that reads on a saturated data
  fill, so the treatment lands on every fill in both themes and stays invisible inside a ring that encloses empty plot.

  Under forced colors all four tokens collapse back to a system-accent outline: a host's themed ink was chosen against
  its own palette, not the user's, and an opacity ramp has nothing to say in a two-ink mode.

  Sizes moved by −20 bytes net across the catalog (the marker is shorter than the literal it replaced); no subpath grew
  by more than 17 bytes.

- [#109](https://github.com/ganapativs/microcharts/pull/109)
  [`bd8632c`](https://github.com/ganapativs/microcharts/commit/bd8632ca9c30a69305e01aa4674803de7c2b4af6) Thanks
  [@ganapativs](https://github.com/ganapativs)! - A value of exactly `0` now paints no ink. `SparkBar` floored every
  finite bar at 0.5 viewBox units, so a series with real zeros — a 12-month count where most months are zero — drew a
  row of sub-pixel hairlines that read as a dot-leader at word size and claimed "small nonzero" about exact zeros. Bar
  length encodes magnitude, and zero magnitude is zero length: the slot keeps its place on the pitch and stays empty.
  The 0.5 floor still applies to every nonzero value, so a count too small to resolve keeps its minimum mark rather than
  vanishing.

  This brings `SparkBar` in line with `MiniBar`, `PairedBars` and `Funnel`, which already exempted zero from their
  floors. `Waveform` had the same defect in a different place: its `bars` carried an honest `height: 0` for a silent
  bucket while the emitted path floored it to a 0.4-unit tick, so silence read as a dotted rule. Silence now contributes
  no subpath, which also shortens `d` on sparse audio.

  Zero and no-data stay distinct where it counts. A `null` still occupies no slot, the generated summary counts a zero
  in the range and skips a gap, and the interactive readout reads a zero as `0` where it reads a gap as "no data" — so
  hosts no longer have to pass `null` for a known zero to get a readable chart. In `winloss` mode a `0` is still a tie
  and keeps its dash on the mid-line, because there the sign is a state rather than a magnitude.

  `SparkBar`'s bar-mode plot floor sitting flush with the viewBox bottom is now documented and pinned by a test. It has
  always been deliberate — the zero bottom padding is what stands the bars on the text baseline inline — but nothing
  asserted it, and hosts drawing their own rule need to know it lands on the bar feet.

### Patch Changes

- [#109](https://github.com/ganapativs/microcharts/pull/109)
  [`bd8632c`](https://github.com/ganapativs/microcharts/commit/bd8632ca9c30a69305e01aa4674803de7c2b4af6) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Fix the `draw` entrance so a line chart reveals under one front.

  The entrance now sweeps a single clip window across the chart in shared view-box units. Three things were wrong
  before, and every chart in the `draw` family showed at least one of them:

  - Only the primary `data`/`accent` path was in the story act. A companion series, a ghost, an area fill and a bare
    `<line>` were treated as stage ink, so they faded in whole at t=0 and sat there finished while the primary was still
    drawing — a dual sparkline showed its comparison line before its own.
  - `stroke-dasharray` is measured along one subpath and restarts on the next, so any path with more than one — a series
    with gaps, a worm split into two coloured halves, a staff of rules, a strip of small multiples — spawned a separate
    front per subpath, all at once, each finishing at its own rate.
  - A riding dot's pop was normalized against the other dots' extent, so the leftmost one always popped at t=0 instead
    of when the front reached it.

  Rings, spokes and trajectories that double back in x are not drawn along x, so they keep the true stroke reveal:
  `progress-ring`, `micro-donut`, `star-spoke`, `phase-trace` and `constellation` pass the new `trace` entrance option.

  A connector's destination now waits for the connector, so `dumbbell` reads a row in the order its data does: the
  "before" ring lands, its bar grows across, then the "after" dot arrives where the change ended. Both endpoints were
  story marks, so they popped together and the bar materialized between two dots already in place. `pareto-strip` and
  `music-staff` pick up the same per-row timing — their labels ride the wave their own mark does instead of queueing at
  one barrier.

  `grade-profile`'s ridge draws across the terrain once it has risen, the way `pareto-strip`'s cumulative curve already
  did. It is data, not context, and the opening stage fade put the whole profile on screen before any of the ground
  under it existed.

- [#109](https://github.com/ganapativs/microcharts/pull/109)
  [`bd8632c`](https://github.com/ganapativs/microcharts/commit/bd8632ca9c30a69305e01aa4674803de7c2b4af6) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Internal: the inline seat now reads the plot box from geometry
  everywhere, instead of components spelling the padding out again as a literal. No rendered output changes — every seat
  resolves to the number it already resolved to — but the two copies can no longer drift apart.

  `CitySkyline` was the worst case: both entries computed the ground line themselves, and the interactive one used `2`
  where the static one used `PAD`, so moving the pad would have shifted the buildings and left the focus rings behind.
  That band is now one exported function both entries call. `BurnChart`, `CyclePlot` and `QuantileDots` re-derived
  `height - geo.pad` for the seat and again for the value scale; they export `y0`/`y1` now. `SegmentedBar` and
  `PartitionStrip` each carried their inset in two places. Nine charts spelled `height - 2` in their no-data branch,
  duplicating a `pad = opts.pad ?? 2` default that lives in the geometry; that default is exported and shared now.

  A source guard (`src/test/seat-source-of-truth.test.ts`) fails any `seat={{...}}` that insets the box with a bare
  numeric literal, so the next one is caught in CI rather than by a consumer whose divider no longer lines up.

## 0.13.0

### Minor Changes

- [#106](https://github.com/ganapativs/microcharts/pull/106)
  [`7d969b0`](https://github.com/ganapativs/microcharts/commit/7d969b0fac2dd2139312adf81c763a3bcbdba49a) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **WindBarb has an interactive entry.**
  `@microcharts/react/wind-barb/interactive` completes the catalog at 106 charts with both a static and an interactive
  entry. The glyph is one unit, so hover, focus, click, and Enter/Space all report the same single reading: a floating
  chip (`readout={false}` suppresses it), `onActive` / `onSelect` with `{ index: 0, value: magnitude }`, and a polite
  announcement when the value changes (`live={false}` opts out). `animate` pops the whole glyph in on mount.
  `SummaryStrings` gains `windBarbChip` for the chip's terse form — `southwest 225° · 32` — so the visible text is
  translatable like every other string.

  **PhaseTrace keeps its arrowhead inside the viewBox.** The barbs reach behind the endpoint, so a trace ending at the
  plot edge painted them outside the box. They now clamp to the plot box: unchanged when they fit, shortened rather than
  redirected when the boundary is closer.

  **Interactive Thermometer glides the right rect again.** The data-change transition selected the one rect without an
  ink role, which the 0.12.0 ink-role pass turned into the tube. It now selects the accent-inked capsule, so the mercury
  travels and the track stays still.

  ConfusionGrid takes its column centers from `geometry.ts` instead of re-deriving the grid in the component, and
  HeartbeatBlip's static and interactive entries share one `resolveNow` clock. Both are internal: same output, one
  definition.

## 0.12.0

### Minor Changes

- [#98](https://github.com/ganapativs/microcharts/pull/98)
  [`c99fb68`](https://github.com/ganapativs/microcharts/commit/c99fb68023d5bc7a367b41742de17c0b2719dd75) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **Value marks glide when the data changes.** Role-bearing geometry
  (`data-mc-ink`, `data-mc-cat`, `data-mc-cone`) now transitions on its geometry attributes, so a re-render travels to
  the new reading instead of cutting. Scrub focus marks reuse DOM nodes and travel on `transform`; discrete selection
  rings still snap. Entrance voice labels wait for the story front before they speak, so an endpoint caption lands with
  the stroke that names it.

  **Ink roles reach more marks.** Charts that painted value geometry with bare `fill`/`stroke` attributes now carry a
  role (and move the paint to an inline style when the role would otherwise change colour or opacity). Thermometer
  mercury uses `accent` rather than the tube's translucent `fill` role, so the column is opaque again. Interactive
  thermometer chips print `value / target` when a target is set.

  **Motion engine.** Endpoint labels clamp to the story end so waiting on the front never lengthens the entrance.

## 0.11.0

### Minor Changes

- [#88](https://github.com/ganapativs/microcharts/pull/88)
  [`461a258`](https://github.com/ganapativs/microcharts/commit/461a2585c1e36477514fe9c1679693905d6a6d8b) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Catalog-wide correctness and accessibility pass over all 106 charts.

  **Hostile config props no longer reach the accessible name.** A non-finite `width`, `height`, `domain`, `target`,
  `open`, `window`, `total`, `step` — the kind a host produces with `Number(field.value)` on an empty input — used to
  render a normal-looking chart while the `aria-label` announced "NaN". Every chart now resolves such a prop to its
  documented default, and geometry and summary resolve through the same value, so the announced scale is always the
  scale that was painted. `tests/craft/robust.mjs` grew a config pass that asserts this across the catalog (1255
  chart×scenario renders).

  **A non-finite box is no longer silently destructive.** `viewBox="0 0 NaN 20"` is invalid, so browsers drop the
  attribute and the chart renders at the wrong scale with a correct-sounding name attached. `chartSide()` in
  `core/types.ts` clamps it, and both `Chart` (the frame) and chart geometry (the marks) call it, so the two cannot
  drift.

  **Theming: a host can now pin light, not just dark.** `[data-mc-theme="dark"]` had no counterpart, so on a dark-OS
  machine `prefers-color-scheme` won whatever the host said. Hosts that pin light usually override the palette but not
  `--mc-on-fill`, which left light fills carrying dark knockout ink — measured at 3.0–3.8:1 on real pages, under the
  4.5:1 text floor. Added `[data-mc-theme="light"]`, plus a guard asserting every token the dark branch overrides is
  restated in the light one.

  **Forced-colors gaps closed.** `--mc-accent` now maps to `Highlight` (roughly a hundred interactive entries draw focus
  rings as a literal `stroke="var(--mc-accent)"`, which no role mapping reached); the accent element-split is repeated
  inside the forced-colors block, which lives in a later cascade layer and was overriding it, painting open polylines as
  solid wedges; `text[data-mc-on-fill]` and `text[data-mc-ink="label"]` take system colors instead of literal rgba.

  **Summaries.** The paired templates (`Dumbbell`, `Slope`) concatenated an empty percent, announcing "From 0 to 5, up
  ." whenever the baseline was zero. `round2` returned `±Infinity` for finite inputs past ~1.8e306, so charts announced
  "∞". `Sparkline`'s interactive entry never passed `strings` to `describeSeries`, so a localized host still got an
  English accessible name.

  **WindBarb** could hang: a finite-but-huge `size` made the glyph draw loops iterate ~1e307 times. Bearings are also
  wrapped into one turn before the trig, which both fixes `direction={5.7e307}` rendering at NaN coordinates and makes
  361° draw the same glyph as 1°.

  Per-subpath gzip grew by a mean of 113 B static / 118 B interactive, entirely from these guards; budgets are
  re-baselined to match.

- [#88](https://github.com/ganapativs/microcharts/pull/88)
  [`461a258`](https://github.com/ganapativs/microcharts/commit/461a2585c1e36477514fe9c1679693905d6a6d8b) Thanks
  [@ganapativs](https://github.com/ganapativs)! - `curve="smooth"` no longer paints values the data does not contain.

  The smooth interpolation was uniform Catmull-Rom, which overshoots: a series dipping back to zero bowed past it, and
  with `fill` the area crossed the baseline it is anchored to — 1.33 viewBox units on a 20-unit-tall spark, 6.7% of the
  plot. It now uses monotone cubic (Fritsch–Carlson) tangents, so a smoothed run stays inside the range its own points
  span. Affects `Sparkline`, `DualSparkline`, `StackedArea`, `RetentionCurve`, `BurnChart`, `HistogramStrip` and
  `CyclePlot`; those seven subpaths grow by 8–129 B gzip.

  Also in this pass, per chart:

  - **Waterfall** — the step connectors are one path instead of one `<line>` per gap: a 100-step waterfall ships 13.2 kB
    of SSR markup across 107 nodes instead of 26.5 kB across 206. A non-finite `open` no longer reaches the accessible
    name ("From NaN to NaN"), and the domain scan no longer spreads the level array into `Math.min`/`Math.max`.
  - **ForecastCone** — the uncertainty bands paint through `--mc-cone-color` / `--mc-cone-opacity` instead of inline
    `fill`, so they are themable and, in High Contrast Mode, visible at all; they previously carried a `mc-cone-band`
    class that no rule matched.
  - **ErrorBudget** — a non-finite `window` no longer reaches the accessible name; the exhaustion cross is one path; the
    remaining-budget readout carries `data-mc-ink="label"`, so the entrance casts it with the other voice marks.
  - **Thermometer** — a non-finite `domain` bound falls back to the documented default in both the geometry and the
    summary, instead of announcing "on a NaN–100 scale" beside a normally drawn tube.
  - **TallyMarks** — `total={NaN}` drew no marks and printed no overflow numeral while the summary still read the true
    count; it now falls back to the mark cap.
  - **ConfusionGrid** — axis initials take a code point, so a label starting with an astral character no longer renders
    half a surrogate pair.
  - **EtaBar** — the unrun track uses the same `data-mc-ink="band"` role `Progress` uses, which also gives it a
    forced-colors mapping.

  Direct value labels (`text[data-mc-ink="label"]`) now map to `CanvasText` under `forced-colors: active`. They painted
  a fixed `--mc-neutral` gray against the user's chosen background, which is 3.5:1 on a white Canvas.

## 0.10.0

### Minor Changes

- [#81](https://github.com/ganapativs/microcharts/pull/81)
  [`e6ccfdb`](https://github.com/ganapativs/microcharts/commit/e6ccfdb4edaef65f329595c94d20090e76d6fa6c) Thanks
  [@ganapativs](https://github.com/ganapativs)! - The systemic tier of the consistency audit: nine rules the library
  already stated, none of which anything checked. Every fix ships with the guard that would have caught it, and each
  guard was confirmed to fail against the old behaviour first.

  **Annotation labels were laid out at one size and painted at another, on every host.** `annotationFontSize` drives the
  truncation budget, the `edgeFlip` anchor and every top clamp in `shared/annotations.tsx` — but the `<text fontSize>`
  attribute it wrote is inert, because `:where(.mc-root text)` sets `font-size` as a CSS declaration and a declaration
  outranks a presentation attribute. The painted size was the HOST's `--mc-label-size`: a different number on each of
  the 27 hosts, conditional on an unrelated prop on six of them, and on the three that render no text of their own
  (`PairedBars`, `ControlStrip`, `CyclePlot`) not a viewBox-relative number at all — the `0.75em` default resolves
  against the surrounding prose, so the same annotation painted at one size in a table cell and another in a heading.
  The layer now sets `--mc-label-size` on the label itself, so one ramp reaches every host unconditionally.

  Fixing that made two faults underneath it measurable. Annotation labels clamped their top with a 0.78-ascent model
  that real faces exceed, so the top label painted ~0.1em above the frame — 1.0 viewBox unit on every host, the same
  defect and the same fix (`dominant-baseline: central` plus a half-em clamp) that `Sparkline label="minmax"` just
  landed. And `Marker` was the one label in the file that never went through the truncator: a long label at x = 0
  start-anchored and ran the whole width and out of the frame. The containment suite now measures annotation labels on
  both axes across six hosts, and asserts the other half of the rule — that a label which cannot fit is dropped rather
  than painted over the edge.

  **On-fill label ink failed WCAG AA on most of the fills it lands on.** `--mc-on-fill` was a fixed light ink, and one
  rule spelled its value out instead of reading the token. Measured: 2.1–3.7:1 on the mid-tone categorical fills in
  either theme, and 2.7–3.0:1 on `--mc-accent`/`--mc-positive` in dark mode, where the palette is deliberately LIFTED
  and those fills are the lighter of the two. So the ink now flips with the theme, categorical fills take their own
  `--mc-on-cat` (mid-tone fills want the opposite ink from deep ones), and light-mode sapphire — the one deep cat — is a
  scoped, documented exception. `TraceFold`'s dim span labels stop borrowing `--mc-surface`, which painted them in the
  page colour at 1.4:1: not receding, disappearing. `defineTheme` derives `--mc-on-cat` from its own generated palette,
  so the measurement travels with a custom accent instead of being silently voided by one.

  **`mono` and `eink` shipped six jewel tones.** Neither preset remapped `--mc-cat-1…6`, so nine categorical charts kept
  full colour inside a preset whose own comment says "no chroma (the panel can't show it)". Both now derive six tints
  from `--mc-stroke`. The range is deliberately narrow: a wider ramp puts the middle steps at mid-grey, where NO single
  label ink clears 4.5:1, and keeping every step light means the ordinary label ink stays legible on all six in both
  themes. `print` keeps its chroma on purpose — it is a colour-output context — and that decision is now asserted too.

  **High Contrast Mode could turn missing data into a value.** A hollow mark says so with a literal `fill="none"`, and
  the forced-colors ink mappings painted straight over it: `HeatStrip`'s muted rect is its MISSING-DATA cell, and it
  filled solid `GrayText`. One blanket rule now keeps a hollow mark hollow, expressed once so the role added next cannot
  forget it. Separately, the categorical channel had no forced-colors mapping at all — `.mc-root` sets
  `forced-color-adjust: none`, which PRESERVES authored hues rather than mapping them, so `--mc-cat-4` shipped
  near-invisible on a black forced background. Six lightness steps on the system ink now carry the encoding, with a
  `Canvas` hairline between segments doing the separating that the narrow ramp cannot.

  **Thirty inline stroke widths opted out of `--mc-density`.** `--mc-sw` is `--mc-stroke-width × --mc-density`, and it
  was referenced only inside the stylesheet; twenty charts wrote the base token directly and so held their PRIMARY mark
  at a fixed weight while every stroke around it scaled. Six primary marks were also missing
  `vector-effect: non-scaling-stroke`, with no CSS default to catch them, so they thickened with their container — and
  every interactive entry spreads `width: 100%`. Both are now swept and guarded.

  **A render-phase ref write in the one module all 84 picker charts share.** `useActivePicker` mirrored `selected` into
  a ref during render, so a render that concurrent React discards (Offscreen, a suspended sibling, StrictMode's double
  invoke) left the ref holding a value that was never committed and the next tap cleared the wrong selection. The ref is
  gone: `selected` only changes from discrete events, which React flushes synchronously, so the handler closures are
  never stale. `react-hooks/rules-of-hooks` is now enforced — verified against a probe file with a conditionally-called
  `useState` that passed silently until it was pinned — and it immediately caught two missing dependency arrays in this
  pass.

  **Inline seats froze at mount.** `useSeatHoist` read the seat once while `Chart` recomputes it every render, and
  `styles.css` cancels the SVG's own translate as soon as the wrapper is seated — so a post-mount seat change
  (`SparkBar` flipping bar↔win-loss) left the wrapper at a stale offset with no fallback. It re-reads now, and clears
  the hoisted copy when a chart stops emitting a seat.

  **Percent formatting was en-US everywhere.** A literal `` `${Math.round(x * 100)}%` `` is not a percent, it is an
  en-US percent: most of Europe wants a NBSP before the sign, `tr-TR` puts the sign first, several locales use their own
  digits. Roughly forty sites across the catalog — painted labels, readout chips, live-region announcements and summary
  sentences alike — now go through one `makePercentFormatter`, so a `locale` that localised every other number on a
  chart no longer leaves its percentages in English. `FillWord`, `Hourglass`, `MoonPhase`, `ParetoStrip` and
  `TimeInRange` gain the `locale` prop they needed to make that reachable. Five more rendered strings that no bundle
  could translate moved into `SummaryStrings` (`paretoCount`, `biasStripLabel`, `changePointRegime`, `dirNames`, and the
  quantile band level, which was handed to the bundle as a bare number with `%` baked into the template).

  **This is the one part of the release that can break you, and only if you supply your own `strings` bundle** — a
  default `EN` bundle needs no changes. Two things moved:

  - `SummaryStrings` gained four REQUIRED members. A custom bundle for ParetoStrip, BiasStrip, ChangePoint or Dumbbell
    will not typecheck until it adds `paretoCount`, `biasStripLabel`, `changePointRegime` or `dirNames` respectively.
    Copy the EN template from `src/core/strings-*.ts` and translate it.
  - `bandClause` and `bandEdge` (GradedBand) now receive the interval level as an already-formatted percent STRING
    rather than a bare number, because the level was the one number on that chart a `locale` could not reach. This one
    is a runtime change, not just a type error: a template that read `` `${level}% within …` `` now renders `80%%`. Drop
    the literal `%` from yours.

  Pre-1.0, so this rides a minor rather than a major — a `1.0.0` here would signal an API stability the library has not
  claimed yet.

  **Prose gutters at the digits rate.** `textGutter`'s 0.62 per character is calibrated for the tabular figures the
  library formats itself; caller-supplied and translated text measures up to 0.95, which is why `textGutterProse` exists
  — and only two call sites used it. `Hypnogram`, `EventRaster`, `DataDiff`, `SproutRow` and `EventTimeline` reserved
  room for author text or translated keywords at the figures rate. `DataDiff` also had no horizontal degradation at all,
  so a long key drove its plot width negative; it gains the drop gate its siblings have. Two charts the audit flagged
  turned out to be correct — they format their own numbers — and only re-derived the shared estimate inline instead of
  calling it.

  Also: `PairedBars` emits `data-mc-origin`, so a negative bar grows out of the baseline instead of inward from the box
  edge. `StatusDot`'s pulse halo scaled 1.9× from r = 3 in an 8-unit box and painted 1.7 units into the page for the
  whole animation; the end scale is now pinned by containment, and the looping animation is recorded as the catalog's
  one documented exemption (the loop is the reading — a monitoring dot holding still says the feed stopped) rather than
  contradicting the design notes. `MC_EASE_ENTER` had drifted from `--mc-easing`, so a chart's CSS transitions and its
  scripted entrance eased on different curves; they are pinned equal by a test. (`MC_DUR`/`MC_EASE_MOVE` are kept, not
  removed — the audit read "no consumers" as dead code, but they are published vocabulary for the UI _around_ a chart,
  the same category as `PALETTE`/`CATEGORICAL`. They now say so, and say why they are coarser than the engine's
  per-archetype tables.)

  **New props, all additive.** Every interactive entry now declares `onActive` as well as `onSelect` — the 19 non-picker
  scalars implemented only the latter while the shared contract and the quickstart documented both. `ActivityGrid` gains
  `steps`, a knob its geometry always accepted but its Props never exposed, spelled the way its six siblings spell it.
  `IconArray` gains `format`, the one chart that took `locale` without it. `RetentionCurve` gains `compare`, with
  `benchmark` kept as a deprecated alias that still wins when both are passed: `compare` is the catalog word for a
  second series to read the first against, and `DualSparkline`'s own `compare` JSDoc calls it "the benchmark series",
  which is how the two names drifted apart.

- [#81](https://github.com/ganapativs/microcharts/pull/81)
  [`e6ccfdb`](https://github.com/ganapativs/microcharts/commit/e6ccfdb4edaef65f329595c94d20090e76d6fa6c) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Every interactive chart now shows the reading it already announces.

  Three pickers — `CometTrail`, `IconArray`, `PictogramRow` — lit a hover ring and announced the unit through their live
  region but painted no readout chip, so a sighted mouse reader got strictly less than a screen-reader user (and less
  than the documented interaction contract promised). They now paint the chip every other picker does, and `IconArray`
  finally supplies `datum.formatted`, so its `readout={false}` escape hatch has a string to render.

  `EtaBar`'s chip was wired to focus only — hovering the bar with a mouse revealed nothing. It now reveals on hover as
  well as focus, like every other reveal-on-hover scalar.

  Nine more charts reveal a reading that used to be unreachable with a pointer: `Progress`, `ProgressRing`, `Hourglass`,
  `BreathingDot`, `HeartbeatBlip`, `FillWord` and `TapeGauge` float their number on hover/focus whenever the mark isn't
  already printing it (`label="none"`, or a gauge too small for its numeral); `MinimapStrip` floats the window range it
  was only reporting through `aria-valuetext`; and `TokenConfidence` floats a flagged token's tier and confidence.

  Empty units read out instead of going silent: `DotPlot`, `MiniBar`, `PairedBars` and `Funnel` show an em dash for a
  unit with no value — matching `ActivityGrid`, `CalendarStrip`, `RubricStrip` and `StarSpoke` — rather than rendering
  nothing while the live region announced "no data". Their `datum.formatted` mirrors the chip, per the shared contract.

  New string tokens (English defaults ship; a custom `strings` bundle can translate them): `iconArrayChip`,
  `pictogramChip`, `tokenChip`, `heartbeatChip`. `PictogramRow`'s `datum.formatted` now mirrors its chip
  (`"6 of 8 — 40%"`) rather than the bare percentage.

  Chip text is the shortest _useful_ reading — never a duplicate of a permanent `label` already on the glyph. Bare
  counts name their unit (`HeartbeatBlip` → `"3 events"`); `BreathingDot` adds the load band the pulse encodes
  (`"62% · elevated"`); `EtaBar` floats only what the gutter is not already printing; `Bullet` with `label="both"`
  floats only the signed gap. `OrbitStatus` / `Thermometer` / `HeatCell` suppress the chip when their permanent label
  already shows the same number.

  `readout={false}` suppresses each of these chips and nothing else (playground exposes it for every chip chart), and a
  new `readout-presence` gate fails the build if an interactive chart ships a picker or a hover reveal without one.

### Patch Changes

- [#81](https://github.com/ganapativs/microcharts/pull/81)
  [`e6ccfdb`](https://github.com/ganapativs/microcharts/commit/e6ccfdb4edaef65f329595c94d20090e76d6fa6c) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Eight defects found by a catalog-wide consistency audit — each one a
  rule the library already states and nothing checked.

  **Labels painted at the wrong size.** `Sparkline label="minmax"` pinned `--mc-label-size` only in `label="last"` mode,
  so its two extremum labels were laid out at 5–9 viewBox units and painted at the inherited `0.75em` — measured 1 unit
  outside the viewBox top and bottom, and `.mc-root` is `overflow: visible`, so that is a spill into the page. Both
  labels now share one baseline (`central`) and one clamp. `TapeGauge` had the same class of bug in reverse: the root
  pins the _tick_ size, so the hero readout's `fontSize` attribute was inert and the number painted at 7 units while its
  clearance was reserved for up to 13.

  **The branded focus ring never applied to anything.** `.mc-root:focus-visible` styles the `<svg>`, but no static sets
  `tabIndex` — the tab stop is the wrapper. Every focusable chart fell back to the UA outline. The rule now targets
  `[data-mc-host]`.

  **`Bullet` had no announcement channel** — the only interactive entry with neither a live region nor `aria-live`. Its
  readout carries the signed gap to target, which the accessible name does not, so a screen-reader user could not reach
  that number at all.

  **`TokenConfidence` ignored the decorative opt-out**: `summary={false}` with no `title` still produced a named
  `role="img"` with roving tab stops inside it. It now goes `aria-hidden` and drops the tab stops with it. Its per-token
  `onFocus`/`onBlur`/`onPointerEnter` handlers and inline ref callbacks are gone too — focus and hover are delegated to
  the host, which matters because a streamed reply re-renders once per token.

  **Entrance motion ran off-screen.** The engine's failsafe timeout called the entrance rather than releasing the
  opacity hold, so a chart mounted below the fold played its whole animation unseen 400 ms after mount and the reader
  who scrolled to it later found a static chart. The failsafe now only reveals; the observer still plays the entrance
  when the chart is actually seen.

  **`PolarClock` swallowed ↑/↓** — unhandled, so they scrolled the page while a keyboard reader was roving the dial.
  They now alias forward/back like every other radial chart.

  **`CalendarStrip` reads the wall clock in a static render** (`end` defaults to today, UTC). The default stays — it is
  the useful one — but rendering on the server without `end` now dev-warns, because a render that straddles UTC midnight
  will not match hydration.

  Guards added with the fixes: vertical (top/bottom) label-containment measurement, a focus-ring assertion that resolves
  `--mc-accent` through the cascade, an off-screen entrance test, and per-chart tests for the rest. Each was confirmed
  to fail against the old behaviour before the fix landed.

- [#81](https://github.com/ganapativs/microcharts/pull/81)
  [`e6ccfdb`](https://github.com/ganapativs/microcharts/commit/e6ccfdb4edaef65f329595c94d20090e76d6fa6c) Thanks
  [@ganapativs](https://github.com/ganapativs)! - An interactive chart now paints exactly what its static twin paints
  when nothing is hovered. Two entries drew a different box at rest, so any surface that swaps one for the other in
  place — a gallery upgrading to the live twin, a docs playground toggling modes — visibly jumped on mount even with
  `animate` off.

  **`QuantileDots` shrank by its own gutter.** The static entry reserves room to the right of the plot for the "N in 20"
  odds label and reports that in its `viewBox`; the interactive entry passed `label="none"` to the composed static and
  re-drew the odds as an HTML span beside the SVG, so the same props produced a 218-unit box static and a 150-unit box
  interactive. That workaround existed because the reserve was sized off the CURRENT count, and a count that changes
  under the cursor resized the chart mid-scrub. The gutter is now sized off the widest string the dotplot can ever print
  (`count in count`), which makes it a constant: the label goes back inside the SVG, tracks the live threshold, and the
  box never moves. `oddsGutter` is exported from the chart's geometry so the interactive entry maps the pointer and
  anchors the readout chip across the same box it paints, gutter included.

  **The interactive wrapper's width defaults left the inline style.** `width: fit-content` and `max-width: 100%` were
  inline on the wrapper span, and an inline declaration beats a consumer class: `className="w-full max-w-md"` sized the
  static entry's `<svg>` to its container while the interactive twin stayed shrink-wrapped — one component, two layouts.
  Both declarations now live in `styles.css` under `:where([data-mc-host])`, so they still shrink-wrap the mark inside a
  flex or grid parent, and any consumer rule wins. Inline `style` on the chart is unaffected. Every interactive subpath
  lost a few bytes with them.

- [#81](https://github.com/ganapativs/microcharts/pull/81)
  [`e6ccfdb`](https://github.com/ganapativs/microcharts/commit/e6ccfdb4edaef65f329595c94d20090e76d6fa6c) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Four consistency defects found reviewing the readout pass — three of
  them the same rule the pass itself was enforcing, one file over.

  **Eight charts ignored `summary`.** `BalanceBeam`, `DicePips`, `FatDigits`, `FillWord`, `MoonPhase`, `PictogramRow`,
  `TallyMarks` and `Thermometer` shadowed the `summary` PROP with the generated sentence
  (`const summary = fooSummary(…)`) and named the wrapper from that. So `summary={false}` — the decorative opt-out —
  reached the static child and stopped there: the wrapper stayed a named, focusable `role="img"`, which is exactly the
  state `TokenConfidence` was just fixed for. A caller's `summary="…"` string was dropped the same way. The wrapper
  reads `props.summary` now, and `decorative-naming.browser.test.tsx` covers all eleven interactive entries in it, both
  directions (`false` hides, a string names).

  **Two rendered strings were English no bundle could translate.** `HeatCell`'s new chip built `"42 — level 3 of 5"`
  inline instead of going through `strings` (its own `levelChip` token now, beside the pass's `heartbeatChip` /
  `tokenChip` / `iconArrayChip` / `pictogramChip`), and `IconArray`'s painted ratio label — `"3 in 20"`, its DEFAULT
  label mode, not a chip — had been an inline template since it shipped (`iconArrayRatio`). Twelve more charts joined
  `i18n-strings.browser.test.tsx`, which is what caught the second one.

  **`TokenConfidence`'s chip hung over unrelated words.** It cleared on `pointerleave` of the host — but the host is a
  paragraph, so the pointer leaves a flagged token onto ordinary prose long before it leaves the host, and the chip sat
  there naming a token the reader was no longer pointing at. Moving off any flagged token clears it.

  Also: `eta-bar/interactive`'s budget sat 2 B under the built entry, so `pnpm size` was red on the branch (3.62 → 3.63
  kB), and `performance.mdx` quoted a stale interactive floor (2.02 → 2.03 kB) that its own guard rejects.

- [#81](https://github.com/ganapativs/microcharts/pull/81)
  [`e6ccfdb`](https://github.com/ganapativs/microcharts/commit/e6ccfdb4edaef65f329595c94d20090e76d6fa6c) Thanks
  [@ganapativs](https://github.com/ganapativs)! - `summary={false}` no longer discards an explicit `title` — and the two
  entries of a chart now agree on what it means.

  The static and interactive entries resolved the decorative opt-out differently. `accessibleNaming` (static) returned
  `aria-hidden="true"` for `summary === false` unconditionally, so
  `<Sparkline title="Weekly revenue" summary={false} />` rendered `<svg aria-hidden="true">` with no `<title>` — the
  only name the author wrote, dropped on the floor. Every interactive wrapper resolved the same props to
  `role="img" aria-label="Weekly revenue"`. Same component, same props, one of them in the accessibility tree and one of
  them not.

  The rule is now one rule, applied on both sides: **`summary={false}` drops the generated sentence, and the chart
  leaves the accessibility tree only when that leaves it with no name at all.** With no `title` — the common inline case
  the opt-out exists for — nothing changes: `aria-hidden="true"`, no `<title>`/`<desc>`, and on an `/interactive` entry
  no tab stop. With a `title`, the chart is now exposed on both sides and announced as its title alone. To silence a
  titled chart, drop the title.

  Fixed in `shared/a11y.ts` (every chart drawn through `<Chart>`) and by hand in `Delta` and `TokenConfidence`, which
  render inline HTML; `TokenConfidence`'s client entry already applied it. `Delta` also stopped falling back to its
  generated sentence when a titled caller had opted out of it. `SpreadBand` and `StationGlyph` forwarded `title` into
  the static child they compose, which would now name that child too — a second `role="img"` inside the wrapper's; the
  child is named by the wrapper, as in every other entry.

  The static/interactive matrix (`summary={false}` × `title`, role + `aria-hidden` + accessible name) is now a shared
  test rather than a convention.

## 0.9.0

### Minor Changes

- [#78](https://github.com/ganapativs/microcharts/pull/78)
  [`3766e86`](https://github.com/ganapativs/microcharts/commit/3766e8620e9d29547b568dbb81a5cf597ac1aa33) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **Interactive readouts stop hiding values.** A readout that drops a
  number is a bug even when it fits, and a dozen charts were dropping numbers to stay inside the chip width gate. If you
  read your charts by hovering them, you will see more than you did before; nothing about the marks, the geometry or the
  static entries changed.

  **Fixed: values that appeared nowhere in the UI.**

  - `StackedArea` showed only the leading band, so a three-series stack never named its other two — on a Mobile/Web/API
    traffic mix, the string "API" was unreachable at every column. The chip now lists every band.
  - `ConfusionGrid` showed a row-normalised percentage while `count` — the data you pass in — appeared in no chip, no
    announcement and no label. Both now carry it.
  - `PartitionStrip`, `LikertStrip` and `VolumeProfile` each showed a derived share while the caller's own `value` (node
    value, per-level count, raw mass) was unreachable. All three now lead with the value and follow with the share.

  Four of those five hid the value from assistive technology too, so the announcements gained it alongside the chip.

  **Fixed: values you could not attribute.** `ActivityGrid`, `CohortTriangle`, `HeatStrip` and `BumpStrip` printed a
  bare number with nothing saying which cell, date or period it belonged to. `CohortTriangle`'s live region already
  announced the cohort and age — its chip was strictly poorer than the announcement beside it.

  **Fixed: values that were distorted.**

  - `Seismogram` rendered a genuine `0` as an em dash, indistinguishable from missing data, in both the chip and the
    announcement. Zero is now a value; only non-finite readings dash out.
  - `Waveform` dropped the sign through `Math.abs`, so a trough read as a peak.

  **Behaviour changes worth knowing about.**

  - Chips that carry more than one fact now render as rows (swatch, name, value) rather than one long line. Chip width
    is set by the widest row instead of by the number of series, so a three-band stack is no wider than a one-band one.
  - Readout text is longer than it was. `readout={false}` still turns the chip off entirely, and `onActive` / `onSelect`
    still receive `formatted` if you would rather render the value yourself.
  - `SummaryStrings` gained trailing parameters on `confusionAt`, `partitionAt`, `likertAt` and `volumeAt`, plus a new
    `orbitLatency` token. Custom string packs keep compiling — extra arguments are ignored by narrower implementations —
    but a pack that does not use the new parameters will keep announcing the old, lossy sentence. Update those four
    templates to surface the value.
  - Percentages in `SegmentedBar`, `PartitionStrip`, `MicroDonut` and `VolumeProfile` now go through the locale's number
    formatter instead of a hand-rolled `%`, so locales that space the sign (`fr-FR` writes `12 %`) render correctly.
    Unit text in `OrbitStatus` moved out of the component and into the string pack.

  **Guard.** The suite had a one-directional gate: it failed a chip that was too long, and nothing failed a chip that
  had quietly dropped a number. `readout-value-visibility` is the inverse — every fact the geometry knows must be
  reachable from the chip or the live region — so a future terseness fix cannot reopen this.

  Three interactive entries grow slightly for the row markup. Every static budget is unchanged; no static entry paints a
  readout.

## 0.8.0

### Minor Changes

- [#50](https://github.com/ganapativs/microcharts/pull/50)
  [`7e25243`](https://github.com/ganapativs/microcharts/commit/7e2524377ea41f84d3a2fed71ba651433fb8d5fb) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **Robustness, consistency and legibility pass across all 106 charts.**
  Most of this is invisible if your charts already looked right; the parts that aren't are listed under "behaviour
  changes" below.

  **Fixed: charts that could hang, crash or vanish.** These were all reachable from ordinary props, and each now has a
  regression test.

  - `TapeGauge` never finished rendering when `value` was large enough (about 1e16 and up) that its tick step fell below
    one ULP — the tick loop stopped advancing and spun until the tab died. Ticks are now counted, not accumulated, and
    capped.
  - `TraceFold` hung forever on a `parent` graph containing a cycle (a span parented to itself, or any two-span loop).
    The critical-path walk now tracks what it has visited.
  - Marks silently disappeared whenever a scale's domain span was infinite — including finite data whose arithmetic
    overflows, such as a `Waterfall` running total past 1e308. An infinite span yields a slope of exactly `0`, which
    passed the old finite check and then produced `NaN` coordinates. `scaleLinear` now validates the span itself.
  - `PictogramRow`'s `total`, `Progress`'s `segments`, `Thermometer`'s `ticks` and `FoldedDayBand`'s `bins` allocated
    one node per unit with no ceiling, so a raw count passed by mistake could exhaust memory. All four now saturate.
  - Charts derived bounds with `Math.max(...array)`, which throws `RangeError` past roughly 125k elements. Every such
    site now uses a stack-safe fold, so a long series renders instead of crashing.
  - `CyclePlot` threw on `period={NaN}` (an empty input field yields exactly that), `HeartbeatBlip` divided by a zero or
    non-finite `window` and could put "in the last NaN minutes" into its accessible name, and `ActivityGrid` accepted an
    unvalidated `domain` and painted `fill-opacity="NaN"`.

  **Fixed: accessibility and inline seating.**

  - Labels sitting on a solid mark (`HeatCell`'s upper steps, `TimeInRange` zones, `EventTimeline` spans) were rendering
    in body ink instead of on-fill ink — dark-on-dark on the strongest cells. The stylesheet always won over the `fill`
    attribute these charts were setting, so the intended colour never applied.
  - A decorative interactive chart (`summary={false}` or `live={false}`) lost its inline baseline seat, which also
    detached its readout chip and hit box from the mark by up to a seat's height. The live region — which carries the
    seat — now stays mounted and is silenced by emptying it.
  - Visible readout chips and idle labels on `MicroDonut`, `GradeProfile`, `GardenGrid`, `QuantileDots` and
    `EventTimeline` composed English inline instead of going through the `strings` contract, so they stayed English in a
    localized app.

  **Behaviour changes worth knowing.**

  - Interactive charts now claim only the horizontal touch gesture (`touch-action: pan-y pinch-zoom`) rather than all
    gestures, so a chart no longer traps the page scroll under a finger; a scroll that takes over now clears the
    highlight.
  - `HeatCell` and `HeatStrip` build their step colour by mixing the accent into the band rather than ramping opacity,
    so the steps stay distinct on dark surfaces. The fill moved to the stylesheet, which restores the high-contrast
    (`forced-colors`) mapping that an inline fill was overriding.
  - `DotPlot`, `Dumbbell` and `Slope` scale their label type and row-name budget with the chart's size instead of using
    a fixed 6-unit font and 6-character cap, so figure-scale charts read properly. `Slope` steps its type down until the
    labels fit rather than dropping them.

  **Added.**

  - `strings` on the static `Sparkline`, `SparkBar` and `MusicStaff`. Their generated accessible name was English-only
    with no override short of writing the whole `summary` yourself.
  - `labelAt` on `StackedArea`, so endpoint share labels can track a scrubbed column.

  **Breaking (pre-1.0), types only.** `SummaryStrings` gained `quantileDotsChip`, `quantileDotsOdds` and
  `timelineFallback`. If you supply your own strings object for `QuantileDots` or `EventTimeline`, add those three
  templates; every other consumer is unaffected.

## 0.7.0

### Minor Changes

- [#46](https://github.com/ganapativs/microcharts/pull/46)
  [`5310b1d`](https://github.com/ganapativs/microcharts/commit/5310b1dc73169ce97ba71de25cf2859891217702) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **Breaking (pre-1.0 API freeze): prop-name consistency pass.** Same
  prop name must mean the same thing across the catalog. Collisions found in the pre-1.0 audit are renamed; behaviour is
  unchanged — pass the new name, get identical output.

  | Chart             | Old                       | New               | Why                                                                       |
  | ----------------- | ------------------------- | ----------------- | ------------------------------------------------------------------------- |
  | `MusicStaff`      | `range`                   | `mode`            | `range` is the peer-band recipe on `BenchmarkStrip`                       |
  | `PercentileTrace` | `bands`                   | `showBands`       | `bands` is qualitative thresholds on `Bullet`                             |
  | `FoldedDayBand`   | `bands`                   | `percentiles`     | ⇑; avoided `levels` (already `DepthWedge` / `GradedBand`)                 |
  | `Waterfall`       | `start`                   | `open`            | `start` collided with PolarClock / ActivityGrid; avoided `from` (`Delta`) |
  | `PolarClock`      | `start`                   | `origin`          | ⇑                                                                         |
  | `ActivityGrid`    | `start`                   | `anchor`          | ⇑                                                                         |
  | `OrbitStatus`     | `alert`                   | `threshold`       | Decision cutoffs spell `threshold` elsewhere                              |
  | `CyclePlot`       | `trend: "line" \| "none"` | `trend?: boolean` | Matches `MicroScatter`                                                    |

  **Also in this release:** chart polish (label defaults, annotation hosts, motion safety); interactive scrub/HOP
  re-render wins (picker SVG cache, Sparkline memo overlays, EnsembleGhosts DOM hop); size sync tolerates over-budget
  `size-limit --json`; marketing band **~2–7 kB interactive · ~1–4 kB static**.

  **Non-breaking:** `MicroDatum.formatted` + `readout` on interactive pickers (hide in-chart chip, render the chart's
  own display string elsewhere); empty-state `seat` on 11 charts; `LiveRegion` on dice-pips / tally-marks / hourglass;
  `data-mc-ink` on Slope + forced-colors for `data-mc-status`; Delta / Bullet / ActivityGrid / TokenConfidence English
  via `strings-*`; core `clamp` / `lastFinite` reuse; docs registry + MDX synced (catalog.json / llms surfaces
  regenerate); gallery collections + comparison/SEO doc pages; CI splits `core`/`dom`/`browser` projects.

  Examples microsites migrate after publish — not in this release.

## 0.6.0

### Minor Changes

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - **Breaking (pre-1.0 API freeze): remove props that were declared but
  never read.** Each of these was accepted by the type signature and documented, but had no effect on rendering,
  geometry, or the accessible summary — passing one did nothing. They are gone rather than fixed where the chart had no
  number and no announcement to apply them to.

  Removed outright:

  - `DualSparkline` — `compareLabel`. Never reached the summary or any announcement; the compare series is described
    positionally.
  - `DualWindowMeter` — `damping`. Documented as "ballistics for the live entry", but the interactive entry never read
    it; its motion comes from the shared entrance engine.

  Narrowed to the interactive entry only (still available on `…/interactive`, removed from the static default export,
  where they did nothing):

  - `PercentileTrace` — `unit`. Names the reading in the hover/focus announcement; the static entry announces
    percentiles, not individual readings.
  - `CalendarStrip`, `EventRaster`, `MicroScatter`, `TokenConfidence` — `locale` (and `format` on the latter three).
    These statics render lane names, marks and text, never a formatted number; only the readout does.

  Wired up instead of removed:

  - `ConfusionGrid` — `format` / `locale` now reach the accuracy gutter label, which previously hard-coded
    `Math.round(v * 100) + "%"`. Percent formatting goes through the shared cached `makeFormatter`, so the one number
    this chart renders is locale-aware and honors a custom `format`. Default output is unchanged. The right-hand gutter
    is measured from the produced string, so a locale that widens the label still fits inside the viewBox.

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - One interaction contract across the catalog. 103 of 106 charts now
  share a single picker kernel, so a consumer's handler reads the same on a Sparkline, an ActivityGrid or a MicroDonut.

  **This is a pre-1.0 minor with breaking changes** — permitted under semver for a `0.x` package, but read the Breaking
  section below before upgrading.

  **Picker charts (84 multi-unit entries)** gain four props on their `…/interactive` entry:

  - `onActive(datum | null)` — the hovered / keyboard-focused unit changed
  - `onSelect(datum | null)` — a unit was activated by click, tap, `Enter` or `Space`
  - `selectedIndex` / `defaultSelectedIndex` — controlled and uncontrolled selection

  The payload is one shape everywhere: `MicroDatum = { index, value, label? }`. `index` identifies the navigable unit
  (documented per chart — a data index where the chart is 1:1 with `data`, otherwise a unit position). `value` is that
  unit's primary _encoded_ number, which may be derived — a segment's share, a run's duration, a signed gap, a bin's
  count — and is `null` where the unit encodes nothing.

  Behavior, everywhere: pointer scrub sets the active unit; click or tap **selects and pins** it (surviving blur);
  `Enter`/`Space` select; `Escape` clears; re-selecting the same unit clears it; arrows rove on **both** axes;
  `Home`/`End` jump to the ends. On touch, a tap pins and a drag scrubs. Still one listener on the wrapper and pure math
  — never a listener per data point.

  **Scalar charts (19 single-unit entries)** take the lean half: `onSelect` only, with `{ index: 0, value, label? }`.
  There is nothing to rove between and no pinned state, so they don't pretend otherwise.

  **Deliberately excluded**, and documented as such: `MinimapStrip` is a viewport-window slider and keeps its
  `onWindowChange([lo, hi])` range payload; `TokenConfidence` moves real focus to per-token spans so a screen reader
  reads the text in flow; `WindBarb` ships no interactive entry at all.

  ### Breaking
  - **Removed `onPointFocus`** (Sparkline, SparkBar, and Waveform's two-argument `(index, fraction)` form) and
    **`onRunFocus`** (StreakSpark). Use `onActive`, which reports `{ index, value, label? }`. Waveform's `fraction` has
    no equivalent — the datum reports the bucket index and its peak.
  - **`PictogramRow`'s interactive `strings` prop now takes `PictogramStrings`**, which adds a `pictogramUnit` template
    so roving announces each unit (it previously announced nothing — an accessibility gap). A custom `ScalarStrings`
    object needs that one template added. The static entry is unchanged.
  - Charts whose interactive entry hand-rolled geometry that disagreed with their static now mirror the static exactly.
    This corrects rendered output where the two had drifted — most visibly `EventRaster` (its interactive entry rendered
    43% shorter than its static) and `Hypnogram` (default size and row-label gutter). Overlays, focus rings and
    hit-tests now land on the marks.
  - Six charts that silently ignored `ArrowUp`/`ArrowDown` now accept them as prev/next, matching the rest of the
    catalog.

  ### Fixed
  - Nine interactive entries dropped consumer `children`, silently discarding annotations (`<Threshold>`, `<Marker>`,
    …).
  - `TreeRings`' pinned mark had its stroke width overridden by the stylesheet.
  - `SproutRow` ignored `summary={false}`; `CometTrail` mis-indexed its readout when the series contained non-finite
    values; `ControlStrip` had an index/value misalignment on gappy data; `BalanceBeam` ignored
    `width`/`height`/`shape`.
  - `Honeycomb` announced bare numerals to screen readers; it now uses a proper `honeycombCell` template.
  - `CyclePlot`'s within-slot drill-down (`↑`/`↓` over the observations in the focused slot) is restored.

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Interactive charts now forward `className` and `style` to their
  wrapper and size the inner SVG from one shared `FILL` constant, so the SVG always fills the interactive `<span>` —
  hover math, crosshairs, and focus rings stay locked to the cursor instead of drifting when the chart is scaled by a
  consumer. Passing `style` merges (it no longer clobbers the wrapper's `display`/`position`/`line-height`), and
  `className` composes with the chart's own class. No change at rest — static output is byte-identical.

  Formatters are also hardened against IEEE float noise: `makeFormatter` snaps its input to 12 significant digits before
  handing it to `Intl` or a custom `format` function, so internally-derived values (`value - target` →
  `-3.5999999999999943`) render clean without touching real precision.

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Prop-name grammar freeze. Non-negotiable
  [#4](https://github.com/ganapativs/microcharts/issues/4) says the same prop name means the same thing on every chart —
  an API audit before 1.0 found several names carrying two meanings across the catalog. Each is now spelled one way.

  **This is a pre-1.0 minor with breaking renames** — permitted under semver for a `0.x` package. Every rename below is
  mechanical: pass the new name, get identical output. No rendering, geometry, or accessibility behaviour changed.

  | Chart              | Old             | New             | Why                                                               |
  | ------------------ | --------------- | --------------- | ----------------------------------------------------------------- |
  | `ABStrips`         | `labels`        | `seriesLabels`  | `labels` is a boolean show/hide toggle on 11 other charts         |
  | `ShiftHistogram`   | `labels`        | `seriesLabels`  | ⇑                                                                 |
  | `SpreadBand`       | `labels`        | `seriesLabels`  | ⇑                                                                 |
  | `Waterfall`        | `total`         | `totalBar`      | `total` is a number denominator on 5 other charts                 |
  | `ChangePoint`      | `max`           | `maxItems`      | `max` is a scale denominator on `Progress` (mirrors `<progress>`) |
  | `DataDiff`         | `max`           | `maxItems`      | ⇑                                                                 |
  | `ParetoStrip`      | `max`           | `maxItems`      | ⇑                                                                 |
  | `CalibrationStrip` | `variant`       | `mode`          | 13 charts already spelled this `mode`                             |
  | `Hypnogram`        | `variant`       | `mode`          | ⇑                                                                 |
  | `MinimapStrip`     | `variant`       | `mode`          | ⇑                                                                 |
  | `Ohlc`             | `variant`       | `mode`          | ⇑                                                                 |
  | `StackedArea`      | `variant`       | `mode`          | ⇑                                                                 |
  | `Waveform`         | `variant`       | `mode`          | ⇑                                                                 |
  | `WindBarb`         | `variant`       | `mode`          | ⇑                                                                 |
  | `DataDiff`         | `sort`          | `order`         | `sort`/`order` were two names for one concept                     |
  | `MiniBar`          | `sort`          | `order`         | ⇑                                                                 |
  | `PhaseTrace`       | `yDomain`       | `domain`        | its three sibling xy-charts use `domain` + `xDomain`              |
  | `EtaBar`           | `formatEta`     | `etaFormat`     | formatter props read `<thing>Format` everywhere else              |
  | `PolarClock`       | `formatSegment` | `segmentFormat` | ⇑                                                                 |

  **Value renames.** The ordering vocabulary is now `"data" | "asc" | "desc"` plus per-chart extras, so `"none"` and
  `"data"` no longer spell the same state:

  - `DataDiff` `order`: `"none"` → `"data"` (`"net"`, `"magnitude"` unchanged)
  - `MiniBar` `order`: `"none"` → `"data"` (`"desc"`, `"asc"` unchanged)

  `SegmentedBar` (`"data" | "desc"`) and `StackedArea` (`"data" | "asc"`) already complied and are untouched.

  **Additive.** `ControlStrip` gains `dots="none"` — it was the only `dots` prop in the catalog without the escape
  hatch, so `dots="none"` was a type error on that one chart. It now draws no point marks at all, matching `Sparkline`,
  `BumpStrip`, `RateVolume` and `StarSpoke`.

  `Progress` keeps `max`: it is a true scale denominator and mirrors the web platform's own `<progress value max>`.

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - `defineTheme()` gains a **`strokeWidth`** token — pin the base data
  stroke weight (`--mc-stroke-width`) alongside the other geometry/type tokens. A number is stringified as-is (not
  twinned into the dark variant). Additive and identity at its default.

### Patch Changes

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Floor charts now seat their baseline flush with the box bottom so they
  align on the text baseline when rendered inline: SparkBar (bar mode), StackedArea, DepthWedge, and GradeProfile. These
  marks are flat fill edges (crispEdges rects / stroke-free, dot-free areas), so filling to the box bottom bleeds
  nothing; the top pad is untouched. SparkBar win-loss keeps its symmetric mid-line inset. No API change.

- [#42](https://github.com/ganapativs/microcharts/pull/42)
  [`86dcf8e`](https://github.com/ganapativs/microcharts/commit/86dcf8e9066c801f4cfe935a52d2ff2bd6ee2d37) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Pre-1.0 hardening pass. Every fix below is behavioural correctness —
  no public prop changed (those are in the separate grammar-freeze changeset). Each is now guarded by a catalog-wide
  test so it can't regress.

  **Inline sizing parity (was a blocker).** A chart switched to its `/interactive` entry took a different amount of
  space on the line than its static twin. Two causes: the `.mc-inline` glyph rules were direct-child selectors the
  interactive wrapper broke, and CSS sizing (`height: 1.2em`, `width: 100%`) reached the wrapper but not the composed
  SVG, so the mark kept its authored pixel size and overflowed. Static and interactive now occupy an identical box at
  every size — verified across the whole catalog.

  **Pointer accuracy.** Twelve interactive charts reported the wrong unit under the cursor. Causes ranged from a
  hit-test index computed against a filtered array while read back against the unfiltered one (`Ohlc` — candles after a
  corrupt period reported their neighbour's values), to a controlled-selection round trip off by one per gap
  (`RetentionCurve`), a `variant="envelope"` waveform hit-tested on the bar pitch, a fixed hit radius against a
  size-proportional dot (`QuadrantDot`), phantom navigable units on all-zero data (`ParetoStrip`, `PercentileLadder`),
  and a focus ring that CSS-lerped across the chart while roving (`BalanceBeam`).

  **Focus-ring symmetry.** Rings now sit concentric around the marks they enclose (`PairedBars`, `SproutRow`,
  `Waterfall`) instead of hugging a band the mark sits off-centre in.

  **Renders safely on degenerate input.** Twelve charts previously threw or leaked `NaN`/`undefined` into markup and
  accessible names on empty, all-null, or `NaN`/±Infinity data. A null value now reads as "no data" — visible but
  distinct from a real zero — never a fabricated measurement.

  **Degrades at small sizes.** Thirty-two charts overlapped or spilled their labels outside the viewBox when the box
  shrank (a Dumbbell in a tab header stacked its row names; a Thermometer squashed to a blob). Labels now drop cleanly —
  with their reserved gutter, without reflowing the plot — so every chart stays legible down to at least half its
  default size.

  **Accessibility.** A decorative interactive chart (`summary={false}`, no `title`) was a focusable `role="img"` with no
  accessible name; it is now correctly `aria-hidden` and non-focusable, matching the static entry.

## 0.5.0

### Minor Changes

- [#40](https://github.com/ganapativs/microcharts/pull/40)
  [`427c25a`](https://github.com/ganapativs/microcharts/commit/427c25a1cde274893ec4234808003ef08cc54c33) Thanks
  [@ganapativs](https://github.com/ganapativs)! - `defineTheme()` gains a **`strokeWidth`** token — pin the base data
  stroke weight (`--mc-stroke-width`) alongside the other geometry/type tokens. A number is stringified as-is (not
  twinned into the dark variant). Additive and identity at its default.

### Patch Changes

- [#40](https://github.com/ganapativs/microcharts/pull/40)
  [`427c25a`](https://github.com/ganapativs/microcharts/commit/427c25a1cde274893ec4234808003ef08cc54c33) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Floor charts now seat their baseline flush with the box bottom so they
  align on the text baseline when rendered inline: SparkBar (bar mode), StackedArea, DepthWedge, and GradeProfile. These
  marks are flat fill edges (crispEdges rects / stroke-free, dot-free areas), so filling to the box bottom bleeds
  nothing; the top pad is untouched. SparkBar win-loss keeps its symmetric mid-line inset. No API change.

## 0.4.0

### Minor Changes

- [#38](https://github.com/ganapativs/microcharts/pull/38)
  [`0796194`](https://github.com/ganapativs/microcharts/commit/0796194d9ae0658ed98bfe9d3aa4f93e50e9e8ee) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Pre-launch quality pass — expanded annotation hosting, correctness
  fixes, and internal consolidation. All changes are backward-compatible at their defaults; existing charts render
  identically.

  **Annotations on 17 value-series charts (was 2).** `Threshold`, `TargetZone`, `Marker`, and `Callout` (from
  `@microcharts/react/annotations`) can now be passed as children to Sparkline, SparkBar, MiniBar, CyclePlot,
  CitySkyline, ChangePoint, DualSparkline, SpreadBand, ForecastCone, ControlStrip, QueueDepth, BurnChart, Waterfall,
  PercentileTrace, RetentionCurve, WinProbWorm, and ErrorBudget. Every host resolves annotation coordinates through the
  same shared path, so label sizing and containment are identical across charts.

  **Correctness fixes:**

  - `weekGrid` no longer crashes on a `NaN` week count or hangs on `Infinity` — non-finite inputs clamp to a single row.
  - `divergingStack` no longer emits `NaN` segments when `neutralIndex` is out of range — an out-of-range index is
    treated as "no neutral".
  - `stepOpacity` no longer divides by zero at `steps === 1` (was `Infinity`).
  - The interactive MinimapStrip slider always has an accessible name, even when `summary={false}` and no `title` is
    given (falls back to the localized viewport sentence).
  - Consumer-supplied annotation labels are now truncated to fit the chart's box, closing the one text path that could
    paint outside the viewBox.
  - The trend-percentage in generated summaries now routes through the locale formatter, so non-ASCII-digit locales no
    longer mix numeral systems in one sentence.

  **Summary strings (i18n):**

  - TokenConfidence's empty-state string moved from the shared `noData` key to its own `noTokens` key on
    `SummaryStrings`, so it is no longer silently overridden by other charts' `noData`. If you supply custom `strings`
    to TokenConfidence, rename `noData` → `noTokens`. Rendered output is unchanged ("No tokens.").
  - `compass8` is now canonically lowercase across WindBarb and StationGlyph (WindBarb capitalizes its sentence-initial
    octant in its own template), fixing lowercase sentence starts when both charts' strings were merged. Standalone
    output is unchanged.
  - `heartbeatWindow` now reports clean multiples of an hour as hours ("2 hours") instead of minutes ("120 minutes").

  Internally, duplicated label-sizing, live-region, gutter, and summary-resolution logic was consolidated into shared
  helpers, and several unused internal exports were removed. No public export, prop, or chart was added or removed.

- [#38](https://github.com/ganapativs/microcharts/pull/38)
  [`0796194`](https://github.com/ganapativs/microcharts/commit/0796194d9ae0658ed98bfe9d3aa4f93e50e9e8ee) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Deepen the theming surface — all additive, backward-compatible, and
  identity at their defaults (no visual change to existing charts):

  - **`defineTheme()`** — a new opt-in `@microcharts/react/theme` subpath (zero runtime deps, ~2 kB gzip, tree-shaken
    when unused). Give it one brand accent and it derives a harmonized, colour-blind-safe categorical palette and
    hand-tuned-style dark twins in-house in OKLCH — never moving the positive/negative hues off their CVD-safe split.
    Extend a preset, pin any token, pass an explicit palette, or `extend()` a variant; returns `vars` / `style` /
    `css(selector)` (with a `prefers-color-scheme: dark` block).
  - **New tokens** — `--mc-font-numeric` (a dedicated face for figures, tracks `--mc-font` by default),
    `--mc-label-weight`, and `--mc-density` (one scalar that scales stroke weight, label size, and small-multiple gap
    together for compact vs comfortable layouts; the plot box is untouched).
  - **`colors` prop** — per-instance series colours on the categorical charts (`SegmentedBar`, `StackedArea`,
    `PartitionStrip`, `Hypnogram`, `MicroDonut`), overriding `--mc-cat-*` just there.
  - **`print` and `eink` presets** — output-context token bundles for paper and grayscale e-paper, answering
    `data-mc-theme` / `data-mc-preset` like the rest.

  The `MicrochartCommonProps` shared-grammar type is now enforced as a single source of truth: a guard test holds every
  chart's shared props to its canonical types.

### Patch Changes

- [#38](https://github.com/ganapativs/microcharts/pull/38)
  [`0796194`](https://github.com/ganapativs/microcharts/commit/0796194d9ae0658ed98bfe9d3aa4f93e50e9e8ee) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Ship a **minified** `styles.css`. `@microcharts/react/styles.css` (and
  the per-chart `styles/*.css` escape-hatch files) now resolve to minified copies in `dist/` — the shared stylesheet
  drops from ~8.7 kB to ~2.8 kB gzip. The minifier only strips comments and whitespace (no rule merging), so `@layer`
  membership and cascade order are unchanged. The repo-root `styles.css` stays the unminified source of truth; no API or
  visual changes.

- [#38](https://github.com/ganapativs/microcharts/pull/38)
  [`0796194`](https://github.com/ganapativs/microcharts/commit/0796194d9ae0658ed98bfe9d3aa4f93e50e9e8ee) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Improve npm and search discoverability: expand `keywords`, add a
  `funding` link (GitHub Sponsors), and a structured `author` (name/email/url). Metadata only — no API, runtime, or
  visual changes.

## 0.3.0

### Minor Changes

- [#23](https://github.com/ganapativs/microcharts/pull/23)
  [`c5854a0`](https://github.com/ganapativs/microcharts/commit/c5854a05d5360ec189f7dbb283efbb9e8e8a4852) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Deepen the theming surface — all additive, backward-compatible, and
  identity at their defaults (no visual change to existing charts):

  - **`defineTheme()`** — a new opt-in `@microcharts/react/theme` subpath (zero runtime deps, ~2 kB gzip, tree-shaken
    when unused). Give it one brand accent and it derives a harmonized, colour-blind-safe categorical palette and
    hand-tuned-style dark twins in-house in OKLCH — never moving the positive/negative hues off their CVD-safe split.
    Extend a preset, pin any token, pass an explicit palette, or `extend()` a variant; returns `vars` / `style` /
    `css(selector)` (with a `prefers-color-scheme: dark` block).
  - **New tokens** — `--mc-font-numeric` (a dedicated face for figures, tracks `--mc-font` by default),
    `--mc-label-weight`, and `--mc-density` (one scalar that scales stroke weight, label size, and small-multiple gap
    together for compact vs comfortable layouts; the plot box is untouched).
  - **`colors` prop** — per-instance series colours on the categorical charts (`SegmentedBar`, `StackedArea`,
    `PartitionStrip`, `Hypnogram`, `MicroDonut`), overriding `--mc-cat-*` just there.
  - **`print` and `eink` presets** — output-context token bundles for paper and grayscale e-paper, answering
    `data-mc-theme` / `data-mc-preset` like the rest.

  The `MicrochartCommonProps` shared-grammar type is now enforced as a single source of truth: a guard test holds every
  chart's shared props to its canonical types.

### Patch Changes

- [#23](https://github.com/ganapativs/microcharts/pull/23)
  [`c5854a0`](https://github.com/ganapativs/microcharts/commit/c5854a05d5360ec189f7dbb283efbb9e8e8a4852) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Ship a **minified** `styles.css`. `@microcharts/react/styles.css` (and
  the per-chart `styles/*.css` escape-hatch files) now resolve to minified copies in `dist/` — the shared stylesheet
  drops from ~8.7 kB to ~2.8 kB gzip. The minifier only strips comments and whitespace (no rule merging), so `@layer`
  membership and cascade order are unchanged. The repo-root `styles.css` stays the unminified source of truth; no API or
  visual changes.

- [#23](https://github.com/ganapativs/microcharts/pull/23)
  [`c5854a0`](https://github.com/ganapativs/microcharts/commit/c5854a05d5360ec189f7dbb283efbb9e8e8a4852) Thanks
  [@ganapativs](https://github.com/ganapativs)! - Improve npm and search discoverability: expand `keywords`, add a
  `funding` link (GitHub Sponsors), and a structured `author` (name/email/url). Metadata only — no API, runtime, or
  visual changes.

## 0.2.1

### Patch Changes

- 3955472: Fix subpath resolution on StackBlitz and some CDNs. Every export now includes a `default` condition alongside
  `import`, so imports like `@microcharts/react/sparkline/interactive` resolve on loose resolvers that don't request the
  `import` condition (they previously failed with "file does not exist"). Also ship a **minified** dist — smaller
  install, and correct bytes for consumers that import the ESM directly (Deno, CDNs). No API changes.

## 0.2.0

### Minor Changes

- ef2df66: Ship the full catalog: 106 stable chart types (34 core, 26 decision, 23 expressive, 23 frontier), each with a
  static React Server Component entry and an `/interactive` twin, an auto-generated accessible summary, opt-in mount
  animation via `@microcharts/react/motion`, and a CI-gated size budget. Zero runtime dependencies; one shared
  `styles.css`. First public release usable end to end.

## 0.1.0

### Minor Changes

- 69eb408: Batch 1 wave 1 — four scalar glyph charts, each with a static RSC-safe entry and an interactive
  `/interactive` entry:

  - `TrendArrow` (`./trend-arrow`) — direction glyph (arrow/triangle/chevron), `flatBand` noise floor, `showValue`
    gutter, `positive` polarity.
  - `StatusDot` (`./status-dot`) — five paired shape+color states (ok/warn/error/off/busy), `pulse` halo, extensible
    `states` vocabulary.
  - `HeatCell` (`./heat-cell`) — one calibrated color step (shared 5-step ramp), shared `shape` cell vocabulary,
    optional centered value label.
  - `Progress` (`./progress`) — zero-anchored bar + direct percent label, `segments` stepped mode, honest >100% clamp
    (label carries the truth), burn-down wording.

  Also: `EN` locale dictionary is now composed from per-shape modules (`EN_SERIES` + `EN_SCALAR`) so each chart bundles
  only its own summary templates; new `ScalarStrings` keys `scalarDir`, `flatChange`, `status`, `level`, `progress`,
  `remaining`, `stepsDone`.

- 16a3914: Batch 1 wave 2 — five tick/cell strip charts, each with static + `/interactive` entries:

  - `RugStrip` (`./rug-strip`) — raw observations as ticks, density via opacity tiers, `highlight` for "you are here",
    never downsamples.
  - `MiniBar` (`./mini-bar`) — zero-anchored categorical bars, honest data order, `sort`, `highlight`, signed data with
    `positive` polarity.
  - `PictogramRow` (`./pictogram-row`) — countable units (●●●○○), true fractional units as circular segments (no
    clipPath ids), `renderPoint` escape hatch.
  - `Seismogram` (`./seismogram`) — event density/intensity ticks, `barcode` mode, spike-preserving max-per-bucket
    downsampling, summaries always from raw values.
  - `HeatStrip` (`./heat-strip`) — 1×N calibrated intensity cells sharing ActivityGrid's vocabulary; empty ≠ zero;
    density-adaptive gaps.

  Kernel fix: `scaleLinear` now treats denormal-span domains as degenerate (the slope overflowed to ±Infinity and
  `0 × Infinity` poisoned coordinates with NaN). New summary template modules: `EN_CATEGORY`, `EN_DIST`, `EN_SLOTS`
  (slot-empty announcements — also fixes the latent "No data.." double period in ActivityGrid's null-cell announcement).

- 7bb9ee1: Batch 1 wave 3 — five categorical/relationship charts, each with static + `/interactive` entries:

  - `DotPlot` (`./dot-plot`) — named values on one scale; `stem` flips to a zero-anchored magnitude read; deterministic
    label drop-out and coincident-dot de-overlap.
  - `Dumbbell` (`./dumbbell`) — hollow→filled before/after per row; `positive` valence for changes (documented: drop it
    for ranges).
  - `PairedBars` (`./paired-bars`) — actual vs reference on ONE zero-anchored domain; grouped or overlay-ghost modes;
    ref muted by opacity AND width.
  - `Slope` (`./slope`) — two aligned columns, one y-domain; neutral until `positive`; greedy endpoint-label dedup;
    dashed "incomplete" stubs for missing ends.
  - `MicroScatter` (`./micro-scatter`) — 2-D position + Pearson r in the summary (claim and evidence travel together);
    linear-only least-squares `trend`; `focal` point.

  New summary template modules: `EN_PAIRED` (fromTo/pairs/slopes…), `EN_SCATTER` (count + relationship tiers).
  Pluralization fixes in `categories`/`pairs` templates.

- 0c92adc: Batch 1 wave 4 — the annotations layer + seven part-to-whole/staged charts:

  - `@microcharts/react/annotations` — `<Threshold>`, `<TargetZone>`, `<Marker celebrate?>`, `<Callout>` as declarative
    children; hosts pay only a tiny walker (mark renderers ship with this entry). Sparkline/SparkBar retrofitted as
    hosts.
  - `SegmentedBar` (`./segmented-bar`) — composition with a labeled Other rollup + largest-remainder percents.
  - `HistogramStrip` (`./histogram-strip`) — ≤ 12 uniform bins from raw observations; value `highlight`.
  - `MicroBox` (`./micro-box`) — five-number box; min-max or tukey whiskers; refuses fake boxes (< 5 raw values → dots;
    non-monotonic stats → refused).
  - `ProgressRing` (`./progress-ring`) — fixed 12-o'clock arc, butt caps, `sweep` countdown mode; threshold-crossing
    announcements.
  - `MicroDonut` (`./micro-donut`) — ≤ 4 wedges + Other; `decorative` ornament mode.
  - `Funnel` (`./funnel`) — stepped columns + retained-share slats; rate-of-first mode; inversion notes.
  - `LikertStrip` (`./likert-strip`) — diverging valence bar; split/omit neutral (never silently dropped); ends/net
    labels.

  New `EN_COMPOSITION` string module + distribution templates (binAt, distribution, fiveNum, boxStat). Sparkline budget
  3.65/4.65 kB pending sign-off (annotations walker).

- 15b0a12: Batch 1 wave 5 — six composed-series charts:

  - `Waterfall` (`./waterfall`) — signed deltas bridging into a total; zero-anchored total bar on by default;
    `positive="down"` for cost bridges.
  - `BumpStrip` (`./bump-strip`) — rank trajectory on an inverted ordinal scale (#1 on top); change dots; "#5" → "#1"
    end labels; null = unranked gap.
  - `DualSparkline` (`./dual-sparkline`) — series vs benchmark on ONE shared domain; dashed/thinner/neutral reference;
    coincident-endpoint dedup. `curve="step"` renders as linear (documented — keeps the entry inside the 3 kB hard cap).
  - `StackedArea` (`./stacked-area`) — share-normalized stack, ≤ 3 series; `variant="ridge"` skin; `order="asc"`.
  - `Ohlc` (`./ohlc`) — candle/bars price action, ≤ 20 periods rendered (never averaged); valence + geometry encode
    direction.
  - `Horizon` (`./horizon`) — 2–3 fold horizon band; mirror/offset modes; authored `baseline`; summaries read the
    unfolded values.

  `EN_COMPOSED` split into per-chart string modules (`EN_FLOW`/`EN_VS`/`EN_STACK`/ `EN_OHLC`) so no chart pays for
  another family's templates. Horizon `domain` prop is now actually wired to the geometry (was silently ignored).

- cf601c5: Batch 1 wave 6 — the two date-structured charts, completing the core-29:

  - `CalendarStrip` (`./calendar-strip`) — the last few weeks day by day on a real weeks × 7 UTC calendar grid; value
    days step the shared intensity ramp, zero days show the track, no-record days render as outlines (empty ≠ zero),
    future days are blank. 2-D keyboard nav announces real calendar days.
  - `EventTimeline` (`./event-timeline`) — spans + point-event diamonds on one linear time axis; window clipping is
    flat-cut honest; coverage merges intervals (overlaps never double-count); authored `now` tick.

  New core: cached `makeDateFormatter` (UTC-forced for calendar charts) + `EN_CALENDAR`/ `EN_TIMELINE` string modules.
  `core/calendar` split into `calendar` (day parsing) and `calendar-grid` (week-grid/year math) so ActivityGrid stops
  carrying grid math it never calls. Fixed: `normalizeShares` could emit a negative share when the float remainder
  landed on a denormal-tiny entry (property-test counterexample) — remainder now folds into the largest share.

- 425f933: Batch 2 wave 1 — five decision micrographs, each with a static RSC-safe entry and an interactive
  `/interactive` entry:

  - `CoverageStrip` (`./coverage-strip`) — presence/absence on a time strip; `null` (no measurement) is hollow, `0` (a
    measured zero) is filled, so absence never masquerades as zero. `expected` makes trailing missingness count;
    `mode="intensity"` shades measured cells; `label="percent"`.
  - `BenchmarkStrip` (`./benchmark-strip`) — a focal dot against the peers' empirical quantile bands; the stated
    percentile uses a mid-rank rule; small samples fall back to min–max. `range`, `median`, `label`, `positive`.
  - `PercentileLadder` (`./percentile-ladder`) — p50/p90/p99 as graduated ticks on a zero-anchored track; `scale="log"`
    renders an in-chart `log` tag (never silent); `ps`, `label`, `dots`.
  - `GradedBand` (`./graded-band`) — nested central intervals graded by opacity, never a bar from zero; `levels` (1–3),
    `value` dot, `softEdge`, `label="median"`.
  - `IconArray` (`./icon-array`) — one rate made countable in a fixed N-unit grid with the denominator visible; no
    partial-unit fills (sub-unit rates are flagged); `of` (10/20/100), `label`, `shape`, `positive`.

  Also: new per-family summary-string modules `EN_COVERAGE`, `EN_QUANTILE`, `EN_FREQ` (each chart bundles only its own
  templates) and the corresponding `SummaryStrings` keys.

- 425f933: Batch 2 wave 2 — `BurnChart` (`./burn-chart`), static + `/interactive` entries:

  - `BurnChart` — a dashed **plan** line (full length to the deadline), the solid **actual** line to today, a today
    tick, and a **dotted projection** whose slope is a linear fit over the last `max(2, ⌈today/3⌉)` actual points —
    provisional by construction, never a smoothed or optimistic curve. `label="gap"` states the signed schedule landing
    vs the deadline (e.g. `+2 d`), colored by valence with the sign in text. `mode="down" | "up"`, `projection={false}`
    for retrospectives. A flattened recent burn never reaches zero: no landing, and the summary says "not finishing at
    the current pace" outright.

  New `EN_BURN` summary module (`burn`, `burnNoPlan`, `burnLanding`, `burnFlatlined`, `burnAt`, `burnAtProjected`,
  `burnRemain`/`burnDone`).

- 425f933: Batch 2 wave 2 — `ControlStrip` (`./control-strip`), static + `/interactive` entries:

  - `ControlStrip` — a Shewhart individuals control chart: the band is center ± 3σ̂ where **σ̂ = mean moving range ÷
    1.128** (the individuals estimator, stated — sample SD is not used, it inflates limits under drift). In-control
    points are bare vertices; only out-of-control points are marked (ringed, negative). `limits="sigma" | "percentile"`
    (empirical p0.135/p99.865 for skew), `baseline` for a golden-period center, `rules="we"` for the enumerated Western
    Electric subset (WE-1/2/4, no rule fires silently), `dots="all"` for sparse series. Fewer than 10 points → dashed
    band - "limits provisional"; zero moving range → band collapses to the center hairline.

  New `EN_CONTROL` summary module (`control`, `controlInControl`, `controlProvisional`, `controlAt`).

- 425f933: Batch 2 wave 2 — `ErrorBudget` (`./error-budget`), static + `/interactive` entries:

  - `ErrorBudget` — budget remaining (0–1) against the **steady-burn diagonal** (the pace that exactly spends the SLO
    window); below the diagonal = burning too fast. Faster burn-rate reference lines (the Google-SRE 1×/6×/14.4×
    **convention**, not physics) render as faint region context, never data ink; `rates` is configurable. `window` sets
    the full window length (so "now" can sit mid-window); `currentRate` is the observed slope over the last
    `max(2, ⌈n/6⌉)` steps ÷ steady. A budget that hits 0 before the window ends stops at an ✕ and the summary reads
    "Budget exhausted at day N of M." Values outside [0,1] are clamped.

  New `EN_ERROR_BUDGET` summary module (`errorBudget`, `errorBudgetExhausted`, `errorBudgetAt`).

- 425f933: Batch 2 wave 2 — `ForecastCone` (`./forecast-cone`), static + `/interactive` entries:

  - `ForecastCone` — history as a solid line, then a fan of prediction bands (p80 outer, p50 inner) widening over the
    horizon with a **dashed** median. The fan's entire honesty is visible confidence decay, so three rules are enforced,
    not offered as options: at most 2 bands (a 95% band reads as false tail confidence at micro scale), the median is
    always dashed (an estimate never renders as fact), and a cone that fails to widen is flagged (`widening: false`),
    never auto-inflated. An optional `target` line adds a clearance clause (clears / straddles / misses). Reversed
    `[hi, lo]` pairs are swapped; empty history renders a cone-only cell.

  New `EN_FORECAST` summary module (`forecast`, `forecastClearance`, `forecastAtHistory`, `forecastAtForecast`). The
  interactive entry is region-aware (history value vs forecast median + interval). The `softEdge`/`curve` cosmetic
  variants are deferred.

- 425f933: Batch 2 wave 2 — `NetFlow` (`./net-flow`), static + `/interactive` entries:

  - `NetFlow` — inflow area above a zero baseline, outflow mirrored below on **one shared magnitude scale** (never
    independently balanced), with the net line (`in − out`) on top restoring the precise decision value.
    `mode="area" | "bars"` (bars, and single periods, avoid an area through one point); `net={false}` for gross flows
    only; `positive="down"` swaps the valence coloring for debt-paydown contexts (color = which direction is good,
    position = in/out identity — two independent channels). Negative inputs are invalid (flows are magnitudes) and
    coerced to 0; the net sign is stated in the label's **text**, never color-alone.

  New `EN_NET_FLOW` summary module (`netFlow`, `netFlowAt`, `netFlowNoFlow`) — the summary and live region always pair
  the net with its gross.

- 425f933: Batch 2 wave 2 — `QuantileDots` (`./quantile-dots`), static + `/interactive` entries:

  - `QuantileDots` — a quantile dotplot: `count` dots (default 20) at equal-probability quantiles (Kay/Fernandes binning
    from `core/quantile`), stacked into columns. Each dot ≈ a 1-in-count chance — NOT a raw observation. With a
    `threshold`, the dots past the line are re-inked accent AND ringed (never color-alone), and the summary uses
    frequency framing ("10 in 20"), never a bare percentage. `count` (capped at 25), `side="above" | "below"`. The
    interactive entry is the probe: hovering / arrowing moves a live threshold and the count past it recomputes purely.

  New `EN_FREQ` keys `quantileDots` / `quantileDotsRange` (shares the frequency-framing module with IconArray). **Audit
  flag:** the studied dotplot (Kay 2016 / Fernandes 2018) used 50 dots; the 15–20 default is a micro-scale countability
  judgment, not a validated equivalence.

- 425f933: Batch 2 wave 2 — `RateVolume` (`./rate-volume`), static + `/interactive` entries:

  - `RateVolume` — a precise rate line over deliberately low-precision, zero-anchored ghost volume bars (the
    denominator). There is no prop to remove the bars, and a rate on **zero** volume is never plotted (line gap + zero
    bar) — the lie this type prevents. `minVolume` flags a thin denominator by rendering the rate mark hollow (shape
    cue, survives forced-colors); `curve="linear" | "step"` (no smooth — a rate line must not imply between-period
    values); separate `volumeFormat`. The summary and the interactive live region never state a rate without its volume.

  New `data-mc-ink="ghost"` ink-role (neutral, low-opacity context) in `styles.css` with a forced-colors mapping. New
  `EN_RATE_VOLUME` summary template module (`rateVolume`, `rateVolumeShort`, `rateVolumeAt`, `rateVolumeNoEvents`).

- 425f933: Batch 2 wave 2 — `RetentionCurve` (`./retention-curve`), static + `/interactive` entries:

  - `RetentionCurve` — a **step** line (cohort periods are discrete) on a y-domain **locked to [0,1]** (the full range
    is the honest frame for a share; truncating the floor manufactures drama). Detects and marks a plateau (mean |Δ|
    over the last `max(3, ⌈n/3⌉)` periods < 0.005) with a dotted horizontal; an optional `benchmark` peer curve rides
    behind as a subordinate dashed muted ghost. `curve="smooth"` for editorial contexts (docs note step is the honest
    default); `plateau={false}` for the raw curve. Percent input (max > 1.001) is divided by 100; non-monotone bumps
    (resurrection) render as-is, never sorted or smoothed away.

  New `EN_RETENTION` summary module (`retention`, `retentionNoPlateau`, `retentionAt`).

- 425f933: Batch 2 wave 3 — `ABStrips` (`./ab-strips`), static + `/interactive` entries:

  - `ABStrips` — two graded quantile strips on ONE shared scale (p5–95 outer, p25–75 inner middle half, median dot; row
    A muted, row B accent). The visible overlap of the middle halves is the answer, and the overlap number is always in
    the summary — an average delta without its spread is how A/B results lie. Never a bare mean bar; the delta label
    never appears without the strips behind it. `labels`, `positive` (colors the delta's valence, sign always in text),
    `label="delta" | "none"`. Identical arms → "no clear difference"; disjoint → "clearly separated"; an arm with n < 8
    falls back to a min–max band. The interactive entry roves rows (↑/↓) and quantile edges (←/→).

  New `EN_AB` summary module (`ab`, `abSeparated`, `abNoDiff`, `abRow`, `abEdge`).

- 425f933: Batch 2 wave 3 — `ChangePoint` (`./change-point`), static + `/interactive` entries:

  - `ChangePoint` — when did the behavior change level? Regime shading (neutral identity, not valence) + per-regime mean
    hairlines + the series line + a break marker, so a spike is read against the regime it broke. The detector is a
    **documented heuristic, not statistics**: a two-segment mean-shift via binary segmentation, accepted only when the
    split cuts the pooled sum-of-squares by more than `BREAK_SS_RATIO` (0.2) **and** the mean gap clears
    `BREAK_EFFECT_SIZE` (0.8) × the pooled SD — both are named exports, property-tested (no break on constant /
    low-noise series, exact index on a clean step, never more than `max`). `breaks` (`"auto"` or explicit indices — the
    recommended production path, detection off), `max` (1–3), `means`, `label="delta"`. Gradual ramps are honestly found
    to have no level shift (named limitation → Sparkline). The interactive entry steps points with ←/→ (value + regime)
    and cycles breaks with Tab (each announcing the mean shift).

  New `EN_CHANGE_POINT` summary module (`changePoint`, `changePointNone`, `changePointAt`, `changePointBreak`).

- 425f933: Batch 2 wave 3 — `CyclePlot` (`./cycle-plot`), static + `/interactive` entries:

  - `CyclePlot` — a cycle plot (seasonal-subseries chart): what repeats beneath the trend, and is any slot drifting? The
    series is reshaped row-major into `period` slots; each slot shows its own raw values across cycles as a muted
    polyline **in time order** (never smoothed, never joined across a slot boundary) plus a mean/median tick, and the
    accent spine connects the slot centers — seasonality and drift kept as separate reads. `period` (4–12, required),
    `slots` (names for summaries), `center` (`"mean"`/`"median"`), `trend` (`"line"`/`"none"`), `spine` (off for
    drift-only), `cycleUnit`. Ragged final cycles and per-slot counts are carried honestly; `period ≥ length` drops to a
    spine-only read; nulls are excluded from a slot, never interpolated. The interactive entry steps slots with ←/→
    (mean, cycle count, drift) and individual observations with ↑/↓.

  New `EN_CYCLE` summary module (`cycle`, `cycleNoDrift`, `cycleAt`, `cyclePoint`).

- 425f933: Batch 2 wave 3 — `DataDiff` (`./data-diff`), static + `/interactive` entries:

  - `DataDiff` — what changed between two versions of the data? One diverging bar per key: **removed leftward, added
    rightward, both always drawn** on one symmetric shared scale, so a +500/−480 churn never looks like a +20/−0
    trickle. `labels` (in-chart key tags), `net` (a tick at added−removed — a summary mark, never a stand-in for the two
    bars), `sort` (`"none"` keeps the input order, which is often meaningful), `label="totals"` (a `+added / −removed`
    footer), `domain` (a shared scale for cross-chart comparison). Negative counts are magnitudes → clamped to 0; a 0/0
    key keeps a hairline placeholder tick (absence of change ≠ absence of the key); more than 12 rows warns and steers
    to a table of DataDiffs rather than truncating silently. The interactive entry steps the rows and announces each
    key's added, removed, and net change.

  New `EN_DATA_DIFF` summary module (`dataDiff`, `dataDiffEmpty`, `dataDiffAt`).

- 425f933: Batch 2 wave 3 — `EnsembleGhosts` (`./ensemble-ghosts`), static + `/interactive` entries (the final Batch 2
  chart):

  - `EnsembleGhosts` — what could happen across the simulated futures? A faint bundle of member paths with one
    emphasized representative, because a mean line hides that futures disagree in **shape**, not just endpoint. Ghost
    selection is **deterministic** — members ranked by endpoint value and picked at evenly spaced quantiles of that
    ranking (no `Math.random`, no jitter), so the same input renders identically every time. `ghosts` (default 8, cap
    12), `emphasis` (`"nearest-median"` = a real member closest to the pointwise median / `"median"` = the synthetic
    median, flagged in the summary / a pinned member index), `endpoints` (ghost endpoint dots). Members of unequal
    length each draw to their own length; NaN members are excluded; a single member steers to Sparkline.
  - The interactive entry is **the HOP loop**: on hover/focus it flips through the members one at a time (~400 ms/frame
    ≈ 2.5 Hz), looping until the pointer leaves. Reduced motion turns the loop off — ←/→ step members discretely (the
    same information without motion) — and the live region announces only on a keyboard step or when the loop stops,
    never per frame. A static frame is not a HOP; the loop lives only in the interactive entry.

  New `EN_ENSEMBLE` summary module (`ensemble`, `ensembleSingle`, `ensembleAt`).

- 425f933: Batch 2 wave 3 — `ParetoStrip` (`./pareto-strip`), static + `/interactive` entries:

  - `ParetoStrip` — descending bars + a cumulative-share line on a **fixed 0–100% scale** that spans the full height and
    is never rescaled to steepen the curve. Bars up to the threshold crossing are accent (the vital few); the rest are
    muted — the chart's one job is to say where to stop reading. `threshold` (default 80, a working reference not a law;
    `false` turns it off), `max` (categories beyond it roll up into `Other`, always rendered last and never re-ranked).
    Negatives are excluded (a composition can't be negative); zero total → "No recorded <metric>". The interactive entry
    steps the bars (share + cumulative) and **T** jumps to the crossing.

  New `EN_PARETO` summary module (`pareto`, `paretoTop`, `paretoEmpty`, `paretoAt`).

- 425f933: Batch 2 wave 3 — `QuadrantDot` (`./quadrant-dot`), static + `/interactive` entries:

  - `QuadrantDot` — where does this item sit in the 2×2, against the field? A focal dot placed by 2-D position, a
    hairline cross at the split (default = domain midpoints, always overridable but **never hidden**), a faint tint on
    the focal's quadrant, and tiny muted ghost dots for the peers. The read is quadrant **membership** first, so it
    lives at glyph scale (24×24) with no in-chart text — axis meaning rides on `title` + summary (skipping them is the
    documented anti-pattern). `xDomain`/`domain`, `split`, `field`, `quadrants` (names in reading order, summaries
    only), `xLabel`/`yLabel`, `region` (tint off for dense grids). Boundary rule: ≥ split ⇒ right/top; a degenerate axis
    centers the focal and suppresses that split line. The interactive entry cycles the peers nearest-first with coords +
    quadrant, and a pointer picks the nearest dot.

  New `EN_QUADRANT` summary module (`quadrantName`, `quadrant`, `quadrantLone`, `quadrantAt`) and a
  `data-mc-ink="region"` tint role (accent 5%, drops out under forced-colors).

- 425f933: Batch 2 wave 3 — `ShiftHistogram` (`./shift-histogram`), static + `/interactive` entries:

  - `ShiftHistogram` — mirrored before/after histograms on SHARED bin edges (before up muted, after down accent) with
    the median shift as the takeaway. Bar heights are per-side proportions (each side's counts ÷ its own n) on one
    shared height scale — the only allowed normalization — so unequal sample sizes cannot fake a shift, and the summary
    carries both n's when they differ. The mirror carries identity, not valence (up ≠ good).
    `mode="mirror" | "overlay"`, `bins` (shared, Sturges ≤12). One side empty → single histogram + "no <side> sample";
    no change → "unchanged".

  New `EN_SHIFT` summary module (`shift`, `shiftHeld`, `shiftSamples`, `shiftOneSide`, `shiftBin`). Median computed
  inline (not via `core/quantile`) to keep the histogram bundle under the 3 kB static hard cap. Side tags dropped — they
  collided with the bars at every micro size; position + color + summary carry identity.

- 01b6e7f: Batch 3 (expressive) — `BalanceBeam` (`./balance-beam`), static + `/interactive` entries:

  - `BalanceBeam` — which of two sides outweighs, and roughly by how much. A beam tilts toward the heavier side;
    direction is instant and the angle **saturates** at `maxTilt` (read direction + rough magnitude, not an exact ratio
    — docs steer precise ratios to `PairedBars`/`Delta`). The two weights are area-true (half = k·√value). The beam
    endpoints are pre-rotated in geometry (no SVG transform in the static entry, so containment is provable from
    coords). `mode="ratio"` (share-of-whole, default) or `mode="difference"` (absolute, scaled by `domain`);
    `shape="square"|"round"`, `label="values"`. The interactive entry eases the beam to its new tilt (CSS geometry
    transition), reveals a side's value on hover or ←/→, and announces when the heavier side flips.

  New `EN_BEAM` summary module (`balanceBeam`, `balanceBeamBalanced`) + a beam-tilt CSS transition rule. Node budget
  ≤ 6.

- 01b6e7f: Batch 3 (expressive, motion) — `BreathingDot` (`./breathing-dot`), static + `/interactive` entries:

  - `BreathingDot` — how loaded is the system right now, ambiently? The static frame is a real chart with zero JS: a
    core dot colored by threshold band (calm / elevated / strained) plus a level ring whose distance from the core
    encodes the level. The interactive entry adds a WAAPI pulse whose rate and amplitude are snapped to the three bands
    — **motion IS the encoding** (the allowed idle-loop exception, because the loop parameter is the datum).
    `thresholds` (default `[0.5, 0.8]`), `label="value"` (percent numeral escape hatch).
  - **Reduced-motion + viewport gating** — the pulse never runs under `prefers-reduced-motion` (reduced-motion readers
    get exactly the static frame; the ring offset already carries the level) and pauses when the dot scrolls off-screen
    (a shared `IntersectionObserver`). Band color is always doubled (ring offset statically, pulse rate in motion),
    never color-alone.
  - **Honesty** — an unknown value (`null` / `NaN`) makes the dot gray, drops the ring, and never pulses: an unknown
    system must not look calm. The live region announces band changes only, never per tick.

  New `EN_BREATHING_DOT` summary module (`breathingDot` / `breathingDotUnknown` + `loadBands`) and a shared
  `src/shared/motion.ts` (`usePrefersReducedMotion`, `useInViewport` with one shared observer) that the batch's motion
  charts reuse. Node budget 3.

- 01b6e7f: Batch 3 (expressive) — `BubbleRow` (`./bubble-row`), static + `/interactive` entries:

  - `BubbleRow` — roughly how a few magnitudes compare, with physical presence: a row of circles whose **area** (r ∝
    √value) is proportional to value. This is the catalog's honest LOW-precision exemplar — area is the weakest common
    channel, so the LOW rating and the standing **"for precise comparison, use MiniBar"** steer are printed in the
    catalog, `/catalog.json`, and the docs header. Value numerals are ON by default (`label="value"`), because a
    low-precision channel owes the reader the number; `both` adds the category label, `none` opts out. `align="center"`
    (specimen row, default) or `"baseline"` (weights on a shelf). No sorting prop — order = data order (reordering is
    the caller's statement). Zero renders a small presence ring. The interactive entry roves bubbles with ←/→ (or
    hover), announcing each one's exact value.

  New `EN_BUBBLE` summary module (`bubbleRow`, `bubbleAt`). Node budget 2 per bubble.

- 01b6e7f: Batch 3 (expressive) — `CitySkyline` (`./city-skyline`), static + `/interactive` entries:

  - `CitySkyline` — how groups compare on size and how activated each is, two variables in one row. Building **height**
    is the primary, zero-anchored, high-precision channel (like a MiniBar); the **lit-window fraction** is a secondary
    low-precision channel ("mostly lit / half lit / dark", not a number). Windows are a fixed 2 columns, filled
    bottom-up, quantized to the window count. Omit `lit` everywhere → a plain bar row. NO roofline/antenna/width
    variation — width, roof, and ground are constants (earn every mark). The secondary channel drops out before the
    primary: a tower too short for a window row is solid, and its `lit` still shows in the summary and on hover.
    `labels`, `ground`, `label="value"`. The interactive entry roves buildings with ←/→, announcing each as "Platform:
    46; 70% lit."

  New `EN_SKYLINE` summary module (`citySkyline`, `citySkylineAt`, `citySkylineAtLit`). Node budget 2 per building + 1
  (merged windows path per building).

- 01b6e7f: Batch 3 (expressive, motion) — `CometTrail` (`./comet-trail`), static + `/interactive` entries:

  - `CometTrail` — where is the value now, and where has it just been? The static frame is a decaying dot-sparkline with
    zero JS: a fading trail of recent points + a bright head dot at the current value + the now-value numeral. The
    interactive entry eases the head to each new value (WAAPI transform, ~220 ms) and decays the old head into the trail
    — motion only on data change, no idle loop. `trail` (points kept visible, default 12, cap 20), `label="last"`
    (default).
  - **Honesty** — opacity encodes AGE only, never value (the y position does value); `trail` length is recency context,
    so changing it never changes the head read. The dot jumps to truth, eased — never interpolated between updates (a
    stalled stream goes still, which is the signal). Reduced motion → instant reposition (the static encoding is already
    complete); off-viewport paused.
  - Arrow-Left steps back through the trail ("3 updates ago: 74."), Arrow-Right returns toward now, each announced
    through a polite live region.

  New `EN_COMET_TRAIL` summary module (`cometTrail` / `cometTrailNow` / `cometTrailAt` + `cometTrends` trend words).
  Node budget ≤ trail + 2.

- 01b6e7f: Batch 3 (expressive) — `Constellation` (`./constellation`), static + `/interactive` entries:

  - `Constellation` — when the rare events happened, and how big. Each event is a dot placed by time (x) and value (y);
    an optional magnitude drives an **area-true** dot size (`r ∝ √m`). A hairline chronology line connects the events in
    time order. Built for _rare_ events (a dozen or fewer); dense streams steer to `Seismogram` / `EventTimeline`.
    `connect` (default `true`; off for a pure scatter), `label="max"` (numeral beside the largest event), `xFormat`
    (formats time for the summary — e.g. a month name), `domain` / `xDomain`.
  - **Honesty** — dot size is area-true, a deliberately low-precision channel, so the number lives in the summary and
    the hover readout, never in a size you must measure. When no event carries a value, the vertical position is
    **deterministic seeded jitter that encodes nothing** (SSR/hydration-stable via `core/jitter`); the connector's slope
    is then meaningless and the summary never reads vertical position. Time is sacred — the x position is never
    jittered, so simultaneous events share an x.
  - The interactive entry steps through the events chronologically (←/→), announcing each event's time, value, and
    magnitude through a polite live region, with a matching hover readout and a focus ring on the active event.

  New `EN_CONSTELLATION` summary module (`constellation` / `constellationOne` / `constellationAt`). Node budget n+1.

- 01b6e7f: Batch 3 (expressive) — `DicePips` (`./dice-pips`), static + `/interactive` entries:

  - `DicePips` — a small count or severity read instantly as a canonical die face, subitized rather than counted. Only
    the real 1–6 pip patterns exist; `0` is an empty face (zero, not missing), and any value `> 6` renders the exact
    numeral in the face instead of inventing a seven-pip layout — the documented honesty fallback. `face={false}` drops
    the outline for dense table columns. The interactive entry cross-fades the pip set on change and announces the new
    face through a polite region; the pips are one value, so there is no cursor to move.

  New `EN_DICE` summary module (`dicePips`, `dicePipsOver`). Node budget ≤ 7 (face + up to six pips).

- 01b6e7f: Batch 3 (expressive) — `FatDigits` (`./fat-digits`), static + `/interactive` entries:

  - `FatDigits` — the numeral is the exact value; font _weight_ is a redundant, preattentive tier (5 or 3 ordinal steps
    mapped from `domain`) so big numbers pop as you scan a dense column. Weight is never the primary read — it is
    ordinal and coarse, and the number is right there. `encode="value"` weights the whole numeral; `encode="digit"`
    weights each digit by its own magnitude. `tiers={3|5}`. Always pass a `domain` (a lone number renders at the middle
    weight, documented). The interactive entry eases the weight to its new tier on variable fonts (snaps otherwise) with
    no layout shift, and announces value + tier through a polite region.

  New `EN_FAT` summary module (`fatDigits`, `fatDigitsPlain`) + one motion-layer CSS rule for the weight transition
  (tspans are inside `.mc-root`, so the reduced-motion block gates it). **Deviation from FatFonts:** the source encodes
  magnitude as glyph ink _area_ via a custom font; shipping a font would break zero-dep (non-negotiable #1), so we map
  to discrete `font-weight` tiers on the inherited font — ordinal, never continuous; the numeral is always exact. Static
  budget 1.6 kB (the cached `makeFormatter` for grouped numerals is needed) — above the 1.5 kB Delta-class target but
  well under the 3 kB hard cap; logged for the batch gate.

- 01b6e7f: Batch 3 (expressive) — `FillWord` (`./fill-word`), static + `/interactive` entries:

  - `FillWord` — the label IS the bar: a muted word overlaid with an accent copy of itself, clipped (CSS
    `clip-path: inset()` — no `<clipPath>` element, so no generated id) to the value fraction of the word's OWN inked
    extent, so 50% visually bisects the word and the fill is never of a hidden wider track. Glyph extent is estimated
    deterministically (0.62 em/char) and pinned with `textLength`
    - `lengthAdjust`, so containment is provable server-side without measuring text. `mode="fill"|"drain"` (drain
      empties from the left for a remaining-time / TTL story), `label="value"` appends the percent. The interactive
      entry glides the ink edge with a reduced-motion-gated clip-path transition and announces changes through a polite
      region, throttled to ≥1 s.

  New `EN_FILL_WORD` summary module (`fillWord`, `fillWordRemaining`) + one motion-layer CSS rule for the clip-path
  transition (the accent copy is inside `.mc-root`, so the existing reduced-motion block gates it). Node budget 2 (+1
  numeral).

- 01b6e7f: Batch 3 (expressive) — `GardenGrid` (`./garden-grid`), static + `/interactive` entries:

  - `GardenGrid` — ActivityGrid's grayscale sibling: it encodes a calendar-shaped activity rhythm as quantized dot
    **area** (single ink) instead of color, so it survives print and monochrome. The radius is √-quantized
    (`r = rMax·√(k/S)`) so perceived area steps evenly — a linear radius map would exaggerate the highs quadratically. A
    zero cell is a hairline **ring** (present, quiet); a `null` cell is nothing (missing ≠ zero). `rows` (default 7; `1`
    = strip), `steps={3|5}`, `empty="ring"|"blank"`. The interactive entry walks the grid in 2-D with the arrow keys (or
    hover), announcing each cell's ordinal **step** — "3 of 12: 8, step 2 of 5." — never a false-precise value.

  New `EN_GARDEN` summary module (`gardenGrid`, `gardenCell`). Node budget 1 per cell (cap 400, dev-warned).

- 01b6e7f: Batch 3 (expressive, motion) — `HeartbeatBlip` (`./heartbeat-blip`), static + `/interactive` entries:

  - `HeartbeatBlip` — is it alive, and how busy? A baseline with an ECG-style spike at each event across the recent
    window (x = how long ago). The static frame shows the spike positions with zero JS; the interactive entry sweeps the
    trace left in real time so the blip frequency IS the event rate. `window` (default 60000 ms), `now` (explicit clock
    — pass from the data layer; the static entry never calls `Date.now()`, so SSR stays deterministic), `label="count"`.
  - **Honesty (the load-bearing rule)** — every spike is ONE real event; nothing is synthesized on a timer. An empty
    window → a flat baseline that IS the down signal (shape, never color), with a "no events" state distinct from
    no-data. Events after `now` are clamped (clock skew); events older than the window drop.
  - **Reduced-motion + viewport gating** — the sweep pauses off-screen (shared observer) and never runs under
    `prefers-reduced-motion` (the static strip re-renders on each data change instead — same information). A new event
    blips the endpoint once (WAAPI scale) and announces through a polite live region; there is no per-spike navigation
    (spikes are transient — the summary is the record).

  New `EN_HEARTBEAT` summary module (`heartbeat` / `heartbeatFlat` + translatable `heartbeatWindow` / `heartbeatAgo`
  duration helpers). Node budget 3.

- 01b6e7f: Batch 3 (expressive) — `Honeycomb` (`./honeycomb`), static + `/interactive` entries:

  - `Honeycomb` — how many of the available slots are taken, as filled cells in an area-filling hex grid. The unit is
    the cell, so the count is genuinely countable (total ≤ 60 — above that unit counting stops being countable and the
    chart steers to `Progress`; refusing is the feature). Pointy-top hexes, odd-row offset, near- square by default,
    filled row-major from the top-left so occupancy reads as a sweep. The whole grid is exactly **two `<path>` nodes**
    (filled + empty) regardless of total. `total` (capacity), `rows` (number or `auto`; `1` = strip),
    `empty="outline"|"dim"`. A value past the total fills every cell but the accessible name still states the true
    number — occupancy is never silently clipped. The interactive entry announces the count on change and reveals
    value/total on hover; cells are anonymous units, so there is no per-cell cursor.

  New `EN_HONEYCOMB` summary module (`honeycomb`). Own hex math (`hexPath` + axial→pixel), chart-local. Node budget 2.

- 01b6e7f: Batch 3 (expressive) — `Hourglass` (`./hourglass`), static + `/interactive` entries:

  - `Hourglass` — how much time is gone AND how much remains, the two-sided story a progress bar can't tell. Sand fills
    the top chamber (remaining) and the bottom (elapsed), both **area-true**: a naive linear-height fill in a triangular
    bulb would overstate early progress by up to 2×, so the geometry uses closed forms (top: remaining `r` fills from
    the apex to `H·√r`; bottom: elapsed `e` fills from the base to `H·(1−√(1−e))`) — sand areas are exactly proportional
    (lie factor 1). `value` is the elapsed fraction (same polarity as `Progress`). A thin neck stream is a binary
    "running" state mark, rendered only while `0 < value < 1` (finished and not-started are shape-distinct). `stream`
    toggle, `label="remaining"|"elapsed"`. The interactive entry cross-fades the sand levels and announces only at
    documented thresholds (50/90/100%).

  New `EN_HOURGLASS` summary module (`hourglass`). Node budget 4. No `makeFormatter` (percents computed inline).

- 01b6e7f: Batch 3 (expressive) — `MoonPhase` (`./moon-phase`), static + `/interactive` entries:

  - `MoonPhase` — the illuminated area of a disc encodes a 0–1 fraction, area-true and readable across cultures. The lit
    **area equals the value exactly** via a closed-form terminator (a semi-ellipse with `rx = r·|2f−1|`; lit area =
    right semicircle ± semi-ellipse = `f·πr²`), never the phase-angle approximation that under-lights mid-cycle.
    `mode="progress"` is monotonic (0 new → 0.5 half → 1 full — the sprint/ quota story); `mode="cycle"` maps the real
    lunar sequence (0 new → 0.5 full → 1 new, waxing then waning) — a data-semantic switch, never a preset. Waxing
    lights from the right. The interactive entry cross-fades the lit region on change (an opacity swap, never a `d:`
    path interpolation — no Safari), reveals the percent on hover/focus, and announces through a polite region.

  New `EN_MOON` summary module (`moonPhase`, `moonPhaseCycle`). Node budget 3 (disc + lit region + outline). No
  `makeFormatter` — the percent is computed inline.

- 01b6e7f: Batch 3 (expressive) — `MusicStaff` (`./music-staff`), static + `/interactive` entries:

  - `MusicStaff` — the shape of a short series read as a melody: each value is a note, its **pitch** (vertical position
    on a five-line staff, quantized to line/space positions) is the value, and left-to-right is time. Pitch is the ONLY
    channel — no clefs, stems, beams, or bar lines (every other notation convention would be decoration).
    `range="ledger"` (default, ±2 ledger positions with hairline ticks) or `range="staff"` (clamp on-staff for dense
    cells); `label="last"` prints the final value. Two adjacent equal values are spaced along the time axis, never
    dodged vertically (that would change pitch = the data). The interactive entry steps notes with ←/→.

  Reuses `describeSeries` verbatim for the accessible name (same S1 pipeline as Sparkline — no new summary template).
  Static budget 2.32 kB (the describeSeries / seriesStats machinery) — above the spec's 2 kB target, under the 3 kB hard
  cap; logged. Node budget n + 2.

- 01b6e7f: Batch 3 (expressive, motion) — `OrbitStatus` (`./orbit-status`), static + `/interactive` entries. **Completes
  the 22-chart Batch 3 (expressive) catalog.**

  - `OrbitStatus` — how slow and how busy is this dependency right now? A service dot with an orbit whose RADIUS =
    latency and whose DASH DENSITY = call rate (quantized to 5 steps, "denser dashes = more calls") + a satellite. The
    static frame carries BOTH variables with zero JS; the interactive entry mirrors the rate as the satellite's angular
    SPEED (the same 5 steps, so static and motion decode identically) — **motion IS the encoding** (idle-loop exception,
    loop rate = the datum). `latencyDomain` / `rateDomain` (insisted on — a lone radius is meaningless), `alert`
    (latency threshold: satellite doubles + summary flags), `label="latency"` (ms numeral escape hatch).
  - **Honesty** — both channels are quantized 5-step ordinals; radius and speed come from the same domains in both
    frames (no drift). The satellite's angular POSITION encodes nothing — only its speed does (documented). `rate` 0 → a
    solid, dash-free orbit; unknown latency/rate → gray, no satellite, and no spin (an unknown dependency must not look
    healthy). The alert state is doubled by the satellite size + the summary, never color-alone.
  - Reduced-motion → the static frame (dash density already carries rate); off-viewport paused (shared observer); the
    live region announces threshold crossings only.

  New `EN_ORBIT_STATUS` summary module (`orbitStatus` / `orbitAlert` / `orbitUnknown`, units in-template). Built on
  `core/arc` (`evenDashes` / `polarPoint`). Node budget 3.

- 01b6e7f: Batch 3 (expressive) — `PolarClock` (`./polar-clock`), static + `/interactive` entries:

  - `PolarClock` — the shape of a day or week cycle: when is it busy? Each value in a cyclic series is a radial bar at
    its fixed cycle angle, growing outward from an inner baseline (length ∝ value). 0 sits at 12 o'clock and the cycle
    runs clockwise. Works for any n (24 hourly, 7 daily, or arbitrary). `now` accents the current segment (position +
    color, never color alone), `start` rotates which index sits at 12 o'clock, `labels` adds hairline cardinal ticks,
    `label="max"` prints the peak value in a gutter, `formatSegment` labels segments (hour formatting for n=24, weekday
    names for n=7).
  - **`mode="opacity"`** switches the channel to fixed-length sectors whose 5-step fill carries the value — a radial
    `ActivityGrid` for very small sizes — a deliberate, documented change of encoding.
  - **Honesty** — the channel is radial LENGTH from the inner baseline, never sector area; a nonzero inner radius curbs
    the outer-area distortion and the docs ask you to compare lengths, not wedges. Bars are always zero-anchored; a
    `null` segment leaves a gap (missing ≠ zero).
  - The interactive entry maps the cursor angle to a segment (lifting it to the accent), arrows through segments
    circularly, and announces each segment's label and value through a polite live region with a matching hover readout.

  New `EN_POLAR_CLOCK` summary module (`polarClock` / `polarClockFlat` / `polarClockAt` + `weekdays` i18n array). Built
  on `core/arc` (`annulusSector`). Node budget 3.

- 01b6e7f: Batch 3 (expressive) — `SpiralYear` (`./spiral-year`), static + `/interactive` entries:

  - `SpiralYear` — how did the year breathe? A calendar series wound onto an Archimedean spiral: angle = position in the
    year (Jan at 12 o'clock, clockwise), each turn outward = the next year. The value is a 5-step (or 3-step) opacity —
    an ordinal channel — so this is a PATTERN instrument, and the docs steer exact reads to `ActivityGrid`/`HeatStrip`.
    `cadence` (day/week, inferred from length), `startDate` (anchors index 0 to a calendar angle), `steps={3|5}`,
    `monthTicks` (12 faint radial ticks, default on), `mark="dot"|"arc"`.
  - **Honesty** — the spiral RADIUS encodes time only, never value; an outer mark is a later date, not a bigger number.
    Opacity is 5-step-quantized and ordinal. A `null` leaves a gap in the spiral (missing ≠ a step-one mark). Marks are
    grouped by opacity step into ≤ `steps` merged `<path>` nodes, so the node count is O(steps), not O(days).
  - The interactive entry finds the nearest mark by 2-D distance, arrows along the spiral chronologically, and announces
    each period and value through a polite live region with a matching hover readout.

  New `EN_SPIRAL_YEAR` summary module (`spiralYear` / `spiralYearAt`). Built on `core/arc` (arc marks) +
  `core/calendar-grid` (`dayOfYear`, `monthStartDays`). Node budget ≤ 7.

- 01b6e7f: Batch 3 (expressive) — `SproutRow` (`./sprout-row`), static + `/interactive` entries:

  - `SproutRow` — how mature or healthy each item in a small set is, as an ordinal growth-stage glyph (seed → sprout →
    leaf → bloom). Glyph height is **strictly monotonic** with stage, so taller always reads as further along and the
    ordering survives without the key; the four stages are discrete with no interpolated half-stages (a growth metaphor
    must not fake continuity). Each item is one filled path (thin stem + leaves/head), scaled to the usable height. A
    `null` value is a real gap — it draws only the soil tick, distinct from a seed. `labels` (category labels under the
    slots) and `label="value"` (stage number above each glyph). The interactive entry roves items with ←/→ (or hover),
    announcing each as "Acme: bloom, stage 4 of 4." with a focus ring.

  New `EN_SPROUT` summary module (`sproutRow`, `sproutStage`, `sproutStageNames`, `sproutEmpty` — the four stage names
  carry the i18n contract). Node budget n + 1.

- 01b6e7f: Batch 3 (expressive) — `TallyMarks` (`./tally-marks`), static + `/interactive` entries:

  - `TallyMarks` — counts the way a human counts: four-and-strike clusters of five, then the remainder, all in ONE
    merged stroke path (node budget 2 with the overflow numeral). The count reads back exactly up to `max`; past it the
    marks stop growing and a `+N` numeral tells the truth, so a cell never blows out its width — marks are never resized
    to fit. `pen="ruled" | "drawn"` (seeded, SSR-stable jitter for the editorial voice — perturbs stroke rendering only,
    never the count) and `overflow="numeral" | "clamp"` (clamp drops the numeral; the accessible name still carries the
    true count). The interactive entry announces the new total through a polite region and draws newly added marks in
    with a brief, reduced-motion-gated stroke-dashoffset sweep; a count has no sub-parts, so focus reads the summary and
    there is no cursor to move.

  New `EN_TALLY` summary module (`tally`). Naming note: the spec named the pen variant `style`, but every chart already
  exposes `style?: CSSProperties`; the knob ships as `pen` to keep that passthrough intact.

- 01b6e7f: Batch 3 (expressive) — `Thermometer` (`./thermometer`), static + `/interactive` entries:

  - `Thermometer` — where a value sits on a calibrated ticked tube, and how close to a goal. The fill anchors at
    `domain[0]` (never re-zeroed, never log — the ticks calibrate the read, which is what buys the high precision); the
    fill rect width equals the tube inner width so no clipPath/id is needed. An optional `target` draws a line across
    the tube (distinct shape from the side ticks, never color-alone). The bulb is instrument chrome (always full), never
    data. `orientation="vertical" |"horizontal"`, `bulb`, `ticks` (count or explicit values), `label="value"`, `domain`
    (default `[0,100]` — a stated range, never auto-fit). A value beyond the domain clamps the fill but the accessible
    name reports the true number. The interactive entry reveals the value on hover/focus and glides the fill with a
    reduced-motion-gated transition.

  New `EN_THERMOMETER` module (`thermometer`, `thermometerTarget`) + a fill-transition CSS rule. Static 2.22 kB (needs
  `makeFormatter` + `scaleLinear`) — above the spec's 2 kB target, well under the 3 kB hard cap; logged for the batch
  gate.

- 01b6e7f: Batch 3 (expressive) — `TreeRings` (`./tree-rings`), static + `/interactive` entries:

  - `TreeRings` — how growth accumulated period over period, like the rings of a tree: oldest at the centre, each new
    period adds a ring outward whose **thickness** is that period's value. The channel is radial thickness, NOT area
    (equal thickness at a larger radius spans more area — the ring illusion; the docs say "compare thicknesses"). No
    minimum visual thickness — a near-zero period looks near-zero, and a zero-value period collapses its boundaries.
    `accent="last"|"none"|index` emphasizes a boundary (1.5× weight + accent color, never color alone); `total` scales
    the disc to Σdata/total of the radius (the cohort-age story); `rings="stroke"|"fill"`; `label="last"`. The
    interactive entry steps rings from the centre out with ←/→ (radial pointer lookup).

  New `EN_TREE` summary module (`treeRings`, `treeRingAt`). The full-annulus path is inlined (evenodd fill) rather than
  importing `core/arc`, keeping the static entry at 1.78 kB. **Naming note:** the spec's `style` render variant collides
  with the universal `style?: CSSProperties`, so it ships as `rings`. Node budget n + 1.
