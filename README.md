<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo-light.svg" width="88" height="88" alt="MeshBranch logo">
  </picture>
</p>

<h1 align="center">MeshBranch</h1>

<p align="center">
  <b>Browse, inspect and measure the 3D models in any public GitHub repository, right in your browser.</b><br>
  STEP · STL · OBJ — no install, no sign-in, no upload.
</p>

<p align="center">
  <a href="https://patrikguerra.github.io/meshbranch/"><img alt="Live demo" src="https://img.shields.io/badge/live%20demo-open-0f766e?style=flat-square"></a>
  <a href="https://github.com/PatrikGuerra/meshbranch/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/PatrikGuerra/meshbranch/ci.yml?style=flat-square&label=CI"></a>
  <a href="https://github.com/PatrikGuerra/meshbranch/actions/workflows/pages.yml"><img alt="Deploy" src="https://img.shields.io/github/actions/workflow/status/PatrikGuerra/meshbranch/pages.yml?style=flat-square&label=deploy"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/PatrikGuerra/meshbranch?style=flat-square"></a>
  <img alt="Formats" src="https://img.shields.io/badge/formats-STEP%20%7C%20STL%20%7C%20OBJ-2563eb?style=flat-square">
</p>

<p align="center">
  <a href="https://patrikguerra.github.io/meshbranch/">Open MeshBranch</a> ·
  <a href="#features">Features</a> ·
  <a href="#measuring">Measuring</a> ·
  <a href="#links">Links</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#credits">Credits</a> ·
  <a href="README.pt-BR.md">Português</a>
</p>

<p align="center">
  <img src="docs/assets/viewer.png" alt="A STEP assembly open in MeshBranch, with the file tree on the left and the part tree on the right" width="900">
</p>

## Why

GitHub shows STL files, but not STEP assemblies, OBJ groups or the parts inside them. Reviewing a mechanical change usually means downloading the file and opening a CAD program.

MeshBranch opens the file where it already lives. Paste a repository, branch, folder or file link, and the model shows up in the browser with its full part tree.

## Features

