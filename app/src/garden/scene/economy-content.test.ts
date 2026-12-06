import { describe, expect, it } from 'vitest'
import { rng } from './ink'
import { palette } from './palette'
import { CAST, NOT_SPECIES, SPECIES_IDS } from './cast'
import { FEEDS, placeFood } from './feeding'
import { MORE_FEEDS } from './feeding-more'
import { allFeeds, canEatNow, eatersOf, feedDef } from './feeds'
import { HOME_CAST, HOME_OF } from './lives-here'
import { PIECE_CAST, PIECE_VISITS } from './pieces-cast'
import { PIECE_ART } from './Pieces'
import { PLOT_AT } from './Trees'
import { CATALOG, EXTRAS, FOODS, PIECES, TREES } from '../../shop/catalog'
import type { Ctx, FeedArg } from './kit'
import type { Env } from './director'
import type { Beat } from './actor'

const ctx: Ctx = {
  pal: palette(12, 'sunny'),
  plant: { x: 620, y: 566, h: 400, tree: true },
  view: { x0: 0, x1: 1000 },
  burrow: true,
  stage: 10,
  call: () => {},
  still: false,
  daily: null,
}
const env = (has: Record<string, boolean> = {}): Env => ({ life: 1, mode: 'day', wet: false, grey: false, pond: true, stage: 10, nightLife: true, has })

/** foods added after the first twelve: each must bring its own new story for every species */
const NEW_FOODS = ['food-berries', 'food-sunflower', 'food-clover', 'food-peas', 'food-pumpkin', 'food-seedcake', 'food-crickets']

describe('feeding stories', () => {
  it('every species a food brings is in the garden and has a feeding story for it', () => {
    for (const f of FOODS) {
      expect(f.species?.length, f.id).toBeGreaterThan(0)
      for (const sp of f.species!) {
        expect(CAST[sp], `${sp} (${f.id}) is not in the cast`).toBeTruthy()
        expect(feedDef(sp, f.id), `${sp} has no story for ${f.id}`).toBeTruthy()
      }
      expect(eatersOf(f.id)).toEqual(f.species)
    }
  })

  it('the newer foods each have their own story, not a copy of another', () => {
    expect(NEW_FOODS.length).toBeGreaterThanOrEqual(6)
    const comps = new Set(Object.values(FEEDS).map((d) => d.Comp))
    for (const id of NEW_FOODS) {
      const f = FOODS.find((x) => x.id === id)
      expect(f, id).toBeTruthy()
      for (const sp of f!.species!) {
        const def = MORE_FEEDS[`${sp}|${id}`]
        expect(def, `${sp}|${id}`).toBeTruthy()
        expect(comps.has(def.Comp), `${sp}|${id} reuses an older story`).toBe(false)
      }
    }
    expect(new Set(Object.values(MORE_FEEDS).map((d) => d.Comp)).size).toBe(Object.keys(MORE_FEEDS).length)
  })

  it('every story with a script runs to an end in a sensible time, eating the food it came for', () => {
    for (const { sp, food, def } of allFeeds()) {
      const story = (def.Comp as unknown as { story?: (r: ReturnType<typeof rng>, c: Ctx, f: FeedArg) => Beat[] }).story
      if (!story) continue
      for (const special of [false, true]) {
        const { at } = placeFood(def.spot(food), ctx, rng(3))
        const beats = story(rng(7), ctx, { food, at, special })
        const ms = beats.reduce((a, b) => a + b.ms, 0)
        expect(beats.every((b) => Number.isFinite(b.ms) && (!b.to || (Number.isFinite(b.to[0]) && Number.isFinite(b.to[1])))), `${sp}|${food}`).toBe(true)
        expect(ms, `${sp}|${food} lasts ${ms}ms`).toBeLessThan(90000)
        expect(beats.some((b) => b.call === 'bite' || b.call === 'take'), `${sp}|${food} never eats`).toBe(true)
      }
    }
  })

  it('pond food is not offered when the pond has dried up', () => {
    expect(canEatNow('duck', 'food-peas', false)).toBe(false)
    expect(canEatNow('duck', 'food-peas', true)).toBe(true)
    expect(canEatNow('rabbit', 'food-clover', false)).toBe(true)
  })
})

describe('garden pieces', () => {
  it('every shop piece has its own drawing and at least one visit', () => {
    expect(PIECES.length).toBeGreaterThanOrEqual(13)
    for (const p of PIECES) {
      expect(PIECE_ART.has(p.id), `${p.id} has no art`).toBe(true)
      expect(PIECE_VISITS[p.id]?.length, `${p.id} has no visit`).toBeGreaterThan(0)
    }
  })

  it('a piece visit only comes while she owns the piece, and never takes a species name', () => {
    for (const [id, v] of Object.entries(PIECE_CAST)) {
      expect(NOT_SPECIES.has(id)).toBe(true)
      expect(SPECIES_IDS).not.toContain(id)
      expect(v.need!(env()), id).toBe(false)
      expect(v.need!({ ...env({ [v.piece]: true }), mode: v.when === 'night' ? 'night' : 'day' }), id).toBe(true)
    }
  })
})

describe('lives here', () => {
  it('at least six species have their own family story, unlocked by reaching level 5', () => {
    expect(Object.keys(HOME_CAST).length).toBeGreaterThanOrEqual(6)
    for (const [id, v] of Object.entries(HOME_CAST)) {
      expect(CAST[v.of], v.of).toBeTruthy()
      expect(HOME_OF[v.of]).toBe(id)
      expect(NOT_SPECIES.has(id)).toBe(true)
      expect(v.need!(env())).toBe(false)
      expect(v.need!(env({ [`home:${v.of}`]: true }))).toBe(true)
    }
  })
})

describe('shop', () => {
  it('prices follow the peg', () => {
    const within = (items: { id: string; price: number }[], lo: number, hi: number) => {
      for (const i of items) {
        expect(i.price, i.id).toBeGreaterThanOrEqual(lo)
        expect(i.price, i.id).toBeLessThanOrEqual(hi)
      }
    }
    within(FOODS, 15, 40)
    within(PIECES, 100, 400)
    within(TREES, 300, 700)
  })

  it('ids are unique and every tree has a plot to grow in', () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length)
    expect(Object.keys(PLOT_AT)).toHaveLength(6)
    expect(EXTRAS.length).toBeGreaterThan(0)
  })

  it('nothing unsuitable: no pork, alcohol, dogs or pigs, and no music', () => {
    const text = [...CATALOG.map((i) => `${i.name} ${i.blurb}`), ...Object.values(CAST).map((c) => `${c.name} ${c.tale}`)].join(' ').toLowerCase()
    for (const w of ['pork', 'bacon', 'lard', 'suet', 'wine', 'beer', 'alcohol', ' pig', ' dog', 'puppy', 'chime', 'music', 'song box']) expect(text.includes(w), w).toBe(false)
  })
})
