/**
 * Skutečný trial send na e-mail Resend účtu (novotnyjindrich10@gmail.com).
 * API accept ≠ záruka schránky — vypíše id a požádá o ruční potvrzení.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { normalizeResendKey } from './lib/resend-key-shape.mjs'
import { wrapFoodGoEmail } from '../src/server/emailTemplates.js'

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
const accountInbox = 'novotnyjindrich10@gmail.com'
const from = 'FoodGou <onboarding@resend.dev>'
const stamp = new Date().toISOString()

if (!apiKey) {
  console.log(JSON.stringify({ ok: false, error: 'missing-key' }, null, 2))
  process.exit(2)
}

const letter = wrapFoodGoEmail({
  title: 'Kontrolní e-mail FOODGOU',
  preheader: 'Ověření doručení přes Resend trial',
  bodyLines: [
    'Dobrý den,',
    'toto je kontrolní e-mail z Preview konfigurace FOODGOU.',
    `Čas odeslání (UTC): ${stamp}`,
    'Pokud ho vidíš ve schránce (nebo ve spamu), doručovací cesta trial Resend funguje.',
    'Ověřovací maily registrace a hesla ale jdou přes Supabase Auth SMTP — ten musí ukazovat na Resend a ověřenou doménu.',
  ],
})

const response = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    from,
    to: [accountInbox],
    subject: `FOODGOU kontrola doručení ${stamp.slice(0, 19)}`,
    html: letter.html,
    text: letter.text,
  }),
})
const body = await response.json().catch(() => ({}))
console.log(
  JSON.stringify(
    {
      ok: Boolean(body.id),
      status: response.status,
      apiAccepted: Boolean(body.id),
      mailboxDeliveryUnverified: true,
      toKind: 'resend-account-inbox',
      fromKind: 'resend.dev-trial',
      errorName: body.name || null,
      note: body.id
        ? 'API přijalo e-mail. Otevři Gmail novotnyjindrich10@gmail.com a potvrď doručení (včetně spamu).'
        : body.message || 'send-failed',
      foodgouDomainVerified: false,
      foodgouDomainBlocker:
        'Resend: The foodgou.cz domain is not verified. Verify at https://resend.com/domains',
    },
    null,
    2,
  ),
)
process.exit(body.id ? 0 : 1)
