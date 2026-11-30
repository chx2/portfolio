import { onScopeDispose, watch, type Ref } from 'vue'

/** The `>▌` mark from public/favicon.svg, in a given accent color */
export function faviconSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#0B0D12"/><path d="M8 10l6 6-6 6" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="17" y="10" width="7" height="12" fill="${color}"/></svg>`
}

/**
 * Tints the tab icon amber while the terminal is working and back to cyan when
 * it's ready, so a background tab shows when an answer has finished.
 */
export function useStatusFavicon(busy: Ref<boolean>) {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) return
  const original = link.href
  const ready = `data:image/svg+xml,${encodeURIComponent(faviconSvg('#22D3EE'))}`
  const working = `data:image/svg+xml,${encodeURIComponent(faviconSvg('#FBBF24'))}`

  watch(busy, isBusy => {
    link.href = isBusy ? working : ready
  }, { immediate: true })

  onScopeDispose(() => {
    link.href = original
  })
}
