import { defineConfig } from 'vite';
// Junta el servidor y las reglas en un solo archivo, que anda con Node y nada más.
export default defineConfig({ publicDir: false, ssr: { noExternal: true }, build: { ssr: 'servidor/principal.ts', outDir: 'dist-servidor', target: 'node22', rollupOptions: { external: ['bufferutil', 'utf-8-validate'], output: { entryFileNames: 'servidor.mjs' } } } });
