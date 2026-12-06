// Feeding visits (points economy): she puts food out from the 🧺 button, the food lies in a sensible spot, and one of
// the species that likes it comes to eat it with its own little story, different from its everyday visit. Each bite
// sends `bite` (or `take` when it picks a piece up) so the scene can show the food going.
import { useMemo, useState, type ReactNode } from 'react'
import { rng, type Rng } from './ink'
import { Actor, band, EASE, onPath, story, type Beat, type Look, type P } from './actor'
import { Acorn, Bee, Butterfly, Deer, Elephant, Hedgehog, Horse, NovaWalk, Rabbit, Squirrel } from './Creatures'
import { Bumblebee, Caterpillar, Chipmunk, Duck, FarHerdAnimal, FENCE, Fish, Heron, Hummingbird, Kingfisher, Mouse, Nova, NOVA, NovaBits, Snail, Songbird, Swan, Toad, Tortoise, Turtle, type Herd } from './Critters'
import { LINES, yAt } from './Landscape'
import { REEDS } from './Pond'
import { dur, int, offEdge, padTo, type Ctx, type FeedArg, type Layer, type VisitProps } from './kit'
import type { Palette } from './palette'
import './feeding.css'

// ---------- where the food goes ----------

export type Spot = 'path' | 'ground' | 'fence' | 'post' | 'pond' | 'bank' | 'meadow' | 'plant'
export const SPOT_LAYER: Record<Spot, Layer> = { path: 'front', ground: 'front', fence: 'front', post: 'front', plant: 'front', pond: 'pond', bank: 'pond', meadow: 'far' }
/** food drawn smaller far away */
export const SPOT_SCALE: Record<Spot, number> = { path: 1, ground: 1, fence: 0.9, post: 0.9, plant: 1, pond: 0.9, bank: 0.85, meadow: 0.5 }
/** where a seed cake hangs: under the top rail of the fence */
export const POST_HOOK: P = FENCE.rail(-24)
/** how many bites a portion of food lasts */
export const PORTIONS = 3

export const PCX = 258
export const WATER = 557
export const onWater = (x: number) => WATER + Math.max(0, 1 - Math.abs(x - PCX) / 100) * 3
export const midY = (x: number) => yAt(LINES.mid, x) + 6
export const deerGround = (x: number) => Math.min(552, yAt(LINES.near, x) + 14 + Math.max(0, 1 - Math.abs(x - 200) / 60) * 24)
export const mid = (c: Ctx) => (c.view.x0 + c.view.x1) / 2
export const clampX = (c: Ctx, x: number, m = 50) => Math.max(c.view.x0 + m, Math.min(c.view.x1 - m, x))

/** A place in the garden for food that goes in this kind of spot (see feedDef in feeds.ts for which spot). */
export function placeFood(spot: Spot, c: Ctx, r: Rng): { at: P; spot: Spot } {
  const span = c.view.x1 - c.view.x0
  // left or right of the main plant, away from its trunk and the rabbit's burrow
  const side = () => {
    for (let i = 0; i < 6; i++) {
      const x = clampX(c, c.view.x0 + span * (r.next() < 0.5 ? r.range(0.12, 0.34) : r.range(0.66, 0.86)))
      if (Math.abs(x - c.plant.x) > 60 && Math.abs(x - 438) > 34) return x
    }
    return clampX(c, c.plant.x + 140)
  }
  switch (spot) {
    case 'path': {
      const x = side()
      return { spot, at: [x, onPath(x) + 11] }
    }
    case 'ground': {
      const x = side()
      return { spot, at: [x, band(0.5)(x)] }
    }
    case 'fence': {
      const f = c.pieces?.['piece-feeder']
      return { spot, at: f ?? FENCE.rail(-14) }
    }
    case 'post':
      return { spot, at: POST_HOOK }
    case 'plant':
      return { spot, at: [clampX(c, c.plant.x + 66), c.plant.y + 12] }
    case 'pond': {
      const x = Math.max(c.view.x0 + 30, PCX + r.range(-50, 40))
      return { spot, at: [x, onWater(x) + 1] }
    }
    case 'bank': {
      const x = Math.max(c.view.x0 + 52, 150)
      return { spot, at: [x, deerGround(x) + 3] }
    }
    case 'meadow': {
      const left = r.next() < 0.55
      const x = clampX(c, left ? r.range(330, 430) : r.range(790, 870), 60)
      return { spot, at: [x, midY(x)] }
    }
  }
}

// ---------- the food itself ----------

