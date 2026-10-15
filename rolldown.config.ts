import { defineConfig } from 'rolldown';
export default defineConfig({
    input: 'src/server.ts',
    output: {
        file: 'dist/server.js',
        format: 'esm',
        sourcemap: true,
    },
    tsconfig: true,
});