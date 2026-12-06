// Garden playground: try every stage, weather, time, sky effect and easter egg.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import GardenScene from '../garden/scene/GardenScene'
import { STAGE_NAMES } from '../garden/GardenPanel'
import { clearEggs, loadEggs } from '../garden/scene/eggMemory'
import type { DirectorSnapshot, ForestTree, GardenDevOptions, GardenSceneProps, GrowthStage, Weather } from '../garden/types'
import { applyMood, moodOf, restoreMood } from '../garden/theme'
import Whisper from '../garden/Whisper'
import { setPlayerName } from '../intro/player'
import { CAST, SPECIES } from '../garden/scene/cast'
import { SLOTS } from '../garden/scene/director'
import type { EnvDevOptions } from '../garden/scene/season'
import { celebrate } from '../confetti'
import { RATINGS } from './Review'
import { ECONOMY } from '../flags'
import { EXTRAS, FOODS, ITEM, PIECES, TREES } from '../shop/catalog'
import { grant, use, useInventory } from '../shop/inventory'
import { allFeeds } from '../garden/scene/feeds'
import { HOME_CAST } from '../garden/scene/lives-here'
import { PIECE_CAST } from '../garden/scene/pieces-cast'
import { dayKey, HOME_MARK, PLOT_IDS, recordFeed, setLevel, setPlot, setSeen, useAffinities, usePlots } from '../garden/economyStore'
import { LEVEL_NAMES, levelNow } from '../garden/affinity'
import { growPlots, TREE_STAGES } from '../garden/grow'
import { PLOT_NAMES } from '../garden/FeedSheet'

const WEATHERS: Weather[] = ['sunny', 'partly-cloudy', 'overcast', 'drought']
const SLOT_NAMES: Record<string, string> = { walker: 'On the path', near: 'Small critters in front', pond: 'On the pond', sky: 'In the sky', far: 'Far away' }
const EGGS_KEY = 'garden-eggs-playground'
const TIMES: [string, number][] = [
  ['Dawn', 6.2],
  ['Morning', 8.5],
  ['Noon', 12],
  ['Golden', 17.6],
  ['Sunset', 18.7],
  ['Dusk', 19.6],
  ['Night', 22.5],
  ['Late night', 2],
]
const demoForest: ForestTree[] = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
  id: `d${i}`,
  x: i % 2 ? 0.06 + i * 0.04 : 0.74 + i * 0.035,
  growth: [1, 0.9, 0.6, 0.35, 0.2, 0.5, 0.1][i],
  depth: [0.2, 0.35, 0.5, 0.7, 0.9, 0.1, 0.6][i],
}))

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const ageOf = (from: string, to: string) => (from ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) : null)
const fmt = (t: number) => `${Math.floor(t)}:${String(Math.round((t % 1) * 60) % 60).padStart(2, '0')}`

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-4 space-y-3 text-sm">
      <div className="font-semibold">{title}</div>
      {children}
    </div>
  )
}

function Chips<T extends string | number>({ items, value, onPick, label }: { items: readonly T[]; value?: T; onPick: (v: T) => void; label?: (v: T) => string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((v) => (
        <button key={String(v)} className={`btn ${value === v ? '' : 'ghost'}`} style={{ padding: '8px 12px' }} onClick={() => onPick(v)}>
          {label ? label(v) : String(v)}
        </button>
      ))}
    </div>
  )
}

type Sky = 'clear' | 'cloudy' | 'rain' | 'snow' | 'windy'
const SKIES: Sky[] = ['clear', 'cloudy', 'rain', 'snow', 'windy']

