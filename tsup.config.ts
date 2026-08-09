import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node18',
  clean: true,
  shims: true,
  // Ship the hook template alongside the built JS so `prism init` can find it.
  publicDir: 'src/hooks',
});
