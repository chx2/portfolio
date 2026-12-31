import { onScopeDispose, ref, type Ref } from 'vue'

/**
 * A narrow viewport, or a phone on its side (wider than that, but still a small
 * touch screen). Device sizes, unlike viewport ones, don't change when the
 * on-screen keyboard opens. iOS reports them as if always upright, hence both.
 */
export const PHONE_QUERY = [
  '(max-width: 639px)',
  '(pointer: coarse) and (max-device-width: 500px)',
  '(pointer: coarse) and (max-device-height: 500px)',
].join(', ')

/** Tracks a media query, live; false where matchMedia doesn't exist */
export function useMediaQuery(query: string): Ref<boolean> {
  const mql = typeof window !== 'undefined' ? window.matchMedia?.(query) : undefined
  const matches = ref(mql?.matches ?? false)
  const update = (e: MediaQueryListEvent) => (matches.value = e.matches)
  mql?.addEventListener?.('change', update)
  onScopeDispose(() => mql?.removeEventListener?.('change', update))
  return matches
}

/** True while the screen is phone-sized: the terminal fills it and there is no desktop */
export function usePhoneLayout(): Ref<boolean> {
  return useMediaQuery(PHONE_QUERY)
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
