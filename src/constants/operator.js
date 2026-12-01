/**
 * Údaje provozovatele (ověřeno v ARES 2026-12-01, IČO 69203105).
 * Veřejně se zobrazují jen na /provozovatel, v právních textech a na fakturačních podkladech.
 * Kontaktní e-mail značky je také v constants/brand.js (CONTACT_EMAIL).
 *
 * NEVEŘEJNÉ (jen Vercel env / účetní software, nikdy do gitu):
 * - Comgate merchant/secret, Resend API key, Supabase service role
 * - bankovní účet, hesla, soukromé kontakty
 *
 * launch:check zůstane BLOCKED, dokud OPERATOR_LEGAL_APPROVED není nastavené.
 */

export const OPERATOR = Object.freeze({
  /** Obchodní jméno dle ARES (ROS/RES). */
  legalName: 'Mgr. Zdeněk Novotný',
  ico: '69203105',
  dic: '',
  // Potvrzeno provozovatelem + ARES stavZdrojeDph NEEXISTUJICI.
  vatStatus: 'non-payer',
  vatRatePercent: null,
  catalogPriceIncludesVat: null,
  street: 'Odranec 34',
  city: 'Věcov',
  /** PSČ dle ARES (uživatel uvedl 592 44; registr má 59242). */
  postalCode: '59242',
  email: 'foodgocz@gmail.com',
  aresCheckedAt: '2026-12-01',
})

export function operatorIsComplete(source = OPERATOR) {
  const operator = source || OPERATOR
  return Boolean(
    String(operator.legalName || '').trim()
    && String(operator.ico || '').trim()
    && String(operator.street || '').trim()
    && String(operator.city || '').trim()
    && String(operator.postalCode || '').trim()
    && String(operator.email || '').trim(),
  )
}

export function operatorAddress(source = OPERATOR) {
  const operator = source || OPERATOR
  return [operator.street, operator.postalCode, operator.city].map((part) => String(part || '').trim()).filter(Boolean).join(', ')
}

/**
 * Ceníková částka a režim DPH podle předaných údajů provozovatele.
 * Bez druhého argumentu se použije OPERATOR. Prázdný nebo neznámý status
 * zůstane nepotvrzený: daň se nedopočítá a částka se neoznačí za konečnou.
 *
 * non-payer: konečná částka je ceník, DPH je 0.
 * payer + catalogPriceIncludesVat true: konečná částka je ceník.
 * payer + catalogPriceIncludesVat false: konečná částka je ceník plus daň.
 * Chybějící sazba nebo nejasné „včetně daně“ se nehádejí.
 */
export function presentPrice(amount, source = OPERATOR) {
  const operator = source || OPERATOR
  const catalogAmount = amount
  if (operator.vatStatus === 'non-payer') {
    return {
      catalogAmount,
      finalAmount: catalogAmount,
      vatAmount: 0,
      vatStatus: 'non-payer',
      vatNote: 'Konečná částka. DPH se nepřičítá, provozovatel není plátce DPH.',
    }
  }
  if (
    operator.vatStatus === 'payer'
    && Number.isFinite(operator.vatRatePercent)
    && operator.catalogPriceIncludesVat === true
  ) {
    return {
      catalogAmount,
      finalAmount: catalogAmount,
      vatAmount: null,
      vatStatus: 'payer',
      vatNote: `Konečná částka včetně DPH ${operator.vatRatePercent} %.`,
    }
  }
  if (
    operator.vatStatus === 'payer'
    && Number.isFinite(operator.vatRatePercent)
    && operator.catalogPriceIncludesVat === false
  ) {
    const vatAmount = Math.round((catalogAmount * operator.vatRatePercent) / 100)
    return {
      catalogAmount,
      finalAmount: catalogAmount + vatAmount,
      vatAmount,
      vatStatus: 'payer',
      vatNote: `Ceník je bez DPH. DPH ${operator.vatRatePercent} % činí ${vatAmount} Kč. Konečná částka je ${catalogAmount + vatAmount} Kč.`,
    }
  }
  return {
    catalogAmount,
    finalAmount: null,
    vatAmount: null,
    vatStatus: 'unconfirmed',
    vatNote:
      'Režim DPH není potvrzený. Částka v ceníku není dopočítaná o daň. Konečná částka na faktuře se určí až po doplnění statusu plátce.',
  }
}
