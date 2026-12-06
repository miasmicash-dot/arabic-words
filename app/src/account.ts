// Accounts on the staging site: passkey sign-in, the server's points, the trial and the subscription.
// Only used when the build talks to the staging server (VITE_SERVER=1); otherwise the phone keeps points itself.
import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { useEffect, useState } from 'react'
import type { Settings } from './db'

export const SERVER = import.meta.env.VITE_SERVER === '1'

export interface Me {
  id: string
  balance: number
  streak: number
  lastSetDay: string | null
  freezes: number
  earnedTotal: number
  trialEnd: number
  paidUntil: number
  subscribed: boolean
  active: boolean
  inTrial: boolean
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T = unknown>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  // anything that isn't the server's JSON (an offline page, a captive portal) counts as unreachable
  if (!(res.headers.get('content-type') ?? '').includes('application/json')) throw new ApiError(0, 'The server could not be reached.')
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; reason?: string }
  if (!res.ok && res.status !== 409) throw new ApiError(res.status, data.error ?? `Error ${res.status}`)
  return data
}

// ----- the signed-in learner, cached so the app works offline -----
const KEY = 'account-me'
const listeners = new Set<() => void>()
let cached: Me | null = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Me | null
  } catch {
    return null
  }
})()

function setMe(me: Me | null) {
  cached = me
  try {
    if (me) localStorage.setItem(KEY, JSON.stringify(me))
    else localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f())
}

export const cachedMe = () => cached

// ----- people who used the app before accounts -----
// Entering the secret code (101) on the Account screen lets this phone carry on as before: no sign-up, no trial or
// paywall, and points, shop items and all progress stay on the phone. Signing in later still works.
const LEGACY_KEY = 'legacy-access'
export const LEGACY_CODE = '101'
export const isLegacy = () => {
  try {
    return localStorage.getItem(LEGACY_KEY) === '1'
  } catch {
    return false
  }
}
export function applyLegacyCode(code: string): boolean {
  if (code.trim() !== LEGACY_CODE) return false
  try {
    localStorage.setItem(LEGACY_KEY, '1')
  } catch {
    return false
  }
  listeners.forEach((f) => f())
  return true
}
/** True when points and purchases go through the server: the staging build, unless this phone uses its old account and isn't signed in. */
export const serverMode = () => SERVER && (cached !== null || !isLegacy())

/** Refreshes the learner from the server (null when signed out; the cached copy when offline). */
export async function refreshMe(): Promise<Me | null> {
  try {
    setMe(await api<Me>('me'))
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) setMe(null)
  }
  return cached
}

export function useMe(): Me | null {
  const [me, set] = useState(cached)
  useEffect(() => {
    const on = () => set(cached)
    listeners.add(on)
    if (SERVER) refreshMe()
    return () => {
      listeners.delete(on)
    }
  }, [])
  return me
}

/** After the trial, without an active month, no new words are introduced (reviews of known words still run). */
export function effectiveSettings(s: Settings): Settings {
  if (!SERVER || isLegacy()) return s
  return cached && cached.active ? s : { ...s, dailyNewLimit: 0 }
}

// ----- passkeys -----

/** Creates the account with a new passkey. Returns the one-time recovery code. */
export async function signUp(): Promise<string> {
  const { options, challengeId } = await api<{ options: never; challengeId: string }>('register/options', {})
  const response = await startRegistration({ optionsJSON: options })
  const r = await api<{ ok: boolean; recovery?: string; error?: string }>('register/verify', { challengeId, response })
  await refreshMe()
  return r.recovery ?? ''
}

/** Adds another passkey to the signed-in account (for a second device). */
export async function addPasskey(): Promise<void> {
  const { options, challengeId } = await api<{ options: never; challengeId: string }>('register/options', {})
  const response = await startRegistration({ optionsJSON: options })
  await api('register/verify', { challengeId, response })
}

export async function signIn(): Promise<void> {
  const { options, challengeId } = await api<{ options: never; challengeId: string }>('login/options', {})
  const response = await startAuthentication({ optionsJSON: options })
  await api('login/verify', { challengeId, response })
  await refreshMe()
}

/** Signs in with the recovery code; returns the new code that replaces it. */
export async function recover(code: string): Promise<string> {
  const r = await api<{ recovery: string }>('recover', { code })
  await refreshMe()
  return r.recovery
}

export async function signOut(): Promise<void> {
  await api('logout', {})
  setMe(null)
}

export async function deleteAccount(): Promise<void> {
  await api('account', undefined, 'DELETE')
  setMe(null)
}

// ----- points and the subscription -----

export interface ServerClaim {
  ok: boolean
  reason?: string
  points?: { base: number; bonus: number; milestone: number; total: number }
  streak?: number
  freezesUsed?: number
  balance?: number
}

export const claimOnServer = (b: { dayKey: string; cardsToday: number; queueCleared: boolean; durationMs: number }) =>
  api<ServerClaim>('claim-day', { ...b, tzOffset: new Date().getTimezoneOffset() })

export const buyOnServer = (item: string, ref: string) => api<{ ok: boolean; reason?: string; balance?: number }>('buy', { item, ref })

export async function redeemMonth(): Promise<{ ok: boolean; viaCard?: boolean; error?: string }> {
  const r = await api<{ ok: boolean; viaCard?: boolean; error?: string; me?: Me }>('redeem-month', {})
  if (r.me) setMe(r.me)
  return r
}

export async function openCheckout() {
  const { url } = await api<{ url: string }>('checkout', {})
  location.href = url
}

export async function openPortal() {
  const { url } = await api<{ url: string }>('portal', {})
  location.href = url
}
