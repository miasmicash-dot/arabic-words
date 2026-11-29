// How fond each species is of the garden. Pure functions only (the Dexie side is in economyStore.ts).
// Feeding a species on a new day adds points (once a day); after a week without food the points slowly fade.
// Points give a level 1..5, and the level decides how many of them come together on one visit.
import type { Affinity } from '../db'

/** Points for one feed (only the first feed of a day counts). */
export const FEED_POINTS = 10
/** Points needed for levels 1..5. */
export const LEVELS = [10, 30, 60, 100, 150] as const
export const MAX_LEVEL = 5
/** Days without food before the fondness starts to fade, and how many points it loses each day after that. */
export const GRACE_DAYS = 7
export const FADE_PER_DAY = 2

const dayNum = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}
export const daysBetween = (from: string, to: string) => dayNum(to) - dayNum(from)

export const blank = (id: string): Affinity => ({ id, points: 0, lastFedDay: null, seen: [] })

/** Points as they stand today, after any fading. */
export function pointsNow(a: Affinity | undefined, today: string): number {
  if (!a || !a.lastFedDay) return a?.points ?? 0
  const idle = daysBetween(a.lastFedDay, today) - GRACE_DAYS
  return Math.max(0, a.points - Math.max(0, idle) * FADE_PER_DAY)
}

/** 0 (never fed or faded away) .. 5 ("lives here"). */
export function levelOf(points: number): number {
  let l = 0
  for (const t of LEVELS) if (points >= t) l++
  return l
}

export const levelNow = (a: Affinity | undefined, today: string) => levelOf(pointsNow(a, today))

/** Progress inside the current level, 0..1 (1 at the top level). */
export function progressOf(points: number): number {
  const l = levelOf(points)
  if (l >= MAX_LEVEL) return 1
  const lo = l === 0 ? 0 : LEVELS[l - 1]
  return Math.max(0, Math.min(1, (points - lo) / (LEVELS[l] - lo)))
}

/** She fed this species `food` today. Points only once a day; the food is remembered as seen (its animation unlocked). */
export function feed(a: Affinity | undefined, id: string, food: string, today: string): { next: Affinity; gained: number; unlocked: boolean } {
  const cur = a ?? blank(id)
  const already = cur.lastFedDay === today
  const base = pointsNow(cur, today)
  const gained = already ? 0 : FEED_POINTS
  const unlocked = !cur.seen.includes(food)
  return {
    next: { id, points: base + gained, lastFedDay: today, seen: unlocked ? [...cur.seen, food] : cur.seen },
    gained,
    unlocked,
  }
}

/** How many come together at this level (level 4 brings 4 or 5, chosen by the visit's seed). */
export function groupSize(level: number, seed = 0): number {
  if (level >= 5) return 5
  if (level === 4) return 4 + (Math.abs(seed) % 2)
  return Math.max(1, level)
}

/** How many live in the garden, for the Journal (0 = not one yet). */
export function residents(level: number): number {
  return level <= 0 ? 0 : level >= 5 ? 5 : level === 4 ? 4 : level
}

/** Fed species come a bit more often. */
export const boostFor = (level: number) => 1 + 0.25 * Math.max(0, level)

export const LEVEL_NAMES = ['Not yet', 'A visitor', 'A pair', 'A family', 'A herd', 'Lives here'] as const
