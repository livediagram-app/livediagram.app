# Model engine

How [Model pages](../model-pages.md) are built.

## `@livedesign/model-engine`

`livedesign/packages/model-engine`, three entry points:

| Entry      | Holds                                                                                                                                                                                                                                                                                                                             | Loaded by                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `.`        | `model.ts` (types, limits, palette, plates), `parse.ts` (defensive reads: `parsePart`, `parseModel`, `modelsOf`), `geometry.ts` (one turn convention), `edits.ts` (every 3D tool's edit, pure), `ops.ts` (`ModelOp`, `diffModel`, `applyModelOps`, `parseModelOps`, frames), `outline.ts` (SVG path data to unit-square outlines) | `@livedesign/design`, the api, the room, the editor |
| `./build`  | `loadKernel` (manifold-3d's WASM, once), `shapeSolid`, `ModelBuilder` (caches each part's solid by shape and each unit's mesh by its parts, so an edit rebuilds only what changed; `dispose` frees the WASM objects)                                                                                                              | the editor's 3D code only (deferred)                |
| `./export` | `exportStl`, `export3mf` (the package's three files, zipped by the caller), `printedFloor`, `paintCode`                                                                                                                                                                                                                           | the editor's 3D code only (deferred)                |

### Conventions

- Millimetres, Z up, the plate's top at z = 0, its centre at the origin.
- A part's `size` is its box before it is turned; `at` its centre on X and Y and its bottom on Z, before it is turned.
- A part's shape is built about its own centre, turned by `turnMatrix(turn)` = Rz · Ry · Rx (about X, then Y, then Z,
  fixed axes), then moved to `partCentre`. `partMatrix` gives the column-major 4 x 4 both manifold and three take; the
  viewport sets `Euler(x, y, z, 'ZYX')`, the same rotation.
- Every edit returns the same model object when nothing changed, so the editor commits nothing.
- Mirror: a part whose shape is its own mirror under a local reflection F (`selfMirrors`) turns by M · R · F, the
  smallest of those turns; an extrusion turns by M · R · Fy and its outline is reflected across its own Y, and a
  text part toggles `flip` so a later change of its words or face is drawn mirrored too.

### Building

- Each part's solid is `shape.transform(partMatrix).asOriginal()`, so its original id names it through booleans.
- A unit is a group (`Part.group`) or a part alone. A group with a solid: `difference(union(solids), union(holes))`;
  a part alone, or a group of holes only: its parts' solids composed, flagged `hole` when every part is one.
- `meshOf` calculates normals (35° sharp edges) and maps each triangle run's original id back to its part
  (`BuiltMesh.triPart`): the viewport colours and picks by it, and 3MF paints by it.
- Measured: a 50-part group (10 holes) builds cold in 80 ms in node (`build.test.ts` keeps it under 2 s on CI).

### Exports

- STL: binary, every printed unit (not a lone hole) as one mesh.
- 3MF: one `<object>` per printed unit, each triangle's colour a `basematerials` entry (`p1`) and, when the model has
  more than one colour, Bambu Studio's and PrusaSlicer's painted extruder (`paint_color`, `paintCode`), the colours
  numbered by first appearance.
