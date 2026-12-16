import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'legal-directory-index',
    configureServer(server) {
      // Match the directory URLs served by Pages before Vite's SPA fallback.
      server.middlewares.use((request, response, next) => {
        request.url = request.url.replace(/^\/(privacidade|termos)\/(?=\?|$)/, '/$1/index.html');
        next();
      });
    },
  }],
  esbuild: { jsx: 'automatic', jsxImportSource: '/src/i18n' },
  build: {
    target: 'es2022',
    rollupOptions: { output: { manualChunks(id) {
      if (id.includes('/maplibre-gl/')) return 'physical-map';
      if (id.endsWith('/data/world.json')) return 'world-atlas';
      if (id.includes('/node_modules/')) return 'vendor';
    } } },
  },
});
