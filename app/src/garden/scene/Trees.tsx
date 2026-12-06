// Special trees from the shop, planted in six fixed plots in the middle ground (behind the path and the pieces, so
// nothing important is covered). They grow one stage with every daily set (grow.ts) and follow the seasons: cherry
// blossom is pink in spring and sheds petals, the maple turns fiery red in autumn, deciduous trees go bare in winter.
import { memo } from 'react'
import type { Plot } from '../../db'
import type { GrowthStage } from '../types'
import { mix, rng, type P } from './ink'
import { LINES, yAt } from './Landscape'
import type { Palette } from './palette'
import type { SeasonMix } from './season'
import { Plant, type FruitKind } from './Plant'
import { BlowingLeaves } from './Creatures'

/** Plot positions: x and depth (0 far back .. 1 near). */
const SPOTS: Record<string, { x: number; d: number }> = {
  p1: { x: 182, d: 0.3 },
  p2: { x: 336, d: 0.5 },
  p3: { x: 258, d: 0.14 },
  p4: { x: 766, d: 0.28 },
  p5: { x: 862, d: 0.12 },
  p6: { x: 62, d: 0.5 },
}
export const PLOT_AT: Record<string, P> = Object.fromEntries(
  Object.entries(SPOTS).map(([id, { x, d }]) => [id, [x, yAt(LINES.mid, x) + 4 + (yAt(LINES.near, x) + 20 - (yAt(LINES.mid, x) + 4)) * d] as P]),
)
const plotScale = (id: string) => 0.3 + 0.32 * (SPOTS[id]?.d ?? 0.3)

const FRUIT: Record<string, FruitKind> = {
  'tree-orange': 'orange',
  'tree-lemon': 'lemon',
  'tree-pear': 'pear',
  'tree-pomegranate': 'pomegranate',
  'tree-fig': 'fig',
  'tree-olive': 'olive',
}
/** Growth 0..5 as a plant stage for the fruit trees (sapling, young plant, young tree in blossom, grown with fruit). */
const STAGE: GrowthStage[] = [3, 5, 7, 8, 9, 10]

/** A colour that follows the season weights. */
function seasonal(m: SeasonMix, c: { spring: string; summer: string; autumn: string; winter: string }): string {
  let out = ''
  let acc = 0
  for (const k of ['spring', 'summer', 'autumn', 'winter'] as const) {
    const w = m[k]
    if (w <= 0) continue
    out = acc === 0 ? c[k] : mix(out, c[k], w / (acc + w))
    acc += w
  }
  return out || c.summer
}

type S = (c: string) => string

/** A puffy crown of overlapping blobs. */
function Crown({ cx, cy, rx, ry, n, fill, ink, seed, opacity = 1 }: { cx: number; cy: number; rx: number; ry: number; n: number; fill: string; ink: string; seed: number; opacity?: number }) {
  const r = rng(seed)
  const blobs = Array.from({ length: n }, () => [cx + r.range(-rx, rx) * 0.8, cy + r.range(-ry, ry) * 0.7, r.range(0.45, 0.7)] as const)
  return (
    <g opacity={opacity}>
      {blobs.map(([x, y, k], i) => <ellipse key={i} cx={x} cy={y} rx={rx * k} ry={ry * k} fill={fill} stroke={ink} strokeWidth={1} />)}
      {blobs.map(([x, y, k], i) => <ellipse key={`h${i}`} cx={x - rx * k * 0.25} cy={y - ry * k * 0.3} rx={rx * k * 0.45} ry={ry * k * 0.35} fill="#fff" opacity={0.12} />)}
    </g>
  )
}

function Trunk({ h, w, s, ink, bend = 0 }: { h: number; w: number; s: S; ink: string; bend?: number }) {
  return <path d={`M${-w},0 C${-w * 0.8},${-h * 0.4} ${bend - w * 0.5},${-h * 0.7} ${bend - w * 0.4},${-h} L${bend + w * 0.4},${-h} C${bend + w * 0.5},${-h * 0.7} ${w * 0.8},${-h * 0.4} ${w},0Z`} fill={s('#6e5038')} stroke={ink} strokeWidth={1.2} />
}

