// The Garden Journal (points economy): every species, how fond it is of the garden, how many live there, the foods it
// likes, and the animations she has unlocked by feeding it, each with a Replay in a small garden scene.
import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CAST, SPECIES_IDS } from '../garden/scene/cast'
import { feedDef } from '../garden/scene/feeds'
import { HOME_CAST, HOME_OF } from '../garden/scene/lives-here'
import { PIECE_CAST } from '../garden/scene/pieces-cast'
import { dayKey, HOME_MARK, levelsOf, useAffinities, useOwned } from '../garden/economyStore'
import { LEVEL_NAMES, MAX_LEVEL, pointsNow, progressOf, residents } from '../garden/affinity'
import { foodsFor, ITEM } from '../shop/catalog'
import Icon from '../ui/Icon'
import '../shop/shop.css'
import '../garden/econ.css'

const GardenScene = lazy(() => import('../garden/scene/GardenScene'))

type Replay = { title: string; night: boolean } & ({ kind: 'feed'; sp: string; food: string; special: boolean } | { kind: 'story'; sp: string })

const nameOf = (sp: string) => (sp === 'nova' ? 'Nova' : CAST[sp]?.name ?? sp)
const Hearts = ({ level }: { level: number }) => (
  <span className="jr-hearts" aria-label={`${level} of ${MAX_LEVEL} hearts`}>
    {Array.from({ length: MAX_LEVEL }, (_, i) => (i < level ? '❤️' : '🤍')).join('')}
  </span>
)

function ReplaySheet({ r, onClose }: { r: Replay; onClose: () => void }) {
  const [id] = useState(() => Date.now())
  const title = r.title.charAt(0).toUpperCase() + r.title.slice(1)
  const dev = useMemo(
    () => ({
      quiet: true,
      shader: false,
      eggsKey: 'garden-eggs-journal',
      ...(r.kind === 'feed' ? { feed: { sp: r.sp, food: r.food, special: r.special, id } } : { story: { sp: r.sp, id } }),
    }),
    [r, id],
  )
  return (
    <div className="ec-back" onClick={onClose}>
      <div className="card raised ec-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ec-head">
          <b>{title}</b>
          <button className="btn ghost ec-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="jr-stage">
          <Suspense fallback={<div className="gp-skeleton" />}>
            <GardenScene stage={10} health={1} dead={false} weather="sunny" sky="clear" timeOfDay={r.night ? 22.5 : 11} trees={[]} muted dev={dev} />
          </Suspense>
        </div>
        <p className="ec-note muted">It plays once, then the garden goes quiet.</p>
      </div>
    </div>
  )
}

