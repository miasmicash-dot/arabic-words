// Visits to the garden pieces she owns (points economy): birds at the feeder and the bath, bees at their hotel, a frog
// on the lily pads, the hedgehog at its house, Nova on her cushion, and more. Each is one quiet visit in its slot, like
// any other visitor; it only comes while she owns the piece (env.has).
import { useMemo } from 'react'
import { Actor, EASE, story, type Beat, type P } from './actor'
import { Bee, Butterfly, Hedgehog, NovaWalk, Owl } from './Creatures'
import { Beetle, Moth, Nova, Songbird } from './Critters'
import { rng, type Rng } from './ink'
import { chance, int, offEdge, ring, simple, type Ctx, type Species, type VisitProps } from './kit'
import type { Env } from './director'
import { NovaNap, useGroupDone } from './feeding'
import {
  BATH_RIM, BFLY_SLOTS, CRESCENT_TOP, DOVE_HOLES, DOVE_LEDGE, FEEDER_TRAY, FLOWER_BED, GARLAND_PERCH, HOG_DOOR, HOTEL_HOLES, LANTERNS, LILY_PADS, LOG_HOLE, LOGS_TOP, PIECE_AT, STONES,
} from './Pieces'

const owns = (id: string) => (e: Env) => !!e.has?.[id]
const mid = (c: Ctx) => (c.view.x0 + c.view.x1) / 2

/** fly in from the nearer side to a perch */
function flyTo(c: Ctx, r: Rng, to: P) {
  const dir = to[0] < mid(c) ? 1 : -1
  const s = story([offEdge(c, dir, 40), r.range(300, 380)], undefined, 'fly')
  s.xy((s.x + to[0]) / 2, to[1] - r.range(40, 80), r.range(1000, 1400), 'fly', { ease: EASE.lin })
  s.xy(to[0], to[1], r.range(700, 900), 'glide', { ease: EASE.stop })
  return s
}
const leave = (s: ReturnType<typeof story>, c: Ctx, r: Rng) => s.xy(offEdge(c, s.x < mid(c) ? -1 : 1, 50), r.range(260, 340), 1400, 'fly', { ease: EASE.start }).end()

const BIRDS: [string, string][] = [['#8a5a3a', '#e2683a'], ['#4f7fc4', '#e9a066'], ['#a88b6a', '#efe0c8'], ['#6b7a4a', '#e8d27a']]
const birdArt = (body: string, belly: string) => (a: { s: (c: string) => string; ink: string; pose: string }) => <Songbird body={a.s(body)} belly={a.s(belly)} ink={a.ink} pose={a.pose} />

// ---------- bird feeder: a bird pecks seeds from the tray, swinging it a little ----------
const feederBird = (body: string, belly: string) =>
  simple({
    k: 2.2,
    hit: [-10, -13, 20, 14],
    head: [5, -12],
    vars: { ['--flap' as string]: '.1s', ['--peck' as string]: '50deg' },
    draw: birdArt(body, belly),
    story: (r, c) => {
      const [x, y] = FEEDER_TRAY
      const s = flyTo(c, r, [x + r.pick([-8, 8]), y])
      s.wait(700, 'tilt')
      for (let i = 0; i < int(r, 3, 5); i++) s.wait(r.range(700, 1100), 'peck', { rot: i % 2 ? 4 : -4 }).wait(r.range(400, 800), r.pick(['idle', 'tilt']), { rot: 0 })
      s.wait(1200, 'sing')
      return leave(s, c, r)
    },
    tap: () => [{ ms: 300, pose: 'hover' }, { ms: 700, pose: 'idle', fx: 'heart' }],
  })
const FEEDER_BIRDS = BIRDS.map(([b, y]) => feederBird(b, y))
function AtFeeder(p: VisitProps) {
  const C = FEEDER_BIRDS[p.seed % FEEDER_BIRDS.length]
  return <C {...p} />
}

