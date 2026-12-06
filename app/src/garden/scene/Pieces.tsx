// Garden pieces from the shop (points economy). Each owned piece stands at its own fixed spot, chosen so nothing
// covers the plant, the pond or the path. Colours go through the palette so they darken at night and grey with gloom.
import { memo } from 'react'
import { mix, type P } from './ink'
import type { Palette } from './palette'
import { FENCE } from './Critters'

/** Where each piece stands (its foot), in scene units. */
export const PIECE_AT: Record<string, P> = {
  'piece-feeder': [735, 556],
  'piece-bath': [700, 602],
  'piece-beehotel': [520, 562],
  'piece-flowers': [392, 650],
  'piece-lilies': [262, 562],
  'piece-stones': [500, 652],
  'piece-lanterns': [560, 600],
  'piece-hoghouse': [872, 598],
  'piece-cushion': [706, 656],
  'piece-garland': [FENCE.x, FENCE.base],
  'piece-crescent': [478, 548],
  'piece-logpile': [830, 652],
  'piece-butterflies': [300, 645],
  'piece-dovecote': [778, 546],
}
/** Every piece that has its own drawing (the tests check each shop piece is here). */
export const PIECE_ART = new Set(Object.keys(PIECE_AT))
/** where things perch or sit on a piece */
export const FEEDER_TRAY: P = [PIECE_AT['piece-feeder'][0], PIECE_AT['piece-feeder'][1] - 47]
export const BATH_RIM: P = [PIECE_AT['piece-bath'][0], PIECE_AT['piece-bath'][1] - 25]
export const HOTEL_HOLES: P[] = [-5, 0, 5].map((dx, i) => [PIECE_AT['piece-beehotel'][0] + dx, PIECE_AT['piece-beehotel'][1] - 44 + (i % 2) * 6])
export const LILY_PADS: P[] = [[205, 560], [236, 566], [296, 564], [322, 558]]
export const LANTERNS: P[] = [[395, 592], [560, 602], [782, 606]]
export const STONES: P[] = [[448, 652], [478, 658], [508, 653], [538, 659], [568, 655]]
/** the garland hangs from post to post along the fence; little lanterns hang from it */
const GL: P = FENCE.postL
const GR: P = FENCE.postR
const sag = (t: number): P => [GL[0] + (GR[0] - GL[0]) * t, GL[1] + (GR[1] - GL[1]) * t + Math.sin(t * Math.PI) * 14]
export const GARLAND_LIGHTS: P[] = [0.14, 0.3, 0.46, 0.62, 0.78, 0.92].map(sag)
/** points on the garland string where small birds can sit */
export const GARLAND_PERCH: P[] = [0.22, 0.38, 0.7].map(sag)
export const CRESCENT_TOP: P = [PIECE_AT['piece-crescent'][0] + 2, PIECE_AT['piece-crescent'][1] - 62]
export const LOGS_TOP: P = [PIECE_AT['piece-logpile'][0] + 2, PIECE_AT['piece-logpile'][1] - 15]
export const LOG_HOLE: P = [PIECE_AT['piece-logpile'][0] - 10, PIECE_AT['piece-logpile'][1] - 5]
export const BFLY_SLOTS: P[] = [-4, 4].map((dx) => [PIECE_AT['piece-butterflies'][0] + dx, PIECE_AT['piece-butterflies'][1] - 46] as P)
export const DOVE_LEDGE: P = [PIECE_AT['piece-dovecote'][0], PIECE_AT['piece-dovecote'][1] - 66]
export const DOVE_HOLES: P[] = [-7, 7].map((dx) => [PIECE_AT['piece-dovecote'][0] + dx, PIECE_AT['piece-dovecote'][1] - 70] as P)
/** blooms in the flower bed (tulips, lavender, sunflowers), for butterflies */
export const FLOWER_BED: P[] = [[-24, -31], [-14, -21], [-5, -15], [10, -21], [18, -14], [27, -31]].map(([x, y]) => [PIECE_AT['piece-flowers'][0] + x, PIECE_AT['piece-flowers'][1] + y] as P)
export const HOG_DOOR: P = [PIECE_AT['piece-hoghouse'][0], PIECE_AT['piece-hoghouse'][1] - 1]
/** the spot at the feeder where food goes (on the tray) */
export const pieceSpots = (owned: Set<string>): Partial<Record<string, P>> => {
  const out: Partial<Record<string, P>> = {}
  for (const id of owned) if (PIECE_AT[id]) out[id] = id === 'piece-feeder' ? FEEDER_TRAY : PIECE_AT[id]
  return out
}

type S = (c: string) => string

