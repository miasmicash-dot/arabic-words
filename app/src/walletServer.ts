// On the staging site the server keeps the points. The phone mirrors them in its local wallet so screens show them
// instantly and offline, and a daily set finished offline is queued and sent when she is back online.
import { buyOnServer, claimOnServer, refreshMe, type Me } from './account'
import { db } from './db'
import { dailySetDone, pointsFor, type ClaimResult, type Wallet } from './economy'

/** Copies the server's numbers into the local wallet. */
export async function mirror(me: Me, load: () => Promise<Wallet>, save: (w: Wallet) => Promise<void>) {
  if (typeof me.balance !== 'number') return
  const w = await load()
  await save({ ...w, balance: me.balance, streak: me.streak, lastSetDay: me.lastSetDay, freezes: me.freezes, earnedTotal: me.earnedTotal })
}

interface ClaimPayload {
  dayKey: string
  cardsToday: number
  queueCleared: boolean
  durationMs: number
}

/** Sends today's daily set to the server; queues it if offline. */
export async function claimViaServer(
  c: ClaimPayload,
  load: () => Promise<Wallet>,
  save: (w: Wallet) => Promise<void>,
): Promise<ClaimResult | null> {
  if (!dailySetDone(c.cardsToday, c.queueCleared)) return null
  try {
    const r = await claimOnServer(c)
    const me = await refreshMe()
    if (me) await mirror(me, load, save)
    if (!r.ok || !r.points) return { ok: false, wallet: await load(), reason: r.reason === 'already' ? 'already' : 'not-done' }
    return { ok: true, wallet: await load(), streak: r.streak ?? 1, points: r.points, freezesUsed: r.freezesUsed ?? 0 }
  } catch {
    // offline: keep it to send later, and show the points it should give
    await db.pending.add({ kind: 'claim', payload: c, at: Date.now() })
    const w = await load()
    const streak = w.lastSetDay ? w.streak + 1 : 1
    return { ok: true, wallet: w, streak, points: pointsFor(streak), freezesUsed: 0 }
  }
}

/** Sends anything queued while offline, oldest first, then refreshes the wallet. */
export async function flushPending(load: () => Promise<Wallet>, save: (w: Wallet) => Promise<void>) {
  const items = await db.pending.orderBy('id').toArray()
  for (const p of items) {
    try {
      if (p.kind === 'claim') await claimOnServer(p.payload as ClaimPayload)
      await db.pending.delete(p.id!)
    } catch {
      return
    }
  }
  const me = await refreshMe()
  if (me) await mirror(me, load, save)
}

/** Buys on the server (online only, so points can't be spent twice). */
export async function spendViaServer(item: string, ref: string): Promise<'ok' | 'funds' | 'max' | 'offline' | 'inactive'> {
  try {
    const r = await buyOnServer(item, ref)
    if (r.ok) return 'ok'
    return r.reason === 'max' ? 'max' : r.reason === 'inactive' ? 'inactive' : 'funds'
  } catch {
    return 'offline'
  }
}
