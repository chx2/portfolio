import { onScopeDispose, ref, type Ref } from 'vue'

/** Same breakpoint as the components' phone media queries */
export const PHONE_QUERY = '(max-width: 639px)'

/** Tracks a media query, live; false where matchMedia doesn't exist */
export function useMediaQuery(query: string): Ref<boolean> {
  const mql = typeof window !== 'undefined' ? window.matchMedia?.(query) : undefined
  const matches = ref(mql?.matches ?? false)
  const update = (e: MediaQueryListEvent) => (matches.value = e.matches)
  mql?.addEventListener?.('change', update)
  onScopeDispose(() => mql?.removeEventListener?.('change', update))
  return matches
}

/** True while the screen is phone-sized: the desktop turns into a home screen */
export function usePhoneLayout(): Ref<boolean> {
  return useMediaQuery(PHONE_QUERY)
}

/** An app being swiped home shrinks and rises with the finger */
export function liftStyle(px: number): Record<string, string> | undefined {
  if (px <= 0) return undefined
  const scale = 1 - Math.min(px, 300) / 1000
  return {
    transform: `translateY(${-Math.round(px * 0.6)}px) scale(${scale.toFixed(3)})`,
    transformOrigin: '50% 100%',
    borderRadius: '24px',
    overflow: 'hidden',
    transition: 'none',
  }
}

/**
 * The part of the screen the on-screen keyboard leaves visible. Android can
 * resize the page itself (see interactive-widget in index.html); iOS only
 * shrinks the visual viewport, so a full-height app has to follow it.
 */
export function useVisualViewport() {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null
  const height = ref<number | null>(vv?.height ?? null)
  const top = ref(vv?.offsetTop ?? 0)
  function update() {
    if (!vv) return
    height.value = vv.height
    top.value = vv.offsetTop
  }
  vv?.addEventListener('resize', update)
  vv?.addEventListener('scroll', update)
  onScopeDispose(() => {
    vv?.removeEventListener('resize', update)
    vv?.removeEventListener('scroll', update)
  })
  return { height, top }
}
