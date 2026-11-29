import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: { environment: 'jsdom', include: ['src/**/*.requirement.test.{ts,tsx}'], maxWorkers: 2, minWorkers: 1 },
});