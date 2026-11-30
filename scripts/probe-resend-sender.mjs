/**
 * Ověří, jestli Resend přijme odesílatele foodgou.cz (skutečný send na INQUIRY_TO_EMAIL).
 * Nevypisuje API klíč ani plné ID těla nad rámec potřeby.
 *   node scripts/probe-resend-sender.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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

const env = { ...load(resolve('.env')), ...load(resolve('.env.local')), ...process.env }
const apiKey = normalizeResendKey(env.RESEND_API_KEY)
const to = String(env.INQUIRY_TO_EMAIL || '').trim()
const candidates = [
  'FoodGou <noreply@foodgou.cz>',
  'FOODGOU <noreply@foodgou.cz>',
  String(env.EMAIL_FROM || '').trim() || 'FoodGou <onboarding@resend.dev>',
]

if (!apiKey || !to) {
  console.log(JSON.stringify({ ok: false, error: 'missing-key-or-to' }, null, 2))
  process.exit(2)
}

const results = []
for (const from of candidates) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `FOODGOU delivery probe (${from.includes('foodgou.cz') ? 'foodgou.cz' : 'trial'})`,
      html: '<p>Kontrolní e-mail FOODGOU — můžeš smazat.</p>',
      text: 'Kontrolní e-mail FOODGOU — můžeš smazat.',
    }),
  })
  const body = await response.json().catch(() => ({}))
  const row = {
    fromKind: from.includes('foodgou.cz') ? 'foodgou.cz' : from.includes('resend.dev') ? 'resend.dev' : 'other',
    status: response.status,
    accepted: Boolean(body.id),
    errorName: body.name || null,
    // Resend často vrací id = přijetí k odeslání, ne záruku doručení do schránky.
    note: body.id ? 'api-accepted-for-delivery' : body.message || null,
  }
  results.push(row)
  if (body.id) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          chosenFromKind: row.fromKind,
          apiAccepted: true,
          mailboxDeliveryUnverified: true,
          results,
          nextCheck: 'Otevři schránku INQUIRY_TO_EMAIL a potvrď doručení ručně.',
        },
        null,
        2,
      ),
    )
    process.exit(0)
  }
}

console.log(JSON.stringify({ ok: false, apiAccepted: false, results }, null, 2))
process.exit(1)
