import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
  root: here, base: './', plugins: [viteSingleFile()],
  define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"' },
  resolve: { alias: [{ find: /^react-native$/, replacement: 'react-native-web' }], extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.json'] },
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 1e8 },
});
