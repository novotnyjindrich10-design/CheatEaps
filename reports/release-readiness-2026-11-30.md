# FOODGOU — připravenost na vydání (2026-11-30)

Autonomní audit bez změny produkce, bez nákupu a bez nových API klíčů.

## Verdikt

**BLOCKED** pro veřejné vydání s ostrými e-maily a právními stránkami jako hotovými dokumenty.

Preview katalog + auth kód je funkční; e-maily mimo Resend trial inbox a právní identita provozovatele ne.

## Doména a e-mail

| Položka | Výsledek |
| --- | --- |
| DNS / HTTPS `foodgou.cz` | OK (Let's Encrypt do 2027-02-28) |
| Doména míří na Vercel Preview | Ano (záměr do cutoveru) |
| Resend DNS (DKIM/SPF/DMARC) | Přítomné |
| Resend stav Verified | **Ne** — From `noreply@foodgou.cz` = 403 |
| Doručení na cizí schránky | **Ne** — jen trial inbox vlastníka Resendu |
| Supabase Auth SMTP automaticky | **Ne** — chybí `SUPABASE_ACCESS_TOKEN` |

### Ruční kroky (minimální)

1. https://resend.com/domains → `foodgou.cz` → **Verify**
2. Preview env: `EMAIL_FROM=FoodGou <noreply@foodgou.cz>`
3. https://supabase.com/dashboard/account/tokens → `SUPABASE_ACCESS_TOKEN` do lokálního `.env`
4. `npm run preview:auth-smtp`
5. Registrace + obnova hesla + poptávka na **jiný** e-mail než `novotnyjindrich10@gmail.com` a ověř schránku/spam

## Právo, provozovatel, fakturace

| Položka | Stav |
| --- | --- |
| `operator.js` (jméno, IČO, sídlo, e-mail) | prázdné → BLOCKED |
| `OPERATOR_LEGAL_APPROVED` | chybí → BLOCKED |
| OP / GDPR texty | kostra + varování „není schváleno“; smazání účtu aktualizováno podle kódu |
| Fakturační podklad `invoiceDraft.js` | funguje jen s doplněným provozovatelem + DPH |
| Ostré platby | vypnuté (`paymentsLive: false`) |

Checklist vstupů: `reports/legal-owner-inputs.md`

## Co je hotové v Preview kódu

- Auth: registrace, potvrzení `/potvrzeni-emailu`, resend, login/logout, obnova hesla, změna hesla/e-mailu, session cookies
- Transakční šablony FOODGOU (HTML + CTA)
- Katalog, mapa, žádosti podniků, poptávky (odeslání mailu závisí na Resend)
- `launch:check` včetně DNS/HTTPS/Resend domain probe

## Co se v tomhle kole neměnilo

Produkční DB, Production deploy, Comgate LIVE, nové API klíče, nákup domény/služeb.
