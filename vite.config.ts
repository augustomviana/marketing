// frontend/vite.config.ts

/**
 * Vite config robusto contra o erro:
 * "Could not resolve entry module ' /index.html'"
 * - Define root e input com paths ABSOLUTOS (sem depender de strings).
 * - Mantém aliases, proxy e define legados.
 */

import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

// __dirname seguro em ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Caminhos absolutos — blindam contra caracteres invisíveis (NBSP/BOM)
const ROOT = resolve(__dirname);
const INDEX_HTML = resolve(__dirname, 'index.html');

export default defineConfig(({ mode }) => {
  // lê variáveis do .env no diretório raiz real
  const env = loadEnv(mode, ROOT, '');

  return {
    // 🔒 Evita " /index.html": força raiz e entrada absolutas
    root: ROOT,
    base: '/',

    plugins: [
      react(),
      tsconfigPaths(),
    ],

    define: {
      // Mantém contratos legados
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(env.VITE_API_BASE_URL || ''),
      'import.meta.env.VITE_SOCKET_SERVER_URL': JSON.stringify(env.VITE_SOCKET_SERVER_URL || ''),
    },

    resolve: {
      alias: {
        // 🔥 Evita múltiplas instâncias de React
        react: resolve(ROOT, 'node_modules/react'),
        'react-dom': resolve(ROOT, 'node_modules/react-dom'),
         
        // ✅ Fallbacks para FullCalendar
        '@fullcalendar/daygrid/index.css': '@fullcalendar/daygrid/main.css',
        '@fullcalendar/core/index.css': '@fullcalendar/core/main.css',

      },
    },

    server: {
      port: 5173,
      strictPort: false,
      host: true,
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || 'http://185.217.126.180:3333',
          changeOrigin: true,
        },
      },
    },

    build: {
      outDir: resolve(ROOT, 'dist'),
      emptyOutDir: true,
      // 🔒 Entrada explícita do Rollup (index.html absoluto)
      rollupOptions: {
        input: INDEX_HTML,
      },
      // Opcional: relaxa warning de chunk grande
      chunkSizeWarningLimit: 1600,
    },
  };
});
