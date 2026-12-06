// Special trees grow one stage with every finished daily set. Imports only the database, so the wallet can call it
// without an import cycle.
import { db } from '../db'

/** How many growth stages a special tree has (0 = just planted .. TREE_STAGES - 1 = grown). */
export const TREE_STAGES = 6

const listeners = new Set<() => void>()
export const onPlotsChanged = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const plotsChanged = () => listeners.forEach((f) => f())

/** Called once when today's daily set is paid: every planted tree grows a stage. */
export async function growPlots(): Promise<void> {
  const plots = await db.plots.toArray()
  if (!plots.length) return
  await db.plots.bulkPut(plots.map((p) => ({ ...p, growth: Math.min(TREE_STAGES - 1, p.growth + 1) })))
  plotsChanged()
}
