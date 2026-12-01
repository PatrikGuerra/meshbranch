import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { classifyEdge, classifyFace } from '../src/classify';
import { segSeg } from '../src/distance';
import { estimatedFaces, measure, type Vertex } from '../src/index';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

describe('classify', () => {
  it('finds a line and a circle', () => {
    expect(classifyEdge([v(0, 0, 0), v(1, 0, 0), v(2, 0, 0)], false, 1e-6).type).toBe('line');
    const ring = Array.from({ length: 24 }, (_, i) => v(Math.cos(i * Math.PI / 12) * 3, Math.sin(i * Math.PI / 12) * 3, 1));
    const c = classifyEdge(ring, true, 1e-4);
    expect(c.type).toBe('circle');
    expect(c.type === 'circle' && c.radius).toBeCloseTo(3, 6);
  });
  it('finds a plane', () => {
    const tris = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
    expect(classifyFace(tris, 1e-6).type).toBe('plane');
  });
});

describe('distance', () => {
  it('gives the gap between two skew segments', () => {
    expect(segSeg(v(0, 0, 0), v(1, 0, 0), v(0.5, 1, -1), v(0.5, 1, 1)).d).toBeCloseTo(1, 9);
  });
  it('measures two points', () => {
    const mesh = new THREE.Mesh();
    const p = (x: number, y: number, z: number): Vertex => ({ kind: 'vertex', p: v(x, y, z), label: 'Vertex', mesh });
    expect(measure(p(0, 0, 0), p(3, 4, 12))[0].value).toBe('13.00 mm');
  });
});

describe('estimatedFaces', () => {
  it('splits a box into its 6 sides', () => {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), pos = g.attributes.position;
    // Weld the 36 corners into 8 ids, like topology does.
    const ids = new Map<string, number>(), corners = new Uint32Array(pos.count), weld: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i)},${pos.getY(i)},${pos.getZ(i)}`;
      if (!ids.has(k)) { ids.set(k, weld.length / 3); weld.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
      corners[i] = ids.get(k)!;
    }
    const faces = estimatedFaces(new THREE.Mesh(g), pos.count / 3, corners, weld)!;
    expect(new Set(faces).size).toBe(6);
  });
});
