import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** IIFE bundle for VS Code webview (no ES modules — avoids CSP / SW issues in Cursor). */
export default defineConfig({
  plugins: [react()],
  define: {
    // Webview has no Node `process`; React bundles reference process.env.NODE_ENV.
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: './src/main.tsx',
      name: 'TafWebview',
      formats: ['iife'],
      fileName: () => 'assets/index.js',
    },
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name][extname]',
        inlineDynamicImports: true,
      },
    },
  },
});
