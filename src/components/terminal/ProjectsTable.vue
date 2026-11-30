<script setup lang="ts">
import { computed } from 'vue'
import { allProjects, PINNED_LABEL } from '@/data/allProjects'

const props = defineProps<{ shown: number }>()

const rows = computed(() => allProjects.slice(0, props.shown))
</script>

<template>
  <section class="projects" aria-label="Projects">
    <h2 class="sr-only">Projects</h2>
    <div class="row head t-muted" aria-hidden="true"><span>NAME</span><span>STACK</span><span>LINKS</span></div>
    <ul>
      <li v-for="project in rows" :key="project.title" class="row t-line-in">
        <div class="name">
          <h3 class="t-strong">{{ project.title }}</h3>
          <p v-if="project.isPinned" class="t-accent small">{{ PINNED_LABEL }}</p>
          <p v-if="project.description" class="t-muted small">{{ project.description }}</p>
        </div>
        <p class="stack t-muted"><span class="sr-only">Built with </span>{{ project.tech.join(' · ') }}</p>
        <p class="links">
          <a
            v-if="project.liveUrl"
            :href="project.liveUrl"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`${project.title} live site (opens in new tab)`"
            class="live"
          ><span aria-hidden="true">●</span> live ↗</a>
          <a
            v-if="project.repoUrl"
            :href="project.repoUrl"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`${project.title} source code on GitHub (opens in new tab)`"
            class="source"
          ><span aria-hidden="true">○</span> source ↗</a>
        </p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.projects {
  margin-left: 20px;
  border: 1px solid var(--term-border);
  border-radius: 8px;
  overflow: hidden;
}
.projects ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) 110px;
  gap: 16px;
  padding: 10px 14px;
}
.head {
  padding-block: 8px;
  border-bottom: 1px solid var(--term-border);
  font-size: 12px;
}
li.row + li.row {
  border-top: 1px solid var(--term-rule);
}
li.row:hover {
  background-color: var(--term-raised);
}
.row p,
.row h3 {
  margin: 0;
}
.row h3 {
  font-size: inherit;
  font-weight: 700;
}
.small {
  font-size: 12px;
  line-height: 1.5;
}
.name {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.links {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.links a {
  text-decoration: none;
  white-space: nowrap;
}
.live {
  color: var(--term-green);
}
.source {
  color: var(--term-muted);
}
.links a:hover,
.links a:focus-visible {
  color: var(--term-accent);
  text-decoration: underline;
}

@media (max-width: 639px) {
  .projects {
    margin-left: 0;
  }
  .head {
    display: none;
  }
  .row {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    padding: 12px 14px;
  }
  .stack {
    font-size: 12px;
  }
  .links {
    flex-direction: row;
    gap: 16px;
  }
  .links a {
    min-height: 32px;
    display: inline-flex;
    align-items: center;
    gap: 1ch;
  }
}
</style>
