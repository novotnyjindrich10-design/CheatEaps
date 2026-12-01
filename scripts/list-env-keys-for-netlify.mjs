/**
 * Vypíše názvy env klíčů potřebných na Netlify — bez hodnot.
 * Bezpečný přenos: hodnoty zkopíruj ručně z Vercel Dashboard → Netlify UI / `netlify env:set`.
 *
 *   node scripts/list-env-keys-for-netlify.mjs
 */
const KEYS = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
  'EMAIL_FROM',
  'INQUIRY_TO_EMAIL',
  'CONTACT_EMAIL',
  'PUBLIC_SITE_URL',
  'PAYMENTS_LIVE',
  'PAYMENTS_SANDBOX_OUTBOUND',
  'PAYMENT_PROVIDER',
  'PAYMENT_MERCHANT_ID',
  'PAYMENT_SECRET',
  'PAYMENT_TEST_SECRET',
  'PAYMENTS_TEST_MODE',
  'DEPLOY_PROTECTION_BYPASS',
  'OPERATOR_LEGAL_APPROVED',
]

console.log(JSON.stringify({
  ok: true,
  note: 'Hodnoty sem nepatří. Nastav je v Netlify Site settings → Environment variables (Deploy previews + Branch deploys). PAYMENTS_LIVE nech false.',
  keys: KEYS,
  scopesHint: {
    deployPreview: 'všechny výše + PUBLIC_SITE_URL = Netlify deploy URL',
    productionLater: 'až po DNS cutoveru; ne teď',
  },
}, null, 2))
