<script setup lang="ts">
import { BOOT_TODOS } from '@/data/terminal'

defineProps<{ done: number }>()
</script>

<template>
  <div class="todos t-fade-up">
    <p><span aria-hidden="true" :class="done >= BOOT_TODOS.length ? 't-green' : 't-amber'">●</span> <strong class="t-strong">Update Todos</strong></p>
    <ul class="t-indent">
      <li v-for="(item, i) in BOOT_TODOS" :key="item" :class="{ checked: i < done }">
        <span class="t-faint" aria-hidden="true">{{ i === 0 ? '└ ' : '  ' }}</span><span :key="i < done ? 'on' : 'off'" class="box" aria-hidden="true">{{ i < done ? '☒' : '☐' }}</span> <span class="label">{{ item }}</span><span class="sr-only">{{ i < done ? ' (done)' : ' (pending)' }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.todos p {
  margin: 0;
}
.todos ul {
  margin: 0;
  list-style: none;
  white-space: pre;
}
.box {
  display: inline-block;
  color: var(--term-muted);
}
.checked .box {
  color: var(--term-green);
  animation: term-tick 0.35s var(--ease-spring) both;
}
.label {
  text-decoration: line-through;
  text-decoration-color: transparent;
  transition: color 0.2s, text-decoration-color 0.2s;
}
.checked .label {
  color: var(--term-muted);
  text-decoration-color: currentColor;
}
</style>
