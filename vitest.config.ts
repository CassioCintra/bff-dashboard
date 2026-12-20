import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    reporters: process.env.CI
      ? ['default', ['junit', { outputFile: 'reports/junit.xml' }]]
      : ['default'],
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
