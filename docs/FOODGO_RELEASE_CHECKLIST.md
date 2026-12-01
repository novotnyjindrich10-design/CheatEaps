# FOODGOU — zbývající kroky k veřejnému vydání

Seřazeno podle závislostí. Nic z produkční DB / merge / LIVE plateb / nákupů se nespouští bez výslovného souhlasu.

## Hotovo v kódu (Preview)

- Provozovatel ověřen v ARES (IČO 69203105) a doplněn do `src/constants/operator.js`
- Stránka `/provozovatel` + nenápadný odkaz v patičce (bez jména/IČO/adresy jinde)
- Právní texty stále **návrh ke schválení**; identita vyplněná z OPERATOR
- Režim bez online plateb; nezávazná poptávka propagace
- Preview SEO: `noindex` + `robots.txt` Disallow při `VERCEL_ENV=preview`
- Cutover postup: `docs/FOODGO_PRODUCTION_CUTOVER.md`
- E-mail: Resend `foodgou.cz` Verified, Preview `EMAIL_FROM=FoodGou <noreply@foodgou.cz>`

## 1. Schválení právních textů (blokuje „platné OP/GDPR“)

1. Provozovatel + případně právník projdou `/obchodni-podminky`, `/ochrana-osobnich-udaju`, `/cookies`, `/reklamni-zvyrazneni`.
2. Doplní zbývající body z `LegalMissing` (základy, doby uložení, zpracovatelé, postup práv).
3. Až schváleno: nastav Preview/Production `OPERATOR_LEGAL_APPROVED=1` (ne dřív).

## 2. Auth SMTP foodgo-preview (pokud ještě není po ruční změně)

Viz `docs/FOODGO_EMAIL_GO_LIVE.md` (A token / B dashboard).  
Pak smoke: registrace → potvrzení → resend → obnova hesla → změna e-mailu na kontrolovanou schránku. **API accepted ≠ doručení.**

## 3. Vercel plán pro komerční provoz

Hobby = osobní / nekomerční. Pro veřejný komerční katalog je potřeba **Pro** (~20 USD/měsíc + kredit na usage).  
Upgrade v Dashboardu **před** ostrým komerčním provozem; agent nic nekupuje.

## 4. Záloha + produkční env (před cutoverem)

1. Záloha Production Supabase + zápis aktuálního Production deployment SHA.
2. Production env: Supabase prod, Resend, `PUBLIC_SITE_URL=https://foodgou.cz`, `EMAIL_FROM=FoodGou <noreply@foodgou.cz>`, `PAYMENTS_LIVE=false`, `INQUIRY_TO_EMAIL` / kontakt.
3. Auth Production: Site URL + redirecty `foodgou.cz` (`/nove-heslo`, `/potvrzeni-emailu`).

## 5. Cutover Preview → Production

Postup: `docs/FOODGO_PRODUCTION_CUTOVER.md`.

1. Merge `foodgo-launch-preview` → `main` **jen na výslovný pokyn**.
2. Doména `foodgou.cz` na Production (odebrat gitBranch Preview).
3. V kódu: `CANONICAL_ORIGIN = FUTURE_ORIGIN`, vyřadit `foodgou.cz` z `isNonProductionHost`.
4. Rebuild Production; ověř indexovatelný robots/sitemap/canonical.
5. Preview URL zůstává noindex.

## 6. Po vydání (neblokuje start bez plateb)

- Ruční smoke: úvod, výsledky, mapa, detail, auth, Pro podniky, právní stránky, `/provozovatel`
- Google Search Console / ověření vlastníka (volitelné)
- Comgate KYC + sandbox E2E **až** před zapnutím `PAYMENTS_LIVE` (samostatné schválení)

## Nesmí se stát bez souhlasu

- Změna produkční DB / DNS
- Merge do `main`
- `PAYMENTS_LIVE=true`
- Označení právních textů za schválené (`OPERATOR_LEGAL_APPROVED`) bez reálného schválení
- Nákup plánů / domén agentem
