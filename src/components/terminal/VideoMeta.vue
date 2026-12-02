<script setup lang="ts">
import { computed } from 'vue'
import { contactLines, VIDEO_META } from '@/data/terminal'
import { REEL_SCENE_SECONDS } from '@/data/desktop'

/** /contact: ffprobe-style metadata for say-hello.mp4, with the contact details in its tags */
const props = defineProps<{ shown: number }>()

const rows = computed(() => contactLines.slice(0, props.shown))
const duration = (() => {
  const total = Math.round(contactLines.length * REEL_SCENE_SECONDS * 100) / 100
  return `00:00:${total.toFixed(2).padStart(5, '0')}`
})()
</script>

<template>
  <section class="meta t-indent" aria-label="Contact">
    <h2 class="sr-only">Contact</h2>
    <p class="t-muted">Input #0, mov,mp4,m4a, from '<span class="t-strong">{{ VIDEO_META.file }}</span>':</p>
    <p class="t-muted pad1">Metadata:</p>
    <p class="pad2"><span class="key">title</span><span class="t-faint">: </span>{{ VIDEO_META.title }}</p>
    <p class="pad2"><span class="key">artist</span><span class="t-faint">: </span>Chris Hackett</p>
    <ul class="pad2">
      <li v-for="line in rows" :key="line.label" class="t-line-in">
        <span class="key">{{ line.label }}</span><span class="t-faint">: </span>
        <a
          :href="line.href"
          v-bind="line.external ? { target: '_blank', rel: 'noopener noreferrer' } : {}"
          :aria-label="line.external ? `${line.label}: ${line.value} (opens in new tab)` : `${line.label}: ${line.value}`"
        >{{ line.value }}</a>
      </li>
    </ul>
    <template v-if="shown >= contactLines.length">
      <p class="t-muted pad1 t-fade-up">Duration: {{ duration }}, start: 0.000000, bitrate: {{ VIDEO_META.bitrate }}</p>
      <p class="t-muted pad2 t-fade-up">Stream #0:0: Video: {{ VIDEO_META.video }}</p>
      <p class="t-muted pad2 t-fade-up">Stream #0:1: Audio: {{ VIDEO_META.audio }}</p>
    </template>
  </section>
</template>

<style scoped>
.meta p,
.meta ul {
  margin: 0;
  padding-right: 0;
}
.meta ul {
  list-style: none;
}
.pad1 {
  padding-left: 2ch;
}
.pad2 {
  padding-left: 4ch;
}
.key {
  display: inline-block;
  min-width: 9ch;
  color: var(--term-key);
}
a {
  color: var(--term-strong);
  text-decoration: underline;
  text-decoration-color: var(--term-faint);
  text-underline-offset: 3px;
  overflow-wrap: anywhere;
}
a:hover,
a:focus-visible {
  color: var(--term-accent);
  text-decoration-color: currentColor;
}
</style>
