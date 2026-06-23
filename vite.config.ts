import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // Transformers.js trae binarios WASM/ONNX que no hay que pre-bundlear
    exclude: ['@huggingface/transformers'],
  },
})
