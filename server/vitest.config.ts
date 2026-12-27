import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    // Las pruebas de integración comparten una base y la vacían entre casos.
    fileParallelism: false,
  },
});