function Branches({ h, s, spread }: { h: number; s: S; spread: number }) {
  return (
    <path d={`M0,${-h * 0.7} L${-spread},${-h * 1.15} M0,${-h * 0.8} L${spread * 0.9},${-h * 1.2} M0,${-h} L${-spread * 0.3},${-h * 1.35} M0,${-h * 0.9} L${spread * 0.4},${-h * 1.4}`}
      stroke={s('#6e5038')} strokeWidth={2.4} strokeLinecap="round" fill="none" />
  )
}

/** A sapling for the first stages of any tree: a thin stem with a few leaves of its colour. */
function Sapling({ g, leaf, s, ink }: { g: number; leaf: string; s: S; ink: string }) {
  const h = 30 + g * 26
  return (
    <g>
      <path d={`M0,0 C2,${-h * 0.4} -2,${-h * 0.7} 0,${-h}`} stroke={s('#7a5a3c')} strokeWidth={2 + g} fill="none" strokeLinecap="round" />
      {[0.45, 0.65, 0.85, 1].map((t, i) => (
        <path key={i} d="M0,0 C4,-6 12,-6 16,0 C12,4 4,4 0,0Z" transform={`translate(0,${-h * t}) rotate(${i % 2 ? -30 : 210}) scale(${0.8 + g * 0.2})`} fill={leaf} stroke={ink} strokeWidth={0.8} />
      ))}
    </g>
  )
}

function Cherry({ g, pal, seed }: { g: number; pal: Palette; seed: number }) {
  const s = pal.shade
  const ink = pal.c.ink
  const m = pal.season
  const crown = s(seasonal(m, { spring: '#f6c3d3', summer: '#6fa84a', autumn: '#d9773a', winter: '#a58a6a' }))
  if (g < 2) return <Sapling g={g} leaf={crown} s={s} ink={ink} />
  const h = 60 + g * 22
  const r = 34 + g * 14
  return (
    <g>
      <Trunk h={h} w={6 + g} s={s} ink={ink} bend={6} />
      <Branches h={h * 0.8} s={s} spread={r * 0.7} />
      <Crown cx={6} cy={-h - r * 0.3} rx={r} ry={r * 0.72} n={7} fill={crown} ink={ink} seed={seed} opacity={1 - 0.9 * m.winter} />
      {m.spring > 0.4 && Array.from({ length: 10 }, (_, i) => <circle key={i} cx={-r * 0.8 + ((i * 37) % 100) / 100 * r * 1.6} cy={-h - r * 0.6 + ((i * 53) % 100) / 100 * r * 0.8} r={2.4} fill="#fff4f6" opacity={0.85} />)}
    </g>
  )
}

function Maple({ g, pal, seed }: { g: number; pal: Palette; seed: number }) {
  const s = pal.shade
  const ink = pal.c.ink
  const m = pal.season
  const crown = s(seasonal(m, { spring: '#b5c95a', summer: '#7a9a3a', autumn: '#cc2a1e', winter: '#8a6a50' }))
  const under = s(seasonal(m, { spring: '#8fae4a', summer: '#5f7e2e', autumn: '#9a1f18', winter: '#6e5038' }))
  if (g < 2) return <Sapling g={g} leaf={crown} s={s} ink={ink} />
  const h = 46 + g * 16
  const r = 34 + g * 12
  return (
    <g>
      <Trunk h={h} w={5 + g * 0.8} s={s} ink={ink} bend={-8} />
      <Branches h={h * 0.9} s={s} spread={r * 0.8} />
      {/* layered, flat-topped tiers like a Japanese maple */}
      <g opacity={1 - 0.92 * m.winter}>
        {[0, 1, 2].map((t) => <Crown key={t} cx={-8 + (t - 1) * r * 0.35} cy={-h - t * r * 0.36} rx={r * (1 - t * 0.22)} ry={r * 0.32} n={5} fill={t === 0 ? under : crown} ink={ink} seed={seed + t} />)}
      </g>
    </g>
  )
}

