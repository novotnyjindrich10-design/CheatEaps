# FOODGOU — bezpečný přechod na produkci (`foodgou.cz`)

Větev práce: `foodgo-launch-preview`.  
Tento dokument je **postup**. Nic z něj nespouštěj automaticky bez výslovného souhlasu.  
Nepřepisuj DNS, Production DB ani `PAYMENTS_LIVE` bez schválení.

## 0. Předpoklady

| Položka | Stav / kontrola |
| --- | --- |
| Preview větev Ready | `https://cheat-eaps-git-foodgo-launch-preview-jindrichcompany.vercel.app` |
| Preview DB | projekt `foodgo-preview` (`jnyxjyyvzxriuyvyiuxe`) |
| Produkční Supabase | ref `pcptzyfoojmnspumcmsi` — **neměnit bez zálohy** |
| Ostré platby | `PAYMENTS_LIVE` zůstává `false`, dokud neprojde sandbox E2E |
| Resend | doména `foodgou.cz` musí být **Verified** |
| OPERATOR | doplněno (ARES IČO 69203105); DPH `non-payer`; veřejně jen `/provozovatel` |
| Právní texty | schválit návrhy OP / GDPR / cookies / reklama → `OPERATOR_LEGAL_APPROVED=1` |
| Vercel plán | komerční provoz vyžaduje **Pro** (Hobby = nekomerční) — upgrade ručně |

## 1. Záloha

1. **Vercel:** zapiš aktuální Production deployment URL / SHA (Rollback = Promote předchozí Ready).  
2. **Supabase Production:** Dashboard → Database → Backups / nebo `pg_dump` přes connection string.  
   Ulož soubor mimo repo (ne do gitu).  
3. **Env export:** Vercel → Project → Settings → Environment Variables (screenshot / export názvů, ne secretů do chatu).  
4. Ověř, že lokální `.env` **neukazuje** na produkční ref.

## 2. Obnova (když se něco pokazí)

| Vrstva | Obnova |
| --- | --- |
| Web | Vercel → Deployments → předchozí Production → **Promote to Production** |
| Doména | Domains → vrať `foodgou.cz` na Preview gitBranch (stav před cutoverem) |
| DB | Restore snapshotu / `pg_restore` ze zálohy z kroku 1; **nespouštěj** další migrace |
| Env | Vrať `PUBLIC_SITE_URL`, Resend, Auth Site URL na předchozí hodnoty |
| Indexace | Dokud běží Preview host / cutover není hotový, `foodgou.cz` zůstává v `isNonProductionHost` → noindex |

## 3. Preview DB (už teď, bezpečné)

```bash
# vyžaduje PREVIEW_DATABASE_URL z foodgo-preview — skript odmítne produkční ref
node scripts/bootstrap-preview-database.mjs
```

Pořadí SQL (když bez skriptu):  
`bootstrap-all.sql` → `promotion-apply-missing.sql` → `place-reports.sql` → `place-stats.sql`.

## 4. Produkční DB (jen po záloze a schválení)

1. Ověř zálohu.  
2. Aplikuj **jen** `supabase/promotion-apply-missing.sql` (doplní RPC/owners, nemaže objednávky).  
3. Volitelně `place-stats.sql` / `place-reports.sql`, pokud na produkci chybí.  
4. Spusť `npm run check:supabase` proti Preview; na produkci jen smoke endpointů.  
5. Secret Comgate do DB **neukládej**.

## 5. Prostředí (Vercel)

### Preview (už teď)

- Supabase Preview URL + anon + service role  
- Resend: po Verify `EMAIL_FROM=FoodGou <noreply@foodgou.cz>`  
- `PAYMENTS_LIVE=false`  
- Volitelně sandbox: `PAYMENTS_SANDBOX_OUTBOUND=true` + Comgate merchant/secret  
- `VERCEL_AUTOMATION_BYPASS_SECRET` pro webhook  
- `PUBLIC_SITE_URL` = Preview URL (nebo dočasně foodgou.cz, dokud je na Preview větvi)

### Production (při cutoveru)

1. Nastav Production env (Supabase **produkční**, Resend, `PUBLIC_SITE_URL=https://foodgou.cz`).  
2. `PAYMENTS_LIVE` nech `false`, dokud neproběhne sekce G v `FOODGO-LAUNCH.md`.  
3. Auth: Site URL = `https://foodgou.cz`; Redirect allow list = produkce + Preview + `/nove-heslo` + `/potvrzeni-emailu`.  
4. Rebuild Production.

## 6. Doména a SEO cutover

Pořadí:

1. Merge / promote schválené Preview → Production (`main`).  
2. Vercel Domains: odstraň gitBranch u `foodgou.cz` / přiřaď k Production.  
3. V kódu (commit na `main` nebo ihned po merge):  
   - `src/constants/site.js` → `CANONICAL_ORIGIN = FUTURE_ORIGIN` (`https://foodgou.cz`)  
   - `src/utils/pageMeta.js` → vyřaď `foodgou.cz` / `www` z `isNonProductionHost`  
   - `index.html` og:url / og:image na `https://foodgou.cz`  
4. Deploy Production.  
5. Ověř:  
   - `https://foodgou.cz/robots.txt` → `Allow` + Sitemap  
   - `https://foodgou.cz/sitemap.xml` → URL na foodgou.cz  
   - HTML `<meta name="robots">` **bez** noindex na úvodu  
   - Preview URL zůstává `noindex` + `Disallow: /`

## 7. E-mail po Resend Verify

1. Resend → Domains → `foodgou.cz` → **Verified**.  
2. Preview (pak Production) `EMAIL_FROM=FoodGou <noreply@foodgou.cz>`.  
3. `SUPABASE_ACCESS_TOKEN` lokálně → `npm run preview:auth-smtp`.  
4. Test: registrace, obnova hesla, poptávka na **jiný** e-mail než trial inbox.

## 8. Comgate (stále ne live)

1. KYC + merchant/secret v Preview env.  
2. Result URL:  
   `https://<host>/api/payments/webhook?x-vercel-protection-bypass=<SECRET>`  
3. Return URL míří na `/pro-podniky/ucet` (kód doplní `url_paid` / `url_cancelled` / `url_pending` z `PUBLIC_SITE_URL`) — **neaktivuje**.  
4. Sandbox create → test platba → push → stav `paid`; aktivace jen s `place_id`.  
5. `PAYMENTS_LIVE=true` **jen** po výslovném souhlasu.

## 9. Smoke po cutoveru

- Úvod → výsledky → mapa → detail → oblíbené → Pro podniky → login  
- `/admin` → `/admin/zadosti` (jen admin účet)  
- `GET /api/payments/status` → `live: false` dokud neschválíš live  
- `GET /api/health` (pokud nasazené)  
- Právní stránky: stále neoznačuj za schválené, dokud není `OPERATOR_LEGAL_APPROVED`

## 10. Co tento dokument záměrně nedělá

- Nekupuje domény ani služby  
- Nemění DNS ani Production DB z agenta  
- Nezapíná `PAYMENTS_LIVE`  
- Nekupuje Vercel Pro ani jiné služby  
- Nemerguje do `main` bez výslovného pokynu

Související checklist závislostí: `docs/FOODGO_RELEASE_CHECKLIST.md`.
