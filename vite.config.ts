
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

export default defineConfig(() => {
  const appBase = '/';

  const githubPagesFiles: Plugin = {
    name: 'music-github-pages-files',
    apply: 'build',
    generateBundle() {
      const root = path.resolve(__dirname);
      for (const fileName of ['CNAME', '.nojekyll']) {
        this.emitFile({
          type: 'asset',
          fileName,
          source: readFileSync(path.join(root, fileName)),
        });
      }

      const emitDirectory = (directory: string, outputDirectory: string, excludedDirectories: string[] = []) => {
        for (const entry of readdirSync(directory, { withFileTypes: true })) {
          const sourcePath = path.join(directory, entry.name);
          const outputPath = path.posix.join(outputDirectory, entry.name);
          if (entry.isDirectory()) {
            const relativePath = path.relative(root, sourcePath).split(path.sep).join('/');
            if (!excludedDirectories.includes(relativePath)) {
              emitDirectory(sourcePath, outputPath, excludedDirectories);
            }
          } else if (entry.isFile()) {
            this.emitFile({
              type: 'asset',
              fileName: outputPath,
              source: readFileSync(sourcePath),
            });
          }
        }
      };

      emitDirectory(path.join(root, 'data'), 'data');
      emitDirectory(path.join(root, 'public'), '', ['public/uploads']);
    },
  };

  return {
    base: appBase,

    plugins: [
      react(),
      tailwindcss(),

      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        filename: 'sw.js',

        includeAssets: [
          'favicon.ico',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'apple-touch-icon.png',
        ],

        manifest: {
          id: appBase,
          name: 'GR Studios Music',
          short_name: 'GR Music',
          description:
            'Official recording artist ZPHRIS catalog, community social feed, AI music styles, licensing, and legal support portal for GR Studios AI.',
          start_url: appBase,
          scope: appBase,
          display: 'standalone',
          orientation: 'any',
          theme_color: '#06b6d4',
          background_color: '#020617',
          icons: [
            {
              src: '/android-chrome-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/android-chrome-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/android-chrome-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },

        workbox: {
          globPatterns: [
            '**/*.{js,css,html,ico,png,jpg,jpeg,svg,woff,woff2}',
          ],
          navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/music\/(?:admin\/)?cleanup(?:\/|$)/],

          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/images\.unsplash\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'unsplash-images',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },

        devOptions: {
          enabled: process.env.PLATFORM_DEV_SERVER !== 'true',
          type: 'module',
        },
      }),
      githubPagesFiles,
    ],

    build: {
      target: 'esnext',
      minify: 'esbuild',
      cssCodeSplit: true,
      copyPublicDir: false,
      rollupOptions: {
        input: {
          index: path.resolve(__dirname, 'index.html'),
          notFound: path.resolve(__dirname, '404.html'),
        },
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;

            // Core React runtime
            if (
              /\/node_modules\/(react|react-dom|scheduler)\//.test(id)
            ) {
              return 'react-vendor';
            }

            // Icon library
            if (id.includes('/node_modules/lucide-react/')) {
              return 'icons';
            }

            // Radix UI components
            if (id.includes('/node_modules/@radix-ui/')) {
              return 'radix-vendor';
            }

            // Charting library
            if (id.includes('/node_modules/recharts/')) {
              return 'charts';
            }

            // Animation library
            if (id.includes('/node_modules/motion/')) {
              return 'motion-vendor';
            }
          },
        },
      },
    },

    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },

    server: {
      // Preserve the existing HMR behavior.
      hmr: process.env.DISABLE_HMR !== 'true',

      // Preserve the existing file-watching behavior.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