export default function Journal() {
  const affs = useAffinities()
  const { pieces } = useOwned()
  const today = dayKey()
  const levels = levelsOf(affs, today)
  const [replay, setReplay] = useState<Replay | null>(null)
  const [show, setShow] = useState<'all' | 'fed'>('all')

  // species she can feed first (the most loved at the top), then everyone else
  const list = useMemo(() => {
    const score = (sp: string) => (levels[sp] ?? 0) * 10 + (affs[sp]?.seen.length ?? 0) + (foodsFor(sp).length ? 1 : 0)
    return [...SPECIES_IDS].sort((a, b) => score(b) - score(a) || nameOf(a).localeCompare(nameOf(b)))
  }, [affs]) // eslint-disable-line react-hooks/exhaustive-deps
  const fed = list.filter((sp) => (affs[sp]?.seen.length ?? 0) > 0)
  const shown = show === 'fed' ? fed : list
  const unlocked = Object.values(affs).reduce((n, a) => n + a.seen.length, 0)

  return (
    <div className="jr">
      <header className="page-head">
        <h1 className="page-title">Garden Journal</h1>
        <Link to="/shop" className="btn ghost" style={{ padding: '8px 12px' }}><Icon name="bag" size={18} /> Shop</Link>
      </header>
      <p className="text-sm muted">
        Feed an animal on different days and it grows fond of your garden: it brings a mate, then its family, and at last it lives here. {unlocked} animation{unlocked === 1 ? '' : 's'} unlocked so far.
      </p>
      <nav className="jr-filter" aria-label="Show">
        <button className={`shop-tab${show === 'all' ? ' on' : ''}`} aria-pressed={show === 'all'} onClick={() => setShow('all')}>All {list.length}</button>
        <button className={`shop-tab${show === 'fed' ? ' on' : ''}`} aria-pressed={show === 'fed'} onClick={() => setShow('fed')}>Fed {fed.length}</button>
      </nav>

      {shown.map((sp) => {
        const c = CAST[sp]
        const a = affs[sp]
        const level = levels[sp] ?? 0
        const foods = foodsFor(sp)
        const seen = new Set(a?.seen ?? [])
        const home = HOME_OF[sp]
        const n = residents(level)
        const known = level > 0 || seen.size > 0
        return (
          <article key={sp} className="card jr-card">
            <div className="jr-top">
              <span className={`jr-icon${known || !foods.length ? '' : ' off'}`} aria-hidden>{c.icon}</span>
              <div className="min-w-0">
                <div className="jr-name">{nameOf(sp)}</div>
                {foods.length > 0 ? (
                  <div className="jr-meta muted">
                    <Hearts level={level} /> {LEVEL_NAMES[level]}
                    {n > 0 && ` · ${n === 1 ? 'one comes' : n >= 5 ? 'a family lives here' : `${n} come together`}`}
                  </div>
                ) : (
                  <div className="jr-meta muted">Comes by itself.</div>
                )}
              </div>
            </div>
            {foods.length > 0 && level < MAX_LEVEL && level > 0 && (
              <div className="jr-bar" aria-hidden><i style={{ width: `${Math.round(progressOf(pointsNow(a, today)) * 100)}%` }} /></div>
            )}
            {foods.length > 0 ? (
              <>
                <div className="jr-meta muted">Likes: {foods.map((f) => `${f.emoji} ${f.name}`).join(', ')}</div>
                <div className="jr-anims">
                  {foods.map((f) => {
                    const def = feedDef(sp, f.id)
                    if (!def) return null
                    const on = seen.has(f.id)
                    return (
                      <div key={f.id} className={`jr-anim${on ? '' : ' off'}`}>
                        <span className="jr-e" aria-hidden>{f.emoji}</span>
                        <span>{on ? def.tale : `Feed it ${f.name.toLowerCase()} to unlock.`}</span>
                        {on && (
                          <button className="btn ghost" onClick={() => setReplay({ kind: 'feed', sp, food: f.id, special: level >= MAX_LEVEL, title: `${nameOf(sp)} · ${f.name}`, night: false })}>
                            Replay
                          </button>
                        )}
                      </div>
                    )
                  })}
                  {home && (
                    <div className={`jr-anim${seen.has(HOME_MARK) ? '' : ' off'}`}>
                      <span className="jr-e" aria-hidden>🏡</span>
                      <span>{seen.has(HOME_MARK) ? HOME_CAST[home].tale : 'A family story. Unlocks when it lives here.'}</span>
                      {seen.has(HOME_MARK) && (
                        <button className="btn ghost" onClick={() => setReplay({ kind: 'story', sp: home, title: HOME_CAST[home].name, night: false })}>Replay</button>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="jr-meta muted">{c.tale}</p>
            )}
          </article>
        )
      })}

      {pieces.length > 0 && (
        <section className="card jr-card">
          <div className="jr-name">Visits to your garden pieces</div>
          <div className="jr-anims">
            {Object.entries(PIECE_CAST)
              .filter(([, v]) => pieces.includes(v.piece))
              .map(([id, v]) => (
                <div key={id} className="jr-anim">
                  <span className="jr-e" aria-hidden>{ITEM[v.piece]?.emoji ?? v.icon}</span>
                  <span>{v.tale}</span>
                  <button className="btn ghost" onClick={() => setReplay({ kind: 'story', sp: id, title: v.name, night: v.when === 'night' })}>Replay</button>
                </div>
              ))}
          </div>
        </section>
      )}

      {replay && <ReplaySheet r={replay} onClose={() => setReplay(null)} />}
    </div>
  )
}
