// Bottom sheets for the garden (points economy): put food out for the animals, and plant a special tree.
// Loaded only when opened, so the live app does not carry the cast in its first download.
import { Link } from 'react-router-dom'
import { FOODS, ITEM } from '../shop/catalog'
import { use, useInventory } from '../shop/inventory'
import { CAST } from './scene/cast'
import { canEatNow, eatersOf } from './scene/feeds'
import { PLOT_IDS, plantTree, usePlots } from './economyStore'
import './econ.css'

export const PLOT_NAMES: Record<string, string> = {
  p1: 'Behind the pond',
  p2: 'By the pond',
  p3: 'On the hill',
  p4: 'Near the feeder',
  p5: 'By the fence',
  p6: 'Far left',
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="ec-back" onClick={onClose}>
      <div className="card raised ec-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="ec-grip" aria-hidden />
        <div className="ec-head">
          <b>{title}</b>
          <button className="btn ghost ec-x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Foods she owns (and the others, linking to the Shop). Choosing one uses a feed and puts it out. */
export function FeedSheet({ pond, busy, onClose, onFeed }: { pond: boolean; busy: boolean; onClose: () => void; onFeed: (food: string) => void }) {
  const inv = useInventory()
  const have = FOODS.filter((f) => (inv[f.id] ?? 0) > 0)
  const rest = FOODS.filter((f) => !(inv[f.id] > 0))
  const who = (food: string) => eatersOf(food).map((sp) => CAST[sp]?.icon ?? '').join(' ')
  return (
    <Sheet title="Feed the animals" onClose={onClose}>
      {busy && <p className="ec-note">Someone is coming to eat. Wait a moment.</p>}
      {have.length === 0 && <p className="ec-note muted">You have no food yet. Get some in the Shop.</p>}
      <div className="ec-list">
        {have.map((f) => {
          const dry = !eatersOf(f.id).some((sp) => canEatNow(sp, f.id, pond))
          return (
            <button
              key={f.id}
              className="ec-row"
              disabled={busy || dry}
              onClick={async () => {
                if (await use(f.id)) onFeed(f.id)
              }}
            >
              <span className="ec-emoji" aria-hidden>{f.emoji}</span>
              <span className="ec-main">
                <b>{f.name}</b>
                <small className="muted">{dry ? 'The pond is dry.' : who(f.id)}</small>
              </span>
              <span className="chip accent">{inv[f.id]} left</span>
            </button>
          )
        })}
      </div>
      {rest.length > 0 && (
        <details className="ec-more">
          <summary className="muted">More food in the Shop</summary>
          <div className="ec-list">
            {rest.map((f) => (
              <Link key={f.id} to="/shop" className="ec-row ec-off">
                <span className="ec-emoji" aria-hidden>{f.emoji}</span>
                <span className="ec-main">
                  <b>{f.name}</b>
                  <small className="muted">{who(f.id)}</small>
                </span>
                <span className="muted ec-price">🪙 {f.price}</span>
              </Link>
            ))}
          </div>
        </details>
      )}
      <div className="ec-foot">
        <Link to="/journal" className="btn ghost">Garden Journal</Link>
        <Link to="/shop" className="btn ghost">Shop</Link>
      </div>
    </Sheet>
  )
}

/** Plant a seed she owns in a free plot. */
export function PlantSheet({ onClose, onPlanted }: { onClose: () => void; onPlanted: (tree: string) => void }) {
  const inv = useInventory()
  const plots = usePlots()
  const seeds = Object.keys(inv).filter((id) => ITEM[id]?.section === 'tree' && inv[id] > 0)
  const taken = new Set(plots.map((p) => p.id))
  const free = PLOT_IDS.filter((p) => !taken.has(p))
  return (
    <Sheet title="Plant a tree" onClose={onClose}>
      {!free.length ? (
        <p className="ec-note muted">All six spots are planted.</p>
      ) : !seeds.length ? (
        <p className="ec-note muted">You have no seeds. Get one in the Shop.</p>
      ) : (
        seeds.map((t) => (
          <div key={t} className="ec-plant">
            <div className="ec-plant-name"><span aria-hidden>{ITEM[t].emoji}</span> <b>{ITEM[t].name}</b> <small className="muted">· pick a spot</small></div>
            <div className="ec-spots">
              {free.map((p) => (
                <button
                  key={p}
                  className="btn ghost"
                  onClick={async () => {
                    if (await plantTree(p, t)) onPlanted(t)
                  }}
                >
                  {PLOT_NAMES[p]}
                </button>
              ))}
            </div>
          </div>
        ))
      )}
      <p className="ec-note muted">It grows a little with every daily set you finish.</p>
    </Sheet>
  )
}
