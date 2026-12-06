// Feeding stories for the newer foods. Each (animal, food) pair has its own little story, so a new food is a new
// animation to unlock, not the old one with different food. Keyed `${species}|${food}` (see feeds.ts).
import { band, EASE, onPath, story } from './actor'
import { Deer, Hedgehog, Rabbit, Squirrel } from './Creatures'
import { Chipmunk, Duck, FENCE, Lizard, Mouse, Songbird, Swan, Tortoise, Woodpecker } from './Critters'
import { int, offEdge } from './kit'
import { deerGround, feeder, flyIn, onWater, PCX, sideOf, WATER, type FeedDef, type Spot } from './feeding'

const Berry = ({ s, ink }: { s: (c: string) => string; ink: string }) => <circle cx={0} cy={0} r={1.7} fill={s('#3a4a8a')} stroke={ink} strokeWidth={0.3} />
const Chunk = ({ s, ink }: { s: (c: string) => string; ink: string }) => (
  <path d="M-3,1.6 L-2.4,-2.4 C-1,-3.2 1,-3.2 2.4,-2.4 L3,1.6Z" fill={s('#ee8a2a')} stroke={ink} strokeWidth={0.4} />
)

// ---------- wild berries ----------

const bluebirdBerries = feeder({
  k: 2.3,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.1s' },
  draw: (a) => (
    <g>
      <Songbird body={a.s('#4f7fc4')} belly={a.s('#e9a066')} ink={a.ink} pose={a.pose === 'toss' ? 'tilt' : a.pose} />
      {a.held > 0.01 && <g transform="translate(9.6,-8.6)"><Berry s={a.s} ink={a.ink} /></g>}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const side = sideOf(c, fx)
    const stand = fx - side * 11
    const s = flyIn(c, r, [stand, fy])
    s.wait(800, 'tilt')
    // picks a berry, tosses it up and catches it, gulps it down whole; three times
    for (let i = 0; i < 3; i++) {
      s.wait(600, 'peck', { call: 'take' }).wait(300, 'idle')
      s.xy(stand, fy - 6, 220, 'hover', { call: 'gone' }).xy(stand, fy, 220, 'idle').wait(400, 'toss', { fx: 'gulp', call: 'bite' })
      s.wait(r.range(700, 1100), i === 1 ? 'puff' : 'idle')
    }
    // wipes its purple beak on the rail, side to side
    s.xy(stand + 3, fy, 260, 'peck').xy(stand - 3, fy, 260, 'peck').xy(stand, fy, 260, 'idle')
    s.wait(1600, 'sing', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(offEdge(c, -side, 50), r.range(260, 340), 1300, 'fly', { ease: EASE.start }).end()
  },
})

const mouseBerries = feeder({
  k: 2.5,
  hit: [-10, -10, 20, 12],
  head: [4, -10],
  vars: { ['--run' as string]: '.1s', ['--walk' as string]: '.2s' },
  draw: (a) => (
    <g>
      <Mouse s={a.s} ink={a.ink} pose={a.pose === 'hold' ? 'sit' : a.pose === 'roll' ? 'walk' : a.pose} />
      {a.held > 0.01 && <g transform={a.pose === 'roll' ? 'translate(9,-1.6)' : 'translate(5,-7)'}><g style={{ transform: `scale(${(0.5 + a.held * 0.6).toFixed(2)})` }}><Berry s={a.s} ink={a.ink} /></g></g>}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const g = band(0.6)
    const s = story([offEdge(c, dir, 30), g(offEdge(c, dir, 30))], undefined, 'run')
    const stand = fx - dir * 9
    s.xy(stand, fy, 1300, 'run', { ease: EASE.dart }).wait(700, 'sniff')
    // takes a berry bigger than its head and rolls it away along the grass, pushing with its nose
    s.wait(500, 'sniff', { call: 'take' }).xy(stand - dir * 28, fy + 2, 2200, 'roll', { ease: EASE.lin, face: (-dir) as 1 | -1 })
    // sits up and nibbles it round and round
    for (let i = 0; i < 3; i++) s.wait(r.range(1200, 1600), 'hold', { call: 'nibble' }).wait(400, 'look')
    s.wait(300, 'sit', { call: 'gone' }).wait(1400, 'sit', { fx: 'heart' })
    // back for one more, eaten where it lies, then a quick face wash
    s.xy(stand, fy, 900, 'walk').wait(r.range(1600, 2000), 'eat', { call: 'bite' }).wait(1200, 'sit')
    if (f.special) s.xy(s.x, s.y, 500, 'run', { hop: 10, rot: 360, fx: 'hearts' }).wait(300, 'sit', { rot: 0 })
    return s.xy(offEdge(c, -dir, 30), g(offEdge(c, -dir, 30)), 1500, 'run', { ease: EASE.dart }).end()
  },
})

// ---------- sunflower head ----------

const squirrelSunflower = feeder({
  k: 1,
  hit: [-22, -40, 44, 42],
  head: [12, -32],
  shadow: 12,
  draw: (a) => <Squirrel s={a.s} ink={a.ink} pose={a.pose === 'pick' ? 'sit' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'hop')
    s.hops(fx - dir * 40, int(r, 4, 5), 230, 10).wait(700, 'alert')
    // climbs the stick and hangs upside down from the flower, picking seeds
    s.xy(fx - dir * 6, fy - 4, 400, 'hop', { hop: 6 }).xy(fx - dir * 4, fy - 12, 500, 'idle', { rot: dir * -70 })
    s.xy(fx, fy - 12, 500, 'idle', { rot: 180 })
    for (let i = 0; i < 3; i++) s.wait(r.range(1300, 1700), 'pick', { call: 'bite', fx: i === 1 ? 'chips' : undefined }).wait(500, 'swish')
    // drops down with a twist and lands on its feet
    s.xy(fx + dir * 16, fy, 500, 'hop', { rot: 360, hop: 4 }).wait(300, 'idle', { rot: 0 }).wait(700, 'swish', { fx: 'heart' })
    if (f.special) s.xy(s.x, s.y, 800, 'hop', { hop: 24, rot: dir * 360, fx: 'hearts' }).wait(300, 'idle', { rot: 0 })
    return s.xy(s.x, onPath(s.x), 300, 'hop', { hop: 6 }).hops(offEdge(c, -dir), int(r, 5, 7), 220, 11).end()
  },
})

