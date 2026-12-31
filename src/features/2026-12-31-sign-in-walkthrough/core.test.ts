import { describe, expect, it } from 'vitest'
import { challengeFor, checkIdToken, DemoProvider, randomToken, runFlow, type Scenario } from './core'

const NOW = 1_800_000_000

describe('PKCE values', () => {
  it('matches the example in RFC 7636, appendix B', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })

  it('creates a different URL-safe token each time', () => {
    const tokens = Array.from({ length: 50 }, randomToken)
    expect(new Set(tokens).size).toBe(50)
    for (const token of tokens) expect(token).toMatch(/^[\w-]{43}$/)
  })
})

describe('DemoProvider', () => {
  it('gives a token once for the right verifier', async () => {
    const provider = await DemoProvider.create()
    const code = provider.authorize(await challengeFor('secret'), 'n', NOW)
    expect(await provider.exchange(code, 'secret', NOW)).not.toBeNull()
    expect(await provider.exchange(code, 'secret', NOW)).toBeNull()
  })

  it('refuses a wrong verifier, an expired code and an unknown code', async () => {
    const provider = await DemoProvider.create()
    const challenge = await challengeFor('secret')
    expect(await provider.exchange(provider.authorize(challenge, 'n', NOW), 'guess', NOW)).toBeNull()
    expect(await provider.exchange(provider.authorize(challenge, 'n', NOW), 'secret', NOW + 60)).toBeNull()
    expect(await provider.exchange('made-up', 'secret', NOW)).toBeNull()
  })
})

describe('checkIdToken', () => {
  const failing = async (token: string, key: CryptoKey, nonce: string, now: number) =>
    (await checkIdToken(token, key, nonce, now)).checks.filter((c) => !c.ok).map((c) => c.label.split(' ')[0])

  it('catches a changed claim, another key, an expired token and a wrong nonce', async () => {
    const provider = await DemoProvider.create()
    const code = provider.authorize(await challengeFor('secret'), 'n', NOW)
    const token = (await provider.exchange(code, 'secret', NOW))!
    const [header, payload, signature] = token.split('.')
    const changed = btoa(atob(payload.replaceAll('-', '+').replaceAll('_', '/')).replace('user-1042', 'user-0001'))
      .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

    expect(await failing(token, provider.publicKey, 'n', NOW)).toEqual([])
    expect(await failing([header, changed, signature].join('.'), provider.publicKey, 'n', NOW)).toEqual(['The'])
    expect(await failing(token, (await DemoProvider.create()).publicKey, 'n', NOW)).toEqual(['The'])
    expect(await failing(token, provider.publicKey, 'n', NOW + 300)).toEqual(['exp'])
    expect(await failing(token, provider.publicKey, 'other', NOW)).toEqual(['nonce'])
  })
})

describe('runFlow', () => {
  it('signs in when nothing goes wrong', async () => {
    const flow = await runFlow('normal', NOW)
    expect(flow.signedIn).toBe(true)
    expect(flow.steps).toHaveLength(5)
    expect(flow.steps.flatMap((s) => s.checks).every((c) => c.ok)).toBe(true)
  })

  it.each<[Scenario, number, string]>([
    ['forged-callback', 3, 'state is the one we sent'],
    ['stolen-code', 4, 'The hashed verifier matches the challenge'],
    ['reused-code', 4, 'The code has not been used before'],
    ['replayed-token', 5, 'nonce is the one we sent'],
  ])('%s stops at step %d', async (scenario, stepCount, label) => {
    const flow = await runFlow(scenario, NOW)
    expect(flow.signedIn).toBe(false)
    expect(flow.steps).toHaveLength(stepCount)
    expect(flow.steps.flatMap((s) => s.checks).filter((c) => !c.ok).map((c) => c.label)).toEqual([label])
  })

  it('never puts the verifier in anything the browser carries', async () => {
    const { steps } = await runFlow('normal', NOW)
    const verifier = /code_verifier = (\S+)/.exec(steps[0].detail)![1]
    expect(steps[1].detail).not.toContain(verifier)
    expect(steps[2].detail).not.toContain(verifier)
    expect(steps[3].detail).toContain(verifier)
  })
})
