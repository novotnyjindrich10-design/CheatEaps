/**
 * FOODGOU značkové logo — graffiti artwork (čepice + FOODGOU + příbor + BRNO).
 * Velikost řídí CSS (.brand / .footer-logo); zachovává poměr stran.
 */
const LOGO_WEBP = '/brand/foodgou-logo.webp'
const LOGO_PNG = '/brand/foodgou-logo.png'
/** Intrinsic ratio after transparent trim */
export const LOGO_RATIO = 629 / 338

export default function Logo({
  showCity = true,
  className = '',
}) {
  void showCity

  return (
    <picture className={`foodgo-logo${className ? ` ${className}` : ''}`}>
      <source srcSet={LOGO_WEBP} type="image/webp" />
      <img
        src={LOGO_PNG}
        width={629}
        height={338}
        alt="FOODGOU Brno"
        decoding="async"
        draggable={false}
      />
    </picture>
  )
}
