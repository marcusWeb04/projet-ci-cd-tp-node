import { defineConfig } from 'rolldown';
import { globSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'));
const deps: string[] = Object.keys(pkg.dependencies ?? {});

export default defineConfig({
  input: [
    'src/server.ts',
    ...globSync('src/Controllers/*.ts'),
  ],
  platform: 'node',

  external: (id) =>
    id.startsWith('node:') ||
    deps.some((dep) => id === dep || id.startsWith(`${dep}/`)),
  output: {
    dir: 'dist',
    format: 'esm',
    preserveModules: true,
    preserveModulesRoot: 'src',
  },
  external: ['pg', 'pg-native'],
});