export default function GardenPreview() {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '')
  const [stage, setStage] = useState<GrowthStage>((Number(q.get('stage')) || 10) as GrowthStage)
  const [health, setHealth] = useState(Number(q.get('health') ?? 1))
  const [dead, setDead] = useState(q.get('dead') === '1')
  const [weather, setWeather] = useState<Weather>((q.get('weather') as Weather) || 'sunny')
  const [sky, setSky] = useState<Sky>((q.get('sky') as Sky) || 'clear')
  const [time, setTime] = useState(Number(q.get('time') ?? new Date().getHours() + new Date().getMinutes() / 60))
  const [speed, setSpeed] = useState(0)
  const [muted, setMuted] = useState(true)
  const [pulse, setPulse] = useState(0)
  const [forest, setForest] = useState(Number(q.get('forest') ?? 0))
  const [aurora, setAurora] = useState<'auto' | 'on' | 'off'>((q.get('aurora') as 'on') || 'auto')
  const [phase, setPhase] = useState<number | null>(q.get('moon') ? Number(q.get('moon')) : null)
  const [shader, setShader] = useState(q.get('shader') !== '0')
  const [dayOffset, setDayOffset] = useState(0)
  const [story, setStory] = useState<GardenDevOptions['story']>()
  const [quiet, setQuiet] = useState(q.get('quiet') === '1')
  const [snap, setSnap] = useState<DirectorSnapshot | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const [squirrel, setSquirrel] = useState(0)
  const [eggsVersion, setEggsVersion] = useState(0)
  const [big, setBig] = useState(q.get('big') === '1')
  const [cover, setCover] = useState(q.get('cover') === '1')
  const [egg, setEgg] = useState<GardenDevOptions['egg']>()
  const [world, setWorld] = useState<EnvDevOptions>({})
  const [devFeed, setDevFeed] = useState<GardenDevOptions['feed']>()
  const [realFeed, setRealFeed] = useState<{ food: string; id: number }>()
  const [econNote, setEconNote] = useState('')
  const setW = (p: Partial<EnvDevOptions>) => setWorld((w) => ({ ...w, ...p }))

  // time-lapse: speed = game hours per real second
  useEffect(() => {
    if (!speed) return
    const t = setInterval(() => setTime((h) => (h + speed / 10) % 24), 100)
    return () => clearInterval(t)
  }, [speed])

  const today = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + dayOffset)
    return keyOf(d)
  }, [dayOffset])
  const eggs = useMemo(() => loadEggs(EGGS_KEY), [eggsVersion, today, squirrel]) // eslint-disable-line react-hooks/exhaustive-deps
  // refresh the story readout once the squirrel has had time to bury its nut
  useEffect(() => {
    if (!squirrel) return
    const t = setTimeout(() => setEggsVersion((v) => v + 1), 16000)
    return () => clearTimeout(t)
  }, [squirrel])

  const trees = useMemo<ForestTree[]>(() => {
    const out: ForestTree[] = []
    for (let i = 0; i < forest; i++) {
      const left = i % 2 === 1
      const k = ((i * 7919) % 100) / 100
      out.push({ id: `p${i}`, x: left ? 0.05 + k * 0.28 : 0.72 + k * 0.25, growth: Math.min(1, 0.1 + i * 0.12), depth: ((i * 37) % 10) / 10 })
    }
    return out
  }, [forest])

  const dev: GardenDevOptions = { aurora, shader, moonPhase: phase ?? undefined, today, eggsKey: EGGS_KEY, story, quiet, squirrel, eggsVersion, occlusion: cover ? 1 : undefined, egg, feed: devFeed }

  // preview the whole app's colours for this garden while the playground is open
  const [themeAll, setThemeAll] = useState(true)
  const mood = moodOf({ health, dead, weather })
  useEffect(() => {
    if (themeAll) applyMood(moodOf({ health, dead, weather }), false)
    else restoreMood()
  }, [themeAll, health, dead, weather])
  useEffect(() => () => restoreMood(), [])
  const [whisper, setWhisper] = useState(0)
  const [waiting, setWaiting] = useState(12)

  const gallery = q.get('gallery')
  if (gallery) {
    type SP = Partial<GardenSceneProps>
    const items: { label: string; p: SP }[] =
      gallery === 'stages'
        ? ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as GrowthStage[]).map((s) => ({ label: `stage ${s}`, p: { stage: s, trees: s === 11 ? demoForest : [] } }))
        : gallery === 'sky'
          ? SKIES.flatMap((k) => [11, 21.5].map((t) => ({ label: `${k} ${t}h`, p: { sky: k, timeOfDay: t } as SP })))
          : gallery === 'weather'
          ? WEATHERS.flatMap((w) => [11, 21.5].map((t) => ({ label: `${w} ${t}h`, p: { weather: w, timeOfDay: t } as SP })))
          : gallery === 'time'
            ? TIMES.map(([n, t]) => ({ label: n, p: { timeOfDay: t } as SP }))
            : [1, 0.6, 0.45, 0.3, 0.15, 0.02].map((h) => ({ label: `health ${h}`, p: { health: h } as SP })).concat([{ label: 'dead', p: { dead: true, health: 0 } }])
    return (
      <div className="grid grid-cols-2 gap-2">
        {items.map((it) => (
          <div key={it.label}>
            <GardenScene stage={stage} health={health} dead={dead} weather={weather} sky={sky} timeOfDay={time} trees={trees} muted waterPulse={0} dev={dev} {...it.p} />
            <div className="text-xs muted">{it.label}</div>
          </div>
        ))}
      </div>
    )
  }

  const scene = (
    <div className="relative">
      <GardenScene
        stage={stage}
        health={health}
        dead={dead}
        weather={weather}
        sky={sky}
        timeOfDay={time}
        trees={stage === 11 && !forest ? demoForest : trees}
        muted={muted}
        waterPulse={pulse}
        dev={{ ...dev, onDirector: setSnap }}
        world={world}
        onTap={() => setWhisper(Date.now())}
        feed={realFeed}
        onFeed={async (sp, food) => {
          const r = await recordFeed(sp, food, today)
          setEconNote(`${CAST[sp]?.icon ?? ''} ${sp} is coming for the ${ITEM[food]?.name.toLowerCase()}${r.unlocked ? ' (new animation unlocked)' : ''}${r.home ? ' (now lives here)' : ''}`)
        }}
      />
      <Whisper mood={mood.mood} waiting={waiting} replay={whisper} />
    </div>
  )

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Garden playground ✨</h1>
        <Link to="/settings" className="text-sm muted">
          ← Settings
        </Link>
      </div>
      {big ? (
        <div style={{ overflowX: 'auto', marginInline: -16 }}>
          <div style={{ width: 1500 }}>{scene}</div>
        </div>
      ) : (
        <div className="sticky top-0 z-10" style={{ background: 'var(--bg)', paddingBottom: 4 }}>
          {scene}
        </div>
      )}
      <p className="text-xs muted">Tap any animal that visits, the frog in the pond, or the owl at night. Sound starts after your first tap when it is on.</p>

      <Section title={`Growth · stage ${stage}: ${STAGE_NAMES[stage]}`}>
        <input type="range" min={1} max={11} value={stage} onChange={(e) => setStage(+e.target.value as GrowthStage)} className="w-full" />
        <label className="block">
          Health {Math.round(health * 100)}%
          <input type="range" min={0} max={1} step={0.01} value={health} onChange={(e) => setHealth(+e.target.value)} className="w-full" />
        </label>
        <label className="block">
          Forest neighbours {forest}
          <input type="range" min={0} max={12} value={forest} onChange={(e) => setForest(+e.target.value)} className="w-full" />
        </label>
        <div className="flex flex-wrap gap-2 items-center">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={dead} onChange={(e) => setDead(e.target.checked)} /> Withered
          </label>
          <button className="btn" onClick={() => setPulse((p) => p + 1)}>💧 Water</button>
        </div>
      </Section>

      <Section title="Study activity and real weather">
        <div className="text-xs muted">How well she has been studying. Only a long break (drought) changes the look: dry ground.</div>
        <Chips items={WEATHERS} value={weather} onPick={setWeather} />
        <div className="text-xs muted">Real local weather (looks only, from her location when allowed): GPU rain, snow and wind gusts. A rainbow appears when rain clears in the day.</div>
        <Chips items={SKIES} value={sky} onPick={setSky} />
      </Section>

      <Section title="Season, wind and ground">
        <div className="text-xs muted">Seasons follow the real date (flipped south of the equator). Wind follows the real wind speed. Rain leaves the ground wet; snow settles and melts.</div>
        <Chips items={['auto', 'spring', 'summer', 'autumn', 'winter'] as const} value={world.season ?? 'auto'} onPick={(v) => setW({ season: v === 'auto' ? undefined : v })} />
        <label className="flex items-center gap-2 text-sm">
          Date for season <input type="date" value={world.date ?? ''} onChange={(e) => setW({ date: e.target.value || undefined })} />
        </label>
        <Chips items={['auto', 'north', 'south'] as const} value={world.hemisphere ?? 'auto'} onPick={(v) => setW({ hemisphere: v === 'auto' ? undefined : v })} label={(v) => (v === 'auto' ? 'Hemisphere: auto' : v)} />
        {([['wind', 'Wind', 80, ' km/h'], ['wetness', 'Wet ground', 1, ''], ['snow', 'Snow cover', 1, '']] as const).map(([k, name, max, unit]) => (
          <label key={k} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={world[k] !== undefined} onChange={(e) => setW({ [k]: e.target.checked ? max / 2 : undefined })} />
            <span className="w-24">{name}</span>
            <input type="range" min={0} max={max} step={max / 40} disabled={world[k] === undefined} value={world[k] ?? 0} onChange={(e) => setW({ [k]: +e.target.value })} className="flex-1" />
            <span className="w-16 text-right muted">{world[k] === undefined ? 'auto' : `${Math.round((world[k] as number) * (max === 1 ? 100 : 1))}${max === 1 ? '%' : unit}`}</span>
          </label>
        ))}
      </Section>

      <Section title={`Time of day · ${fmt(time)}`}>
        <input type="range" min={0} max={23.99} step={0.05} value={time} onChange={(e) => setTime(+e.target.value)} className="w-full" />
        <Chips items={TIMES.map(([n]) => n)} onPick={(n) => setTime(TIMES.find(([m]) => m === n)![1])} />
        <div className="flex flex-wrap gap-2 items-center">
          <span className="muted">Time-lapse:</span>
          <Chips items={[0, 0.5, 2, 6]} value={speed} onPick={setSpeed} label={(v) => (v === 0 ? '⏸ Stop' : `▶ ${v}h/s`)} />
        </div>
      </Section>

      <Section title="Night sky">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="muted">Aurora:</span>
          <Chips items={['auto', 'on', 'off'] as const} value={aurora} onPick={setAurora} />
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={phase === null} onChange={(e) => setPhase(e.target.checked ? null : 0.5)} /> Real moon phase for today
        </label>
        {phase !== null && (
          <label className="block">
            Moon phase {phase < 0.03 || phase > 0.97 ? '(new)' : Math.abs(phase - 0.5) < 0.03 ? '(full)' : phase < 0.5 ? '(waxing)' : '(waning)'}
            <input type="range" min={0} max={1} step={0.01} value={phase} onChange={(e) => setPhase(+e.target.value)} className="w-full" />
          </label>
        )}
        <p className="text-xs muted">Shooting stars appear every half minute or so on clear nights.</p>
      </Section>

      <Section title={`Wildlife stories · ${snap?.visits.length ?? 0} on stage`}>
        <div className="text-xs muted">
          The director lets only a few visitors in at once ({snap ? `at most ${snap.total} now, ${snap.mode}, health ${Math.round(snap.life * 100)}%` : '…'}), each slot rests between visits, and species rotate. Every animal plays its own story and has its own tap reaction.
        </div>
        <ul className="text-xs space-y-1">
          {SLOTS.map((slot) => {
            const here = snap?.visits.filter((v) => v.slot === slot) ?? []
            const wait = snap ? Math.max(0, Math.round((snap.quiet[slot] - now) / 1000)) : 0
            return (
              <li key={slot}>
                <b>{SLOT_NAMES[slot]}</b> <span className="muted">(room for {snap?.caps[slot] ?? 0})</span>:{' '}
                {here.length
                  ? here.map((v) => `${CAST[v.sp]?.icon ?? ''} ${CAST[v.sp]?.name ?? v.sp} (${Math.round((now - v.at) / 1000)}s)`).join(', ')
                  : <span className="muted">{snap?.caps[slot] ? (wait ? `quiet for ${wait}s` : 'waiting for a visitor') : 'nobody at this health / time'}</span>}
              </li>
            )
          })}
        </ul>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} /> Only the animals I send (no automatic visitors)
        </label>
        {SLOTS.map((slot) => (
          <div key={slot} className="space-y-1">
            <div className="text-sm font-semibold pt-1">{SLOT_NAMES[slot]}</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(CAST)
                .filter(([, sp]) => sp.slot === slot)
                .map(([id, sp]) => (
                  <button key={id} title={sp.tale} className={`btn ${snap?.visits.some((v) => v.sp === id) ? '' : 'ghost'}`} style={{ padding: '6px 10px' }}
                    onClick={() => { if (id === 'apples') setStage(11); setStory({ sp: id, id: Date.now() }) }}>
                    {sp.icon} {sp.name}
                  </button>
                ))}
            </div>
          </div>
        ))}
        <p className="text-xs muted">
          Tap any animal to see its reaction. Health decides how lively it is: below about 35% hardly anything comes, and at night only night creatures are out
          (owl, bats, moth, fireflies, badger, hedgehog, toad, spider). Sending one on stage works any time, so you can try night creatures by day.
        </p>
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold">All {SPECIES.length} species and their stories</summary>
          <ul className="muted pt-1 space-y-1">
            {Object.values(CAST).map((sp) => <li key={sp.name}>{sp.icon} <b>{sp.name}</b>: {sp.tale}</li>)}
          </ul>
        </details>
      </Section>

      {ECONOMY && (
        <EconomySection
          today={today}
          note={econNote}
          onFeedStory={(sp, food, special) => { setQuiet(true); setDevFeed({ sp, food, special, id: Date.now() }) }}
          onStory={(sp) => setStory({ sp, id: Date.now() })}
          onRealFeed={(food) => setRealFeed({ food, id: Date.now() })}
        />
      )}

      <Section title={`Day-to-day stories · ${dayOffset === 0 ? 'today' : `day +${dayOffset}`} (${today})`}>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => setSquirrel(Date.now())}>🐿️ Squirrel visit now</button>
          <button className="btn ghost" onClick={() => setDayOffset((d) => d + 1)}>Next day →</button>
          <button className="btn ghost" onClick={() => setDayOffset((d) => d + 7)}>+1 week</button>
          <button
            className="btn ghost"
            onClick={() => {
              clearEggs(EGGS_KEY)
              setDayOffset(0)
              setEggsVersion((v) => v + 1)
            }}
          >
            Reset stories
          </button>
        </div>
        <ul className="text-xs muted space-y-1">
          <li>🌰 Nuts buried and forgotten: {eggs.nuts.length}. After 4 days they sprout, after 10 they become little oaks.</li>
          <li>
            🪺 Nest: {ageOf(eggs.nestStart, today) ?? 'starts when the plant becomes a tree (stage 9)'}
            {eggs.nestStart ? ' days (twigs → nest → eggs on day 5 → chicks on day 11 → fledgling on day 19)' : ''}
          </li>
          <li>
            🕳️ Rabbit burrow: {ageOf(eggs.burrowStart, today) ?? 'dug on the first sunny day'}
            {eggs.burrowStart ? ' days (a bunny peeks out from day 2, two from day 9)' : ''}
          </li>
          <li>🐌 A snail slides by on grey and wet days. 🐸 Tap the frog. 🦉 Tap the owl at night.</li>
        </ul>
      </Section>

      <Section title="Hidden secrets">
        <div className="flex flex-wrap gap-2">
          <button className="btn ghost" onClick={() => setEgg({ kind: 'rainbow', id: Date.now() })}>🌈 Rainbow</button>
          <button className="btn ghost" onClick={() => setEgg({ kind: 'hearts', id: Date.now() })}>💕 Nova's hearts</button>
          <button className="btn ghost" onClick={() => setEgg({ kind: 'hay', id: Date.now() })}>🌾 Hay shower</button>
          <button className="btn ghost" onClick={() => setEgg({ kind: 'clover', id: Date.now() })}>🍀 Lucky clover</button>
          <button className="btn ghost" onClick={() => { try { localStorage.removeItem('garden-clover') } catch { /* ignore */ } location.reload() }}>Hide the clover again</button>
        </div>
        <ul className="text-xs muted space-y-1">
          <li>🌈 Tap the plant 7 times quickly, or wait for real rain to clear in the day.</li>
          <li>💕 Tap Nova. 🌾 Tap the farmer's hat on the fence 3 times (it spins on every tap).</li>
          <li>🍀 Find the four-leaf clover in the long grass, bottom right.</li>
          <li>🐒 Tap the monkeys, 🐸 the frog, 🦉 the owl at night, and any animal walking by.</li>
        </ul>
      </Section>

      <Section title="Rewards and lessons">
        <div className="flex flex-wrap gap-2">
          <button className="btn ghost" onClick={(e) => celebrate('small', { x: e.clientX, y: e.clientY })}>🎉 Small win (new word)</button>
          <button className="btn ghost" onClick={() => celebrate('big')}>🎊 Big win (session done, new stage, new pack)</button>
          <button className="btn ghost" onClick={() => window.dispatchEvent(new Event('show-tutorial'))}>📖 Show the welcome tour</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([1, 2, 3, 4] as const).map((g) => (
            <div key={g} className="rate" style={{ ['--c' as string]: RATINGS[g].color, cursor: 'default' }}>
              <b>{RATINGS[g].icon} {RATINGS[g].label}</b>
              <small>{RATINGS[g].help}</small>
            </div>
          ))}
        </div>
        <p className="text-xs muted">The answer buttons as they look in a review. A word never comes back sooner than an hour.</p>
      </Section>

      <Section title={`Mood of the whole app · ${mood.mood}`}>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={themeAll} onChange={(e) => setThemeAll(e.target.checked)} /> Colour the whole app to match this garden (preview only)
        </label>
        <label className="flex items-center gap-2 text-sm">
          Words waiting: <b>{waiting}</b>
          <input type="range" min={0} max={40} value={waiting} onChange={(e) => setWaiting(Number(e.target.value))} className="flex-1" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => setWhisper(Date.now())}>✍️ Show the status text</button>
          <button
            className="btn ghost"
            onClick={() => {
              location.hash = '#/'
              location.reload()
            }}
          >
            ▶ Replay the opening
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              setPlayerName('')
              location.hash = '#/'
              location.reload()
            }}
          >
            Ask my name again
          </button>
        </div>
        <p className="text-xs muted">Tap the garden to show the status text again. Its handwriting changes with the mood: flowing when lush, plain when grey, scratchy in a drought.</p>
      </Section>

      <Section title="Display">
        <div className="flex flex-wrap gap-2 items-center">
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={shader} onChange={(e) => setShader(e.target.checked)} /> GPU sky (glow, light shafts, stars, aurora)
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} /> Pretend a cloud covers the sun (light shafts)
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={big} onChange={(e) => setBig(e.target.checked)} /> Big view
          </label>
          <button className="btn ghost" onClick={() => setMuted((m) => !m)}>{muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {['stages', 'weather', 'sky', 'time', 'health'].map((g) => (
            <a key={g} className="btn ghost" style={{ padding: '6px 10px' }} href={`#/garden-preview?gallery=${g}&stage=${stage}`} onClick={() => setTimeout(() => location.reload(), 0)}>
              Gallery: {g}
            </a>
          ))}
        </div>
      </Section>
    </div>
  )
}

