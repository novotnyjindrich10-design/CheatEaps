import { BRAND_CITY as BRAND } from '../constants/brand.js'

const PAGES = {
  '/': {
    title: 'FoodGou Brno — kde se najíst v Brně podle chuti a rozpočtu',
    description:
      'Kde se najíst v Brně: katalog restaurací, kaváren a rychlého občerstvení. Filtruj podle kategorie, ověřené ceny a vzdálenosti.',
  },
  '/results': {
    title: 'Restaurace a kavárny v Brně | FoodGou Brno',
    description:
      'Najdi restauraci, kavárnu nebo bistro v Brně podle kategorie, ověřené ceny a vzdálenosti. Levné jídlo oddělujeme od odhadů.',
  },
  '/oblibene': {
    title: 'Oblíbené | FoodGou Brno',
    description: 'Restaurace uložené v prohlížeči nebo k účtu FoodGou.',
    robots: 'noindex, nofollow',
  },
  '/nevim-co-jist': {
    title: 'Nevím, co jíst | FoodGou Brno',
    description: 'Náhodný tip na restauraci v Brně podle ceny, kategorie a vzdálenosti.',
  },
  '/porovnani': {
    title: 'Porovnání podniků | FoodGou Brno',
    description: 'Porovnání až tří podniků z katalogu FoodGou podle ceny, lokality a doložené nabídky.',
    robots: 'noindex',
  },
  '/odmeny': {
    title: 'Slevy a body | FoodGou Brno',
    description: 'Slevy nalezené u oficiálních zdrojů a stav věrnostních bodů FoodGou.',
    robots: 'noindex, nofollow',
  },
  '/pro-podniky': {
    title: 'Pro podniky v Brně | FoodGou Brno',
    description:
      'Nezávazná poptávka propagace Start, Plus a Premium v katalogu FoodGou Brno. Hledání pro návštěvníky zůstává zdarma.',
  },
  '/pro-podniky/ucet': {
    title: 'Správa podniku | FoodGou Brno',
    description: 'Žádost o správu profilu a stav vlastní poptávky propagace.',
    robots: 'noindex, nofollow',
  },
  '/podpor-me': {
    title: 'Podpoř FoodGou Brno',
    description: 'Dobrovolná podpora katalogu FoodGou Brno.',
  },
  '/ochrana-osobnich-udaju': {
    title: 'Ochrana osobních údajů | FoodGou Brno',
    description: 'Jak FoodGou Brno pracuje s účtem, recenzemi a polohou v prohlížeči.',
  },
  '/obchodni-podminky': {
    title: 'Obchodní podmínky | FoodGou Brno',
    description: 'Podmínky používání katalogu FoodGou Brno. Text není právní posudek.',
  },
  '/o-foodgo': {
    title: 'O FoodGou | FoodGou Brno',
    description: 'Co je FoodGou Brno: katalog jídla v Brně podle chuti, ceny a vzdálenosti.',
  },
  '/kontakt': {
    title: 'Kontakt | FoodGou Brno',
    description: 'Kontaktní e-mail FoodGou Brno a odkaz na stránku Provozovatel.',
  },
  '/provozovatel': {
    title: 'Provozovatel | FoodGou Brno',
    description: 'Identifikace provozovatele služby FoodGou Brno.',
  },
  '/cookies': {
    title: 'Cookies | FoodGou Brno',
    description: 'Jak FoodGou Brno používá cookies a úložiště prohlížeče. Bez reklamních skriptů třetích stran.',
  },
  '/reklamni-zvyrazneni': {
    title: 'Reklamní zvýraznění | FoodGou Brno',
    description: 'Jak funguje placené označení Sponzorováno v katalogu FoodGou Brno.',
  },
  '/prihlaseni': {
    title: 'Přihlášení | FoodGou Brno',
    description: 'Přihlášení k účtu FoodGou.',
    robots: 'noindex',
  },
  '/registrace': {
    title: 'Registrace | FoodGou Brno',
    description: 'Založení účtu FoodGou.',
    robots: 'noindex',
  },
  '/nove-heslo': {
    title: 'Nové heslo | FoodGou Brno',
    description: 'Nastavení nového hesla k účtu FoodGou.',
    robots: 'noindex',
  },
  '/potvrzeni-emailu': {
    title: 'Potvrzení e-mailu | FoodGou Brno',
    description: 'Potvrzení e-mailové adresy k účtu FoodGou.',
    robots: 'noindex, nofollow',
  },
}

