import { FUTURE_ORIGIN } from './brand.js'

/**
 * Aktivní kanonická adresa (Vercel produkce cheat-eaps).
 * Build ji použije, i když PUBLIC_SITE_URL chybí.
 * Auth redirecty a funkční URL zatím nepřepínat na FUTURE_ORIGIN.
 */
export const CANONICAL_ORIGIN = 'https://cheat-eaps.vercel.app'

/** Plánovaný origin foodgou.cz — zatím nepoužívat v redirect URLs / Site URL. */
export { FUTURE_ORIGIN }
