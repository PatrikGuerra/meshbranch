import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VERSION } from 'three-cad-measure';
import pkg from '../../packages/three-cad-measure/package.json';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(d => d.isDirectory() ? files(join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [join(dir, d.name)] : []);

// The site resolves the workspace package by name, straight from its source.
describe('three-cad-measure workspace', () => {
  it('is importable by name', () => {
    expect(VERSION).toBe(pkg.version);
  });

  it('is used only through its public entry', () => {
    const deep = files('src').filter(f => /from\s+['"](three-cad-measure\/|[^'"]*packages\/[^'"]*\/src)/.test(readFileSync(f, 'utf8')));
    expect(deep).toEqual([]);
  });
});
