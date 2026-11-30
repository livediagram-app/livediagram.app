# Theme blueprint defaults

One row per default applied where a spec is silent or qualitative.

| #   | Blueprint          | Spec silence                                  | Default applied                                                                                                    |
| --- | ------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| D1  | multicolour-themes | "Each wrapper logs"; which layer owns the log | The four `theme-graph.ts` wrappers log, so live, templates and Markdown import share one fingerprint               |
| D2  | multicolour-themes | Log levels                                    | `console.info` for an apply, `console.warn` for an empty palette, matching the `[tag]` convention in `apps/editor` |
| D3  | multicolour-themes | Where the contrast rule is computed           | A `contrastRatio` helper in `packages/document/src/colors.ts`, beside `hexToRgb` and `isLightColor`                |
| D4  | multicolour-themes | "Without exhausting the call stack"           | An explicit-stack depth-first walk; same result as recursion, because each subtree takes one index                 |
| D6  | multicolour-themes | Branch map reuse in a switch                  | Build once, share for `prev` and `next`; the map depends only on the elements                                      |
| D7  | retired-schemes    | Load-time vs D1 migration                     | Read time at every tab entry point; the next save persists it, and offline tabs and files never reach D1           |
| D8  | retired-schemes    | Log level and fingerprint                     | `console.info('[tab-migrate] retired-scheme', { from, stripped })`, only when something was rewritten              |
| D9  | floor-picker       | "Five on a desktop" columns at narrow widths  | Three columns below `sm`, five from `sm`, so the fifteen tiles make whole rows at both                             |
| D10 | floor-picker       | How the preview stands for the scene's light  | A light gradient from the far edge over the tilted tile, no shading pass                                           |
| D11 | space-settings     | Where the cycle-off slider starts             | The hour the editor sees now (their clock, or Day under Always Daylight), rounded to a quarter hour                |
| D12 | space-settings     | Who wins: Always Daylight or a fixed hour     | Always Daylight, a viewer's own preference; the section tells an editor who has it on                              |
| D13 | space-settings     | Weather tiles' columns                        | Two below `sm`, three from `sm`: five tiles in three rows on a phone and two on a desktop                          |
