import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

function source(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

describe('veřejné texty etapy 1', () => {
  it('přihlášení neukazuje interní návod', () => {
    const page = source('./AuthPage.jsx')
    assert.equal(page.includes('SQL'), false)
    assert.equal(page.includes('SUPABASE'), false)
    assert.equal(page.includes('Redirect URLs'), false)
    assert.equal(page.includes('Vercel'), false)
    assert.match(page, /Přihlášení teď není k dispozici/)
    assert.match(page, /\/ochrana-osobnich-udaju/)
    assert.match(page, /\/obchodni-podminky/)
  })

  it('právní stránky jsou kostra a nevymýšlejí provozovatele', () => {
    const privacy = source('./Privacy.jsx')
    const terms = source('./Terms.jsx')
    const slot = source('../components/OperatorSlot.jsx')
    const app = source('../App.jsx')
    assert.match(slot, /Doplní provozovatel/)
    assert.match(source('../components/LegalMissing.jsx'), /Kontaktní e-mail/)
    assert.match(source('../components/LegalMissing.jsx'), /Právní status projektu/)
    assert.equal(source('../components/LegalMissing.jsx').includes('@'), false)
    assert.match(source('../components/LegalMissing.jsx'), /CONTACT_EMAIL/)
    for (const text of [privacy, terms]) {
      assert.match(text, /OperatorSlot/)
      assert.match(text, /Návrh ke schválení/)
      assert.match(text, /není platn|nejsou platn/)
      assert.equal(/\b\d{8}\b/.test(text), false)
      assert.equal(text.includes('@'), false)
    }
    assert.match(source('../components/LegalMissing.jsx'), /není plátce DPH/)
    assert.match(app, /path="\/ochrana-osobnich-udaju"/)
    assert.match(app, /path="\/obchodni-podminky"/)
    assert.match(privacy, /schválení administrátorem/)
    assert.match(privacy, /Smazání celého účtu je na stránce Oblíbené/)
    assert.match(terms, /Odměny za body zůstávají vypnuté/)
    assert.match(terms, /SMAZAT/)
  })
})
