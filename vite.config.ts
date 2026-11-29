import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import { staticContentPlugin } from './plugins/staticContent.ts'
import { fetchPinnedProjects } from './plugins/githubPins.ts'
import { contact } from './src/data/contact.ts'

export default defineConfig(async ({ isPreview }) => {
  // `vite preview` serves an existing build, so it has no use for fresh pins
  const pinned = isPreview ? [] : await fetchPinnedProjects(contact.github.url, process.env.GITHUB_TOKEN)

  return {
    plugins: [vue(), staticContentPlugin(pinned)],
    define: {
      __PINNED_PROJECTS__: JSON.stringify(pinned),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
