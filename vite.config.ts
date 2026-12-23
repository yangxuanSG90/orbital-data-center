import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Ensure a single Three.js instance across the app + R3F/drei to avoid
    // "Multiple instances of Three.js" warnings (and the bugs that follow).
    dedupe: ['three'],
  },
})
