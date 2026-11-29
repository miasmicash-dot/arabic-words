// Small helpers shared by the staging API (Cloudflare Pages Functions).

export interface Env {
  DB: D1Database
  /** Stripe test-mode secret key (set with `wrangler pages secret put STRIPE_SECRET_KEY`) */
  STRIPE_SECRET_KEY?: string
  /** Stripe webhook signing secret */
  STRIPE_WEBHOOK_SECRET?: string
  /** Stripe price id of the £1.49/month plan */
  STRIPE_PRICE_ID?: string
}

// minimal D1 types, so this folder needs no extra packages
export interface D1Result<T = unknown> { results: T[]; success: boolean; meta: { changes?: number } }
export interface D1PreparedStatement {
  bind(...v: unknown[]): D1PreparedStatement
  first<T = unknown>(): Promise<T | null>
  all<T = unknown>(): Promise<D1Result<T>>
  run(): Promise<D1Result>
}
export interface D1Database {
  prepare(q: string): D1PreparedStatement
  batch(s: D1PreparedStatement[]): Promise<D1Result[]>
}

export const DAY = 86_400_000
export const TRIAL_DAYS = 14
export const SESSION_DAYS = 60

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } })
}
export const fail = (status: number, error: string) => json({ error }, status)

export function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob(pad)
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}
export const randomId = (bytes = 24) => b64url(crypto.getRandomValues(new Uint8Array(bytes)))

export async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return b64url(new Uint8Array(d))
}

export function cookie(req: Request, name: string): string | null {
  const m = (req.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))
  return m ? decodeURIComponent(m[1]) : null
}

export const sessionCookie = (token: string, maxAgeS: number) => `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeS}`

/** Date key (YYYY-MM-DD) in the user's own time zone, from a getTimezoneOffset() value in minutes. */
export function localDayKey(now: number, tzOffsetMin: number): string {
  return new Date(now - tzOffsetMin * 60_000).toISOString().slice(0, 10)
}