// ---------- bird bath: a sparrow splashes, shakes and preens ----------
const bathBird = simple({
  k: 2.1,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.1s' },
  draw: birdArt('#a88b6a', '#efe0c8'),
  story: (r, c) => {
    const [x, y] = BATH_RIM
    const s = flyTo(c, r, [x - 10, y - 1])
    s.wait(900, 'tilt').xy(x - 2, y + 1, 300, 'idle', { hop: 4 })
    for (let i = 0; i < int(r, 2, 3); i++) s.wait(1100, 'bathe', { fx: 'water' }).wait(500, 'idle', { fx: 'splash' }).wait(r.range(500, 900), 'shake')
    s.xy(x + 10, y - 1, 300, 'idle', { hop: 4 }).wait(900, 'shake', { fx: 'water' }).wait(r.range(1600, 2200), 'preen').wait(800, 'puff')
    return leave(s, c, r)
  },
  tap: () => [{ ms: 500, pose: 'hover', fx: 'water' }, { ms: 600, pose: 'idle' }],
})

// ---------- bee hotel: bees come and go from the holes ----------
function AtHotel({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    return [0, 1].map((k) => {
      const out = HOTEL_HOLES[k % HOTEL_HOLES.length]
      const back = HOTEL_HOLES[(k + 2) % HOTEL_HOLES.length]
      const s = story(out, undefined, 'fly')
      s.beats[0] = { to: out, ms: 0, pose: 'fly', alpha: 0, sc: 0.4 }
      s.wait(400 + k * 2600, 'fly').wait(500, 'fly', { alpha: 1, sc: 1 })
      // out on a loop round the flowers, and home again with pollen
      for (const p of ring(out[0] + (k ? -40 : 40), out[1] - 40, 40, 26, 6, k ? 0 : Math.PI, 1)) s.xy(p[0], p[1], r.range(360, 520), 'fly', { ease: EASE.move })
      s.xy(back[0] + 6, back[1] - 6, 600, 'fly').wait(500, 'hover').xy(back[0], back[1], 300, 'fly', { ease: EASE.stop }).wait(400, 'fly', { alpha: 0, sc: 0.4 })
      return s.end()
    })
  }, [seed])
  const one = useGroupDone(plans.length, onDone)
  return (
    <g>
      {plans.map((b, i) => (
        <Actor key={i} beats={b} k={0.9} hit={[-8, -12, 16, 16]} still={ctx.still} onDone={one} art={(l) => <Bee ink={ctx.pal.c.ink} pollen={l.i > 6} />} />
      ))}
    </g>
  )
}

// ---------- flower bed: a painted lady visits tulip, lavender and sunflower ----------
const bedButterfly = simple({
  k: 0.8,
  hit: [-15, -13, 30, 26],
  head: [0, -12],
  draw: (a) => <Butterfly color={a.s('#f2a541')} ink={a.ink} spot="#2a2a2a" tip="#3a2a20" />,
  story: (r, c) => {
    const dir = r.sign()
    const s = story([offEdge(c, dir, 40), r.range(420, 480)], undefined, 'fly')
    const blooms = [...FLOWER_BED].sort(() => r.next() - 0.5).slice(0, 3)
    for (const [x, y] of blooms) s.xy(x, y - 30, r.range(1200, 1600), 'fly', { ease: EASE.move }).xy(x, y, 700, 'fly', { ease: EASE.stop }).wait(r.range(1800, 2600), 'open').wait(400, 'rest')
    return s.xy(offEdge(c, -dir, 50), r.range(320, 400), 2600, 'fly', { ease: EASE.start }).end()
  },
  tap: (at) => [{ to: [at.pos[0], at.pos[1] - 30], ms: 600, pose: 'fly' }, { to: at.pos, ms: 700, pose: 'fly' }, { ms: 1200, pose: 'open' }],
})

