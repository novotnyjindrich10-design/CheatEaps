import { Link } from 'react-router-dom'
import { CONTACT_EMAIL } from '../constants/brand'
import { OPERATOR, operatorAddress, operatorIsComplete } from '../constants/operator'

/**
 * Samostatná stránka s identifikací provozovatele (zákonná informační povinnost).
 * Celé jméno, IČO a sídlo se nesmí opakovat v patičce, hlavičce ani běžné navigaci.
 */
export default function Operator() {
  const ready = operatorIsComplete()

  return (
    <main className="page legal-page">
      <p className="biz-kicker">Provozovatel</p>
      <h1>Provozovatel služby FoodGou</h1>
      <p className="section-desc">
        Identifikační údaje provozovatele katalogu FoodGou Brno. Na ostatních stránkách webu
        se nezobrazují v hlavičce ani v patičce — jen odkaz sem.
      </p>

      {ready ? (
        <section className="biz-section" aria-labelledby="operator-id">
          <h2 id="operator-id">Identifikace</h2>
          <ul>
            <li>{OPERATOR.legalName}</li>
            <li>IČO: {OPERATOR.ico}</li>
            {OPERATOR.dic ? <li>DIČ: {OPERATOR.dic}</li> : <li>Není plátce DPH (bez DIČ).</li>}
            <li>Sídlo: {operatorAddress()}</li>
            <li>
              E-mail:{' '}
              <a href={`mailto:${OPERATOR.email || CONTACT_EMAIL}`}>{OPERATOR.email || CONTACT_EMAIL}</a>
            </li>
          </ul>
          <p className="section-desc">
            Údaje ověřené v ARES (IČO {OPERATOR.ico}
            {OPERATOR.aresCheckedAt ? `, kontrola ${OPERATOR.aresCheckedAt}` : ''}).
            Obchodní jméno v registru: Mgr. Zdeněk Novotný.
          </p>
        </section>
      ) : (
        <p className="deal-warning" role="status">
          Identita provozovatele v konfiguraci ještě chybí.
        </p>
      )}

      <section className="biz-section" aria-labelledby="operator-docs">
        <h2 id="operator-docs">Související dokumenty</h2>
        <p>
          Texty{' '}
          <Link to="/obchodni-podminky">obchodních podmínek</Link>,{' '}
          <Link to="/ochrana-osobnich-udaju">ochrany osobních údajů</Link> a{' '}
          <Link to="/cookies">cookies</Link> jsou návrhy ke schválení provozovatelem. Nejsou
          právně schválené.
        </p>
        <p>
          Provozní kontakt značky:{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          {' · '}
          <Link to="/kontakt">Kontakt</Link>
        </p>
      </section>
    </main>
  )
}
