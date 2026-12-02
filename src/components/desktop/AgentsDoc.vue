<script setup lang="ts">
import { AGENTS_MD } from '@/data/desktop'
</script>

<template>
  <article class="md" aria-label="AGENTS.md">
    <h3 class="h1"><span class="mark" aria-hidden="true"># </span>AGENTS.md</h3>
    <p class="intro">{{ AGENTS_MD.intro }}</p>
    <section v-for="section in AGENTS_MD.sections" :key="section.heading">
      <h4 class="h2"><span class="mark" aria-hidden="true">## </span>{{ section.heading }}</h4>
      <ul>
        <li v-for="line in section.lines" :key="line"><span class="mark" aria-hidden="true">- </span>{{ line }}</li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.md {
  max-width: 72ch;
}
.md p,
.md ul,
.md h3,
.md h4 {
  margin: 0;
}
.mark {
  color: var(--term-faint);
}
.h1 {
  font-size: 18px;
  color: var(--term-strong);
}
.intro {
  margin-top: 6px !important;
  color: var(--term-muted);
}
section {
  margin-top: 18px;
}
.h2 {
  margin-bottom: 6px !important;
  font-size: inherit;
  color: var(--term-accent);
}
ul {
  padding: 0;
  list-style: none;
}
li {
  padding-left: 2ch;
  text-indent: -2ch;
}
li + li {
  margin-top: 4px;
}
</style>