function Feeder({ s, ink }: { s: S; ink: string }) {
  const wood = s('#8b6a4c')
  return (
    <g>
      <path d="M-1.6,0 L-1.2,-44 L1.2,-44 L1.6,0Z" fill={wood} stroke={ink} strokeWidth={0.8} />
      <path d="M-14,-44 L14,-44 L12,-47 L-12,-47Z" fill={s('#a5825e')} stroke={ink} strokeWidth={0.7} />
      <path d="M-11,-47 L-11,-58 L11,-58 L11,-47" fill={s('#f3ead8')} fillOpacity={0.35} stroke={ink} strokeWidth={0.6} />
      <path d="M-15,-57 L0,-68 L15,-57Z" fill={s('#b5483a')} stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
      <path d="M-8,-47.5 C-4,-50 4,-50 8,-47.5" fill={s('#c9a46a')} stroke={ink} strokeWidth={0.4} />
      <path d="M-3,0 L-6,3 M3,0 L6,3" stroke={wood} strokeWidth={1.4} />
    </g>
  )
}

function Bath({ s, ink }: { s: S; ink: string }) {
  const stone = s('#c9c2b6')
  return (
    <g>
      <path d="M-8,0 L-5,-6 L-3,-20 L3,-20 L5,-6 L8,0Z" fill={stone} stroke={ink} strokeWidth={0.8} />
      <path d="M-15,-21 C-14,-27 14,-27 15,-21 C12,-18 -12,-18 -15,-21Z" fill={s('#d8d2c6')} stroke={ink} strokeWidth={0.8} />
      <ellipse cx={0} cy={-23} rx={11.5} ry={2.4} fill={s('#a9d6e8')} />
      <path d="M-6,-23.6 l4,0 M3,-22.6 l3,0" stroke="#ffffff" strokeWidth={0.6} opacity={0.7} />
    </g>
  )
}

function BeeHotel({ s, ink }: { s: S; ink: string }) {
  const wood = s('#9a7650')
  return (
    <g>
      <path d="M-1.4,0 L-1.2,-30 L1.2,-30 L1.4,0Z" fill={wood} stroke={ink} strokeWidth={0.7} />
      <path d="M-10,-30 L10,-30 L10,-50 L-10,-50Z" fill={s('#c49a64')} stroke={ink} strokeWidth={0.8} />
      <path d="M-12,-49 L0,-57 L12,-49Z" fill={s('#7a5a3c')} stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
      {[-5, 0, 5].flatMap((x) => [-34, -40, -46].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.7} fill={s('#4a3322')} stroke={s('#e2c79a')} strokeWidth={0.6} />))}
    </g>
  )
}

function FlowerBed({ pal }: { pal: Palette }) {
  const s = pal.shade
  const ink = pal.c.ink
  const tulip = (x: number, c: string, h: number) => (
    <g key={`t${x}`} transform={`translate(${x},0)`}>
      <path d={`M0,0 L0,${-h}`} stroke={pal.leaf('#5f9e45', 0.5)} strokeWidth={1.1} />
      <path d={`M0,-3 C-4,-6 -4,-10 0,-${h * 0.5}`} fill={pal.leaf('#6fb24c', 0.5)} stroke={ink} strokeWidth={0.4} />
      <path d={`M-3,${-h} C-3,${-h - 6} 3,${-h - 6} 3,${-h} C2,${-h + 2} -2,${-h + 2} -3,${-h}Z`} fill={s(c)} stroke={ink} strokeWidth={0.5} />
    </g>
  )
  const lav = (x: number) => (
    <g key={`l${x}`} transform={`translate(${x},0)`}>
      {[-2, 0, 2].map((d) => <path key={d} d={`M${d},0 L${d * 1.6},-15`} stroke={pal.leaf('#7c9a5a', 0.5)} strokeWidth={0.7} />)}
      {[-2, 0, 2].map((d) => <path key={`b${d}`} d={`M${d * 1.6},-15 L${d * 1.7},-22`} stroke={s('#9a7ad0')} strokeWidth={2} strokeLinecap="round" strokeDasharray="1.4 0.8" />)}
    </g>
  )
  const sun = (x: number) => (
    <g key={`s${x}`} transform={`translate(${x},0)`}>
      <path d="M0,0 L0,-30" stroke={pal.leaf('#5f9e45', 0.5)} strokeWidth={1.4} />
      <path d="M0,-14 C5,-16 8,-12 6,-10 C4,-10 2,-12 0,-12Z" fill={pal.leaf('#6fb24c', 0.5)} stroke={ink} strokeWidth={0.4} />
      {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx={0} cy={-34.6} rx={1.6} ry={3.4} transform={`rotate(${i * 36} 0 -31)`} fill={s('#f4c430')} stroke={ink} strokeWidth={0.3} />)}
      <circle cx={0} cy={-31} r={2.8} fill={s('#6b4422')} stroke={ink} strokeWidth={0.4} />
    </g>
  )
  return (
    <g>
      <path d="M-34,2 C-30,-4 30,-4 34,2 C30,6 -30,6 -34,2Z" fill={s('#7b5a3c')} stroke={ink} strokeWidth={0.7} />
      {sun(-24)}
      {lav(-14)}
      {tulip(-5, '#e8455f', 14)}
      {tulip(2, '#f08a3c', 12)}
      {lav(10)}
      {tulip(18, '#e86aa0', 13)}
      {sun(27)}
    </g>
  )
}

