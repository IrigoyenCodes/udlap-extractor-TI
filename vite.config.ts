import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// API keys are NOT defined here on purpose: anything in `define` ends up in the
// public JavaScript bundle. Keys live only in the serverless functions under /api.
export default defineConfig(() => {
  return {
    // Use '/' for Vercel, '/udlap-extractor-TI/' for GitHub Pages
    base: '/',
    publicDir: 'public',
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
