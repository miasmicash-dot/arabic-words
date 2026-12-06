// The animated illustrated garden. Layers: a GPU sky (canvas), then SVG sky details, scenery, living things,
// foreground, and a paper texture on top. The camera zoom is applied inside each SVG so everything stays crisp.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { SceneId } from './ids'
import type { ForestTree, GardenSceneProps, GrowthStage } from '../types'
import { playOwlNow, useGardenAudio } from '../audio'
import { mix, rng } from './ink'
import { nightness, palette } from './palette'
import { celestial, Front, H, Land, LINES, moonPhase, Paper, PLANT_BASE, Sky, W, yAt } from './Landscape'
import { GroundTuft, Plant, swayClass } from './Plant'
import { FrontTraces, Ground } from './Ground'
import { dayOfYear, pureSeason, roundMix, seasonAt, windStrength, type EnvDevOptions } from './season'
import { useWeatherTraces } from './traces'
import { useRealConditions } from '../realWeather'
import SkyShader, { webglAvailable, type SkyUniforms } from './SkyShader'
import Pond from './Pond'
import Precip from './Precip'
import { Clover, Critters, EggEffects, type EggFx } from './Critters'
import { celebrate } from '../../confetti'
import { Burrow, Nest, NutSprouts } from './Eggs'
import { ageDays, auroraNight, loadEggs, saveEggs, type EggMemory } from './eggMemory'
import { BlowingLeaves, Dust, Grove, Mist, Swirls, Watering } from './Creatures'
import { caps, totalCap, useDirector, WANT_TTL, type Env, type FeedInfo, type Visit } from './director'
import { CAST, Cast, modeOf, stillVisits } from './cast'
import type { Ctx, FeedArg, Layer } from './kit'
import { ECONOMY } from '../../flags'
import { levelsOf, useAffinities, useOwned, usePlots } from '../economyStore'
import { boostFor } from '../affinity'
import { FoodArt, placeFood, PORTIONS, SPOT_LAYER, SPOT_SCALE, type Spot } from './feeding'
import { canEatNow, eatersOf, feedDef } from './feeds'
import { HOME_OF } from './lives-here'
import { Pieces, pieceSpots } from './Pieces'
import { SpecialTrees } from './Trees'
import './garden.css'

/** Food she put out, lying in the garden until it is eaten (or nobody came). */
interface Drop {
  id: number
  food: string
  sp: string
  at: [number, number]
  spot: Spot
  left: number
  special: boolean
  t: number
}

const VB = `0 0 ${W} ${H}`
const ZOOM = [1, 1.35, 1.32, 1.28, 1.24, 1.2, 1.16, 1.12, 1.08, 1.04, 1, 1]
/** young plants are drawn a little larger than life so they read well on a phone */
const PLANT_SCALE = [1, 1.7, 1.6, 1.45, 1.35, 1.3, 1.2, 1.1, 1, 1, 1, 1]
const EGGS_KEY = 'garden-eggs-v1'

