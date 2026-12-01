import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isProductionDeploy,
  isSearchPreviewBuild,
  protectionBypassConfigured,
} from './runtimeEnv.js'

describe('runtimeEnv', () => {
  it('pozná produkci na Vercelu i Netlify', () => {
    assert.equal(isProductionDeploy({ VERCEL_ENV: 'production' }), true)
    assert.equal(isProductionDeploy({ CONTEXT: 'production' }), true)
    assert.equal(isProductionDeploy({ VERCEL_ENV: 'preview' }), false)
    assert.equal(isProductionDeploy({ CONTEXT: 'deploy-preview' }), false)
    assert.equal(isProductionDeploy({ CONTEXT: 'branch-deploy' }), false)
    assert.equal(isProductionDeploy({}), false)
  })

  it('preview build pro SEO', () => {
    assert.equal(isSearchPreviewBuild({ VERCEL_ENV: 'preview' }), true)
    assert.equal(isSearchPreviewBuild({ CONTEXT: 'deploy-preview' }), true)
    assert.equal(isSearchPreviewBuild({ CONTEXT: 'production' }), false)
  })

  it('bypass secret bez úniku hodnoty', () => {
    assert.equal(protectionBypassConfigured({}), false)
    assert.equal(protectionBypassConfigured({ VERCEL_AUTOMATION_BYPASS_SECRET: 'x' }), true)
    assert.equal(protectionBypassConfigured({ DEPLOY_PROTECTION_BYPASS: 'y' }), true)
  })
})
