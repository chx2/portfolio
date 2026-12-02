<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { LOCK_AT, RESET_DURATION, RESET_STEPS } from '@/data/crispy'

const props = defineProps<{ strikes: number }>()
const emit = defineEmits<{ run: [] }>()

const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const TICK_MS = 50

type Status = 'idle' | 'running' | 'done'
const status = ref<Status>('idle')
const elapsed = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

const progress = computed(() => Math.min(1, elapsed.value / RESET_DURATION))
/** Steps printed so far, one more every quarter of the run */
const shown = computed(() => RESET_STEPS.slice(0, Math.min(RESET_STEPS.length, Math.floor(progress.value * RESET_STEPS.length) + 1)))

function finish() {
  clearInterval(timer)
  timer = undefined
  elapsed.value = RESET_DURATION
  status.value = 'done'
  emit('run')
}

function run() {
  if (status.value === 'running' || props.strikes === 0) return
  status.value = 'running'
  elapsed.value = 0
  if (reducedMotion) {
    finish()
    return
  }
  timer = setInterval(() => {
    elapsed.value += TICK_MS
    if (elapsed.value >= RESET_DURATION) finish()
  }, TICK_MS)
}

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <div class="exe">
    <header class="banner">
      <svg class="emblem" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
      </svg>
      <div>
        <h3 class="t-strong">Crispy Strike Remover</h3>
        <p class="t-muted">v1.0 · unlicensed · Crispy does not endorse this software</p>
      </div>
    </header>

    <dl class="record">
      <dt class="t-muted">strikes on record</dt>
      <dd :class="strikes >= LOCK_AT ? 't-amber' : 't-strong'">{{ status === 'done' ? 0 : strikes }} / {{ LOCK_AT }}</dd>
      <dt class="t-muted">editing</dt>
      <dd :class="strikes >= LOCK_AT && status !== 'done' ? 't-amber' : 't-green'">{{ strikes >= LOCK_AT && status !== 'done' ? 'locked' : 'allowed' }}</dd>
    </dl>

    <div v-if="status !== 'idle'" class="console" role="log" aria-label="reset-crispy.exe output">
      <p v-for="step in shown" :key="step" class="t-line-in"><span class="t-faint" aria-hidden="true">&gt; </span>{{ step }}</p>
      <p v-if="status === 'done'" class="t-green t-line-in">✓ Done. Crispy has forgotten everything. Allegedly.</p>
      <div class="bar" role="progressbar" aria-label="Reset progress" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(progress * 100)">
        <span :style="{ transform: `scaleX(${progress})` }" />
      </div>
    </div>

    <p v-if="strikes === 0 && status === 'idle'" class="t-muted">No strikes on record. Crispy has nothing on you. Yet.</p>

    <button type="button" class="run" :disabled="status === 'running' || (strikes === 0 && status === 'idle') || status === 'done'" @click="run">
      {{ status === 'running' ? 'Running…' : status === 'done' ? 'Finished' : 'Run reset-crispy.exe' }}
    </button>
  </div>
</template>

<style scoped>
.exe {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  max-width: 560px;
}
.exe p,
.exe h3 {
  margin: 0;
}
.banner {
  display: flex;
  align-items: center;
  gap: 14px;
}
.banner h3 {
  font-size: 16px;
}
.banner p {
  font-size: 12px;
}
.emblem {
  flex: none;
  width: 40px;
  height: 40px;
  padding: 8px;
  border-radius: 10px;
  background: var(--term-accent-bg);
  fill: none;
  stroke: var(--term-accent);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.record {
  display: grid;
  grid-template-columns: max-content auto;
  gap: 4px 20px;
  margin: 0;
}
.record dd {
  margin: 0;
  font-weight: 700;
}
.console {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid var(--term-rule);
  border-radius: 8px;
  background: var(--term-raised);
  font-size: 13px;
}
.bar {
  height: 6px;
  margin-top: 8px;
  border-radius: 3px;
  background: var(--term-rule);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--term-accent);
  transform-origin: left;
  transition: transform 0.05s linear;
}
.run {
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid var(--term-border);
  border-bottom-width: 3px;
  border-radius: 8px;
  background: var(--term-raised);
  color: var(--term-text);
  font: inherit;
  cursor: pointer;
}
.run:hover:not(:disabled),
.run:focus-visible {
  border-color: var(--term-accent);
  background: var(--term-accent-bg);
  outline: none;
}
.run:disabled {
  cursor: default;
  opacity: 0.6;
}
</style>
