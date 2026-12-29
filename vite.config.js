import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig(() => ({
  base: './',
  server: {
    port: 3000,
    proxy: {
      // En Docker Desktop (Windows/Mac), localhost dentro del contenedor NO apunta al host.
      // host.docker.internal sí resuelve al host — necesario para que el WebSocket
      // llegue al contenedor traccar-server que corre en otra red de Docker.
      // En Linux nativo, host.docker.internal puede no existir; usar la IP del host
      // o conectar los contenedores a la misma red Docker.
      '/api/socket': { target: 'ws://host.docker.internal:8082', ws: true },
      '/api': 'http://host.docker.internal:8082',
    },
  },
  build: {
    outDir: 'build',
    chunkSizeWarningLimit: 1100,
  },
  plugins: [
    svgr(),
    react(),
    VitePWA({
      injectRegister: false,
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      workbox: {
        // /seguir/: la página pública del bus. Siempre se pide al servidor, nunca la copia guardada
        // de la app: quien abre el enlace suele usar también la app GPS en ese navegador, y con una
        // versión vieja guardada (que no conoce esta ruta) la página salía en blanco hasta aceptar
        // la actualización.
        navigateFallbackDenylist: [/\/api(\/|$)/, /^\/seguir\//],
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,woff,woff2,mp3}'],
        // 2 MB que solo usa quien descarga un PDF: no se le baja a todos con cada actualización.
        globIgnores: ['**/react-pdf*.js', 'seguir-sw.js'],
      },
      manifest: {
        short_name: '${title}',
        name: '${description}',
        theme_color: '${colorPrimary}',
        icons: [
          {
            src: 'pwa-64x64.png',
            sizes: '64x64',
            type: 'image/png',
          },
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
    viteStaticCopy({
      targets: [
        { src: 'node_modules/@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js', dest: '' },
      ],
    }),
  ],
}));
