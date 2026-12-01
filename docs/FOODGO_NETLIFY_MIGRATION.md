# FOODGOU — migrace Vercel → Netlify Free

Větev: `netlify-migration` (z `foodgo-launch-preview`).  
**DNS WEDOS, Vercel projekt, produkční DB a Resend DNS se z této migrace nemění.**

## Proč Netlify Free

Oficiálně: Free plán **povoluje komerční použití** (launch produktu a účtování) v rámci měsíčních kreditů / limitů.  
Při překročení Free limitu se site na zbytek měsíce pozastaví, dokud neupgraduješ (agent nic nekupuje).

Orientační Free limity (ověř aktuální Pricing): ~300 kreditů / měsíc, Functions v limitu Free, Deploy Previews unlimited, custom domain + SSL.

## Co je v kódu

| Položka | Stav |
| --- | --- |
| `netlify/functions/api.mjs` | Netlify Functions 2.0 → stejný `apiRouter` jako Vercel |
| `netlify.toml` | build `dist`, SPA redirect, CSP/security headers |
| `runtimeEnv.js` | `CONTEXT` (Netlify) + `VERCEL_ENV` (Vercel) |
| Comgate | stejné `/api/payments/*`; LIVE vypnuté |
| Supabase / Resend | beze změny providerů |

## Bezpečný přenos env (bez tajemství v chatu)

1. `node scripts/list-env-keys-for-netlify.mjs` — jen názvy klíčů.  
2. Vercel Dashboard → Project → Settings → Environment Variables (Preview).  
3. Netlify → Site configuration → Environment variables — **vlož hodnoty ručně** (scopes: Deploy Previews + Branch deploys).  
4. `PUBLIC_SITE_URL` = URL Netlify deploye (po prvním deployi uprav).  
5. `PAYMENTS_LIVE=false`.  
6. Nikdy necommituj `.env` / výpisy hodnot.

Volitelně (lokálně, po `netlify login`):  
`netlify env:set KEY` — CLI si vyžádá hodnotu interaktivně; do logů ji nepiš.

## Chráněné testovací nasazení

1. Netlify → Site configuration → **Visitor access** / password protection (Deploy Previews).  
2. Heslo jen pro tým; Comgate webhook na Preview zatím nepotřebuješ (LIVE off).  
3. Až budeš testovat sandbox push na chráněném hostu, vyluč `/api/payments/webhook` z hesla nebo použij Netlify JWT / `DEPLOY_PROTECTION_BYPASS` dle aktuální dokumentace — **ne** zveřejňuj secret.

## Auth redirecty (Supabase)

Do allow listu foodgo-preview přidej Netlify URL:  
`https://<site>.netlify.app/nove-heslo` a `/potvrzeni-emailu` (+ deploy-preview vzory dle potřeby).  
Site URL může zůstat Preview Vercel, dokud nepřepneš; nebo nastav Netlify URL jen pro test.

## CLI

```bash
npm i -D netlify-cli
npx netlify login   # otevře prohlížeč — potvrď jen přihlášení
npx netlify init    # napoj Git repo / vytvoř site (Free)
npx netlify deploy --build --alias foodgo-netlify-test
```

## Ruční kroky (agent neudělá bez tebe)

1. Přihlášení do Netlify (`netlify login`).  
2. Vytvoření / link site + env hodnoty.  
3. Password protection na Deploy Preview.  
4. Supabase Auth redirecty na Netlify host.  
5. DNS cutover WEDOS → Netlify **až po schválení** (ne teď).  
6. Vercel zatím ponechat.

## Ověření

```bash
npm test
npm run lint
npm run build
npm run test:e2e
npx netlify deploy --build --alias foodgo-netlify-test
# pak: GET /api/health → emailConfigured, paymentsLive false
```
