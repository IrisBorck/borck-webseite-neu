import { defineConfig } from 'astro/config';

import { publicOrigin, previewOrigin, previewBase } from './src/data/site.mjs';
const production = process.env.AQUAMARIN_SITE_TARGET === 'production';
export default defineConfig({
  site: production ? publicOrigin : previewOrigin,
  base: production ? '/' : previewBase,
  output: 'static',
  vite: { build: { assetsInlineLimit: 0 } }, // Module separat laden: script-src 'self'.
  // Separate CSS-Dateien, damit die bestehende Sicherheitsrichtlinie auch kleine Styles erlaubt.
  build: { inlineStylesheets: 'never' },
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
