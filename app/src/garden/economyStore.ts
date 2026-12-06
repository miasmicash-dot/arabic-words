// The Dexie side of the garden economy: how fond each species is (affinity.ts has the pure rules), the special-tree
// plots, and which garden pieces and extras she owns. Small hooks keep the garden, the Journal and the playground in step.
import { useEffect, useState } from 'react'
import { db, type Affinity, type Plot } from '../db'
import { feed, levelNow, LEVELS } from './affinity'
import { onPlotsChanged, plotsChanged, TREE_STAGES } from './grow'
import { ITEM, PIECES, TREES } from '../shop/catalog'
import { use, useInventory } from '../shop/inventory'

/** Marker kept in `seen` once a species has reached "lives here", so its family story stays unlocked even if it fades. */
export const HOME_MARK = 'lives-here'

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((f) => f())

/** Every species' fondness, kept up to date. */
export function useAffinities(): Record<string, Affinity> {
  const [all, setAll] = useState<Record<string, Affinity>>({})
  useEffect(() => {
    let live = true
    const load = () => db.affinity.toArray().then((rows) => live && setAll(Object.fromEntries(rows.map((a) => [a.id, a]))))
    load()
    listeners.add(load)
    return () => {
      live = false
      listeners.delete(load)
    }
  }, [])
  return all
}

/** Levels (0..5) as they stand on `today`. */
export function levelsOf(all: Record<string, Affinity>, today: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [id, a] of Object.entries(all)) out[id] = levelNow(a, today)
  return out
}

export interface FeedResult {
  /** first time this species ate this food: its animation is now unlocked */
  unlocked: boolean
  /** just reached "lives here" for the first time */
  home: boolean
  level: number
  gained: number
}

/** `sp` came to eat `food` today: points (once a day) and the animation unlocked. */
export async function recordFeed(sp: string, food: string, today = dayKey()): Promise<FeedResult> {
  const r = feed(await db.affinity.get(sp), sp, food, today)
  let next = r.next
  const level = levelNow(next, today)
  const home = level >= 5 && !next.seen.includes(HOME_MARK)
  if (home) next = { ...next, seen: [...next.seen, HOME_MARK] }
  await db.affinity.put(next)
  changed()
  return { unlocked: r.unlocked, home, level, gained: r.gained }
}

/** Playground: set a species straight to a level (fed today, so it does not fade at once). */
export async function setLevel(sp: string, level: number, today = dayKey()): Promise<void> {
  const cur = (await db.affinity.get(sp)) ?? { id: sp, points: 0, lastFedDay: null, seen: [] }
  const points = level <= 0 ? 0 : LEVELS[Math.min(5, level) - 1]
  const seen = level >= 5 && !cur.seen.includes(HOME_MARK) ? [...cur.seen, HOME_MARK] : cur.seen
  await db.affinity.put({ ...cur, points, lastFedDay: level <= 0 ? null : today, seen })
  changed()
}

/** Playground: mark every feeding animation of a species as seen (or forget them all). */
export async function setSeen(sp: string, seen: string[]): Promise<void> {
  const cur = (await db.affinity.get(sp)) ?? { id: sp, points: 0, lastFedDay: null, seen: [] }
  await db.affinity.put({ ...cur, seen })
  changed()
}

// ---------- special trees ----------

export const PLOT_IDS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] as const

export function usePlots(): Plot[] {
  const [plots, setPlots] = useState<Plot[]>([])
  useEffect(() => {
    let live = true
    const load = () => db.plots.toArray().then((p) => live && setPlots(p))
    load()
    const off = onPlotsChanged(load)
    return () => {
      live = false
      off()
    }
  }, [])
  return plots
}

/** Plant a seed she owns in a free plot (uses the seed). */
export async function plantTree(plot: string, tree: string, today = dayKey()): Promise<boolean> {
  if (!ITEM[tree] || ITEM[tree].section !== 'tree' || (await db.plots.get(plot))) return false
  if (!(await use(tree))) return false
  await db.plots.put({ id: plot, tree, plantedDay: today, growth: 0 })
  plotsChanged()
  return true
}

/** Playground: put any tree at any stage in a plot, or clear it. */
export async function setPlot(plot: string, tree: string | null, growth = 0, today = dayKey()): Promise<void> {
  if (!tree) await db.plots.delete(plot)
  else await db.plots.put({ id: plot, tree, plantedDay: today, growth: Math.max(0, Math.min(TREE_STAGES - 1, growth)) })
  plotsChanged()
}

// ---------- what she owns ----------

const PIECE_IDS = new Set(PIECES.map((p) => p.id))
const TREE_IDS = new Set(TREES.map((t) => t.id))

/** Pieces, seeds not yet planted, and Nova's extras she owns. */
export function useOwned() {
  const inv = useInventory()
  const pieces = Object.keys(inv).filter((id) => PIECE_IDS.has(id) && inv[id] > 0).sort()
  const seeds = Object.keys(inv).filter((id) => TREE_IDS.has(id) && inv[id] > 0)
  return { inv, pieces, seeds, nova: { bell: (inv['extra-bell'] ?? 0) > 0, bow: (inv['extra-bow'] ?? 0) > 0 } }
}
