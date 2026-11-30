<script setup lang="ts">
import { computed } from 'vue'
import { contactLines } from '@/data/terminal'

const props = defineProps<{ shown: number }>()

const rows = computed(() => contactLines.slice(0, props.shown))
</script>

<template>
  <section class="contact" aria-label="Contact">
    <h2 class="sr-only">Contact</h2>
    <ul>
      <li v-for="(line, i) in rows" :key="line.label" class="t-line-in">
        <a
          :href="line.href"
          v-bind="line.external ? { target: '_blank', rel: 'noopener noreferrer' } : {}"
          :aria-label="line.external ? `${line.label}: ${line.value} (opens in new tab)` : `${line.label}: ${line.value}`"
        >
          <span class="num" aria-hidden="true">{{ i + 1 }}</span>
          <span class="plus" aria-hidden="true">+</span>
          <span class="label">{{ line.label }}</span>
          <span class="value">{{ line.value }}</span>
        </a>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.contact {
  margin-left: 20px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--term-rule);
}
.contact ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
a {
  display: flex;
  gap: 14px;
  min-height: 36px;
  align-items: center;
  padding: 4px 14px;
  background: var(--term-diff-bg);
  color: var(--term-diff-text);
  text-decoration: none;
}
a:hover .value,
a:focus-visible .value {
  text-decoration-color: currentColor;
}
.num {
  color: var(--term-diff-dim);
}
.plus {
  color: var(--term-green);
}
.label {
  flex: 0 0 9ch;
}
.value {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--term-strong);
  text-decoration: underline;
  text-decoration-color: var(--term-diff-dim);
  text-underline-offset: 3px;
}

@media (max-width: 639px) {
  .contact {
    margin-left: 0;
  }
  a {
    min-height: 44px;
  }
  .label {
    flex-basis: 8ch;
  }
}
</style>
