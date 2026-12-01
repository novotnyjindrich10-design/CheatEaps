# FOODGOU — e-mail po ověření foodgou.cz

Stav domény: **Resend Verified** (2026-12-01).  
Větev: `foodgo-launch-preview`. Produkční DB / DNS / LIVE platby se z tohoto postupu nemění.

## Hotové v konfiguraci (agent)

| Položka | Hodnota |
| --- | --- |
| Preview `EMAIL_FROM` | `FoodGou <noreply@foodgou.cz>` |
| Kontakt / Reply-To | `foodgocz@gmail.com` (`CONTACT_EMAIL` + `INQUIRY_TO_EMAIL`) |
| Auth redirecty v skriptu | Preview alias + `https://foodgou.cz/nove-heslo` + `/potvrzeni-emailu` |

## Minimální ruční krok: Supabase Preview SMTP

Lokálně chybí `SUPABASE_ACCESS_TOKEN` → Management API SMTP agent nenastaví. Stačí **jeden** z postupů:

### A) Preferované (token, bez plošného přístupu)

1. Vytvoř Personal Access Token: https://supabase.com/dashboard/account/tokens  
2. Do lokálního `.env` (ne do gitu): `SUPABASE_ACCESS_TOKEN=…`  
3. Ověř `EMAIL_FROM=FoodGou <noreply@foodgou.cz>` a `RESEND_API_KEY` v `.env`  
4. Spusť: `npm run preview:auth-smtp`  
   Skript nastaví jen projekt **foodgo-preview** (`jnyxjyyvzxriuyvyiuxe`): SMTP Resend, Site URL Preview, redirect allow list včetně `foodgou.cz`, české šablony confirmation / recovery / email_change.  
5. Token můžeš po úspěchu z `.env` smazat.

### B) Ručně v Dashboardu (bez tokenu)

Jen projekt **foodgo-preview** (`jnyxjyyvzxriuyvyiuxe`), ne produkci:

1. Authentication → Emails → SMTP Settings → Enable Custom SMTP  
   - Host `smtp.resend.com`  
   - Port `465`  
   - User `resend`  
   - Pass = Resend API key  
   - Sender email `noreply@foodgou.cz`  
   - Sender name `FoodGou`  
2. Authentication → URL Configuration  
   - Site URL: `https://cheat-eaps-git-foodgo-launch-preview-jindrichcompany.vercel.app`  
   - Redirect URLs (allow list) musí obsahovat:  
     - `…/nove-heslo` a `…/potvrzeni-emailu` na Preview alias  
     - `https://foodgou.cz/nove-heslo`  
     - `https://foodgou.cz/potvrzeni-emailu`  
3. Šablony: subjekty a HTML z `src/server/emailTemplates.js` (`authConfirmEmailCopy`, `authRecoveryEmailCopy`, `authEmailChangeCopy`) — CTA používá `{{ .ConfirmationURL }}`.

## Ověření

```bash
node scripts/probe-resend-delivery.mjs
```

- `apiAccepted: true` = Resend přijal odeslání  
- Doručení do schránky potvrď ručně v `foodgocz@gmail.com` (včetně spamu)  
- Auth: registrace / resend / obnova hesla / změna e-mailu až po SMTP (A nebo B)

## Po cutoveru na Production

Samostatný postup v `docs/FOODGO_PRODUCTION_CUTOVER.md` — Production SMTP a Site URL až po schválení.
