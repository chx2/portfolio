<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import type { DesktopFile } from '@/data/desktop'
import { TAMPER_DELAY } from '@/data/crispy'
import { REVEAL_LENGTH } from '@/data/terminal'
import { about } from '@/data/about'
import ExperienceLog from '@/components/terminal/ExperienceLog.vue'
import ProjectsTable from '@/components/terminal/ProjectsTable.vue'
import SkillsJson from '@/components/terminal/SkillsJson.vue'
import ContactReel from './ContactReel.vue'
import ResumeDoc from './ResumeDoc.vue'
import AgentsDoc from './AgentsDoc.vue'
import ResetCrispy from './ResetCrispy.vue'
import HomeIndicator from '@/components/phone/HomeIndicator.vue'
import { liftStyle, usePhoneLayout } from '@/composables/usePhoneLayout'

const props = defineProps<{
  file: DesktopFile
  /** Crispy has had enough: keystrokes in the file are blocked */
  editLocked?: boolean
  /** Crispy's strike count, shown by reset-crispy.exe */
  strikes?: number
  /** A ball is chained to the cursor: no editing until it's broken off */
  chained?: boolean
}>()
const emit = defineEmits<{
  close: []
  runInTerminal: []
  /** Someone typed into the file; it has already been put back */
  tamper: []
  /** Someone tried to type after the lock */
  refused: []
  /** reset-crispy.exe finished */
  resetCrispy: []
  /** The caret went into an editable file: Crispy may have something to say */
  eyeing: []
}>()

/** On a phone the window is a full-screen app with a back button and a home bar */
const phone = usePhoneLayout()
const lift = ref(0)
const appStyle = computed(() => (phone.value ? liftStyle(lift.value) : undefined))

const rootEl = ref<HTMLElement | null>(null)
const closeEl = ref<HTMLButtonElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)

// --- Editing (a trap) ---
// Text files can be typed into straight away. It looks like editing; it isn't.

/** Typed into, with Crispy's fuse burning */
const modified = ref(false)
/** Bumped to throw away whatever was typed and re-render the original */
const revision = ref(0)
let tamperTimer: ReturnType<typeof setTimeout> | undefined
/** So holding a key down after the lock gets one refusal, not dozens */
let lastRefusal = -Infinity
const REFUSAL_GAP_MS = 1500

/** After the lock, nothing typed gets in */
function onBeforeInput(e: Event) {
  if (!props.editLocked) return
  e.preventDefault()
  const now = Date.now()
  if (now - lastRefusal < REFUSAL_GAP_MS) return
  lastRefusal = now
  emit('refused')
}

/** The first keystroke starts a short fuse; when it runs out the edit is reverted */
function onInput() {
  if (props.editLocked) {
    // Something slipped past beforeinput (drag and drop, an old browser): put it back
    revision.value++
    return
  }
  modified.value = true
  if (tamperTimer) return
  tamperTimer = setTimeout(() => {
    tamperTimer = undefined
    modified.value = false
    revision.value++
    emit('tamper')
    // Take the caret out of the file so further typing goes nowhere; focus moves
    // to the window itself so keyboard users aren't dropped on the page
    void nextTick(() => {
      contentEl.value?.blur()
      rootEl.value?.focus({ preventScroll: true })
    })
  }, TAMPER_DELAY)
}

onMounted(() => closeEl.value?.focus({ preventScroll: true }))
onUnmounted(() => clearTimeout(tamperTimer))
</script>

<template>
  <section
    class="viewer terminal"
    :class="[`view-${file.view}`, { modified, phone }]"
    :style="appStyle"
    ref="rootEl"
    role="dialog"
    tabindex="-1"
    aria-labelledby="viewer-title"
    @keydown.esc.stop="emit('close')"
  >
    <header class="viewer-bar">
      <button v-if="phone" ref="closeEl" type="button" class="back" :aria-label="`Close ${file.name}`" @click="emit('close')">
        <svg viewBox="0 0 12 20" aria-hidden="true" focusable="false"><path d="M10 2L2 10l8 8" /></svg>
        <span>Home</span>
      </button>
      <span v-else class="lights">
        <button ref="closeEl" type="button" class="light" :aria-label="`Close ${file.name}`" title="Close" @click="emit('close')">
          <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3.5 3.5l5 5m0-5l-5 5" /></svg>
        </button>
      </span>
      <h2 id="viewer-title" class="viewer-title t-muted">~/{{ file.name }}<span v-if="modified" class="t-amber"> ● modified</span></h2>
      <span class="bar-end">
        <span v-if="file.editable && editLocked" class="badge locked" title="Crispy revoked your editing privileges">
          <span aria-hidden="true">⊘</span> read-only
        </span>
        <span v-else-if="file.editable && chained" class="badge chained" title="Break the chain off first">
          <span aria-hidden="true">⛓</span> chained
        </span>
      </span>
    </header>

    <div class="viewer-body">
      <div
        :key="revision"
        ref="contentEl"
        class="content"
        :class="{ editable: file.editable && !chained }"
        :contenteditable="file.editable && !chained ? 'true' : undefined"
        :spellcheck="false"
        :aria-label="file.editable ? `${file.name} contents` : undefined"
        @focusin="file.editable && emit('eyeing')"
        @beforeinput="onBeforeInput"
        @input="onInput"
      >
        <p v-if="file.view === 'about'" class="about">{{ about }}</p>
        <ProjectsTable v-else-if="file.view === 'projects'" :shown="REVEAL_LENGTH.projects" />
        <ExperienceLog v-else-if="file.view === 'experience'" :shown="REVEAL_LENGTH.experience" />
        <SkillsJson v-else-if="file.view === 'skills'" :shown="REVEAL_LENGTH.skills" />
        <ContactReel v-else-if="file.view === 'reel'" />
        <ResumeDoc v-else-if="file.view === 'resume'" />
        <AgentsDoc v-else-if="file.view === 'agents'" />
        <ResetCrispy v-else-if="file.view === 'reset'" :strikes="strikes ?? 0" @run="emit('resetCrispy')" />
      </div>
    </div>

    <footer v-if="file.command" class="viewer-foot">
      <button type="button" class="run-in" @click="emit('runInTerminal')">
        <span class="t-muted">open in terminal</span> <span class="t-accent">/{{ file.command }}</span> <span aria-hidden="true">→</span>
      </button>
    </footer>
    <HomeIndicator v-if="phone" @lift="lift = $event" @home="emit('close')" />
  </section>
