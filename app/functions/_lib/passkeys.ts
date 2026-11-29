// Passkey sign-up and sign-in (Face ID / fingerprint). No passwords, no email.
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { createUser, newSession } from './account'
import { b64url, fromB64url, randomId, type Env } from './util'

const RP_NAME = 'Arabic Words'

function rp(req: Request) {
  const url = new URL(req.url)
  return { rpID: url.hostname, origin: url.origin }
}

async function saveChallenge(env: Env, challenge: string, userId: string | null): Promise<string> {
  const id = randomId(16)
  await env.DB.prepare('INSERT INTO challenges (id, challenge, user_id, expires) VALUES (?, ?, ?, ?)').bind(id, challenge, userId, Date.now() + 5 * 60_000).run()
  return id
}

async function takeChallenge(env: Env, id: string): Promise<{ challenge: string; user_id: string | null } | null> {
  const row = await env.DB.prepare('SELECT challenge, user_id, expires FROM challenges WHERE id = ?').bind(id).first<{ challenge: string; user_id: string | null; expires: number }>()
  await env.DB.prepare('DELETE FROM challenges WHERE id = ? OR expires < ?').bind(id, Date.now()).run()
  return row && row.expires > Date.now() ? row : null
}

export async function registerOptions(env: Env, req: Request, existingUserId?: string) {
  const { rpID } = rp(req)
  const userId = existingUserId ?? randomId(16)
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userName: `Learner ${userId.slice(0, 6)}`,
    userDisplayName: 'Arabic learner',
    userID: fromB64url(userId),
    attestationType: 'none',
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  })
  const challengeId = await saveChallenge(env, options.challenge, userId)
  return { options, challengeId }
}

/** Verifies a new passkey. For a new learner this also creates the account (with its trial) and signs in. */
export async function registerVerify(env: Env, req: Request, challengeId: string, response: RegistrationResponseJSON, signedInUserId?: string) {
  const ch = await takeChallenge(env, challengeId)
  if (!ch || !ch.user_id) return { ok: false as const, reason: 'expired' }
  const { rpID, origin } = rp(req)
  const v = await verifyRegistrationResponse({ response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID })
  if (!v.verified || !v.registrationInfo) return { ok: false as const, reason: 'not-verified' }
  const cred = v.registrationInfo.credential
  let recovery: string | undefined
  if (signedInUserId) {
    if (signedInUserId !== ch.user_id) return { ok: false as const, reason: 'mismatch' }
  } else {
    recovery = (await createUser(env, ch.user_id)).recovery
  }
  await env.DB.prepare('INSERT INTO passkeys (id, user_id, public_key, counter, transports, created) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(cred.id, ch.user_id, b64url(cred.publicKey), cred.counter, JSON.stringify(cred.transports ?? []), Date.now())
    .run()
  const token = signedInUserId ? null : await newSession(env, ch.user_id)
  return { ok: true as const, userId: ch.user_id, token, recovery }
}

export async function loginOptions(env: Env, req: Request) {
  const { rpID } = rp(req)
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' })
  const challengeId = await saveChallenge(env, options.challenge, null)
  return { options, challengeId }
}

export async function loginVerify(env: Env, req: Request, challengeId: string, response: AuthenticationResponseJSON) {
  const ch = await takeChallenge(env, challengeId)
  if (!ch) return { ok: false as const, reason: 'expired' }
  const key = await env.DB.prepare('SELECT id, user_id, public_key, counter, transports FROM passkeys WHERE id = ?')
    .bind(response.id)
    .first<{ id: string; user_id: string; public_key: string; counter: number; transports: string | null }>()
  if (!key) return { ok: false as const, reason: 'unknown-passkey' }
  const { rpID, origin } = rp(req)
  const v = await verifyAuthenticationResponse({
    response,
    expectedChallenge: ch.challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: { id: key.id, publicKey: fromB64url(key.public_key), counter: key.counter, transports: key.transports ? JSON.parse(key.transports) : undefined },
  })
  if (!v.verified) return { ok: false as const, reason: 'not-verified' }
  await env.DB.prepare('UPDATE passkeys SET counter = ? WHERE id = ?').bind(v.authenticationInfo.newCounter, key.id).run()
  return { ok: true as const, token: await newSession(env, key.user_id) }
}
