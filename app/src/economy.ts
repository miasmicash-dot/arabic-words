// Points and streaks. Pure and deterministic so the same rules can run on the phone and on the server.
//
// Finishing the daily set earns points. A streak of daily sets (consecutive calendar days) adds a bonus that grows
// each day up to a cap, plus milestone gifts. A perfect month earns about 1,500 points, which is the price of one
// month of the subscription (£1.49), so 1 point is worth about 0.1p and every shop price follows that peg.

import { dayDiff } from './garden/state'

export const ECON = {
  /** points for every finished daily set */
  base: 25,
  /** extra points per streak day after the first */
  perStreakDay: 2,
  /** the streak bonus stops growing here (reached on day 16) */
  bonusCap: 30,
  /** one-off gifts on these streak days */
  milestones: { 7: 25, 14: 25, 21: 25, 28: 25, 50: 100, 100: 100 } as Record<number, number>,
  /** points that pay for one month of the subscription */
  monthPrice: 1500,
  /** a daily set needs at least this many answers that day, and the queue cleared (the same as the smallest daily new-word limit) */
  minCards: 5,
  /** points need a daily new-word limit of at least this */
  minNewLimit: 5,
  /** streak freezes she can hold at once */
  maxFreezes: 2,
  /** a gift on a new account */
  welcome: 100,
}

export interface LedgerEntry {
  /** what happened: a daily set, a milestone, a purchase, a redeemed month, a gift */
  kind: 'day' | 'milestone' | 'buy' | 'redeem' | 'gift'
  /** day key, item id... (one entry per kind + ref) */
  ref: string
  points: number
  at: number
}

export interface Wallet {
  id: 'main'
  balance: number
  /** days in a row with a finished daily set */
  streak: number
  /** the last day a daily set was finished (YYYY-MM-DD) */
  lastSetDay: string | null
  freezes: number
  earnedTotal: number
  ledger: LedgerEntry[]
}

export const newWallet = (): Wallet => ({ id: 'main', balance: 0, streak: 0, lastSetDay: null, freezes: 0, earnedTotal: 0, ledger: [] })

/** Points for finishing the daily set on the nth day of a streak. */
export function pointsFor(streakDay: number): { base: number; bonus: number; milestone: number; total: number } {
  const bonus = Math.min(ECON.bonusCap, ECON.perStreakDay * Math.max(0, streakDay - 1))
  const milestone = ECON.milestones[streakDay] ?? 0
  return { base: ECON.base, bonus, milestone, total: ECON.base + bonus + milestone }
}

/** Is today's daily set finished? The session queue is cleared and enough cards were answered today. */
export function dailySetDone(cardsToday: number, queueCleared: boolean): boolean {
  return queueCleared && cardsToday >= ECON.minCards
}

/**
 * The streak on `today`, given the last day a set was finished. Missing exactly the days she holds freezes for keeps
 * the streak (one freeze per missed day); otherwise it starts again at 1.
 */
export function nextStreak(lastSetDay: string | null, streak: number, today: string, freezes: number): { streak: number; freezesUsed: number } {
  if (!lastSetDay) return { streak: 1, freezesUsed: 0 }
  const gap = dayDiff(lastSetDay, today)
  if (gap <= 0) return { streak, freezesUsed: 0 }
  const missed = gap - 1
  if (missed === 0) return { streak: streak + 1, freezesUsed: 0 }
  if (missed <= freezes) return { streak: streak + 1, freezesUsed: missed }
  return { streak: 1, freezesUsed: 0 }
}

/** The streak she would see today (0 once it has broken and no freeze can save it). */
export function liveStreak(w: Wallet, today: string): number {
  if (!w.lastSetDay) return 0
  const gap = dayDiff(w.lastSetDay, today)
  if (gap <= 1) return w.streak
  return gap - 1 <= w.freezes ? w.streak : 0
}

export interface Claim {
  dayKey: string
  cardsToday: number
  queueCleared: boolean
}

export type ClaimResult =
  | { ok: true; wallet: Wallet; streak: number; points: ReturnType<typeof pointsFor>; freezesUsed: number }
  | { ok: false; wallet: Wallet; reason: 'already' | 'not-done' }

/** Records today's daily set: one award per day, streak and freezes updated. Pure. */
export function claimDay(w: Wallet, c: Claim, at = Date.now()): ClaimResult {
  // one award per day, and never for a day before the last paid one (late offline claims arrive in order)
  if (w.lastSetDay && c.dayKey <= w.lastSetDay) return { ok: false, wallet: w, reason: 'already' }
  if (w.ledger.some((e) => e.kind === 'day' && e.ref === c.dayKey)) return { ok: false, wallet: w, reason: 'already' }
  if (!dailySetDone(c.cardsToday, c.queueCleared)) return { ok: false, wallet: w, reason: 'not-done' }
  const { streak, freezesUsed } = nextStreak(w.lastSetDay, w.streak, c.dayKey, w.freezes)
  const points = pointsFor(streak)
  const ledger: LedgerEntry[] = [...w.ledger, { kind: 'day', ref: c.dayKey, points: points.base + points.bonus, at }]
  if (points.milestone) ledger.push({ kind: 'milestone', ref: `${c.dayKey}:${streak}`, points: points.milestone, at })
  const wallet: Wallet = {
    ...w,
    balance: w.balance + points.total,
    earnedTotal: w.earnedTotal + points.total,
    streak,
    lastSetDay: c.dayKey,
    freezes: w.freezes - freezesUsed,
    ledger: ledger.slice(-400),
  }
  return { ok: true, wallet, streak, points, freezesUsed }
}

/** Spends points (shop or a redeemed month). Refused if she can't afford it. Pure. */
export function spend(w: Wallet, price: number, kind: 'buy' | 'redeem', ref: string, at = Date.now()): Wallet | null {
  if (price <= 0 || w.balance < price) return null
  return { ...w, balance: w.balance - price, ledger: [...w.ledger, { kind, ref, points: -price, at }].slice(-400) }
}

/** Adds points that aren't earned by a daily set (welcome gift). */
export function gift(w: Wallet, points: number, ref: string, at = Date.now()): Wallet {
  if (w.ledger.some((e) => e.kind === 'gift' && e.ref === ref)) return w
  return { ...w, balance: w.balance + points, earnedTotal: w.earnedTotal + points, ledger: [...w.ledger, { kind: 'gift', ref, points, at }] }
}

/** Points to pounds, by the subscription peg (for "worth about £0.25" labels). */
export const pointsInPounds = (p: number) => (p / ECON.monthPrice) * 1.49
