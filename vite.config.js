import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite + React. manualChunks separates app code (changes often) from
// libraries (cacheable) and lets the browser fetch them in parallel.
// Only LEAF dependency families get their own chunk (react, framer) —
// everything else ships together in `vendor`, because slicing the 3D
// ecosystem across chunks creates circular chunk imports (TDZ crash).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
  build: {
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
          if (/[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return 'motion';
          return 'vendor';
        },
      },
    },
  },
});
