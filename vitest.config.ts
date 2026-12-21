import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Tests sur un vrai PostgreSQL : `docker compose up -d db` avant `pnpm test`.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/server-only.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/database.ts',
    setupFiles: './tests/next.ts',
    // Une seule base pour tous les fichiers : pas de tests en parallèle.
    fileParallelism: false,
  },
})