const chipmunkSunflower = feeder({
  k: 2.5,
  hit: [-10, -14, 20, 15],
  head: [5, -14],
  draw: (a) => (
    <g style={{ transform: `scale(${(1 + a.held * 0.16).toFixed(2)})`, transition: 'transform .8s' }}>
      <Chipmunk s={a.s} ink={a.ink} pose={a.pose === 'reach' ? 'alert' : a.pose} />
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const g = band(0.55)
    const s = story([offEdge(c, dir, 30), g(offEdge(c, dir, 30))], undefined, 'hop')
    const stand = fx - dir * 6
    s.xy(stand, fy, 1300, 'hop', { hop: 8, hops: 5, ease: EASE.lin }).wait(400, 'look')
    // stretches up on tiptoe for the low seeds, stuffing its cheeks fuller and fuller
    s.wait(700, 'reach', { sy: 1.15 })
    for (let i = 0; i < 3; i++) s.wait(r.range(1100, 1400), 'stuff', { call: i === 2 ? 'bite' : 'take' }).wait(500, 'reach', { sy: 1.15 })
    s.wait(300, 'sit', { sy: 1 }).wait(1200, 'look', { fx: 'heart' })
    // so full it can only waddle home, slowly
    if (f.special) s.wait(400, 'sit').xy(s.x, s.y, 700, 'hop', { hop: 10, fx: 'hearts' })
    return s.xy(offEdge(c, -dir, 30), g(offEdge(c, -dir, 30)), 5200, 'hop', { hop: 3, hops: 14, ease: EASE.lin }).end()
  },
})

// ---------- clover ----------

const rabbitClover = feeder({
  k: 0.95,
  hit: [-18, -48, 42, 50],
  head: [18, -46],
  shadow: 16,
  draw: (a) => <Rabbit s={a.s} ink={a.ink} pose={a.pose === 'flop' ? 'sit' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'hop')
    const stand = fx - dir * 18
    s.hops(stand, int(r, 4, 5), 360, 14).xy(stand, fy - 1, 360, 'hop', { hop: 8 }).wait(700, 'sniff')
    // munches the clover flowers first, ears going round
    for (let i = 0; i < 3; i++) s.wait(r.range(1500, 1900), 'eat', { call: 'bite' }).wait(600, i === 1 ? 'ears' : 'sniff')
    // then the happiest thing a rabbit does: flops right over onto its side and lies there
    s.wait(500, 'sit').wait(600, 'flop', { rot: dir * 80, sy: 0.85 }).wait(r.range(4200, 5200), 'flop', { fx: 'zz' })
    s.wait(900, 'flop', { fx: f.special ? 'hearts' : 'heart' }).wait(500, 'sit', { rot: 0, sy: 1 }).wait(900, 'ears')
    s.xy(stand, onPath(stand), 300, 'hop', { hop: 8 })
    return s.hops(offEdge(c, -dir), int(r, 5, 6), 320, 18).end()
  },
})

