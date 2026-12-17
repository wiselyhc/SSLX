import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  // Relative URLs also work when this is deployed under a GitHub Pages project path.
  base: './',
  plugins: [
    {
      name: 'copy-public-archive-data',
      closeBundle() {
        cpSync(resolve(root, 'data'), resolve(root, 'dist/data'), { recursive: true });
      },
    },
  ],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
