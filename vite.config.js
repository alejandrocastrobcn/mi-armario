import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// base relativa: la app funciona igual en https://usuario.github.io/mi-armario/ que en local
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  server: { host: true },
});
