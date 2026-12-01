import { PUBLIC_V1 } from '../constants/publicV1.js'
import { CANONICAL_ORIGIN } from '../constants/site.js'

const BASE_SITEMAP_PATHS = [
  '/',
  '/results',
  '/nevim-co-jist',
  '/pro-podniky',
  '/o-foodgo',
  '/kontakt',
  '/provozovatel',
  '/reklamni-zvyrazneni',
  '/cookies',
  '/ochrana-osobnich-udaju',
  '/obchodni-podminky',
]

export const SITEMAP_PATHS = PUBLIC_V1.supportInSitemap
  ? [...BASE_SITEMAP_PATHS.slice(0, 4), '/podpor-me', ...BASE_SITEMAP_PATHS.slice(4)]
  : BASE_SITEMAP_PATHS

export function publicSiteOrigin(value) {
  const origin = String(value || '').trim().replace(/\/$/, '')
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) return ''
  return origin
}

/** Prázdné nebo ne-https PUBLIC_SITE_URL nesmí do sitemap dostat localhost. */
export function sitemapOrigin(value) {
  return publicSiteOrigin(value) || CANONICAL_ORIGIN
}

export function sitemapUrls(origin, ids) {
  const base = sitemapOrigin(origin)
  const urls = SITEMAP_PATHS.map((path) => (path === '/' ? `${base}/` : `${base}${path}`))
  const seen = new Set()
  for (const id of ids) {
    const safe = String(id || '').trim()
    if (!safe || seen.has(safe)) continue
    seen.add(safe)
    urls.push(`${base}/restaurant/${encodeURIComponent(safe)}`)
  }
  return urls
}

function escapeXml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Preview / deploy-preview build nesmí soutěžit s produkcí ve vyhledávání. */
export function isSearchPreviewBuild(env = process.env) {
  if (String(env?.VERCEL_ENV || '').toLowerCase() === 'preview') return true
  const context = String(env?.CONTEXT || '').toLowerCase()
  return context === 'deploy-preview' || context === 'branch-deploy' || context === 'dev'
}

export function sitemapXml(urls) {
  const body = urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

/** Preview build: Disallow vše. Production: Allow + Sitemap na kanonickém originu. */
export function robotsTxt(origin, { preview = false } = {}) {
  const base = sitemapOrigin(origin)
  if (preview) {
    return [
      'User-agent: *',
      'Disallow: /',
      '',
      '# Preview / staging — neindexovat. Produkční robots vznikne až po cutoveru na foodgou.cz.',
      '',
    ].join('\n')
  }
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /prihlaseni',
    'Disallow: /registrace',
    'Disallow: /nove-heslo',
    'Disallow: /oblibene',
    'Disallow: /odmeny',
    'Disallow: /porovnani',
    'Disallow: /nabidka',
    'Disallow: /podpor-me',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n')
}