// ---------- lily pads: a frog sits on a pad, hops pad to pad, plops in ----------
function Frog({ s, ink, pose }: { s: (c: string) => string; ink: string; pose: string }) {
  const g = s('#6fae4a')
  return (
    <g className="pt-body">
      <ellipse cx={3} cy={-2.4} rx={2.6} ry={1.6} fill={s('#e8f0b0')} className="pt-throat" />
      <path d="M-7,0 C-8,-6 -4,-8.6 0,-8.6 C5,-8.6 8,-6 7,0Z" fill={g} stroke={ink} strokeWidth={0.7} />
      <path d="M-7,0 C-9,-1 -10,-3 -8,-4" stroke={g} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <g className="pt-head">
        <circle cx={4} cy={-8.2} r={1.7} fill={g} stroke={ink} strokeWidth={0.5} />
        <circle cx={4.3} cy={-8.4} r={0.8} fill="#2a2a1a" />
      </g>
      {pose === 'flick' && <path d="M6.5,-4.6 L13,-6" stroke={s('#e98a9a')} strokeWidth={0.9} strokeLinecap="round" className="fd-tongue" />}
    </g>
  )
}
const lilyFrog = simple({
  k: 1.4,
  hit: [-8, -10, 16, 11],
  head: [5, -10],
  draw: (a) => <Frog s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r) => {
    const pads = [...LILY_PADS].sort(() => r.next() - 0.5)
    const [x, y] = pads[0]
    const s = story([x, y + 6], undefined, 'idle')
    s.beats[0] = { to: [x, y + 6], ms: 0, pose: 'idle', alpha: 0 }
    s.xy(x, y - 1, 700, 'hop', { alpha: 1, fx: 'ripple', hop: 6 }).wait(r.range(2200, 3200), 'breathe')
    for (const [px, py] of pads.slice(1, 3)) s.wait(r.range(1400, 2400), 'breathe').wait(400, 'flick', { fx: 'gulp' }).xy(px, py - 1, 600, 'hop', { hop: 14, ease: EASE.lin }).wait(200, 'idle', { fx: 'ripple' })
    s.wait(r.range(2000, 3000), 'breathe')
    return s.xy(s.x + 10, s.y + 6, 500, 'hop', { hop: 10, alpha: 0, fx: 'splash' }).wait(800, 'idle').end()
  },
  tap: (at) => [{ to: [at.pos[0] + 8, at.pos[1] + 6], ms: 500, pose: 'hop', hop: 10, alpha: 0, fx: 'splash', end: true }],
})

// ---------- stepping stones: a wagtail runs stone to stone, wagging its tail ----------
const wagtail = simple({
  k: 2.2,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.1s' },
  draw: (a) => (
    <g>
      <Songbird body={a.s('#3a3a3a')} belly={a.s('#f4f2ec')} ink={a.ink} pose={a.pose === 'wag' ? 'idle' : a.pose} />
      {a.pose === 'wag' && <path d="M-6,-5 L-13,-1" stroke={a.s('#3a3a3a')} strokeWidth={1.4} strokeLinecap="round" className="fd-wag" />}
    </g>
  ),
  story: (r, c) => {
    const order = r.next() < 0.5 ? STONES : [...STONES].reverse()
    const s = flyTo(c, r, [order[0][0], order[0][1] - 2])
    for (const [x, y] of order.slice(1)) s.wait(r.range(500, 900), 'wag').wait(r.range(300, 600), r.pick(['peck', 'tilt'])).xy(x, y - 2, 420, 'idle', { hop: 5, ease: EASE.lin })
    s.wait(900, 'wag').wait(700, 'peck')
    return leave(s, c, r)
  },
  tap: () => [{ ms: 600, pose: 'wag' }, { ms: 500, pose: 'tilt' }],
})

