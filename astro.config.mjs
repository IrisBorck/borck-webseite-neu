import { defineConfig } from 'astro/config';
import { unlink } from 'node:fs/promises';

import { publicOrigin, previewOrigin, previewBase } from './src/data/site.mjs';
const production = process.env.AQUAMARIN_SITE_TARGET === 'production';
export default defineConfig({
  site: production ? publicOrigin : previewOrigin,
  base: production ? '/' : previewBase,
  output: 'static',
  integrations: production ? [{
    name: 'exclude-preview-qa',
    hooks: {
      'astro:build:done': async ({dir}) => {
        // Astro copies public/ verbatim. Omit only the known preview fixtures.
        for (const file of ['apartments.html','apartments.js','saphir.html','saphir.js','saphir.css']) {
          await unlink(new URL('qa/' + file, dir));
        }
      },
    },
  }] : [],
  vite: { build: { assetsInlineLimit: 0 } }, // Module separat laden: script-src 'self'.
  // Separate CSS-Dateien, damit die bestehende Sicherheitsrichtlinie auch kleine Styles erlaubt.
  build: { inlineStylesheets: 'never' },
  trailingSlash: 'always',
  devToolbar: { enabled: false },
});
