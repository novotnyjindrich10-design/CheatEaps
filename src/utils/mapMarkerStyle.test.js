import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

// Mirror of RestaurantMap color mapping — keep in sync for regression.
const MARKER_COLORS = Object.freeze({
  pizza: '#e11d48',
  burger: '#c2410c',
  asia: '#ea580c',
  czech: '#92400e',
  green: '#15803d',
  kebab: '#b45309',
  mex: '#dc2626',
  coffee: '#78350f',
  fast: '#d97706',
  sweet: '#db2777',
  sponsored: '#a16207',
  default: '#c2410c',
})

const MARKER_TONES = Object.freeze({
  pizza: 'pizza',
  burger: 'burger',
  asijske: 'asia',
  ceske: 'czech',
  vegetarianske: 'green',
  veganske: 'green',
  kebab: 'kebab',
  cina: 'asia',
  mexiko: 'mex',
  kava: 'coffee',
  fastfood: 'fast',
  sladke: 'sweet',
  zdrave: 'green',
})

function placeTone(place) {
  if (place?.sponsored) return 'sponsored'
  return MARKER_TONES[place?.category] || 'default'
}

describe('map marker colors', () => {
  it('mapuje kategorie na rozlišitelné barvy bez glyphů', () => {
    assert.equal(placeTone({ category: 'pizza' }), 'pizza')
    assert.equal(placeTone({ category: 'asijske' }), 'asia')
    assert.equal(placeTone({ category: 'cina' }), 'asia')
    assert.equal(placeTone({ sponsored: true, category: 'pizza' }), 'sponsored')
    assert.notEqual(MARKER_COLORS.pizza, MARKER_COLORS.green)
    assert.notEqual(MARKER_COLORS.coffee, MARKER_COLORS.sweet)
    for (const color of Object.values(MARKER_COLORS)) {
      assert.match(color, /^#[0-9a-f]{6}$/i)
    }
  })
})
