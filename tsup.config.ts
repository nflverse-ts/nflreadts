import { readFileSync } from 'node:fs';
import { defineConfig } from 'tsup';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  splitting: true,
  sourcemap: true,
  clean: true,
  minify: false,
  treeshake: true,
  target: 'es2022',
  outDir: 'dist',
  platform: 'neutral',
  bundle: true,
  external: ['node:crypto', 'node:fs/promises', 'node:os', 'node:path'],
  define: {
    __NFLREADTS_VERSION__: JSON.stringify(version),
  },
  tsconfig: './tsconfig.build.json',
});
