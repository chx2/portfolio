// Content and timing for the terminal-style portfolio. Copy about Chris lives in
// the other data files; this module only describes how the terminal presents it.
import { allProjects } from './allProjects.ts'
import { experience } from './experience.ts'
import { skills } from './skills.ts'
import { contact } from './contact.ts'
import { PROCESSING_PHRASES } from './chatIntro.ts'

export type CommandName = 'about' | 'experience' | 'projects' | 'skills' | 'contact' | 'resume' | 'help' | 'clear'
/** What a line of input resolves to; `fallback` covers anything unrecognised */
export type Intent = CommandName | 'fallback'
/** Intents that run a tool call and print an output block */
export type ToolIntent = Exclude<Intent, 'help' | 'clear'>

export interface CommandInfo {
  name: CommandName
  description: string
}

export const COMMANDS: CommandInfo[] = [
  { name: 'about', description: 'Who is Chris?' },
  { name: 'experience', description: "Where he's worked" },
  { name: 'projects', description: "Things he's built" },
  { name: 'skills', description: 'The stack' },
  { name: 'contact', description: 'Say hello' },
  { name: 'resume', description: 'Get the PDF' },
  { name: 'help', description: 'Show all commands' },
  { name: 'clear', description: 'Clear the screen' },
]

/** Shown as tappable keys under the prompt, for visitors who don't type commands */
export const QUICK_COMMANDS: CommandName[] = ['projects', 'experience', 'skills', 'contact', 'resume']

export const BOOT_COMMAND = 'npx chrish.me'

export const BOOT_TODOS: string[] = ['Load profile', `Index ${allProjects.length} projects`, 'Open a session']

/** Cycled through the empty prompt's placeholder */
export const INPUT_HINTS: string[] = ['Try "/projects"', 'Ask "what\'s your stack?"', 'Type / for commands', 'Try "/contact"']

export const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

/** Spinner status words: the processing phrases without their trailing dots */
export const SPINNER_VERBS: string[] = PROCESSING_PHRASES.map(p => p.replace(/\.+$/, ''))

export const FALLBACK_REPLY = "I don't have an answer for that one yet. Type /help to see what I can do."
export const INTERRUPTED_REPLY = 'Stopped. What should I do instead?'

export function notFoundReply(path: string): string {
  return `One more thing — it looks like you followed a link to \`${path}\`. That page no longer exists here, but you're in the right place.`
}

/** "CHRIS" in block letters; drawn as SVG so it lines up in any font */
export const BANNER_LINES: string[] = [
  ' ██████╗██╗  ██╗██████╗ ██╗███████╗',
  '██╔════╝██║  ██║██╔══██╗██║██╔════╝',
  '██║     ███████║██████╔╝██║███████╗',
  '██║     ██╔══██║██╔══██╗██║╚════██║',
  '╚██████╗██║  ██║██║  ██║██║███████║',
  ' ╚═════╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚══════╝',
]

/** "HACKETT" in the same block letters */
export const SURNAME_LINES: string[] = [
  '██╗  ██╗ █████╗  ██████╗██╗  ██╗███████╗████████╗████████╗',
  '██║  ██║██╔══██╗██╔════╝██║ ██╔╝██╔════╝╚══██╔══╝╚══██╔══╝',
  '███████║███████║██║     █████╔╝ █████╗     ██║      ██║   ',
  '██╔══██║██╔══██║██║     ██╔═██╗ ██╔══╝     ██║      ██║   ',
  '██║  ██║██║  ██║╚██████╗██║  ██╗███████╗   ██║      ██║   ',
  '╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝╚══════╝   ╚═╝      ╚═╝   ',
]

/** "CHRIS" centred over "HACKETT", for the desktop wallpaper */
export const FULL_NAME_LINES: string[] = (() => {
  const width = Math.max(...SURNAME_LINES.map(l => Array.from(l).length))
  const pad = ' '.repeat(Math.floor((width - Array.from(BANNER_LINES[0]).length) / 2))
  return [...BANNER_LINES.map(l => pad + l), '', ...SURNAME_LINES]
})()

/** Milliseconds for every step of the terminal's motion; see the motion spec */
export const TIMING = {
  bootDelay: 600,
  bootChar: 55,
  beforeWelcome: 350,
  beforeTodos: 700,
  beforeFirstTick: 450,
  tick: 420,
  afterTodos: 500,
  queryChar: 60,
  beforeSubmit: 380,
  think: 850,
  tool: 700,
  afterTool: 260,
  wordMin: 24,
  wordJitter: 34,
  spinnerFrame: 85,
  /** Spinner frames between status-word changes */
  verbEvery: 18,
  hintChar: 50,
  hintHold: 1800,
  hintErase: 20,
  reveal: {
    experience: 260,
    projects: 140,
    skills: 110,
    contact: 220,
    resume: 140,
    help: 45,
  },
} as const

