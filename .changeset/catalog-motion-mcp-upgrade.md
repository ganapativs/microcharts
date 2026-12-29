---
"@microcharts/react": minor
"@microcharts/mcp": minor
---

Catalog, motion, accessibility, MCP, and docs polish pass.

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
