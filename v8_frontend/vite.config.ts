import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import PinyVite from '@pinegrow/piny-vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    PinyVite()
  ],
  server: {
    port: 8080,
    host: '0.0.0.0'
  }
});
