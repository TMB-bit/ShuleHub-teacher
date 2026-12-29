import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Vite huweka wazi VITE_* pekee. Usitumie prefix ya jumla ya SUPABASE_*,
  // kwa sababu inaweza kupeleka service-role/secret variables kwenye browser.
  build: {
    // Disable native CSS minification so builds work in Termux/Android
    // without requiring Lightning CSS or an additional esbuild package.
    cssMinify: false,
  },
})
