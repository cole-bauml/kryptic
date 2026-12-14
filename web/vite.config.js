import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { is_local_dev } from './config.js';

function privacyRoutePlugin() {
  let outDir;
  return {
    name: 'kryptic-privacy-route',
    apply: 'build',
    configResolved(config) { outDir = config.build.outDir; },
    async closeBundle() {
      const privacyDir = path.resolve(outDir, 'privacy');
      await mkdir(privacyDir, { recursive: true });
      await copyFile(path.resolve(outDir, 'index.html'), path.join(privacyDir, 'index.html'));
    }
  };
}

export default defineConfig({ plugins: [react(), privacyRoutePlugin()], server: { ...(is_local_dev ? { proxy: { '/api': 'http://localhost:4100' } } : {}) } });
