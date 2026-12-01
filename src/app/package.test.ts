import { describe, expect, it } from 'vitest';
import { VERSION } from 'three-cad-measure';
import pkg from '../../packages/three-cad-measure/package.json';

// The site resolves the workspace package by name, straight from its source.
describe('three-cad-measure workspace', () => {
  it('is importable by name', () => {
    expect(VERSION).toBe(pkg.version);
  });
});
