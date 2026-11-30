import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CONFIRM_EMAIL_PATH,
  authCallbackKind,
  authEmailCallbackLocation,
  confirmPrepareBody,
  hasAuthEmailCallback,
  parseConfirmLink,
} from './authCallback.js'

describe('auth e-mail callback', () => {
  it('rozliší signup potvrzení od recovery', () => {
    const signupHref =
      'http://127.0.0.1:5173/#access_token=a&refresh_token=b&type=signup'
    assert.equal(authCallbackKind(signupHref), 'confirm')
    assert.equal(hasAuthEmailCallback(signupHref), true)
    assert.deepEqual(authEmailCallbackLocation(signupHref), {
      pathname: CONFIRM_EMAIL_PATH,
      search: '',
      hash: '#access_token=a&refresh_token=b&type=signup',
    })

    const ready = parseConfirmLink(signupHref)
    assert.equal(ready.status, 'ready')
    assert.equal(ready.type, 'signup')
    assert.deepEqual(confirmPrepareBody(ready), {
      accessToken: 'a',
      refreshToken: 'b',
      type: 'signup',
    })
  })

  it('email_change a token_hash jdou na potvrzení', () => {
    const href = 'http://127.0.0.1:5173/potvrzeni-emailu?token_hash=hash-1&type=email_change'
    assert.equal(authCallbackKind(href), 'confirm')
    const link = parseConfirmLink(href)
    assert.equal(link.kind, 'token_hash')
    assert.deepEqual(confirmPrepareBody(link), { tokenHash: 'hash-1', type: 'email_change' })
  })

  it('recovery zůstává na /nove-heslo a kategorie nespouští callback', () => {
    const recovery = 'http://127.0.0.1:5173/#access_token=a&refresh_token=b&type=recovery'
    assert.equal(authCallbackKind(recovery), 'recovery')
    assert.equal(authEmailCallbackLocation(recovery).pathname, '/nove-heslo')
    assert.equal(hasAuthEmailCallback('http://127.0.0.1:5173/results?type=pizza'), false)
  })
})
