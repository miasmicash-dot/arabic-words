// Users, sessions and the points ledger on the server. The server is the only source of truth for points: the
// phone sends what happened (a finished daily set, a purchase) and the server applies the same rules as the app.
import { claimDay, ECON, newWallet, type Wallet } from '../../src/economy'
import { ITEM } from '../../src/shop/catalog'
import { DAY, SESSION_DAYS, TRIAL_DAYS, cookie, randomId, sha256, type Env } from './util'

export interface UserRow {
  id: string
  created: number
  trial_end: number
  paid_until: number
  stripe_customer: string | null
  stripe_subscription: string | null
  balance: number
  streak: number
  last_set_day: string | null
  freezes: number
  earned_total: number
  recovery_hash: string | null
}

export async function createUser(env: Env, id: string, now = Date.now()): Promise<{ user: UserRow; recovery: string }> {
  const recovery = randomId(15)
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, created, trial_end, balance, earned_total, recovery_hash) VALUES (?, ?, ?, ?, ?, ?)').bind(
      id,
      now,
      now + TRIAL_DAYS * DAY,
      ECON.welcome,
      ECON.welcome,
      await sha256(recovery),
    ),
    env.DB.prepare('INSERT INTO ledger (user_id, kind, ref, points, created) VALUES (?, ?, ?, ?, ?)').bind(id, 'gift', 'welcome', ECON.welcome, now),
  ])
  return { user: (await getUser(env, id))!, recovery }
}

export const getUser = (env: Env, id: string) => env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>()

export async function newSession(env: Env, userId: string): Promise<string> {
  const token = randomId(32)
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').bind(await sha256(token), userId, Date.now() + SESSION_DAYS * DAY).run()
  return token
}

/** The signed-in user, from the session cookie. */
export async function currentUser(env: Env, req: Request): Promise<UserRow | null> {
  const token = cookie(req, 'sid')
  if (!token) return null
  const s = await env.DB.prepare('SELECT user_id, expires FROM sessions WHERE token = ?').bind(await sha256(token)).first<{ user_id: string; expires: number }>()
  if (!s || s.expires < Date.now()) return null
  return getUser(env, s.user_id)
}

export async function endSession(env: Env, req: Request) {
  const token = cookie(req, 'sid')
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha256(token)).run()
}

/** What the app shows: balance, streak, trial and subscription. */
export function publicUser(u: UserRow, now = Date.now()) {
  const active = u.paid_until > now || u.trial_end > now
  return {
    id: u.id,
    balance: u.balance,
    streak: u.streak,
    lastSetDay: u.last_set_day,
    freezes: u.freezes,
    earnedTotal: u.earned_total,
    trialEnd: u.trial_end,
    paidUntil: u.paid_until,
    subscribed: !!u.stripe_subscription,
    active,
    inTrial: u.trial_end > now && u.paid_until <= now,
  }
}

const walletOf = (u: UserRow): Wallet => ({ ...newWallet(), balance: u.balance, streak: u.streak, lastSetDay: u.last_set_day, freezes: u.freezes, earnedTotal: u.earned_total })

export interface ClaimBody {
  dayKey: string
  cardsToday: number
  queueCleared: boolean
  durationMs: number
  tzOffset: number
}

/** Plausibility checks, then the same daily-set rule as the app. One award per day (the ledger enforces it too). */
export async function claim(env: Env, u: UserRow, b: ClaimBody, today: string, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.dayKey)) return { ok: false as const, reason: 'bad-day' }
  const age = (Date.parse(today) - Date.parse(b.dayKey)) / DAY
  if (age < 0 || age > 3) return { ok: false as const, reason: 'too-old' }
  if (!(b.durationMs >= 60_000)) return { ok: false as const, reason: 'too-quick' }
  const r = claimDay(walletOf(u), { dayKey: b.dayKey, cardsToday: Math.floor(b.cardsToday), queueCleared: !!b.queueCleared }, now)
  if (!r.ok) return { ok: false as const, reason: r.reason }
  const w = r.wallet
  const stmts = [
    env.DB.prepare('INSERT INTO ledger (user_id, kind, ref, points, created) VALUES (?, ?, ?, ?, ?)').bind(u.id, 'day', b.dayKey, r.points.base + r.points.bonus, now),
    env.DB.prepare('UPDATE users SET balance = ?, streak = ?, last_set_day = ?, freezes = ?, earned_total = ? WHERE id = ? AND (last_set_day IS NULL OR last_set_day < ?)').bind(
      w.balance,
      w.streak,
      w.lastSetDay,
      w.freezes,
      w.earnedTotal,
      u.id,
      b.dayKey,
    ),
  ]
  if (r.points.milestone) stmts.push(env.DB.prepare('INSERT INTO ledger (user_id, kind, ref, points, created) VALUES (?, ?, ?, ?, ?)').bind(u.id, 'milestone', `${b.dayKey}:${r.streak}`, r.points.milestone, now))
  try {
    await env.DB.batch(stmts)
  } catch {
    return { ok: false as const, reason: 'already' }
  }
  return { ok: true as const, points: r.points, streak: r.streak, freezesUsed: r.freezesUsed, balance: w.balance }
}

/** Buys a shop item: the price comes from the catalogue, never from the phone. */
export async function buyItem(env: Env, u: UserRow, itemId: string, ref: string, now = Date.now()) {
  const item = ITEM[itemId]
  if (!item) return { ok: false as const, reason: 'unknown' }
  if (!(u.paid_until > now || u.trial_end > now)) return { ok: false as const, reason: 'inactive' }
  if (itemId === 'extra-freeze' && u.freezes >= ECON.maxFreezes) return { ok: false as const, reason: 'max' }
  const res = await env.DB.prepare('UPDATE users SET balance = balance - ?, freezes = freezes + ? WHERE id = ? AND balance >= ?')
    .bind(item.price, itemId === 'extra-freeze' ? 1 : 0, u.id, item.price)
    .run()
  if (!res.meta.changes) return { ok: false as const, reason: 'funds' }
  await env.DB.prepare('INSERT OR IGNORE INTO ledger (user_id, kind, ref, points, created) VALUES (?, ?, ?, ?, ?)').bind(u.id, 'buy', `${itemId}@${ref}`, -item.price, now).run()
  return { ok: true as const, balance: u.balance - item.price }
}
