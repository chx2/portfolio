import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { effectScope } from 'vue'
import { useCrispy, type CrispyOptions } from '@/composables/useCrispy'
import { BROKEN_LINES, CHAIN_HINT, TOUCH_CHAIN_HINT, CRISPY_STORAGE_KEY, LOCK_AT, REFUSAL_LINES, RESET_LINE, SNARK_GAP_MS, SNIDE_LINES, STRIKE_LINES, rememberedLine } from '@/data/crispy'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

function setup(options: Partial<CrispyOptions> = {}) {
  const scope = effectScope()
  const crispy = scope.run(() => useCrispy({ allowChain: true, pick: list => list[0], ...options }))!
  return { crispy, scope }
}

describe('useCrispy', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('starts calm with no strikes', () => {
    const { crispy } = setup({ storage: memoryStorage() })
    expect(crispy.strikes.value).toBe(0)
    expect(crispy.visible.value).toBe(false)
    expect(crispy.locked.value).toBe(false)
  })

  it('scolds, chains and remembers each strike', () => {
    const storage = memoryStorage()
    const { crispy } = setup({ storage })
    crispy.strike()
    expect(crispy.visible.value).toBe(true)
    expect(crispy.message.value).toBe(STRIKE_LINES[0])
    expect(crispy.chainLevel.value).toBe(1)
    expect(storage.data[CRISPY_STORAGE_KEY]).toBe('1')

    crispy.strike()
    expect(crispy.message.value).toBe(STRIKE_LINES[1])
    expect(crispy.chainLevel.value).toBe(2)
  })

  it('remembers strikes from an earlier visit', () => {
    const { crispy } = setup({ storage: memoryStorage({ [CRISPY_STORAGE_KEY]: '2' }) })
    expect(crispy.anger.value).toBe(2)
    crispy.strike()
    expect(crispy.message.value).toBe(rememberedLine(3))
    // Only the first strike of the visit brings up the past
    crispy.strike()
    expect(crispy.message.value).toBe(STRIKE_LINES[3])
  })

  it(`locks editing at ${LOCK_AT} strikes and refuses after that`, () => {
    const storage = memoryStorage()
    const { crispy } = setup({ storage })
    for (let i = 0; i < LOCK_AT; i++) crispy.strike()
    expect(crispy.locked.value).toBe(true)
    expect(crispy.message.value).toBe(STRIKE_LINES[LOCK_AT - 1])
    // The last strike locks editing instead of chaining a ball
    expect(crispy.chainLevel.value).toBe(0)
    expect(crispy.hint.value).toBe('')

    crispy.strike()
    expect(crispy.strikes.value).toBe(LOCK_AT)
    expect(crispy.message.value).toBe(REFUSAL_LINES[0])
    expect(storage.data[CRISPY_STORAGE_KEY]).toBe(String(LOCK_AT))
  })

  it('announces the lock, not old times, when the final strike is the first of a visit', () => {
    const { crispy } = setup({ storage: memoryStorage({ [CRISPY_STORAGE_KEY]: String(LOCK_AT - 1) }) })
    crispy.strike()
    expect(crispy.message.value).toBe(STRIKE_LINES[LOCK_AT - 1])
    expect(crispy.chainLevel.value).toBe(0)
  })

    it('stays locked on a later visit', () => {
    const { crispy } = setup({ storage: memoryStorage({ [CRISPY_STORAGE_KEY]: String(LOCK_AT) }) })
    expect(crispy.locked.value).toBe(true)
  })

  it('skips the ball when chaining is not allowed', () => {
    const { crispy } = setup({ storage: memoryStorage(), allowChain: false })
    crispy.strike()
    expect(crispy.chainLevel.value).toBe(0)
    expect(crispy.visible.value).toBe(true)
  })

  it('tells tablet visitors to shake the tablet, not the mouse', () => {
    const desk = setup({ storage: memoryStorage() })
    desk.crispy.strike()
    expect(desk.crispy.hint.value).toBe(CHAIN_HINT)

    const tablet = setup({ storage: memoryStorage(), touch: true })
    tablet.crispy.strike()
    expect(tablet.crispy.hint.value).toBe(TOUCH_CHAIN_HINT)
    expect(tablet.crispy.chainLevel.value).toBe(1)
  })

  it('gloats when the chain breaks, then wanders off', () => {
    const { crispy } = setup({ storage: memoryStorage() })
    crispy.strike()
    crispy.chainBroken()
    expect(crispy.chainLevel.value).toBe(0)
    expect(crispy.message.value).toBe(BROKEN_LINES[0])
    vi.advanceTimersByTime(5000)
    expect(crispy.visible.value).toBe(false)
  })

  it('reset wipes the record, unlocks editing and drops the ball', () => {
    const storage = memoryStorage({ [CRISPY_STORAGE_KEY]: String(LOCK_AT) })
    const { crispy } = setup({ storage })
    expect(crispy.locked.value).toBe(true)

    crispy.reset()
    expect(crispy.strikes.value).toBe(0)
    expect(crispy.locked.value).toBe(false)
    expect(crispy.chainLevel.value).toBe(0)
    expect(crispy.message.value).toBe(RESET_LINE)
    expect(storage.data[CRISPY_STORAGE_KEY]).toBe('0')

    // A fresh start: the next strike is a first strike, not a remembered one
    crispy.strike()
    expect(crispy.message.value).toBe(STRIKE_LINES[0])
  })

  it('ignores garbage in storage', () => {
    const { crispy } = setup({ storage: memoryStorage({ [CRISPY_STORAGE_KEY]: 'banana' }) })
    expect(crispy.strikes.value).toBe(0)
  })

  describe('snide remarks', () => {
    function withClock(strikes: number) {
      let time = 100_000
      const result = setup({ storage: memoryStorage({ [CRISPY_STORAGE_KEY]: String(strikes) }), now: () => time })
      return { ...result, tick: (ms: number) => (time += ms) }
    }

    it('has nothing to say to someone with a clean record', () => {
      const { crispy } = withClock(0)
      crispy.snark()
      expect(crispy.visible.value).toBe(false)
    })

    it('gets snider with every strike', () => {
      for (let strikes = 1; strikes <= LOCK_AT; strikes++) {
        const { crispy } = withClock(strikes)
        crispy.snark()
        expect(crispy.visible.value).toBe(true)
        expect(crispy.message.value).toBe(SNIDE_LINES[strikes][0])
        expect(crispy.chainLevel.value).toBe(0)
      }
    })

    it('spaces out remarks and then wanders off', () => {
      const { crispy, tick } = withClock(2)
      crispy.snark()
      vi.advanceTimersByTime(4000)
      expect(crispy.visible.value).toBe(false)

      crispy.snark()
      expect(crispy.visible.value).toBe(false)

      tick(SNARK_GAP_MS)
      crispy.snark()
      expect(crispy.visible.value).toBe(true)
    })

    it('never talks over himself', () => {
      const { crispy } = withClock(2)
      crispy.strike()
      const scolding = crispy.message.value
      crispy.snark()
      expect(crispy.message.value).toBe(scolding)
    })
  })
})
