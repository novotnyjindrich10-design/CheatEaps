# FOODGOU e-mail go-live (2026-12-01)

## Hotovo

| Krok | Výsledek |
| --- | --- |
| Resend domain `foodgou.cz` | Verified (`fromProbeStatus` 200) |
| Preview `EMAIL_FROM` | `FoodGou <noreply@foodgou.cz>` |
| `INQUIRY_TO_EMAIL` / Reply-To | `foodgocz@gmail.com` |
| Probe na `foodgocz@gmail.com` (≠ Resend owner) | **API accepted** (transactional + business-approval) |
| Auth CTA odkazy v šablonách | `/potvrzeni-emailu`, `/nove-heslo` OK |
| Approval e-mail | CTA „Otevřít profil podniku“ |

## API vs schránka

- `apiAccepted: true` = Resend přijal odeslání a vrátil id.
- **Doručení do schránky** musí potvrdit člověk v `foodgocz@gmail.com` (včetně spamu). Agent schránku nečte.

## Blokováno bez tokenu

`SUPABASE_ACCESS_TOKEN` lokálně chybí → Auth SMTP + české šablony na foodgo-preview **nenastaveny automaticky**.  
Minimální postup: `docs/FOODGO_EMAIL_GO_LIVE.md` (A token / B dashboard).

Bez SMTP nelze autonomně dokončit E2E: registrace, potvrzení, resend, obnova hesla, změna e-mailu (to posílá Supabase Auth, ne FoodGou HTTP).

## Neměněno

Produkční DB, DNS, `PAYMENTS_LIVE`.
