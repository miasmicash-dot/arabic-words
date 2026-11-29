// The staging API: accounts (passkeys), points, the shop and the subscription. One file routes every /api/* call.
import { ECON } from '../../src/economy'
import { buyItem, claim, currentUser, endSession, getUser, newSession, publicUser, type ClaimBody } from '../_lib/account'
import { loginOptions, loginVerify, registerOptions, registerVerify } from '../_lib/passkeys'
import { checkoutUrl, creditNextMonth, handleWebhook, portalUrl } from '../_lib/stripe'
import { DAY, SESSION_DAYS, fail, json, localDayKey, randomId, sessionCookie, sha256, type Env } from '../_lib/util'

interface Ctx {
  request: Request
  env: Env
  params: { path?: string[] }
}

export async function onRequest({ request: req, env, params }: Ctx): Promise<Response> {
  const route = `${req.method} ${(params.path ?? []).join('/')}`
  const url = new URL(req.url)

  // Stripe calls this one itself, with its own signature
  if (route === 'POST stripe-webhook') return handleWebhook(env, req)

  // everything else only from our own pages
  if (req.method !== 'GET') {
    const from = req.headers.get('origin')
    if (from && from !== url.origin) return fail(403, 'wrong origin')
  }
  const body = req.method === 'GET' || req.method === 'DELETE' ? {} : ((await req.json().catch(() => ({}))) as Record<string, unknown>)
  const user = await currentUser(env, req)
  const signedIn = (token: string, data: unknown) => json(data, 200, { 'set-cookie': sessionCookie(token, SESSION_DAYS * 86400) })

  try {
    switch (route) {
      // ----- accounts -----
      case 'POST register/options':
        return json(await registerOptions(env, req, user?.id))
      case 'POST register/verify': {
        const r = await registerVerify(env, req, String(body.challengeId), body.response as never, user?.id)
        if (!r.ok) return fail(400, r.reason)
        return r.token ? signedIn(r.token, { ok: true, recovery: r.recovery }) : json({ ok: true })
      }
      case 'POST login/options':
        return json(await loginOptions(env, req))
      case 'POST login/verify': {
        const r = await loginVerify(env, req, String(body.challengeId), body.response as never)
        return r.ok ? signedIn(r.token, { ok: true }) : fail(400, r.reason)
      }
      case 'POST recover': {
        const code = String(body.code ?? '').trim()
        const u = code && (await env.DB.prepare('SELECT id FROM users WHERE recovery_hash = ?').bind(await sha256(code)).first<{ id: string }>())
        if (!u) return fail(400, 'That recovery code is not right.')
        const fresh = randomId(15)
        await env.DB.prepare('UPDATE users SET recovery_hash = ? WHERE id = ?').bind(await sha256(fresh), u.id).run()
        return signedIn(await newSession(env, u.id), { ok: true, recovery: fresh })
      }
      case 'POST logout':
        await endSession(env, req)
        return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) })
      case 'GET me':
        return user ? json(publicUser(user)) : fail(401, 'signed out')
      case 'DELETE account':
        if (!user) return fail(401, 'signed out')
        await env.DB.batch([
          env.DB.prepare('DELETE FROM ledger WHERE user_id = ?').bind(user.id),
          env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
          env.DB.prepare('DELETE FROM passkeys WHERE user_id = ?').bind(user.id),
          env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
        ])
        return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) })
    }

    if (!user) return fail(401, 'signed out')

    switch (route) {
      // ----- points -----
      case 'POST claim-day': {
        const b = body as unknown as ClaimBody
        const today = localDayKey(Date.now(), Number(b.tzOffset) || 0)
        const r = await claim(env, user, b, today)
        return json(r, r.ok ? 200 : 409)
      }
      case 'POST buy': {
        const r = await buyItem(env, user, String(body.item), String(body.ref ?? Date.now()))
        return json(r, r.ok ? 200 : 409)
      }
      case 'POST redeem-month': {
        if (user.balance < ECON.monthPrice) return fail(409, 'funds')
        const now = Date.now()
        const res = await env.DB.prepare('UPDATE users SET balance = balance - ? WHERE id = ? AND balance >= ?').bind(ECON.monthPrice, user.id, ECON.monthPrice).run()
        if (!res.meta.changes) return fail(409, 'funds')
        if (user.stripe_subscription) await creditNextMonth(env, user)
        else await env.DB.prepare('UPDATE users SET paid_until = ? WHERE id = ?').bind(Math.max(now, user.paid_until) + 30 * DAY, user.id).run()
        await env.DB.prepare('INSERT INTO ledger (user_id, kind, ref, points, created) VALUES (?, ?, ?, ?, ?)').bind(user.id, 'redeem', `month@${now}`, -ECON.monthPrice, now).run()
        return json({ ok: true, viaCard: !!user.stripe_subscription, me: publicUser((await getUser(env, user.id))!) })
      }
      case 'GET ledger': {
        const rows = await env.DB.prepare('SELECT kind, ref, points, created FROM ledger WHERE user_id = ? ORDER BY created DESC LIMIT 100').bind(user.id).all()
        return json(rows.results)
      }
      // ----- subscription -----
      case 'POST checkout':
        return json({ url: await checkoutUrl(env, user, url.origin) })
      case 'POST portal':
        return json({ url: await portalUrl(env, user, url.origin) })
    }
    return fail(404, 'not found')
  } catch (e) {
    return fail(500, e instanceof Error ? e.message : 'server error')
  }
}
