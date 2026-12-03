import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'esnext',
    minify: 'terser',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('commonjsHelpers') || /node_modules[\/](react|react-dom|scheduler|zustand|react-router|react-router-dom|@remix-run)[\/]/.test(id)) return 'react'
          if (id.includes('node_modules/leaflet') || id.includes('react-leaflet')) return 'maps'
          if (id.includes('node_modules/recharts')) return 'recharts'
          if (id.includes('node_modules/d3-') || id.includes('node_modules/victory')) return 'd3'
        }
      }
    }
  }
})
