<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { HOP_SECONDS, LOCK_AT } from '@/data/crispy'

const props = defineProps<{
  /** 0 (helpful) to LOCK_AT (done with you) */
  anger: number
  message: string
  hint?: string
  /** Lets him grow, hop and rattle; off for reduced motion */
  erratic?: boolean
}>()
const emit = defineEmits<{ dismiss: [] }>()

// A golden crisp that browns as he gets angrier
const FILLS = ['#f6c453', '#f6c453', '#f3a43b', '#f0863a', '#e8643a', '#d9412f']
/** Positive tilts the inner ends of the brows down: angrier */
const BROWS = [-3, -3, 0, 3, 5, 7]

const level = computed(() => Math.max(0, Math.min(LOCK_AT, props.anger)))
const fill = computed(() => FILLS[level.value])
const brow = computed(() => BROWS[level.value])
const mood = computed(() => (level.value <= 1 ? 'smile' : level.value === 2 ? 'flat' : level.value === 3 ? 'frown' : 'shout'))
const reply = computed(() => (level.value >= LOCK_AT ? 'Fine.' : 'Sorry, Crispy'))

// --- Getting erratic ---

/** He swells as he gets angrier: the bubble's text and the crisp itself */
const SCALES = [1, 1, 1.08, 1.18, 1.3, 1.45]
const scale = computed(() => (props.erratic ? SCALES[level.value] : 1))

const root = ref<HTMLElement | null>(null)
/** Offset from his corner; negative is up and to the left */
const hop = ref({ x: 0, y: 0 })
/** Holding still while pointed at or focused, so the reply button can be caught */
const held = ref(false)
let hopTimer: ReturnType<typeof setTimeout> | undefined

function nextHop() {
  clearTimeout(hopTimer)
  const seconds = HOP_SECONDS[level.value]
  if (!props.erratic || !seconds) {
    hop.value = { x: 0, y: 0 }
    return
  }
  hopTimer = setTimeout(() => {
    if (!held.value && root.value) {
      const rect = root.value.getBoundingClientRect()
      // Anywhere he still fits on screen, staying clear of the menu bar
      const roomX = Math.max(0, window.innerWidth - rect.width - 40)
      const roomY = Math.max(0, window.innerHeight - rect.height - 160)
      hop.value = { x: -Math.round(Math.random() * roomX), y: -Math.round(Math.random() * roomY) }
    }
    nextHop()
  }, seconds * 1000)
}

watch(level, nextHop)
onMounted(nextHop)
onUnmounted(() => clearTimeout(hopTimer))

function onFocusOut(e: FocusEvent) {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) held.value = false
}

defineExpose({ hop })
</script>

<template>
  <aside
    ref="root"
    class="crispy terminal"
    :class="[`anger-${level}`, { erratic }]"
    :style="{ '--crispy-scale': scale, transform: `translate(${hop.x}px, ${hop.y}px)` }"
    role="status"
    aria-label="Crispy, the file assistant"
    @pointerenter="held = true"
    @pointerleave="held = false"
    @focusin="held = true"
    @focusout="onFocusOut"
  >
    <div class="bubble">
      <p class="name t-accent">Crispy</p>
      <p class="message">{{ message }}</p>
      <p v-if="hint" class="hint t-muted">{{ hint }}</p>
      <button type="button" class="reply" @click="emit('dismiss')">{{ reply }}</button>
    </div>

    <svg class="character" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g v-if="level >= 4" class="steam">
        <circle cx="24" cy="10" r="4" />
        <circle cx="76" cy="8" r="5" />
        <circle cx="50" cy="4" r="3.5" />
      </g>
      <g class="body">
        <path
          class="chip"
          :style="{ fill }"
          d="M50 9C63 6 80 12 88 25c9 13 7 30 2 43-6 15-20 25-38 25-17 1-33-6-41-21C3 58 5 40 13 27 21 15 36 11 50 9Z"
        />
        <path class="ridge" d="M18 30c8-5 14 5 22 0s14-5 22 0 14 5 22 0M14 50c8-5 14 5 22 0s14-5 22 0 14 5 22 0M20 72c8-5 14 5 22 0s14-5 22 0 14 5 18 0" />
        <circle class="salt" cx="30" cy="22" r="1.4" />
        <circle class="salt" cx="70" cy="80" r="1.4" />
        <circle class="salt" cx="80" cy="40" r="1.2" />

        <circle class="eye" cx="37" cy="45" r="10" />
        <circle class="eye" cx="63" cy="45" r="10" />
        <circle class="pupil" cx="35" cy="46" r="4" />
        <circle class="pupil" cx="61" cy="46" r="4" />
        <path class="brow" :d="`M27 ${31 - brow}L46 ${31 + brow}M54 ${31 + brow}L73 ${31 - brow}`" />

        <path v-if="mood === 'smile'" class="mouth" d="M39 66q11 10 22 0" />
        <path v-else-if="mood === 'flat'" class="mouth" d="M40 69h20" />
        <path v-else-if="mood === 'frown'" class="mouth" d="M39 72q11-9 22 0" />
        <path v-else class="mouth open" d="M39 72q11-14 22 0q-11 8-22 0Z" />
      </g>
    </svg>
  </aside>