// ---------- lanterns at night: a moth circles the glow and rests on the glass ----------
const lanternMoth = simple({
  k: 2.2,
  hit: [-8, -6, 16, 10],
  head: [0, -6],
  vars: { ['--flap' as string]: '.12s' },
  draw: (a) => <Moth ink={a.ink} />,
  story: (r, c) => {
    const [lx, ly] = r.pick(LANTERNS)
    const glass: P = [lx + 5, ly - 15]
    const dir = r.sign()
    const s = story([offEdge(c, dir, 30), r.range(440, 520)], undefined, 'fly')
    for (let k = 0; k < 2; k++) for (const p of ring(glass[0], glass[1] - 2, 14, 9, 6, r.range(0, 6), 1)) s.xy(p[0], p[1], r.range(180, 280), 'fly', { ease: EASE.dart })
    s.xy(glass[0] + 2, glass[1], 400, 'fly', { ease: EASE.stop }).wait(r.range(3000, 4500), 'rest')
    for (let k = 0; k < 6; k++) s.xy(glass[0] + r.range(-18, 18), glass[1] - r.range(0, 18), r.range(180, 280), 'fly', { ease: EASE.dart })
    return s.xy(offEdge(c, -dir, 40), r.range(300, 400), 1800, 'fly').end()
  },
  tap: (at) => ring(at.pos[0], at.pos[1] - 20, 16, 16, 6, 0, 1).map((p) => ({ to: p, ms: 200, pose: 'fly' } as Beat)),
})

// ---------- hedgehog house: it peeks out, potters about, goes back to bed ----------
const hogHome = simple({
  k: 0.8,
  hit: [-20, -26, 48, 28],
  head: [22, -14],
  shadow: 14,
  vars: { ['--walk' as string]: '.26s' },
  draw: (a) => <Hedgehog s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r) => {
    const [x, y] = HOG_DOOR
    const s = story([x, y], undefined, 'sniff')
    s.beats[0] = { to: [x, y], ms: 0, pose: 'sniff', sc: 0.3, alpha: 0, face: -1 }
    s.wait(1200, 'sniff', { sc: 1, alpha: 1, ease: EASE.stop }).wait(1400, 'look').wait(900, 'sniff')
    const dir = -1
    s.xy(x + dir * 30, y + 8, 1400, 'walk').wait(r.range(1200, 1800), 'sniff').xy(x + dir * 50, y + 4, 1000, 'walk').wait(r.range(1400, 2000), 'eat')
    s.wait(900, 'look').xy(x + dir * 20, y + 6, 1200, 'walk', { face: 1 }).xy(x, y, 700, 'walk')
    return s.wait(500, 'sniff').wait(800, 'walk', { sc: 0.3, alpha: 0, ease: EASE.start }).end()
  },
  tap: () => [{ ms: 400, pose: 'curl' }, { ms: 1600, pose: 'ball' }, { ms: 600, pose: 'curl' }, { ms: 500, pose: 'sniff' }],
})

// ---------- Nova's cushion: she strolls over, kneads it and naps ----------
const NOVA_SIT = new Set(['sit', 'groom', 'look', 'blink', 'knead'])
const cushionNova = simple({
  k: 0.8,
  hit: [-24, -48, 56, 50],
  head: [24, -40],
  shadow: 18,
  vars: { ['--walk' as string]: '.5s' },
  draw: (a) => {
    const bits = a.ctx.nova
    if (a.pose === 'nap') return <NovaNap s={a.s} ink={a.ink} {...bits} />
    if (NOVA_SIT.has(a.pose)) return <g transform="scale(0.95)"><Nova s={a.s} ink={a.ink} pose={a.pose} {...bits} /></g>
    return <NovaWalk s={a.s} ink={a.ink} pose={a.pose} {...bits} />
  },
  story: (r, c) => {
    const [x, y] = PIECE_AT['piece-cushion']
    const dir = x < mid(c) ? 1 : -1
    const s = story([offEdge(c, dir), y], undefined, 'walk')
    s.xy(x - dir * 8, y - 3, Math.abs(x - s.x) * 22, 'walk').wait(500, 'sit')
    s.wait(r.range(2600, 3200), 'knead').wait(500, 'sit').wait(r.range(6000, 8000), 'nap', { fx: 'zz' }).wait(r.range(3000, 4000), 'nap', { fx: 'zz' })
    s.wait(1600, 'stretch').wait(1400, 'groom').wait(800, 'blink', { fx: 'heart' })
    return s.xy(offEdge(c, -dir), y + 4, 4200, 'walk').end()
  },
  tap: () => [{ ms: 1400, pose: 'blink', fx: 'hearts' }],
})

