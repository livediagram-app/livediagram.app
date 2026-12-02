# Model engine

How [Model pages](../model-pages.md) are built.

## `@livedesign/model-engine`

`livedesign/packages/model-engine`, three entry points:

| Entry      | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Loaded by                                           |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `.`        | `model.ts` (types, limits, palette, plates), `parse.ts` (defensive reads: `parsePart`, `parseModel`, `modelsOf`), `geometry.ts` (one turn convention), `edits.ts` (every 3D tool's edit, pure), `ops.ts` (`ModelOp`, `diffModel`, `applyModelOps`, `parseModelOps`, frames), `outline.ts` (SVG path data to unit-square outlines), `mesh.ts` (an imported model's stored format: `encodeMesh`, `decodeMesh`, `weld`, `fitMesh`, `modelBlobIdsOf`), `import.ts` (`readMeshFile`: STL, OBJ, 3MF) | `@livedesign/design`, the api, the room, the editor |
| `./build`  | `loadKernel` (manifold-3d's WASM, once), `shapeSolid`, `ModelBuilder` (caches each part's solid by shape and each unit's mesh by its parts, so an edit rebuilds only what changed; `dispose` frees the WASM objects)                                                                                                                                                                                                                                                                           | the editor's 3D code only (deferred)                |
| `./export` | `exportStl`, `export3mf` (the package's three files, zipped by the caller), `printedFloor`                                                                                                                                                                                                                                                                                                                                                                                                     | the editor's 3D code only (deferred)                |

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
- An imported model (`shape: 'mesh'`) builds from its stored triangles, handed to the builder by id (`setMesh`), merged
  and made a manifold, then scaled to the part's size; a part whose triangles have not arrived builds nothing yet.
  `isSolid` is the import's check that they close round a solid.
- Measured: a 50-part group (10 holes) builds cold in 80 ms in node (`build.test.ts` keeps it under 2 s on CI).

### Importing

- `readMeshFile` reads raw triangles in millimetres: a binary STL (its length checked against its count) or a text
  one; an OBJ's `v` and `f` lines, polygons fanned, negative indices counted back; a 3MF's zip read from its central
  directory (stored or deflated entries, through `DecompressionStream`, so no zip library), every `.model` file its
  build items reach, components flattened through their transforms, the model's `unit` honoured, each build item a mesh
  of its own. Every count is checked against the bytes, every index against the vertices, and the triangles capped
  (`MESH_MAX_TRIANGLES`, 300,000) as they are read.
- `weld` makes corners at the same point (to 0.001 mm) one vertex and drops degenerate triangles; `fitMesh` moves it to
  the unit box about the origin and returns the size and centre that put it back.
- Stored as `LDMESH1\n`, the vertex and triangle counts, then f32 vertices and u32 triangles, little-endian: 24 bytes a
  triangle at most, so the cap stays under the blob store's 10 MB a blob.

### Exports

- STL: binary, every printed unit (not a lone hole) as one mesh.
- 3MF: one `<object>` per printed unit, each triangle's colour (`p1`) an entry of one materials-extension colour group
  (`m:colorgroup`), the colours numbered by first appearance and named in the model's Description. Checked in Bambu
  Studio 2.9: a colour group opens its colour import (Simplify Colors, then Filament Matching) with every colour;
  base materials and painted extruders (`paint_color`) came in as one default filament.
