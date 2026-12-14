import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { is_local_dev } from './config.js';
export default defineConfig({ plugins: [react()], server: { ...(is_local_dev ? { proxy: { '/api': 'http://localhost:4100' } } : {}) } });
