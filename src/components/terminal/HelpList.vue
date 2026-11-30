<script setup lang="ts">
import { computed } from 'vue'
import { COMMANDS, type CommandName } from '@/data/terminal'

const props = defineProps<{ shown: number }>()
defineEmits<{ run: [command: CommandName] }>()

const rows = computed(() => COMMANDS.slice(0, props.shown))
</script>

<template>
  <section class="help t-indent" aria-label="Commands">
    <h2 class="sr-only">Commands</h2>
    <ul>
      <li v-for="command in rows" :key="command.name" class="t-line-in">
        <button type="button" @click="$emit('run', command.name)">
          <span class="name t-accent">/{{ command.name }}</span><span class="t-muted">{{ command.description }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.help ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
button {
  display: flex;
  padding: 1px 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.name {
  display: inline-block;
  width: 14ch;
  flex: none;
}
button:hover .name,
button:focus-visible .name {
  text-decoration: underline;
}
</style>
