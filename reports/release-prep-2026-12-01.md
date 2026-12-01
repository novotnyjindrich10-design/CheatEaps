# FOODGOU — příprava vydání během čekání na Resend (2026-12-01)

Větev: `foodgo-launch-preview`. Bez nákupu, bez DNS změn, bez Production DB, bez `PAYMENTS_LIVE`.

## Dokončeno v kódu

| Oblast | Změna |
| --- | --- |
| Právo | OP / GDPR / cookies / reklamní podmínky označeny **Návrh ke schválení**; DPH neplátce v `LegalMissing` |
| Fakturace | `vatStatus: 'non-payer'`; ceník 99/199/399 konečný; návrh čísla `FG-ROK-NNN`; CSV + podklad |
| Comgate | Return URL `url_paid` / `url_cancelled` / `url_pending` z `PUBLIC_SITE_URL`; LIVE vypnuté |
| Admin | `/admin` → `/admin/zadosti`; upozornění na chybějící `place_id`; návrh čísla dokladu |
| Statistiky | Beze změny chování — jen reálné události (detail, navigace, web, telefon); list impressions se neměří |
| Zabezpečení | Audit: RLS / admin RPC / rate limity / žádné tajemství v gitu — beze změny produkčních secretů |
| Fotografie | Beze změny — nedoložené oficiální hotlinky se nerenderují |
| SEO | Meta `/potvrzeni-emailu`; private prerender; Preview noindex + foodgou.cz stále noindex |
| Cutover | `docs/FOODGO_PRODUCTION_CUTOVER.md` |

## Testy (tento běh)

| Kontrola | Výsledek |
| --- | --- |
| `npm test` | **432/432 PASS** |
| `npm run lint` | exit 0 (starší warnings) |
| `npm run build` + prerender | OK (10 public + 13 private + 774 restaurant) |
| Playwright Chromium | **44/44 PASS** |
| Playwright WebKit | **44/44 PASS** (po stabilizaci mobilního Detail) |

## Zbývá (ruční / provozovatel)

1. Resend Verify `foodgou.cz` → `EMAIL_FROM` + `preview:auth-smtp`
2. Doplnit OPERATOR (jméno, IČO, sídlo, e-mail)
3. Schválit právní texty → `OPERATOR_LEGAL_APPROVED=1`
4. Comgate KYC + sandbox E2E
5. Záloha + SQL na Production dle cutover dokumentu
6. Doména na Production + SEO cutover v `site.js` / `pageMeta.js`
7. Merge do `main` jen na výslovný pokyn
