import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A kész oldal a repó docs/ mappájába kerül: a GitHub Pages a main ág /docs mappáját szolgálja ki.
// base: './' → relatív útvonalak, így a kmatej.github.io/pkk/ alútvonalon is működik.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: '../docs',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
})