const tortoiseClover = feeder({
  k: 2.5,
  hit: [-10, -10, 26, 12],
  head: [14, -6],
  vars: { ['--plod' as string]: '1.1s', ['--eat' as string]: '14deg' },
  draw: (a) => <Tortoise s={a.s} ink={a.ink} pose={a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const stand = fx - dir * 30
    const s = story([stand - dir * 50, fy], undefined, 'plod')
    s.beats[0].alpha = 0
    s.wait(1400, 'plod', { alpha: 1 }).xy(stand, fy, 8000, 'plod', { ease: EASE.lin }).wait(800, 'look')
    // pulls the clover flowers off one at a time, stretching its neck for each
    for (let i = 0; i < 3; i++) s.wait(400, 'look').wait(r.range(2200, 2600), 'eat', { call: 'bite' })
    // then tucks in and basks in the sun, very still
    s.wait(600, 'hide').wait(r.range(4000, 5000), 'hide', { fx: 'zz' }).wait(900, 'look', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(s.x + dir * 70, s.y, 9000, 'plod', { ease: EASE.lin, alpha: 0 }).end()
  },
})

// ---------- peas on the pond ----------

const duckPeas = feeder({
  k: 1.6,
  hit: [-9, -10, 19, 12],
  head: [4, -8],
  draw: (a) => <Duck s={a.s} ink={a.ink} />,
  story: (r, _c, f) => {
    const [fx] = f.at
    const dir = fx < PCX ? 1 : -1
    const x0 = dir > 0 ? 168 : 352
    const s = story([x0, onWater(x0)], onWater, 'swim')
    s.beats[0].alpha = 0
    // spots the peas and hurries over, half-running on the water with wings flapping
    s.wait(900, 'swim', { alpha: 1 }).go(fx - dir * 30, 16, 'swim').xy(fx - dir * 8, onWater(fx), 600, 'hover', { fx: 'splash' })
    // quick little dabs, chasing a pea that drifts away
    for (let i = 0; i < 3; i++) {
      s.wait(r.range(700, 1000), 'nod', { call: 'bite' }).wait(300, 'swim')
      if (i === 1) s.xy(fx + dir * 14, onWater(fx + dir * 14), 900, 'swim').wait(400, 'nod').xy(fx, onWater(fx), 700, 'swim')
    }
    // stands up in the water for a big wing stretch, then a tail waggle
    s.wait(1200, 'hover', { sc: 1.08, fx: 'water' }).wait(400, 'swim', { sc: 1 }).xy(s.x + 2, s.y, 200, 'swim').xy(s.x - 2, s.y, 200, 'swim')
    s.wait(900, 'preen', { fx: f.special ? 'hearts' : 'heart' })
    return s.go(dir > 0 ? 352 : 166, 14, 'swim', { alpha: 0 }).end()
  },
})

const swanPeas = feeder({
  k: 1.6,
  hit: [-15, -22, 30, 23],
  head: [10, -20],
  draw: (a) => <Swan ink={a.ink} pose={a.pose} />,
  story: (r, _c, f) => {
    const [fx] = f.at
    const dir = fx < PCX ? 1 : -1
    const x0 = dir > 0 ? 170 : 348
    const s = story([x0, onWater(x0)], onWater, 'swim')
    s.beats[0].alpha = 0
    s.wait(1400, 'swim', { alpha: 1 }).go(fx - dir * 16, 7, 'swim')
    // sweeps its beak along the surface, sifting up the peas as it glides
    for (let i = 0; i < 3; i++) s.xy(fx + (i % 2 ? -1 : 1) * 8, WATER + 1, r.range(1600, 2000), 'dip', { call: 'bite', fx: 'ripple' }).wait(500, 'swim')
    // tucks its head under its wing and floats, asleep, drifting a little
    s.wait(900, 'preen').xy(s.x + dir * 6, s.y, r.range(4500, 5500), 'preen', { fx: 'zz' }).wait(1200, 'swim', { fx: f.special ? 'hearts' : 'heart' })
    return s.go(dir > 0 ? 352 : 166, 8, 'swim', { alpha: 0 }).end()
  },
})

// ---------- pumpkin pieces ----------

const deerPumpkin = feeder({
  k: 0.6,
  hit: [-36, -110, 96, 112],
  head: [39, -18],
  shadow: 30,
  vars: { ['--walk' as string]: '.8s', ['--eat' as string]: '70deg' },
  draw: (a) => <Deer s={a.s} ink={a.ink} pose={a.pose === 'nose' ? 'eat' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const x0 = c.view.x0 - 70
    const s = story([x0, deerGround(x0)], deerGround, 'walk')
    const stand = fx - 26
    s.go(stand - 30, 30).wait(1000, 'alert').go(stand, 18).xy(stand, fy - 2, 400, 'walk')
    // noses a chunk along the grass to see what it is, then decides it is good
    s.wait(900, 'nose').xy(stand + 6, fy - 2, 900, 'nose').xy(stand, fy - 2, 900, 'nose').wait(700, 'look')
    for (let i = 0; i < 3; i++) s.wait(r.range(1300, 1600), 'eat', { call: 'bite' }).wait(r.range(1100, 1400), 'chew')
    // a happy spring straight up on all four legs
    s.wait(600, 'ears').xy(s.x, s.y, 520, 'flag', { hop: 18, fx: 'heart' }).wait(300, 'idle').xy(s.x, s.y, 520, 'flag', { hop: 14 })
    if (f.special) s.xy(s.x, s.y, 600, 'flag', { hop: 26, fx: 'hearts' }).wait(700, 'idle')
    return s.go(c.view.x0 - 90, 30).end()
  },
})

const squirrelPumpkin = feeder({
  k: 1,
  hit: [-22, -40, 44, 42],
  head: [12, -32],
  shadow: 12,
  draw: (a) => (
    <g>
      <Squirrel s={a.s} ink={a.ink} pose={a.pose === 'munch' || a.pose === 'wash' ? 'sit' : a.pose} />
      {a.held > 0.01 && <g transform="translate(13,-20)" className={a.pose === 'munch' ? 'fd-chomp' : undefined}><g style={{ transform: `scale(${(0.5 + a.held * 0.6).toFixed(2)})` }}><Chunk s={a.s} ink={a.ink} /></g></g>}
      {(a.pose === 'munch' || a.pose === 'wash') && a.look.i > 6 && <circle cx={17} cy={-28} r={1.6} fill={a.s('#ee8a2a')} opacity={a.pose === 'wash' ? 0.4 : 0.85} />}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'hop')
    const stand = fx - dir * 16
    s.hops(stand, int(r, 4, 5), 230, 10).xy(stand, fy - 1, 300, 'hop', { hop: 6 }).wait(500, 'alert')
    // sits up turning a chunk round and round, nibbling the soft orange flesh
    s.wait(500, 'sit', { call: 'take' })
    for (let i = 0; i < 3; i++) s.wait(r.range(1300, 1600), 'munch', { call: 'nibble' }).wait(300, 'sit')
    s.wait(200, 'sit', { call: 'gone' })
    // a sticky face: it washes it with both paws
    s.wait(1800, 'wash').wait(600, 'look')
    s.wait(r.range(1500, 1800), 'eat', { call: 'bite' }).wait(600, 'swish', { fx: 'heart' })
    if (f.special) s.xy(s.x, s.y, 900, 'hop', { hop: 26, rot: dir * 360, fx: 'hearts' }).wait(300, 'idle', { rot: 0 })
    // and carries the last piece off
    s.wait(700, 'sit', { call: 'take' }).xy(stand, onPath(stand), 300, 'hop', { hop: 6 })
    return s.hops(offEdge(c, -dir), int(r, 5, 7), 220, 11).end()
  },
})

