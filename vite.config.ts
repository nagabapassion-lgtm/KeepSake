import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Wrapped & Vault — Vite config
// Dev server binds 0.0.0.0:3000 (sandbox preview gateway + production parity).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    include: ['react-router-dom', 'react-router', 'cookie'],
  },
  server: {
    host: true,
    port: 3000,
    strictPort: true,
    allowedHosts: true,
  },
})