</template>

<style scoped>
.crispy {
  --crispy-scale: 1;
  position: fixed;
  right: 20px;
  bottom: 104px;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  max-width: min(calc(420px * var(--crispy-scale)), calc(100vw - 24px));
  font-size: calc(13px * var(--crispy-scale));
  line-height: 1.5;
  /* Hops between spots with a little overshoot */
  transition: transform 0.45s var(--ease-spring);
}
.bubble {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 40px;
  padding: 12px 14px;
  border: 1px solid var(--term-border);
  border-radius: 12px;
  background: var(--term-window);
  box-shadow: 0 16px 40px -16px rgba(0, 0, 0, 0.45);
  animation: crispy-pop 0.35s var(--ease-spring) both;
}
/* The tail points at Crispy */
.bubble::after {
  content: '';
  position: absolute;
  right: -7px;
  bottom: 18px;
  width: 12px;
  height: 12px;
  border-right: 1px solid var(--term-border);
  border-bottom: 1px solid var(--term-border);
  background: var(--term-window);
  transform: rotate(-45deg);
}
.bubble p {
  margin: 0;
}
.name {
  font-size: 0.85em;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.message {
  color: var(--term-strong);
}
.hint {
  font-size: 0.92em;
}

/* Past patience: the bubble rattles, then he shouts */
.erratic.anger-4 .bubble {
  animation: crispy-pop 0.35s var(--ease-spring) both, crispy-rattle 0.9s ease-in-out 0.35s infinite;
}
.erratic.anger-5 .bubble {
  border-color: #d9412f;
  box-shadow: 0 0 0 2px rgba(217, 65, 47, 0.25), 0 16px 40px -16px rgba(0, 0, 0, 0.45);
  animation: crispy-pop 0.35s var(--ease-spring) both, crispy-rattle 0.35s linear 0.35s infinite;
}
.anger-5 .bubble::after {
  border-color: #d9412f;
}
.erratic.anger-5 .message {
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}
.reply {
  margin-top: 2px;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--term-border);
  border-bottom-width: 3px;
  border-radius: 8px;
  background: var(--term-raised);
  color: var(--term-text);
  font: inherit;
  font-size: 0.92em;
  cursor: pointer;
}
.reply:hover,
.reply:focus-visible {
  border-color: var(--term-accent);
  background: var(--term-accent-bg);
  outline: none;
}

.character {
  flex: none;
  width: calc(92px * var(--crispy-scale));
  height: calc(92px * var(--crispy-scale));
  overflow: visible;
  animation: crispy-in 0.5s var(--ease-spring) both;
}
.body {
  transform-origin: 50% 90%;
  animation: crispy-bob 2.4s ease-in-out infinite;
}
.anger-3 .body,
.anger-4 .body {
  animation: crispy-shake 0.5s ease-in-out infinite;
}
.anger-5 .body {
  animation: crispy-shake 0.22s linear infinite;
}
.chip {
  stroke: rgba(120, 70, 0, 0.45);
  stroke-width: 1.5;
  transition: fill 0.4s;
}
.ridge {
  fill: none;
  stroke: rgba(120, 70, 0, 0.22);
  stroke-width: 2;
  stroke-linecap: round;
}
.salt {
  fill: rgba(255, 255, 255, 0.85);
}
.eye {
  fill: #fff;
  stroke: #3b2a12;
  stroke-width: 1.5;
}
.pupil {
  fill: #1a1207;
}
.brow,
.mouth {
  fill: none;
  stroke: #3b2a12;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.mouth.open {
  fill: #5a1a10;
}
.steam circle {
  fill: var(--term-faint);
  animation: crispy-steam 1.1s ease-out infinite;
}
.steam circle:nth-child(2) {
  animation-delay: 0.35s;
}
.steam circle:nth-child(3) {
  animation-delay: 0.7s;
}

@keyframes crispy-pop { from { opacity: 0; transform: translateY(8px) scale(0.92); } to { opacity: 1; transform: none; } }
@keyframes crispy-in { from { opacity: 0; transform: translateY(30px) rotate(-12deg); } to { opacity: 1; transform: none; } }
@keyframes crispy-bob { 50% { transform: translateY(-4px) rotate(2deg); } }
@keyframes crispy-shake { 25% { transform: translateX(-2px) rotate(-3deg); } 75% { transform: translateX(2px) rotate(3deg); } }
@keyframes crispy-rattle { 0%, 100% { transform: none; } 20% { transform: translate(-1px, 1px) rotate(-0.6deg); } 40% { transform: translate(2px, -1px) rotate(0.8deg); } 60% { transform: translate(-2px, 0) rotate(-0.4deg); } 80% { transform: translate(1px, 1px) rotate(0.5deg); } }
@keyframes crispy-steam { from { opacity: 0.9; transform: translateY(6px); } to { opacity: 0; transform: translateY(-10px) scale(1.6); } }

@media (max-width: 639px) {
  .crispy {
    right: 8px;
    left: 8px;
    bottom: 92px;
    max-width: none;
  }
  .bubble {
    flex: 1;
  }
  .character {
    width: calc(72px * var(--crispy-scale));
    height: calc(72px * var(--crispy-scale));
  }
}
</style>