// ---------- seed cake on the fence ----------

const woodpeckerCake = feeder({
  k: 2.3,
  hit: [-6, -15, 13, 20],
  head: [4, -12],
  draw: (a) => <Woodpecker ink={a.ink} />,
  story: (r, _c, f) => {
    const [fx, fy] = f.at
    const s = story([700, 360], undefined, 'idle')
    s.beats[0].alpha = 0
    // bounding flight in, then clings to the side of the cake, tail braced
    s.xy(fx - 40, fy - 30, 1000, 'idle', { alpha: 1, hop: 16, ease: EASE.lin, face: 1 }).xy(fx - 5, fy + 10, 500, 'idle', { hop: 8, face: 1 }).wait(700, 'look')
    // hammers crumbs loose, shuffling round the cake between bursts
    for (let i = 0; i < 3; i++) {
      s.wait(1000, 'drum', { fx: 'chips', call: 'bite' }).wait(r.range(700, 1100), r.pick(['idle', 'look']))
      s.xy(fx + (i % 2 ? -5 : 5), fy + 8 + (i % 2) * 3, 280, 'idle', { face: (i % 2 ? 1 : -1) as 1 | -1 })
    }
    // hitches up to the rail on top and calls once
    s.xy(fx, fy - 2, 400, 'idle', { face: 1 }).wait(1300, 'tilt', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(FENCE.x - 300, 360, 1400, 'idle', { hop: 20, alpha: 0, face: -1 }).end()
  },
})

const robinCake = feeder({
  k: 2.4,
  hit: [-10, -13, 20, 14],
  head: [5, -12],
  vars: { ['--flap' as string]: '.12s', ['--peck' as string]: '70deg' },
  draw: (a) => <Songbird body={a.s('#8a5a3a')} belly={a.s('#e2683a')} ink={a.ink} pose={a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const s = flyIn(c, r, [fx - 8, fy])
    s.wait(600, 'tilt')
    // leans right down from the rail to peck at the cake below; crumbs fall
    for (let i = 0; i < 2; i++) s.wait(r.range(1100, 1400), 'peck', { call: 'bite', fx: 'chips' }).wait(500, 'idle')
    // flutters down after the crumbs and picks them out of the grass
    const gx = fx - 4
    const gy = FENCE.base + 6
    s.xy(gx, gy, 700, 'glide', { ease: EASE.stop })
    for (let i = 0; i < 3; i++) s.xy(gx + (i - 1) * 6, gy + (i % 2) * 2, 300, 'idle', { hop: 3 }).wait(r.range(600, 900), 'peck')
    // back up for the last bite, then sings from the post
    s.xy(fx - 8, fy, 600, 'fly', { ease: EASE.stop }).wait(1100, 'peck', { call: 'bite' })
    s.xy(FENCE.postL[0], FENCE.postL[1], 600, 'fly', { ease: EASE.stop }).wait(r.range(1800, 2300), 'sing', { fx: f.special ? 'hearts' : 'heart' })
    return s.xy(offEdge(c, -1, 50), r.range(280, 340), 1500, 'fly', { ease: EASE.start }).end()
  },
})

// ---------- dried crickets ----------

const lizardCrickets = feeder({
  k: 2.3,
  hit: [-12, -6, 28, 8],
  head: [14, -4],
  draw: (a) => (
    <g>
      <Lizard s={a.s} ink={a.ink} />
      {a.pose === 'flick' && <path d="M16,-2 L21,-1.4" stroke={a.s('#e98a9a')} strokeWidth={0.7} strokeLinecap="round" className="fd-tongue" />}
    </g>
  ),
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir, 30), fy + 4], undefined, 'crawl')
    const stand = fx - dir * 20
    // darts, freezes, darts again
    s.xy(stand - dir * 70, fy + 2, 700, 'crawl', { ease: EASE.dart }).wait(r.range(800, 1200), 'idle')
    s.xy(stand - dir * 30, fy, 500, 'crawl', { ease: EASE.dart }).wait(700, 'nod').xy(stand, fy, 400, 'crawl', { ease: EASE.dart })
    // snaps them up one at a time, a head bob after each
    for (let i = 0; i < 3; i++) s.wait(r.range(900, 1300), 'idle').wait(350, 'flick', { call: 'bite', fx: 'gulp' }).wait(700, 'nod')
    // basks flat in the warm sun, then shows off with push-ups
    s.wait(r.range(2500, 3200), 'idle', { sy: 0.85 }).wait(1600, 'pushup', { sy: 1 }).wait(800, 'idle', { fx: f.special ? 'hearts' : 'heart' })
    if (f.special) s.wait(1400, 'pushup')
    return s.xy(offEdge(c, -dir, 30), fy + 4, 900, 'crawl', { ease: EASE.dart, alpha: 0 }).end()
  },
})

