// Stripe (test mode on staging) through its REST API, so no SDK is needed.
import { DAY, type Env } from './util'
import type { UserRow } from './account'

async function stripe(env: Env, path: string, params: Record<string, string>, method = 'POST') {
  if (!env.STRIPE_SECRET_KEY) throw new Error('Stripe is not set up yet')
  const body = new URLSearchParams(params)
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === 'GET' ? `?${body}` : ''}`, {
    method,
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : body,
  })
  const data = (await res.json()) as Record<string, unknown>
  if (!res.ok) throw new Error(((data.error as { message?: string } | undefined)?.message) ?? `Stripe error ${res.status}`)
  return data
}

async function customerFor(env: Env, u: UserRow): Promise<string> {
  if (u.stripe_customer) return u.stripe_customer
  const c = await stripe(env, 'customers', { 'metadata[user]': u.id })
  await env.DB.prepare('UPDATE users SET stripe_customer = ? WHERE id = ?').bind(c.id, u.id).run()
  return c.id as string
}

/** A Stripe Checkout page for the £1.49/month subscription. */
export async function checkoutUrl(env: Env, u: UserRow, origin: string): Promise<string> {
  if (!env.STRIPE_PRICE_ID) throw new Error('Stripe price is not set up yet')
  const customer = await customerFor(env, u)
  const s = await stripe(env, 'checkout/sessions', {
    mode: 'subscription',
    customer,
    'line_items[0][price]': env.STRIPE_PRICE_ID,
    'line_items[0][quantity]': '1',
    client_reference_id: u.id,
    success_url: `${origin}/#/account?paid=1`,
    cancel_url: `${origin}/#/account`,
  })
  return s.url as string
}

/** Stripe's own page to cancel or change the card. */
export async function portalUrl(env: Env, u: UserRow, origin: string): Promise<string> {
  const customer = await customerFor(env, u)
  const s = await stripe(env, 'billing_portal/sessions', { customer, return_url: `${origin}/#/account` })
  return s.url as string
}

/** Redeeming points while paying by card: the month's price goes on the Stripe balance, so the next invoice is free. */
export async function creditNextMonth(env: Env, u: UserRow) {
  const customer = await customerFor(env, u)
  await stripe(env, `customers/${customer}/balance_transactions`, { amount: '-149', currency: 'gbp', description: 'Paid with points' })
}

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Checks the Stripe-Signature header (within 5 minutes), then keeps the user's paid-until date in step. */
export async function handleWebhook(env: Env, req: Request): Promise<Response> {
  if (!env.STRIPE_WEBHOOK_SECRET) return new Response('not set up', { status: 503 })
  const body = await req.text()
  const header = req.headers.get('stripe-signature') ?? ''
  const t = header.match(/t=(\d+)/)?.[1]
  const sigs = [...header.matchAll(/v1=([0-9a-f]+)/g)].map((m) => m[1])
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return new Response('bad signature', { status: 400 })
  const expected = await hmacHex(env.STRIPE_WEBHOOK_SECRET, `${t}.${body}`)
  if (!sigs.includes(expected)) return new Response('bad signature', { status: 400 })

  const ev = JSON.parse(body) as { type: string; data: { object: Record<string, unknown> } }
  const o = ev.data.object
  if (ev.type === 'invoice.paid') {
    const customer = o.customer as string
    const line = (o.lines as { data: { period: { end: number } }[] } | undefined)?.data?.[0]
    const end = line ? line.period.end * 1000 : Date.now() + 31 * DAY
    await env.DB.prepare('UPDATE users SET paid_until = MAX(paid_until, ?), stripe_subscription = COALESCE(?, stripe_subscription) WHERE stripe_customer = ?')
      .bind(end, (o.subscription as string | null) ?? null, customer)
      .run()
  } else if (ev.type === 'customer.subscription.deleted') {
    await env.DB.prepare('UPDATE users SET stripe_subscription = NULL WHERE stripe_customer = ?').bind(o.customer as string).run()
  }
  return new Response('ok')
}
