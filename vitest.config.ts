import { configDefaults, defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    clearMocks: true,
    restoreMocks: true,
    // tests/e2e é do Playwright (npm run test:e2e).
    exclude: [...configDefaults.exclude, 'tests/e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['lib/**/*.ts'],
      // Mínimo de cobertura de lib/ (FIUFIU-71): `npm run test:coverage` (verify e CI) falha abaixo disso.
      // Ao subir a cobertura, suba estes números também; não os baixe para fazer o CI passar.
      thresholds: {
        statements: 68,
        branches: 60,
        functions: 75,
        lines: 68,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
      'server-only': path.resolve(__dirname, 'tests/stubs/server-only.ts'),
    },
  },
});
