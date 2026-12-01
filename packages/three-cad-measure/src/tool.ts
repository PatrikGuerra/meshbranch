import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { MeasureHost, type HostOptions } from './host';
import { measure } from './measure';
import { COLORS, disposeGroup, disposeOverlayCache, drawEntity, drawRows, setOverlayScale } from './overlay';
import { pickTopology } from './picker';
import { buildTopology, type Topology } from './topology';
import { estimatedFaces } from './estimate';
import type { Entity, FaceSource, Row } from './types';

export type MeasureState = { a: Entity | null; b: Entity | null; hover: Entity | null; rows: Row[] };
export type Picker = (host: MeasureHost, e: MouseEvent, opts: { snap: boolean; scale: number }) => Entity | null;

export type MeasureToolOptions = HostOptions & {
  scene: THREE.Scene;                 // where lines, markers and highlights are added
  faceSources?: FaceSource[];         // default [estimatedFaces]; put faceRanges(...) first for STEP data
  labelParent?: HTMLElement;          // where the HTML value labels go; default: the domElement's parent
  requestRender?: () => void;         // apps that render on demand: called when the overlay changes
  ink?: number;                       // color of dashed lines and value markers
};

type Events = { change: { state: MeasureState } };

const same = (x: Entity | null, y: Entity | null) => !!x && !!y && (x === y ||
  (x.kind === 'vertex' && y.kind === 'vertex' && x.p.distanceToSquared(y.p) < 1e-12));

// CAD-style measuring: while enabled, the pointer snaps to vertices, edges and faces; clicks pick A and B;
// 'change' fires with the rows (minimum, maximum, center, ...). Call render() after each frame.
export class MeasureTool extends THREE.EventDispatcher<Events> {
  state: MeasureState = { a: null, b: null, hover: null, rows: [] };
  readonly host: MeasureHost;
  picker: Picker = (h, e, o) => pickTopology(h, this.topology(), e, o.snap, o.scale);
  private focus: number | null = null;
  private topo: Topology | null = null;
  private group = new THREE.Group();
  private layer: THREE.Object3D | null = null;
  private hoverLayer: THREE.Object3D | null = null;
  private labels = new CSS2DRenderer();
  private resize: ResizeObserver;
  private on = false;
  private down = { x: 0, y: 0 };
  private move: PointerEvent | null = null;
  private ink: number;

  constructor(private opts: MeasureToolOptions) {
    super();
    this.host = new MeasureHost(opts);
    this.ink = opts.ink ?? 0x111827;
    this.group.name = 'three-cad-measure';
    opts.scene.add(this.group);
    const el = this.labels.domElement;
    Object.assign(el.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' });
    (opts.labelParent ?? opts.domElement.parentElement ?? document.body).appendChild(el);
    this.resize = new ResizeObserver(() => { const r = opts.domElement.getBoundingClientRect(); this.labels.setSize(r.width, r.height); });
    this.resize.observe(opts.domElement);
  }

  get enabled() { return this.on; }
  set enabled(v: boolean) {
    if (v === this.on) return;
    this.on = v;
    const el = this.opts.domElement;
    if (v) {
      el.addEventListener('pointerdown', this.onDown);
      el.addEventListener('pointerup', this.onUp);
      el.addEventListener('pointermove', this.onMove);
      el.addEventListener('pointerleave', this.onLeave);
      el.style.cursor = 'crosshair';
    } else {
      el.removeEventListener('pointerdown', this.onDown);
      el.removeEventListener('pointerup', this.onUp);
      el.removeEventListener('pointermove', this.onMove);
      el.removeEventListener('pointerleave', this.onLeave);
      el.style.cursor = '';
      this.hover(null);
    }
  }

  // Faces, edges and vertices are built once, on first use. Call refresh() when the meshes change.
  topology(): Topology {
    if (!this.topo) {
      this.host.refresh();
      if (!this.host.meshes().every(m => m.geometry.boundsTree)) console.warn('three-cad-measure: three-mesh-bvh is not on for every mesh; picking will be slow. See the README.');
      setOverlayScale(this.host.diagonal());
      this.topo = buildTopology(this.host.meshes(), this.host.diagonal(), this.opts.faceSources ?? [estimatedFaces]);
    }
    return this.topo;
  }
  refresh() { this.topo = null; disposeOverlayCache(); this.clear(); }

  private scale(e: MouseEvent) { return (e as PointerEvent).pointerType === 'touch' ? 2 : 1; }
  private onDown = (e: PointerEvent) => { this.down = { x: e.clientX, y: e.clientY }; };
  private onUp = (e: PointerEvent) => {
    if (e.button === 0 && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 4) this.click(e); // a click, not an orbit drag
  };
  // Hover runs at most once per frame.
  private onMove = (e: PointerEvent) => {
    if (e.buttons) return;
    if (!this.move) requestAnimationFrame(() => { if (this.move && this.on) this.hover(this.move); this.move = null; });
    this.move = e;
  };
  private onLeave = () => this.hover(null);

  hover(e: MouseEvent | null) {
    const h = e ? this.picker(this.host, e, { snap: !e.altKey, scale: this.scale(e) }) : null;
    if (same(h, this.state.hover) || (!h && !this.state.hover)) return;
    this.state = { ...this.state, hover: h };
    if (this.hoverLayer) disposeGroup(this.hoverLayer);
    this.hoverLayer = null;
    if (h && !same(h, this.state.a) && !same(h, this.state.b)) {
      this.hoverLayer = drawEntity(h, this.state.a && !this.state.b ? COLORS.b : COLORS.a, true);
      this.group.add(this.hoverLayer);
    }
    this.opts.requestRender?.();
    // No 'change' here: hover would re-render app panels on every mouse move.
  }

  click(e: MouseEvent) {
    const p = this.picker(this.host, e, { snap: !e.altKey, scale: this.scale(e) });
    let { a, b } = this.state;
    if (!p) { a = b = null; }
    else if (same(p, a)) { a = b; b = null; }
    else if (same(p, b)) b = null;
    else if (e.shiftKey && a) b = p;
    else if (!a) a = p;
    else if (!b) b = p;
    else { a = p; b = null; }
    this.set(a, b);
  }

  set(a: Entity | null, b: Entity | null) {
    this.state = { ...this.state, a, b, rows: measure(a, b) };
    this.focus = null;
    this.redraw();
  }
  clear() { this.set(null, null); }
  setFocus(i: number | null) { this.focus = i; this.redraw(); }
  setInk(color: number) { this.ink = color; this.redraw(); }

  private redraw() {
    if (this.layer) disposeGroup(this.layer);
    if (this.hoverLayer) { disposeGroup(this.hoverLayer); this.hoverLayer = null; }
    const g = this.layer = drawRows(this.state.rows, this.focus, this.host.diagonal() * 0.006, this.ink);
    if (this.state.a) g.add(drawEntity(this.state.a, COLORS.a, false, 'A'));
    if (this.state.b) g.add(drawEntity(this.state.b, COLORS.b, false, 'B'));
    this.group.add(g);
    this.opts.requestRender?.();
    this.dispatchEvent({ type: 'change', state: this.state });
  }

  // Draws the HTML value labels. Call after renderer.render(scene, camera).
  render() { this.labels.render(this.opts.scene, this.host.camera); }

  dispose() {
    this.enabled = false;
    if (this.layer) disposeGroup(this.layer);
    if (this.hoverLayer) disposeGroup(this.hoverLayer);
    disposeOverlayCache();
    this.group.removeFromParent();
    this.resize.disconnect();
    this.labels.domElement.remove();
    this.opts.requestRender?.();
  }
}
