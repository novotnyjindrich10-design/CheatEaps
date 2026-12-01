/**
 * Kontrolní odeslání z ověřené domény foodgou.cz na kontrolovanou schránku
 * (INQUIRY_TO_EMAIL / foodgocz@gmail.com) — odlišnou od osobního Resend účtu.
 *
 * API accept ≠ záruka doručení do schránky.
 *   node scripts/probe-resend-delivery.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CONTACT_EMAIL } from '../src/constants/brand.js'
import { normalizeResendKey } from './lib/resend-key-shape.mjs'
import {
  authConfirmEmailCopy,
  authRecoveryEmailCopy,
  wrapFoodGoEmail,
} from '../src/server/emailTemplates.js'
import { buildApprovalEmail } from '../src/server/businessMail.js'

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

function hrefsIn(html) {
  const found = []
  const re = /href="([^"]+)"/gi
  let match
  while ((match = re.exec(String(html || '')))) found.push(match[1])
  return found
}

const env = { ...load(resolve('.env')), ...load(resolve('.env.local')), ...process.env }
const apiKey = normalizeResendKey(env.RESEND_API_KEY)
const to = String(env.INQUIRY_TO_EMAIL || CONTACT_EMAIL || '').trim()
const from = String(env.EMAIL_FROM || 'FoodGou <noreply@foodgou.cz>').trim()
const stamp = new Date().toISOString()
const ownerInbox = 'novotnyjindrich10@gmail.com'
const previewSite = 'https://cheat-eaps-git-foodgo-launch-preview-jindrichcompany.vercel.app'
const placeUrl = `${previewSite}/restaurant/prova-bistro-pizza`

if (!apiKey) {
  console.log(JSON.stringify({ ok: false, error: 'missing-key' }, null, 2))
  process.exit(2)
}
if (!to || !to.includes('@')) {
  console.log(JSON.stringify({ ok: false, error: 'missing-to' }, null, 2))
  process.exit(2)
}
if (to.toLowerCase() === ownerInbox.toLowerCase()) {
  console.log(JSON.stringify({
    ok: false,
    error: 'to-must-differ-from-resend-owner-inbox',
    note: 'Kontrola má jít na foodgocz@gmail.com (ne na novotnyjindrich10@gmail.com).',
  }, null, 2))
  process.exit(2)
}
if (!/foodgou\.cz>/i.test(from) && !/@foodgou\.cz>?$/i.test(from)) {
  console.log(JSON.stringify({
    ok: false,
    error: 'EMAIL_FROM-must-use-foodgou.cz',
    fromKind: from,
  }, null, 2))
  process.exit(2)
}

const confirm = authConfirmEmailCopy(`${previewSite}/potvrzeni-emailu?probe=1`)
const recovery = authRecoveryEmailCopy(`${previewSite}/nove-heslo?probe=1`)
const approval = buildApprovalEmail({
  businessName: 'Probe Bistro',
  placeUrl,
  ownerEmail: to,
})
const transactional = wrapFoodGoEmail({
  title: 'Kontrolní transakční e-mail FOODGOU',
  preheader: 'Ověření From foodgou.cz',
  bodyLines: [
    'Dobrý den,',
    'toto je kontrolní e-mail po ověření domény foodgou.cz v Resendu.',
    `Čas odeslání (UTC): ${stamp}`,
    'From je noreply@foodgou.cz, Reply-To je foodgocz@gmail.com.',
    'API accept neznamená automaticky doručení — potvrď schránku (včetně spamu).',
  ],
  cta: { label: 'Otevřít Preview katalog', url: previewSite },
})

const linkCheck = {
  confirm: hrefsIn(confirm.html),
  recovery: hrefsIn(recovery.html),
  approval: hrefsIn(approval.html).concat(placeUrl ? [placeUrl] : []),
  transactional: hrefsIn(transactional.html),
}

const sends = [
  {
    kind: 'transactional-probe',
    subject: `FOODGOU kontrola foodgou.cz ${stamp.slice(0, 19)}`,
    html: transactional.html,
    text: transactional.text,
  },
  {
    kind: 'business-approval-probe',
    subject: approval.subject,
    html: approval.html,
    text: approval.text,
  },
]

const results = []
for (const item of sends) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `foodgou-probe-${item.kind}-${stamp}`.slice(0, 256),
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: CONTACT_EMAIL,
      subject: item.subject,
      html: item.html,
      text: item.text,
    }),
  })
  const body = await response.json().catch(() => ({}))
  results.push({
    kind: item.kind,
    status: response.status,
    apiAccepted: Boolean(body.id),
    providerIdPresent: Boolean(body.id),
    errorName: body.name || null,
    errorMessage: body.id ? null : String(body.message || '').slice(0, 180),
  })
}

const apiOk = results.every((row) => row.apiAccepted)
console.log(
  JSON.stringify(
    {
      ok: apiOk,
      from,
      replyTo: CONTACT_EMAIL,
      to,
      toDiffersFromResendOwner: true,
      apiAccepted: apiOk,
      mailboxDeliveryUnverified: true,
      mailboxDeliveryNote:
        'Resend API přijetí ≠ doručení. Otevři foodgocz@gmail.com (a spam) a potvrď obě zprávy ručně.',
      results,
      linkCheck,
      authTemplatesLocalOnly: {
        note: 'Auth šablony se neposílají tímto skriptem — jdou přes Supabase SMTP po preview:auth-smtp.',
        confirmHasCta: linkCheck.confirm.some((href) => href.includes('/potvrzeni-emailu')),
        recoveryHasCta: linkCheck.recovery.some((href) => href.includes('/nove-heslo')),
      },
    },
    null,
    2,
  ),
)
process.exit(apiOk ? 0 : 1)
