import * as THREE from 'three';
import type {} from 'three-mesh-bvh'; // Raycaster.firstHitOnly

export type HostOptions = {
  camera: THREE.Camera | (() => THREE.Camera); // a function when the app switches cameras (perspective / orthographic)
  domElement: HTMLElement;
  meshes: readonly THREE.Mesh[] | (() => readonly THREE.Mesh[]);
};

const isShown = (o: THREE.Object3D | null): boolean => !o || (o.visible && isShown(o.parent));

// What the measure tool needs from the 3D view: raycasts, screen positions and visibility.
// Raycasts are fast when the app has three-mesh-bvh installed on THREE.Mesh (see README).
export class MeasureHost {
  private ray = new THREE.Raycaster();
  private diag = 0;
  constructor(private opts: HostOptions) {}

  get camera(): THREE.Camera { const c = this.opts.camera; return typeof c === 'function' ? c() : c; }
  get domElement(): HTMLElement { return this.opts.domElement; }
  meshes(): readonly THREE.Mesh[] { const m = this.opts.meshes; return typeof m === 'function' ? m() : m; }
  private visible() { return this.meshes().filter(m => isShown(m)); }

  // Diagonal of the meshes' bounding box, in world units. Cached; call refresh() when the model changes.
  diagonal(): number {
    if (!this.diag) {
      const box = new THREE.Box3();
      this.meshes().forEach(m => box.expandByObject(m));
      this.diag = box.isEmpty() ? 1 : box.getSize(new THREE.Vector3()).length();
    }
    return this.diag;
  }
  refresh() { this.diag = 0; }

  // Hits on visible meshes under a pointer, nearest first.
  raycastAt(e: { clientX: number; clientY: number }): THREE.Intersection<THREE.Mesh>[] {
    const r = this.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    return this.ray.intersectObjects(this.visible(), false) as THREE.Intersection<THREE.Mesh>[];
  }

  // A world point in element pixels (z > 1 means behind the camera).
  toScreen(p: THREE.Vector3): { x: number; y: number; z: number } {
    const v = p.clone().project(this.camera), r = this.domElement.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height, z: v.z };
  }

  // True when nothing visible sits between the camera and p.
  isVisiblePoint(p: THREE.Vector3, tol: number): boolean {
    const cam = this.camera;
    // Perspective rays start at the eye; orthographic rays run parallel to the view direction.
    const ortho = (cam as THREE.OrthographicCamera).isOrthographicCamera;
    const fwd = cam.getWorldDirection(new THREE.Vector3());
    const from = ortho ? p.clone().addScaledVector(fwd, -(cam as THREE.OrthographicCamera).far / 2) : cam.position;
    const dir = p.clone().sub(from), dist = dir.length();
    this.ray.set(from, dir.normalize());
    this.ray.far = dist; // only what lies in front of p matters
    this.ray.firstHitOnly = true;
    const hit = this.ray.intersectObjects(this.visible(), false)[0];
    this.ray.far = Infinity; this.ray.firstHitOnly = false;
    return !hit || hit.distance >= dist - tol;
  }
}
