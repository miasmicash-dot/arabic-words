// "Lives here" stories (points economy): when a species reaches the top fondness (level 5) it sometimes plays a
// special family story instead of its everyday visit. Each is one visit in the species' own slot, so the caps hold.
import { useMemo, useState } from 'react'
import { Actor, EASE, onPath, story, type Beat, type P } from './actor'
import { Deer, Hedgehog, Rabbit, Squirrel } from './Creatures'
import { Duck, Swan } from './Critters'
import { rng } from './ink'
import { int, offEdge, padTo, dur, type Species, type VisitProps } from './kit'
import type { Env } from './director'
import { BURROW_X } from './Eggs'
import { LINES, yAt } from './Landscape'
import { deerGround, onWater, useGroupDone } from './feeding'

const burrowAt = (): P => [BURROW_X, yAt(LINES.near, BURROW_X) + 16]

// ---------- rabbit: the kits tumble out of the burrow and play ----------
function RabbitFamily({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    const [bx, by] = burrowAt()
    const kits = 3
    const T = 26000
    const mum = story([bx, by], onPath, 'alert')
    mum.beats[0] = { to: [bx, by], ms: 0, pose: 'alert', sc: 0.3, alpha: 0 }
    mum.wait(900, 'alert', { sc: 1, alpha: 1, ease: EASE.stop }).wait(1200, 'ears')
    mum.xy(bx + 34, by + 12, 500, 'hop', { hop: 12 }).xy(bx + 60, onPath(bx + 60), 500, 'hop', { hop: 10 }).wait(1600, 'sit')
    for (let i = 0; i < 4; i++) mum.wait(r.range(1800, 2600), r.pick(['eat', 'ears', 'look', 'sit']))
    mum.wait(1300, 'thump', { fx: 'dust' })
    const home = (b: Beat[]): Beat[] => [...padTo(b, T, 'sit'), { to: [bx, by], ms: 900, pose: 'hop', hop: 12 }, { ms: 400, pose: 'hop', sc: 0.3, alpha: 0, end: true }]
    const young = Array.from({ length: kits }, (_, i) => {
      const s = story([bx, by], onPath, 'hop')
      s.beats[0] = { to: [bx, by], ms: 0, pose: 'hop', sc: 0.3, alpha: 0 }
      // one after another they tumble out, roll over, and pick themselves up
      s.wait(3200 + i * 1100, 'hop').wait(500, 'hop', { sc: 1, alpha: 1 })
      s.xy(bx + 18 + i * 10, by + 10, 600, 'hop', { hop: 6, rot: 360 }).wait(200, 'sit', { rot: 0 }).wait(700, 'ears')
      // and play: chase each other round in loops, little binkies
      for (let k = 0; k < 3; k++) {
        const x = bx + 40 + ((i + k) % 3) * 26 + r.range(-8, 8)
        s.xy(x, onPath(x) + r.range(-3, 5), 500, 'hop', { hop: 8, hops: 2, ease: EASE.lin }).wait(r.range(500, 900), r.pick(['sniff', 'sit', 'ears']))
        if ((k + i) % 2 === 0) s.xy(s.x, s.y, 450, 'hop', { hop: 16, rot: i % 2 ? 20 : -20 }).wait(200, 'sit', { rot: 0 })
      }
      return home(s.beats)
    })
    return { mum: home(mum.beats), young }
  }, [seed])
  const done = useGroupDone(plans.young.length + 1, onDone)
  const s = ctx.pal.shade
  const ink = ctx.pal.c.ink
  return (
    <g>
      <Actor beats={plans.mum} k={0.95} hit={[-18, -48, 42, 50]} shadow={16} still={ctx.still} onDone={done} tap={() => [{ ms: 900, pose: 'ears', fx: 'heart' }]} art={(l) => <Rabbit s={s} ink={ink} pose={l.pose} />} />
      {plans.young.map((b, i) => (
        <Actor key={i} beats={b} k={0.5} hit={[-18, -48, 42, 50]} shadow={14} still={ctx.still} onDone={done} tap={() => [{ ms: 500, pose: 'hop', hop: 12, fx: 'heart' }]} art={(l) => <Rabbit s={s} ink={ink} pose={l.pose} />} />
      ))}
    </g>
  )
}

