# three-cad-measure

CAD-style measuring for [three.js](https://threejs.org). Point at a model and the cursor snaps to vertices, midpoints, centers, edges and faces. Pick one thing to read its size, or two things to get the distance between them.

It is the Measure tool of [MeshBranch](https://github.com/PatrikGuerra/meshbranch), taken out as a standalone package.

[Português](README.pt-BR.md)

- [Features](#features)
- [Install](#install)
- [Quick start](#quick-start)
- [Setup in detail](#setup-in-detail)
- [Using it](#using-it)
- [What it measures](#what-it-measures)
- [Faces: estimated or exact (STEP)](#faces-estimated-or-exact-step)
- [API](#api)
- [Recipes](#recipes)
- [Example](#example)
- [Limitations](#limitations)
- [Development](#development)

## Features

- **Snap** to vertices, edge midpoints, circle centers, edges (line, arc, circle, curve) and faces (plane, cylinder, other).
- **Snap priority** like CAD tools: vertex, then midpoint or center, then edge, then face. Hidden points are skipped.
- **Two picks** give minimum, maximum and center distance, plus perpendicular distance, axis distance and angle when they apply.
- **One pick** gives its size: coordinates, length, radius, diameter, area, normal, axis.
- **Overlay** in the scene: highlight of A and B, dashed lines for each distance, HTML value labels.
- **Works on any mesh** (STL, OBJ, glTF, ...). Faces are found from the triangles. Exact faces from a STEP reader can be plugged in.
- **No UI framework.** The tool emits data (`rows`). Your app draws its own panel.
- Perspective and orthographic cameras, mouse and touch.

## Install

```sh
npm install three-cad-measure three three-mesh-bvh
```

| Peer dependency | Version | Why |
|---|---|---|
| `three` | >= 0.160 | the 3D engine (also uses `three/addons` `CSS2DRenderer`) |
| `three-mesh-bvh` | >= 0.9 | fast raycasts; without it, picking on large models is slow |

The package is an ES module with TypeScript types.

## Quick start

```ts
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { MeasureTool } from 'three-cad-measure';

// 1. Switch on three-mesh-bvh (once, at startup).
THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

// 2. Build a BVH for each mesh you want to measure.
meshes.forEach(m => m.geometry.computeBoundsTree());

// 3. Create the tool.
const tool = new MeasureTool({
  scene,
  camera,
  domElement: renderer.domElement,
  meshes: () => meshes,
});
tool.enabled = true;

// 4. Show the results.
tool.addEventListener('change', e => {
  console.table(e.state.rows.map(r => ({ label: r.label, value: r.value })));
});

// 5. Draw the value labels after each frame.
renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
  tool.render();
});
```

## Setup in detail

### 1. three-mesh-bvh

The package does **not** change three.js prototypes. Your app does it, once (step 1 above). Then call `geometry.computeBoundsTree()` on every mesh that can be measured, after it is loaded.

If a mesh has no BVH, the tool still works, but slower. It warns once in the console:
`three-cad-measure: three-mesh-bvh is not on for every mesh; picking will be slow.`

> **Using exact STEP faces (`faceRanges`)?** Build the BVH with `computeBoundsTree({ indirect: true })`. The default BVH reorders the triangle index, and the face ranges point at triangles by their order.

### 2. Render loop

The overlay (highlights, lines, markers) is made of normal three.js objects inside `scene`, so your `renderer.render()` draws it. The value labels are HTML, drawn by `tool.render()`. Call it **after** `renderer.render()`, every frame you render.

If your app renders **on demand** (only when something changed), pass `requestRender`. The tool calls it whenever the overlay changes:

```ts
let dirty = true;
const tool = new MeasureTool({ /* ... */, requestRender: () => { dirty = true; } });
renderer.setAnimationLoop(() => {
  if (!dirty) return;
  dirty = false;
  renderer.render(scene, camera);
  tool.render();
});
```

### 3. Labels

Labels are placed in a layer on top of the canvas. By default the layer goes into the canvas's parent element, so that element must be positioned:

```css
.viewer { position: relative; }  /* the element that holds the canvas */
```

Pass `labelParent` to put the layer somewhere else. The layer ignores the mouse (`pointer-events: none`), so clicks still reach the canvas.

The package ships **no CSS**. Style the two label classes yourself:

| Class | What it is |
|---|---|
| `m-label` | a measured value on the scene, for example `41.39 mm` |
| `m-tag` | the `A` / `B` tag next to each pick |

```css
.m-label { font: 600 11.5px/1 ui-monospace, monospace; padding: 4px 7px; border-radius: 6px;
           background: #111827; color: #fff; white-space: nowrap; }
.m-tag   { font: 700 10px/1 system-ui, sans-serif; padding: 3px 5px; border-radius: 5px;
           background: #fff; color: #111827; border: 1px solid #9ca3af; transform: translate(10px, -12px); }
```

### 4. Camera controls

The tool only treats a **click** (pointer moved less than 4 px) as a pick. A drag is left alone, so `OrbitControls` and similar keep working at the same time. While the mouse button is held, hover snapping pauses.

If your app also selects objects on click, turn that off while measuring (see [Recipes](#recipes)).

## Using it

| Action | Result |
|---|---|
| Move the pointer | snaps and highlights what is under it |
| Click | picks **A**; the next click picks **B** |
| Click a third thing | starts again with a new **A** |
| Shift + click | replaces **B** |
| Click A or B again | removes that pick |
| Click empty space | clears both picks |
| Hold Alt | turns snapping off (picks the face under the cursor) |

On touch screens the snap radius is twice as large.

## What it measures

All values are in **model units, shown as mm**. If your model is in meters, scale it (see [Limitations](#limitations)).

### One pick

| Pick | Rows |
|---|---|
| Vertex, midpoint, center | `X`, `Y`, `Z` |
| Straight edge | `Length` |
| Arc or circle | `Radius`, `Diameter`, `Length`, `Center` |
| Other curve | `Length` (approximate) |
| Plane | `Area`, `Normal` |
| Cylinder | `Area`, `Radius`, `Diameter`, `Axis` |
| Other face | `Area` (approximate) |

### Two picks

| Row | When | What |
|---|---|---|
| `Distance` | two points | straight distance |
| `Minimum` | always (if not two points) | shortest distance between A and B |
| `Maximum` | always (if not two points) | longest distance between A and B |
| `Center` | always (if not two points) | distance between their centers |
| `Perpendicular` | a plane with a point, or with a parallel edge/plane | distance along the plane's normal |
| `Axis distance` | two parallel axes (holes, pins, straight edges) | distance between the axes |
| `Angle` | both have a direction (line, plane, cylinder axis) | angle between them |

Distance rows carry `from`, `to` and `delta` (ΔX, ΔY, ΔZ). The tool draws them as dashed lines.

### Approximate values

A row has `approx: true` when it is measured on the triangles, not on the true shape. For example, the minimum distance to a curved face. Show it to the user (MeshBranch adds a `~`). Rows between points, straight edges and planes are exact.

## Faces: estimated or exact (STEP)

To snap to faces and edges, the tool first splits each mesh into faces. This is done once, on the first hover, and kept until `refresh()`.

**`estimatedFaces`** (the default) finds faces from the triangles alone. Neighbor triangles stay in one face when the crease between them is 20° or less. Flat patches inside a curved region become their own face when they are real (3+ triangles or 10% of the area). This works for STL, OBJ and any mesh.

**`faceRanges(get)`** uses faces you already know. `get(mesh)` returns a flat list `[first, last, first, last, ...]`: the first and last triangle of each face. Return `null`/`undefined` for meshes that have none. This is what STEP readers give.

Pass them in `faceSources`, in order. The first source that has an answer for a mesh wins:

```ts
import { MeasureTool, faceRanges, estimatedFaces } from 'three-cad-measure';

new MeasureTool({
  /* ... */
  faceSources: [faceRanges(m => m.userData.brepFaces), estimatedFaces],
});
```

With [occt-import-js](https://github.com/kovacsv/occt-import-js), each mesh has `brep_faces: { first, last }[]`:

```ts
mesh.userData.brepFaces = Int32Array.from(m.brep_faces.flatMap(f => [f.first, f.last]));
mesh.geometry.computeBoundsTree({ indirect: true }); // keep triangle order
```

You can also write your own source. A `FaceSource` gets the mesh, the triangle count, the welded corner ids (3 per triangle) and the welded positions, and returns a face id per triangle (`Int32Array`), or `null`:

```ts
import type { FaceSource } from 'three-cad-measure';
const byGroup: FaceSource = (mesh, triCount) => {
  const groups = mesh.geometry.groups;
  if (!groups.length) return null;
  const out = new Int32Array(triCount).fill(-1);
  groups.forEach((g, id) => { for (let t = g.start / 3; t < (g.start + g.count) / 3; t++) out[t] = id; });
  return out;
};
```

## API

Everything below is exported from `three-cad-measure`. Anything else is internal and may change.

### `new MeasureTool(options)`

| Option | Type | Default | What it does |
|---|---|---|---|
| `scene` | `THREE.Scene` | required | where highlights, lines and markers are added (in a group named `three-cad-measure`) |
| `camera` | `THREE.Camera \| () => THREE.Camera` | required | use a function if your app switches cameras |
| `domElement` | `HTMLElement` | required | the canvas; pointer events are read from it |
| `meshes` | `THREE.Mesh[] \| () => THREE.Mesh[]` | required | what can be measured; hidden meshes are skipped |
| `faceSources` | `FaceSource[]` | `[estimatedFaces]` | how faces are found; first answer wins |
| `ink` | `number` | `0x111827` | color of dashed lines and value markers |
| `requestRender` | `() => void` | none | called when the overlay changes |
| `labelParent` | `HTMLElement` | parent of `domElement` | where the label layer goes |

Pick colors are fixed: A is teal (`0x0d9488`), B is orange (`0xea580c`).

### Properties

| Member | Type | What it is |
|---|---|---|
| `enabled` | `boolean` | `true` listens to the pointer and shows a crosshair cursor; `false` stops and clears the hover |
| `state` | `MeasureState` | current `a`, `b`, `hover` and `rows` (read only) |
| `host` | `MeasureHost` | the raycast and screen helper the tool uses |
| `picker` | `Picker` | the function that turns a pointer event into a pick; can be replaced |

### Methods

| Method | What it does |
|---|---|
| `render()` | draws the HTML labels; call after `renderer.render()` |
| `set(a, b)` | sets the picks yourself (`Entity \| null`) |
| `clear()` | removes both picks |
| `setFocus(i \| null)` | highlights row `i` in the scene (for example when the user hovers it in your panel) |
| `setInk(color)` | changes the line and marker color (dark theme) |
| `refresh()` | forgets the faces and the picks; call when the meshes change |
| `hover(event \| null)`, `click(event)` | what the pointer handlers call; useful for tests or custom input |
| `topology()` | the faces, edges and vertices of every mesh (built on first use) |
| `dispose()` | removes everything the tool added: events, scene group, label layer |

### Events

| Event | Payload | When |
|---|---|---|
| `change` | `{ state: MeasureState }` | A, B, the rows or the focus changed |

Hover does **not** fire `change`, so your panel does not re-render on every mouse move. Read `tool.state.hover` if you need it.

### Types

```ts
type MeasureState = { a: Entity | null; b: Entity | null; hover: Entity | null; rows: Row[] };

type Row = {
  label: string;                     // 'Minimum', 'Radius', ...
  value: string;                     // formatted, e.g. '41.39 mm', '90.00°'
  approx?: boolean;                  // measured on triangles
  from?: THREE.Vector3;              // ends of the dashed line
  to?: THREE.Vector3;
  delta?: [number, number, number];  // ΔX, ΔY, ΔZ
};

type Entity = Vertex | Edge | Face;   // each has `kind` and the `mesh` it belongs to
type Vertex = { kind: 'vertex'; p: THREE.Vector3; label: 'Vertex' | 'Midpoint' | 'Center'; mesh: THREE.Mesh };
type Edge   = { kind: 'edge'; id: number; points: THREE.Vector3[]; closed: boolean; length: number; shape: EdgeShape; mesh: THREE.Mesh };
type Face   = { kind: 'face'; id: number; tris: Float32Array; area: number; centroid: THREE.Vector3; shape: FaceShape; mesh: THREE.Mesh };

type EdgeShape = { type: 'line'; dir } | { type: 'circle'; center; normal; radius } | { type: 'curve' };
type FaceShape = { type: 'plane'; normal } | { type: 'cylinder'; axis; point; radius } | { type: 'other' };
```

All coordinates are world coordinates.

### Pure functions

For your own UI, a server, or tests, without the tool:

```ts
import { buildTopology, measure } from 'three-cad-measure';

const topo = buildTopology(meshes, diagonal);   // Map<Mesh, { faces, edges, vertices, ... }>
const face = topo.get(mesh)!.faces[0];
const rows = measure(face, null);               // one pick
const rows2 = measure(vertexA, vertexB);        // two picks
```

`diagonal` is the size of the model's bounding box. It sets the tolerances.

### `MeasureHost`

The helper the tool uses to talk to the view: `raycastAt(event)`, `toScreen(point)`, `isVisiblePoint(point, tol)`, `diagonal()`, `meshes()`, `camera`. You only need it to write a custom `Picker`.

### `Picker`

```ts
type Picker = (host: MeasureHost, e: MouseEvent, opts: { snap: boolean; scale: number }) => Entity | null;
```

`snap` is `false` while Alt is held. `scale` is `2` for touch.

## Recipes

### React

```tsx
const [state, setState] = useState<MeasureState | null>(null);
useEffect(() => {
  if (!measuring) return;
  const tool = new MeasureTool({ scene, camera: () => view.camera, domElement: canvas, meshes: () => view.meshes });
  tool.addEventListener('change', e => setState({ ...e.state }));
  tool.enabled = true;
  const off = view.onAfterRender(() => tool.render());
  return () => { off(); tool.dispose(); setState(null); };
}, [measuring]);
```

Copy the state (`{ ...e.state }`) so React sees a new object.

### Dark theme

```ts
tool.setInk(dark ? 0xe7e9ee : 0x111827);
```

### Do not select objects while measuring

The tool does not stop other listeners on the canvas. Skip your own click selection while `tool.enabled` is `true`.

### The model changed

Load the new meshes, build their BVH, then call `tool.refresh()`. If `meshes` is a function, it is read again.

### Highlight a row from your panel

```ts
row.onmouseenter = () => tool.setFocus(i);
row.onmouseleave = () => tool.setFocus(null);
```

### Keep the default picker and add to it

```ts
const pick = tool.picker;
tool.picker = (host, e, o) => (myFilter(e) ? pick(host, e, o) : null);
```

## Example

[`examples/basic.html`](examples/basic.html): a box and a pin, three.js from a CDN, the tool from `dist/`.

```sh
cd packages/three-cad-measure
npm run build
python -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/examples/basic.html and click two faces.

## Limitations

- **Units:** values are shown as `mm`. Scale models in other units before measuring.
- **One tool per page** works best: the overlay shares a small material cache.
- **Fixed snap radii:** 10 px vertex, 8 px midpoint/center, 6 px edge (twice on touch).
- **Fixed pick colors** for A and B.
- **No panel:** the package gives the rows; the table is yours.
- Faces from `estimatedFaces` are a guess. Very coarse meshes can merge or split faces. Use exact faces when you have them.

## Development

The package lives in the MeshBranch repo as an npm workspace. From the repo root:

| Command | What it does |
|---|---|
| `npm test` | runs all tests, including `packages/three-cad-measure/test` |
| `npx tsc --noEmit -p packages/three-cad-measure` | type check; also fails if the package imports anything outside its folder |
| `npm run build -w three-cad-measure` | builds `dist/index.js` and the `.d.ts` files |

The MeshBranch site uses the package from its source (a Vite alias), so changes show up without a build.

## License

[MIT](LICENSE) © Patrik Guerra
