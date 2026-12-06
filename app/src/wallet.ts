// The points wallet on the phone. On the staging site the server is the source of truth (see walletServer.ts) and this
// wallet mirrors it; elsewhere the phone keeps the wallet itself.
import { useEffect, useState } from 'react'
import { db, DEFAULT_SETTINGS } from './db'
import { claimDay, ECON, gift, liveStreak, newWallet, pointsFor, spend, type ClaimResult, type Wallet } from './economy'
import { keyOf } from './garden/service'
import { getSession } from './scheduler'
import { effectiveSettings, serverMode } from './account'
import { claimViaServer } from './walletServer'
import { growPlots } from './garden/grow'

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((f) => f())

export async function loadWallet(): Promise<Wallet> {
  const w = await db.wallet.get('main')
  if (w) return w
  const fresh = gift(newWallet(), ECON.welcome, 'welcome')
  await db.wallet.put(fresh)
  return fresh
}

export async function save(w: Wallet) {
  await db.wallet.put(w)
  changed()
}

/** How far today's daily set has got: answers so far, the target, and whether the queue is clear. */
export async function dailyProgress(now = new Date()): Promise<{ cardsToday: number; target: number; queueCleared: boolean; claimed: boolean }> {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const cardsToday = await db.reviews.where('reviewedAt').aboveOrEqual(start).count()
  const settings = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
  const left = (await getSession(now, effectiveSettings(settings))).queue.length
  const w = await loadWallet()
  return { cardsToday, target: Math.max(ECON.minCards, cardsToday + left), queueCleared: left === 0, claimed: w.lastSetDay === keyOf(now) }
}

/** Call when a review session ends: pays for today's daily set if it is finished (once per day). */
export async function claimToday(now = new Date(), durationMs = 0): Promise<ClaimResult | null> {
  const settings = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
  if (settings.dailyNewLimit < ECON.minNewLimit) return null
  const p = await dailyProgress(now)
  if (serverMode()) {
    const r = await claimViaServer({ dayKey: keyOf(now), cardsToday: p.cardsToday, queueCleared: p.queueCleared, durationMs }, loadWallet, save)
    if (r?.ok) await growPlots().catch(() => {})
    return r
  }
  const r = claimDay(await loadWallet(), { dayKey: keyOf(now), cardsToday: p.cardsToday, queueCleared: p.queueCleared }, now.getTime())
  if (r.ok) {
    await save(r.wallet)
    // special trees grow a stage with every finished daily set
    await growPlots().catch(() => {})
  }
  return r
}

/** Spends points; false if she can't afford it. */
export async function spendPoints(price: number, kind: 'buy' | 'redeem', ref: string): Promise<boolean> {
  const w = spend(await loadWallet(), price, kind, ref)
  if (!w) return false
  await save(w)
  return true
}

export async function addFreeze(): Promise<void> {
  const w = await loadWallet()
  await save({ ...w, freezes: Math.min(ECON.maxFreezes, w.freezes + 1) })
}

export interface WalletView {
  wallet: Wallet
  /** the streak as it stands today (0 if broken) */
  streak: number
  /** what tomorrow's (or today's, if not done yet) daily set will pay */
  next: ReturnType<typeof pointsFor>
  doneToday: boolean
}

/** The wallet for screens, kept up to date when points change. */
export function useWallet(): WalletView | null {
  const [w, setW] = useState<Wallet | null>(null)
  useEffect(() => {
    let live = true
    const load = () => loadWallet().then((x) => live && setW(x))
    load()
    listeners.add(load)
    return () => {
      live = false
      listeners.delete(load)
    }
  }, [])
  if (!w) return null
  const today = keyOf(new Date())
  const streak = liveStreak(w, today)
  const doneToday = w.lastSetDay === today
  return { wallet: w, streak, doneToday, next: pointsFor(streak + 1) }
}
