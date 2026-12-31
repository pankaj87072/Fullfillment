// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Fixed port so your FastAPI CORS allow-list stays valid.
  server: { port: 5173, strictPort: true },
});
