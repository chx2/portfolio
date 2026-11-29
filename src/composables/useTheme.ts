import { nextTick, ref } from 'vue'

const isDark = ref(document.documentElement.classList.contains('dark'))

let activeTransition: ViewTransition | undefined

export function useTheme() {
  function apply() {
    isDark.value = !isDark.value
    document.documentElement.classList.toggle('dark', isDark.value)
    localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
  }

  function toggle() {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduceMotion) {
      apply()
      return
    }

    // Cross-fade the whole page at once rather than element by element
    const root = document.documentElement
    root.classList.add('theme-switching')
    const transition = document.startViewTransition(async () => {
      apply()
      await nextTick()
    })
    activeTransition = transition
    // `ready` rejects when the browser skips the animation; the theme still applies
    transition.ready.catch(() => {})
    transition.finished.finally(() => {
      if (activeTransition === transition) root.classList.remove('theme-switching')
    })
  }

  return { isDark, toggle }
}
