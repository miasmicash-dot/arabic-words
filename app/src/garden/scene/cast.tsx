// Everyone who can visit the garden, and the piece of the scene that draws whoever the director has on stage.
import { useEffect, useState, type ReactNode } from 'react'
import type { Mode, Slot, Visit } from './director'
import { allowed, type Env } from './director'
import type { Ctx, FeedArg, Layer, Species, VisitProps } from './kit'
import { SMALL } from './species-small'
import { WALKERS } from './species-walkers'
import { WILD } from './species-wild'
import { PIECE_CAST } from './pieces-cast'
import { HOME_CAST } from './lives-here'
import { SOLO } from './feeding'
import { feedDef } from './feeds'
import { groupSize } from '../affinity'

export const CAST: Record<string, Species> = { ...WALKERS, ...SMALL, ...WILD, ...PIECE_CAST, ...HOME_CAST }

/** Cast entries that are not a species of their own (a scene, a visit to a garden piece, a "lives here" story). */
export const NOT_SPECIES = new Set(['apples', 'chase', 'duckling', ...Object.keys(PIECE_CAST), ...Object.keys(HOME_CAST)])
/** Ids of the species drawn in the garden (for the Garden Journal). */
export const SPECIES_IDS = Object.keys(CAST).filter((id) => !NOT_SPECIES.has(id))
/** Species drawn in the garden, for the count and the playground. */
export const SPECIES = SPECIES_IDS.map((id) => CAST[id].name)

/** Visits that already bring their own flock or family (they are never doubled up). */
const GROUPS_ALREADY = new Set(['sparrow', 'duck', 'duckling', 'sheep', 'goat', 'cow', 'camel', 'horse', 'elephant', 'swallow', 'goose', 'firefly', 'ant', 'cabbage', 'monkey', 'chase', 'apples'])

/**
 * A visit by `n` of a kind, as ONE visit in one slot: the others follow the same story a moment later, a little to
 * the side; the young are smaller. onDone when the last one has gone.
 */
function Party({ C, n, seed, ctx, onDone, feed, pond }: { C: (p: VisitProps) => ReactNode; n: number; seed: number; ctx: Ctx; onDone: () => void; feed?: FeedArg; pond: boolean }) {
  const [left, setLeft] = useState(n)
  const [shown, setShown] = useState(ctx.still ? n : 1)
  useEffect(() => {
    if (shown >= n) return
    const t = setTimeout(() => setShown((k) => k + 1), 700)
    return () => clearTimeout(t)
  }, [shown, n])
  useEffect(() => {
    if (left <= 0) onDone()
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps
  const one = () => setLeft((l) => l - 1)
  // the followers do not eat her food (only the first one does), but they do everything else
  const quiet: Ctx = { ...ctx, daily: null, call: (name) => (name === 'bite' || name === 'take' ? undefined : ctx.call(name)) }
  return (
    <>
      {Array.from({ length: Math.min(shown, n) }, (_, i) => {
        if (i === 0) return <C key={0} seed={seed} ctx={ctx} onDone={one} feed={feed} />
        const young = i % 2 === 0
        const dx = (i % 2 ? -1 : 1) * (16 + 10 * Math.ceil(i / 2))
        const dy = pond ? 0 : (i % 2) * 3
        return (
          <g key={i} transform={`translate(${dx},${dy})`}>
            <C seed={seed} ctx={{ ...quiet, size: young ? 0.62 : 0.92 }} onDone={one} feed={feed} />
          </g>
        )
      })}
    </>
  )
}

export function Cast({ layer, visits, ctx: base, onDone, levels, feedOf, onFood }: {
  layer: Layer
  visits: Visit[]
  ctx: Ctx
  onDone: (id: number) => void
  levels?: Record<string, number>
  feedOf?: (v: Visit) => FeedArg | null
  /** a feeding visitor ate (`bite`) or picked up (`take`) a portion of the food it came for */
  onFood?: (drop: number, name: string) => void
}) {
  return (
    <>
      {visits.map((v) => {
        const sp = CAST[v.sp]
        const feed = v.feed && feedOf ? feedOf(v) : null
        const fd = feed ? feedDef(v.sp, feed.food) : undefined
        if (!sp || (fd ? fd.layer : sp.layer) !== layer) return null
        const drop = v.feed?.drop
        // each feeding visitor eats only from its own food
        const ctx: Ctx = fd && drop !== undefined && onFood ? { ...base, call: (n) => (n === 'bite' || n === 'take' ? onFood(drop, n) : base.call(n)) } : base
        const C = fd ? fd.Comp : sp.Comp
        const level = levels?.[v.sp] ?? 0
        let n = level > 1 && !SOLO.has(v.sp) ? groupSize(level, v.seed) : 1
        // the date palm brings a pair of doves
        if (v.sp === 'dove' && levels?._palm) n = Math.max(2, n)
        const self = fd ? !!fd.self : GROUPS_ALREADY.has(v.sp) || (v.sp === 'squirrel' && !!ctx.daily)
        if (n <= 1 || self) return <C key={v.id} seed={v.seed} ctx={ctx} onDone={() => onDone(v.id)} n={n} feed={feed ?? undefined} />
        return <Party key={v.id} C={C} n={n} seed={v.seed} ctx={ctx} onDone={() => onDone(v.id)} feed={feed ?? undefined} pond={layer === 'pond'} />
      })}
    </>
  )
}

/**
 * Reduced motion: a calm still picture instead of stories. A couple of visitors, chosen by the day, standing in a
 * quiet moment of their story.
 */
export function stillVisits(env: Env, day: string): Visit[] {
  let h = 0
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) | 0
  const want: [Slot, string[]][] =
    env.mode === 'night'
      ? [['near', ['owl']], ['walker', ['hedgehog']]]
      : [['walker', ['rabbit', 'nova', 'hedgehog', 'fox']], ['near', ['robin', 'ladybird', 'painted butterfly', 'dove']]]
  const out: Visit[] = []
  for (const [slot, ids] of want) {
    const ok = ids.filter((id) => CAST[id] && allowed(CAST[id], env))
    if (!ok.length) continue
    const sp = ok[Math.abs(h) % ok.length]
    out.push({ id: out.length + 1, sp, slot, seed: Math.abs(h) + out.length, at: 0 })
  }
  return out
}

export function modeOf(night: number): Mode {
  return night > 0.6 ? 'night' : night < 0.5 ? 'day' : 'dusk'
}
