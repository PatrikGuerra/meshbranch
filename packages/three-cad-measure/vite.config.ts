import { defineConfig } from 'vite';

// Library build: one ES module; three (and its addons) and three-mesh-bvh stay external as peers.
export default defineConfig({
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    rollupOptions: { external: [/^three($|\/)/, /^three-mesh-bvh($|\/)/] },
    sourcemap: true,
    minify: false, // apps minify their own bundle
  },
});
