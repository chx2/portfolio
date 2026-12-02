<script setup lang="ts">
import { ref } from 'vue'
import { resume } from '@/data/resume'
import { downloadResume } from '@/utils/resumePdf'

const preparing = ref(false)
const failed = ref(false)

async function download() {
  if (preparing.value) return
  preparing.value = true
  failed.value = false
  try {
    await downloadResume()
  } catch {
    failed.value = true
  } finally {
    preparing.value = false
  }
}
</script>

<template>
  <div class="pdf">
    <div class="toolbar">
      <span aria-hidden="true">Page 1 of 1</span>
      <span class="toolbar-right">
        <span v-if="failed" class="t-amber" role="alert">Couldn't build the PDF. Try again?</span>
        <button type="button" class="download" :disabled="preparing" @click="download">
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 2v8m0 0L4.5 6.5M8 10l3.5-3.5M3 13h10" /></svg>
          {{ preparing ? 'Preparing…' : 'Download PDF' }}
        </button>
      </span>
    </div>
    <article class="page" aria-label="Résumé">
      <header class="head">
        <h3 class="name">{{ resume.name }}</h3>
        <p class="role">{{ resume.title }}</p>
        <p class="contacts">
          <template v-for="(line, i) in resume.contacts" :key="line.label">
            <span v-if="i > 0" aria-hidden="true"> · </span>
            <a :href="line.href" v-bind="line.external ? { target: '_blank', rel: 'noopener noreferrer' } : {}">{{ line.value }}</a>
          </template>
        </p>
      </header>

      <section>
        <h4>Summary</h4>
        <p v-for="paragraph in resume.summary" :key="paragraph">{{ paragraph }}</p>
      </section>

      <section>
        <h4>Experience</h4>
        <div v-for="job in resume.experience" :key="`${job.company}:${job.role}`" class="item">
          <p class="item-head"><span><strong>{{ job.role }}</strong>, {{ job.company }}</span><span class="when">{{ job.period }}</span></p>
          <ul>
            <li v-for="bullet in job.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </div>
      </section>

      <section>
        <h4>Projects</h4>
        <div v-for="project in resume.projects" :key="project.title" class="item">
          <p class="item-head"><strong>{{ project.title }}</strong></p>
          <p v-for="url in project.links" :key="url" class="link">
            <a :href="url" target="_blank" rel="noopener noreferrer">{{ url }}</a>
          </p>
          <p v-if="project.description">{{ project.description }}</p>
          <p class="tech">{{ project.tech.join(' · ') }}</p>
        </div>
      </section>
    </article>
  </div>
</template>

<style scoped>
/* A PDF viewer: grey surround, a white sheet of paper in either theme */
.pdf {
  margin: -20px -24px;
  padding: 0 24px 28px;
  background: color-mix(in srgb, var(--term-faint) 35%, var(--term-raised));
}
.toolbar {
  position: sticky;
  /* Sticks to the scroller's edge, not inside its padding */
  top: -20px;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 0 -24px 20px;
  padding: 4px 8px 4px 16px;
  border-bottom: 1px solid var(--term-rule);
  background: var(--term-chrome);
  color: var(--term-muted);
  font-size: 11px;
}
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.download {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 10px;
  border: 1px solid var(--term-border);
  border-radius: 6px;
  background: var(--term-raised);
  color: var(--term-text);
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s, color 0.15s;
}
.download:hover:not(:disabled),
.download:focus-visible {
  border-color: var(--term-accent);
  background: var(--term-accent-bg);
  color: var(--term-accent);
  outline: none;
}
.download:disabled {
  cursor: progress;
  opacity: 0.7;
}
.download svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.page {
  max-width: 700px;
  margin: 0 auto;
  padding: 48px 56px;
  background: #fff;
  color: #1f2937;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  font-family: 'Times New Roman', Times, serif;
  font-size: 15px;
  line-height: 1.5;
}
.page p,
.page ul {
  margin: 0;
}
.head {
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 2px solid #0b0d12;
  text-align: center;
}
.name {
  margin: 0;
  font-size: 30px;
  letter-spacing: 0.04em;
  color: #0b0d12;
}
.role {
  font-size: 16px;
  font-style: italic;
  color: #4b5563;
}
.contacts {
  margin-top: 6px !important;
  font-size: 14px;
}
a {
  color: #0e7490;
}
section + section {
  margin-top: 18px;
}
h4 {
  margin: 0 0 8px;
  padding-bottom: 2px;
  border-bottom: 1px solid #d6dbe3;
  font-size: 13px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #0b0d12;
}
section > p + p {
  margin-top: 6px;
}
.item + .item {
  margin-top: 12px;
}
.item-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
}
.when {
  margin-left: auto;
  color: #5b6472;
}
ul {
  padding-left: 18px;
  list-style: disc;
}
li::marker {
  color: #a3abb8;
}
.link {
  font-size: 14px;
  overflow-wrap: anywhere;
}
.tech {
  font-size: 13.5px;
  color: #5b6472;
}

@media (max-width: 639px) {
  .pdf {
    margin: -16px;
    padding: 0 8px 16px;
  }
  .toolbar {
    top: -16px;
    margin: 0 -8px 12px;
  }
  .page {
    padding: 24px 20px;
    font-size: 14px;
  }
  .download {
    min-height: 40px;
    padding: 0 14px;
  }
}
</style>