function useDocumentVisible() {
  const [v, setV] = useState(() => typeof document === 'undefined' || !document.hidden)
  useEffect(() => {
    const on = () => setV(!document.hidden)
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return v
}

function useReducedMotion() {
  const [r, setR] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setR(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

function hashNum(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Stage, scale and base position for a neighbour tree in the forest. */
function neighbour(t: ForestTree) {
  // young neighbours pass through every stage of the main plant: sprout, stem, leaves, blossom, fruit
  const steps = [0.06, 0.12, 0.2, 0.28, 0.38, 0.5, 0.62, 0.8]
  const i = steps.findIndex((g) => t.growth < g)
  const stage = (i < 0 ? 10 : i + 2) as GrowthStage
  const x = t.x * W
  const y = yAt(LINES.mid, x) + 4 + (yAt(LINES.near, x) + 26 - (yAt(LINES.mid, x) + 4)) * t.depth
  const depthScale = 0.32 + 0.45 * t.depth
  const scale = depthScale * (stage >= 9 ? 0.55 + 0.45 * t.growth : 0.85)
  return { stage, x, y, scale, seed: hashNum(t.id) % 1000 }
}

/** Default wind (km/h) for each sky when the real wind is not known. */
const SKY_WIND = { clear: 6, cloudy: 11, rain: 18, snow: 10, windy: 40 }

export default function GardenScene({ stage, health, dead, weather: condition, sky = 'clear', timeOfDay, trees, muted, waterPulse, onTap, dev, world, feed, onFeed, onFoodOut }: GardenSceneProps & { world?: EnvDevOptions }) {
  const hour = Math.round(timeOfDay * 20) / 20
  // What the sky looks like comes from the real weather; health (studying) alone decides how alive the garden is.
  // A long break from studying still dries the ground out, unless it is actually raining or snowing.
  const wet = sky === 'rain' || sky === 'snow'
  const weather = condition === 'drought' && !wet ? 'drought' : sky === 'clear' ? 'sunny' : wet ? 'overcast' : 'partly-cloudy'
  // how alive the garden is: a neglected garden turns grey, gathers clouds and the animals stay away
  const vital = dead ? 0 : Math.max(0, Math.min(1, health))
  const gloom = Math.round(Math.max(0, Math.min(1, (0.92 - vital) / 0.92)) * 20) / 20
  const sid = 'gs' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const box = useRef<HTMLDivElement>(null)
  const visible = useDocumentVisible()
  const reduced = useReducedMotion()
  // ---------- the living environment: season, wind, and the traces weather leaves ----------
  const real = useRealConditions()
  const seasonDate = world?.date ?? dev?.today
  const south = world?.hemisphere ? world.hemisphere === 'south' : !!real?.south
  const seasonKey = world?.season ?? `${seasonDate ?? localKey(new Date())}|${south}`
  const season = useMemo(
    () => (world?.season ? pureSeason(world.season) : roundMix(seasonAt(dayOfYear(seasonDate ? new Date(`${seasonDate}T12:00`) : new Date()), south))),
    [seasonKey], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const traces = useWeatherTraces(sky, real?.temp, nightness(hour) < 0.5, visible, dev ? 'garden-traces-playground' : undefined)
  const snowCover = Math.round((world?.snow ?? traces.snow) * 20) / 20
  const wetness = Math.round((world?.wetness ?? traces.wet) * 20) / 20
  const wind = Math.round(windStrength(world?.wind ?? Math.max(real?.wind ?? 0, SKY_WIND[sky])) * 20) / 20
  const pal = useMemo(
    () => palette(hour, weather, gloom, { season, snow: snowCover, wet: wetness }),
    [hour, weather, gloom, season, snowCover, wetness],
  )
  const night = pal.night
  const day = night < 0.5
  const clear = weather === 'sunny' || weather === 'partly-cloudy'
  const sunnyDay = weather === 'sunny' && day
  const nightLife = night > 0.6 && clear && vital > 0.3
  const { sun, moon } = celestial(hour)
  useGardenAudio({ muted, weather, sky, night, visible, wind, winter: season.winter })

  // ---------- day-to-day stories ----------
  const today = dev?.today ?? localKey(new Date())
  const eggsKey = dev?.eggsKey ?? EGGS_KEY
  const [eggs, setEggs] = useState<EggMemory>(() => loadEggs(eggsKey))
  useEffect(() => setEggs(loadEggs(eggsKey)), [eggsKey, dev?.eggsVersion])
  const updateEggs = (f: (m: EggMemory) => EggMemory) =>
    setEggs((m) => {
      const n = f(m)
      saveEggs(eggsKey, n)
      return n
    })
  useEffect(() => {
    if (stage >= 9 && !dead && !eggs.nestStart) updateEggs((m) => ({ ...m, nestStart: today }))
    if (sunnyDay && !eggs.burrowStart) updateEggs((m) => ({ ...m, burrowStart: today }))
  }, [stage, dead, sunnyDay, today, eggs.nestStart, eggs.burrowStart]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- wildlife: the director decides who visits, so the garden is never crowded ----------
  // (see director.ts: a few slots, quiet gaps, species rotate; health decides how lively it is)
  const mode = modeOf(night)
  const squirrelDue = clear && eggs.squirrelDay !== today
  // the points economy: pieces she owns, how fond each species is, her special trees
  const owned = useOwned()
  const affs = useAffinities()
  const plots = usePlots()
  const levels = useMemo(() => {
    if (!ECONOMY) return {} as Record<string, number>
    const l = levelsOf(affs, today)
    if (plots.some((p) => p.tree === 'tree-palm' && p.growth >= 4)) l._palm = 1
    return l
  }, [affs, plots, today])
  const pieces = ECONOMY ? owned.pieces : []
  const has: Record<string, boolean> = {}
  for (const p of pieces) has[p] = true
  for (const [sp, key] of Object.entries(HOME_OF)) if ((levels[sp] ?? 0) >= 5) has[`home:${sp}`] = has[key] = true
  const boost: Record<string, number> = {}
  for (const [sp, l] of Object.entries(levels)) if (l > 0) boost[sp] = boostFor(l)
  if (squirrelDue) boost.squirrel = 4 * (boost.squirrel ?? 1)
  const env: Env = { life: vital, mode, wet, grey: weather === 'overcast' || sky === 'cloudy', pond: weather !== 'drought', stage, nightLife, boost, has }

  // ---------- food she put out (the 🧺): one animal that likes it comes next in its slot ----------
  const [foods, setFoods] = useState<Drop[]>([])
  const [want, setWant] = useState<{ sp: string; id: number; feed: FeedInfo }>()
  const [feedForce, setFeedForce] = useState<{ sp: string; id: number; feed: FeedInfo }>()
  const sceneCtx = useRef<Ctx | null>(null)
  const putOut = (sp: string, food: string, id: number, special: boolean) => {
    const def = feedDef(sp, food)
    if (!def || !sceneCtx.current) return null
    const { at, spot } = placeFood(def.spot(food), sceneCtx.current, rng(id))
    setFoods((fs) => [...fs.filter((f) => f.left > 0), { id, food, sp, at, spot, left: PORTIONS, special, t: Date.now() }])
    return { food, drop: id }
  }
  useEffect(() => {
    if (!feed || !ECONOMY) return
    const eaters = eatersOf(feed.food).filter((sp) => CAST[sp] && canEatNow(sp, feed.food, env.pond))
    if (!eaters.length) return
    // someone who has not eaten this food yet comes first, so new animations unlock
    const fresh = eaters.filter((sp) => !affs[sp]?.seen.includes(feed.food))
    const pool = fresh.length ? fresh : eaters
    const sp = pool[Math.floor(Math.random() * pool.length)]
    const info = putOut(sp, feed.food, feed.id, (levels[sp] ?? 0) >= 5)
    if (!info) return
    setWant({ sp, id: feed.id, feed: info })
    onFeed?.(sp, feed.food)
  }, [feed?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dev?.feed) return
    const info = putOut(dev.feed.sp, dev.feed.food, dev.feed.id, !!dev.feed.special)
    if (info) setFeedForce({ sp: dev.feed.sp, id: dev.feed.id, feed: info })
  }, [dev?.feed?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const forced = [dev?.story, dev?.squirrel ? { sp: 'squirrel', id: dev.squirrel } : undefined, feedForce].filter(Boolean).sort((a, b) => b!.id - a!.id)[0]
  const director = useDirector(env, CAST, { on: visible && !reduced, auto: !dev?.quiet, force: forced, want })
  const onStage = useRef<Visit[]>([])
  onStage.current = director.state.visits
  // food nobody came for is cleared away after a while; under reduced motion nobody comes, so it goes sooner
  useEffect(() => {
    if (!foods.length) return
    const t = setInterval(() => {
      const now = Date.now()
      const eating = new Set(onStage.current.map((v) => v.feed?.drop))
      setFoods((fs) => {
        const keep = fs.filter((f) => f.left > 0 && (eating.has(f.id) || now - f.t < (reduced ? 12000 : WANT_TTL + 5000)))
        return keep.length === fs.length ? fs : keep
      })
    }, 3000)
    return () => clearInterval(t)
  }, [foods.length, reduced])
  const portions = foods.reduce((a, f) => a + Math.max(0, f.left), 0)
  useEffect(() => onFoodOut?.(portions), [portions]) // eslint-disable-line react-hooks/exhaustive-deps
  const visitDone = (id: number) => {
    const v = onStage.current.find((x) => x.id === id)
    if (v?.feed) {
      const drop = v.feed.drop
      setFoods((fs) => fs.filter((f) => f.id !== drop))
    }
    director.done(id)
  }
  const onFood = (drop: number) => setFoods((fs) => fs.map((f) => (f.id === drop ? { ...f, left: f.left - 1 } : f)))
  const feedOf = (v: Visit): FeedArg | null => {
    const f = v.feed && foods.find((d) => d.id === v.feed!.drop)
    return f ? { food: f.food, at: f.at, special: f.special } : null
  }
  const foodIn = (layer: Layer) =>
    foods
      .filter((f) => SPOT_LAYER[f.spot] === layer && f.left > 0)
      .map((f) => (
        <g key={f.id} transform={`translate(${f.at[0].toFixed(1)},${f.at[1].toFixed(1)}) scale(${SPOT_SCALE[f.spot]})`}>
          <g className="fd-drop-in"><FoodArt food={f.food} left={f.left} pal={pal} onWaterTop={f.spot === 'pond'} /></g>
        </g>
      ))
  const stillCast = useMemo(() => stillVisits(env, today), [reduced, mode, vital > 0.35, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const visits = reduced ? (vital >= 0.35 ? stillCast : []) : director.state.visits
  useEffect(() => {
    dev?.onDirector?.({ visits: director.state.visits, quiet: director.state.quiet, caps: caps(vital, mode), total: totalCap(vital), mode, life: vital })
  }, [director.state, vital, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  // fallen apples under a full-grown tree; the horse eats them and more fall later
  const [apples, setApples] = useState(5)
  useEffect(() => {
    if (apples >= 5) return
    const t = setTimeout(() => setApples(5), 40000)
    return () => clearTimeout(t)
  }, [apples])

  // ---------- hidden secrets ----------
  // tap Nova for hearts; tap the farmer's hat three times for a shower of hay; tap the plant seven times quickly for a
  // rainbow; find the four-leaf clover in the long grass. A rainbow also appears when real rain clears in the day.
  const [eggFx, setEggFx] = useState<EggFx | null>(null)
  const taps = useRef<Record<string, number[]>>({})
  const [clover, setClover] = useState(() => {
    try { return localStorage.getItem('garden-clover') === '1' } catch { return false }
  })
  const onEgg = (name: string) => {
    const t = Date.now()
    const list = (taps.current[name] = [...(taps.current[name] ?? []).filter((x) => t - x < 4000), t])
    if (name === 'nova') setEggFx({ kind: 'hearts', id: t })
    if (name === 'hat' && list.length >= 3) {
      taps.current.hat = []
      setEggFx({ kind: 'hay', id: t })
    }
    if (name === 'plant' && list.length >= 7) {
      taps.current.plant = []
      setEggFx({ kind: 'rainbow', id: t })
    }
    if (name === 'clover') {
      setEggFx({ kind: 'clover', id: t })
      celebrate('big')
      if (!clover) {
        setClover(true)
        try { localStorage.setItem('garden-clover', '1') } catch { /* ignore */ }
      }
    }
  }
  const lastSky = useRef(sky)
  useEffect(() => {
    if (lastSky.current === 'rain' && (sky === 'clear' || sky === 'cloudy') && day) setEggFx({ kind: 'rainbow', id: Date.now() })
    lastSky.current = sky
  }, [sky, day])
  useEffect(() => {
    if (dev?.egg) setEggFx(dev.egg)
  }, [dev?.egg])
  useEffect(() => {
    if (!eggFx) return
    const t = setTimeout(() => setEggFx(null), eggFx.kind === 'rainbow' ? 10500 : 2600)
    return () => clearTimeout(t)
  }, [eggFx])

  // ---------- watering ----------
  const [watering, setWatering] = useState(0)
  useEffect(() => {
    if (!waterPulse) return
    setWatering(waterPulse)
    const t = setTimeout(() => setWatering(0), 6400)
    return () => clearTimeout(t)
  }, [waterPulse])

  // ---------- GPU sky ----------
  const [gpu, setGpu] = useState(() => typeof document !== 'undefined' && webglAvailable())
  const shader = gpu && dev?.shader !== false
  const occlusion = useRef(0)
  useEffect(() => {
    if (dev?.occlusion !== undefined) {
      occlusion.current = dev.occlusion
      return
    }
    if (!shader || !sun || !visible) {
      occlusion.current = 0
      return
    }
    // how much of the sun is hidden by clouds right now: the light shafts grow when a cloud passes
    const t = setInterval(() => {
      const el = box.current
      const s = el?.querySelector('[data-sun]')?.getBoundingClientRect()
      if (!el || !s || !s.width) return
      let covered = 0
      el.querySelectorAll('.gs-cloudbody').forEach((c) => {
        const r = c.getBoundingClientRect()
        const w = Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left))
        const h = Math.max(0, Math.min(r.bottom - r.height * 0.1, s.bottom) - Math.max(r.top + r.height * 0.25, s.top))
        covered += (w * h) / (s.width * s.height)
      })
      occlusion.current = Math.min(1, covered)
    }, 250)
    return () => clearInterval(t)
  }, [shader, sun?.x === undefined, visible, dev?.occlusion]) // eslint-disable-line react-hooks/exhaustive-deps

  const phase = dev?.moonPhase ?? moonPhase(new Date())
  const illum = (1 - Math.cos(2 * Math.PI * phase)) / 2
  const auroraWanted = dev?.aurora === 'on' || (dev?.aurora !== 'off' && auroraNight(today) && clear)
  const uniforms: SkyUniforms = {
    top: pal.sky.top,
    mid: pal.sky.mid,
    bottom: pal.sky.bottom,
    glow: pal.sky.glow,
    night,
    overcast: Math.max(weather === 'overcast' ? 1 : weather === 'partly-cloudy' ? 0.25 : 0, gloom * 0.85),
    drought: weather === 'drought' ? 1 : 0,
    sun,
    sunVis: (weather === 'overcast' ? 0.2 : 1 - night * 0.6) * (1 - gloom * 0.6),
    moon,
    moonLight: night * (0.35 + 0.65 * illum) * (weather === 'overcast' ? 0.35 : 1),
    aurora: auroraWanted && vital > 0.5 ? (weather === 'sunny' ? 1 : 0.65) * Math.max(0, night * 1.4 - 0.4) : 0,
    meteors: clear && !reduced ? 1 : 0,
    starVis: weather === 'overcast' ? 0.1 : weather === 'partly-cloudy' ? 0.75 : weather === 'drought' ? 0.9 : 1,
    wind,
    // warm glow along the horizon around sunrise and sunset (and the afterglow once the sun has gone)
    dusk: Math.max(0, 1 - Math.abs(hour - 6.1) / 1.2, 1 - Math.abs(hour - 19.2) / 1.2) * (weather === 'overcast' ? 0.25 : 1) * (1 - gloom * 0.7),
    wisps: clear ? 0.35 + 0.35 * season.autumn + 0.3 * season.winter : 0,
  }

  // ---------- layout numbers ----------
  const isTree = stage >= 9
  const plantHeight = [0, 30, 50, 100, 140, 160, 200, 230, 260, 320, 400, 400][stage] * PLANT_SCALE[stage]
  const windy = sky === 'windy' || sky === 'rain' || weather === 'drought' || wind >= 0.45
  const swirlCount = { sunny: 2, 'partly-cloudy': 3, overcast: 6, drought: 3 }[weather] - (night > 0.5 ? 1 : 0)
  // a young tree in blossom sheds pink petals on the breeze instead of leaves
  // (a grown tree blossoms too in spring)
  const petals = (stage === 9 || (isTree && season.spring > 0.5)) && health > 0.75 && !dead && season.winter < 0.55
  const autumnLeaves = season.autumn > 0.45 && health > 0.3
  const leafColors = petals
    ? ['#fbd9e3', '#f6c3d3', '#fff4f6']
    : autumnLeaves
      ? ['#e0892f', '#c4512a', '#efc04a']
      : health > 0.6
      ? ['#7fbf55', '#a6d06a', '#5f9e45']
      : health > 0.3
        ? ['#d9c050', '#c9a84a', '#a6b04a']
        : ['#b5824a', '#9a6a3a', '#c99a5a']
  // more leaves fly in autumn and in a strong wind; a bare winter tree has none left to lose
  const leafCount =
    dead || stage < 7 || (season.winter > 0.6 && !petals)
      ? 0
      : Math.min(10, { sunny: 2, 'partly-cloudy': 3, overcast: 6, drought: 5 }[weather] + (health < 0.6 ? 2 : 0) + (petals ? 3 : 0) + (autumnLeaves ? 3 : 0) + Math.round(wind * 3))
  // morning mist is thickest in autumn and winter and after rain; a strong wind blows it away
  const mistMorning = (hour > 4.8 && hour < 9 ? 1 - Math.abs(hour - 6.6) / 2.4 : 0) * (0.5 + 0.5 * Math.max(season.autumn, season.winter, wetness))
  const mistOpacity = Math.max(mistMorning, weather === 'overcast' ? 0.6 : 0, night * 0.35) * (1 - Math.max(0, wind - 0.5))
  const nb = trees.map((t) => ({ t, ...neighbour(t) })).sort((a, b) => a.y - b.y)
  const behind = nb.filter((n) => n.y <= PLANT_BASE[1])
  const infront = nb.filter((n) => n.y > PLANT_BASE[1])
  const crownY = PLANT_BASE[1] - (isTree ? (stage >= 10 ? 330 : 230) : plantHeight * 0.8)
  const nestAge = ageDays(eggs.nestStart, today)
  const burrowAge = ageDays(eggs.burrowStart, today)
  const ctx: Ctx = {
    pal,
    plant: { x: PLANT_BASE[0], y: PLANT_BASE[1], h: dead ? 0 : plantHeight, tree: isTree && !dead },
    view: { x0: PLANT_BASE[0] - PLANT_BASE[0] / ZOOM[stage], x1: PLANT_BASE[0] + (W - PLANT_BASE[0]) / ZOOM[stage] },
    burrow: burrowAge >= 0,
    stage,
    still: reduced,
    daily: squirrelDue || dev?.squirrel ? { today, memory: eggs, onBury: (x) => updateEggs((m) => (m.nuts.some((n) => n.day === today) ? { ...m, squirrelDay: today } : { ...m, nuts: [...m.nuts, { x, day: today }].slice(-8), squirrelDay: today })) } : null,
    call: (name) => {
      if (name === 'hoot') playOwlNow()
      if (name === 'apple') setApples((a) => Math.max(0, a - 1))
    },
    pieces: ECONOMY ? pieceSpots(new Set(pieces)) : undefined,
    nova: ECONOMY ? owned.nova : undefined,
  }
  sceneCtx.current = ctx
  const castProps = { onDone: visitDone, levels, feedOf, onFood }
  const skyCtx: Ctx = { ...ctx, view: { x0: 0, x1: W } }
  const cam = { transform: `scale(${ZOOM[stage]})`, transformOrigin: `${PLANT_BASE[0]}px ${PLANT_BASE[1]}px` }

  const renderNb = (n: (typeof nb)[number]) => (
    <g key={n.t.id} transform={`translate(${n.x.toFixed(1)},${n.y.toFixed(1)}) scale(${n.scale.toFixed(3)})`}>
      <Plant stage={n.stage} health={Math.max(health, 0.3)} dead={false} pal={pal} seed={n.seed} uid={`${sid}nb${n.t.id}`} wind={wind} />
    </g>
  )

  return (
    <SceneId.Provider value={sid}>
      <div ref={box} className={`gs${visible ? '' : ' gs-paused'}`} onClick={onTap} role="img" aria-label={`Your garden: stage ${stage} of 11, ${sky}`}
        data-gloom={gloom}>
        {shader && <SkyShader uniforms={uniforms} occlusion={occlusion} running={visible && !reduced} onFail={() => setGpu(false)} />}
        {/* sky details: sun, moon, clouds, birds */}
        <svg viewBox={VB} preserveAspectRatio="xMidYMid slice" className="gs-layer">
          <Sky pal={pal} shader={shader} phase={phase} wind={wind}>
            <Cast layer="sky" visits={visits} ctx={skyCtx} {...castProps} />
          </Sky>
        </svg>
        {/* scenery */}
        <svg viewBox={VB} preserveAspectRatio="xMidYMid slice" className="gs-layer">
          <g className="gs-camg" style={cam}>
            <Land pal={pal} />
            <Ground
              pal={pal}
              sun={sun}
              moon={moon}
              moonLight={illum}
              plant={{ h: dead && !isTree ? 0 : plantHeight, crown: isTree ? (stage >= 10 ? 150 : 95) : stage >= 6 ? 30 : 0 }}
              wind={wind}
              raining={sky === 'rain'}
              reduced={reduced}
              petals={petals && isTree ? 0.8 : 0}
            />
          </g>
        </svg>
        {/* living things */}
        <svg viewBox={VB} preserveAspectRatio="xMidYMid slice" className="gs-layer">
          <g className="gs-camg" style={cam}>
            {mistOpacity > 0.02 && <Mist color={mix(pal.sky.bottom, '#ffffff', 0.5)} opacity={Math.min(0.8, mistOpacity)} />}
            <Grove pal={pal} />
            {foodIn('far')}
            <Cast layer="far" visits={visits} ctx={ctx} {...castProps} />
            {ECONOMY && plots.length > 0 && <SpecialTrees plots={plots} pal={pal} uid={`${sid}pl`} wind={wind} reduced={reduced} />}
            {behind.map(renderNb)}
            {weather !== 'drought' && (
              <Pond pal={pal} sunX={sun ? sun.x : null} moonX={moon ? moon.x : null} night={night} frogOK={!reduced && vital > 0.3} dragonfly={false} rain={sky === 'rain' && !reduced} wind={wind} />
            )}
            {pieces.length > 0 && <Pieces pal={pal} owned={pieces} layer="pond" />}
            {foodIn('pond')}
            <Cast layer="pond" visits={visits} ctx={ctx} {...castProps} />
            <NutSprouts pal={pal} memory={eggs} today={today} />
            {burrowAge >= 0 && <Burrow pal={pal} age={burrowAge} />}
            <g transform={`translate(${PLANT_BASE[0]},${PLANT_BASE[1]})`}>
              <g className="gs-t" style={{ transform: `scale(${PLANT_SCALE[stage]})` }}>
                <g key={watering || 'still'} className={watering ? 'gs-bounce gs-tap' : 'gs-tap'} onClick={() => onEgg('plant')}>
                  <Plant stage={stage} health={health} dead={dead} pal={pal} seed={7} uid={`${sid}main`} windy={windy} wind={wind} />
                </g>
                {isTree && !dead && health > 0.3 && nestAge >= 0 && (
                  <g className={swayClass(wind)}>
                    <g transform={stage >= 10 ? 'translate(22,-130) scale(1.35)' : 'translate(12,-100) scale(1.1)'}>
                      <Nest pal={pal} age={nestAge} daytime={day} sunny={weather === 'sunny'} />
                    </g>
                  </g>
                )}
                {stage > 1 && <GroundTuft pal={pal} w={isTree ? 60 : 26} seed={3} />}
              </g>
              {watering > 0 && <Watering key={watering} height={plantHeight} />}
            </g>
            {infront.map(renderNb)}
            <Critters pal={pal} apples={stage >= 10 && !dead && season.spring <= 0.5 && season.winter <= 0.55 ? apples : 0} onEgg={onEgg} />
            {pieces.length > 0 && <Pieces pal={pal} owned={pieces} layer="front" />}
            {foodIn('front')}
            <Cast layer="front" visits={visits} ctx={ctx} {...castProps} />
            {leafCount > 0 && !reduced && (
              <BlowingLeaves x={PLANT_BASE[0]} y={crownY} spread={isTree ? 120 : 50} colors={leafColors.map(pal.shade)} count={leafCount} ink={pal.c.ink} />
            )}
            {!reduced && <EggEffects fx={eggFx} />}
            {weather === 'drought' && !reduced && <Dust />}
            {!reduced && <Swirls count={Math.max(0, swirlCount)} ink={pal.c.ink} />}
          </g>
        </svg>
        {/* foreground grass and flowers */}
        <svg viewBox={VB} preserveAspectRatio="xMidYMid slice" className="gs-layer">
          <g className="gs-camg" style={cam}>
            <Front pal={pal} wind={wind} />
            <FrontTraces pal={pal} reduced={reduced} />
            {vital > 0.3 && <Clover found={clover} onTap={() => onEgg('clover')} />}
          </g>
        </svg>
        {/* real weather: rain, snow, wind */}
        {(wet || sky === 'windy' || wind >= 0.6) && !reduced && (
          <Precip
            rain={sky === 'rain' ? 1 : 0}
            snow={sky === 'snow' ? 1 : 0}
            wind={sky === 'windy' || wind >= 0.6 ? Math.min(1, 0.4 + wind * 0.7) : sky === 'rain' ? 0.3 : 0}
            slant={wind}
            night={night}
            running={visible}
          />
        )}
        {/* watercolour paper texture and night vignette */}
        <svg viewBox={VB} preserveAspectRatio="xMidYMid slice" className="gs-layer gs-paper" aria-hidden>
          <Paper />
        </svg>
        <div
          className="gs-vignette"
          style={{
            opacity: Math.max(night * 0.75, weather === 'overcast' ? 0.45 : 0, gloom * 0.55),
            background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 58%, rgba(6,10,30,.5) 100%)',
          }}
        />
      </div>
    </SceneId.Provider>
  )
}