/** The points economy in the playground: get everything, set fondness, play any feeding or family story, plant trees. */
function EconomySection({ today, note, onFeedStory, onStory, onRealFeed }: {
  today: string
  note: string
  onFeedStory: (sp: string, food: string, special: boolean) => void
  onStory: (sp: string) => void
  onRealFeed: (food: string) => void
}) {
  const inv = useInventory()
  const affs = useAffinities()
  const plots = usePlots()
  const [special, setSpecial] = useState(false)
  const [who, setWho] = useState('rabbit')
  const [tree, setTree] = useState(TREES[0].id)
  const feeds = useMemo(() => allFeeds(), [])
  const eaters = useMemo(() => [...new Set(feeds.map((f) => f.sp))].sort(), [feeds])
  const giveAll = (items: { id: string; feeds?: number }[]) => Promise.all(items.map((i) => grant(i.id, i.feeds ?? 1)))
  const level = levelNow(affs[who], today || dayKey())
  return (
    <Section title="Economy (shop items, fondness, feeding)">
      <div className="text-xs muted">Writes to this phone's real inventory and garden (staging and dev only). Feeding stories play here; pieces and trees show in this garden and on Home.</div>
      <div className="flex flex-wrap gap-2">
        <button className="btn ghost" onClick={() => giveAll(FOODS)}>🧺 Give all food</button>
        <button className="btn ghost" onClick={() => giveAll(TREES)}>🌳 Give all seeds</button>
        <button className="btn ghost" onClick={() => giveAll(PIECES.filter((p) => !(inv[p.id] > 0)))}>🏡 Give all pieces</button>
        <button className="btn ghost" onClick={() => giveAll(EXTRAS.filter((e) => e.id !== 'extra-freeze' && !(inv[e.id] > 0)))}>🎀 Nova's bell and bow</button>
        <button className="btn ghost" onClick={() => Promise.all([...PIECES, ...EXTRAS].map((p) => grant(p.id, -(inv[p.id] ?? 0))))}>Remove pieces and extras</button>
      </div>
      <div className="text-sm font-semibold pt-1">Pieces in the garden</div>
      <div className="flex flex-wrap gap-2">
        {PIECES.map((p) => (
          <button key={p.id} className={`btn ${inv[p.id] > 0 ? '' : 'ghost'}`} style={{ padding: '6px 10px' }} onClick={() => grant(p.id, inv[p.id] > 0 ? -inv[p.id] : 1)}>
            {p.emoji} {p.name}
          </button>
        ))}
      </div>
      <div className="text-sm font-semibold pt-1">Piece visits (own the piece to see it)</div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(PIECE_CAST).map(([id, v]) => (
          <button key={id} className="btn ghost" style={{ padding: '6px 10px' }} title={v.tale} onClick={() => onStory(id)}>{v.icon} {v.name}</button>
        ))}
      </div>

      <div className="text-sm font-semibold pt-1">Fondness</div>
      <div className="flex flex-wrap gap-2 items-center">
        <select className="field" value={who} onChange={(e) => setWho(e.target.value)}>
          {eaters.map((sp) => <option key={sp} value={sp}>{CAST[sp]?.icon} {sp}</option>)}
        </select>
        <span className="muted">now {level}: {LEVEL_NAMES[level]}</span>
      </div>
      <Chips items={[0, 1, 2, 3, 4, 5]} value={level} onPick={(l) => setLevel(who, l, today)} label={(l) => `${l} ${LEVEL_NAMES[l]}`} />
      <div className="flex flex-wrap gap-2">
        <button className="btn ghost" onClick={() => Promise.all(eaters.map((sp) => setLevel(sp, 5, today)))}>Everyone lives here</button>
        <button className="btn ghost" onClick={() => Promise.all(eaters.map((sp) => setLevel(sp, 0, today)))}>Everyone back to 0</button>
        <button className="btn ghost" onClick={() => Promise.all(eaters.map((sp) => setSeen(sp, [...feeds.filter((f) => f.sp === sp).map((f) => f.food), HOME_MARK])))}>Unlock every animation</button>
        <button className="btn ghost" onClick={() => Promise.all(eaters.map((sp) => setSeen(sp, [])))}>Lock them all</button>
      </div>

      <div className="text-sm font-semibold pt-1">Put food out for real (uses a feed, counts for fondness)</div>
      <div className="flex flex-wrap gap-2">
        {FOODS.map((f) => (
          <button key={f.id} className="btn ghost" style={{ padding: '6px 10px' }} disabled={!(inv[f.id] > 0)}
            onClick={async () => { if (await use(f.id)) onRealFeed(f.id) }}>
            {f.emoji} {inv[f.id] ?? 0}
          </button>
        ))}
      </div>
      {note && <div className="text-xs">{note}</div>}

      <div className="text-sm font-semibold pt-1">Play any feeding story now ({feeds.length})</div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={special} onChange={(e) => setSpecial(e.target.checked)} /> With its "lives here" ending
      </label>
      {FOODS.map((f) => (
        <div key={f.id} className="flex flex-wrap gap-2 items-center">
          <span className="w-6">{f.emoji}</span>
          {feeds.filter((x) => x.food === f.id).map((x) => (
            <button key={x.sp} className="btn ghost" style={{ padding: '6px 10px' }} title={x.def.tale} onClick={() => onFeedStory(x.sp, f.id, special)}>
              {CAST[x.sp]?.icon} {x.sp}
            </button>
          ))}
        </div>
      ))}

      <div className="text-sm font-semibold pt-1">"Lives here" family stories</div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(HOME_CAST).map(([id, v]) => (
          <button key={id} className="btn ghost" style={{ padding: '6px 10px' }} title={v.tale} onClick={() => onStory(id)}>{v.icon} {v.name}</button>
        ))}
      </div>

      <div className="text-sm font-semibold pt-1">Special trees</div>
      <div className="flex flex-wrap gap-2 items-center">
        <select className="field" value={tree} onChange={(e) => setTree(e.target.value)}>
          {TREES.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.name}</option>)}
        </select>
        <button className="btn ghost" onClick={() => growPlots()}>Grow all one stage</button>
        <button className="btn ghost" onClick={() => Promise.all(PLOT_IDS.map((p) => setPlot(p, null)))}>Clear all</button>
        <button className="btn ghost" onClick={() => Promise.all(PLOT_IDS.map((p, i) => setPlot(p, TREES[(TREES.findIndex((t) => t.id === tree) + i) % TREES.length].id, TREE_STAGES - 1)))}>Fill all, grown</button>
      </div>
      <ul className="text-xs space-y-1">
        {PLOT_IDS.map((p) => {
          const here = plots.find((x) => x.id === p)
          return (
            <li key={p} className="flex flex-wrap gap-2 items-center">
              <b className="w-28">{PLOT_NAMES[p]}</b>
              <span className="muted w-32">{here ? `${ITEM[here.tree]?.emoji} stage ${here.growth + 1}/${TREE_STAGES}` : 'empty'}</span>
              <button className="btn ghost" style={{ padding: '4px 8px' }} onClick={() => setPlot(p, tree, 0)}>Plant</button>
              {here && <button className="btn ghost" style={{ padding: '4px 8px' }} onClick={() => setPlot(p, here.tree, here.growth + 1)}>Grow</button>}
              {here && <button className="btn ghost" style={{ padding: '4px 8px' }} onClick={() => setPlot(p, null)}>Clear</button>}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