// ---------- garland: two sparrows roost on the string, side by side ----------
function AtGarland({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    const a = GARLAND_PERCH[int(r, 0, 1)]
    return [0, 1].map((k) => {
      const at: P = [a[0] + k * 9, a[1] + 0.4]
      const s = flyTo(ctx, r, at)
      s.beats[0].ms = k * 1200
      s.wait(900, 'idle', { rot: k ? 3 : -3 }).wait(700, 'idle', { rot: 0 })
      // shuffle up close together and fluff up against the cool evening
      if (k) s.xy(at[0] - 3, at[1], 500, 'idle', { hop: 2 })
      s.wait(r.range(1800, 2400), 'puff').wait(r.range(1600, 2200), k ? 'preen' : 'tilt').wait(r.range(2600, 3400), 'puff', { fx: k ? undefined : 'zz' })
      return s.beats
    })
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const T = Math.max(...plans.map((b) => b.reduce((t, x) => t + x.ms, 0))) + 400
  const one = useGroupDone(2, onDone)
  return (
    <g>
      {plans.map((b, i) => {
        const t = b.reduce((x, y) => x + y.ms, 0)
        const beats: Beat[] = [...b, { ms: T - t, pose: 'idle' }, { to: [ctx.view.x1 + 60, 300 + i * 20], ms: 1600 + i * 200, pose: 'fly', ease: EASE.start, end: true }]
        return <Actor key={i} beats={beats} k={1.9} hit={[-10, -13, 20, 14]} still={ctx.still} onDone={one} vars={{ ['--flap' as string]: '.1s' }}
          tap={() => [{ ms: 500, pose: 'puff', fx: 'heart' }]} art={(l) => <Songbird body={ctx.pal.shade('#a88b6a')} belly={ctx.pal.shade('#efe0c8')} ink={ctx.pal.c.ink} pose={l.pose} />} />
      })}
    </g>
  )
}

// ---------- crescent: the owl perches on the lit crescent ----------
function AtCrescent({ seed, ctx, onDone }: VisitProps) {
  const beats = useMemo(() => {
    const r = rng(seed)
    const [x, y] = CRESCENT_TOP
    const s = story([-60, 380], undefined, 'glide')
    s.xy(x - 120, y - 60, 2000, 'fly', { ease: EASE.lin, face: 1 }).xy(x, y, 1200, 'glide', { ease: EASE.stop })
    for (let i = 0; i < int(r, 4, 6); i++) s.wait(r.range(2600, 4200), 'idle').wait(r.range(1400, 2600), r.pick(['turn', 'look', 'puff', 'doze']))
    return s.xy(x + 90, y - 50, 900, 'fly', { ease: EASE.start }).xy(1080, 360, 2200, 'glide').end()
  }, [seed])
  return (
    <Actor beats={beats} k={0.72} hit={[-16, -38, 32, 40]} head={[0, -36]} still={ctx.still} onDone={onDone} vars={{ ['--flap' as string]: '.4s' }}
      tap={() => [{ ms: 1400, pose: 'spin' }, { ms: 900, pose: 'idle' }]} art={(l) => <Owl pal={ctx.pal} pose={l.pose} />} />
  )
}

// ---------- log pile: a beetle climbs out and over the logs and flies off ----------
const logBeetle = simple({
  k: 2.2,
  hit: [-6, -7, 12, 9],
  head: [4, -3],
  draw: (a) => <Beetle s={a.s} ink={a.ink} />,
  story: (r) => {
    const [hx, hy] = LOG_HOLE
    const [tx, ty] = LOGS_TOP
    const s = story([hx, hy], undefined, 'crawl')
    s.beats[0] = { to: [hx, hy], ms: 0, pose: 'crawl', alpha: 0, face: 1 }
    s.wait(900, 'idle', { alpha: 1 }).wait(r.range(1000, 1600), 'idle')
    s.xy(hx + 8, hy - 6, 1600, 'crawl').wait(700, 'idle').xy(tx - 6, ty, 1800, 'crawl').xy(tx, ty, 900, 'crawl').wait(r.range(1500, 2200), 'idle')
    return s.wait(900, 'open').xy(tx + 60, ty - 120, 2600, 'fly', { ease: EASE.start }).end({ alpha: 0 })
  },
  tap: (at) => [{ ms: 300, pose: 'idle', rot: 180 }, { ms: 1400, pose: 'legs' }, { to: at.pos, ms: 500, pose: 'idle', rot: 0 }],
})

// ---------- butterfly house: two butterflies slip out, dance and one goes back in ----------
function AtButterflies({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    return BFLY_SLOTS.map((slot, k) => {
      const s = story(slot, undefined, 'fly')
      s.beats[0] = { to: slot, ms: 0, pose: 'fly', alpha: 0, sc: 0.5 }
      s.wait(600 + k * 1400, 'fly').wait(600, 'fly', { alpha: 1, sc: 1 })
      // spiral round each other as they rise
      const c: P = [slot[0] + 20, slot[1] - 40]
      for (const p of ring(c[0], c[1], 22, 14, 8, k * Math.PI, 1.5)) s.xy(p[0], p[1] - k * 4, r.range(300, 420), 'fly', { ease: EASE.move })
      if (k === 0) return s.xy(slot[0], slot[1] - 4, 900, 'fly', { ease: EASE.stop }).wait(900, 'open').wait(500, 'fly', { alpha: 0, sc: 0.5 }).end()
      return s.xy(offEdge(ctx, 1, 40), r.range(300, 380), 3200, 'fly', { ease: EASE.start }).end()
    })
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const one = useGroupDone(plans.length, onDone)
  const colors = ['#f2a541', '#9ac4e8']
  return (
    <g>
      {plans.map((b, i) => (
        <Actor key={i} beats={b} k={0.55} hit={[-15, -13, 30, 26]} still={ctx.still} onDone={one} vars={{ ['--flap' as string]: '.2s' }}
          art={() => <Butterfly color={ctx.pal.shade(colors[i])} ink={ctx.pal.c.ink} spot="#2a2a2a" />} />
      ))}
    </g>
  )
}

// ---------- dovecote: a dove lands on the ledge, bows and coos, and goes in ----------
const doveHome = simple({
  k: 2,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.16s' },
  draw: birdArt('#e7e4df', '#f3e9e6'),
  story: (r, c) => {
    const [x, y] = DOVE_LEDGE
    const s = flyTo(c, r, [x + 10, y])
    s.wait(900, 'idle')
    for (let i = 0; i < int(r, 2, 3); i++) s.wait(r.range(1400, 1900), 'coo').wait(600, 'nod')
    const hole = r.pick(DOVE_HOLES)
    s.xy(hole[0], y, 700, 'idle', { hop: 2, hops: 2, ease: EASE.lin }).wait(500, 'tilt')
    if (chance(r, 0.5)) return s.xy(hole[0], hole[1], 400, 'idle', { hop: 3 }).wait(400, 'idle', { alpha: 0, sc: 0.6 }).end()
    s.wait(r.range(1600, 2200), 'preen')
    return leave(s, c, r)
  },
  tap: () => [{ ms: 400, pose: 'hover' }, { ms: 900, pose: 'coo', fx: 'heart' }],
})

const visit = (piece: string, o: Omit<Species, 'need'> & { need?: (e: Env) => boolean }): Species & { piece: string } => ({
  ...o,
  piece,
  need: o.need ? (e) => owns(piece)(e) && o.need!(e) : owns(piece),
})
const dry = (e: Env) => !e.wet

/** Cast entries for visits to garden pieces. Keys never clash with species ids. */
export const PIECE_CAST: Record<string, Species & { piece: string }> = {
  'at-feeder': visit('piece-feeder', { name: 'birds at the feeder', icon: '🏠', slot: 'near', layer: 'front', min: 0.3, when: 'day', weight: 1.4, Comp: AtFeeder, tale: 'A little bird pecks seeds from the feeder tray, swinging it a little, then sings.' }),
  'at-bath': visit('piece-bath', { name: 'a bath for a sparrow', icon: '⛲', slot: 'near', layer: 'front', min: 0.3, when: 'day', need: dry, Comp: bathBird, tale: 'A sparrow hops into the bird bath, splashes, shakes itself off and preens.' }),
  'at-beehotel': visit('piece-beehotel', { name: 'bees at the bee hotel', icon: '🐝', slot: 'near', layer: 'front', min: 0.3, when: 'day', need: dry, Comp: AtHotel, tale: 'Bees fly out of the bee hotel, loop round the flowers and come home with pollen.' }),
  'at-flowers': visit('piece-flowers', { name: 'a butterfly at the flower bed', icon: '🌷', slot: 'near', layer: 'front', min: 0.3, when: 'day', need: dry, Comp: bedButterfly, tale: 'A painted lady visits the tulips, lavender and sunflowers, opening its wings on each.' }),
  'at-lilies': visit('piece-lilies', { name: 'a frog on the lily pads', icon: '🪷', slot: 'pond', layer: 'pond', min: 0.3, when: 'day', Comp: lilyFrog, tale: 'A frog climbs onto a lily pad, catches a gnat, hops pad to pad and plops back in.' }),
  'at-stones': visit('piece-stones', { name: 'a wagtail on the stones', icon: '🪨', slot: 'near', layer: 'front', min: 0.3, when: 'day', Comp: wagtail, tale: 'A wagtail runs along the stepping stones, wagging its tail at every one.' }),
  'at-lanterns': visit('piece-lanterns', { name: 'a moth at the lanterns', icon: '🏮', slot: 'near', layer: 'front', min: 0.2, when: 'night', Comp: lanternMoth, tale: 'At night a moth circles a glowing lantern and rests on the warm glass.' }),
  'at-hoghouse': visit('piece-hoghouse', { name: 'hedgehog at home', icon: '🛖', slot: 'walker', layer: 'front', min: 0.3, when: 'any', Comp: hogHome, tale: 'The hedgehog peeks out of its house, potters about sniffing, and goes back to bed.' }),
  'at-cushion': visit('piece-cushion', { name: 'Nova on her cushion', icon: '🛋️', slot: 'walker', layer: 'front', min: 0.3, when: 'day', Comp: cushionNova, tale: 'Nova strolls over to her cushion, kneads it and has a long nap.' }),
  'at-garland': visit('piece-garland', { name: 'sparrows on the garland', icon: '✨', slot: 'near', layer: 'front', min: 0.3, when: 'any', Comp: AtGarland, tale: 'Two sparrows perch on the lantern garland, shuffle up close and fluff up for the evening.' }),
  'at-crescent': visit('piece-crescent', { name: 'the owl on the crescent', icon: '🌙', slot: 'near', layer: 'front', min: 0.2, when: 'night', weight: 1.5, Comp: AtCrescent, tale: 'At night the owl glides in and perches on the lit crescent, turning its head and dozing.' }),
  'at-logpile': visit('piece-logpile', { name: 'a beetle in the log pile', icon: '🪵', slot: 'near', layer: 'front', min: 0.2, when: 'any', Comp: logBeetle, tale: 'A beetle climbs out of the log pile, over the top, opens its shell and flies off.' }),
  'at-butterflies': visit('piece-butterflies', { name: 'butterflies at their house', icon: '🦋', slot: 'near', layer: 'front', min: 0.3, when: 'day', need: dry, Comp: AtButterflies, tale: 'Two butterflies slip out of their house, spiral round each other, and one goes back in.' }),
  'at-dovecote': visit('piece-dovecote', { name: 'doves at the dovecote', icon: '🕊️', slot: 'near', layer: 'front', min: 0.3, when: 'day', Comp: doveHome, tale: 'A dove lands on the dovecote ledge, bows and coos, then goes inside.' }),
}

/** Which cast visit each piece brings. */
export const PIECE_VISITS: Record<string, string[]> = Object.entries(PIECE_CAST).reduce<Record<string, string[]>>((m, [id, v]) => {
  ;(m[v.piece] ??= []).push(id)
  return m
}, {})
