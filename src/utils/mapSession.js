/** Session stav mapy (viewport + výběr) — přežije přepnutí na Hledat a zpět. */
export const MAP_SESSION_KEY = 'foodgou.map.session.v1'

export function readMapSession() {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(MAP_SESSION_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return null
    const lat = Number(data.lat)
    const lon = Number(data.lon)
    const zoom = Number(data.zoom)
    const selectedId = typeof data.selectedId === 'string' ? data.selectedId : ''
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(zoom)) {
      return selectedId ? { selectedId } : null
    }
    return { lat, lon, zoom, selectedId }
  } catch {
    return null
  }
}

export function writeMapSession(partial = {}) {
  if (typeof sessionStorage === 'undefined') return
  const prev = readMapSession() || {}
  const next = {
    lat: Number.isFinite(partial.lat) ? partial.lat : prev.lat,
    lon: Number.isFinite(partial.lon) ? partial.lon : prev.lon,
    zoom: Number.isFinite(partial.zoom) ? partial.zoom : prev.zoom,
    selectedId:
      partial.selectedId === undefined
        ? prev.selectedId || ''
        : String(partial.selectedId || ''),
  }
  try {
    sessionStorage.setItem(MAP_SESSION_KEY, JSON.stringify(next))
  } catch {
    /* quota / private mode */
  }
}

export function clearMapSessionSelection() {
  const prev = readMapSession()
  if (!prev) return
  writeMapSession({ ...prev, selectedId: '' })
}

/**
 * První klik = výběr, druhý klik na stejný bod = otevřít Hledat.
 * @returns {'select' | 'open-search' | 'clear'}
 */
export function mapPickAction(previousId, nextId) {
  const prev = String(previousId || '')
  const next = String(nextId || '')
  if (!next) return 'clear'
  if (prev && prev === next) return 'open-search'
  return 'select'
}
