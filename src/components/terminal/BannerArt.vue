<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ lines: string[]; label: string }>()

// One character cell, in SVG units (a 1:2 terminal cell)
const CW = 6
const CH = 12

/**
 * Draws block-letter ASCII art as SVG: runs of █ become solid bars and the
 * box-drawing "shadow" characters become thin strokes. Text glyphs would only
 * line up in a font that has every box-drawing character at the same width.
 */
const art = computed(() => {
  const bars: { x: number; y: number; w: number }[] = []
  let shadow = ''

  props.lines.forEach((line, row) => {
    const chars = Array.from(line)
    const y = row * CH
    let runStart = -1

    chars.forEach((ch, col) => {
      if (ch === '█') {
        if (runStart < 0) runStart = col
      } else if (runStart >= 0) {
        bars.push({ x: runStart * CW, y, w: (col - runStart) * CW })
        runStart = -1
      }

      const x = col * CW
      const midX = x + CW / 2
      const midY = y + CH / 2
      switch (ch) {
        case '═': shadow += `M${x} ${midY}H${x + CW}`; break
        case '║': shadow += `M${midX} ${y}V${y + CH}`; break
        case '╗': shadow += `M${x} ${midY}H${midX}V${y + CH}`; break
        case '╔': shadow += `M${x + CW} ${midY}H${midX}V${y + CH}`; break
        case '╝': shadow += `M${x} ${midY}H${midX}V${y}`; break
        case '╚': shadow += `M${x + CW} ${midY}H${midX}V${y}`; break
      }
    })
    if (runStart >= 0) bars.push({ x: runStart * CW, y, w: (chars.length - runStart) * CW })
  })

  const width = Math.max(...props.lines.map(l => Array.from(l).length)) * CW
  return { bars, shadow, width, height: props.lines.length * CH }
})
</script>

<template>
  <svg :viewBox="`0 0 ${art.width} ${art.height}`" role="img" :aria-label="label" class="banner">
    <path :d="art.shadow" fill="none" stroke="currentColor" stroke-width="1" opacity="0.45" />
    <rect v-for="(bar, i) in art.bars" :key="i" :x="bar.x" :y="bar.y" :width="bar.w" :height="CH + 0.1" fill="currentColor" />
  </svg>
</template>

<style scoped>
.banner {
  display: block;
  height: auto;
  overflow: visible;
}
</style>