export type RevealKind = keyof typeof TIMING.reveal

/**
 * Maps typed input to an intent. Slash commands match exactly; anything else is
 * matched on keywords so plain questions still get an answer.
 */
export function resolveIntent(raw: string): Intent {
  const text = raw.trim().toLowerCase()
  if (!text) return 'fallback'

  if (text.startsWith('/')) {
    const name = text.slice(1).split(/\s+/)[0]
    return COMMANDS.some(c => c.name === name) ? (name as CommandName) : 'fallback'
  }

  if (/\b(clear|cls)\b/.test(text) && text.split(/\s+/).length === 1) return 'clear'
  if (/\b(help|commands?)\b/.test(text)) return 'help'
  if (/\b(resume|cv|pdf)\b|résumé/.test(text)) return 'resume'
  if (/\b(projects?|built|build|made|portfolio|trivia|side)\b/.test(text)) return 'projects'
  if (/\b(skills?|stack|tech|languages?|frameworks?|tools?)\b/.test(text)) return 'skills'
  if (/\b(contact|email|reach|hire|linkedin|github|touch|talk)\b/.test(text)) return 'contact'
  if (/\b(experience|jobs?|work|career|roles?|employ\w*|history)\b/.test(text)) return 'experience'
  if (/\b(who|about|yourself|intro|hello|hi|hey)\b/.test(text)) return 'about'
  return 'fallback'
}

export interface ToolCall {
  tool: string
  arg: string
  result: string
}

const firstYear = Math.min(...experience.map(e => parseInt(e.period, 10)).filter(Number.isFinite))

export function toolCallFor(intent: ToolIntent, input: string): ToolCall {
  switch (intent) {
    case 'about':
      return { tool: 'Read', arg: 'README.md', result: 'Loaded README.md' }
    case 'experience':
      return { tool: 'Bash', arg: 'git log --author=chris --career', result: `${experience.length} roles since ${firstYear}` }
    case 'projects':
      return { tool: 'Glob', arg: 'projects/*', result: `Found ${allProjects.length} projects` }
    case 'skills':
      return { tool: 'Read', arg: 'package.json', result: `Loaded ${skills.length} groups` }
    case 'contact':
      return { tool: 'Bash', arg: `ffprobe ${VIDEO_META.file}`, result: `Read ${contactLines.length + 2} metadata tags` }
    case 'resume':
      return { tool: 'Bash', arg: 'pdfinfo resume.pdf', result: `Read ${resumeLines.length} fields` }
    case 'fallback': {
      const query = input.length > 32 ? `${input.slice(0, 31)}…` : input
      return { tool: 'Grep', arg: `"${query}", résumé/`, result: 'No matches in résumé/' }
    }
  }
}

/** A stable, commit-like short hash so the experience log reads like `git log` */
export function shortHash(seed: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7)
}

export interface ContactLine {
  label: string
  value: string
  href: string
  external: boolean
}

/** say-hello.mp4, as /contact's ffprobe reports it; the contact details live in its tags */
export const VIDEO_META = {
  file: 'say-hello.mp4',
  title: 'say hello',
  bitrate: '1337 kb/s',
  video: 'h264 (High), yuv420p, 1920x1080, 30 fps',
  audio: 'none (Chris did not record a voiceover)',
}

export const contactLines: ContactLine[] = [
  { label: 'email', value: contact.email, href: `mailto:${contact.email}`, external: false },
  { label: 'github', value: contact.github.display, href: contact.github.url, external: true },
  { label: 'linkedin', value: contact.linkedin.display, href: contact.linkedin.url, external: true },
]

/** resume.pdf, as /resume's pdfinfo reports it */
export const resumeLines: { label: string; value: string }[] = [
  { label: 'title', value: 'Chris Hackett — Résumé' },
  { label: 'subject', value: 'Full-Stack Software Engineer' },
  { label: 'contents', value: `${experience.length} roles, ${allProjects.length} projects` },
  { label: 'size', value: '612 x 792 pts (letter)' },
]

/** Number of lines each output block reveals one at a time */
export const REVEAL_LENGTH: Record<RevealKind, number> = {
  experience: experience.length,
  projects: allProjects.length,
  // one line per group plus the opening and closing braces
  skills: skills.length + 2,
  contact: contactLines.length,
  resume: resumeLines.length,
  help: COMMANDS.length,
}
