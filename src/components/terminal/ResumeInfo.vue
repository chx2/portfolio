<script setup lang="ts">
import { computed } from 'vue'
import { resumeLines } from '@/data/terminal'
import { useResumeDownload } from '@/composables/useResumeDownload'

/** /resume: pdfinfo-style details for resume.pdf, then a button that downloads it */
const props = defineProps<{ shown: number }>()

const rows = computed(() => resumeLines.slice(0, props.shown))
const { preparing, failed, download } = useResumeDownload()
</script>

<template>
  <section class="info t-indent" aria-label="Résumé">
    <h2 class="sr-only">Résumé</h2>
    <p v-for="line in rows" :key="line.label" class="t-line-in">
      <span class="key">{{ line.label }}</span><span class="t-faint">: </span>{{ line.value }}
    </p>
    <div v-if="shown >= resumeLines.length" class="actions t-fade-up">
      <button type="button" class="download" :disabled="preparing" @click="download">
        <span aria-hidden="true">↓</span> {{ preparing ? 'Preparing…' : 'Download PDF' }}
      </button>
      <span v-if="failed" class="t-amber" role="alert">Couldn't build the PDF. Try again?</span>
    </div>
  </section>
</template>

<style scoped>
.info p {
  margin: 0;
}
.key {
  display: inline-block;
  min-width: 9ch;
  color: var(--term-key);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 10px;
}
.download {
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--term-accent);
  border-radius: 8px;
  background: var(--term-accent-bg);
  color: var(--term-accent);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.download:hover:not(:disabled) {
  text-decoration: underline;
}
.download:focus-visible {
  outline: 2px solid var(--term-accent);
  outline-offset: 2px;
}
.download:disabled {
  cursor: progress;
  opacity: 0.7;
}
</style>
