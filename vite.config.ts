import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // The self-hosted custom domain serves the app from its origin root. Keep
  // VITE_BASE_PATH available for the GitHub Pages build without coupling the
  // Caddy deployment to that repository subpath.
  base: command === 'build' ? (process.env.VITE_BASE_PATH ?? '/') : '/',
}))
