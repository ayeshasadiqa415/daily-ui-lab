export type Scenario = 'normal' | 'forged-callback' | 'stolen-code' | 'reused-code' | 'replayed-token'

export const SCENARIOS: { value: Scenario; label: string }[] = [
  { value: 'normal', label: 'Normal sign-in' },
  { value: 'forged-callback', label: 'Forged callback' },
  { value: 'stolen-code', label: 'Stolen code' },
  { value: 'reused-code', label: 'Code used twice' },
  { value: 'replayed-token', label: 'Replayed ID token' },
]

export interface Check {
  label: string
  ok: boolean
}

export interface Step {
  title: string
  why: string
  detail: string
  checks: Check[]
}

export interface Flow {
  /** Ends early when a check fails, as a real sign-in would. */
  steps: Step[]
  signedIn: boolean
  outcome: string
}

const ISSUER = 'https://id.example'
const CLIENT_ID = 'demo-app'
const REDIRECT_URI = 'https://app.example/callback'
const SIGNING = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' }

const utf8 = (text: string) => new TextEncoder().encode(text)

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

/** 32 random bytes, which gives the 43 characters RFC 7636 asks for as a minimum. */
export const randomToken = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)))

/** The S256 code challenge from RFC 7636. */
export async function challengeFor(verifier: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(verifier))))
}

interface Grant {
  challenge: string
  nonce: string
  expiresAt: number
}

interface Claims {
  iss: string
  aud: string
  sub: string
  nonce: string
  iat: number
  exp: number
}

/** An identity provider that lives in memory but applies the real rules. */
export class DemoProvider {
  private readonly grants = new Map<string, Grant>()

  private constructor(private readonly keys: CryptoKeyPair) {}

  static async create(): Promise<DemoProvider> {
    return new DemoProvider(await crypto.subtle.generateKey(SIGNING, false, ['sign', 'verify']))
  }

  get publicKey(): CryptoKey {
    return this.keys.publicKey
  }

  authorize(challenge: string, nonce: string, now: number): string {
    const code = randomToken()
    this.grants.set(code, { challenge, nonce, expiresAt: now + 60 })
    return code
  }

  /** Returns an ID token, or null for the invalid_grant error. */
  async exchange(code: string, verifier: string, now: number): Promise<string | null> {
    const grant = this.grants.get(code)
    this.grants.delete(code) // A code works once, even if the attempt fails.
    if (!grant || now >= grant.expiresAt || (await challengeFor(verifier)) !== grant.challenge) return null
    return this.sign({ iss: ISSUER, aud: CLIENT_ID, sub: 'user-1042', nonce: grant.nonce, iat: now, exp: now + 300 })
  }

  private async sign(claims: Claims): Promise<string> {
    const body = [{ alg: 'ES256', typ: 'JWT' }, claims].map((part) => base64Url(utf8(JSON.stringify(part)))).join('.')
    const signature = await crypto.subtle.sign(SIGNING, this.keys.privateKey, utf8(body))
    return `${body}.${base64Url(new Uint8Array(signature))}`
  }
}

export async function checkIdToken(token: string, publicKey: CryptoKey, nonce: string, now: number) {
  const [header, payload, signature] = token.split('.')
  const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as Claims
  const signed = await crypto.subtle.verify(SIGNING, publicKey, fromBase64Url(signature), utf8(`${header}.${payload}`))
  const checks: Check[] = [
    { label: 'The signature matches the provider’s public key', ok: signed },
    { label: 'iss is the provider we asked', ok: claims.iss === ISSUER },
    { label: 'aud is this app', ok: claims.aud === CLIENT_ID },
    { label: 'exp is still in the future', ok: claims.exp > now },
    { label: 'nonce is the one we sent', ok: claims.nonce === nonce },
  ]
  return { claims, checks }
}

const list = (values: Record<string, string>): string =>
  Object.entries(values).map(([key, value]) => `${key} = ${value}`).join('\n')

