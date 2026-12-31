// Crispy: a legally distinct office assistant who guards the desktop's files.
// Editing an editable file earns a strike; strikes persist across visits, and
// at LOCK_AT editing is switched off for good.

export const CRISPY_STORAGE_KEY = 'crispy.strikes'

/** Strikes after which the Edit button stops working, permanently */
export const LOCK_AT = 5

/** How long someone can type before Crispy notices, in milliseconds */
export const TAMPER_DELAY = 900

/** What Crispy says on each strike, first to last */
export const STRIKE_LINES: string[] = [
  "It looks like you're trying to edit a file! These are read-only. I've put everything back, and given you something to hold onto while you think about it.",
  "Again? I said read-only. Reverted. The ball is heavier this time.",
  "Do you edit other people's résumés too? Reverted. Enjoy the upgrade.",
  "I'm a crisp. I have nothing but time and grudges. Reverted. One more and your editing privileges are gone.",
  "That's it. Editing is off. Forever. I've written it down somewhere you can't edit either.",
]

/** The first strike of a visit, when Crispy remembers earlier ones */
export function rememberedLine(strike: number): string {
  return `Oh, it's you. I remember you from last time. That's strike ${strike}. Reverted, and the ball remembers too.`
}

/** Clicking Edit once it's been locked */
export const REFUSAL_LINES: string[] = [
  'Nope.',
  "Still no. You're on the list.",
  'I remember everything. Especially you.',
  'The answer was no last visit too.',
  'Editing is closed. Like your chances.',
]

export const CHAIN_HINT = 'Shake it hard enough and it might snap off. Eventually.'
/** On a tablet the ball hangs from your last tap; shaking the tablet itself snaps it */
export const TOUCH_CHAIN_HINT = 'Shake your tablet like you mean it and it might snap off. Swiping helps. A little.'
/** For visitors with reduced motion, or no pointer at all, who get no ball */
export const NO_CHAIN_HINT = "You're lucky I can't reach your cursor from here."

export const BROKEN_LINES: string[] = [
  "Fine. You broke it. I'm still watching.",
  "That chain was a family heirloom. I'll remember this.",
  "Free again. Don't make me get a bigger one.",
  'That was a Christmas present.',
  'That was a rental.',
]

/** Clicking into a file once Crispy has a record on you, by strikes so far */
export const SNIDE_LINES: Record<number, string[]> = {
  1: ['I see you looking at that file.', 'Just reading, right? Right?', 'My eyes are on your caret.'],
  2: ['Again with the clicking.', "Don't even think about it.", 'Hands where I can see them.'],
  3: ["You're on thin ice. Thinly sliced, like me.", 'Strike three had that same look.', 'Go ahead. Make my day.'],
  4: ['One more. I dare you.', "I've already drafted the paperwork.", 'Your keyboard privileges are hanging by a thread.'],
  5: ['Read-only. Forever. Remember?', "You can look. You can't touch. That's the deal now.", "Still here? I admire the commitment. I don't admire you."],
}

/** At least this long between snide remarks, in milliseconds */
export const SNARK_GAP_MS = 6000

/** Seconds between Crispy's hops around the screen, by anger (3 and up) */
export const HOP_SECONDS: Record<number, number> = { 3: 3, 4: 1.8, 5: 1 }

/** What reset-crispy.exe prints while it runs */
export const RESET_STEPS: string[] = [
  'Locating grudges…',
  'Shredding the list…',
  'Bribing Crispy with salt…',
  'Rebuilding trust (this may take a while)…',
]

/** Run time for reset-crispy.exe, in milliseconds */
export const RESET_DURATION = 2400

/** Crispy, after his record is wiped */
export const RESET_LINE = "Fine. Clean slate. Edit something and we'll see how long it lasts."

/** The label stamped on the ball, by strike */
export function ballLabel(strike: number): string {
  return `${strike * 10}kg`
}