const hedgehogCrickets = feeder({
  k: 0.9,
  hit: [-20, -26, 48, 28],
  head: [22, -14],
  shadow: 16,
  vars: { ['--walk' as string]: '.26s' },
  draw: (a) => <Hedgehog s={a.s} ink={a.ink} pose={a.pose === 'pounce' ? 'walk' : a.pose} />,
  story: (r, c, f) => {
    const [fx, fy] = f.at
    const dir = -sideOf(c, fx)
    const s = story([offEdge(c, dir), onPath(offEdge(c, dir))], onPath, 'walk')
    // goes round in a sniffing circle, hunting
    s.go(fx - dir * 60, 34).wait(900, 'sniff')
    s.xy(fx - dir * 40, fy + 6, 900, 'walk').wait(600, 'sniff').xy(fx - dir * 20, fy - 4, 900, 'walk').wait(600, 'look')
    // a little pounce at each cricket and a loud crunch
    for (let i = 0; i < 3; i++) {
      s.xy(fx - dir * (14 - i * 6), fy - 1, 260, 'pounce', { ease: EASE.dart, hop: 4 })
      s.wait(r.range(1300, 1700), 'eat', { call: 'bite', fx: 'chips' }).wait(600, 'sniff')
    }
    s.wait(1100, 'look', { fx: 'heart' })
    if (f.special) s.wait(400, 'curl').wait(900, 'ball', { fx: 'hearts' }).wait(500, 'sniff')
    return s.xy(s.x, onPath(s.x), 500, 'walk').go(offEdge(c, -dir), 40).end()
  },
})

