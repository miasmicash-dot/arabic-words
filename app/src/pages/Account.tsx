// Account (staging): passkey sign-up and sign-in, the trial, the £1.49/month subscription and paying with points.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { addPasskey, deleteAccount, isLegacy, openCheckout, openPortal, recover, redeemMonth, refreshMe, signIn, signOut, signUp, applyLegacyCode, useMe } from '../account'
import { celebrate } from '../confetti'
import { ECON } from '../economy'
import '../ui/points.css'
import '../shop/shop.css'
import '../ui/account.css'

const day = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

export default function Account() {
  const me = useMe()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [recoverOpen, setRecoverOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [askDelete, setAskDelete] = useState(false)
  const [legacy, setLegacy] = useState(isLegacy)

  useEffect(() => {
    // back from Stripe Checkout
    if (location.hash.includes('paid=1')) {
      refreshMe().then(() => celebrate('big'))
      setMsg('Thank you! Your subscription is active.')
    }
  }, [])

  async function run(f: () => Promise<unknown>, done?: string) {
    setBusy(true)
    setMsg(null)
    try {
      await f()
      if (done) setMsg(done)
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Something went wrong.'
      setMsg(/abort|not allowed|cancel/i.test(m) ? 'Cancelled.' : m)
    } finally {
      setBusy(false)
    }
  }

  if (code) {
    return (
      <div className="acct">
        <section className="card raised acct-card">
          <div className="acct-icon" aria-hidden>🔑</div>
          <h1 className="acct-title">Keep this recovery code</h1>
          <p className="muted">If you ever lose your phone, this code gets you back in. It is shown only once. Save it somewhere safe, like your notes or a photo.</p>
          <div className="acct-code num" aria-label="Recovery code">{code}</div>
          <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(code).then(() => setMsg('Copied.'))}>Copy</button>
          <button className="btn" onClick={() => setCode(null)}>I've saved it</button>
          {msg && <p className="acct-msg">{msg}</p>}
        </section>
      </div>
    )
  }

  if (!me && legacy) {
    return (
      <div className="acct">
        <section className="card raised acct-card">
          <div className="acct-icon" aria-hidden>🏡</div>
          <h1 className="acct-title">Your old account</h1>
          <p className="muted">
            This phone carries on as before. Your words, reviews, garden, points and shop items all stay on this phone, and every
            feature stays open.
          </p>
          <Link className="btn lg" to="/">Back to my garden</Link>
        </section>
        <p className="acct-legal muted">
          Want to move to a new account later? Creating one starts its points on our server from the welcome gift; your words
          and garden stay on this phone. <button className="acct-link" onClick={() => setLegacy(false)}>Show sign-in</button>
        </p>
      </div>
    )
  }

  if (!me) {
    return (
      <div className="acct">
        <section className="card raised acct-card">
          <div className="acct-icon" aria-hidden>🌱</div>
          <h1 className="acct-title">Your account</h1>
          <p className="muted">
            Sign in with Face ID or your fingerprint: no password and no email. Your points are kept safe on our server and the first {14} days are free.
          </p>
          <button className="btn lg" disabled={busy} onClick={() => run(async () => setCode(await signUp()))}>Create my account</button>
          <button className="btn ghost" disabled={busy} onClick={() => run(signIn)}>I already have one</button>
          <button className="acct-link" onClick={() => setRecoverOpen((o) => !o)}>Use a recovery code</button>
          {recoverOpen && (
            <form
              className="acct-recover"
              onSubmit={(e) => {
                e.preventDefault()
                // the secret code for people who used the app before accounts: keep using the old account on this phone
                if (applyLegacyCode(typed)) {
                  setTyped('')
                  setRecoverOpen(false)
                  setLegacy(true)
                  return
                }
                run(async () => setCode(await recover(typed)))
              }}
            >
              <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Recovery code" autoComplete="off" spellCheck={false} />
              <button className="btn" disabled={busy || !typed.trim()}>Sign in</button>
            </form>
          )}
          {msg && <p className="acct-msg">{msg}</p>}
        </section>
        <p className="acct-legal muted">
          By creating an account you agree to the <Link to="/terms">terms</Link> and <Link to="/privacy">privacy policy</Link>.
        </p>
      </div>
    )
  }

  const now = Date.now()
  const status = me.paidUntil > now ? `Active until ${day(me.paidUntil)}` : me.trialEnd > now ? `Free trial until ${day(me.trialEnd)}` : 'Trial ended'
  return (
    <div className="acct">
      <h1 className="shop-title">Account</h1>

      <section className="card raised acct-plan">
        <div>
          <span className={`chip ${me.active ? 'accent' : 'warm'}`}>{me.subscribed ? 'Subscribed' : me.inTrial ? 'Free trial' : me.active ? 'Active' : 'Not active'}</span>
          <h2 className="acct-plan-title">{status}</h2>
          {!me.active && <p className="muted">Reviews of the words you know still work, so you can keep earning points. New words and the shop open again with an active month.</p>}
        </div>
        {!me.subscribed && (
          <button className="btn lg" disabled={busy} onClick={() => run(openCheckout)}>Subscribe · £1.49 a month</button>
        )}
        {me.subscribed && <button className="btn ghost" disabled={busy} onClick={() => run(openPortal)}>Manage subscription</button>}
      </section>

      <section className="card raised shop-month">
        <div className="shop-month-icon" aria-hidden>🎟️</div>
        <div className="min-w-0">
          <b>Pay with points</b>
          <small className="muted">
            {ECON.monthPrice.toLocaleString()} points for a month.{' '}
            {me.subscribed ? 'Your next card payment is skipped.' : 'Your access is extended by 30 days.'} You have {me.balance.toLocaleString()}.
          </small>
          <div className="pts-bar"><i style={{ width: `${Math.min(100, (me.balance / ECON.monthPrice) * 100)}%` }} /></div>
        </div>
        <button
          className="btn"
          disabled={busy || me.balance < ECON.monthPrice}
          onClick={() =>
            run(async () => {
              const r = await redeemMonth()
              if (!r.ok) throw new Error('Not enough points yet.')
              celebrate('big')
            }, 'A month paid with points. Well earned!')
          }
        >
          Redeem
        </button>
      </section>

      <section className="card acct-list">
        <button className="acct-row" disabled={busy} onClick={() => run(addPasskey, 'Passkey added. You can now sign in on that device too.')}>
          <span>🔑 Add a passkey for another device</span>
        </button>
        <button className="acct-row" disabled={busy} onClick={() => run(signOut)}>
          <span>↩️ Sign out</span>
        </button>
        <button className="acct-row danger" disabled={busy} onClick={() => setAskDelete(true)}>
          <span>🗑️ Delete my account</span>
        </button>
      </section>
      {msg && <p className="acct-msg">{msg}</p>}
      <p className="acct-legal muted">
        <Link to="/terms">Terms</Link> · <Link to="/privacy">Privacy</Link> · Cancel any time from Manage subscription.
      </p>

      {askDelete && (
        <div className="shop-sheet-back" onClick={() => setAskDelete(false)}>
          <div className="card raised shop-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="shop-emoji big" aria-hidden>🗑️</div>
            <b>Delete your account?</b>
            <p className="muted">Your points, streak and sign-in are removed from our server for good. Cancel any subscription first. Words on this phone stay.</p>
            <div className="shop-sheet-actions">
              <button className="btn ghost" onClick={() => setAskDelete(false)}>Keep it</button>
              <button className="btn danger" onClick={() => run(async () => { setAskDelete(false); await deleteAccount() }, 'Your account has been deleted.')}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
