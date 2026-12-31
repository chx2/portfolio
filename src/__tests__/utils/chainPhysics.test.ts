import { describe, it, expect } from 'vitest'
import { chainConfig, createChain, shakeStrain, stepChain, type Vec } from '@/utils/chainPhysics'

const bounds = { width: 1280, height: 800 }
const DT = 1 / 60

function run(steps: number, pointerAt: (i: number) => Vec, strike = 1) {
  const config = chainConfig(strike)
  const state = createChain({ x: 400, y: 200 }, config)
  for (let i = 0; i < steps; i++) stepChain(state, pointerAt(i), DT, config, bounds)
  return { state, config }
}

/** Back and forth across 400px every frame */
const shake = (i: number): Vec => ({ x: i % 2 ? 700 : 300, y: 300 })

describe('chainConfig', () => {
  it('gets heavier and harder to break with every strike', () => {
    for (let strike = 2; strike <= 5; strike++) {
      const lighter = chainConfig(strike - 1)
      const heavier = chainConfig(strike)
      expect(heavier.follow).toBeLessThan(lighter.follow)
      expect(heavier.ballRadius).toBeGreaterThan(lighter.ballRadius)
      expect(heavier.breakDistance).toBeGreaterThan(lighter.breakDistance)
    }
  })

  it('clamps strikes outside 1..5', () => {
    expect(chainConfig(0)).toEqual(chainConfig(1))
    expect(chainConfig(9)).toEqual(chainConfig(5))
  })
})

describe('stepChain', () => {
  it('drags the cursor behind the real pointer', () => {
    const { state } = run(3, () => ({ x: 900, y: 200 }))
    expect(state.cursor.x).toBeGreaterThan(400)
    expect(state.cursor.x).toBeLessThan(900)
  })

  it('lets the ball fall below the cursor and stay on screen', () => {
    const { state, config } = run(240, () => ({ x: 400, y: 200 }))
    const ball = state.rope[state.rope.length - 1]
    expect(ball.y).toBeGreaterThan(state.cursor.y)
    expect(ball.y).toBeLessThanOrEqual(bounds.height - config.ballRadius)
  })

  it('ignores shaking until the chain has been on for a while', () => {
    const config = chainConfig(1)
    const early = Math.floor((config.minSeconds - 0.5) * 60)
    const { state } = run(early, shake)
    expect(state.shaken).toBe(0)
    expect(state.broken).toBe(false)
  })

  it('snaps after enough shaking', () => {
    const config = chainConfig(1)
    const steps = Math.ceil(config.minSeconds * 60) + Math.ceil(config.breakDistance / 400) + 2
    const { state } = run(steps, shake)
    expect(state.broken).toBe(true)
    expect(state.strain).toBe(1)
  })

  it('does not snap from holding still', () => {
    const config = chainConfig(1)
    const { state } = run(Math.floor((config.maxSeconds - 1) * 60), () => ({ x: 400, y: 200 }))
    expect(state.broken).toBe(false)
  })

  it('gives up on its own after maxSeconds', () => {
    const config = chainConfig(1)
    const { state } = run(Math.ceil(config.maxSeconds * 60) + 2, () => ({ x: 400, y: 200 }))
    expect(state.broken).toBe(true)
  })

  it('lets a snapped chain fall away instead of following the cursor', () => {
    const config = chainConfig(1)
    const steps = Math.ceil(config.minSeconds * 60) + Math.ceil(config.breakDistance / 400) + 2
    const { state } = run(steps, shake)
    const before = state.rope[0].y
    for (let i = 0; i < 30; i++) stepChain(state, { x: 400, y: 0 }, DT, config, bounds)
    expect(state.rope[0].y).toBeGreaterThan(before)
  })
})

describe('shaking a phone', () => {
  it('ignores a gentle wobble and counts hard shakes', () => {
    expect(shakeStrain(0)).toBe(0)
    expect(shakeStrain(3)).toBe(0)
    expect(shakeStrain(20)).toBeGreaterThan(shakeStrain(10))
  })

  it('snaps the chain with a still finger when the phone is shaken hard enough', () => {
    const config = chainConfig(1)
    const finger = { x: 200, y: 300 }
    const state = createChain(finger, config)
    // Hard shaking: ~24 m/s² at 60 readings a second
    const perFrame = shakeStrain(24)
    let frames = 0
    while (!state.broken && frames < 60 * 30) {
      stepChain(state, finger, DT, config, bounds, perFrame)
      frames++
    }
    expect(state.broken).toBe(true)
    // Not before the grace period, and not after a long struggle either
    expect(frames / 60).toBeGreaterThanOrEqual(config.minSeconds)
    expect(frames / 60).toBeLessThan(config.minSeconds + 3)
  })

  it('does not count shaking during the grace period', () => {
    const config = chainConfig(1)
    const state = createChain({ x: 200, y: 300 }, config)
    stepChain(state, { x: 200, y: 300 }, DT, config, bounds, 10000)
    expect(state.shaken).toBe(0)
  })
})
