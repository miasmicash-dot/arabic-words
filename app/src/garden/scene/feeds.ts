// One place to ask "what does this animal do when it eats this food?". A food-specific story (feeding-more.tsx)
// wins over the species' general feeding story (feeding.tsx). Used by the cast, the scene, the Journal and the tests.
import { FEEDS, type FeedDef } from './feeding'
import { MORE_FEEDS } from './feeding-more'
import { FOODS, ITEM } from '../../shop/catalog'

export function feedDef(sp: string, food: string): FeedDef | undefined {
  return MORE_FEEDS[`${sp}|${food}`] ?? FEEDS[sp]
}

/** The species a food brings that have a feeding story. */
export function eatersOf(food: string): string[] {
  return (ITEM[food]?.species ?? []).filter((sp) => !!feedDef(sp, food))
}

/** Can this species come to eat this food right now? (pond and bank food need the pond) */
export function canEatNow(sp: string, food: string, pond: boolean): boolean {
  const d = feedDef(sp, food)
  if (!d) return false
  const spot = d.spot(food)
  return pond || (spot !== 'pond' && spot !== 'bank')
}

/** Every feeding animation there is: one per (species, food) pair in the shop. */
export function allFeeds(): { sp: string; food: string; def: FeedDef }[] {
  const out: { sp: string; food: string; def: FeedDef }[] = []
  for (const f of FOODS) for (const sp of f.species ?? []) {
    const def = feedDef(sp, f.id)
    if (def) out.push({ sp, food: f.id, def })
  }
  return out
}