export function metaForPath(pathname) {
  const path = String(pathname || '/').split('?')[0] || '/'
  if (path.startsWith('/nabidka/')) {
    return {
      title: `Nabídka | ${BRAND}`,
      description: 'Detail slevy FoodGou. Kód je až po přihlášení.',
      path,
      robots: 'noindex, nofollow',
    }
  }
  if (path.startsWith('/admin')) {
    return {
      title: `Administrace | ${BRAND}`,
      description: 'Interní správa FoodGou.',
      path,
      robots: 'noindex, nofollow',
    }
  }
  if (path.startsWith('/restaurant/')) {
    return {
      title: `Podnik | ${BRAND}`,
      description: 'Detail podniku v katalogu FoodGou Brno.',
      path,
      robots: '',
    }
  }
  const known = PAGES[path]
  if (!known) {
    return {
      title: `Stránka nenalezena | ${BRAND}`,
      description: 'Tahle adresa v FoodGou není.',
      path,
      robots: 'noindex',
    }
  }
  return { path, robots: '', ...known }
}

function setNamed(selector, create, value) {
  let node = document.head.querySelector(selector)
  if (!node) {
    node = create()
    document.head.appendChild(node)
  }
  if (node.tagName === 'TITLE') node.textContent = value
  else if (node.tagName === 'LINK') node.setAttribute('href', value)
  else node.setAttribute('content', value)
}

/** Preview / staging hostnames must not compete with production in search. */
export function isNonProductionHost(hostname = typeof location !== 'undefined' ? location.hostname : '') {
  const host = String(hostname || '').toLowerCase()
  if (!host || host === 'localhost' || host === '127.0.0.1') return true
  if (host.includes('-git-')) return true
  if (host.endsWith('.vercel.app') && host !== 'cheat-eaps.vercel.app') return true
  // Netlify deploy previews / branch deploys / default site until foodgou.cz cutover.
  if (host.endsWith('.netlify.app')) return true
  // foodgou.cz remains noindex until CANONICAL_ORIGIN switches (see constants/site.js).
  if (host === 'foodgou.cz' || host === 'www.foodgou.cz') return true
  return false
}

export function applyPageMeta(meta) {
  if (typeof document === 'undefined' || !meta) return
  document.title = meta.title
  setNamed('meta[name="description"]', () => {
    const el = document.createElement('meta')
    el.setAttribute('name', 'description')
    return el
  }, meta.description)
  setNamed('meta[property="og:title"]', () => {
    const el = document.createElement('meta')
    el.setAttribute('property', 'og:title')
    return el
  }, meta.title)
  setNamed('meta[property="og:description"]', () => {
    const el = document.createElement('meta')
    el.setAttribute('property', 'og:description')
    return el
  }, meta.description)
  setNamed('meta[property="og:type"]', () => {
    const el = document.createElement('meta')
    el.setAttribute('property', 'og:type')
    return el
  }, 'website')
  const robots = isNonProductionHost()
    ? 'noindex, nofollow'
    : meta.robots || 'index,follow'
  setNamed('meta[name="robots"]', () => {
    const el = document.createElement('meta')
    el.setAttribute('name', 'robots')
    return el
  }, robots)
  if (typeof location !== 'undefined' && location.origin) {
    const url = `${location.origin}${meta.path || '/'}`
    setNamed('link[rel="canonical"]', () => {
      const el = document.createElement('link')
      el.setAttribute('rel', 'canonical')
      return el
    }, url)
    setNamed('meta[property="og:url"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('property', 'og:url')
      return el
    }, url)
    const image =
      meta.image && String(meta.image).startsWith(location.origin)
        ? meta.image
        : meta.image && String(meta.image).startsWith('/')
          ? `${location.origin}${meta.image}`
          : `${location.origin}/logo-mark.png`
    setNamed('meta[property="og:image"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('property', 'og:image')
      return el
    }, image)
    setNamed('meta[name="twitter:card"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('name', 'twitter:card')
      return el
    }, 'summary_large_image')
    setNamed('meta[name="twitter:title"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('name', 'twitter:title')
      return el
    }, meta.title)
    setNamed('meta[name="twitter:description"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('name', 'twitter:description')
      return el
    }, meta.description)
    setNamed('meta[name="twitter:image"]', () => {
      const el = document.createElement('meta')
      el.setAttribute('name', 'twitter:image')
      return el
    }, image)
  }
}