function Willow({ g, pal, seed }: { g: number; pal: Palette; seed: number }) {
  const s = pal.shade
  const ink = pal.c.ink
  const m = pal.season
  const leaf = s(seasonal(m, { spring: '#b9d36a', summer: '#8fb04a', autumn: '#d9b84a', winter: '#9a8a5a' }))
  if (g < 2) return <Sapling g={g} leaf={leaf} s={s} ink={ink} />
  const h = 60 + g * 18
  const r = 40 + g * 14
  const rr = rng(seed)
  const strands = Array.from({ length: 14 }, (_, i) => {
    const x = -r + (i / 13) * r * 2
    const top = -h - r * 0.35 + Math.abs(x / r) * r * 0.25
    const len = r * rr.range(0.9, 1.3)
    return `M${x.toFixed(1)},${top.toFixed(1)} C${(x * 1.05).toFixed(1)},${(top + len * 0.4).toFixed(1)} ${(x * 1.12).toFixed(1)},${(top + len * 0.7).toFixed(1)} ${(x * 1.16).toFixed(1)},${(top + len).toFixed(1)}`
  })
  return (
    <g>
      <Trunk h={h} w={7 + g} s={s} ink={ink} bend={4} />
      <Crown cx={0} cy={-h - r * 0.3} rx={r * 0.8} ry={r * 0.4} n={5} fill={leaf} ink={ink} seed={seed} opacity={1 - 0.8 * m.winter} />
      <g>
        {strands.map((d, i) => <path key={i} d={d} stroke={i % 2 ? leaf : mix(leaf, '#000', 0.12)} strokeWidth={m.winter > 0.6 ? 1 : 3.2} fill="none" strokeLinecap="round" opacity={1 - 0.5 * m.winter} />)}
      </g>
    </g>
  )
}

function Palm({ g, pal }: { g: number; pal: Palette }) {
  const s = pal.shade
  const ink = pal.c.ink
  const leaf = s('#5f9a3e')
  if (g < 1) return <Sapling g={g} leaf={leaf} s={s} ink={ink} />
  const h = 40 + g * 34
  const bend = 10 + g * 3
  const top: P = [bend, -h]
  const fronds = [-150, -120, -90, -60, -30, -170, -10].map((a, i) => {
    const rad = (a * Math.PI) / 180
    const len = 34 + g * 8
    const ex = top[0] + Math.cos(rad) * len
    const ey = top[1] + Math.sin(rad) * len * 0.6 + len * 0.35
    const cx = top[0] + Math.cos(rad) * len * 0.5
    const cy = top[1] + Math.sin(rad) * len * 0.7 - 6
    return <path key={i} d={`M${top[0]},${top[1]} Q${cx.toFixed(1)},${cy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`} stroke={i % 2 ? leaf : mix(leaf, '#000', 0.15)} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray="5 1.6" />
  })
  return (
    <g>
      <path d={`M-5,0 Q${bend * 0.2},${-h * 0.5} ${bend - 3},${-h} L${bend + 3},${-h} Q${bend * 0.2 + 8},${-h * 0.5} 5,0Z`} fill={s('#9a7a52')} stroke={ink} strokeWidth={1.1} />
      {Array.from({ length: Math.floor(h / 10) }, (_, i) => <path key={i} d={`M${-4 + (bend * i * 10) / h},${-i * 10 - 4} l8,-2`} stroke={s('#7a5a3c')} strokeWidth={1} />)}
      {fronds}
      {g >= 4 && [-8, 0, 8].map((dx, i) => (
        <g key={i} transform={`translate(${top[0] + dx},${top[1] + 8})`}>
          {Array.from({ length: 6 }, (_, k) => <ellipse key={k} cx={((k * 3) % 5) - 2} cy={k * 2.2} rx={1.8} ry={2.4} fill={s(i === 1 ? '#a8542a' : '#c9782e')} stroke={ink} strokeWidth={0.4} />)}
        </g>
      ))}
    </g>
  )
}

