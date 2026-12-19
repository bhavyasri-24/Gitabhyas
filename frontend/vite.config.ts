import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { productionFrontendEnvErrors } from './scripts/check-prod-env.mjs'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if ((env.VITE_APP_ENV ?? '').trim().toLowerCase() === 'production') {
    const errors = productionFrontendEnvErrors(env)
    if (errors.length > 0) {
      throw new Error(`Frontend production environment is incomplete:\n- ${errors.join('\n- ')}`)
    }
  }

  return {
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
    plugins: [react()],
  }
})
