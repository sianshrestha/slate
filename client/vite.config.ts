/**
 * Vite configuration of the client: the development server and the production build.
 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Use `@slate/shared` from its TypeScript source, so it does not have to be built first.
  resolve: { conditions: ['source', ...defaultClientConditions] },
  server: {
    port: 5173,
    strictPort: true,
    // Same origin as in production (ADR-0014): the browser only ever talks to one address.
    proxy: { '/api': 'http://localhost:3000' },
  },
  build: {
    // Inlined files become `data:` addresses, which the server's content security policy blocks.
    assetsInlineLimit: 0,
  },
});
