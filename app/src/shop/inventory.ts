// What she owns from the shop, kept on the phone. Buying spends points first and only then adds the item.
import { useEffect, useState } from 'react'
import { db, type InventoryItem } from '../db'
import { addFreeze, loadWallet, save, spendPoints } from '../wallet'
import { refreshMe, serverMode } from '../account'
import { mirror, spendViaServer } from '../walletServer'
import { ITEM, type ShopItem } from './catalog'

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((f) => f())

/** How many she owns (food counts feeds, trees and pieces count 1 each, the streak freeze lives in the wallet). */
export async function owned(id: string): Promise<number> {
  if (id === 'extra-freeze') return (await loadWallet()).freezes
  return (await db.inventory.get(id))?.count ?? 0
}

export type BuyResult = { ok: true } | { ok: false; reason: 'funds' | 'max' | 'unknown' | 'offline' | 'inactive' }

export async function buy(id: string): Promise<BuyResult> {
  const item: ShopItem | undefined = ITEM[id]
  if (!item) return { ok: false, reason: 'unknown' }
  if (item.max && (await owned(id)) >= item.max) return { ok: false, reason: 'max' }
  const server = serverMode()
  if (server) {
    // the server checks the price and the balance; the local wallet then mirrors it
    const r = await spendViaServer(id, String(Date.now()))
    if (r !== 'ok') return { ok: false, reason: r }
    const me = await refreshMe()
    if (me) await mirror(me, loadWallet, save)
  } else if (!(await spendPoints(item.price, 'buy', `${id}@${Date.now()}`))) return { ok: false, reason: 'funds' }
  if (id === 'extra-freeze') {
    if (!server) await addFreeze()
  }
  else {
    const have = (await db.inventory.get(id))?.count ?? 0
    await db.inventory.put({ id, count: have + (item.feeds ?? 1) })
  }
  changed()
  return { ok: true }
}

/** Uses one feed (or one seed/piece when it is placed). False if she has none left. */
export async function use(id: string): Promise<boolean> {
  const have = (await db.inventory.get(id))?.count ?? 0
  if (have <= 0) return false
  await db.inventory.put({ id, count: have - 1 })
  changed()
  return true
}

/** Adds items without spending points (the garden playground). */
export async function grant(id: string, count = ITEM[id]?.feeds ?? 1): Promise<void> {
  const have = (await db.inventory.get(id))?.count ?? 0
  await db.inventory.put({ id, count: Math.max(0, have + count) })
  changed()
}

/** Everything she owns, kept up to date. */
export function useInventory(): Record<string, number> {
  const [inv, setInv] = useState<Record<string, number>>({})
  useEffect(() => {
    let live = true
    const load = () =>
      db.inventory.toArray().then((rows: InventoryItem[]) => live && setInv(Object.fromEntries(rows.map((r) => [r.id, r.count]))))
    load()
    listeners.add(load)
    return () => {
      live = false
      listeners.delete(load)
    }
  }, [])
  return inv
}