function Lilies({ s, ink }: { s: S; ink: string }) {
  return (
    <g>
      {LILY_PADS.map(([x, y], i) => (
        <g key={i} transform={`translate(${x - PIECE_AT['piece-lilies'][0]},${y - PIECE_AT['piece-lilies'][1]})`}>
          <path d="M0,0 L7,-1.4 A7.4,2.6 0 1 1 6,1.6Z" fill={s(i % 2 ? '#5f9e45' : '#6fb24c')} stroke={ink} strokeWidth={0.5} />
          {i % 2 === 0 && <g transform="translate(-2,-1.4)"><path d="M0,0 C-2,-2 -1,-4 0,-4.6 C1,-4 2,-2 0,0Z M0,0 C-3,-1 -4,-3 -3.4,-3.8 M0,0 C3,-1 4,-3 3.4,-3.8" fill={s('#fbd9e3')} stroke={ink} strokeWidth={0.35} /></g>}
        </g>
      ))}
    </g>
  )
}

function Stones({ s, ink }: { s: S; ink: string }) {
  const o = PIECE_AT['piece-stones']
  return (
    <g>
      {STONES.map(([x, y], i) => <ellipse key={i} cx={x - o[0]} cy={y - o[1]} rx={9 - (i % 2)} ry={3.4} fill={s(i % 2 ? '#b9b2a6' : '#c9c2b6')} stroke={ink} strokeWidth={0.6} />)}
    </g>
  )
}

/** One lantern on a little post; it glows warm at night. */
function Lantern({ s, ink, glow }: { s: S; ink: string; glow: number }) {
  return (
    <g>
      <path d="M-1,0 L-0.8,-22 L0.8,-22 L1,0Z" fill={s('#4a4038')} stroke={ink} strokeWidth={0.5} />
      <path d="M0,-22 L5,-22 L5,-20" stroke={s('#4a4038')} strokeWidth={0.9} fill="none" />
      {glow > 0.05 && <circle cx={5} cy={-14} r={16} fill="url(#fd-lantern-glow)" opacity={glow} className="fd-flicker" />}
      <path d="M2,-20 L8,-20 L7.4,-10 L2.6,-10Z" fill={glow > 0.05 ? mix('#ffcf6a', '#fff3c4', glow * 0.6) : s('#e8c07a')} stroke={ink} strokeWidth={0.6} />
      <path d="M1.4,-20 L8.6,-20 L5,-23Z M2.4,-10 L7.6,-10 L5,-8.6Z" fill={s('#c8414b')} stroke={ink} strokeWidth={0.5} />
    </g>
  )
}

function HogHouse({ s, ink }: { s: S; ink: string }) {
  return (
    <g>
      <path d="M-18,0 C-18,-20 18,-20 18,0Z" fill={s('#8a6a48')} stroke={ink} strokeWidth={0.9} />
      {[-12, -6, 0, 6, 12].map((x) => <path key={x} d={`M${x},-1 C${x - 2},-8 ${x + 1},-12 ${x + 3},-15`} stroke={s('#6a4e34')} strokeWidth={0.8} fill="none" />)}
      <path d="M-14,-12 C-8,-19 8,-19 14,-12" stroke={s('#c08a3a')} strokeWidth={3} fill="none" opacity={0.8} />
      <path d="M-5,0 C-5,-8 5,-8 5,0Z" fill={s('#2e2318')} stroke={ink} strokeWidth={0.6} />
      <path d="M-20,0 l4,-3 M18,0 l3,-2 M-10,-15 l-3,-3 M9,-15 l3,-4" stroke={s('#c9a24a')} strokeWidth={1.2} strokeLinecap="round" />
    </g>
  )
}

