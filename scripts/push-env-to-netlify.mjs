/**
 * Zkopíruje vybrané klíče z lokálního .env do Netlify (bez výpisu hodnot).
 * Spouští `netlify env:set` — vyžaduje `netlify link` + login.
 *
 *   node scripts/push-env-to-netlify.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const KEYS = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
  'EMAIL_FROM',
  'INQUIRY_TO_EMAIL',
  'PUBLIC_SITE_URL',
  'PAYMENTS_LIVE',
  'PAYMENTS_SANDBOX_OUTBOUND',
  'PAYMENT_PROVIDER',
  'PAYMENT_MERCHANT_ID',
  'PAYMENT_SECRET',
]

function loadEnvFile(path) {
  if (!existsSync(path)) return {}
  const out = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#') || !line.includes('=')) continue
    const i = line.indexOf('=')
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out
}

const fileEnv = { ...loadEnvFile(resolve('.env')), ...loadEnvFile(resolve('.env.local')) }
const report = { ok: true, set: [], skipped: [], forced: [] }

// Bezpečné výchozí hodnoty (ne tajné)
const forced = {
  PAYMENTS_LIVE: 'false',
  PUBLIC_SITE_URL: 'https://foodgou-netlify-test.netlify.app',
  EMAIL_FROM: fileEnv.EMAIL_FROM || 'FoodGou <noreply@foodgou.cz>',
  INQUIRY_TO_EMAIL: fileEnv.INQUIRY_TO_EMAIL || 'foodgocz@gmail.com',
}

for (const [key, value] of Object.entries(forced)) {
  const r = spawnSync('npx', ['netlify', 'env:set', key, value, '--context', 'deploy-preview', '--context', 'branch-deploy', '--context', 'dev'], {
    encoding: 'utf8',
    shell: true,
  })
  if (r.status === 0) report.forced.push(key)
  else report.skipped.push({ key, reason: 'forced-set-failed' })
}

const PREVIEW_REF = 'jnyxjyyvzxriuyvyiuxe'
const PROD_REF = 'pcptzyfoojmnspumcmsi'

for (const key of KEYS) {
  if (forced[key] != null) continue
  const value = String(fileEnv[key] || process.env[key] || '').trim()
  if (!value) {
    report.skipped.push({ key, reason: 'missing-locally' })
    continue
  }
  if (key.startsWith('SUPABASE') && value.includes(PROD_REF)) {
    report.skipped.push({ key, reason: 'production-supabase-ref-blocked' })
    continue
  }
  if (key === 'SUPABASE_URL' && !value.includes(PREVIEW_REF)) {
    report.skipped.push({ key, reason: 'preview-supabase-ref-required' })
    continue
  }
  const r = spawnSync('npx', ['netlify', 'env:set', key, value, '--context', 'deploy-preview', '--context', 'branch-deploy', '--context', 'dev'], {
    encoding: 'utf8',
    shell: true,
  })
  if (r.status === 0) report.set.push(key)
  else report.skipped.push({ key, reason: 'cli-failed' })
}

console.log(JSON.stringify(report, null, 2))
process.exit(report.skipped.some((s) => s.reason === 'cli-failed') ? 1 : 0)
