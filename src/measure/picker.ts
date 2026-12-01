import * as THREE from 'three';
import type { MeasureHost } from 'three-cad-measure';
import type { MeshTopology, Topology } from './topology';
import type { Edge, Entity } from 'three-cad-measure';

export const SNAP_PX = { vertex: 10, point: 8, edge: 6 };

// Corners of the triangle under the pointer: the nearest within SNAP_PX.vertex becomes a vertex.
// This is the fallback snap for meshes without topology.
export function pickCorner(view: MeasureHost, e: { clientX: number; clientY: number }, scale = 1): Entity | null {
  const hit = view.raycastAt(e)[0];
  if (!hit || hit.faceIndex == null) return null;
  const mesh = hit.object, g = mesh.geometry, pos = g.attributes.position, idx = g.index;
  const r = view.domElement.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  let best: THREE.Vector3 | null = null, bestD = SNAP_PX.vertex * scale;
  for (let k = 0; k < 3; k++) {
    const i = idx ? idx.getX(hit.faceIndex * 3 + k) : hit.faceIndex * 3 + k;
    const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    const s = view.toScreen(p), d = Math.hypot(s.x - mx, s.y - my);
    if (d <= bestD) { bestD = d; best = p; }
  }
  return best && { kind: 'vertex', p: best, label: 'Vertex', mesh };
}

// Pixel distance from (mx, my) to the segment a-b; t is where along it.
function segDist(mx: number, my: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.min(1, Math.max(0, ((mx - a.x) * dx + (my - a.y) * dy) / l2)) : 0;
  return { d: Math.hypot(a.x + t * dx - mx, a.y + t * dy - my), t };
}

// Screen positions of a mesh's snap points and edge points, kept until the camera or canvas changes.
type Screen = { key: string; verts: Float32Array; edges: { pts: Float32Array; box: [number, number, number, number] }[] };
const screens = new WeakMap<MeshTopology, Screen>();
const v3 = new THREE.Vector3();
function screenOf(t: MeshTopology, key: string, cam: THREE.Camera, w: number, h: number): Screen {
  const hit = screens.get(t);
  if (hit && hit.key === key) return hit;
  const put = (out: Float32Array, i: number, p: THREE.Vector3) => {
    v3.copy(p).project(cam);
    out[3 * i] = (v3.x + 1) / 2 * w; out[3 * i + 1] = (1 - v3.y) / 2 * h; out[3 * i + 2] = v3.z;
  };
  const verts = new Float32Array(t.vertices.length * 3);
  t.vertices.forEach((v, i) => put(verts, i, v.p));
  const edges = t.edges.map(e => {
    const list = e.closed ? [...e.points, e.points[0]] : e.points, pts = new Float32Array(list.length * 3);
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    list.forEach((p, i) => {
      put(pts, i, p);
      box[0] = Math.min(box[0], pts[3 * i]); box[1] = Math.min(box[1], pts[3 * i + 1]);
      box[2] = Math.max(box[2], pts[3 * i]); box[3] = Math.max(box[3], pts[3 * i + 1]);
    });
    return { pts, box };
  });
  const s = { key, verts, edges };
  screens.set(t, s);
  return s;
}

// Snap with priority: vertex, then midpoint or center, then edge, then the face under the cursor (docs/MEASURE.md 5.1).
// Candidates come from every mesh the cursor ray crosses. Only the nearest candidates are checked for
// being hidden (each check is a raycast), nearest first, so a hover costs one or two raycasts.
export function pickTopology(view: MeasureHost, topo: Topology, e: { clientX: number; clientY: number }, snap: boolean, scale = 1): Entity | null {
  const hits = view.raycastAt(e);
  const hit = hits[0];
  if (!hit) return null;
  const hitTopo = topo.get(hit.object);
  if (!hitTopo) return pickCorner(view, e, scale);
  const r = view.domElement.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const tol = view.diagonal() * 1e-3, cam = view.camera;
  if (snap) {
    cam.updateMatrixWorld();
    const key = `${r.width}x${r.height}:${cam.matrixWorld.elements.join(',')}:${cam.projectionMatrix.elements.join(',')}`;
    const meshes = [...new Set(hits.map(h => h.object))].map(m => topo.get(m)).filter((t): t is MeshTopology => !!t);
    const firstVisible = <T,>(c: { d: number; item: T; at: THREE.Vector3 }[]) =>
      c.sort((x, y) => x.d - y.d).find(x => view.isVisiblePoint(x.at, tol))?.item ?? null;
    for (const pass of ['Vertex', 'point'] as const) {
      const radius = (pass === 'Vertex' ? SNAP_PX.vertex : SNAP_PX.point) * scale, found: { d: number; item: Entity; at: THREE.Vector3 }[] = [];
      for (const t of meshes) {
        const s = screenOf(t, key, cam, r.width, r.height);
        t.vertices.forEach((v, i) => {
          if ((pass === 'Vertex') !== (v.label === 'Vertex') || s.verts[3 * i + 2] > 1) return;
          const d = Math.hypot(s.verts[3 * i] - mx, s.verts[3 * i + 1] - my);
          if (d <= radius) found.push({ d, item: v, at: v.p });
        });
      }
      const best = firstVisible(found);
      if (best) return best;
    }
    const radius = SNAP_PX.edge * scale, found: { d: number; item: Edge; at: THREE.Vector3 }[] = [];
    for (const t of meshes) {
      const s = screenOf(t, key, cam, r.width, r.height);
      t.edges.forEach((edge, k) => {
        const { pts, box } = s.edges[k];
        if (mx < box[0] - radius || mx > box[2] + radius || my < box[1] - radius || my > box[3] + radius) return;
        const list = edge.closed ? [...edge.points, edge.points[0]] : edge.points;
        let best: { d: number; item: Edge; at: THREE.Vector3 } | null = null;
        for (let i = 1; i < list.length; i++) {
          if (pts[3 * i - 1] > 1 || pts[3 * i + 2] > 1) continue;
          const a = { x: pts[3 * i - 3], y: pts[3 * i - 2] }, b = { x: pts[3 * i], y: pts[3 * i + 1] };
          const { d, t: u } = segDist(mx, my, a, b);
          if (d <= radius && (!best || d < best.d)) best = { d, item: edge, at: list[i - 1].clone().lerp(list[i], u) };
        }
        if (best) found.push(best);
      });
    }
    const edge = firstVisible(found);
    if (edge) return edge;
  }
  const f = hit.faceIndex != null ? hitTopo.faceOfTri[hit.faceIndex] : -1;
  return f >= 0 ? hitTopo.faces[f] : null;
}

