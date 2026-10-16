/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  // The admin quick-login password exists only in local builds; a production build gets null.
  define: {
    __DEV_ADMIN_PASSWORD__: mode === 'production' ? 'null' : JSON.stringify(loadEnv(mode, process.cwd(), '').ADMIN_PASSWORD || 'demo123'),
  },
  plugins: [
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'unit', environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'], exclude: ['src/**/*.db.test.ts'] },
      },
      {
        extends: true,
        test: { name: 'db', environment: 'node', include: ['src/**/*.db.test.ts'], fileParallelism: false, testTimeout: 30000 },
      },
    ],
  },

  assetsInclude: ['**/*.svg', '**/*.csv'],
}))
