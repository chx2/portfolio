<script setup lang="ts">
import type { ToolCall } from '@/data/terminal'

defineProps<{ call: ToolCall; status: 'running' | 'done' | 'interrupted' }>()
</script>

<template>
  <div class="tool t-line-in">
    <p><span class="dot" :class="status" aria-hidden="true">●</span> <strong class="t-strong">{{ call.tool }}</strong><span class="t-muted">(</span>{{ call.arg }}<span class="t-muted">)</span></p>
    <p v-if="status !== 'running'" class="result t-muted t-indent t-fade-up">
      └ {{ status === 'interrupted' ? 'Interrupted by user' : call.result }}
    </p>
  </div>
</template>

<style scoped>
.tool p {
  margin: 0;
  overflow-wrap: anywhere;
}
.dot {
  color: var(--term-amber);
  animation: term-pulse 0.8s ease-in-out infinite;
}
.dot.done {
  color: var(--term-green);
  animation: none;
}
.dot.interrupted {
  color: var(--term-muted);
  animation: none;
}
</style>
