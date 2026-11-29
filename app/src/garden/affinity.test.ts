import { describe, expect, it } from 'vitest'
import { blank, boostFor, FEED_POINTS, feed, groupSize, LEVELS, levelNow, levelOf, pointsNow, progressOf, residents } from './affinity'

describe('affinity', () => {
  it('adds points once per day per species', () => {
    let a = feed(undefined, 'rabbit', 'food-carrots', '2026-05-01')
    expect(a.gained).toBe(FEED_POINTS)
    expect(a.unlocked).toBe(true)
    a = feed(a.next, 'rabbit', 'food-carrots', '2026-05-01')
    expect(a.gained).toBe(0)
    expect(a.unlocked).toBe(false)
    expect(a.next.points).toBe(FEED_POINTS)
    a = feed(a.next, 'rabbit', 'food-carrots', '2026-05-02')
    expect(a.next.points).toBe(FEED_POINTS * 2)
  })

  it('remembers each food once (unlocks its feeding animation)', () => {
    let a = feed(undefined, 'horse', 'food-carrots', '2026-05-01').next
    const r = feed(a, 'horse', 'food-apples', '2026-05-01')
    expect(r.unlocked).toBe(true)
    a = r.next
    expect(a.seen).toEqual(['food-carrots', 'food-apples'])
    expect(feed(a, 'horse', 'food-apples', '2026-05-03').unlocked).toBe(false)
  })

  it('fades slowly after a week without food', () => {
    const a = { ...blank('deer'), points: 60, lastFedDay: '2026-05-01' }
    expect(pointsNow(a, '2026-05-08')).toBe(60)
    expect(pointsNow(a, '2026-05-09')).toBe(58)
    expect(pointsNow(a, '2026-06-30')).toBe(0)
    expect(levelNow(a, '2026-05-05')).toBe(3)
    // feeding again after a long gap starts from the faded points
    expect(feed(a, 'deer', 'food-apples', '2026-05-11').next.points).toBe(60 - 3 * 2 + FEED_POINTS)
  })

  it('has five levels', () => {
    expect(levelOf(0)).toBe(0)
    expect(levelOf(LEVELS[0])).toBe(1)
    expect(levelOf(LEVELS[2] - 1)).toBe(2)
    expect(levelOf(LEVELS[4])).toBe(5)
    expect(levelOf(10_000)).toBe(5)
    expect(progressOf(LEVELS[4] + 50)).toBe(1)
    expect(progressOf((LEVELS[0] + LEVELS[1]) / 2)).toBeCloseTo(0.5)
  })

  it('brings bigger groups as fondness grows', () => {
    expect([0, 1, 2, 3].map((l) => groupSize(l))).toEqual([1, 1, 2, 3])
    expect([groupSize(4, 0), groupSize(4, 1)].sort()).toEqual([4, 5])
    expect(groupSize(5, 3)).toBe(5)
    expect(residents(0)).toBe(0)
    expect(residents(5)).toBe(5)
    expect(boostFor(0)).toBe(1)
    expect(boostFor(4)).toBeGreaterThan(boostFor(1))
  })
})
