import { defineConfig } from 'rolldown';

export default defineConfig({
  input: 'src/index.ts',
  platform: 'node',
  output: {
    dir: 'dist',
    format: 'esm',
    preserveModules: true,
    preserveModulesRoot: 'src',
  },
  external: [/^node:/, 'pg', 'bcryptjs', 'jsonwebtoken', 'pg-native'],
});
