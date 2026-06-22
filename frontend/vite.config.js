import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Tauri expects a fixed dev-server URL, and shouldn't wipe Vite's console output.
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // In `tauri dev` the webview loads from this Vite server, so /api still
      // proxies to the Spring Boot backend on 8080 (same as browser dev).
      '/api': 'http://localhost:8080',
    },
  },
})