// ---------- duck: the ducklings follow in a line, then ride on mum's back ----------
function DuckRide({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    const dir = r.sign()
    const x0 = dir > 0 ? 166 : 352
    const xa = 258 - dir * 30
    const xb = dir > 0 ? 352 : 166
    const n = 4
    const back = (x: number) => onWater(x) - 6.5
    // phase 1: swim out in a line (mum first) and stop
    const mum = story([x0, onWater(x0)], onWater, 'swim')
    mum.beats[0].alpha = 0
    mum.wait(900, 'swim', { alpha: 1 }).go(xa, 12, 'swim')
    const kids = Array.from({ length: n }, (_, i) => {
      const s = story([x0 - dir * 10 * (i + 1), onWater(x0)], onWater, 'swim')
      s.beats[0].alpha = 0
      s.wait(1300 + i * 300, 'swim', { alpha: 1 }).go(xa - dir * (12 + i * 10), 12, 'swim')
      return s
    })
    const T1 = Math.max(dur(mum.beats), ...kids.map((k) => dur(k.beats))) + 800
    mum.wait(T1 - dur(mum.beats), 'swim').wait(1200, 'look')
    // phase 2: one by one they scramble up onto her back
    kids.forEach((k, i) => {
      k.wait(T1 - dur(k.beats), 'swim').wait(300 + i * 700, 'swim')
      k.xy(xa - dir * 3, back(xa) + 1, 500, 'swim', { hop: 6 }).xy(xa + (i - 1.5) * 3.2, back(xa) - (i % 2) * 0.6, 300, 'swim')
    })
    const T2 = Math.max(dur(mum.beats), ...kids.map((k) => dur(k.beats))) + 600
    mum.wait(T2 - dur(mum.beats), 'swim', { fx: 'heart' })
    kids.forEach((k) => k.wait(T2 - dur(k.beats), 'swim'))
    // phase 3: she paddles off with them all aboard
    mum.go(xb, 9, 'swim').wait(10, 'swim', { alpha: 0 })
    kids.forEach((k, i) => k.go(xb + (i - 1.5) * 3.2, 9, 'swim').wait(10, 'swim', { alpha: 0 }))
    // the ground for riders follows her back, not the water
    kids.forEach((k) => k.beats.forEach((b, j) => { if (j > 0 && b.to && dur(k.beats.slice(0, j)) >= T2) b.to = [b.to[0], back(b.to[0])] }))
    return { mum: mum.end(), kids: kids.map((k) => k.end()) }
  }, [seed])
  const done = useGroupDone(plans.kids.length + 1, onDone)
  const s = ctx.pal.shade
  const ink = ctx.pal.c.ink
  return (
    <g>
      <Actor beats={plans.mum} k={1.6} hit={[-9, -10, 19, 12]} head={[4, -8]} still={ctx.still} onDone={done} tap={() => [{ ms: 900, pose: 'nod', fx: 'heart' }]} art={() => <Duck s={s} ink={ink} />} />
      {plans.kids.map((b, i) => (
        <Actor key={i} beats={b} k={0.9} hit={[-9, -9, 19, 11]} still={ctx.still} onDone={done} art={() => <Duck s={s} ink={ink} baby />} />
      ))}
    </g>
  )
}

// ---------- swan: a pair with their grey cygnets; the two necks make a heart ----------
function SwanFamily({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    const m = 258 + r.range(-10, 10)
    const T = 24000
    const out = (b: Beat[], x: number): Beat[] => [...padTo(b, T, 'swim'), { to: [x, onWater(x)], ms: 7000, pose: 'swim', alpha: 0, end: true }]
    const pair = [-1, 1].map((side) => {
      const x0 = m + side * 100
      const s = story([x0, onWater(x0)], onWater, 'swim')
      s.beats[0].alpha = 0
      s.wait(1200, 'swim', { alpha: 1 }).go(m + side * 14, 8, 'swim').wait(600, 'swim', { face: (-side) as 1 | -1 })
      // bow their heads towards each other
      s.wait(3200, 'preen', { face: (-side) as 1 | -1, fx: side < 0 ? 'hearts' : undefined }).wait(1200, 'swim').wait(2400, 'wings', { sc: 1.05 }).wait(500, 'swim', { sc: 1 })
      return out(s.beats, m + side * 110)
    })
    const young = [0, 1, 2].map((i) => {
      const x0 = m - 100 - i * 12
      const s = story([x0, onWater(x0)], onWater, 'swim')
      s.beats[0].alpha = 0
      s.wait(1800 + i * 400, 'swim', { alpha: 1 }).go(m - 6 + i * 6, 10, 'swim')
      for (let k = 0; k < 3; k++) s.wait(r.range(1200, 2000), 'swim').xy(m + r.range(-24, 24), onWater(m) + r.range(-2, 3), r.range(1400, 2000), 'swim')
      return out(s.beats, m + 120 + i * 10)
    })
    return { pair, young }
  }, [seed])
  const done = useGroupDone(plans.pair.length + plans.young.length, onDone)
  const ink = ctx.pal.c.ink
  return (
    <g>
      {plans.pair.map((b, i) => (
        <Actor key={`p${i}`} beats={b} k={1.6} hit={[-15, -22, 30, 23]} head={[10, -20]} still={ctx.still} onDone={done} tap={() => [{ ms: 1600, pose: 'wings', fx: 'heart' }]} art={(l) => <Swan ink={ink} pose={l.pose} />} />
      ))}
      {plans.young.map((b, i) => (
        <Actor key={`y${i}`} beats={b} k={0.8} hit={[-15, -22, 30, 23]} still={ctx.still} onDone={done} art={(l) => <g style={{ filter: 'grayscale(1) brightness(.8)' }}><Swan ink={ink} pose={l.pose} /></g>} />
      ))}
    </g>
  )
}

