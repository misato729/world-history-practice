import test from 'node:test'
import assert from 'node:assert/strict'
import { runSmoke } from './smoke.mjs'

function response(url) {
  if (url.endsWith('/health')) return Response.json({ status: 'ok', app: '世界史ラボ API' })
  if (url.endsWith('/updates')) return Response.json({ data: [{ id: 1, content: 'Update', published_on: '2026-11-27' }] })
  return new Response('<html><title>世界史ラボ</title></html>', { headers: { 'content-type': 'text/html' } })
}

test('public read-only checks pass, including a valid empty updates table', async () => {
  const calls = []
  assert.equal(await runSmoke({ request: async (url, options) => {
    calls.push(url)
    assert.equal(options.method, 'GET')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    return url.endsWith('/updates') ? Response.json({ data: [] }) : response(url)
  }, log() {} }), true)
  assert.equal(calls.length, 3)
  assert.equal(calls[0], 'https://world-history.misato-lab.com/')
})

test('transient network failure retries and recovers', async () => {
  let calls = 0
  const delays = []
  assert.equal(await runSmoke({ request: async url => {
    if (++calls === 1) throw new Error('private detail')
    return response(url)
  }, pause: async ms => delays.push(ms), log() {} }), true)
  assert.deepEqual(delays, [5000])
  assert.equal(calls, 4)
})

for (const [name, badResponse] of [
  ['HTTP failure', () => new Response('private detail', { status: 503 })],
  ['HTML fallback for API', () => new Response('<html>世界史ラボ</html>', { headers: { 'content-type': 'text/html' } })],
  ['wrong JSON contract', () => Response.json({ data: {}, status: 'wrong' })],
  ['invalid JSON', () => new Response('private detail', { headers: { 'content-type': 'application/json' } })],
  ['network timeout', () => { throw new DOMException('private detail', 'TimeoutError') }],
]) {
  test(`${name} fails after bounded retries without logging response details`, async () => {
    const logs = []
    let calls = 0
    assert.equal(await runSmoke({ request: async url => {
      calls++
      return url.endsWith('/health') ? badResponse() : response(url)
    }, pause: async () => {}, log: line => logs.push(line) }), false)
    assert.equal(calls, 5)
    assert.ok(logs.includes('Smoke checks: 2/3 passed'))
    assert.ok(logs.every(line => !line.includes('private detail')))
  })
}
