import { defineConfig } from 'rolldown';
import { globSync } from 'node:fs';

export default defineConfig({
  input: [
    'src/server.ts',
    ...globSync('src/Controllers/*.ts'),
    ...globSync('var/cache/.json'),
  ],
  platform: 'node',
  output: {
    dir: 'dist',
    format: 'esm',
    preserveModules: true,
    preserveModulesRoot: 'src',
  },
  external: ['pg', 'pg-native'],
});