// ---------- squirrel: builds a drey of leaves and twigs up in the tree ----------
function Drey({ size, s, ink }: { size: number; s: (c: string) => string; ink: string }) {
  if (size <= 0) return null
  const k = 0.4 + 0.6 * size
  return (
    <g style={{ transform: `scale(${k.toFixed(2)})`, transition: 'transform .8s cubic-bezier(.3,1.5,.5,1)' }}>
      <ellipse cx={0} cy={0} rx={12} ry={9} fill={s('#8a6a48')} stroke={ink} strokeWidth={0.8} />
      {[[-8, -4, 30], [6, -6, -20], [-2, 4, 60], [8, 3, 10], [-9, 3, -40]].map(([x, y, a], i) => (
        <path key={i} d="M0,0 C2,-3 6,-3 7,0 C6,2 2,2 0,0Z" transform={`translate(${x},${y}) rotate(${a})`} fill={s(i % 2 ? '#c4823a' : '#a8642e')} stroke={ink} strokeWidth={0.4} />
      ))}
      <path d="M-13,-2 l-4,-3 M12,-3 l5,-2 M-6,-8 l-2,-4" stroke={s('#5e4630')} strokeWidth={0.8} strokeLinecap="round" />
    </g>
  )
}
function SquirrelDrey({ seed, ctx, onDone }: VisitProps) {
  const top = ctx.stage >= 10 ? 330 : 230
  const drey: P = [ctx.plant.x + 24, ctx.plant.y - (ctx.plant.tree ? top * 0.6 : 150)]
  const trunk = ctx.plant.x + 4
  const [built, setBuilt] = useState(0)
  const beats = useMemo(() => {
    const r = rng(seed)
    const dir = r.sign()
    const s = story([offEdge(ctx, dir), onPath(offEdge(ctx, dir))], onPath, 'hop')
    const trips = 3
    for (let t = 0; t < trips; t++) {
      // gathers a mouthful of leaves from the ground
      const gx = trunk + dir * r.range(-90, -40) * (t % 2 ? -1 : 1)
      s.hops(gx, int(r, 2, 3), 230, 9).wait(r.range(1100, 1500), 'dig', { fx: 'dirt' }).wait(500, 'stuff')
      // runs up the trunk, tucks them into the drey, and back down
      s.hops(trunk, 2, 230, 8).xy(trunk, ctx.plant.y - 20, 300, 'hop', { rot: -80 })
      s.xy(trunk, drey[1] + 12, 1400, 'hop', { rot: -80, ease: EASE.lin }).xy(drey[0] - 6, drey[1] - 4, 400, 'hop', { rot: 0 })
      s.wait(1200, 'dig', { call: 'twig' }).wait(500, 'look')
      if (t < trips - 1) s.xy(trunk, drey[1] + 12, 400, 'hop', { rot: 90 }).xy(trunk, ctx.plant.y - 20, 1100, 'hop', { rot: 90, ease: EASE.lin }).xy(trunk + 8, onPath(trunk + 8), 300, 'hop', { rot: 0 })
    }
    // a final pat, then it curls up inside with just its tail showing
    s.wait(1300, 'swish', { fx: 'heart' }).xy(drey[0], drey[1] - 2, 500, 'hop', { sc: 0.6 }).wait(5000, 'sit', { sc: 0.6, fx: 'zz' }).wait(500, 'sit', { alpha: 0 })
    return s.end()
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <g>
      <g transform={`translate(${drey[0]},${drey[1]})`}><Drey size={built / 3} s={ctx.pal.shade} ink={ctx.pal.c.ink} /></g>
      <Actor beats={beats} k={0.9} hit={[-22, -40, 44, 42]} head={[12, -32]} shadow={12} still={ctx.still} onDone={onDone}
        onCall={(n) => (n === 'twig' ? setBuilt((b) => b + 1) : ctx.call(n))} tap={() => [{ ms: 900, pose: 'swish', fx: 'heart' }]}
        art={(l) => <Squirrel s={ctx.pal.shade} ink={ctx.pal.c.ink} pose={l.pose === 'stuff' ? 'sit' : l.pose} />} />
    </g>
  )
}

// ---------- hedgehog: mum and her hoglets in a line; one rolls up into a ball ----------
function HogletLine({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    const dir = r.sign()
    const x0 = offEdge(ctx, dir)
    const x1 = offEdge(ctx, -dir)
    const midX = (x0 + x1) / 2
    const lead = (i: number) => {
      const s = story([x0 - dir * (i * 26), onPath(x0)], onPath, 'walk')
      s.go(midX - dir * (i * 26), 30).wait(r.range(1400, 1800), 'sniff').wait(800, 'look')
      return s
    }
    const mum = lead(0)
    mum.wait(1400, 'sniff').wait(1600, 'eat').wait(900, 'look', { fx: 'heart' })
    const kids = [1, 2, 3].map((i) => {
      const s = lead(i)
      if (i === 3) {
        // the last one curls up into a ball, rocks, and rolls along to catch up
        s.wait(400, 'curl').wait(1200, 'ball', { rot: dir * 20 }).wait(300, 'ball', { rot: 0 }).xy(s.x + dir * 14, s.y, 900, 'ball', { rot: dir * 360 }).wait(300, 'curl', { rot: 0 }).wait(600, 'sniff')
      } else s.wait(r.range(1400, 2200), 'sniff').wait(r.range(900, 1600), 'eat')
      return s
    })
    const T = Math.max(dur(mum.beats), ...kids.map((k) => dur(k.beats))) + 400
    const go = (s: ReturnType<typeof story>, i: number) => {
      s.wait(T - dur(s.beats), 'sniff').wait(i * 380, 'walk')
      return s.go(x1 - dir * (i * 26), 32).end()
    }
    return { mum: go(mum, 0), kids: kids.map((k, i) => go(k, i + 1)) }
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = useGroupDone(plans.kids.length + 1, onDone)
  const s = ctx.pal.shade
  const ink = ctx.pal.c.ink
  const vars = { ['--walk' as string]: '.22s' }
  return (
    <g>
      <Actor beats={plans.mum} k={0.9} hit={[-20, -26, 48, 28]} shadow={16} vars={vars} still={ctx.still} onDone={done} tap={() => [{ ms: 900, pose: 'look', fx: 'heart' }]} art={(l) => <Hedgehog s={s} ink={ink} pose={l.pose} />} />
      {plans.kids.map((b, i) => (
        <Actor key={i} beats={b} k={0.45} hit={[-20, -26, 48, 28]} shadow={12} vars={vars} still={ctx.still} onDone={done} tap={() => [{ ms: 400, pose: 'curl' }, { ms: 1200, pose: 'ball' }, { ms: 400, pose: 'sniff' }]} art={(l) => <Hedgehog s={s} ink={ink} pose={l.pose} />} />
      ))}
    </g>
  )
}

// ---------- deer: a doe and her spotted fawn by the pond ----------
function Fawn({ s, ink, pose }: { s: (c: string) => string; ink: string; pose: string }) {
  return (
    <g>
      <Deer s={s} ink={ink} pose={pose} />
      {[[-14, -72], [-4, -76], [6, -74], [-10, -64], [2, -66], [12, -68], [-18, -66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.2} fill="#fbf3e2" opacity={0.85} />)}
    </g>
  )
}
function DeerFamily({ seed, ctx, onDone }: VisitProps) {
  const plans = useMemo(() => {
    const r = rng(seed)
    const x0 = ctx.view.x0 - 70
    const spot = Math.max(ctx.view.x0 + 80, 150)
    const doe = story([x0, deerGround(x0)], deerGround, 'walk')
    doe.go(spot, 26).wait(1400, 'alert').wait(1000, 'look')
    const fawn = story([x0 - 40, deerGround(x0 - 40)], deerGround, 'walk')
    fawn.wait(700, 'walk').go(spot + 30, 30).wait(500, 'look')
    // the fawn springs about on its long legs...
    for (let i = 0; i < 3; i++) fawn.xy(spot + 30 + (i % 2 ? -14 : 14), deerGround(spot + 30), 460, 'flag', { hop: 14 }).wait(r.range(300, 600), 'look')
    // ...then folds down in the grass, and its mother washes it
    fawn.wait(500, 'idle', { sy: 0.6 }).wait(5200, 'idle', { sy: 0.6 })
    doe.wait(Math.max(0, dur(fawn.beats) - dur(doe.beats) - 5000), 'eat').xy(spot + 14, deerGround(spot + 14), 900, 'walk').wait(2600, 'eat', { fx: 'heart' }).wait(1200, 'chew')
    const T = Math.max(dur(doe.beats), dur(fawn.beats)) + 300
    doe.wait(T - dur(doe.beats), 'look').go(ctx.view.x0 - 90, 26)
    fawn.wait(T - dur(fawn.beats), 'idle', { sy: 0.6 }).wait(600, 'look', { sy: 1 }).go(ctx.view.x0 - 120, 30)
    return { doe: doe.end(), fawn: fawn.end() }
  }, [seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = useGroupDone(2, onDone)
  const s = ctx.pal.shade
  const ink = ctx.pal.c.ink
  const vars = { ['--walk' as string]: '.8s', ['--eat' as string]: '70deg' }
  return (
    <g>
      <Actor beats={plans.doe} k={0.6} hit={[-36, -110, 96, 112]} shadow={30} vars={vars} still={ctx.still} onDone={done} tap={() => [{ ms: 900, pose: 'ears', fx: 'heart' }]} art={(l) => <Deer s={s} ink={ink} pose={l.pose} />} />
      <Actor beats={plans.fawn} k={0.38} hit={[-36, -110, 96, 112]} shadow={26} vars={vars} still={ctx.still} onDone={done} tap={() => [{ ms: 700, pose: 'flag', hop: 10 }]} art={(l) => <Fawn s={s} ink={ink} pose={l.pose} />} />
    </g>
  )
}

const home = (sp: string) => (e: Env) => !!e.has?.[`home:${sp}`]

/** Cast entries for the "lives here" family stories, keyed `home-<species>`. */
export const HOME_CAST: Record<string, Species & { of: string }> = {
  'home-rabbit': { of: 'rabbit', name: 'the rabbit family', icon: '🐇', slot: 'walker', layer: 'front', min: 0.3, when: 'day', need: home('rabbit'), weight: 0.8, Comp: RabbitFamily, tale: 'Mum pops out of the burrow, then the babies tumble out one by one and play.' },
  'home-duck': { of: 'duck', name: 'ducklings riding', icon: '🦆', slot: 'pond', layer: 'pond', min: 0.3, when: 'day', need: home('duck'), weight: 0.8, Comp: DuckRide, tale: 'The ducklings follow mum in a line, then climb onto her back for a ride.' },
  'home-swan': { of: 'swan', name: 'the swan family', icon: '🦢', slot: 'pond', layer: 'pond', min: 0.3, when: 'day', need: home('swan'), weight: 0.8, Comp: SwanFamily, tale: 'Two swans meet with their grey cygnets and bow their necks into a heart.' },
  'home-squirrel': { of: 'squirrel', name: 'the squirrel\'s drey', icon: '🐿️', slot: 'walker', layer: 'front', min: 0.3, when: 'day', need: (e) => home('squirrel')(e) && e.stage >= 9, weight: 0.8, Comp: SquirrelDrey, tale: 'Carries leaves up the tree, trip after trip, builds a drey and curls up in it.' },
  'home-hedgehog': { of: 'hedgehog', name: 'hoglets', icon: '🦔', slot: 'walker', layer: 'front', min: 0.3, when: 'any', need: home('hedgehog'), weight: 0.8, Comp: HogletLine, tale: 'Mum leads her hoglets in a line; the last one rolls up into a ball to catch up.' },
  'home-deer': { of: 'deer', name: 'the doe and her fawn', icon: '🦌', slot: 'walker', layer: 'pond', min: 0.3, when: 'day', need: home('deer'), weight: 0.8, Comp: DeerFamily, tale: 'A spotted fawn springs about, then lies down in the grass while its mother washes it.' },
}

/** species -> its "lives here" cast key */
export const HOME_OF: Record<string, string> = Object.fromEntries(Object.entries(HOME_CAST).map(([k, v]) => [v.of, k]))
