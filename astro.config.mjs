import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Static output; no inline <style>/<script> so the site's strict CSP (script-src/style-src 'self') keeps working.
export default defineConfig({
  output: 'static',
  site: 'https://portfolio.pandeploy.dev',
  integrations: [react()],
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 } },
});
