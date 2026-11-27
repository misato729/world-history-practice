import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

// Public, read-only requests. No login, answer submission, or payment operations.
const checks = [
  { name: 'frontend', url: 'https://world-history-practice.netlify.app/', type: 'text/html',
    valid: body => /<html[\s>]/i.test(body) && body.includes('世界史ラボ') },
  { name: 'api-health', url: 'https://world-history-practice.fly.dev/api/v1/health', type: 'application/json',
    valid: body => body?.status === 'ok' && body.app === '世界史ラボ API' },
  { name: 'database-read', url: 'https://world-history-practice.fly.dev/api/v1/updates', type: 'application/json',
    valid: body => Array.isArray(body?.data) && body.data.every(row => Number.isSafeInteger(row.id) && typeof row.content === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.published_on)) },
]

export async function runSmoke({ request = fetch, pause = sleep, log = console.log } = {}) {
  let failures = 0
  for (const check of checks) {
    let passed = false
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await request(check.url, {
          method: 'GET', redirect: 'error', signal: AbortSignal.timeout(20_000),
          headers: { Accept: check.type, 'Cache-Control': 'no-cache' },
        })
        if (response.status !== 200 || !response.headers.get('content-type')?.includes(check.type)) throw new Error('response')
        const body = check.type === 'application/json' ? await response.json() : await response.text()
        if (!check.valid(body)) throw new Error('contract')
        log(`PASS ${check.name} (attempt ${attempt})`)
        passed = true
        break
      } catch {
        // Do not expose response bodies, URLs with parameters, or exception details.
        log(`RETRY/FAIL ${check.name} (attempt ${attempt}/3)`)
        if (attempt < 3) await pause(5_000)
      }
    }
    if (!passed) failures++
  }
  log(`Smoke checks: ${checks.length - failures}/${checks.length} passed`)
  return failures === 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runSmoke() ? 0 : 1
}
