/**
 * Netlify Functions 2.0 — jedna funkce pro všechny /api/* cesty.
 * Stejný Web Fetch router jako Vercel `api/index.js`.
 */
import { apiRouter } from '../../src/server/apiRouter.js'

export default {
  fetch(request) {
    return apiRouter(request)
  },
}

export const config = {
  path: '/api/*',
}