const one = (s: Spot) => () => s

/** Stories for (species, food) pairs: `${species}|${food}`. */
export const MORE_FEEDS: Record<string, FeedDef> = {
  'bluebird|food-berries': { layer: 'front', spot: one('fence'), Comp: bluebirdBerries, tale: 'Tosses each berry up, catches it and gulps it whole, then wipes its purple beak.' },
  'mouse|food-berries': { layer: 'front', spot: one('ground'), Comp: mouseBerries, tale: 'Rolls a berry bigger than its head through the grass, then sits up and nibbles it round.' },
  'squirrel|food-sunflower': { layer: 'front', spot: one('ground'), Comp: squirrelSunflower, tale: 'Climbs the stick and hangs upside down from the flower, picking out the seeds.' },
  'chipmunk|food-sunflower': { layer: 'front', spot: one('ground'), Comp: chipmunkSunflower, tale: 'Stretches on tiptoe for the seeds until its cheeks are so full it can only waddle home.' },
  'rabbit|food-clover': { layer: 'front', spot: one('path'), Comp: rabbitClover, tale: 'Munches the clover flowers, then flops right over onto its side, happy and sleepy.' },
  'tortoise|food-clover': { layer: 'front', spot: one('ground'), Comp: tortoiseClover, tale: 'Pulls off the clover flowers one at a time, then tucks in to bask in the sun.' },
  'duck|food-peas': { layer: 'pond', spot: one('pond'), Comp: duckPeas, tale: 'Half-runs over the water for the peas, chases one that drifts, then a big wing stretch.' },
  'swan|food-peas': { layer: 'pond', spot: one('pond'), Comp: swanPeas, tale: 'Sweeps its beak along the water for the peas, then tucks its head under its wing to doze.' },
  'deer|food-pumpkin': { layer: 'pond', spot: one('bank'), Comp: deerPumpkin, tale: 'Noses a chunk along to see what it is, eats it all, then springs up on all four legs.' },
  'squirrel|food-pumpkin': { layer: 'front', spot: one('path'), Comp: squirrelPumpkin, tale: 'Turns a chunk round in its paws, gets a sticky orange face and washes it clean.' },
  'woodpecker|food-seedcake': { layer: 'front', spot: one('post'), Comp: woodpeckerCake, tale: 'Clings to the side of the cake and hammers crumbs loose, shuffling round between bursts.' },
  'robin|food-seedcake': { layer: 'front', spot: one('post'), Comp: robinCake, tale: 'Leans down from the rail to peck, then flutters down for the crumbs that fall.' },
  'lizard|food-crickets': { layer: 'front', spot: one('ground'), Comp: lizardCrickets, tale: 'Darts and freezes, snaps up each cricket, then basks flat and does push-ups.' },
  'hedgehog|food-crickets': { layer: 'front', spot: one('path'), Comp: hedgehogCrickets, tale: 'Hunts in a sniffing circle and pounces on each cricket with a loud crunch.' },
}
