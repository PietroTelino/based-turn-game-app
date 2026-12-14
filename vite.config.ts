import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [react(), tailwindcss()],
    // Em desenvolvimento, /api vai para a API local pela mesma porta do front
    // (o navegador do app do Claude bloqueia pedidos para outra porta).
    server: {
        proxy: {
            '/api': 'http://localhost:3333',
            // Tempo real (WebSocket): a API atende em /ws, na mesma porta.
            '/ws': { target: 'ws://localhost:3333', ws: true },
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
});