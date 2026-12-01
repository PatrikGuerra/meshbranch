import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MeasureHost } from '../src/index';

// A 100x100 element with a camera on +Z looking at a unit box at the origin.
function setup() {
  const el = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) } as unknown as HTMLElement;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 5); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); box.updateMatrixWorld();
  return { host: new MeasureHost({ camera, domElement: el, meshes: [box] }), box };
}

describe('MeasureHost', () => {
  it('hits the mesh under the element center', () => {
    const { host, box } = setup();
    expect(host.raycastAt({ clientX: 50, clientY: 50 })[0]?.object).toBe(box);
    expect(host.raycastAt({ clientX: 1, clientY: 1 })).toHaveLength(0);
  });
  it('projects the origin to the element center', () => {
    const s = setup().host.toScreen(new THREE.Vector3());
    expect(s.x).toBeCloseTo(50, 6); expect(s.y).toBeCloseTo(50, 6);
  });
  it('sees the front corner and not the back one', () => {
    const { host } = setup();
    expect(host.isVisiblePoint(new THREE.Vector3(0.5, 0.5, 0.5), 1e-3)).toBe(true);
    expect(host.isVisiblePoint(new THREE.Vector3(0, 0, -0.5), 1e-3)).toBe(false);
  });
  it('skips hidden meshes and measures the diagonal', () => {
    const { host, box } = setup();
    expect(host.diagonal()).toBeCloseTo(Math.sqrt(3), 6);
    box.visible = false;
    expect(host.raycastAt({ clientX: 50, clientY: 50 })).toHaveLength(0);
  });
});
