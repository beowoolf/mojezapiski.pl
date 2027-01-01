// https://nuxt.com/docs/api/configuration/nuxt-config
import { cpSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  css: [
    'bootstrap/dist/css/bootstrap.min.css',
    'bootstrap-icons/font/bootstrap-icons.css',
  ],
  ssr: true,
  devtools: { enabled: true },
  modules: [
    '@nuxt/content',
    '@nuxt/eslint',
    '@nuxtjs/color-mode',
    '@nuxt/fonts',
    '@nuxt/image',
    'nuxt-gtag',
    'nuxt-seo-experiments',
    '@nuxtjs/robots',
    '@nuxtjs/sitemap',
    '@vite-pwa/nuxt',
  ],
  site: {
    url: 'https://mojezapiski.pl',
    name: 'MojeZapiski.pl',
    trailingSlash: true,
    // Publiczny blog zawsze indexowalny (także poza NODE_ENV=production).
    indexable: true,
  },
  gtag: {
    id: 'G-GMH8QEFZH6',
    // Skrypt GTM wstrzykujemy w app.head (SSR); tu bez drugiego tagu po stronie klienta.
    initMode: 'manual',
  },
  sitemap: {
    siteUrl: 'https://mojezapiski.pl',
    trailingSlash: true,
    xsl: false,
    credits: false,
  },
  fonts: {
    families: [{ name: 'Roboto', provider: 'google', weights: [400, 700] }],
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'pl-PL',
        class: 'h-100',
      },
      headAttrs: {
        itemscope: true,
        itemtype: 'https://schema.org/WebPage',
      },
      bodyAttrs: {
        class: 'd-flex flex-column h-100',
      },
      title: 'MojeZapiski.pl',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'Blog Pawła Wilczka',
        },
        { name: 'format-detection', content: 'telephone=no' },
        { name: 'theme-color', content: '#007bff' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'MojeZapiski.pl' },
      ],
      link: [
        {
          rel: 'icon',
          type: 'image/x-icon',
          href: '/favicon.ico',
        },
      ],
      script: [
        {
          async: true,
          src: 'https://www.googletagmanager.com/gtag/js?id=G-GMH8QEFZH6',
        },
        {
          innerHTML:
            "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-GMH8QEFZH6');",
        },
        {
          defer: true,
          src: 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.9/dist/js/bootstrap.bundle.min.js',
        },
      ],
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'MojeZapiski.pl',
      short_name: 'MojeZapiski.pl',
      theme_color: '#007bff',
      lang: 'pl-PL',
      icons: [
        {
          src: '/icon.png',
          sizes: '512x512',
          type: 'image/png',
        },
      ],
    },
    generateSW: {
      globPatterns: ['**/*.{js,css,html,ico,svg,woff2}'],
      // Moduł PWA sam dodaje **/_payload.json, którego build SSR nie generuje.
      globStrict: false,
      // Domyślne "/" nie trafia do precache w SSR i przerywa start SW.
      navigateFallback: null,
      runtimeCaching: [
        {
          // Generator SW nie obsługuje wywołania .test() na literale regex.
          urlPattern: ({ url }) =>
            url.pathname.match(/\.(?:png|jpe?g|webp|pdf)$/i) !== null,
          handler: 'CacheFirst',
          options: {
            cacheName: 'public-media',
            expiration: {
              maxEntries: 200,
              maxAgeSeconds: 60 * 60 * 24 * 30,
            },
          },
        },
        {
          urlPattern: ({ url }) => url.pathname.startsWith('/_ipx/'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'ipx-images',
            expiration: {
              maxEntries: 200,
              maxAgeSeconds: 60 * 60 * 24 * 30,
            },
          },
        },
      ],
    },
  },
  runtimeConfig: {
    public: {
      trailingSlash: true,
      website: {
        baseUrl: 'https://mojezapiski.pl',
        companyName: 'MojeZapiski.pl',
      },
    },
  },

  nitro: {
    compressPublicAssets: true,
    externals: {
      traceOptions: {
        base: process.cwd(),
      },
      // NFT skips non-JS assets; FreeBSD sharp needs the .wasm binary in .output.
      traceInclude: [
        'node_modules/@img/sharp-wasm32/lib/sharp-wasm32-0.35.5.node.wasm',
        'node_modules/@img/sharp-wasm32/lib/sharp-wasm32-0.35.5.node.js',
        'node_modules/@img/sharp-wasm32/index.cjs',
      ],
    },
    hooks: {
      compiled(nitro) {
        // Ensure WASM sharp runtime is fully present for FreeBSD/MyDevil IPX.
        for (const pkg of ['sharp-wasm32', 'sharp-freebsd-wasm32']) {
          const src = join(process.cwd(), 'node_modules', '@img', pkg)
          const dest = join(
            nitro.options.output.serverDir,
            'node_modules',
            '@img',
            pkg,
          )
          if (existsSync(src)) {
            cpSync(src, dest, { recursive: true })
          }
        }
      },
    },
  },
  colorMode: {
    preference: 'dark',
    fallback: 'dark',
    classSuffix: '-mode',
    storage: 'cookie',
    storageKey: 'colorModeTheme',
    cookieAttrs: {
      path: '/',
      'max-age': 60 * 60 * 24 * 366,
    },
  },
})
