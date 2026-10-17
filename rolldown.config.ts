import { defineConfig } from 'rolldown';
import { globSync } from 'node:fs';

export default defineConfig({
  input: [
    'src/server.ts',
    'src/Utils/scanController.ts',
    ...globSync('src/Controllers/*.ts'),
  ],
  platform: 'node',
  output: {
    dir: 'dist',
    format: 'esm',
    preserveModules: true,
    preserveModulesRoot: 'src',
  },
});