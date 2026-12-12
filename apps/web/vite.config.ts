import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // 单文件构建：JS / CSS / SVG 图标全部内联进单个 dist/index.html，
  // 以便 file:// 双击直接打开；随后由 scripts/inject-csp.mjs 注入严格 CSP。
  plugins: [react(), viteSingleFile()],
  server: {
    fs: {
      allow: [fileURLToPath(new URL('../..', import.meta.url))],
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
