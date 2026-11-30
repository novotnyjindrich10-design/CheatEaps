/**
 * Rozbor odkazů z Auth e-mailů (recovery, signup, email_change).
 * recoveryLink.js zůstává specializovaný na /nove-heslo.
 */
import {
  hasRecoveryCallback,
  NEW_PASSWORD_PATH,
  parseRecoveryLink,
  recoveryCallbackLocation,
  recoveryFailureMessage,
  recoveryPrepareBody,
  stripRecoveryParams,
} from './recoveryLink.js'

export const CONFIRM_EMAIL_PATH = '/potvrzeni-emailu'

const CONFIRM_TYPES = new Set(['signup', 'email_change', 'invite', 'magiclink'])

function paramsFrom(href) {
  let url
  try {
    url = new URL(href, 'http://127.0.0.1')
  } catch {
    return null
  }
  const hash = new URLSearchParams(url.hash.startsWith('#') ? url.hash.slice(1) : url.hash)
  const query = url.searchParams
  const read = (key) => hash.get(key) || query.get(key) || ''
  return { url, read }
}

export function authCallbackKind(href) {
  const parsed = paramsFrom(href)
  if (!parsed) return 'none'
  const type = parsed.read('type')
  if (type === 'recovery') return 'recovery'
  if (CONFIRM_TYPES.has(type)) return 'confirm'
  if (parsed.read('error') || parsed.read('error_code')) {
    return CONFIRM_TYPES.has(String(parsed.read('error_code') || '').toLowerCase()) ? 'confirm' : 'recovery'
  }
  if (parsed.read('access_token') || parsed.read('token_hash') || parsed.read('code')) {
    return type ? 'none' : 'recovery'
  }
  return 'none'
}

export function parseConfirmLink(href) {
  const parsed = paramsFrom(href)
  if (!parsed) return { status: 'missing' }
  const { read } = parsed
  const errorCode = read('error_code')
  const error = read('error')
  if (error || errorCode) return { status: 'invalid', error: errorCode || error }

  const type = read('type') || 'signup'
  if (!CONFIRM_TYPES.has(type)) return { status: 'missing' }

  const accessToken = read('access_token')
  const refreshToken = read('refresh_token')
  const code = read('code')
  const tokenHash = read('token_hash')
  const flowId = read('sb_flow_id')

  if (accessToken && refreshToken) {
    return { status: 'ready', kind: 'tokens', accessToken, refreshToken, type }
  }
  if (tokenHash) {
    return { status: 'ready', kind: 'token_hash', tokenHash, type }
  }
  if (code) {
    return { status: 'ready', kind: 'code', code, flowId: flowId || '', type }
  }
  return { status: 'missing' }
}

export function confirmPrepareBody(link) {
  if (!link || link.status !== 'ready') return null
  if (link.kind === 'tokens') {
    return { accessToken: link.accessToken, refreshToken: link.refreshToken, type: link.type }
  }
  if (link.kind === 'token_hash') {
    return { tokenHash: link.tokenHash, type: link.type }
  }
  if (link.kind === 'code') {
    return { code: link.code, flowId: link.flowId || '', type: link.type }
  }
  return null
}

export function hasAuthEmailCallback(href) {
  const kind = authCallbackKind(href)
  if (kind === 'confirm') {
    const link = parseConfirmLink(href)
    return link.status === 'ready' || link.status === 'invalid' || Boolean(paramsFrom(href)?.read('error'))
  }
  return hasRecoveryCallback(href)
}

export function authEmailCallbackLocation(href) {
  const kind = authCallbackKind(href)
  const parsed = paramsFrom(href)
  if (!parsed) {
    return { pathname: kind === 'confirm' ? CONFIRM_EMAIL_PATH : NEW_PASSWORD_PATH }
  }
  if (kind === 'confirm') {
    return {
      pathname: CONFIRM_EMAIL_PATH,
      search: parsed.url.search,
      hash: parsed.url.hash,
    }
  }
  return recoveryCallbackLocation(href)
}

export function confirmFailureMessage(status, detail = '') {
  const blob = `${status} ${detail}`.toLowerCase()
  if (blob.includes('expired') || blob.includes('otp') || blob.includes('invalid')) {
    return 'Odkaz je neplatný, vypršel, nebo už byl použitý. Požádej o nový potvrzovací e-mail.'
  }
  if (status === 'missing') {
    return 'Chybí platný odkaz z e-mailu. Otevři odkaz znovu, nebo si nech poslat nový.'
  }
  return recoveryFailureMessage(status, detail)
}

export {
  NEW_PASSWORD_PATH,
  parseRecoveryLink,
  recoveryPrepareBody,
  stripRecoveryParams,
  recoveryFailureMessage,
}
