# DNS diagnostika Resend — foodgou.cz (2026-12-01)

Bez změny DNS. Bez čekání na propagaci.

## Verdikt

**Záznamy Resend v DNS existují a jsou globálně viditelné (Wedos + Google 8.8.8.8 + Cloudflare 1.1.1.1), DNSSEC je validní (AD=true).**  
Resend hláška „Chybí všechny požadované záznamy“ proto **není způsobená prázdnou zónou ani Vercellem**. Nejpravděpodobnější je **nesoulad hodnot s tím, co aktuálně očekává Resend dashboard** (po regeneraci / re-add domény / jiný Forge vs klasický set).

Nameservery jsou **Wedos**, ne Vercel DNS. Úpravy Resend záznamů patří do Wedosu. Apex A a `www` CNAME na Vercel **nemenit**.

## Delegace

| Kontrola | Výsledek |
| --- | --- |
| Parent `.cz` (`a.ns.nic.cz`) | `ns.wedos.com` / `.eu` / `.net` / `.cz` |
| SOA | `ns.wedos.com`, serial `2026113009` |
| Vercel nameservery | **ne** — Vercel jen target A/CNAME |
| Zdvojená přípona (`*.foodgou.cz.foodgou.cz`) | NXDOMAIN (Status 3) — OK |

## HTTPS / Vercel

| Kontrola | Výsledek |
| --- | --- |
| Apex A | `216.198.79.1`, `64.29.17.1` (Vercel) |
| `www` CNAME | `94dbddd58dee40c0.vercel-dns-017.com` |
| TLS | Let's Encrypt, CN `foodgou.cz`, do **2027-02-28** |
| HTTP | 302 → Vercel SSO login (Preview ochrana) — očekávané |

## Resend-relevantní záznamy (naměřené)

| Host | Typ | Wedos / Google / Cloudflare | Poznámka |
| --- | --- | --- | --- |
| `resend._domainkey.foodgou.cz` | TXT | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDFTYwfZDUuOnavA/kPHakXJRYa15bOtKN2i3dPHxRKNoFhJbYtcXEa+jL2Ui9vLUXfX2L6dr9kkXLjCzkLHOf/Ztozx4pGb2gHSXNwixtkA99WyP1vo/RQIZvXCDUbg+wlONQA57PvMqRFC9nj4zH4KcPRkOtfrf3lNIZjofMYtQIDAQAB` | Bez `v=DKIM1;` (u Resend často stačí `p=…`); DNSSEC AD=true |
| `rsend.foodgou.cz` | CNAME | `rsend-euw1.forge.rmta.net` | Forge EU; žádný konflikt A/TXT/MX na stejném jméně |
| `send.foodgou.cz` | CNAME | `send.forge.rmta.net` | Forge; CNAME chain dává SPF/MX u cíle |
| `_dmarc.foodgou.cz` | TXT | `v=DMARC1; p=none;` | Volitelné; přítomné |

## Proč Resend říká „chybí vše“

DNS není prázdné. Možné příčiny podle priority:

1. **Resend teď očekává jiné hodnoty** než jsou ve Wedosu (nový DKIM `p=`, jiný region CNAME, nebo klasické MX+TXT místo Forge CNAME). UI pak označí všechny řádky jako chybějící/nesedící.
2. Doména byla v Resendu smazaná/znovu přidaná → nové požadované záznamy, staré DNS zůstaly.
3. Ověřování při úpravách ve **špatném panelu** (Vercel DNS místo Wedos) — pro aktuální veřejné záznamy ale neplatí (ty už na Wedosu jsou).

Lokální sending-only API klíč nemůže číst Resend Domains API (`restricted_api_key`), takže požadované hodnoty z Resendu nelze z API vytáhnout.

## Co neopravit

- Apex A → Vercel IP  
- `www` CNAME → `*.vercel-dns-017.com`  
- DNSSEC u Wedosu (řetězec DS/DNSKEY/RRSIG je AD=true)

## Doporučení

1. Otevři https://resend.com/domains → `foodgou.cz` → záložka Records.  
2. Pošli **screenshot** (Name / Type / Value / Status u každého řádku).  
3. Porovnej s tabulkou výše; ve **Wedos DNS** uprav jen Resend řádky na **přesnou shodu** s dashboardem.  
4. Znovu **Verify**.  
5. Teprve po `Verified` nastav `EMAIL_FROM=FoodGou <noreply@foodgou.cz>`.
