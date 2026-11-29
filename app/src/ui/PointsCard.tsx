// Home: points balance, how far today's daily set has got, and what the streak pays next.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ECON, pointsInPounds } from '../economy'
import { dailyProgress, useWallet } from '../wallet'
import './points.css'

export default function PointsCard() {
  const wv = useWallet()
  const [p, setP] = useState<{ cardsToday: number; target: number; claimed: boolean } | null>(null)
  useEffect(() => {
    dailyProgress().then(setP)
  }, [wv?.wallet.balance])
  if (!wv) return null
  const { wallet, streak, next, doneToday } = wv
  const share = p ? (doneToday ? 1 : Math.min(1, p.cardsToday / p.target)) : 0
  const R = 22
  const C = 2 * Math.PI * R
  const toMonth = Math.max(0, ECON.monthPrice - wallet.balance)
  return (
    <section className="card raised pts" aria-label="Points">
      <div className="pts-ring" aria-label={doneToday ? 'Daily set done' : `Daily set ${p?.cardsToday ?? 0} of ${p?.target ?? ECON.minCards}`}>
        <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden>
          <circle cx="28" cy="28" r={R} className="pts-ring-bg" />
          <circle cx="28" cy="28" r={R} className="pts-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - share)} />
        </svg>
        <span className="pts-ring-in">{doneToday ? '✓' : `${p?.cardsToday ?? 0}`}</span>
      </div>
      <div className="pts-main">
        <div className="pts-balance">
          <span aria-hidden>🪙</span> <b className="num">{wallet.balance.toLocaleString()}</b> points
        </div>
        <div className="pts-sub muted">
          {doneToday
            ? `Daily set done. Tomorrow pays ${next.total}${next.milestone ? ' with a milestone 🏅' : ''}.`
            : `Finish today's set for +${next.total}${streak > 0 ? ` (🔥 ${streak + 1}-day streak)` : ''}.`}
        </div>
        <div className="pts-month">
          <div className="pts-bar"><i style={{ width: `${Math.min(100, (wallet.balance / ECON.monthPrice) * 100)}%` }} /></div>
          <small className="muted">
            {toMonth === 0 ? 'Enough for a free month 🎉' : `${toMonth.toLocaleString()} to a free month (worth £${pointsInPounds(ECON.monthPrice).toFixed(2)})`}
          </small>
        </div>
      </div>
      <Link to="/shop" className="btn ghost pts-shop">Shop</Link>
      {wallet.freezes > 0 && <span className="pts-freeze" title="Streak freezes">❄️ {wallet.freezes}</span>}
    </section>
  )
}
