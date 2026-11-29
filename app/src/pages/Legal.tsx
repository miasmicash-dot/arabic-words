// Plain-English terms and privacy policy for the public app (staging draft: the owner should review before launch).
import { Link } from 'react-router-dom'

export function Terms() {
  return (
    <article className="card legal">
      <h1>Terms</h1>
      <p className="muted">Draft for the test site. Please review before the app goes public.</p>
      <h2>The app</h2>
      <p>Arabic Words helps you learn Arabic vocabulary with spaced repetition and a garden that grows as you learn.</p>
      <h2>Free trial and subscription</h2>
      <p>New accounts get 14 days free. After that, a subscription costs £1.49 a month and renews monthly until you cancel. You can cancel any time from Account → Manage subscription; you keep access until the end of the month you paid for.</p>
      <h2>Points</h2>
      <p>You earn points by finishing your daily set. Points can buy items in the shop or pay for a month (1,500 points). Points have no cash value, can't be sold or transferred, and may be removed if they were gained by cheating. Shop prices are fixed; there are no random rewards.</p>
      <h2>Refunds</h2>
      <p>Under UK rules you can cancel within 14 days of your first payment for a full refund, unless you asked to start straight away and used the paid features. Ask us and we will help.</p>
      <h2>Your account</h2>
      <p>You sign in with a passkey. Keep your recovery code safe. You can delete your account at any time from the Account page.</p>
      <Link to="/account" className="btn ghost">Back</Link>
    </article>
  )
}

export function Privacy() {
  return (
    <article className="card legal">
      <h1>Privacy</h1>
      <p className="muted">Draft for the test site. Please review before the app goes public.</p>
      <h2>What we keep</h2>
      <p>On our server: a random account id, your passkey's public key (never your fingerprint or face), your points, streak, trial and subscription dates, and a record of points earned and spent. No name, no email and no password.</p>
      <h2>On your phone</h2>
      <p>Your words, reviews, garden and the name you chose stay on your phone. Your location is only used, if you allow it, to fetch the local weather; it is rounded and not stored by us.</p>
      <h2>Payments</h2>
      <p>Card payments are handled by Stripe. We never see your card number. Stripe keeps a customer record linked to your account id.</p>
      <h2>Deleting</h2>
      <p>Account → Delete my account removes everything we hold about you from our server straight away.</p>
      <Link to="/account" className="btn ghost">Back</Link>
    </article>
  )
}
