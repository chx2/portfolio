// The desktop behind the terminal window. Most icons are files the terminal's
// tool calls read from, so opening one shows the same data directly.
import type { CommandName, RevealKind } from './terminal.ts'

export type FileKind = 'markdown' | 'docx' | 'pdf' | 'log' | 'json' | 'video' | 'text' | 'exe'

/** How a file's window draws it; the reveal kinds reuse the terminal's output blocks */
export type FileView = Exclude<RevealKind, 'contact' | 'help'> | 'about' | 'resume' | 'reel' | 'agents' | 'reset'

export interface DesktopFile {
  /** The name under the icon and in the viewer's title bar */
  name: string
  kind: FileKind
  view: FileView
  /** The terminal command that prints the same data, when there is one */
  command?: CommandName
  /** Offers an Edit button. Editing is a trap: see Crispy */
  editable?: boolean
}

export const DESKTOP_FILES: DesktopFile[] = [
  { name: 'README.md', kind: 'markdown', view: 'about', command: 'about', editable: true },
  { name: 'resume.pdf', kind: 'pdf', view: 'resume' },
  { name: 'projects.docx', kind: 'docx', view: 'projects', command: 'projects' },
  { name: 'career.log', kind: 'log', view: 'experience', command: 'experience', editable: true },
  { name: 'package-skills.json', kind: 'json', view: 'skills', command: 'skills', editable: true },
  { name: 'say-hello.mp4', kind: 'video', view: 'reel' },
  { name: 'AGENTS.md', kind: 'markdown', view: 'agents', editable: true },
  { name: 'reset-crispy.exe', kind: 'exe', view: 'reset' },
]

/** Shown under the wallpaper, depending on how the terminal left */
export const DESKTOP_CAPTION = {
  closed: 'Session closed. Open a file, or relaunch the terminal from the dock.',
  minimized: 'Terminal minimized. Open a file, or bring it back from the dock.',
} as const

/** On a phone the desktop is a home screen; this sits under its widget */
export const PHONE_HINT = 'Tip: hold an app to rearrange.'

/** Seconds each contact method stays on screen in say-hello.mp4 */
export const REEL_SCENE_SECONDS = 3.5

export interface AgentsSection {
  heading: string
  lines: string[]
}

/** The easter egg: the instructions file for whoever actually built this site */
export const AGENTS_MD: { intro: string; sections: AgentsSection[] } = {
  intro: 'Instructions for the AI agents who build and maintain this "hand-crafted" portfolio.',
  sections: [
    {
      heading: 'Project overview',
      lines: [
        'A terminal-themed portfolio, artisanally typed by Chris.',
        'Chris typed "make it look like a terminal". The agents typed the other several thousand lines.',
      ],
    },
    {
      heading: 'Working with Chris',
      lines: [
        '"Can we update the portfolio" means six features, four bullet points and a "couple more things" after that.',
        '"Looking good" means you are about to receive a couple more things.',
        'Chris reviews every change carefully, by scrolling to the bottom and replying "ok".',
        'If Chris asks whether the tests pass: you run them and check. He will not run them.',
        'Every request ends with "couple more things". It has never once been a couple.',
        '"Feel free to get personal" is not a trap. It is an invitation. He asked for this.',
      ],
    },
    {
      heading: 'Conventions',
      lines: [
        'When a recruiter asks how long this took, the answer is "a few weekends".',
        'Before agents, commit messages were "typefix", "tests" and "mobile fixes", followed later by "mobile ui fixes". Respect the lineage.',
        'Never touch the files on the desktop. Crispy is watching. Crispy is not an agent. Crispy is management.',
      ],
    },
    {
      heading: 'About the human',
      lines: [
        "Chris has worked in insurance since 2020. Bet he's fun at parties...",
        'Chris was a teaching assistant. He will explain your own code back to you, confidently, about 80% correctly.',
        "His email is crishack8. We do not ask why he didn't pick chrishack8",
        'He asked for Clippy, but legally distinct. That is how Crispy was born. Crispy remembers everything.',
      ],
    },
    {
      heading: 'Known issues',
      lines: [
        'The terminal only indexes the projects that shipped. The rest are resting peacefully a chat history.',
        'Opening this file in a job interview is not recommended.',
        'This file exists because Chris asked an agent to make fun of him for using agents. It did.',
      ],
    },
  ],
}
