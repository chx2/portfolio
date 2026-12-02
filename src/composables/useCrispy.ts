import { computed, onScopeDispose, ref } from 'vue'
import {
  BROKEN_LINES,
  CHAIN_HINT,
  RESET_LINE,
  CRISPY_STORAGE_KEY,
  LOCK_AT,
  NO_CHAIN_HINT,
  REFUSAL_LINES,
  TOUCH_CHAIN_HINT,
  SNARK_GAP_MS,
  SNIDE_LINES,
  STRIKE_LINES,
  rememberedLine,
} from '@/data/crispy'

export interface CrispyOptions {
  /** Whether a strike may chain a ball to the cursor (a pointer or touch screen, motion allowed) */
  allowChain: boolean
  /** A touch screen: the ball hangs from the last tap and is shaken off */
  touch?: boolean
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  /** Picks a line from a list; injectable so tests are deterministic */
  pick?: <T>(list: T[]) => T
  /** Clock for spacing out remarks; injectable for tests */
  now?: () => number
}

const BROKEN_LINGER_MS = 4000
const SNARK_LINGER_MS = 3500

function readStrikes(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const value = Number.parseInt(storage?.getItem(CRISPY_STORAGE_KEY) ?? '', 10)
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

/**
 * Crispy's memory and mood. Strikes are stored, so he still remembers a
 * visitor who comes back later; at LOCK_AT strikes editing stays locked.
 */
export function useCrispy(options: CrispyOptions) {
  const storage = options.storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  const pick = options.pick ?? (<T>(list: T[]) => list[Math.floor(Math.random() * list.length)])

  const strikes = ref(readStrikes(storage))
  let strikesBeforeVisit = strikes.value
  let strikesThisVisit = 0

  const visible = ref(false)
  const message = ref('')
  const hint = ref('')
  /** The ball's weight class; 0 while there's no ball */
  const chainLevel = ref(0)
  /** Changes for every new ball, so a strike while chained swaps in a heavier one */
  const chainId = ref(0)

  const locked = computed(() => strikes.value >= LOCK_AT)
  const anger = computed(() => Math.min(LOCK_AT, strikes.value))

  let lingerTimer: ReturnType<typeof setTimeout> | undefined
  const now = options.now ?? Date.now
  let lastSnark = -Infinity

  function say(text: string, hintText = '') {
    clearTimeout(lingerTimer)
    message.value = text
    hint.value = hintText
    visible.value = true
  }

  function persist() {
    try {
      storage?.setItem(CRISPY_STORAGE_KEY, String(strikes.value))
    } catch {
      // Private mode or a full quota: he'll just have to forget
    }
  }

  /** Someone edited a file: add a strike, scold them and, if possible, chain them */
  function strike() {
    if (locked.value) {
      refuse()
      return
    }
    strikes.value++
    strikesThisVisit++
    persist()

    // The final strike locks editing instead of chaining: no ball, nothing to shake off
    const final = locked.value
    // The lock announcement beats "I remember you", which also promises a ball
    const remembers = strikesThisVisit === 1 && strikesBeforeVisit > 0 && !final
    const line = remembers ? rememberedLine(strikes.value) : STRIKE_LINES[Math.min(strikes.value, STRIKE_LINES.length) - 1]
    const chainHint = options.touch ? TOUCH_CHAIN_HINT : CHAIN_HINT
    say(line, final ? '' : options.allowChain ? chainHint : NO_CHAIN_HINT)

    if (final) {
      chainLevel.value = 0
    } else if (options.allowChain) {
      chainLevel.value = strikes.value
      chainId.value++
    }
  }

  /** Edit was clicked after the lock */
  function refuse() {
    say(pick(REFUSAL_LINES))
  }

  /**
   * The visitor clicked into a file after earning a strike. Not a strike, just a
   * remark, and never on top of something he's already saying.
   */
  function snark() {
    if (strikes.value === 0 || visible.value || now() - lastSnark < SNARK_GAP_MS) return
    lastSnark = now()
    say(pick(SNIDE_LINES[anger.value] ?? SNIDE_LINES[LOCK_AT]))
    lingerTimer = setTimeout(() => (visible.value = false), SNARK_LINGER_MS)
  }

  function chainBroken() {
    chainLevel.value = 0
    say(pick(BROKEN_LINES))
    lingerTimer = setTimeout(() => (visible.value = false), BROKEN_LINGER_MS)
  }

  /** reset-crispy.exe: forget every strike, unlock editing and drop the ball */
  function reset() {
    strikes.value = 0
    strikesThisVisit = 0
    strikesBeforeVisit = 0
    chainLevel.value = 0
    persist()
    say(RESET_LINE)
    lingerTimer = setTimeout(() => (visible.value = false), BROKEN_LINGER_MS)
  }

  function dismiss() {
    clearTimeout(lingerTimer)
    visible.value = false
  }

  onScopeDispose(() => clearTimeout(lingerTimer))

  return { strikes, anger, locked, visible, message, hint, chainLevel, chainId, strike, refuse, chainBroken, snark, reset, dismiss }
}

export type Crispy = ReturnType<typeof useCrispy>
