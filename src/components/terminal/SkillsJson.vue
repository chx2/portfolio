<script setup lang="ts">
import { computed } from 'vue'
import { skills } from '@/data/skills'

const props = defineProps<{ shown: number }>()

interface Line {
  key?: string
  value?: string
  text?: string
}

const lines = computed<Line[]>(() => {
  const all: Line[] = [
    { text: '{' },
    ...skills.map((group, i) => ({
      key: `"${group.category.toLowerCase()}"`,
      value: `[${group.items.map(item => `"${item}"`).join(', ')}]${i < skills.length - 1 ? ',' : ''}`,
    })),
    { text: '}' },
  ]
  return all.slice(0, props.shown)
})
</script>

<template>
  <section class="skills" aria-label="Skills">
    <h2 class="sr-only">Skills</h2>
    <!-- Screen readers get a plain list; the JSON is for sighted visitors -->
    <dl class="sr-only">
      <template v-for="group in skills" :key="group.category">
        <dt>{{ group.category }}</dt>
        <dd>{{ group.items.join(', ') }}</dd>
      </template>
    </dl>
    <div class="code" aria-hidden="true">
      <div v-for="(line, i) in lines" :key="i" class="line t-line-in">
        <span class="num">{{ i + 1 }}</span>
        <span v-if="line.text" class="t-muted">{{ line.text }}</span>
        <span v-else class="pair"><span class="key">{{ line.key }}</span><span class="t-muted">: </span><span class="value">{{ line.value }}</span></span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.skills {
  margin-left: 20px;
}
.code {
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid var(--term-rule);
  background: var(--term-chrome);
}
.line {
  display: grid;
  grid-template-columns: 2.5ch minmax(0, 1fr);
  gap: 12px;
}
.num {
  color: var(--term-faint);
  text-align: right;
}
/* Indented like JSON; wrapped arrays hang under the key */
.pair {
  display: block;
  padding-left: 4ch;
  text-indent: -2ch;
}
.key {
  color: var(--term-key);
}
.value {
  color: var(--term-string);
}

@media (max-width: 639px) {
  .skills {
    margin-left: 0;
  }
  .code {
    padding: 10px 12px;
    font-size: 12px;
  }
}
</style>
