import { defineConfig } from 'vite';

// iChess — configuration Vite.
// Le relais de jeu (port 8787) est expose derriere le meme domaine que le front
// via /ws et /health, afin qu'un tunnel (cloudflared) ne necessite qu'une URL.
export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com', '.cloudflareaccess.com'],
    proxy: {
      '/ws': {
        target: 'ws://127.0.0.1:8787',
        ws: true,
        changeOrigin: true,
      },
      '/health': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
