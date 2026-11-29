import { describe, expect, it } from 'vitest'
import { claimDay, ECON, gift, liveStreak, newWallet, nextStreak, pointsFor, spend, type Wallet } from './economy'
import { shiftKey } from './garden/service'

const done = (dayKey: string) => ({ dayKey, cardsToday: 12, queueCleared: true })

function perfect(days: number, start = '2026-01-01'): Wallet {
  let w = newWallet()
  for (let i = 0; i < days; i++) {
    const r = claimDay(w, done(shiftKey(start, i)))
    if (!r.ok) throw new Error(r.reason)
    w = r.wallet
  }
  return w
}

describe('points', () => {
  it('grow with the streak up to a cap', () => {
    expect(pointsFor(1).total).toBe(25)
    expect(pointsFor(2).total).toBe(27)
    expect(pointsFor(16).bonus).toBe(30)
    expect(pointsFor(40).bonus).toBe(30)
    expect(pointsFor(7).milestone).toBe(25)
  })
  it('a perfect month pays for about one month of the subscription', () => {
    const w = perfect(30)
    expect(w.balance).toBeGreaterThanOrEqual(1450)
    expect(w.balance).toBeLessThanOrEqual(1560)
    expect(w.streak).toBe(30)
  })
  it('never gives more than 80 in a day apart from milestones', () => {
    for (let d = 1; d <= 120; d++) expect(pointsFor(d).base + pointsFor(d).bonus).toBeLessThanOrEqual(80)
  })
})

describe('daily set', () => {
  it('needs the queue cleared and at least 5 answers', () => {
    expect(claimDay(newWallet(), { dayKey: '2026-01-01', cardsToday: 4, queueCleared: true }).ok).toBe(false)
    expect(claimDay(newWallet(), { dayKey: '2026-01-01', cardsToday: 20, queueCleared: false }).ok).toBe(false)
  })
  it('pays once per day', () => {
    const w = perfect(1)
    const again = claimDay(w, done('2026-01-01'))
    expect(again.ok).toBe(false)
    expect(again.wallet.balance).toBe(25)
  })
})

describe('streak', () => {
  it('breaks after a missed day', () => {
    expect(nextStreak('2026-01-01', 5, '2026-01-02', 0).streak).toBe(6)
    expect(nextStreak('2026-01-01', 5, '2026-01-03', 0).streak).toBe(1)
  })
  it('a freeze saves one missed day', () => {
    expect(nextStreak('2026-01-01', 5, '2026-01-03', 1)).toEqual({ streak: 6, freezesUsed: 1 })
    expect(nextStreak('2026-01-01', 5, '2026-01-04', 1).streak).toBe(1)
  })
  it('shows 0 once broken', () => {
    const w = perfect(3)
    expect(liveStreak(w, '2026-01-04')).toBe(3)
    expect(liveStreak(w, '2026-01-05')).toBe(0)
  })
})

describe('spending', () => {
  it('refuses what she cannot afford', () => {
    const w = gift(newWallet(), ECON.welcome, 'welcome')
    expect(spend(w, 150, 'buy', 'x')).toBeNull()
    expect(spend(w, 40, 'buy', 'x')?.balance).toBe(60)
  })
  it('gives the welcome gift only once', () => {
    const w = gift(gift(newWallet(), 100, 'welcome'), 100, 'welcome')
    expect(w.balance).toBe(100)
  })
})

describe('late claims', () => {
  it('never pays for a day before the last paid one', () => {
    const w = perfect(3)
    expect(claimDay(w, done('2026-01-02')).ok).toBe(false)
  })
})
