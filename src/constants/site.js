import { FUTURE_ORIGIN } from './brand.js'

/**
 * Aktivní kanonická adresa (Vercel produkce cheat-eaps).
 * Build ji použije, i když PUBLIC_SITE_URL chybí.
 *
 * foodgou.cz je ve Vercelu přiřazená na Preview větev foodgo-launch-preview
 * (ne na Production / main). Po cutoveru:
 * 1) mergni FOODGOU do main / promote Production
 * 2) v Domains odstraň gitBranch u foodgou.cz (nebo přiřaď k Production)
 * 3) nastav CANONICAL_ORIGIN + PUBLIC_SITE_URL na FUTURE_ORIGIN
 * 4) v pageMeta.js vyřaď foodgou.cz z isNonProductionHost
 * 5) Supabase Site URL / Redirect URLs + Resend domain
 */
export const CANONICAL_ORIGIN = 'https://cheat-eaps.vercel.app'

/** Plánovaný origin foodgou.cz — zatím nepoužívat v redirect URLs / Site URL. */
export { FUTURE_ORIGIN }
