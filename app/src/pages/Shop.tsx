// The shop: spend points on animal food, special trees, garden pieces and extras, or save them for a free month.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { celebrate } from '../confetti'
import { ECON, pointsInPounds } from '../economy'
import { CATALOG, SECTIONS, type Section, type ShopItem } from '../shop/catalog'
import { buy, useInventory } from '../shop/inventory'
import { useWallet } from '../wallet'
import { serverMode } from '../account'
import '../ui/points.css'
import '../shop/shop.css'

export default function Shop() {
  const wv = useWallet()
  const inv = useInventory()
  const [tab, setTab] = useState<Section>(() => {
    try {
      return (sessionStorage.getItem('shop-tab') as Section) || 'food'
    } catch {
      return 'food'
    }
  })
  const [asking, setAsking] = useState<ShopItem | null>(null)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    try {
      sessionStorage.setItem('shop-tab', tab)
    } catch {
      /* ignore */
    }
  }, [tab])
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 2600)
    return () => clearTimeout(t)
  }, [note])

  const balance = wv?.wallet.balance ?? 0
  const freezes = wv?.wallet.freezes ?? 0
  const have = (i: ShopItem) => (i.id === 'extra-freeze' ? freezes : inv[i.id] ?? 0)
  const section = SECTIONS.find((s) => s.id === tab)!
  const items = CATALOG.filter((i) => i.section === tab)

  async function confirm(e: React.MouseEvent) {
    if (!asking) return
    const item = asking
    const r = await buy(item.id)
    setAsking(null)
    if (r.ok) {
      celebrate('small', { x: e.clientX, y: e.clientY })
      setNote(item.section === 'food' ? `${item.emoji} ${item.name} added. Feed from the 🧺 on your garden.` : `${item.emoji} ${item.name} is yours.`)
    } else
      setNote(
        r.reason === 'funds' ? 'Not enough points yet.'
        : r.reason === 'max' ? 'You already have as many as you can hold.'
        : r.reason === 'offline' ? 'You need to be online to shop.'
        : r.reason === 'inactive' ? 'The shop opens again with an active month (see Account).'
        : 'Something went wrong.',
      )
  }

  return (
    <div className="shop">
      <header className="shop-head">
        <h1 className="shop-title">Shop</h1>
        <div className="shop-bal" aria-label={`${balance} points`}>
          <span aria-hidden>🪙</span> <b className="num">{balance.toLocaleString()}</b>
        </div>
      </header>

      <section className="card raised shop-month">
        <div className="shop-month-icon" aria-hidden>🎟️</div>
        <div className="min-w-0">
          <b>A free month</b>
          <small className="muted">
            {ECON.monthPrice.toLocaleString()} points pay for a month of the app (£{pointsInPounds(ECON.monthPrice).toFixed(2)}). A perfect month of daily sets earns about that much.
          </small>
          <div className="pts-bar"><i style={{ width: `${Math.min(100, (balance / ECON.monthPrice) * 100)}%` }} /></div>
        </div>
        {serverMode() ? <Link to="/account" className="btn ghost">Redeem</Link> : <button className="btn ghost" disabled title="Comes with sign-in">Soon</button>}
      </section>

      <nav className="shop-tabs" aria-label="Shop sections">
        {SECTIONS.map((s) => (
          <button key={s.id} className={`shop-tab${tab === s.id ? ' on' : ''}`} aria-pressed={tab === s.id} onClick={() => setTab(s.id)}>
            <span aria-hidden>{s.emoji}</span> {s.label}
          </button>
        ))}
      </nav>
      <p className="shop-note muted">{section.note}</p>

      <div className="shop-grid">
        {items.map((i) => {
          const n = have(i)
          const full = !!i.max && n >= i.max
          const afford = balance >= i.price
          return (
            <article key={i.id} className="card shop-item">
              <div className="shop-emoji" aria-hidden>{i.emoji}</div>
              <div className="shop-name">{i.name}</div>
              <p className="shop-blurb muted">{i.blurb}</p>
              {n > 0 && <span className="chip accent shop-have">{i.section === 'food' ? `${n} feeds` : i.max ? `${n} / ${i.max}` : `${n} owned`}</span>}
              <button className="btn shop-buy" disabled={full} aria-disabled={!afford} onClick={() => (afford ? setAsking(i) : setNote(`${(i.price - balance).toLocaleString()} more points needed.`))}>
                {full ? 'Full' : <><span aria-hidden>🪙</span> {i.price}</>}
              </button>
            </article>
          )
        })}
      </div>

      <p className="shop-foot muted">
        See who lives in your garden in the <Link to="/journal">Garden Journal</Link>.
      </p>

      {asking && (
        <div className="shop-sheet-back" onClick={() => setAsking(null)}>
          <div className="card raised shop-sheet" role="dialog" aria-modal="true" aria-label={`Buy ${asking.name}`} onClick={(e) => e.stopPropagation()}>
            <div className="shop-emoji big" aria-hidden>{asking.emoji}</div>
            <b>{asking.name}</b>
            <p className="muted">{asking.blurb}{asking.feeds ? ` ${asking.feeds} feeds.` : ''}</p>
            <div className="shop-sheet-sum">
              <span>Price</span><b>🪙 {asking.price}</b>
              <span>Balance after</span><b>🪙 {(balance - asking.price).toLocaleString()}</b>
            </div>
            <div className="shop-sheet-actions">
              <button className="btn ghost" onClick={() => setAsking(null)}>Not now</button>
              <button className="btn" onClick={confirm}>Buy</button>
            </div>
          </div>
        </div>
      )}
      {note && <div className="shop-toast" role="status">{note}</div>}
    </div>
  )
}
