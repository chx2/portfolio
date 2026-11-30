<script setup lang="ts">
import { computed } from 'vue'
import { experience } from '@/data/experience'
import { shortHash } from '@/data/terminal'

const props = defineProps<{ shown: number }>()

const entries = computed(() =>
  experience.slice(0, props.shown).map(job => ({ ...job, hash: shortHash(`${job.company}:${job.role}`) })),
)
</script>

<template>
  <section class="log-out t-indent" aria-label="Experience">
    <h2 class="sr-only">Experience</h2>
    <article v-for="(job, i) in entries" :key="job.hash" class="entry t-line-in">
      <p class="head"><span class="t-amber" aria-hidden="true">* {{ job.hash }}</span> <span v-if="i === 0" class="ref t-accent" aria-hidden="true">(HEAD -&gt; main)</span><span class="t-muted">{{ job.period }}</span></p>
      <h3 class="role"><span class="t-strong">{{ job.role }}</span> <span class="t-muted">@ {{ job.company }}</span></h3>
      <ul>
        <li v-for="bullet in job.bullets" :key="bullet"><span class="t-faint" aria-hidden="true">│ </span><span class="t-muted">{{ bullet }}</span></li>
      </ul>
    </article>
  </section>
</template>

<style scoped>
.log-out {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.entry p,
.entry ul,
.role {
  margin: 0;
}
.ref {
  margin-right: 1ch;
}
.role {
  font-size: inherit;
  font-weight: 700;
}
.entry ul {
  padding: 0;
  list-style: none;
}
.entry li {
  display: flex;
}
.entry li > span:first-child {
  flex: none;
  white-space: pre;
}
</style>
