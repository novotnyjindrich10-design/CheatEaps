import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildInvoiceDraft, buildOrdersCsv, suggestNextInvoiceNumber } from './invoiceDraft.js'
import { OPERATOR, operatorIsComplete, presentPrice } from './operator.js'

describe('provozovatel a DPH', () => {
  it('má ARES údaje a je neplátce DPH; DIČ zůstává prázdné', () => {
    assert.equal(operatorIsComplete(), true)
    assert.equal(OPERATOR.legalName, 'Mgr. Zdeněk Novotný')
    assert.equal(OPERATOR.ico, '69203105')
    assert.equal(OPERATOR.dic, '')
    assert.equal(OPERATOR.street, 'Odranec 34')
    assert.equal(OPERATOR.city, 'Věcov')
    assert.equal(OPERATOR.postalCode, '59242')
    assert.equal(OPERATOR.email, 'foodgocz@gmail.com')
    assert.equal(OPERATOR.vatStatus, 'non-payer')
  })

  it('u neplátce DPH je ceníková částka zároveň konečná', () => {
    const price = presentPrice(199)
    assert.equal(price.catalogAmount, 199)
    assert.equal(price.finalAmount, 199)
    assert.equal(price.vatAmount, 0)
    assert.equal(price.vatStatus, 'non-payer')
    assert.match(price.vatNote, /není plátce DPH/)
  })

  it('spočítá konečnou částku jen pro potvrzený režim a neúplného plátce nechá nepotvrzeného', () => {
    const nonPayer = presentPrice(199, { ...OPERATOR, vatStatus: 'non-payer', vatRatePercent: 21 })
    assert.equal(nonPayer.finalAmount, 199)
    assert.equal(nonPayer.vatAmount, 0)

    const included = presentPrice(199, {
      ...OPERATOR,
      vatStatus: 'payer',
      vatRatePercent: 21,
      catalogPriceIncludesVat: true,
    })
    assert.equal(included.finalAmount, 199)
    assert.match(included.vatNote, /včetně DPH 21 %/)

    const excluded = presentPrice(199, {
      ...OPERATOR,
      vatStatus: 'payer',
      vatRatePercent: 21,
      catalogPriceIncludesVat: false,
    })
    assert.equal(excluded.vatAmount, 42)
    assert.equal(excluded.finalAmount, 241)

    const incomplete = presentPrice(199, {
      ...OPERATOR,
      vatStatus: 'payer',
      vatRatePercent: null,
      catalogPriceIncludesVat: false,
    })
    assert.equal(incomplete.finalAmount, null)
    assert.equal(incomplete.vatStatus, 'unconfirmed')

    const draft = buildInvoiceDraft({
      amount: 199,
      companyName: 'Testovací firma',
      businessName: 'Testovací bistro',
      planName: 'Plus',
      serviceLabel: '30 dní',
      reference: 'CE-TEST',
    })
    assert.equal(draft.validDocument, false)
    assert.equal(draft.operatorComplete, true)
    assert.equal(draft.finalAmount, 199)
    assert.equal(draft.vatStatus, 'non-payer')
    assert.match(draft.text, /není účetní ani daňový doklad/)
    assert.match(draft.text, /Mgr\. Zdeněk Novotný/)
    assert.match(draft.text, /69203105/)
    assert.match(draft.text, /Konečná částka: 199 Kč/)

    const csv = buildOrdersCsv([
      {
        reference: 'CE1',
        status: 'active',
        paymentStatus: 'paid',
        paymentSource: 'gateway-test',
        planId: 'plus',
        amount: 199,
        currency: 'CZK',
        companyName: 'Firma',
        email: 'a@b.cz',
      },
    ])
    assert.match(csv, /reference,status,paymentStatus/)
    assert.match(csv, /gateway-test/)
    assert.match(csv, /non-payer/)
    assert.match(csv, /,yes\n/)
  })

  it('navrhne další číslo dokladu FG-ROK-NNN bez přepsání existujících', () => {
    assert.equal(suggestNextInvoiceNumber([], new Date('2026-03-01')), 'FG-2026-001')
    assert.equal(
      suggestNextInvoiceNumber(
        [{ invoiceNumber: 'FG-2026-001' }, { invoiceNumber: 'FG-2026-012' }, { invoiceNumber: 'OTHER' }],
        new Date('2026-03-01'),
      ),
      'FG-2026-013',
    )
  })
})
