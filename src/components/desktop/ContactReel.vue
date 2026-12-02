<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { contactLines } from '@/data/terminal'
import { REEL_SCENE_SECONDS } from '@/data/desktop'

/**
 * say-hello.mp4: a looping "video" that cuts between contact methods, with a
 * chaptered scrubber. Playback holds while the link is pointed at or focused,
 * so it stays still long enough to click.
 */
const TICK_MS = 100
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const GLYPHS: Record<string, string> = { email: '@', github: '</>', linkedin: 'in' }
const CTA: Record<string, string> = { email: 'send an email', github: 'browse the repos', linkedin: 'connect' }

// Kept in whole milliseconds; summing 0.1s steps would drift short of each cut
const SCENE_MS = REEL_SCENE_SECONDS * 1000
const totalMs = contactLines.length * SCENE_MS
const elapsedMs = ref(0)
const playing = ref(!reducedMotion)
const held = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

const index = computed(() => Math.min(contactLines.length - 1, Math.floor(elapsedMs.value / SCENE_MS)))
const scene = computed(() => contactLines[index.value])

function fill(i: number): number {
  return Math.min(1, Math.max(0, (elapsedMs.value - i * SCENE_MS) / SCENE_MS))
}

function timecode(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `0:${String(s).padStart(2, '0')}`
}

function tick() {
  if (!playing.value || held.value) return
  elapsedMs.value = (elapsedMs.value + TICK_MS) % totalMs
}

function seek(i: number) {
  elapsedMs.value = i * SCENE_MS
}

onMounted(() => {
  timer = setInterval(tick, TICK_MS)
})
onUnmounted(() => clearInterval(timer))

defineExpose({ elapsedMs, playing, index })
</script>

<template>
  <div
    class="reel"
    role="region"
    aria-label="say-hello.mp4 player"
  >
    <div class="stage">
      <!-- Scenes cross-fade rather than out-in: out-in could stall with the old scene stuck
           on top (blocking the new link) when a cut landed mid-transition -->
      <Transition name="cut" :duration="{ enter: 350, leave: 250 }">
        <div :key="scene.label" class="scene" :class="scene.label">
          <span class="backdrop" aria-hidden="true">{{ GLYPHS[scene.label] ?? '•' }}</span>
          <p class="kicker"><span class="t-accent">{{ String(index + 1).padStart(2, '0') }}</span> / {{ scene.label }}</p>
          <a
            class="value"
            :href="scene.href"
            @pointerenter="held = true"
            @pointerleave="held = false"
            @focus="held = true"
            @blur="held = false"
            v-bind="scene.external ? { target: '_blank', rel: 'noopener noreferrer' } : {}"
            :aria-label="scene.external ? `${scene.label}: ${scene.value} (opens in new tab)` : `${scene.label}: ${scene.value}`"
          >{{ scene.value }}</a>
          <p class="cta t-muted">{{ CTA[scene.label] ?? 'say hello' }} {{ scene.external ? '↗' : '→' }}</p>
        </div>
      </Transition>
      <span class="badge rec" aria-hidden="true"><span class="dot" :class="{ live: playing && !held }" />REC</span>
      <span class="badge tc" aria-hidden="true">{{ timecode(elapsedMs) }} / {{ timecode(totalMs) }}</span>
      <span class="grain" aria-hidden="true" />
    </div>

    <div class="controls">
      <button
        type="button"
        class="play"
        :aria-label="playing ? 'Pause' : 'Play'"
        @click="playing = !playing"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path v-if="playing" d="M4 3h3v10H4zM9 3h3v10H9z" />
          <path v-else d="M4.5 2.5v11l9-5.5z" />
        </svg>
      </button>
      <div class="chapters" role="group" aria-label="Chapters">
        <button
          v-for="(line, i) in contactLines"
          :key="line.label"
          type="button"
          class="chapter"
          :class="{ current: i === index }"
          :aria-label="`Jump to ${line.label}`"
          :aria-current="i === index ? 'true' : undefined"
          @click="seek(i)"
        >
          <span class="track"><span class="fill" :style="{ transform: `scaleX(${fill(i)})` }" /></span>
          <span class="chapter-label">{{ line.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* --- Stage: always a dark screen, like a video, in either theme --- */
.stage {
  position: relative;
  aspect-ratio: 16 / 9;
  max-height: 60vh;
  border-radius: 8px;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 30% 20%, rgba(34, 211, 238, 0.14), transparent 60%),
    radial-gradient(ellipse at 80% 90%, rgba(74, 222, 128, 0.1), transparent 55%),
    #07080b;
  color: #f5f7fa;
  --term-accent: #22d3ee;
  --term-muted: #8b94a3;
}
.scene {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 0 8%;
  animation: reel-push 3.5s linear both;
}
.backdrop {
  position: absolute;
  right: 6%;
  bottom: -8%;
  font-size: clamp(120px, 26vw, 240px);
  font-weight: 700;
  line-height: 1;
  color: rgba(255, 255, 255, 0.05);
  animation: reel-drift 3.5s var(--ease-out) both;
  pointer-events: none;
}
.kicker {
  margin: 0;
  font-size: 12px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #8b94a3;
  animation: reel-slide 0.6s var(--ease-out) 0.1s both;
}
.value {
  position: relative;
  align-self: flex-start;
  max-width: 100%;
  font-size: clamp(18px, 3.6vw, 34px);
  font-weight: 700;
  line-height: 1.2;
  color: inherit;
  overflow-wrap: anywhere;
  text-decoration: none;
  animation: term-wipe 0.7s var(--ease-out) 0.25s both;
}
.value::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -4px;
  height: 2px;
  background: #22d3ee;
  transform-origin: left;
  animation: reel-underline 0.6s var(--ease-out) 0.8s both;
}
.value:hover,
.value:focus-visible {
  color: #22d3ee;
  outline: none;
}
.cta {
  margin: 0;
  font-size: 13px;
  animation: reel-slide 0.6s var(--ease-out) 0.9s both;
}
.badge {
  position: absolute;
  top: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.65);
  font-variant-numeric: tabular-nums;
}
.rec {
  left: 14px;
}
.tc {
  right: 14px;
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6b7280;
}
.dot.live {
  background: #ff5f57;
  animation: term-pulse 1.2s ease-in-out infinite;
}
/* Faint scanlines so it reads as footage */
.grain {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 0 1px, transparent 1px 3px);
  pointer-events: none;
}