const failed = (step: Step): boolean => step.checks.some((c) => !c.ok)

/** Runs one whole sign-in with fresh values. `now` is in seconds, as in a JWT. */
export async function runFlow(scenario: Scenario, now = Math.floor(Date.now() / 1000)): Promise<Flow> {
  const provider = await DemoProvider.create()
  const steps: Step[] = []
  const stop = (outcome: string): Flow => ({ steps, signedIn: false, outcome })

  const verifier = randomToken()
  const challenge = await challengeFor(verifier)
  const state = randomToken()
  const nonce = randomToken()
  steps.push({
    title: 'Create one-time values',
    why: 'The app makes these for this sign-in only. The verifier stays secret in the app. The challenge is its SHA-256 hash, so it can be shared without giving the verifier away.',
    detail: list({ code_verifier: verifier, code_challenge: challenge, state, nonce }),
    checks: [],
  })

  steps.push({
    title: 'Send the user to the provider',
    why: 'The browser leaves the app, so the password is only ever typed at the provider. The provider remembers the challenge and the nonce.',
    detail: `GET ${ISSUER}/authorize\n\n${list({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      scope: 'openid',
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    })}`,
    checks: [],
  })

  const code = provider.authorize(challenge, nonce, now)
  const returnedState = scenario === 'forged-callback' ? randomToken() : state
  const callback: Step = {
    title: 'Receive the callback',
    why: 'The provider sends the browser back with a short-lived code. The app first compares state, to be sure that this callback answers its own request.',
    detail: `GET ${REDIRECT_URI}\n\n${list({ code, state: returnedState })}`,
    checks: [{ label: 'state is the one we sent', ok: returnedState === state }],
  }
  steps.push(callback)
  if (failed(callback)) {
    return stop('An attacker tried to finish their own sign-in in this browser. They could not know the state, so the app dropped the callback.')
  }

  if (scenario === 'reused-code') await provider.exchange(code, verifier, now)
  const sentVerifier = scenario === 'stolen-code' ? randomToken() : verifier
  let idToken = await provider.exchange(code, sentVerifier, now)
  const exchange: Step = {
    title: 'Exchange the code',
    why: 'The verifier proves that whoever sends the code also started the sign-in. The provider hashes it and compares the result with the challenge from step 2.',
    detail: `POST ${ISSUER}/token\n\n${list({
      grant_type: 'authorization_code',
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code,
      code_verifier: sentVerifier,
    })}\n\n${idToken ? '200 OK' : '400 Bad Request\n\nerror = invalid_grant'}`,
    checks: [
      { label: 'The code has not been used before', ok: scenario !== 'reused-code' },
      { label: 'The hashed verifier matches the challenge', ok: (await challengeFor(sentVerifier)) === challenge },
    ],
  }
  steps.push(exchange)
  if (!idToken) {
    return stop(
      scenario === 'stolen-code'
        ? 'An attacker copied the code from the callback, but not the verifier, which never appears in a URL. The provider refused the code.'
        : 'The code had already been exchanged once, so the provider refused it the second time.',
    )
  }

  if (scenario === 'replayed-token') {
    const oldVerifier = randomToken()
    const oldCode = provider.authorize(await challengeFor(oldVerifier), randomToken(), now)
    idToken = (await provider.exchange(oldCode, oldVerifier, now))!
  }
  const { claims, checks } = await checkIdToken(idToken, provider.publicKey, nonce, now)
  const verify: Step = {
    title: 'Check the ID token',
    why: 'The ID token says who signed in. The app trusts it only after every check passes.',
    detail: JSON.stringify(claims, null, 2),
    checks,
  }
  steps.push(verify)
  if (failed(verify)) {
    return stop('The token is genuine, but it was issued for an earlier sign-in. Its nonce gives that away, so the app refused it.')
  }
  return { steps, signedIn: true, outcome: `${claims.sub} is signed in.` }
}