</template>

<style scoped>
.viewer:focus {
  outline: none;
}
.viewer {
  display: flex;
  flex-direction: column;
  width: min(860px, 100%);
  max-height: 100%;
  border: 1px solid var(--term-border);
  border-radius: 12px;
  background: var(--term-window);
  box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.45);
  overflow: hidden;
  font-size: 14px;
  line-height: 1.6;
}
.viewer-bar {
  flex: none;
  display: flex;
  align-items: center;
  height: 36px;
  padding: 0 12px;
  border-bottom: 1px solid var(--term-rule);
  background: var(--term-chrome);
}
.lights {
  display: flex;
  margin-left: -4px;
}
.light {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.light svg {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #ff5f57;
  fill: none;
  stroke: transparent;
  stroke-width: 1.4;
  stroke-linecap: round;
}
.light:hover svg,
.light:focus-visible svg {
  stroke: rgba(0, 0, 0, 0.55);
}
.light:focus-visible {
  outline: none;
}
.light:focus-visible svg {
  box-shadow: 0 0 0 2px var(--term-accent);
}
.viewer-title {
  flex: 1;
  margin: 0;
  text-align: center;
  font-size: 12px;
  font-weight: 400;
}
.bar-end {
  display: flex;
  justify-content: flex-end;
  min-width: 64px;
}
.badge {
  padding: 2px 8px;
  border: 1px solid var(--term-border);
  border-radius: 6px;
  color: var(--term-faint);
  font-size: 11px;
}
.badge.chained {
  border-color: var(--term-amber);
  color: var(--term-amber);
}
.content.editable {
  outline: none;
  caret-color: var(--term-accent);
}
/* An amber edge while Crispy's fuse is burning */
.viewer-body:has(.content.editable:focus) {
  box-shadow: inset 0 0 0 1px var(--term-rule);
}
.viewer.modified .viewer-body {
  box-shadow: inset 0 0 0 2px var(--term-amber);
}
.viewer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 20px 24px;
}
/* The terminal indents output under its prompt; a file has nothing to indent under */
.content > :deep(section) {
  margin-left: 0;
  padding-left: 0;
}
.view-reel {
  width: min(720px, 100%);
}
.about {
  margin: 0;
  max-width: 72ch;
  white-space: pre-line;
}
.viewer-foot {
  flex: none;
  display: flex;
  justify-content: flex-end;
  padding: 8px 12px;
  border-top: 1px solid var(--term-rule);
  background: var(--term-chrome);
  font-size: 12px;
}
.run-in {
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--term-border);
  border-radius: 8px;
  background: var(--term-raised);
  color: var(--term-text);
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}
.run-in:hover,
.run-in:focus-visible {
  border-color: var(--term-accent);
  background: var(--term-accent-bg);
}

/* --- Phone: a full-screen app --- */
.viewer.phone {
  width: 100%;
  max-height: none;
  height: 100%;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}
.phone .viewer-bar {
  height: calc(48px + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 8px 0 4px;
}
.phone .viewer-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--term-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.back {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 80px;
  min-height: 44px;
  padding: 0 8px;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--term-accent);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.back svg {
  width: 10px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.back:active {
  background: var(--term-accent-bg);
}
.back:focus-visible {
  outline: 2px solid var(--term-accent);
  outline-offset: -2px;
}
.phone .bar-end {
  min-width: 80px;
}
.phone .viewer-foot {
  justify-content: stretch;
}
.phone .run-in {
  flex: 1;
}

@media (max-width: 639px) {
  .viewer {
    font-size: 13px;
    border-radius: 10px;
  }
  .viewer-body {
    padding: 16px;
  }
  .run-in {
    min-height: 44px;
  }
}
</style>