| | |
|---|---|
| **CAD and print formats** | STEP/STP assemblies (read with OpenCascade compiled to WebAssembly), STL (binary and ASCII) and OBJ with `.mtl` colors. |
| **Part tree** | Every part and sub-assembly of a STEP file, with search. Show, hide or isolate any part; click a part in 3D to find it in the tree. |
| **Per-part look** | Change the color, transparency (0–90%) and view mode of any part or group; reset to the file's colors in one click. |
| **Measuring** | Distances between vertices, edges and faces, with snapping, like a CAD tool. [More below](#measuring). |
| **Views** | View cube with 26 views, Fit/Iso/Top/Front/Right, perspective or orthographic projection, solid, edges or wireframe, grid. |
| **Repository browser** | File tree of any branch or commit, filtered to 3D files, with search and format filters. |
| **Shareable links** | The address mirrors GitHub's path (`#/owner/repo/blob/<branch>/<file>`), so every view can be shared in a PR or issue. |
| **Private by design** | Runs fully in the browser. Files come straight from GitHub and never leave your machine. |
| **Light on GitHub's limits** | Works without a token. File downloads do not count against the API limit, and files are cached in the browser by content. |
| **Polished** | Light and dark themes, keyboard shortcuts, collapsible panels, reduced-motion support. |

<p align="center">
  <img src="docs/assets/parts.png" alt="A part made blue and see-through, and one sub-assembly hidden, in the dark theme" width="900">
</p>

## Measuring

Press <kbd>M</kbd> or the **Measure** button, then pick up to two items. The cursor snaps to vertices, edge midpoints, circle centers and edges; faces light up under the cursor. Hold <kbd>Alt</kbd> to turn snapping off.

<p align="center">
  <img src="docs/assets/measure.png" alt="Two parallel faces measured: minimum, maximum, center and perpendicular distance, and the angle" width="900">
</p>

| Selection | Measures |
|---|---|
| Vertex | X, Y, Z |
| Straight edge | length |
| Circle or arc | radius, diameter, length, center |
| Face | area; normal (plane); radius, diameter and axis (cylinder) |
| Two items | minimum, maximum and center distance, each with ΔX/ΔY/ΔZ |
| Plane + point, or parallel planes/lines | perpendicular distance |
| Lines, planes, cylinder axes | angle |
| Two parallel holes or pins | distance between axes |

Values that come from the triangle mesh of a curved surface are marked with `≈`. STL and OBJ files have no CAD faces, so MeshBranch estimates them from the triangles and measures them the same way. The design is in [`docs/MEASURE.md`](docs/MEASURE.md).

<p align="center">
  <img src="docs/assets/display.png" alt="Orthographic projection with wireframe display in the dark theme" width="900">
</p>

## Links

Paste any of these on the home page, or put a GitHub link after `#ref=`:

| GitHub | MeshBranch |
|---|---|
| `github.com/owner/repo` | `…/meshbranch/#/owner/repo` |
| `github.com/owner/repo/tree/<branch>/<folder>` | `…/meshbranch/#/owner/repo/tree/<branch>/<folder>` |
| `github.com/owner/repo/blob/<branch>/<file>` | `…/meshbranch/#/owner/repo/blob/<branch>/<file>` |
| any GitHub or `raw.githubusercontent.com` link | `…/meshbranch/#ref=<link>` |

Branch names with slashes (`feature/x`) work. Example: [a STEP assembly](https://patrikguerra.github.io/meshbranch/#/kovacsv/Online3DViewer/blob/master/website/assets/models/as1_pe_203.stp).

## Keyboard

| Key | Action | Key | Action |
|---|---|---|---|
| <kbd>F</kbd> | fit to view | <kbd>E</kbd> | solid with edges |
| <kbd>0</kbd> | isometric | <kbd>W</kbd> | wireframe |
| <kbd>7</kbd> / <kbd>1</kbd> / <kbd>3</kbd> | top / front / right | <kbd>G</kbd> | grid |
| <kbd>5</kbd> | perspective ↔ orthographic | <kbd>M</kbd> | measure |
| <kbd>Esc</kbd> | clear selection or measure | ↑ ↓ <kbd>Space</kbd> | move in a tree, show/hide a part |

## Limits

- Public repositories only. Without a sign-in GitHub allows **60 API requests per hour per IP**; opening a repository costs 1 to 3, file downloads cost none.
- Files stored with Git LFS are not opened yet (planned).
- 3MF, glTF/GLB and PLY are planned for v1.1. IGES and BREP are out of scope for now.

## Run locally

Requires Node.js 22 or newer.

```bash
npm install
npm run dev        # dev server
npm test           # unit tests (Vitest)
npm run build      # static site in dist/
npm run preview    # serve dist/ on 127.0.0.1
```

Every push to the default branch is built, tested and published to GitHub Pages by [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Project layout

| Path | Contents |
|---|---|
| `src/github/` | GitHub API client, rate-limit counter, request and file caches |
| `src/importers/` | STEP (worker + OpenCascade WASM), STL and OBJ readers |
| `src/viewer/` | three.js scene, cameras, view cube, part tree |
| `src/measure/` | topology, snapping, distances and overlay of the measure tool |
| `src/ui/` | React screens and components |
| `PLAN.md`, `docs/` | product plan and design notes |
| `mock/` | clickable UI mocks |

## Credits

MeshBranch is built on these open-source projects:

| Project | Used for | License |
|---|---|---|
| [three.js](https://threejs.org) | 3D rendering, STL/OBJ/MTL loaders, orbit controls | MIT |
| [occt-import-js](https://github.com/kovacsv/occt-import-js) by Viktor Kovacs | reading STEP files in the browser | LGPL-2.1 |
| [Open CASCADE Technology](https://dev.opencascade.org) | the CAD kernel inside occt-import-js | LGPL-2.1 with exception |
| [three-viewport-gizmo](https://github.com/Fennec-hub/three-viewport-gizmo) | the view cube | MIT |
| [React](https://react.dev) | user interface | MIT |
| [Vite](https://vite.dev) and [Vitest](https://vitest.dev) | build and tests | MIT |
| [TypeScript](https://www.typescriptlang.org) | language | Apache-2.0 |

occt-import-js is loaded as a separate module and WebAssembly file, unmodified, as the LGPL allows.

Ideas and reference: [Online3DViewer](https://github.com/kovacsv/Online3DViewer) (MIT) for the viewer, and Onshape's Measure tool for the measuring behavior.

Models in the screenshots: `as1_pe_203.stp` from [kovacsv/Online3DViewer](https://github.com/kovacsv/Online3DViewer) (MIT), and the extruder and fan shroud parts from [prusa3d/Original-Prusa-i3](https://github.com/prusa3d/Original-Prusa-i3) (GPL-2.0). MeshBranch only displays them from their own repositories.

## License

[MIT](LICENSE) © 2026 Patrik Guerra
