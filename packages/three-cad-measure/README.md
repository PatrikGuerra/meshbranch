# three-cad-measure

CAD-style measuring for [three.js](https://threejs.org): snap to vertices, midpoints, centers, edges (lines, arcs, circles) and faces (planes, cylinders), then get minimum, maximum and center distances, perpendicular distance and angle between two picks.

It powers the Measure tool of [MeshBranch](https://github.com/PatrikGuerra/meshbranch).

## Install

```sh
npm install three-cad-measure three three-mesh-bvh
```

`three` (>= 0.160) and `three-mesh-bvh` (>= 0.9) are peer dependencies.

## Use

```ts
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { MeasureTool } from 'three-cad-measure';

// The package does not patch three.js. Switch on three-mesh-bvh yourself for fast picking:
THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
meshes.forEach(m => m.geometry.computeBoundsTree());

const tool = new MeasureTool({
  scene,                           // lines, markers and highlights are added here
  camera,                          // a camera, or () => camera if it can change
  domElement: renderer.domElement,
  meshes: () => meshes,            // what can be measured
});
tool.enabled = true;               // crosshair cursor, pointer events
tool.addEventListener('change', e => console.table(e.state.rows)); // { label, value, approx, delta, from, to }

renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
  tool.render();                   // HTML value labels, after the WebGL frame
});
```

Click picks A, then B. Shift+click replaces B, clicking a pick again removes it, clicking empty space clears both. Hold Alt to turn snapping off.

### Options

| Option | Default | What it does |
|---|---|---|
| `faceSources` | `[estimatedFaces]` | How triangles are grouped into faces. Put exact faces first, e.g. `[faceRanges(m => m.userData.brepFaces), estimatedFaces]` for STEP data (triangle ranges per B-rep face). |
| `ink` | `0x111827` | Color of dashed lines and value markers. Change later with `setInk()`. |
| `requestRender` | none | Called when the overlay changes, for apps that render on demand. |
| `labelParent` | parent of `domElement` | Where the HTML labels go. It should be positioned (`position: relative`). |

### Methods

`setFocus(rowIndex | null)` highlights one row in the scene, `clear()`, `set(a, b)`, `refresh()` after the meshes change, `dispose()`.

Pure functions for your own UI or tests: `buildTopology(meshes, diagonal, faceSources?)` and `measure(a, b)`.

### Styling labels

Value labels use the class `m-label`, and the A/B tags use `m-tag`. Style them in your CSS (see `examples/basic.html`).

## Example

```sh
npm run build
python -m http.server 8080 --bind 127.0.0.1
```

Then open http://127.0.0.1:8080/examples/basic.html.

License: MIT
