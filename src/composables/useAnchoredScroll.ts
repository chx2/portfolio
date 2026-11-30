import { nextTick, onMounted, onScopeDispose, ref, type Ref } from 'vue'

export interface AnchoredScrollOptions {
  /** Matches the rows that should glide to the top when they appear (sent prompts) */
  anchorSelector: string
  /** Gap left above an anchored row, in px */
  topGap?: number
  /** Share of the remaining distance covered per 60 fps frame (0–1) */
  stiffness?: number
  reducedMotion?: boolean
}

/**
 * Chat-style scrolling for the terminal log.
 *
 * When a prompt is sent, the log glides until that prompt sits at the top and
 * the answer fills in below it. A spacer under the content makes room for that
 * even when the answer is short. Once the answer outgrows the view, the log
 * follows its newest line instead. Scrolling by hand pauses all of this until
 * the next prompt.
 *
 * The glide eases toward a moving target every frame rather than calling
 * `scrollTo({ behavior: 'smooth' })` per update, which restarts the browser's
 * animation on every streamed word and stutters.
 */
export function useAnchoredScroll(
  container: Ref<HTMLElement | null>,
  content: Ref<HTMLElement | null>,
  options: AnchoredScrollOptions,
) {
  const spacer = ref(0)
  const topGap = options.topGap ?? 16
  const stiffness = options.stiffness ?? 0.16

  let anchored = false
  let paused = false
  let target = 0
  let position = 0
  let frame = 0
  let lastTime = 0
  let observer: ResizeObserver | undefined

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }

  function step(time: number) {
    const el = container.value
    if (!el || paused) {
      frame = 0
      return
    }
    const dt = Math.min(64, time - lastTime)
    lastTime = time
    const distance = target - position
    if (Math.abs(distance) < 0.5) {
      position = target
      el.scrollTop = target
      frame = 0
      return
    }
    position += distance * (1 - Math.pow(1 - stiffness, dt / (1000 / 60)))
    el.scrollTop = position
    frame = requestAnimationFrame(step)
  }

  function glideTo(next: number) {
    const el = container.value
    if (!el) return
    target = next
    if (options.reducedMotion || typeof requestAnimationFrame !== 'function') {
      // Wait for the spacer to render, or the browser clamps the jump
      nextTick(() => {
        if (container.value) container.value.scrollTop = target
      })
      return
    }
    if (frame) return
    position = el.scrollTop
    lastTime = performance.now()
    frame = requestAnimationFrame(step)
  }

  /** Recomputes the spacer and scroll target from the current layout */
  function update() {
    const el = container.value
    const inner = content.value
    if (!el || !inner) return

    const padBottom = parseFloat(getComputedStyle(el).paddingBottom) || 0
    const contentBottom = inner.offsetTop + inner.offsetHeight + padBottom

    let anchorTop = 0
    if (anchored) {
      const rows = el.querySelectorAll<HTMLElement>(options.anchorSelector)
      const row = rows[rows.length - 1]
      if (row) anchorTop = Math.max(0, row.offsetTop - topGap)
    }

    // Room below the content so the anchored row can reach the top
    spacer.value = anchored ? Math.max(0, Math.round(anchorTop + el.clientHeight - contentBottom)) : 0
    if (paused) return

    const maxScroll = contentBottom + spacer.value - el.clientHeight
    const followBottom = contentBottom - el.clientHeight
    glideTo(Math.max(0, Math.min(maxScroll, Math.max(anchorTop, followBottom))))
  }

  /** Call when a new prompt is sent */
  function anchorToLatest() {
    anchored = true
    paused = false
  }

  /** Call when the log is cleared or restarted */
  function reset() {
    anchored = false
    paused = false
    stop()
    spacer.value = 0
    if (container.value) container.value.scrollTop = 0
  }

  /** Wire to wheel / touchmove / keyboard scrolling on the log */
  function onUserScroll() {
    if (!frame && !anchored) return
    paused = true
    stop()
  }

  onMounted(() => {
    if (content.value && typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => update())
      observer.observe(content.value)
      if (container.value) observer.observe(container.value)
    }
  })

  onScopeDispose(() => {
    stop()
    observer?.disconnect()
  })

  return { spacer, update, anchorToLatest, reset, onUserScroll }
}
