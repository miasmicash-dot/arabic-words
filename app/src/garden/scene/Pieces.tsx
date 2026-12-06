// Garden pieces from the shop (points economy). Each owned piece stands at its own fixed spot, chosen so nothing
// covers the plant, the pond or the path. Colours go through the palette so they darken at night and grey with gloom.
import { memo } from 'react'
import { mix, type P } from './ink'
import type { Palette } from './palette'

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
}
/** where things perch or sit on a piece */
export const FEEDER_TRAY: P = [PIECE_AT['piece-feeder'][0], PIECE_AT['piece-feeder'][1] - 47]
export const BATH_RIM: P = [PIECE_AT['piece-bath'][0], PIECE_AT['piece-bath'][1] - 25]
export const HOTEL_HOLES: P[] = [-5, 0, 5].map((dx, i) => [PIECE_AT['piece-beehotel'][0] + dx, PIECE_AT['piece-beehotel'][1] - 44 + (i % 2) * 6])
export const LILY_PADS: P[] = [[205, 560], [236, 566], [296, 564], [322, 558]]
export const LANTERNS: P[] = [[395, 592], [560, 602], [782, 606]]
export const STONES: P[] = [[448, 652], [478, 658], [508, 653], [538, 659], [568, 655]]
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
