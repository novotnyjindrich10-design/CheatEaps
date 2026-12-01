/**
 * Kontrola foodgou.cz: DNS, HTTPS cert, Resend From (bez výpisu tajemství).
 *   node scripts/check-domain-readiness.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import https from 'node:https'
import { normalizeResendKey } from './lib/resend-key-shape.mjs'

function load(path) {
  if (!existsSync(path)) return {}
  const out = {}
  for (const line of readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#') || !line.includes('=')) continue
    const i = line.indexOf('=')
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out
}

function httpsCert(host) {
  return new Promise((resolvePromise) => {
    const req = https.get(
      { host, path: '/', servername: host, timeout: 15_000 },
      (res) => {
        const cert = res.socket.getPeerCertificate()
        resolvePromise({
          ok: Boolean(cert?.valid_to),
          status: res.statusCode,
          cn: cert?.subject?.CN || null,
          validTo: cert?.valid_to || null,
          issuer: cert?.issuer?.O || cert?.issuer?.CN || null,
        })
        res.resume()
      },
    )
    req.on('error', (error) => resolvePromise({ ok: false, error: error.message }))
    req.on('timeout', () => {
      req.destroy()
      resolvePromise({ ok: false, error: 'timeout' })
    })
  })
}

async function dnsLookup(name, type) {
  try {
    const { Resolver } = await import('node:dns/promises')
    const resolver = new Resolver()
    if (type === 'A') return { ok: true, values: await resolver.resolve4(name) }
    if (type === 'CNAME') return { ok: true, values: await resolver.resolveCname(name) }
    if (type === 'TXT') return { ok: true, values: (await resolver.resolveTxt(name)).map((p) => p.join('')) }
    return { ok: false, values: [] }
  } catch (error) {
    return { ok: false, error: error.code || error.message, values: [] }
  }
}

const env = { ...load(resolve('.env')), ...load(resolve('.env.local')), ...process.env }
const apiKey = normalizeResendKey(env.RESEND_API_KEY)

const [apex, www, dkim, send, dmarc, apexCert, wwwCert] = await Promise.all([
  dnsLookup('foodgou.cz', 'A'),
  dnsLookup('www.foodgou.cz', 'CNAME'),
  dnsLookup('resend._domainkey.foodgou.cz', 'TXT'),
  dnsLookup('send.foodgou.cz', 'CNAME'),
  dnsLookup('_dmarc.foodgou.cz', 'TXT'),
  httpsCert('foodgou.cz'),
  httpsCert('www.foodgou.cz'),
])

let resendFrom = { verified: false, status: null, note: 'skipped-no-key' }
if (apiKey) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'FoodGou <noreply@foodgou.cz>',
      to: ['delivered@resend.dev'],
      subject: 'FOODGOU domain probe (discard)',
      text: 'probe',
    }),
  })
  const body = await response.json().catch(() => ({}))
  const note = String(body.message || '')
  resendFrom = {
    verified: response.status !== 403 || !/not verified/i.test(note),
    status: response.status,
    note: note.slice(0, 180) || (body.id ? 'api-accepted' : 'unknown'),
    apiAccepted: Boolean(body.id),
  }
  // 403 domain not verified = jasně neověřená
  if (/not verified/i.test(note)) resendFrom.verified = false
  // 403 trial recipient restriction při foodgou From by znamenalo doména OK ale trial — rare
  if (response.ok && body.id) resendFrom.verified = true
}

const report = {
  ok: Boolean(apex.values?.length && apexCert.ok && wwwCert.ok),
  domain: 'foodgou.cz',
  dns: {
    apexA: apex.values,
    wwwCname: www.values,
    resendDkimPresent: Boolean(dkim.values?.length),
    sendCname: send.values,
    dmarc: dmarc.values,
  },
  https: { apex: apexCert, www: wwwCert },
  resend: {
    domainVerified: resendFrom.verified,
    fromProbeStatus: resendFrom.status,
    note: resendFrom.note,
    nextStep: resendFrom.verified
      ? 'EMAIL_FROM na foodgou.cz je OK. Doplň SUPABASE_ACCESS_TOKEN a spusť npm run preview:auth-smtp'
      : 'Otevři https://resend.com/domains → foodgou.cz → Verify',
  },
  emailReadyForNonOwnerRecipients: Boolean(resendFrom.verified),
}

console.log(JSON.stringify(report, null, 2))
process.exit(resendFrom.verified ? 0 : 2)
