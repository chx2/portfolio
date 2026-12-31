// A ball and chain for the cursor. The chain is a verlet rope from a fake
// cursor to a heavy ball; the fake cursor trails the real pointer and gets
// dragged back when the chain is pulled taut. Pure functions, no DOM.

export interface Vec {
  x: number
  y: number
}

export interface Particle extends Vec {
  /** Position last step; verlet keeps velocity implicitly */
  px: number
  py: number
}

export interface ChainConfig {
  /** Rope segments between cursor and ball */
  links: number
  /** Full chain length in px */
  length: number
  ballRadius: number
  /** Share of the gap to the pointer the cursor closes each frame (lower = heavier) */
  follow: number
  /** Share of the chain's overstretch the cursor gives back to the ball */
  drag: number
  /** How readily the ball moves when the chain pulls it (lower = heavier) */
  ballYield: number
  /** Seconds before shaking starts to count */
  minSeconds: number
  /** Pointer travel in px, after minSeconds, that snaps the chain */
  breakDistance: number
  /** A safety valve: the chain gives up after this long regardless */
  maxSeconds: number
}

export interface ChainState {
  cursor: Vec
  pointer: Vec
  rope: Particle[]
  elapsed: number
  /** Pointer travel counted towards breaking */
  shaken: number
  /** 0..1 progress towards snapping */
  strain: number
  broken: boolean
  /** Seconds since it broke */
  sinceBroken: number
}

export interface Bounds {
  width: number
  height: number
}

const FOLLOW = [0.3, 0.2, 0.14, 0.1, 0.07]
const GRAVITY = 0.55
const BALL_GRAVITY = 0.9
const AIR = 0.985
const FLOOR_FRICTION = 0.82
const ITERATIONS = 10

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/**
 * How much chain strain one devicemotion reading adds: acceleration beyond a
 * gentle wobble, in m/s², scaled to px-of-travel. Hard shaking reads 15-30.
 */
export function shakeStrain(acceleration: number): number {
  const SHAKE_FLOOR = 4
  const PX_PER_UNIT = 5
  return Math.max(0, acceleration - SHAKE_FLOOR) * PX_PER_UNIT
}

/** Heavier, longer and harder to break with every strike */
export function chainConfig(strike: number): ChainConfig {
  const level = clamp(Math.round(strike), 1, 5)
  return {
    links: 12,
    length: 110 + level * 12,
    ballRadius: 12 + level * 3,
    follow: FOLLOW[level - 1],
    drag: 0.35 + level * 0.1,
    ballYield: 0.4 - level * 0.06,
    minSeconds: 1.5 + level,
    breakDistance: 2500 + level * 1200,
    maxSeconds: 40 + level * 5,
  }
}

/** A chain hanging straight down from `at` */
export function createChain(at: Vec, config: ChainConfig): ChainState {
  const segment = config.length / config.links
  const rope = Array.from({ length: config.links + 1 }, (_, i) => {
    const y = at.y + i * segment * 0.6
    return { x: at.x, y, px: at.x, py: y }
  })
  return { cursor: { ...at }, pointer: { ...at }, rope, elapsed: 0, shaken: 0, strain: 0, broken: false, sinceBroken: 0 }
}

/**
 * Advances the simulation by `dt` seconds towards the real pointer position.
 * `shake` is extra strain from elsewhere (a tablet being shaken), in the same
 * px-of-travel units as pointer movement.
 */
export function stepChain(state: ChainState, pointer: Vec, dt: number, config: ChainConfig, bounds: Bounds, shake = 0): void {
  const frames = clamp(dt * 60, 0, 3)
  const rope = state.rope
  const ball = rope[rope.length - 1]
  const segment = config.length / config.links

  if (state.broken) {
    state.sinceBroken += dt
  } else {
    // Shaking only counts once they've been chained for a while
    state.elapsed += dt
    const moved = Math.hypot(pointer.x - state.pointer.x, pointer.y - state.pointer.y)
    if (state.elapsed >= config.minSeconds) state.shaken += moved + Math.max(0, shake)
    state.strain = clamp(state.shaken / config.breakDistance, 0, 1)
    if (state.strain >= 1 || state.elapsed >= config.maxSeconds) {
      state.broken = true
      // Send the links flying a little as it snaps
      for (const p of rope) {
        p.px = p.x - (Math.random() - 0.5) * 8
        p.py = p.y + 2 + Math.random() * 4
      }
    }

    // The cursor trails the pointer...
    const k = 1 - Math.pow(1 - config.follow, frames)
    state.cursor.x += (pointer.x - state.cursor.x) * k
    state.cursor.y += (pointer.y - state.cursor.y) * k

    // ...and the ball drags it back when the chain is taut
    const dx = ball.x - state.cursor.x
    const dy = ball.y - state.cursor.y
    const d = Math.hypot(dx, dy)
    const slack = config.length * 1.05
    if (d > slack) {
      const pull = ((d - slack) / d) * config.drag
      state.cursor.x += dx * pull
      state.cursor.y += dy * pull
    }
    state.cursor.x = clamp(state.cursor.x, 0, bounds.width)
    state.cursor.y = clamp(state.cursor.y, 0, bounds.height)
  }
  state.pointer = { ...pointer }

  // Verlet: carry each particle's velocity forward and let it fall
  const pinned = state.broken ? -1 : 0
  rope.forEach((p, i) => {
    if (i === pinned) return
    const vx = (p.x - p.px) * AIR
    const vy = (p.y - p.py) * AIR
    p.px = p.x
    p.py = p.y
    p.x += vx
    p.y += vy + (i === rope.length - 1 ? BALL_GRAVITY : GRAVITY) * frames
  })

  // Keep every link at most one segment long; the ball moves least
  for (let iter = 0; iter < ITERATIONS; iter++) {
    if (!state.broken) {
      rope[0].x = state.cursor.x
      rope[0].y = state.cursor.y
    }
    for (let i = 0; i < rope.length - 1; i++) {
      const a = rope[i]
      const b = rope[i + 1]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy)
      if (d <= segment || d === 0) continue
      const wa = i === pinned ? 0 : 1
      const wb = i + 1 === rope.length - 1 ? config.ballYield : 1
      if (wa + wb === 0) continue
      const excess = (d - segment) / d
      a.x += dx * excess * (wa / (wa + wb))
      a.y += dy * excess * (wa / (wa + wb))
      b.x -= dx * excess * (wb / (wa + wb))
      b.y -= dy * excess * (wb / (wa + wb))
    }
  }

  // Floor and walls; the ball scrapes along the floor. A broken chain falls away.
  rope.forEach((p, i) => {
    if (i === pinned) return
    const isBall = i === rope.length - 1
    const r = isBall ? config.ballRadius : 2
    if (!state.broken && p.y > bounds.height - r) {
      p.y = bounds.height - r
      p.px = p.x - (p.x - p.px) * FLOOR_FRICTION
    }
    if (p.x < r) p.x = r
    if (p.x > bounds.width - r) p.x = bounds.width - r
  })
}