.cut-enter-active {
  transition: opacity 0.35s ease;
}
.cut-leave-active {
  pointer-events: none;
  transition: opacity 0.25s ease, filter 0.25s ease;
}
.cut-enter-from,
.cut-leave-to {
  opacity: 0;
}
.cut-leave-to {
  filter: blur(6px);
}

@keyframes reel-push { from { transform: scale(1.04); } to { transform: none; } }
@keyframes reel-drift { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
@keyframes reel-slide { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: none; } }
@keyframes reel-underline { from { transform: scaleX(0); } to { transform: scaleX(1); } }

/* --- Controls --- */
.controls {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.play {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--term-border);
  border-radius: 50%;
  background: var(--term-raised);
  color: var(--term-text);
  cursor: pointer;
}
.play:hover,
.play:focus-visible {
  border-color: var(--term-accent);
  color: var(--term-accent);
  outline: none;
}
.play svg {
  width: 14px;
  height: 14px;
  fill: currentColor;
}
.chapters {
  flex: 1;
  display: flex;
  gap: 4px;
}
.chapter {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 15px 0 0;
  border: 0;
  background: none;
  color: var(--term-muted);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.track {
  display: block;
  height: 4px;
  border-radius: 2px;
  background: var(--term-raised);
  overflow: hidden;
  transition: height 0.15s;
}
.chapter:hover .track,
.chapter:focus-visible .track {
  height: 6px;
  margin-top: -2px;
}
.fill {
  display: block;
  height: 100%;
  background: var(--term-accent);
  transform-origin: left;
}
.chapter.current {
  color: var(--term-strong);
}
.chapter:focus-visible {
  outline: none;
  color: var(--term-accent);
}

/* --- Phone: a portrait story that fills the screen, with thumb-sized controls --- */
@media (max-width: 639px) {
  .reel {
    min-height: 100%;
  }
  .stage {
    aspect-ratio: 4 / 5;
    max-height: calc(100dvh - 260px);
    border-radius: 14px;
  }
  .scene {
    padding: 0 10%;
  }
  .value {
    font-size: 24px;
  }
  .cta {
    font-size: 14px;
  }
  .play {
    width: 44px;
    height: 44px;
  }
  .chapter {
    min-height: 44px;
    padding-top: 20px;
    font-size: 12px;
  }
}
</style>