function Bonsai({ g, pal, seed }: { g: number; pal: Palette; seed: number }) {
  const s = pal.shade
  const ink = pal.c.ink
  const leaf = s(seasonal(pal.season, { spring: '#7fb24c', summer: '#5f9a3e', autumn: '#c9853a', winter: '#6f8a4a' }))
  const k = 0.5 + g * 0.1
  return (
    <g transform={`scale(${k.toFixed(2)})`}>
      <path d="M-34,0 C-34,-10 34,-10 34,0 C24,5 -24,5 -34,0Z" fill={s('#a59f94')} stroke={ink} strokeWidth={1.2} />
      <path d="M-4,-6 C-10,-20 6,-26 -2,-40 C-6,-48 4,-54 10,-58 L14,-56 C8,-50 2,-46 6,-38 C12,-26 2,-18 6,-6Z" fill={s('#6e5038')} stroke={ink} strokeWidth={1.1} />
      {g >= 1 && <Crown cx={-14} cy={-38} rx={16} ry={7} n={3} fill={leaf} ink={ink} seed={seed} />}
      {g >= 2 && <Crown cx={14} cy={-56} rx={14} ry={6} n={3} fill={leaf} ink={ink} seed={seed + 1} />}
      {g >= 3 && <Crown cx={-4} cy={-66} rx={12} ry={6} n={3} fill={leaf} ink={ink} seed={seed + 2} />}
    </g>
  )
}

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** One planted tree, drawn with its base at (0,0). */
export const SpecialTree = memo(function SpecialTree({ tree, growth, pal, uid, wind = 0.15 }: { tree: string; growth: number; pal: Palette; uid: string; wind?: number }) {
  const g = Math.max(0, Math.min(5, growth))
  const seed = hash(uid + tree)
  const fruit = FRUIT[tree]
  if (fruit) return <Plant stage={STAGE[g]} health={1} dead={false} pal={pal} seed={seed % 997} uid={uid} fruit={fruit} wind={wind} />
  switch (tree) {
    case 'tree-cherry':
      return <Cherry g={g} pal={pal} seed={seed} />
    case 'tree-maple':
      return <Maple g={g} pal={pal} seed={seed} />
    case 'tree-willow':
      return <Willow g={g} pal={pal} seed={seed} />
    case 'tree-palm':
      return <Palm g={g} pal={pal} />
    case 'tree-bonsai':
      return <Bonsai g={g} pal={pal} seed={seed} />
    default:
      return null
  }
})

/** Every planted tree in its plot, plus cherry petals drifting in spring. */
export function SpecialTrees({ plots, pal, uid, wind, reduced }: { plots: Plot[]; pal: Palette; uid: string; wind?: number; reduced?: boolean }) {
  return (
    <g>
      {[...plots]
        .filter((p) => PLOT_AT[p.id])
        .sort((a, b) => PLOT_AT[a.id][1] - PLOT_AT[b.id][1])
        .map((p) => {
          const [x, y] = PLOT_AT[p.id]
          const k = p.tree === 'tree-bonsai' ? plotScale(p.id) * 1.4 : plotScale(p.id)
          const petals = p.tree === 'tree-cherry' && p.growth >= 2 && pal.season.spring > 0.4 && !reduced
          return (
            <g key={p.id}>
              <g transform={`translate(${x},${y}) scale(${k.toFixed(3)})`}>
                <SpecialTree tree={p.tree} growth={p.growth} pal={pal} uid={`${uid}${p.id}`} wind={wind} />
              </g>
              {petals && <BlowingLeaves x={x} y={y - (60 + p.growth * 22) * k} spread={40 * k + 20} colors={['#fbd9e3', '#f6c3d3', '#fff4f6']} count={4} ink={pal.c.ink} />}
            </g>
          )
        })}
    </g>
  )
}
