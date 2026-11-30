import assert from 'node:assert/strict'
import { describe, it, beforeEach } from 'node:test'
import {
  MAP_SESSION_KEY,
  mapPickAction,
  readMapSession,
  writeMapSession,
  clearMapSessionSelection,
} from './mapSession.js'

describe('mapSession', () => {
  beforeEach(() => {
    globalThis.sessionStorage?.clear?.()
  })

  it('mapPickAction: první klik select, druhý open-search', () => {
    assert.equal(mapPickAction('', 'a'), 'select')
    assert.equal(mapPickAction('a', 'b'), 'select')
    assert.equal(mapPickAction('a', 'a'), 'open-search')
    assert.equal(mapPickAction('a', ''), 'clear')
  })

  it('ukládá a čte viewport + selectedId', () => {
    if (typeof sessionStorage === 'undefined') {
      globalThis.sessionStorage = {
        store: {},
        getItem(key) {
          return this.store[key] ?? null
        },
        setItem(key, value) {
          this.store[key] = String(value)
        },
        clear() {
          this.store = {}
        },
      }
    }
    writeMapSession({ lat: 49.2, lon: 16.6, zoom: 15, selectedId: 'place-1' })
    const raw = sessionStorage.getItem(MAP_SESSION_KEY)
    assert.ok(raw)
    const saved = readMapSession()
    assert.equal(saved.lat, 49.2)
    assert.equal(saved.lon, 16.6)
    assert.equal(saved.zoom, 15)
    assert.equal(saved.selectedId, 'place-1')
    clearMapSessionSelection()
    assert.equal(readMapSession().selectedId, '')
    assert.equal(readMapSession().lat, 49.2)
  })
})
