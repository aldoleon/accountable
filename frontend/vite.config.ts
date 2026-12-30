import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The end-to-end tests' dev server keeps its own cache, so it can run beside `npm run dev`.
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE_DIR ?? 'node_modules/.vite',
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    host: '127.0.0.1',
    port: webPort,
    // Fail loudly when the port is taken, instead of quietly moving to another one.
    strictPort: true,
    // Compile the app while starting, so the first page opens quickly.
    warmup: { clientFiles: ['./src/main.tsx'] },
    proxy: {
      '/api': { target: `http://127.0.0.1:${apiPort}` },
    },
  },
  optimizeDeps: {
    // Bundled at start-up. Otherwise Vite finds them on the first page load and
    // reloads the page part way through.
    include: [
      '@hello-pangea/dnd',
      '@hookform/resolvers/zod',
      '@tanstack/react-query',
      '@tanstack/react-table',
      'class-variance-authority',
      'clsx',
      'cmdk',
      'date-fns',
      'lucide-react',
      'radix-ui',
      'react',
      'react-dom',
      'react-dom/client',
      'react-hook-form',
      'react-router',
      'react-router/dom',
      'react-window',
      'recharts',
      'sonner',
      'tailwind-merge',
      'zod',
    ],
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // No CSS, except CSS read as text: src/colors.test.ts reads the tokens in index.css.
    css: { include: [/\.css\?raw$/] },
    // A page's first render in jsdom can take seconds while every test file runs at once.
    testTimeout: 15_000,
    // One worker per CPU, Vitest's default, swamps a laptop: each worker builds its own
    // jsdom, so first renders slowed past the timeout. Half the CPUs ran faster and passed.
    maxWorkers: '50%',
    // Bundles the dependencies once, so each test file doesn't load lucide-react's,
    // radix-ui's and recharts' hundreds of modules one by one.
    deps: { optimizer: { client: { enabled: true } } },
    // Measured when the tests run with --coverage, as `npm run test:frontend` does.
    // Lines, as the backend's coverage counts them.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
      reporter: ['text'],
      skipFull: true,
      thresholds: { lines: 80 },
    },
  },
});