const CARROT = 'M-7,-1.8 C-2,-2.4 3,-1.2 7.5,0 C3,1.2 -2,2.4 -7,1.8Z'
export function Carrot({ s, ink, len = 1 }: { s: (c: string) => string; ink: string; len?: number }) {
  return (
    <g>
      <g transform={`translate(-7,0) scale(${len.toFixed(2)},1) translate(7,0)`}><path d={CARROT} fill={s('#ef8a2c')} stroke={ink} strokeWidth={0.6} /></g>
      <path d="M-7,-1 l-4,-3 M-7,0 l-5,-0.5 M-7,1 l-4,2.6" stroke={s('#5f9e45')} strokeWidth={1.1} strokeLinecap="round" />
    </g>
  )
}
const Nut = ({ ink }: { ink: string }) => <g transform="translate(0,-4)"><Acorn ink={ink} /></g>
function Worms({ s, ink, n }: { s: (c: string) => string; ink: string; n: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${-6 + i * 2.4},-3.6 q1.4,-1.6 2.6,0 q1.2,1.4 2.4,0`} stroke={s('#c99a62')} strokeWidth={1.3} fill="none" strokeLinecap="round" />
      ))}
      <path d="M-10,-3.4 L10,-3.4 L7.4,1 L-7.4,1Z" fill={s('#b5643c')} stroke={ink} strokeWidth={0.7} />
      <path d="M-9,-2.2 L9,-2.2" stroke={s('#d9895a')} strokeWidth={0.8} />
    </g>
  )
}
function Dish({ s, ink, n, color }: { s: (c: string) => string; ink: string; n: number; color: string }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} transform={`translate(${-5 + i * 2.2},${-4 - (i % 2)})`} d="M-1.6,0 C-0.8,-1 0.8,-1 1.6,0 C0.8,1 -0.8,1 -1.6,0Z M1.6,0 l1,-0.9 l0,1.8Z" fill={s('#c8875a')} stroke={ink} strokeWidth={0.3} />
      ))}
      <path d="M-9,-3.4 L9,-3.4 L7,1 L-7,1Z" fill={s(color)} stroke={ink} strokeWidth={0.7} />
      <path d="M-4,-1 l2,0 M1,-1 l3,0" stroke="#ffffff" strokeWidth={0.6} opacity={0.6} />
    </g>
  )
}
export function Apple({ s, ink, c = '#cf3a2c' }: { s: (c: string) => string; ink: string; c?: string }) {
  return (
    <g>
      <circle cx={0} cy={-3.4} r={3.6} fill={s(c)} stroke={ink} strokeWidth={0.6} />
      <path d="M0,-6.8 l0.6,-1.8" stroke={s('#5a3e2a')} strokeWidth={0.6} />
      <circle cx={-1.2} cy={-4.6} r={0.9} fill="#fff" opacity={0.5} />
    </g>
  )
}
const FRUIT: Record<string, string> = { orange: '#f39324', lemon: '#f5d93c', pear: '#c8d150', pomegranate: '#c02c3e', fig: '#7b3f6e', olive: '#5f6b2e', apple: '#cf3a2c' }

/** Food lying in the garden; `left` portions of PORTIONS are still there. Drawn with its foot at (0,0). */
export function FoodArt({ food, left, pal, onWaterTop }: { food: string; left: number; pal: Palette; onWaterTop?: boolean }) {
  const s = pal.shade
  const ink = pal.c.ink
  const n = Math.max(0, Math.min(PORTIONS, Math.ceil(left)))
  const f = Math.max(0, Math.min(1, left / PORTIONS))
  if (n <= 0) return null
  const specks = (colors: string[], count: number, w: number, y = -1) =>
    Array.from({ length: count }, (_, i) => (
      <ellipse key={i} cx={((i * 37) % 19) / 19 * w * 2 - w} cy={y - ((i * 13) % 5) * 0.5} rx={1} ry={0.7} fill={s(colors[i % colors.length])} stroke={ink} strokeWidth={0.2} />
    ))
  switch (food) {
    case 'food-carrots':
      return <g>{Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${-6 + i * 6},${-1 - i * 1.4}) rotate(${-14 + i * 12})`}><Carrot s={s} ink={ink} /></g>)}</g>
    case 'food-seeds':
      return (
        <g>
          <ellipse cx={0} cy={-1.2} rx={8 * (0.4 + 0.6 * f)} ry={2.6 * (0.4 + 0.6 * f)} fill={s('#c9a46a')} stroke={ink} strokeWidth={0.5} />
          {specks(['#3a2e22', '#e9d28a', '#8a6a3a'], 4 + n * 3, 6 * (0.4 + 0.6 * f), -2)}
        </g>
      )
    case 'food-nuts':
      return <g>{Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${-6 + i * 6},${i % 2 ? 0.6 : 0}) rotate(${i * 25 - 20})`}><Nut ink={ink} /></g>)}</g>
    case 'food-mealworms':
      return <Worms s={s} ink={ink} n={n * 2} />
    case 'food-apples':
      return <g>{Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${-6 + i * 6},${i === 1 ? 1 : 0})`}><Apple s={s} ink={ink} c={i === 1 ? '#e5a23a' : '#cf3a2c'} /></g>)}</g>
    case 'food-grain':
      if (onWaterTop)
        return (
          <g className="fd-bob">
            {Array.from({ length: n * 4 }, (_, i) => <ellipse key={i} cx={((i * 29) % 23) - 11} cy={((i * 7) % 3) - 1} rx={1.1} ry={0.6} fill={s('#e6c25a')} stroke={ink} strokeWidth={0.2} />)}
            <ellipse cx={0} cy={0.6} rx={13} ry={2.4} fill="none" stroke="#e6f6ff" strokeWidth={0.6} opacity={0.6} />
          </g>
        )
      return (
        <g>
          <ellipse cx={0} cy={-1.4} rx={9 * (0.4 + 0.6 * f)} ry={3 * (0.4 + 0.6 * f)} fill={s('#e6c25a')} stroke={ink} strokeWidth={0.5} />
          <path d="M-4,-3 l1,-3 M0,-3.4 l0.4,-3.6 M4,-3 l-0.6,-3" stroke={s('#c9a23a')} strokeWidth={0.8} opacity={f} />
        </g>
      )
    case 'food-hay':
      return (
        <g>
          <g transform={`scale(1,${(0.35 + 0.65 * f).toFixed(2)})`}>
            <path d="M-12,0 L-11,-13 C-4,-15 4,-15 11,-13 L12,0Z" fill={s('#e3c262')} stroke={ink} strokeWidth={0.8} />
            <path d="M-8,-12 L-8,0 M8,-12 L8,0" stroke={s('#a8462e')} strokeWidth={1.2} />
            <path d="M-10,-6 l5,-1 M-2,-9 l5,1 M3,-4 l6,-1" stroke={s('#b89a3a')} strokeWidth={0.6} />
          </g>
          <path d="M-14,0 l4,-2 M12,0 l4,-1.6 M-4,0.4 l3,-1" stroke={s('#d9b24a')} strokeWidth={0.8} strokeLinecap="round" />
        </g>
      )
    case 'food-greens':
      return (
        <g>
          {Array.from({ length: n }, (_, i) => (
            <path key={i} transform={`translate(${-6 + i * 6},0) rotate(${-20 + i * 20})`} d="M0,0 C-6,-2 -7,-9 -2,-11 C0,-12 2,-12 3,-10 C7,-8 6,-2 0,0Z" fill={s(i === 1 ? '#8fcf5a' : '#6fb24c')} stroke={ink} strokeWidth={0.6} />
          ))}
          {n >= 2 && <g transform="translate(7,-1)"><path d="M0,0 L0,-6" stroke={s('#5f9e45')} strokeWidth={0.8} /><circle cx={0} cy={-7} r={2.6} fill={s('#f4d35e')} stroke={ink} strokeWidth={0.4} /></g>}
        </g>
      )
    case 'food-nectar':
      return (
        <g>
          {[-6, 0, 6].map((x, i) => {
            const full = i < n
            return (
              <g key={i} transform={`translate(${x},-12)`}>
                <path d={`M0,10 Q${(x / 3).toFixed(1)},4 0,0`} stroke={s('#5f9e45')} strokeWidth={1} fill="none" />
                <g className={full ? 'fd-nod' : undefined} style={{ transform: full ? undefined : 'rotate(28deg) scale(.8)', transformBox: 'fill-box', transformOrigin: '50% 100%', opacity: full ? 1 : 0.55 }}>
                  {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-2.6} rx={1.7} ry={2.6} transform={`rotate(${a})`} fill={s(['#e8455f', '#f08a3c', '#b45fd0'][i])} stroke={ink} strokeWidth={0.3} />)}
                  <circle cx={0} cy={0} r={1.3} fill={s('#ffd84a')} />
                  {full && <circle cx={0.6} cy={-0.6} r={0.5} fill="#fff" className="fd-glint" />}
                </g>
              </g>
            )
          })}
          <path d="M-9,-3 L9,-3 L7,1 L-7,1Z" fill={s('#c06a3e')} stroke={ink} strokeWidth={0.6} />
        </g>
      )
    case 'food-fish':
      return (
        <g className="fd-bob">
          {Array.from({ length: n * 4 }, (_, i) => <path key={i} transform={`translate(${((i * 31) % 25) - 12},${((i * 11) % 3) - 1}) rotate(${i * 47})`} d="M-1.2,-0.6 L1.2,-0.8 L1,0.7 L-1,0.6Z" fill={s(['#e8873a', '#c9562e', '#f2c14a'][i % 3])} />)}
          <ellipse cx={0} cy={0.6} rx={13} ry={2.4} fill="none" stroke="#e6f6ff" strokeWidth={0.6} opacity={0.6} />
        </g>
      )
    case 'food-nova':
      return <Dish s={s} ink={ink} n={n * 2} color="#7fa6d6" />
    case 'food-lick':
      return (
        <g transform={`scale(1,${(0.4 + 0.6 * f).toFixed(2)})`}>
          <path d="M-8,0 L-7,-9 C-3,-10.6 3,-10.6 7,-9 L8,0Z" fill={s('#efe1dc')} stroke={ink} strokeWidth={0.7} />
          <path d="M-4,-8 C-2,-6 1,-7 3,-5" stroke={s('#cdb4ad')} strokeWidth={0.8} fill="none" />
        </g>
      )
    case 'food-berries':
      return (
        <g>
          <path d="M-9,-2 L9,-2 L7,1 L-7,1Z" fill={s('#d8c9a8')} stroke={ink} strokeWidth={0.6} />
          {Array.from({ length: n * 3 }, (_, i) => <circle key={i} cx={-6 + (i % 5) * 3} cy={-3.4 - Math.floor(i / 5) * 2.2} r={1.6} fill={s(i % 3 === 2 ? '#b0283c' : '#3a4a8a')} stroke={ink} strokeWidth={0.3} />)}
          <path d="M5,-6 C7,-9 10,-9 11,-7 C9,-6 7,-6 5,-6Z" fill={s('#5f9e45')} stroke={ink} strokeWidth={0.3} />
        </g>
      )
    case 'food-sunflower':
      return (
        <g>
          <path d="M0,0 L0,-16" stroke={s('#7a5a3c')} strokeWidth={1.4} />
          <g transform="translate(0,-20) rotate(-14)">
            {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx={0} cy={-6.4} rx={1.5} ry={3} transform={`rotate(${i * 30})`} fill={s('#f4c430')} stroke={ink} strokeWidth={0.3} />)}
            <circle r={5} fill={s('#6b4422')} stroke={ink} strokeWidth={0.5} />
            {Array.from({ length: 3 - n }, (_, i) => <circle key={i} cx={-2 + i * 2.2} cy={-1 + (i % 2) * 2} r={1.3} fill={s('#c9a46a')} />)}
            {Array.from({ length: 6 }, (_, i) => <circle key={`d${i}`} cx={((i * 7) % 6) - 2.5} cy={((i * 5) % 6) - 2.5} r={0.45} fill={s('#e9d28a')} />)}
          </g>
        </g>
      )
    case 'food-clover':
      return (
        <g>
          {Array.from({ length: n + 1 }, (_, i) => (
            <g key={i} transform={`translate(${-7 + i * 5},${-(i % 2)})`}>
              <path d="M0,0 L0,-5" stroke={s('#4f8a3a')} strokeWidth={0.7} />
              {[0, 120, 240].map((a) => <circle key={a} cx={0} cy={-2.2} r={1.8} transform={`translate(0,-5) rotate(${a}) translate(0,0)`} fill={s('#6fb24c')} stroke={ink} strokeWidth={0.3} />)}
              {i % 2 === 0 && <circle cx={1.6} cy={-8.4} r={1.4} fill={s('#f3e9f2')} stroke={s('#d6a3c9')} strokeWidth={0.5} />}
            </g>
          ))}
        </g>
      )
    case 'food-peas':
      return (
        <g className="fd-bob">
          {Array.from({ length: n * 4 }, (_, i) => <circle key={i} cx={((i * 29) % 23) - 11} cy={((i * 7) % 3) - 1} r={1.1} fill={s('#7cc24a')} stroke={ink} strokeWidth={0.25} />)}
          <ellipse cx={0} cy={0.6} rx={13} ry={2.4} fill="none" stroke="#e6f6ff" strokeWidth={0.6} opacity={0.6} />
        </g>
      )
    case 'food-pumpkin':
      return (
        <g>
          {Array.from({ length: n }, (_, i) => (
            <g key={i} transform={`translate(${-6 + i * 6},${i === 1 ? 0.8 : 0}) rotate(${i * 18 - 14})`}>
              <path d="M-3.4,0 L-2.6,-4.6 C-1,-5.6 1,-5.6 2.6,-4.6 L3.4,0Z" fill={s('#ee8a2a')} stroke={ink} strokeWidth={0.5} />
              <path d="M-2.6,-4.6 C-1,-5.6 1,-5.6 2.6,-4.6 L2.2,-3.6 C1,-4.3 -1,-4.3 -2.2,-3.6Z" fill={s('#f6d27a')} />
            </g>
          ))}
        </g>
      )
    case 'food-seedcake':
      return (
        <g>
          <path d="M0,0 L0,3" stroke={s('#6a8a4a')} strokeWidth={0.7} />
          <g transform={`scale(1,${(0.4 + 0.6 * f).toFixed(2)})`}>
            <path d="M-5,3 L5,3 L5,14 L-5,14Z" fill={s('#c9a46a')} stroke={ink} strokeWidth={0.6} />
            {specks(['#3a2e22', '#b0283c', '#e9d28a'], 9, 4, 9)}
          </g>
          <path d="M-6,2.8 L6,2.8" stroke={s('#6a8a4a')} strokeWidth={0.8} />
        </g>
      )
    case 'food-crickets':
      return (
        <g>
          {Array.from({ length: n * 2 }, (_, i) => (
            <path key={i} transform={`translate(${-5 + i * 2},${-3.6 - (i % 2)}) rotate(${i * 40 - 30})`} d="M-1.6,0 C-1,-0.8 1,-0.8 1.6,0 C1,0.6 -1,0.6 -1.6,0Z M1,-0.3 l1.6,-1.2" fill={s('#8a6a3a')} stroke={ink} strokeWidth={0.25} />
          ))}
          <path d="M-8,-3 C-8,0 8,0 8,-3Z" fill={s('#b9b2a6')} stroke={ink} strokeWidth={0.6} />
        </g>
      )
    default:
      if (food.startsWith('fruit-')) {
        const c = FRUIT[food.slice(6)] ?? FRUIT.apple
        return <g>{Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${-5 + i * 5},${i === 1 ? 1 : 0})`}><Apple s={s} ink={ink} c={c} /></g>)}</g>
      }
      return null
  }
}

// ---------- writing feeding stories ----------

export const sideOf = (c: Ctx, x: number) => (x > mid(c) ? 1 : -1)
export const toward = (from: number, to: number) => (to >= from ? 1 : -1) as 1 | -1

export interface FeedSimple {
  k: number
  hit?: [number, number, number, number]
  head?: P
  shadow?: number
  vars?: React.CSSProperties
  draw: (a: { s: (c: string) => string; ink: string; pal: Palette; pose: string; look: Look; held: number; food: string; ctx: Ctx }) => ReactNode
  story: (r: Rng, c: Ctx, f: FeedArg) => Beat[]
}

/**
 * One animal coming to eat. `take` picks a piece up (it shows in its mouth or paws: `held` = 1), `nibble` eats a
 * third of what it holds, `gone` finishes it; `bite` eats a portion where it lies.
 */
export function feeder(o: FeedSimple) {
  function FeedVisit({ seed, ctx, onDone, feed }: VisitProps) {
    const f = feed ?? { food: 'food-seeds', at: [ctx.plant.x + 120, onPath(ctx.plant.x + 120) + 11] as P, special: false }
    const [beats] = useState(() => o.story(rng(seed), ctx, f))
    const [held, setHeld] = useState(0)
    const onCall = (name: string) => {
      if (name === 'take') {
        setHeld(1)
        ctx.call('take')
      } else if (name === 'nibble') setHeld((h) => Math.max(0, h - 1 / 3))
      else if (name === 'gone') setHeld(0)
      else ctx.call(name)
    }
    return (
      <Actor
        beats={beats}
        k={o.k * (ctx.size ?? 1)}
        hit={o.hit}
        head={o.head}
        shadow={o.shadow}
        vars={o.vars}
        still={ctx.still}
        onDone={onDone}
        onCall={onCall}
        // a fed animal trusts her: a tap just brings a little heart
        tap={(at) => (at.n > 3 ? null : [{ ms: 900, pose: at.pose, fx: 'heart' }])}
        art={(look) => o.draw({ s: ctx.pal.shade, ink: ctx.pal.c.ink, pal: ctx.pal, pose: look.pose, look, held, food: f.food, ctx })}
      />
    )
  }
  // the story is kept on the component so tests can build it without a browser
  return Object.assign(FeedVisit, { story: o.story })
}

/** A group drawn by one component (flocks, ducklings, herds): `n` members, onDone when the last one leaves. */
export function useGroupDone(n: number, onDone: () => void) {
  const [, setLeft] = useState(n)
  return () => setLeft((l) => { if (l <= 1) setTimeout(onDone, 0); return l - 1 })
}

export const bites = (s: ReturnType<typeof story>, n: number, pose: string, ms: [number, number], r: Rng, between?: [string, number]) => {
  for (let i = 0; i < n; i++) {
    s.wait(r.range(ms[0], ms[1]), pose, { call: 'bite' })
    if (between) s.wait(between[1], between[0])
  }
  return s
}

// ---------- walkers on the path ----------

const rabbit = feeder({
  k: 0.95,
  hit: [-18, -48, 42, 50],
  head: [18, -46],
  shadow: 16,
  draw: (a) => (
    <g>
      <Rabbit s={a.s} ink={a.ink} pose={a.pose === 'nibble' ? 'sit' : a.pose} />
      {a.held > 0.01 && (
        <g transform="translate(22,-13) rotate(78)" className={a.pose === 'nibble' ? 'fd-chomp' : undefined}>
          <g transform={`translate(7.5,0) scale(${a.held.toFixed(2)},1) translate(-7.5,0)`}><Carrot s={a.s} ink={a.ink} /></g>
        </g>
      )}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'hop')
    const stand = fx - dir * 20
    // hops along, then stops dead: carrots!
    s.hops(stand - dir * 70, int(r, 3, 4), 360, 14).wait(900, 'alert').wait(800, 'sniff')
    s.xy(stand - dir * 30, (onPath(stand) + fy) / 2, 380, 'hop', { hop: 10 }).xy(stand, fy - 1, 380, 'hop', { hop: 8 }).wait(900, 'sniff')
    // picks one up and sits back to nibble it down to the leaves
    s.wait(600, 'eat', { call: 'take' }).wait(500, 'sit')
    for (let i = 0; i < 3; i++) s.wait(r.range(1300, 1700), 'nibble', { call: 'nibble' }).wait(450, i === 1 ? 'ears' : 'sit')
    s.wait(400, 'sit', { call: 'gone' })
    // then munches the other two where they lie
    s.wait(r.range(1700, 2200), 'eat', { call: 'bite' }).wait(500, 'ears').wait(r.range(1700, 2200), 'eat', { call: 'bite' })
    s.wait(900, 'sit', { fx: 'heart' })
    // a happy binky: a leap with a twist in the air
    s.xy(s.x + dir * 10, s.y, 520, 'hop', { hop: 30, rot: -18 }).xy(s.x - dir * 4, s.y, 520, 'hop', { hop: 22, rot: 14 }).wait(300, 'idle', { rot: 0 })
    if (f.special) s.wait(400, 'sit').xy(s.x + dir * 8, s.y, 560, 'hop', { hop: 38, rot: 340, fx: 'hearts' }).wait(300, 'idle', { rot: 0 }).wait(1200, 'thump', { fx: 'sparkle' })
    return s.xy(stand, onPath(stand), 300, 'hop', { hop: 8 }).hops(offEdge(c, -dir), int(r, 5, 6), 320, 18).end()
  },
})

const hedgehog = feeder({
  k: 0.9,
  hit: [-20, -26, 48, 28],
  head: [22, -14],
  shadow: 16,
  vars: { ['--walk' as string]: '.26s' },
  draw: (a) => <Hedgehog s={a.s} ink={a.ink} pose={a.pose === 'snuffle' ? 'sniff' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'walk')
    const stand = fx - dir * 25
    // trundles in, stops, nose up: it smells the worms
    s.go(stand - dir * 90, 34).wait(1000, 'sniff').wait(700, 'look')
    s.go(stand - dir * 20, 24).xy(stand, fy - 1, 700, 'walk')
    // snout deep in the dish, wiggling, crunching
    for (let i = 0; i < 3; i++) s.wait(r.range(1500, 2000), 'snuffle', { call: 'bite' }).wait(r.range(900, 1300), 'eat')
    s.wait(900, 'sniff').wait(800, 'look', { fx: 'heart' })
    if (f.special) s.wait(400, 'curl').xy(s.x + dir * 34, s.y, 1000, 'ball', { rot: dir * 360 }).xy(s.x, s.y, 1000, 'ball', { rot: 0, fx: 'hearts' }).wait(600, 'sniff')
    return s.xy(stand, onPath(stand), 600, 'walk').go(offEdge(c, -dir), 40).end()
  },
})

const squirrel = feeder({
  k: 1,
  hit: [-22, -40, 44, 42],
  head: [12, -32],
  shadow: 12,
  draw: (a) => (
    <g>
      <Squirrel s={a.s} ink={a.ink} pose={a.pose === 'stuff' ? 'sit' : a.pose} />
      {a.held > 0.01 && <g transform="translate(-6,0) rotate(-28) translate(6,0)"><ellipse cx={13} cy={-19} rx={3.6 + a.held * 1.6} ry={3 + a.held * 1.2} fill={a.s('#c4744a')} stroke={a.ink} strokeWidth={0.9} className="fd-puff" /></g>}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'hop')
    const stand = fx - dir * 16
    s.hops(stand - dir * 60, int(r, 4, 5), 230, 10).wait(600, 'alert').wait(500, 'swish')
    s.xy(stand, fy - 1, 450, 'hop', { hop: 8, hops: 2, ease: EASE.lin })
    // eats one sitting up, turning it in its paws
    s.wait(r.range(2200, 2800), 'eat', { call: 'bite' }).wait(500, 'look')
    // stuffs the next into its cheeks...
    s.wait(1400, 'stuff', { call: 'take' }).wait(700, 'alert')
    // ...hops a little way off, digs, buries it and pats the soil down
    const bx = stand + dir * r.range(40, 60)
    s.hops(bx, 2, 230, 9).wait(1300, 'dig', { fx: 'dirt' }).wait(400, 'dig', { call: 'gone' }).wait(900, 'thump', { fx: 'dust' })
    s.wait(600, 'look', { face: (-dir) as 1 | -1 }).wait(600, 'look', { face: dir as 1 | -1 })
    // back for the last one, which it carries away
    s.hops(stand, 2, 230, 9).wait(1200, 'stuff', { call: 'take' }).wait(500, 'swish')
    if (f.special) s.xy(s.x, s.y, 900, 'hop', { hop: 26, rot: dir * 360, fx: 'hearts' }).wait(300, 'idle', { rot: 0 }).wait(800, 'swish', { fx: 'sparkle' })
    return s.xy(stand, onPath(stand), 300, 'hop', { hop: 6 }).hops(offEdge(c, -dir), int(r, 5, 7), 220, 11).end()
  },
})

const NAP = new Set(['nap'])
const NOVA_SIT = new Set(['sit', 'groom', 'look', 'blink', 'knead'])
/** Nova asleep: a round loaf with her tail curled round, breathing slowly. */
export function NovaNap({ s, ink, bell, bow }: { s: (c: string) => string; ink: string; bell?: boolean; bow?: boolean }) {
  const w = s(NOVA.white)
  const g = s(NOVA.grey)
  const cr = s(NOVA.cream)
  return (
    <g className="pt-body">
      <path d="M-18,0 C-21,-12 -8,-19 4,-18 C14,-17 20,-11 19,-4 C18,-1 14,0 10,0Z" fill={w} stroke={ink} strokeWidth={1} />
      <path d="M-16,-8 C-12,-16 -2,-18 6,-16 C2,-12 -6,-9 -12,-6Z" fill={g} />
      <path d="M-18,-1 C-16,-5 -11,-6 -8,-4 C-8,-1 -12,0 -16,0Z" fill={cr} />
      <path d="M-17,0 C-22,-3 -21,3 -12,3 C-2,3.6 8,3 16,1.2" stroke={g} strokeWidth={3.6} fill="none" strokeLinecap="round" />
      <g transform="translate(13,-8)">
        <path d="M-6,-3 L-5,-10 L-1,-6Z" fill={g} stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
        <path d="M2,-6 L6,-10 L6.6,-3Z" fill={cr} stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
        <ellipse cx={0} cy={-1} rx={7.4} ry={6} fill={w} stroke={ink} strokeWidth={0.9} />
        <path d="M-7,-3 C-4,-7 -1,-7 0,-5 C-1,-2 -4,-1 -7,-1Z" fill={g} />
        <path d="M-4,-1 q1.4,1 2.8,0 M1.6,-1 q1.4,1 2.8,0" stroke={ink} strokeWidth={0.8} fill="none" strokeLinecap="round" />
        <path d="M0,1.8 L1.6,1.8 L0.8,2.8Z" fill={s('#d98a92')} />
        {bow && <NovaBits bow s={s} ink={ink} collar="" bellAt={[0, 0]} bowAt={[-4.6, -8.4]} />}
        {bell && <NovaBits bell s={s} ink={ink} collar="M-5,4 C-2,6 2,6 5,4" bellAt={[0, 5.8]} bowAt={[0, 0]} />}
      </g>
    </g>
  )
}

const nova = feeder({
  k: 0.85,
  hit: [-24, -48, 56, 50],
  head: [24, -40],
  shadow: 18,
  vars: { ['--walk' as string]: '.5s', ['--eat' as string]: '34deg' },
  draw: (a) => {
    const bits = a.ctx.nova
    if (NAP.has(a.pose)) return <NovaNap s={a.s} ink={a.ink} {...bits} />
    if (NOVA_SIT.has(a.pose)) return <g transform="scale(0.95)"><Nova s={a.s} ink={a.ink} pose={a.pose} {...bits} /></g>
    return <NovaWalk s={a.s} ink={a.ink} pose={a.pose === 'crunch' ? 'eat' : a.pose} {...bits} />
  },
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'trot')
    const stand = fx - dir * 26
    // comes trotting, tail high, the moment the treats rattle into the dish
    s.go(stand - dir * 40, 95, 'trot').xy(stand, fy - 1, 500, 'walk').wait(700, 'sniff')
    for (let i = 0; i < 3; i++) s.wait(r.range(1500, 1900), 'crunch', { call: 'bite' }).wait(400, 'idle')
    // licks her lips, a slow blink of thanks
    s.wait(600, 'sit').wait(r.range(2200, 2800), 'groom').wait(1300, 'blink', { fx: 'heart' })
    // finds a soft spot (her cushion if she has one), kneads it and curls up for a nap
    const cushion = c.pieces?.['piece-cushion']
    if (cushion) s.xy(cushion[0] - dir * 6, cushion[1] - 3, Math.abs(cushion[0] - s.x) * 25 + 600, 'walk').wait(400, 'sit')
    else s.xy(stand + dir * 34, onPath(stand + dir * 34), 1200, 'walk').wait(300, 'sit')
    s.wait(r.range(2600, 3400), 'knead').wait(500, 'sit')
    s.wait(r.range(5000, 7000), 'nap', { fx: 'zz' }).wait(r.range(3000, 4000), 'nap', { fx: 'zz' })
    if (f.special) s.wait(2600, 'nap', { fx: 'hearts' })
    s.wait(1700, 'stretch').wait(700, 'blink')
    return s.go(offEdge(c, -dir), 50).end()
  },
})

// deer at the pond bank
const deer = feeder({
  k: 0.6,
  hit: [-36, -110, 96, 112],
  head: [39, -18],
  shadow: 30,
  vars: { ['--walk' as string]: '.8s', ['--drink' as string]: '100deg', ['--eat' as string]: '70deg' },
  draw: (a) => <Deer s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const x0 = c.view.x0 - 70
    const s = story([x0, deerGround(x0)], deerGround, 'walk')
    const stand = fx - 26
    // steps out, sees the food, freezes; then comes closer, step by careful step
    s.go(Math.max(c.view.x0 + 20, stand - 70), 32).wait(1400, 'alert').wait(900, 'ears')
    s.go(stand - 30, 18).wait(900, 'look').go(stand, 14).xy(stand, fy - 2, 500, 'walk')
    const lick = f.food === 'food-lick'
    for (let i = 0; i < 3; i++) {
      if (lick) s.wait(1000, 'drink').wait(r.range(2000, 2600), 'lap', { call: 'bite' }).wait(800, 'lift')
      else s.wait(r.range(1300, 1700), 'eat', { call: 'bite' }).wait(r.range(1200, 1500), 'chew').wait(600, i === 1 ? 'ears' : 'idle')
    }
    s.wait(1000, 'flag', { fx: 'heart' }).wait(800, 'look')
    if (f.special) s.xy(s.x - 40, deerGround(s.x - 40), 600, 'flag', { hop: 22 }).xy(s.x + 10, deerGround(s.x + 10), 600, 'flag', { hop: 22, fx: 'hearts' }).wait(800, 'idle')
    return s.go(c.view.x0 - 90, 30).end()
  },
})

// ---------- the far meadow (big grazers, drawn a little nearer than the far hills) ----------

export function meadowStart(c: Ctx, dir: number, off = 0): P {
  const x = (dir > 0 ? c.view.x0 - 80 : c.view.x1 + 80) + off
  return [x, midY(x)]
}

const horse = feeder({
  k: 0.42,
  hit: [-60, -110, 130, 112],
  head: [56, -96],
  shadow: 30,
  vars: { ['--walk' as string]: '.7s', ['--trot' as string]: '.36s', ['--eat' as string]: '80deg' },
  draw: (a) => <Horse s={a.s} ink={a.ink} coat="#8a5a36" pose={a.pose} />,
  story: (r, c, f) => {
    const [fx] = f.at
    const dir = -sideOf(c, fx)
    const s = story(meadowStart(c, dir), midY, 'trot')
    const stand = fx - dir * 24
    // trots over, slows to a walk, nose out towards the food
    s.go(stand - dir * 70, 80, 'trot').go(stand, 26, 'walk').wait(800, 'alert')
    // big crunchy bites, lifting its head to chew
    for (let i = 0; i < 3; i++) s.wait(r.range(1600, 2000), 'crunch', { call: 'bite', fx: 'chips' }).wait(r.range(900, 1200), 'chew')
    // and a happy toss of the head
    s.wait(1300, 'toss', { fx: 'heart' }).wait(1000, 'swish')
    if (f.special) s.wait(1600, 'rear', { fx: 'hearts' }).hops(s.x + dir * 24, 3, 330, 7).wait(500, 'toss')
    return s.go(stand + dir * 40, 30, 'walk').go(offEdge(c, dir, 140), 80, 'trot').end()
  },
})

export function herdFeeder(kind: Herd, o: { k: number; speed: number; extra: (s: ReturnType<typeof story>, r: Rng, dir: number, f: FeedArg) => void; pose?: string; vars?: React.CSSProperties }) {
  return feeder({
    k: o.k,
    hit: [-8, -12, 18, 14],
    head: [7, -9],
    vars: { ['--walk' as string]: '.6s', ['--eat' as string]: '40deg', ...o.vars },
    draw: (a) => <FarHerdAnimal kind={kind} ink={a.ink} />,
    story: (r, c, f) => {
      const [fx] = f.at
      const dir = -sideOf(c, fx)
      const s = story(meadowStart(c, dir), midY, o.pose ?? 'walk')
      const stand = fx - dir * 7 * o.k
      s.go(stand - dir * 40, o.speed * 2, o.pose ?? 'walk').go(stand, o.speed, 'walk').wait(700, 'look')
      o.extra(s, r, dir, f)
      return s.go(offEdge(c, dir, 90), o.speed * 1.6, o.pose ?? 'walk').end()
    },
  })
}

const donkey = herdFeeder('donkey', {
  k: 2.4,
  speed: 14,
  extra: (s, r, dir, f) => {
    // long ears flick between every mouthful; then it kicks up its heels for joy
    for (let i = 0; i < 3; i++) s.wait(r.range(1800, 2300), 'eat', { call: 'bite' }).wait(900, 'ears')
    s.wait(900, 'toss', { fx: 'heart' }).wait(300, 'crouch').wait(1100, 'buck', { fx: 'dust', rot: -14 }).wait(400, 'idle', { rot: 0 })
    if (f.special) s.hops(s.x + dir * 20, 3, 320, 6).wait(1100, 'buck', { fx: 'hearts', rot: -14 }).wait(300, 'idle', { rot: 0 })
  },
})

const goat = herdFeeder('goat', {
  k: 2.4,
  speed: 16,
  extra: (s, r, dir, f) => {
    // climbs right up onto the hay (or grain sack) and nibbles from the top
    const top = f.food === 'food-hay'
    if (top) s.xy(f.at[0], f.at[1] - 6, 500, 'hop', { hop: 10 })
    for (let i = 0; i < 3; i++) s.wait(r.range(1500, 1900), 'eat', { call: 'bite' }).wait(700, i === 1 ? 'shake' : 'look')
    if (top) s.xy(f.at[0] + dir * 12, f.at[1], 500, 'hop', { hop: 8 })
    s.wait(400, 'crouch').xy(s.x + dir * 6, s.y, 450, 'hop', { hop: 10, fx: 'heart' })
    if (f.special) s.xy(s.x, s.y, 700, 'hop', { hop: 16, rot: dir * 360, fx: 'hearts' }).wait(300, 'idle', { rot: 0 })
  },
})

const cow = herdFeeder('cow', {
  k: 2.5,
  speed: 10,
  pose: 'plod',
  extra: (s, r, _dir, f) => {
    // big slow mouthfuls, then lies down to chew the cud
    for (let i = 0; i < 3; i++) s.wait(r.range(2200, 2800), 'eat', { call: 'bite' }).wait(1200, 'swish')
    s.wait(1400, 'idle', { sy: 0.62 }).wait(r.range(4000, 5200), 'chew').wait(1200, 'toss', { fx: 'heart' }).wait(1400, 'idle', { sy: 1 })
    if (f.special) s.wait(1500, 'swish', { fx: 'hearts' })
  },
})

const camel = herdFeeder('camel', {
  k: 2.4,
  speed: 9,
  pose: 'plod',
  vars: { ['--plod' as string]: '1.1s' },
  extra: (s, r, dir, f) => {
    // folds down to kneel beside the hay, eats lying down, then rises back end first
    s.wait(1500, 'idle', { sy: 0.6 })
    for (let i = 0; i < 3; i++) s.wait(r.range(2000, 2600), 'eat', { call: 'bite' }).wait(1000, 'chew')
    s.wait(900, 'idle', { sy: 0.8, rot: dir * 10 }).wait(900, 'idle', { sy: 1, rot: 0 }).wait(900, 'toss', { fx: 'heart' })
    if (f.special) s.wait(1400, 'look', { fx: 'hearts' })
  },
})

const elephant = feeder({
  k: 0.32,
  hit: [-60, -95, 140, 96],
  head: [70, -60],
  shadow: 40,
  vars: { ['--plod' as string]: '1.2s', ['--eat' as string]: '12deg' },
  draw: (a) => <Elephant s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r, c, f) => {
    const [fx] = f.at
    const dir = -sideOf(c, fx)
    const s = story(meadowStart(c, dir, -dir * 40), midY, 'plod')
    const stand = fx - dir * 26
    s.go(stand, 20, 'plod').wait(900, 'idle')
    // the trunk reaches down, curls the lick (or a mouthful) up, and again
    for (let i = 0; i < 3; i++) s.wait(r.range(1700, 2100), 'reach', { call: 'bite' }).wait(1100, 'curl')
    // a cooling shower over its back, and a happy trumpet
    s.wait(2600, 'spray').wait(2200, 'trumpet', { fx: 'heart' })
    if (f.special) s.wait(2400, 'trumpet', { fx: 'hearts' }).wait(1600, 'spray')
    return s.go(offEdge(c, dir, 160), 18, 'plod').end()
  },
})

/** Sheep come as a little flock (and lambs), crowd round the food nibbling; the lambs skip. */
function Sheep({ seed, ctx, onDone, feed, n = 1 }: VisitProps) {
  const f = feed ?? { food: 'food-grain', at: [380, midY(380)] as P, special: false }
  const flock = useMemo(() => {
    const r = rng(seed)
    const dir = -sideOf(ctx, f.at[0])
    const kinds: Herd[] = Array.from({ length: Math.max(1, n) }, (_, i) => (i >= 2 && i % 2 === 0 ? 'lamb' : 'sheep'))
    const T = 20000 + kinds.length * 1200
    return kinds.map((kind, i) => {
      const spotX = f.at[0] + (i - (kinds.length - 1) / 2) * 13 - dir * 14
      const st = meadowStart(ctx, dir, -dir * i * 18)
      const s = story(st, midY, 'walk')
      s.wait(i * 500, 'walk').go(spotX - dir * 40, 22, 'walk').go(spotX, 12, 'walk').wait(400, 'look')
      if (i === 0) bites(s, PORTIONS, 'eat', [2200, 2800], r, ['look', 800])
      else for (let k = 0; k < 3; k++) s.wait(r.range(2200, 2800), 'eat').wait(800, r.pick(['look', 'ears', 'idle']))
      if (kind === 'lamb') s.hops(s.x + r.sign() * 14, 3, 300, 6).wait(500, 'idle', { fx: 'heart' })
      else s.wait(900, 'toss', { fx: i === 0 ? 'heart' : undefined })
      if (f.special && i === 0) s.wait(1400, 'look', { fx: 'hearts' })
      return [...padTo(s.beats, T), { to: [offEdge(ctx, dir, 80) + i * dir * 14, midY(offEdge(ctx, dir, 80))] as P, ms: 9000, pose: 'walk', end: true } as Beat]
    })
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = useGroupDone(flock.length, onDone)
  return (
    <g>
      {flock.map((b, i) => (
        <Actor key={i} beats={b} k={2.4} hit={[-8, -10, 18, 12]} still={ctx.still} onDone={done} onCall={i === 0 ? ctx.call : undefined}
          vars={{ ['--walk' as string]: '.6s', ['--eat' as string]: '40deg' }} tap={() => [{ ms: 900, pose: 'look', fx: 'heart' }]}
          art={() => <FarHerdAnimal kind={i >= 2 && i % 2 === 0 ? 'lamb' : 'sheep'} ink={ctx.pal.c.ink} />} />
      ))}
    </g>
  )
}

// ---------- pond ----------

/** Ducks dabble for the grain, tails in the air; ducklings bob about pecking at floating grains. */
function Ducks({ seed, ctx, onDone, feed, n = 1 }: VisitProps) {
  const f = feed ?? { food: 'food-grain', at: [PCX, WATER + 1] as P, special: false }
  const plan = useMemo(() => {
    const r = rng(seed)
    const dir = f.at[0] < PCX ? -1 : 1
    const x0 = dir > 0 ? 168 : 352
    const mum = story([x0, onWater(x0)], onWater, 'swim')
    mum.beats[0].alpha = 0
    mum.wait(1000, 'swim', { alpha: 1 }).go(f.at[0] - dir * 10, 16, 'swim').wait(500, 'look')
    for (let i = 0; i < PORTIONS; i++) mum.wait(2600, 'dabble', { call: 'bite', fx: i === 0 ? 'ripple' : undefined }).wait(r.range(800, 1200), 'swim')
    mum.wait(1100, 'swim', { fx: 'splash', sc: 1.06 }).wait(400, 'swim', { sc: 1 }).wait(1300, 'preen', { fx: 'heart' })
    if (f.special) mum.wait(1400, 'nod', { fx: 'hearts' })
    mum.go(dir > 0 ? 352 : 166, 12, 'swim', { alpha: 0 })
    const babies = Math.max(0, n - 1)
    const adults2 = n === 2
    const young = Array.from({ length: babies }, (_, i) => {
      const b = story([x0 - dir * (12 + i * 10), onWater(x0)], onWater, 'swim')
      b.beats[0].alpha = 0
      b.wait(1400 + i * 400, 'swim', { alpha: 1 }).go(f.at[0] + (i % 2 ? 12 : -12) - dir * (6 + i * 4), 22, 'swim')
      for (let k = 0; k < 4; k++) b.wait(r.range(900, 1400), adults2 ? 'dabble' : 'nod').wait(r.range(500, 900), 'swim').xy(b.x + r.sign() * 6, b.y, 500, 'swim')
      return padTo(b.beats, dur(mum.beats) - 1500, 'swim').concat([{ to: [dir > 0 ? 352 : 166, onWater(dir > 0 ? 352 : 166)], ms: 3000, pose: 'swim', alpha: 0, end: true }])
    })
    return { mum: mum.end(), young }
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = useGroupDone(plan.young.length + 1, onDone)
  const s = ctx.pal.shade
  const ink = ctx.pal.c.ink
  return (
    <g>
      <Actor beats={plan.mum} k={1.6} hit={[-9, -10, 19, 12]} head={[4, -8]} still={ctx.still} onDone={done} onCall={ctx.call}
        tap={() => [{ ms: 900, pose: 'nod', fx: 'heart' }]} art={() => <Duck s={s} ink={ink} />} />
      {plan.young.map((b, i) => (
        <Actor key={i} beats={b} k={n === 2 ? 1.6 : 1} hit={[-9, -9, 19, 11]} still={ctx.still} onDone={done} vars={{ ['--flap' as string]: '.1s' }}
          tap={() => [{ ms: 600, pose: 'hover' }]} art={() => <Duck s={s} ink={ink} baby={n !== 2} />} />
      ))}
    </g>
  )
}

const swan = feeder({
  k: 1.6,
  hit: [-15, -22, 30, 23],
  head: [10, -20],
  draw: (a) => <Swan ink={a.ink} pose={a.pose} />,
  story: (r, _c, f) => {
    const dir = f.at[0] < PCX ? 1 : -1
    const x0 = dir > 0 ? 170 : 348
    const s = story([x0, onWater(x0)], onWater, 'swim')
    s.beats[0].alpha = 0
    // glides up and dips its long neck right under for the grain
    s.wait(1400, 'swim', { alpha: 1 }).go(f.at[0] - dir * 12, 8, 'swim').wait(600, 'swim')
    for (let i = 0; i < 3; i++) s.wait(r.range(2000, 2400), 'dip', { call: 'bite', fx: i === 1 ? 'ripple' : undefined }).wait(r.range(900, 1300), 'swim')
    // shakes the drops off and arches its wings
    s.wait(700, 'swim', { fx: 'water' }).wait(2200, 'wings', { sc: 1.06, fx: 'heart' }).wait(500, 'swim', { sc: 1 })
    if (f.special) s.wait(2000, 'preen', { fx: 'hearts' })
    return s.go(dir > 0 ? 352 : 166, 8, 'swim', { alpha: 0 }).end()
  },
})

const fish = feeder({
  k: 1.6,
  hit: [-12, -8, 26, 12],
  head: [0, 0],
  draw: (a) => <Fish ink={a.ink} />,
  story: (r, _c, f) => {
    const [fx] = f.at
    const s = story([fx - 18, WATER + 3], undefined, 'idle')
    s.beats[0].alpha = 0
    // rises under the flakes and gulps them at the surface, one, two, three
    for (let i = 0; i < 3; i++) {
      const x = fx + (i - 1) * 8
      s.xy(x, WATER + 1, 700, 'idle', { alpha: 0.85, rot: -50 }).wait(400, 'idle', { fx: 'gulp', call: 'bite' }).wait(300, 'idle', { fx: 'ripple' }).xy(x + 4, WATER + 4, 500, 'idle', { alpha: 0, rot: 0 }).wait(r.range(700, 1300), 'idle')
    }
    // and a happy leap
    s.xy(fx - 10, WATER + 2, 50, 'idle', { rot: -55, alpha: 0 }).wait(300, 'idle')
    s.xy(fx + 22, WATER + 2, 900, 'idle', { hop: 30 + (f.special ? 16 : 0), rot: 55, alpha: 1, ease: EASE.lin, fx: f.special ? 'hearts' : undefined }).wait(250, 'idle', { alpha: 0, fx: 'splash' })
    return s.wait(1200, 'idle').end()
  },
})

const turtle = feeder({
  k: 1.5,
  hit: [-8, -8, 20, 10],
  head: [8, -4],
  draw: (a) => <Turtle s={a.s} ink={a.ink} />,
  story: (r, _c, f) => {
    const [fx] = f.at
    const dir = fx < PCX ? 1 : -1
    const s = story([fx - dir * 40, WATER + 3], undefined, 'swim')
    s.beats[0].alpha = 0
    // paddles up under the flakes and snaps them, neck stretched
    s.wait(1000, 'swim', { alpha: 1, fx: 'ripple' }).xy(fx - dir * 10, WATER + 2, 3000, 'swim', { face: dir as 1 | -1 })
    for (let i = 0; i < 3; i++) s.wait(r.range(1100, 1500), 'stretch', { call: 'bite' }).wait(700, 'idle').xy(s.x + dir * 4, s.y, 600, 'swim')
    // floats a moment in the sun, then slips under
    s.wait(r.range(2600, 3400), 'idle', { fx: 'heart' })
    if (f.special) s.wait(1800, 'stretch', { fx: 'hearts' })
    return s.xy(s.x + dir * 20, WATER + 4, 900, 'swim', { alpha: 0, fx: 'splash' }).wait(1200, 'swim').end()
  },
})

const heron = feeder({
  k: 1.6,
  hit: [-12, -40, 26, 42],
  head: [14, -36],
  vars: { ['--flap' as string]: '.42s' },
  draw: (a) => <Heron ink={a.ink} pose={a.pose} />,
  story: (r, _c, f) => {
    const [fx] = f.at
    const spotX = fx + 18
    const s = story([560, 380], undefined, 'fly')
    s.xy(spotX + 30, 520, 2200, 'fly', { ease: EASE.lin, face: -1 }).xy(spotX, onWater(spotX), 900, 'glide', { ease: EASE.stop, face: -1 })
    s.wait(1800, 'idle')
    // picks the flakes delicately off the water, one at a time
    for (let i = 0; i < 3; i++) s.wait(r.range(1600, 2200), 'idle').wait(800, 'strike', { call: 'bite', fx: 'ripple' }).wait(700, 'gulp')
    s.wait(1200, 'idle', { fx: 'heart' })
    if (f.special) s.wait(1600, 'alert', { fx: 'hearts' })
    return s.xy(spotX - 120, 470, 1600, 'fly', { ease: EASE.start }).xy(-60, 360, 3000, 'fly').end()
  },
})

const kingfisher = feeder({
  k: 1.7,
  hit: [-8, -13, 18, 14],
  head: [4, -10],
  vars: { ['--flap' as string]: '.08s' },
  draw: (a) => <Kingfisher ink={a.ink} fish={a.pose === 'nod' || a.pose === 'tug'} />,
  story: (r, _c, f) => {
    const [fx] = f.at
    let best = 0
    REEDS.forEach((rd, i) => { if (Math.abs(rd.x - fx) < Math.abs(REEDS[best].x - fx)) best = i })
    const rd = REEDS[best]
    const reed: P = [rd.x + rd.bend * 1.4, 551 - rd.h]
    const s = story([-40, 520], undefined, 'fly')
    s.xy(reed[0], reed[1], 900, 'fly', { ease: EASE.dart, face: toward(reed[0], fx) }).wait(1300, 'idle')
    // little fish come up for the flakes: it dives for them, back to the reed each time to bash and swallow
    for (let i = 0; i < 3; i++) {
      s.wait(r.range(900, 1400), 'idle').xy(fx + (i - 1) * 6, WATER, 320, 'fly', { ease: EASE.start, rot: 60 }).wait(160, 'fly', { fx: 'splash', rot: 0, call: 'bite' })
      s.xy(reed[0], reed[1], 500, 'fly', { ease: EASE.stop, face: toward(reed[0], fx) }).wait(1100, 'nod').wait(500, 'idle')
    }
    s.wait(900, 'idle', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(560, 520, 1200, 'fly', { ease: EASE.start }).end()
  },
})

// ---------- birds and small things in front ----------

export const bird = (body: string, belly: string) => (a: { s: (c: string) => string; ink: string; pose: string }) => <Songbird body={a.s(body)} belly={a.s(belly)} ink={a.ink} pose={a.pose} />
export function flyIn(c: Ctx, r: Rng, to: P) {
  const dir = to[0] < mid(c) ? 1 : -1
  const s = story([offEdge(c, dir, 40), r.range(300, 380)], undefined, 'fly')
  s.xy((s.x + to[0]) / 2, to[1] - r.range(40, 90), r.range(1000, 1400), 'fly', { ease: EASE.lin })
  s.xy(to[0], to[1], r.range(700, 900), 'glide', { ease: EASE.stop })
  return s
}

/** Sparrows flutter down to the seeds, take turns pecking and squabble a little. */
function Sparrows({ seed, ctx, onDone, feed, n = 1 }: VisitProps) {
  const f = feed ?? { food: 'food-seeds', at: FENCE.rail(-14), special: false }
  const flock = useMemo(() => {
    const r = rng(seed)
    const count = Math.max(2, Math.min(5, n + 1))
    const birds = Array.from({ length: count }, (_, i) => {
      const off = (i - (count - 1) / 2) * 11
      const s = flyIn(ctx, r, [f.at[0] + off, f.at[1]])
      s.beats[0].ms = i * 450
      for (let k = 0; k < 3; k++) {
        if (i === 0) s.wait(r.range(1500, 1900), 'peck', { call: 'bite' })
        else s.wait(r.range(1100, 1700), 'peck')
        s.wait(r.range(400, 700), r.pick(['idle', 'tilt']))
        // a squabble: one flutters up and settles on the other side
        if (k === 1 && i === 1) s.xy(s.x, s.y - 16, 300, 'hover').wait(500, 'hover').xy(f.at[0] - off, f.at[1], 300, 'fly')
      }
      return s.beats
    })
    const T = Math.max(...birds.map(dur)) + 600
    const dir = r.sign()
    return birds.map((b, i) => [...padTo(b, T, 'idle'), { ms: 700, pose: 'sing', fx: i === 0 ? (f.special ? 'hearts' : 'heart') : undefined } as Beat, { to: [offEdge(ctx, dir, 50) + i * 20, 300 + i * 14] as P, ms: 1500 + i * 120, pose: 'fly', ease: EASE.start, end: true } as Beat])
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = useGroupDone(flock.length, onDone)
  return (
    <g>
      {flock.map((b, i) => (
        <Actor key={i} beats={b} k={2.1} hit={[-10, -13, 20, 14]} still={ctx.still} onDone={done} onCall={i === 0 ? ctx.call : undefined} vars={{ ['--flap' as string]: '.1s' }}
          tap={() => [{ ms: 700, pose: 'tilt', fx: 'heart' }]} art={(l) => <Songbird body={ctx.pal.shade('#a88b6a')} belly={ctx.pal.shade('#efe0c8')} ink={ctx.pal.c.ink} pose={l.pose} />} />
      ))}
    </g>
  )
}

const robin = feeder({
  k: 2.4,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.12s', ['--peck' as string]: '50deg' },
  draw: (a) => <Songbird body={a.s('#8a5a3a')} belly={a.s('#e2683a')} ink={a.ink} pose={a.held > 0.01 ? 'tug' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const worms = f.food === 'food-mealworms'
    const side = sideOf(c, fx)
    const stand = fx - side * 13
    const s = flyIn(c, r, [stand, fy])
    s.wait(700, 'tilt')
    if (worms) {
      // pulls a worm out of the dish, flies up to the fence with it, then comes back for more
      s.wait(900, 'peck', { call: 'take' }).wait(500, 'idle')
      const p = FENCE.postL
      s.xy(p[0], p[1], 1200, 'fly').wait(1200, 'idle').wait(900, 'peck', { call: 'gone' }).wait(1300, 'puff')
      s.xy(stand, fy, 1100, 'fly', { ease: EASE.stop }).wait(r.range(900, 1300), 'peck', { call: 'bite' }).wait(500, 'tilt').wait(r.range(900, 1300), 'peck', { call: 'bite' })
    } else for (let i = 0; i < 3; i++) s.wait(r.range(1100, 1500), 'peck', { call: 'bite' }).wait(500, i === 1 ? 'tilt' : 'idle')
    // a proud puffed-up red chest and a song of thanks
    s.wait(1300, 'puff').wait(r.range(1800, 2400), 'sing', { fx: f.special ? 'hearts' : 'heart' })
    if (f.special) s.xy(s.x, s.y - 20, 400, 'hover').wait(600, 'hover', { fx: 'sparkle' }).xy(s.x, s.y + 20, 300, 'fly')
    return s.xy(offEdge(c, -side, 50), r.range(280, 360), 1400, 'fly', { ease: EASE.start }).end()
  },
})

const dove = feeder({
  k: 2.3,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.16s', ['--peck' as string]: '40deg' },
  draw: bird('#e7e4df', '#f3e9e6'),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const side = sideOf(c, fx)
    const s = flyIn(c, r, [fx - side * 26, fy])
    // a gentle bob-walk up to the seeds, pecking softly, then a bow and a coo
    s.xy(fx - side * 12, fy, 1400, 'idle', { hop: 3, hops: 4, ease: EASE.lin })
    for (let i = 0; i < 3; i++) s.wait(r.range(1300, 1700), 'peck', { call: 'bite' }).wait(600, 'nod')
    s.wait(2000, 'coo').wait(900, 'nod', { fx: 'heart' }).wait(r.range(1800, 2400), 'preen')
    if (f.special) s.wait(1800, 'coo', { fx: 'hearts' })
    return s.xy(offEdge(c, -side, 50), r.range(240, 320), 1600, 'fly', { ease: EASE.start }).end()
  },
})

const bluebird = feeder({
  k: 2.3,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.1s' },
  draw: bird('#4f7fc4', '#e9a066'),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const p = FENCE.postR
    const s = flyIn(c, r, p)
    s.wait(1200, 'look')
    // hovers in front of the seeds and plucks one in the air, back to its post each time
    for (let i = 0; i < 3; i++) {
      s.xy(fx - 12, fy - 14, 600, 'hover', { ease: EASE.move, face: 1 }).wait(600, 'hover').xy(fx - 6, fy - 4, 220, 'hover').wait(260, 'peck', { call: 'bite' })
      s.xy(p[0], p[1], 700, 'fly', { ease: EASE.stop }).wait(r.range(900, 1300), i === 2 ? 'sing' : 'nod')
    }
    s.wait(1800, 'sing', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(offEdge(c, 1, 50), r.range(260, 340), 1300, 'fly', { ease: EASE.start }).end()
  },
})

const crow = feeder({
  k: 2.5,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.18s', ['--peck' as string]: '48deg' },
  draw: (a) => (
    <g>
      <Songbird body={a.s('#2c2d33')} belly={a.s('#3d3f47')} ink={a.ink} pose={a.pose} />
      {a.held > 0.01 && <g transform="translate(10,-9) scale(.6)"><Acorn ink={a.ink} /></g>}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const side = sideOf(c, fx)
    const stand = fx - side * 12
    const s = flyIn(c, r, [stand - side * 30, fy])
    s.xy(stand, fy, 1000, 'idle', { hop: 3, hops: 3, ease: EASE.lin }).wait(800, 'tilt')
    // picks up a nut, flies up and drops it to crack it open, then eats the bits
    s.wait(700, 'peck', { call: 'take' }).xy(stand, fy - 60, 900, 'fly', { ease: EASE.stop }).wait(400, 'hover', { call: 'gone' })
    s.xy(stand, fy, 500, 'fly', { ease: EASE.stop }).wait(300, 'idle', { fx: 'chips' }).wait(r.range(1400, 1800), 'peck').wait(400, 'tilt')
    s.wait(r.range(1200, 1500), 'peck', { call: 'bite' }).wait(1000, 'sing')
    // hides the last one for later, under a leaf
    s.wait(700, 'peck', { call: 'take' }).xy(s.x - side * 30, s.y + 4, 700, 'idle', { hop: 3, hops: 3, ease: EASE.lin }).wait(1300, 'dig', { fx: 'dirt', call: 'gone' })
    s.wait(1100, 'sing', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(offEdge(c, -side, 50), r.range(260, 340), 1500, 'fly', { ease: EASE.start }).end()
  },
})

const chipmunk = feeder({
  k: 2.5,
  hit: [-10, -14, 20, 15],
  head: [5, -14],
  draw: (a) => (
    <g style={{ transform: `scale(${(1 + a.held * 0.12).toFixed(2)})`, transition: 'transform .8s' }}>
      <Chipmunk s={a.s} ink={a.ink} pose={a.pose} />
    </g>
  ),
  story: (_r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const g = band(0.55)
    const s = story([offEdge(c, dir, 30), g(offEdge(c, dir, 30))], undefined, 'hop')
    const stand = fx - dir * 9
    // dashes in, stuffs its cheeks, dashes home, and comes straight back for more
    s.xy(stand, fy, 1300, 'hop', { hop: 8, hops: 5, ease: EASE.lin }).wait(300, 'sit')
    s.wait(2400, 'stuff', { call: 'bite' }).wait(700, 'alert')
    s.xy(offEdge(c, dir, 20), g(offEdge(c, dir, 20)), 1100, 'hop', { hop: 9, hops: 5, ease: EASE.lin }).wait(1600, 'idle', { alpha: 0 })
    s.wait(300, 'idle', { alpha: 1 }).xy(stand, fy, 1100, 'hop', { hop: 8, hops: 5, ease: EASE.lin }).wait(300, 'sit')
    s.wait(2200, 'stuff', { call: 'bite' }).wait(600, 'look').wait(2200, 'stuff', { call: 'take' }).wait(900, 'look', { fx: 'heart' })
    if (f.special) s.wait(400, 'sit').xy(s.x, s.y, 700, 'hop', { hop: 14, rot: 360, fx: 'hearts' }).wait(300, 'sit', { rot: 0 })
    return s.xy(offEdge(c, -dir, 30), g(offEdge(c, -dir, 30)), 2400, 'hop', { hop: 7, hops: 8, ease: EASE.lin }).end()
  },
})

const mouse = feeder({
  k: 2.5,
  hit: [-10, -10, 20, 12],
  head: [4, -10],
  vars: { ['--run' as string]: '.1s', ['--walk' as string]: '.2s' },
  draw: (a) => <Mouse s={a.s} ink={a.ink} pose={a.pose === 'nibble' ? 'eat' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const g = band(0.6)
    const s = story([offEdge(c, dir, 30), g(offEdge(c, dir, 30))], undefined, 'walk')
    const stand = fx - dir * 10
    // creeps up nose first, a step and a sniff at a time
    for (let i = 0; i < 3; i++) s.xy(stand - dir * (60 - i * 25), fy, 900, 'walk').wait(r.range(500, 800), 'sniff')
    s.xy(stand, fy, 500, 'walk').wait(400, 'sniff')
    // sits up with a seed in its paws, nibbling fast
    for (let i = 0; i < 2; i++) s.wait(400, 'sit').wait(r.range(1800, 2300), 'nibble', { call: 'bite' }).wait(700, 'look')
    // washes its whiskers, grabs the last seed and scurries away with it
    s.wait(1200, 'sit', { fx: 'heart' }).wait(500, 'sniff', { call: 'bite' })
    if (f.special) s.xy(s.x, s.y, 500, 'run', { hop: 10, rot: -360, fx: 'hearts' }).wait(300, 'sit', { rot: 0 })
    return s.xy(offEdge(c, -dir, 30), g(offEdge(c, -dir, 30)), 1600, 'run', { ease: EASE.dart }).end()
  },
})

const toad = feeder({
  k: 2.3,
  hit: [-8, -10, 16, 11],
  head: [5, -10],
  draw: (a) => (
    <g>
      <Toad s={a.s} ink={a.ink} />
      {a.pose === 'flick' && <path d="M5.4,-7.6 L13,-4" stroke={a.s('#e98a9a')} strokeWidth={0.9} strokeLinecap="round" className="fd-tongue" />}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir, 30), fy], undefined, 'hop')
    const stand = fx - dir * 14
    s.xy(stand - dir * 40, fy, 2400, 'hop', { hop: 12, hops: 4, ease: EASE.lin }).xy(stand, fy, 700, 'hop', { hop: 8 })
    // sits and stares... then the tongue flicks out, one worm at a time
    s.wait(r.range(1500, 2000), 'breathe')
    for (let i = 0; i < 3; i++) s.wait(450, 'flick', { call: 'bite' }).wait(400, 'idle', { fx: 'gulp' }).wait(r.range(1300, 1800), 'breathe')
    s.wait(1400, 'puff', { fx: 'heart' }).wait(1200, 'breathe')
    if (f.special) s.xy(s.x, s.y, 700, 'hop', { hop: 18, fx: 'hearts' }).wait(800, 'breathe')
    return s.xy(offEdge(c, -dir, 30), fy, 3400, 'hop', { hop: 12, hops: 5, ease: EASE.lin }).end()
  },
})

const tortoise = feeder({
  k: 2.5,
  hit: [-10, -10, 26, 12],
  head: [14, -6],
  vars: { ['--plod' as string]: '1.1s', ['--eat' as string]: '14deg' },
  draw: (a) => <Tortoise s={a.s} ink={a.ink} pose={a.pose === 'crunch' ? 'eat' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const stand = fx - dir * 33
    const s = story([stand - dir * 60, fy], undefined, 'plod')
    s.beats[0].alpha = 0
    s.wait(1600, 'plod', { alpha: 1 }).xy(stand, fy, 9000, 'plod', { ease: EASE.lin }).wait(900, 'look')
    // one huge, slow bite after another
    for (let i = 0; i < 3; i++) s.wait(r.range(2400, 3000), 'crunch', { call: 'bite' }).wait(r.range(900, 1200), 'idle')
    // a contented little shuffle
    s.wait(900, 'look', { fx: 'heart' }).xy(s.x + dir * 4, s.y, 500, 'plod').xy(s.x - dir * 4, s.y, 500, 'plod')
    if (f.special) s.wait(1800, 'idle', { fx: 'hearts', sc: 1.05 }).wait(400, 'idle', { sc: 1 })
    return s.xy(s.x + dir * 70, s.y, 9000, 'plod', { ease: EASE.lin, alpha: 0 }).end()
  },
})

const snail = feeder({
  k: 1.7,
  hit: [-8, -10, 20, 12],
  head: [10, -6],
  draw: (a) => <Snail s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const stand = fx - dir * 17
    const s = story([stand - dir * 45, fy], undefined, 'idle')
    s.beats[0].alpha = 0
    s.wait(1500, 'hide', { alpha: 1 }).wait(1000, 'idle').xy(stand, fy, 10000, 'idle', { ease: EASE.lin })
    // munches little holes in the lettuce, a very long time per bite
    for (let i = 0; i < 3; i++) s.wait(r.range(3000, 3800), 'eat', { call: 'bite' }).wait(r.range(1200, 1800), 'look')
    s.wait(1500, 'idle', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(s.x + dir * 60, fy + 2, 12000, 'idle', { ease: EASE.lin }).wait(1600, 'idle', { alpha: 0 }).end()
  },
})

const caterpillar = feeder({
  k: 2.7,
  hit: [-10, -8, 20, 10],
  head: [7, -6],
  vars: { ['--eat' as string]: '20deg' },
  draw: (a) => <Caterpillar s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([fx - dir * 40, fy], undefined, 'inch')
    s.beats[0].alpha = 0
    s.beats[0].face = dir as 1 | -1
    s.wait(1400, 'inch', { alpha: 1 }).xy(fx - dir * 10, fy - 4, 6000, 'inch', { ease: EASE.lin })
    // munch, rear up, munch...
    for (let i = 0; i < 3; i++) s.wait(r.range(1800, 2300), 'eat', { call: 'bite' }).wait(r.range(500, 800), 'alert')
    // so full it curls up for a nap right there
    s.wait(400, 'curl').wait(r.range(3600, 4400), 'curl', { fx: 'zz' }).wait(600, 'alert', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(s.x + dir * 50, fy, 6000, 'inch', { ease: EASE.lin, alpha: 0 }).end()
  },
})

// nectar flowers by the plant: three blooms in a pot
export const blooms = (f: FeedArg): P[] => [-6, 0, 6].map((x) => [f.at[0] + x, f.at[1] - 14] as P)

const honeybee = feeder({
  k: 1.4,
  hit: [-8, -12, 16, 16],
  head: [6, -8],
  draw: (a) => <Bee ink={a.ink} pollen={a.look.i > 5} />,
  story: (r, c, f) => {
    const dir = r.sign()
    const s = story([offEdge(c, dir, 30), r.range(380, 460)], undefined, 'fly')
    blooms(f).forEach(([x, y], i) => {
      s.xy(x - dir * 8, y - 10, r.range(700, 1100), 'fly', { ease: EASE.move }).wait(400, 'hover').xy(x, y - 2, 300, 'hover', { ease: EASE.stop })
      s.wait(r.range(1500, 1900), 'rest', { call: 'bite', fx: i === 1 ? 'pollen' : undefined })
    })
    // a waggle dance on the pot rim: tells the hive where the flowers are
    const [x, y] = [f.at[0], f.at[1] - 6]
    for (const [px, py, rot] of [[x + 8, y - 4, 20], [x, y, -20], [x - 8, y - 4, 20], [x - 8, y + 2, 0], [x, y, 20], [x + 8, y + 2, -20], [x, y, 0]] as [number, number, number][]) s.xy(px, py, 240, 'hover', { rot })
    if (f.special) s.wait(1200, 'hover', { fx: 'hearts' })
    return s.xy(offEdge(c, -dir, 60), r.range(260, 360), 2200, 'fly', { ease: EASE.start, fx: 'heart' }).end()
  },
})

const bumblebee = feeder({
  k: 2.5,
  hit: [-6, -6, 12, 10],
  head: [3, -6],
  draw: (a) => <Bumblebee ink={a.ink} />,
  story: (r, c, f) => {
    const dir = r.sign()
    const s = story([offEdge(c, dir, 30), r.range(420, 480)], undefined, 'fly')
    const b = blooms(f)
    b.forEach(([x, y], i) => {
      s.xy(x + r.range(-14, 14), y - r.range(14, 24), r.range(800, 1100), 'fly', { ease: EASE.move }).xy(x, y - 1, 400, 'fly', { ease: EASE.stop })
      // buzzes the pollen loose, the whole flower trembling
      s.wait(r.range(1700, 2100), 'buzz', { call: 'bite', fx: 'pollen' })
      if (i === 2) s.wait(r.range(3800, 4600), 'rest', { fx: 'zz' }).wait(700, 'buzz', { fx: f.special ? 'hearts' : 'heart' })
    })
    return s.xy(offEdge(c, -dir, 40), r.range(300, 400), 2600, 'fly', { ease: EASE.start }).end({ alpha: 0 })
  },
})

const swallowtail = feeder({
  k: 1.2,
  hit: [-14, -12, 28, 24],
  head: [0, -10],
  vars: { ['--flap' as string]: '.24s' },
  draw: (a) => (
    <g>
      <Butterfly color={a.s('#f5dc6a')} ink={a.ink} spot="#3b6fc4" tip="#1f2a44" tails />
      {a.pose === 'sip' && <path d="M0,-6 q3,-2 2,2" stroke={a.ink} strokeWidth={0.7} fill="none" className="fd-proboscis" />}
    </g>
  ),
  story: (r, c, f) => {
    const dir = r.sign()
    const s = story([offEdge(c, dir, 40), r.range(360, 420)], undefined, 'fly')
    blooms(f).forEach(([x, y], i) => {
      s.xy(x - dir * 30, y - 40, r.range(1300, 1700), 'glide', { ease: EASE.move }).xy(x, y - 4, 900, 'fly', { ease: EASE.stop })
      // lands, uncurls its long tongue and sips, fanning its wings slowly
      s.wait(r.range(1900, 2400), 'sip', { call: 'bite' }).wait(1100, 'open')
      if (i === 1 && f.special) s.wait(1400, 'open', { fx: 'hearts' })
    })
    return s.xy(offEdge(c, -dir, 60), r.range(280, 360), 3000, 'glide', { ease: EASE.start, fx: 'heart' }).end()
  },
})

const hummingbird = feeder({
  k: 2.4,
  hit: [-9, -7, 20, 10],
  head: [8, -4],
  draw: (a) => <Hummingbird ink={a.ink} />,
  story: (r, c, f) => {
    const dir = r.sign()
    const s = story([offEdge(c, dir, 30), r.range(420, 480)], undefined, 'hover')
    blooms(f).forEach(([x, y], i) => {
      const side = i % 2 ? 1 : -1
      s.xy(x + side * 24, y - 2, r.range(380, 520), 'hover', { ease: EASE.dart, face: (-side) as 1 | -1 }).wait(400, 'hover')
      s.xy(x + side * 10, y - 1, 260, 'hover').wait(r.range(1300, 1700), 'sip', { call: 'bite' }).xy(x + side * 26, y - 4, 240, 'hover')
    })
    // a pendulum display flight: big swoops back and forth
    const [cx, cy] = [f.at[0], f.at[1] - 60]
    for (let k = 0; k < 2; k++) s.xy(cx - 40, cy, 380, 'hover', { ease: EASE.move }).xy(cx, cy + 26, 260, 'hover').xy(cx + 40, cy, 380, 'hover')
    s.wait(700, 'hover', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(offEdge(c, -dir, 40), r.range(300, 380), 900, 'hover', { ease: EASE.start }).end()
  },
})

// ---------- the registry ----------

export interface FeedDef {
  layer: Layer
  spot: (food: string) => Spot
  Comp: (p: VisitProps) => ReactNode
  /** one line for the Garden Journal */
  tale: string
  /** draws its own family or flock from `n` */
  self?: boolean
}

const one = (s: Spot) => () => s
export const FEEDS: Record<string, FeedDef> = {
  rabbit: { layer: 'front', spot: one('path'), Comp: rabbit, tale: 'Picks up a carrot, sits back and nibbles it down to the leaves, then does a happy twisting leap.' },
  horse: { layer: 'far', spot: one('meadow'), Comp: horse, tale: 'Trots over the meadow, crunches the food in big bites and tosses its head for joy.' },
  sparrow: { layer: 'front', spot: one('fence'), Comp: Sparrows, self: true, tale: 'A little flock flutters down to the seeds, takes turns pecking and has a tiny squabble.' },
  robin: { layer: 'front', spot: (f) => (f === 'food-mealworms' ? 'ground' : 'fence'), Comp: robin, tale: 'Tugs a worm from the dish, eats it on the fence post, then puffs its red chest and sings.' },
  dove: { layer: 'front', spot: one('fence'), Comp: dove, tale: 'Bob-walks up to the seeds, pecks softly, then bows and coos its thanks.' },
  bluebird: { layer: 'front', spot: one('fence'), Comp: bluebird, tale: 'Hovers in front of the seeds and plucks them in mid-air, back to its post each time.' },
  chipmunk: { layer: 'front', spot: one('ground'), Comp: chipmunk, tale: 'Stuffs its cheeks, dashes home, and comes straight back for more until it is round.' },
  mouse: { layer: 'front', spot: one('ground'), Comp: mouse, tale: 'Creeps up nose first, sits up nibbling a seed in its paws, then runs off with the last one.' },
  squirrel: { layer: 'front', spot: one('path'), Comp: squirrel, tale: 'Eats one nut, stuffs its cheeks with another and buries it, then carries the last away.' },
  crow: { layer: 'front', spot: one('path'), Comp: crow, tale: 'Drops a nut from the air to crack it open, eats the bits, and hides the last one for later.' },
  hedgehog: { layer: 'front', spot: one('path'), Comp: hedgehog, tale: 'Pushes its snout deep into the worm dish, wiggling and crunching.' },
  toad: { layer: 'front', spot: one('ground'), Comp: toad, tale: 'Sits very still... then the tongue flicks out and a worm vanishes, three times.' },
  deer: { layer: 'pond', spot: one('bank'), Comp: deer, tale: 'Comes step by careful step to the pond bank, crunches the apples and flicks its tail.' },
  donkey: { layer: 'far', spot: one('meadow'), Comp: donkey, tale: 'Flicks its long ears between mouthfuls, then kicks up its heels.' },
  duck: { layer: 'pond', spot: one('pond'), Comp: Ducks, self: true, tale: 'Dabbles for the grain tail-up while the ducklings peck at floating grains.' },
  swan: { layer: 'pond', spot: one('pond'), Comp: swan, tale: 'Dips its long neck right under for the grain, then arches its wings.' },
  sheep: { layer: 'far', spot: one('meadow'), Comp: Sheep, self: true, tale: 'The flock crowds round, nibbling, and the lambs skip about.' },
  goat: { layer: 'far', spot: one('meadow'), Comp: goat, tale: 'Climbs right up onto the hay and nibbles from the top, then a playful hop.' },
  cow: { layer: 'far', spot: one('meadow'), Comp: cow, tale: 'Big slow mouthfuls, then lies down to chew the cud and moos.' },
  camel: { layer: 'far', spot: one('meadow'), Comp: camel, tale: 'Folds down to kneel beside the hay, eats lying down, then rises back end first.' },
  tortoise: { layer: 'front', spot: one('ground'), Comp: tortoise, tale: 'Takes one huge slow bite after another, then a contented little shuffle.' },
  snail: { layer: 'front', spot: one('ground'), Comp: snail, tale: 'Slides up to the lettuce and munches little holes in it, ever so slowly.' },
  caterpillar: { layer: 'front', spot: one('ground'), Comp: caterpillar, tale: 'Munches the leaf, rearing up between bites, then curls up for a nap, very full.' },
  honeybee: { layer: 'front', spot: one('plant'), Comp: honeybee, tale: 'Sips from each flower in turn, then does a waggle dance on the pot to tell the hive.' },
  bumblebee: { layer: 'front', spot: one('plant'), Comp: bumblebee, tale: 'Buzzes the pollen loose from each bloom, then dozes off in the last flower.' },
  swallowtail: { layer: 'front', spot: one('plant'), Comp: swallowtail, tale: 'Lands on each flower and uncurls its long tongue to sip, fanning its wings.' },
  hummingbird: { layer: 'front', spot: one('plant'), Comp: hummingbird, tale: 'Hovers and sips at every bloom, then swoops in a pendulum display flight.' },
  fish: { layer: 'pond', spot: one('pond'), Comp: fish, tale: 'Rises under the flakes and gulps them at the surface, then a happy leap.' },
  turtle: { layer: 'pond', spot: one('pond'), Comp: turtle, tale: 'Paddles up and snaps the flakes with its neck stretched out, then floats in the sun.' },
  heron: { layer: 'pond', spot: one('pond'), Comp: heron, tale: 'Wades into the shallows and picks the flakes off the water one by one.' },
  kingfisher: { layer: 'pond', spot: one('pond'), Comp: kingfisher, tale: 'Dives for the little fish that come up for the flakes, back to its reed each time.' },
  nova: { layer: 'front', spot: one('path'), Comp: nova, tale: 'Comes trotting for her treats, licks her lips, kneads a soft spot and curls up for a nap.' },
  elephant: { layer: 'far', spot: one('meadow'), Comp: elephant, tale: 'Curls the mineral lick up with its trunk, showers its back and trumpets happily.' },
}

/** Species that never come as a group (there is only one Nova). */
export const SOLO = new Set(['nova'])
