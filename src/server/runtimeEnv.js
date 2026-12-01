/**
 * Hosting-agnostic prostředí (Vercel + Netlify).
 * Tajné hodnoty nečte — jen klasifikuje runtime.
 */

/** @param {NodeJS.ProcessEnv | Record<string, string | undefined>} [env] */
export function isProductionDeploy(env = process.env) {
  const vercel = String(env.VERCEL_ENV ?? '').trim().toLowerCase()
  if (vercel === 'production') return true
  if (vercel === 'preview' || vercel === 'development') return false

  const context = String(env.CONTEXT ?? '').trim().toLowerCase()
  if (context === 'production') return true
  if (context === 'deploy-preview' || context === 'branch-deploy' || context === 'dev') return false

  // Netlify také nastavuje NETLIFY=true; bez CONTEXT nehádej produkci.
  return false
}

/** Preview / branch / local build — nesmí soutěžit v indexaci. */
export function isSearchPreviewBuild(env = process.env) {
  if (String(env.VERCEL_ENV || '').toLowerCase() === 'preview') return true
  const context = String(env.CONTEXT || '').toLowerCase()
  if (context === 'deploy-preview' || context === 'branch-deploy' || context === 'dev') return true
  return false
}

/** Bypass secret pro chráněné deploye (Vercel Automation Bypass / Netlify deploy password JWT). */
export function protectionBypassConfigured(env = process.env) {
  return Boolean(
    String(env.VERCEL_AUTOMATION_BYPASS_SECRET ?? '').trim()
    || String(env.NETLIFY_DEPLOY_PASSWORD ?? '').trim()
    || String(env.DEPLOY_PROTECTION_BYPASS ?? '').trim(),
  )
}
