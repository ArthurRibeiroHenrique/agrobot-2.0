import { defineConfig } from 'vitest/config';

// Testes só das funções puras do app (frases, datas, cálculos), sem React Native.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts']
  }
});
