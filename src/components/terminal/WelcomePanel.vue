<script setup lang="ts">
import BannerArt from './BannerArt.vue'
import { BANNER_LINES, COMMANDS, QUICK_COMMANDS, type CommandName } from '@/data/terminal'
import { experience } from '@/data/experience'

defineEmits<{ run: [command: CommandName] }>()

const current = experience.find(e => /present/i.test(e.period))
const tips = QUICK_COMMANDS.map(name => COMMANDS.find(c => c.name === name)).filter(c => c !== undefined)
</script>

<template>
  <section class="welcome" aria-label="Welcome">
    <div class="welcome-main">
      <p><span class="t-accent" aria-hidden="true">◆</span> Welcome to <strong class="t-strong">chrish.me</strong></p>
      <BannerArt :lines="BANNER_LINES" label="Chris" class="banner t-accent" />
      <p><strong class="t-strong">Chris Hackett</strong> <span class="t-muted">· full-stack software engineer</span></p>
      <p class="t-muted">cwd: ~/portfolio<template v-if="current"> · currently @ {{ current.company }}</template></p>
    </div>
    <div class="welcome-tips">
      <p class="t-accent">Tips for getting started</p>
      <ul>
        <li v-for="tip in tips" :key="tip.name">
          <button type="button" class="tip" @click="$emit('run', tip.name)">
            <span class="t-strong">/{{ tip.name }}</span> <span class="t-muted">— {{ tip.description }}</span>
          </button>
        </li>
      </ul>
      <p class="t-muted">…or just ask in plain English.</p>
    </div>
  </section>
</template>

<style scoped>
.welcome {
  display: flex;
  flex-wrap: wrap;
  gap: 20px 40px;
  padding: 20px 24px;
  border: 1px solid var(--term-accent);
  border-radius: 10px;
  animation: term-wipe 0.7s var(--ease-out) both;
}
.welcome p {
  margin: 0;
}
.welcome-main {
  flex: 1 1 340px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.banner {
  width: 260px;
  max-width: 100%;
}
.welcome-tips {
  flex: 1 1 280px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 24px;
  border-left: 1px solid var(--term-border);
}
.welcome-tips ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.tip {
  padding: 2px 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.tip:hover .t-strong,
.tip:focus-visible .t-strong {
  color: var(--term-accent);
}

@media (max-width: 639px) {
  .welcome {
    padding: 14px;
  }
  .banner {
    width: 220px;
  }
  .welcome-tips {
    padding-left: 0;
    border-left: 0;
  }
}
</style>
