import { CONTACT_EMAIL } from '../constants/brand'
import { operatorIsComplete } from '../constants/operator'

/** Co ještě chybí ke schváleným právním textům (identita provozovatele je už v konfiguraci). */
const MISSING = [
  'Právní status projektu a schválení textů provozovatelem',
  'Podnikatelské oprávnění k propagaci podniků (kontrolováno provozovatelem)',
  'Způsob, jak uplatnit žádost o přístup, opravu nebo výmaz (postup + lhůty)',
  'Doby uložení účtu, recenzí, hlášení a žádostí podniků',
  'Právní základy zpracování',
  'Seznam zpracovatelů a údaj, jestli jsou mimo EU nebo EHP',
]

const CONFIRMED = [
  'Identita provozovatele (jméno, IČO, sídlo, e-mail) je doplněná a ověřená v ARES — viz stránka Provozovatel.',
  'Provozovatel není plátce DPH (ceníkové částky Start 99 Kč, Plus 199 Kč a Premium 399 Kč jsou konečné, DPH 0 Kč).',
]

export default function LegalMissing() {
  const operatorReady = operatorIsComplete()
  return (
    <section className="legal-gap" aria-labelledby="legal-missing-title">
      <p className="legal-gap-label">Ke schválení provozovatelem</p>
      <h2 id="legal-missing-title">Co v textu ještě chybí</h2>
      <p>
        Identita provozovatele je v konfiguraci doplněná. Níže zůstávají body, které musí
        provozovatel doplnit nebo nechat právně zkontrolovat, než se text použije jako platný.
      </p>
      <p>
        Provozní kontakt značky FoodGou je{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        {operatorReady
          ? '. Veřejná identifikace je na stránce Provozovatel.'
          : '. Identita provozovatele (jméno, adresa, IČO) v konfiguraci stále chybí a nesmí se odhadovat.'}
      </p>
      <h3>Potvrzené provozovatelem</h3>
      <ul>
        {CONFIRMED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3>Stále ke schválení / doplnění</h3>
      <ul>
        {MISSING.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  )
}
