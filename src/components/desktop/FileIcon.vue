<script setup lang="ts">
import type { FileKind } from '@/data/desktop'

defineProps<{ kind: FileKind | 'terminal' }>()
</script>

<template>
  <svg class="file-icon" :class="kind" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <template v-if="kind === 'video'">
      <rect class="sheet" x="4" y="9" width="40" height="30" rx="5" />
      <path class="perf" d="M4 15h40M4 33h40M11 9v6M19 9v6M27 9v6M35 9v6M11 33v6M19 33v6M27 33v6M35 33v6" />
      <path class="play" d="M21 19.5v9l7.5-4.5z" />
    </template>

    <template v-else-if="kind === 'exe'">
      <rect class="sheet" x="4" y="8" width="40" height="32" rx="5" />
      <path class="bar" d="M4 13a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v2H4z" />
      <path class="ink reset" d="M17 28a7 7 0 1 0 2.1-5M17 21v4h4" />
    </template>

    <template v-else-if="kind === 'terminal'">
      <rect class="sheet" x="4" y="8" width="40" height="32" rx="5" />
      <path class="bar" d="M4 13a5 5 0 0 1 5-5h30a5 5 0 0 1 5 5v2H4z" />
      <path class="ink" d="M12 23l5 4-5 4M21 31h9" />
    </template>

    <template v-else>
      <path class="sheet" d="M10 4h20l10 10v28a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
      <path class="fold" d="M30 4v8a2 2 0 0 0 2 2h8" />
      <text v-if="kind === 'json'" class="glyph" x="24" y="34">{ }</text>
      <text v-else-if="kind === 'markdown'" class="glyph" x="24" y="34">M↓</text>
      <template v-else-if="kind === 'pdf' || kind === 'docx'">
        <rect class="badge" x="4" y="25" width="28" height="13" rx="2" />
        <text class="badge-text" x="18" y="34.5">{{ kind === 'pdf' ? 'PDF' : 'DOC' }}</text>
        <path class="ink thin" d="M14 12h10M14 18h14" />
      </template>
      <path v-else-if="kind === 'log'" class="ink" d="M15 22h4m4 0h10M15 28h4m4 0h8M15 34h4m4 0h12" />
      <path v-else class="ink" d="M15 22h18M15 28h14M15 34h16" />
    </template>
  </svg>
</template>

<style scoped>
.file-icon {
  width: 48px;
  height: 48px;
  overflow: visible;
}
.sheet {
  fill: var(--term-window);
  stroke: var(--term-border);
  stroke-width: 1.5;
}
.fold {
  fill: var(--term-raised);
  stroke: var(--term-border);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.ink {
  fill: none;
  stroke: var(--term-muted);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.glyph {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 11px;
  font-weight: 700;
  text-anchor: middle;
}

.thin {
  stroke-width: 2;
}
.badge {
  stroke: none;
}
.pdf .badge {
  fill: #e5484d;
}
.docx .badge {
  fill: #3b82f6;
}
.badge-text {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 8.5px;
  font-weight: 700;
  fill: #fff;
  text-anchor: middle;
}
.video .sheet {
  fill: var(--term-chrome);
}
.perf {
  fill: none;
  stroke: var(--term-border);
  stroke-width: 1.5;
}
.play {
  fill: var(--term-accent);
}
.exe .bar {
  fill: var(--term-chrome);
  stroke: var(--term-border);
  stroke-width: 1.5;
}
.exe .reset {
  stroke: var(--term-amber);
}
.terminal .sheet {
  fill: var(--term-window);
}
.terminal .bar {
  fill: var(--term-chrome);
  stroke: var(--term-border);
  stroke-width: 1.5;
}
.terminal .ink {
  stroke: var(--term-accent);
}
.json .glyph {
  fill: var(--term-amber);
}
.markdown .glyph {
  fill: var(--term-accent);
}
.log .ink {
  stroke: var(--term-green);
}
</style>
