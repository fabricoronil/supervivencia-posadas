import { defineConfig } from 'vite';
// base './' hace que ande igual en Cloudflare Pages, en GitHub Pages o en cualquier carpeta
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 4000 }, server: { port: 5870 }, preview: { port: 5871 } });
