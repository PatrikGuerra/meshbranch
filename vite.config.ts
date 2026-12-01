import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Relative base so the build works under any GitHub Pages path (routing is hash-based).
// three-cad-measure resolves to its source, so the site needs no package build while both live here.
export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  resolve: { alias: { 'three-cad-measure': fileURLToPath(new URL('./packages/three-cad-measure/src/index.ts', import.meta.url)) } },
});
