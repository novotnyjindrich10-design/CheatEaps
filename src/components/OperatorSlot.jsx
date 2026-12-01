/**
 * Blok v právních textech. `pending` = ještě chybí údaj / schválení.
 * Po doplnění identity nechávej `pending={false}` u bloků, které už mají hotový obsah.
 */
export default function OperatorSlot({ title, children, pending = true }) {
  return (
    <section className={pending ? 'legal-gap' : 'biz-section'}>
      {pending ? <p className="legal-gap-label">Doplní provozovatel</p> : null}
      <h2>{title}</h2>
      {children}
    </section>
  )
}