function Cushion({ s, ink }: { s: S; ink: string }) {
  return (
    <g>
      <path d="M-20,0 C-23,-3 -21,-9 -15,-10 C-6,-12 6,-12 15,-10 C21,-9 23,-3 20,0 C10,2 -10,2 -20,0Z" fill={s('#c97fb0')} stroke={ink} strokeWidth={0.8} />
      <path d="M-14,-6 C-6,-8 6,-8 14,-6" stroke={s('#e7b3d4')} strokeWidth={1.4} fill="none" />
      {[-20, 20].map((x) => <circle key={x} cx={x} cy={-4} r={1.4} fill={s('#f1c94a')} stroke={ink} strokeWidth={0.4} />)}
    </g>
  )
}

/** Eid lantern garland along the fence rail: a string of small lanterns that glow warm at night. */
function Garland({ s, ink, glow }: { s: S; ink: string; glow: number }) {
  const o = PIECE_AT['piece-garland']
  const pts = Array.from({ length: 21 }, (_, i) => sag(i / 20))
  const d = 'M' + pts.map(([x, y]) => `${(x - o[0]).toFixed(1)},${(y - o[1]).toFixed(1)}`).join(' L')
  const colors = ['#e8b84a', '#5fae9a', '#d9567f', '#e8b84a', '#7f8fd6', '#5fae9a']
  return (
    <g>
      <path d={d} stroke={s('#5a4a3a')} strokeWidth={0.8} fill="none" />
      {GARLAND_LIGHTS.map(([x, y], i) => (
        <g key={i} transform={`translate(${x - o[0]},${y - o[1] + 1})`}>
          {glow > 0.05 && <circle cx={0} cy={5} r={9} fill="url(#fd-lantern-glow)" opacity={glow} className="fd-flicker" style={{ animationDelay: `${i * 0.37}s` }} />}
          <path d="M0,0 L0,1.6" stroke={ink} strokeWidth={0.5} />
          <path d="M-2.4,1.6 L2.4,1.6 L3,6 L0,8.6 L-3,6Z" fill={glow > 0.05 ? mix(colors[i], '#fff3c4', glow * 0.55) : s(colors[i])} stroke={ink} strokeWidth={0.45} strokeLinejoin="round" />
          <path d="M0,8.6 L0,10" stroke={s('#c9a24a')} strokeWidth={0.6} />
        </g>
      ))}
    </g>
  )
}

/** A Ramadan crescent and star on a slim post, lit at night. */
function Crescent({ s, ink, glow }: { s: S; ink: string; glow: number }) {
  const gold = glow > 0.05 ? mix('#f6d27a', '#fff6d6', glow * 0.6) : s('#d9b24a')
  return (
    <g>
      <path d="M-1,0 L-0.8,-46 L0.8,-46 L1,0Z" fill={s('#4a4038')} stroke={ink} strokeWidth={0.5} />
      <path d="M-4,0 L4,0" stroke={s('#4a4038')} strokeWidth={1.4} />
      {glow > 0.05 && <circle cx={2} cy={-54} r={20} fill="url(#fd-lantern-glow)" opacity={glow} />}
      <path d="M-6,-60 A10,10 0 1 0 6,-46 A8,8 0 1 1 -6,-60Z" fill={gold} stroke={ink} strokeWidth={0.6} transform="translate(0,0)" />
      <path d="M8,-58 l1,2.6 l2.8,0.2 l-2.2,1.8 l0.8,2.8 l-2.4,-1.6 l-2.4,1.6 l0.8,-2.8 l-2.2,-1.8 l2.8,-0.2Z" fill={gold} stroke={ink} strokeWidth={0.45} />
    </g>
  )
}

function LogPile({ s, ink }: { s: S; ink: string }) {
  const log = (x: number, y: number, w: number, k: number) => (
    <g key={`${x},${y}`} transform={`translate(${x},${y})`}>
      <path d={`M0,-4 L${w},-4 L${w},4 L0,4Z`} fill={s(k ? '#8a6a48' : '#7a5a3c')} stroke={ink} strokeWidth={0.6} />
      <path d={`M2,-1.4 L${w - 4},-1.4`} stroke={s('#5e4630')} strokeWidth={0.5} />
      <ellipse cx={0} cy={0} rx={2.6} ry={4} fill={s('#d9b98a')} stroke={ink} strokeWidth={0.6} />
      <ellipse cx={0} cy={0} rx={1.2} ry={2} fill="none" stroke={s('#a8885a')} strokeWidth={0.4} />
    </g>
  )
  return (
    <g>
      {log(-18, -4, 30, 0)}
      {log(-12, -4, 32, 1)}
      {log(-4, -4, 26, 0)}
      {log(-15, -11.5, 28, 1)}
      {log(-7, -11.5, 24, 0)}
      {log(-11, -19, 24, 1)}
      <path d="M14,-22 C16,-26 20,-26 21,-23 M-20,2 C-23,-2 -25,1 -24,3" stroke={s('#5f9e45')} strokeWidth={1} fill="none" strokeLinecap="round" />
    </g>
  )
}

