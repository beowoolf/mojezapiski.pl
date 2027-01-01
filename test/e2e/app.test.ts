import { setup } from '@nuxt/test-utils/e2e'

// Jeden wspólny build i serwer dla wszystkich zestawów testów e2e.
await setup({
  rootDir: process.cwd(),
  // Windows + full Nuxt build needs a generous timeout
  setupTimeout: 240_000,
})

await import('./suites/robots')
await import('./suites/routing')
await import('./suites/navigation')