function ButterflyHouse({ s, ink }: { s: S; ink: string }) {
  return (
    <g>
      <path d="M-1.4,0 L-1.2,-28 L1.2,-28 L1.4,0Z" fill={s('#7a5a3c')} stroke={ink} strokeWidth={0.6} />
      <path d="M-9,-28 L9,-28 L9,-58 L-9,-58Z" fill={s('#8fb3c9')} stroke={ink} strokeWidth={0.8} />
      <path d="M-11,-57 L0,-66 L11,-57Z" fill={s('#c97f5a')} stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
      {[-4, 4].map((x) => <rect key={x} x={x - 0.9} y={-52} width={1.8} height={12} rx={0.9} fill={s('#2e3a44')} />)}
      <g transform="translate(0,-35) scale(.32)"><path d="M0,0 C-4,-11 -15,-13 -15,-4 C-15,2 -6,2 0,0Z M0,0 C4,-11 15,-13 15,-4 C15,2 6,2 0,0Z" fill={s('#f2a541')} stroke={ink} strokeWidth={1.6} /></g>
    </g>
  )
}

function Dovecote({ s, ink }: { s: S; ink: string }) {
  return (
    <g>
      <path d="M-1.6,0 L-1.4,-58 L1.4,-58 L1.6,0Z" fill={s('#e8e2d6')} stroke={ink} strokeWidth={0.7} />
      <path d="M-14,-58 L14,-58 L14,-80 L-14,-80Z" fill={s('#f3eee4')} stroke={ink} strokeWidth={0.8} />
      <path d="M-17,-79 L0,-91 L17,-79Z" fill={s('#6f8fb0')} stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
      {DOVE_HOLES.map(([x, y], i) => <path key={i} d={`M${x - PIECE_AT['piece-dovecote'][0] - 3},${y - PIECE_AT['piece-dovecote'][1] + 2} a3,3.4 0 0 1 6,0Z`} fill={s('#2e2a26')} />)}
      <path d="M-16,-66 L16,-66" stroke={s('#a5825e')} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  )
}

/** Pieces that stand on the ground in front (everything except the lily pads, which float on the pond). */
export const Pieces = memo(function Pieces({ pal, owned, layer }: { pal: Palette; owned: string[]; layer: 'pond' | 'front' }) {
  const s = pal.shade
  const ink = pal.c.ink
  const has = new Set(owned)
  const at = (id: string, el: React.ReactNode) =>
    has.has(id) ? <g key={id} transform={`translate(${PIECE_AT[id][0]},${PIECE_AT[id][1]})`}>{el}</g> : null
  if (layer === 'pond') return <g>{at('piece-lilies', <Lilies s={s} ink={ink} />)}</g>
  const glow = Math.max(0, Math.min(1, (pal.night - 0.35) / 0.4))
  return (
    <g>
      <defs>
        <radialGradient id="fd-lantern-glow">
          <stop offset="0" stopColor="#ffd27a" stopOpacity={0.75} />
          <stop offset="1" stopColor="#ffb347" stopOpacity={0} />
        </radialGradient>
      </defs>
      {at('piece-stones', <Stones s={s} ink={ink} />)}
      {at('piece-garland', <Garland s={s} ink={ink} glow={glow} />)}
      {at('piece-dovecote', <Dovecote s={s} ink={ink} />)}
      {at('piece-crescent', <Crescent s={s} ink={ink} glow={glow} />)}
      {at('piece-butterflies', <ButterflyHouse s={s} ink={ink} />)}
      {at('piece-logpile', <LogPile s={s} ink={ink} />)}
      {at('piece-hoghouse', <HogHouse s={s} ink={ink} />)}
      {at('piece-beehotel', <BeeHotel s={s} ink={ink} />)}
      {at('piece-feeder', <Feeder s={s} ink={ink} />)}
      {at('piece-bath', <Bath s={s} ink={ink} />)}
      {has.has('piece-lanterns') && LANTERNS.map(([x, y], i) => <g key={`ln${i}`} transform={`translate(${x},${y})`}><Lantern s={s} ink={ink} glow={glow} /></g>)}
      {at('piece-flowers', <FlowerBed pal={pal} />)}
      {at('piece-cushion', <Cushion s={s} ink={ink} />)}
    </g>
  )
})
