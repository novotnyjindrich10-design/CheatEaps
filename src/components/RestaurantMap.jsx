import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { SPONSORED_LABEL } from '../constants/monetization'
import { hasFiniteLatLon } from '../utils/geo'
import {
  boundsFromPlaces,
  BRNO_MAP_CENTER,
  BRNO_MAP_DEFAULT_ZOOM,
  BRNO_MAP_MAX_BOUNDS,
  placesFingerprint,
  placesForMap,
  pickVisibleLabels,
  MAP_LABEL_MIN_ZOOM,
  MAP_CLUSTER_DISABLE_ZOOM,
  MAP_FOCUS_WIDTH_M,
  MAP_FOCUS_ZOOM,
  zoomForMapWidth,
  escapeMapLabel,
} from '../utils/mapPlaces'
import { resolveMapTileConfig } from '../utils/mapTiles'
import { ensureMaplibreWorker } from '../utils/maplibreWorker'
import { mapPickAction, readMapSession, writeMapSession } from '../utils/mapSession'
import { buildResultsSearchParams } from '../utils/filterRestaurants'

function assetUrl(value) {
  if (typeof value === 'string' && value) return value
  if (value && typeof value === 'object' && typeof value.default === 'string') return value.default
  return ''
}

const placeIcon = L.icon({
  iconUrl: assetUrl(markerIcon) || markerIcon,
  iconRetinaUrl: assetUrl(markerIcon2x) || markerIcon2x,
  shadowUrl: assetUrl(markerShadow) || markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41],
})

L.Icon.Default.mergeOptions({
  iconRetinaUrl: placeIcon.options.iconRetinaUrl,
  iconUrl: placeIcon.options.iconUrl,
  shadowUrl: placeIcon.options.shadowUrl,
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

const MARKER_GLYPH = Object.freeze({
  pizza: 'P',
  burger: 'B',
  asia: 'A',
  czech: 'Č',
  green: 'V',
  kebab: 'K',
  mex: 'M',
  coffee: 'C',
  fast: 'F',
  sweet: 'S',
  sponsored: '★',
  default: '•',
})

const GPS_DOT = '#2563eb'
const GPS_RING = '#3b82f6'

function markerIconFor(place, selected) {
  const tone = place.sponsored ? 'sponsored' : MARKER_TONES[place.category] || 'default'
  const glyph = MARKER_GLYPH[tone] || MARKER_GLYPH.default
  const selectedClass = selected ? ' is-selected' : ''
  return L.divIcon({
    className: `fg-map-marker fg-map-marker--${tone}${selectedClass}`,
    html: `<span class="fg-map-marker-pin" aria-hidden="true"><span class="fg-map-marker-glyph">${glyph}</span></span>`,
    iconSize: selected ? [32, 40] : [28, 36],
    iconAnchor: selected ? [16, 38] : [14, 34],
    popupAnchor: [0, -28],
  })
}

async function addBasemap(map, tiles) {
  if (tiles.mode === 'vector-style') {
    ensureMaplibreWorker()
    const { maplibreGL } = await import('@maplibre/maplibre-gl-leaflet')
    const layer = maplibreGL({
      style: tiles.styleUrl,
      interactive: false,
      attributionControl: false,
    })
    // maplibre-gl-leaflet plánuje rAF v _transitionEnd; po unmountu _map == null → getZoom crash.
    layer._transitionEnd = function guardedTransitionEnd() {
      L.Util.requestAnimFrame(function () {
        if (!this._map || !this._glMap) return
        try {
          const zoom = this._map.getZoom()
          const center = this._map.getCenter()
          const offset = this._map.latLngToContainerPoint(this._map.getBounds().getNorthWest())
          this._resizeContainer()
          L.DomUtil.setTransform(this._glMap._actualCanvas, offset, 1)
          this._glMap.once(
            'moveend',
            L.Util.bind(function () {
              if (!this._map) return
              this._zoomEnd()
            }, this),
          )
          this._glMap.jumpTo({ center, zoom: zoom - 1 })
        } catch {
          /* mapa už není připojená */
        }
      }, this)
    }
    layer.addTo(map)
    if (tiles.attribution) map.attributionControl?.addAttribution(tiles.attribution)
    const hidePoi = () => {
      const gl = typeof layer.getMaplibreMap === 'function' ? layer.getMaplibreMap() : null
      if (!gl?.getStyle) return
      const style = gl.getStyle()
      for (const lyr of style?.layers || []) {
        if (lyr.type !== 'symbol') continue
        const id = String(lyr.id || '')
        if (/poi|place_label|housenumber|transit/i.test(id)) {
          try {
            gl.setLayoutProperty(id, 'visibility', 'none')
          } catch {
            /* vrstva nemusí existovat */
          }
        }
      }
    }
    const glMap = typeof layer.getMaplibreMap === 'function' ? layer.getMaplibreMap() : null
    if (glMap) {
      if (glMap.isStyleLoaded?.()) hidePoi()
      else glMap.once?.('load', hidePoi)
      glMap.on?.('styledata', hidePoi)
    }
    return layer
  }

  return L.tileLayer(tiles.url, {
    attribution: tiles.attribution,
    subdomains: tiles.subdomains || 'abcd',
    maxZoom: 19,
  }).addTo(map)
}

function originKey(origin) {
  if (!hasFiniteLatLon(origin?.lat, origin?.lon)) return ''
  return `${origin.type || 'x'}:${origin.lat.toFixed(5)},${origin.lon.toFixed(5)}`
}

function sheetMetaBits(place) {
  if (!place) return []
  const bits = []
  if (place.sponsored) bits.push(SPONSORED_LABEL)
  if (place.cuisineLabel) bits.push(place.cuisineLabel)
  if (place.distanceLabel) bits.push(place.distanceLabel)
  if (place.priceLabel) bits.push(place.priceLabel)
  else if (place.priceStatus) bits.push(place.priceStatus)
  if (place.hoursLabel) bits.push(place.hoursLabel)
  if (place.ratingLabel) bits.push(place.ratingLabel)
  return bits
}

function ImmersivePlaceSheet({ place, onOpen, onClose }) {
  if (!place) return null
  const bits = sheetMetaBits(place)
  return (
    <div className="map-place-sheet-host" data-testid="map-place-sheet">
      <article className="map-place-card map-place-card--sheet" aria-live="polite">
        <button type="button" className="map-place-sheet-dismiss" onClick={onClose} aria-label="Zavřít kartu">
          <span aria-hidden="true" />
        </button>
        <button
          type="button"
          className="map-place-sheet-open"
          data-testid="map-place-card"
          data-place-id={place.id}
          onClick={() => onOpen(place.id)}
          aria-label={`${place.name} — otevřít ve Hledat`}
        >
          {place.photoUrl ? (
            <img className="map-place-photo" src={place.photoUrl} alt="" loading="lazy" decoding="async" />
          ) : (
            <span className="map-place-photo map-place-photo--empty" aria-hidden="true" />
          )}
          <span className="map-place-copy">
            <span className="map-place-title">{place.name}</span>
            {bits.length > 0 ? (
              <span className="map-place-meta map-place-meta--row">
                {bits.map((bit, index) => (
                  <span key={`${bit}-${index}`}>{bit}</span>
                ))}
              </span>
            ) : null}
          </span>
        </button>
      </article>
    </div>
  )
}

export default function RestaurantMap({
  restaurants = [],
  selectedId = '',
  onSelect,
  userOrigin = null,
  onLocate,
  locating = false,
  locationError = '',
  onForget,
  focusToken = 0,
  onReady,
  onAreaSearch,
  areaFilterActive = false,
  searchFilters = null,
}) {
  const navigate = useNavigate()
  const mapId = useId().replace(/:/g, '')
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const clusterRef = useRef(null)
  const basemapRef = useRef(null)
  const markersRef = useRef(new Map())
  const userLayerRef = useRef(null)
  const fittedFingerprintRef = useRef('')
  const builtFingerprintRef = useRef('')
  const selectedMarkerRef = useRef('')
  const flownFocusRef = useRef(0)
  const userAdjustedRef = useRef(false)
  const programmaticMoveRef = useRef(false)
  const centeredOriginKeyRef = useRef('')
  const readyNotifiedRef = useRef(false)
  const suppressMapClickRef = useRef(false)
  const onSelectRef = useRef(onSelect)
  const onReadyRef = useRef(onReady)
  const pickRef = useRef(() => {})
  const pickedIdRef = useRef('')
  const searchFiltersRef = useRef(searchFilters)
  const [ready, setReady] = useState(false)
  const [basemapError, setBasemapError] = useState('')
  const [pickedId, setPickedId] = useState(selectedId || '')
  const [trackedSelected, setTrackedSelected] = useState(selectedId || '')
  const [panToken, setPanToken] = useState(0)
  const [showAreaSearch, setShowAreaSearch] = useState(false)

  if (selectedId !== trackedSelected) {
    setTrackedSelected(selectedId || '')
    setPickedId(selectedId || '')
  }

  const places = useMemo(() => placesForMap(restaurants), [restaurants])
  const fingerprint = useMemo(() => placesFingerprint(places), [places])
  const visibleId = places.some((place) => place.id === pickedId) ? pickedId : ''
  const picked = places.find((place) => place.id === visibleId) || null
  const hasOrigin = hasFiniteLatLon(userOrigin?.lat, userOrigin?.lon)

  useEffect(() => {
    pickedIdRef.current = visibleId
  }, [visibleId])

  useEffect(() => {
    searchFiltersRef.current = searchFilters
  }, [searchFilters])

  const persistSession = (overrides = {}) => {
    const map = mapRef.current
    if (!map) return
    const center = map.getCenter()
    writeMapSession({
      lat: center.lat,
      lon: center.lng,
      zoom: map.getZoom(),
      selectedId: pickedIdRef.current || '',
      ...overrides,
    })
  }

  const openInSearch = (placeId) => {
    const id = String(placeId || '').trim()
    if (!id) return
    persistSession({ selectedId: id })
    const base = searchFiltersRef.current && typeof searchFiltersRef.current === 'object' ? { ...searchFiltersRef.current } : {}
    const params = buildResultsSearchParams({
      ...base,
      view: 'list',
      focusId: id,
    })
    navigate(`/results?${params.toString()}`)
  }

  const runProgrammatic = (fn) => {
    const map = mapRef.current
    if (!map) return
    programmaticMoveRef.current = true
    fn(map)
    map.once('moveend', () => {
      programmaticMoveRef.current = false
    })
  }

  const flyToArea = (lat, lon) => {
    const map = mapRef.current
    if (!map) return
    const apply = () => {
      map.invalidateSize()
      const zoom = zoomForMapWidth(map, lat, MAP_FOCUS_WIDTH_M)
      runProgrammatic((m) => {
        m.setView([lat, lon], zoom, { animate: true, duration: 0.55 })
      })
    }
    requestAnimationFrame(() => requestAnimationFrame(apply))
  }

  const fitAllPlaces = () => {
    const bounds = boundsFromPlaces(places)
    userAdjustedRef.current = false
    runProgrammatic((map) => {
      if (bounds) {
        map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15, animate: true, duration: 0.45 })
      } else {
        map.setView([BRNO_MAP_CENTER.lat, BRNO_MAP_CENTER.lon], BRNO_MAP_DEFAULT_ZOOM, { animate: true })
      }
    })
    fittedFingerprintRef.current = fingerprint
  }

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined
    let cancelled = false
    const boot = readMapSession()
    const startLat = boot && Number.isFinite(boot.lat) ? boot.lat : BRNO_MAP_CENTER.lat
    const startLon = boot && Number.isFinite(boot.lon) ? boot.lon : BRNO_MAP_CENTER.lon
    const startZoom = boot && Number.isFinite(boot.zoom) ? boot.zoom : BRNO_MAP_DEFAULT_ZOOM

    if (boot && Number.isFinite(boot.lat) && Number.isFinite(boot.lon) && Number.isFinite(boot.zoom)) {
      userAdjustedRef.current = true
      centeredOriginKeyRef.current = 'session'
    }

    const map = L.map(containerRef.current, {
      center: [startLat, startLon],
      zoom: startZoom,
      minZoom: 10,
      zoomControl: false,
      maxZoom: 19,
      maxBounds: BRNO_MAP_MAX_BOUNDS,
      maxBoundsViscosity: 0.65,
      scrollWheelZoom: true,
      attributionControl: true,
    })
    mapRef.current = map

    const markUserAdjust = () => {
      if (programmaticMoveRef.current) return
      userAdjustedRef.current = true
      setShowAreaSearch(true)
      const center = map.getCenter()
      writeMapSession({
        lat: center.lat,
        lon: center.lng,
        zoom: map.getZoom(),
        selectedId: pickedIdRef.current || '',
      })
    }
    map.on('dragend', markUserAdjust)
    map.on('zoomend', markUserAdjust)
    map.on('moveend', () => {
      if (programmaticMoveRef.current) return
      const center = map.getCenter()
      writeMapSession({
        lat: center.lat,
        lon: center.lng,
        zoom: map.getZoom(),
        selectedId: pickedIdRef.current || '',
      })
    })
    map.on('click', () => {
      if (suppressMapClickRef.current) return
      setPickedId('')
      onSelectRef.current?.('')
      writeMapSession({ selectedId: '' })
    })

    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: MAP_CLUSTER_DISABLE_ZOOM,
    })
    map.addLayer(cluster)
    clusterRef.current = cluster

    if (boot?.selectedId) {
      setPickedId(boot.selectedId)
      onSelectRef.current?.(boot.selectedId)
    }

    const tiles = resolveMapTileConfig()
    addBasemap(map, tiles)
      .then((layer) => {
        if (cancelled) {
          try {
            map.removeLayer(layer)
          } catch {
            /* ignore */
          }
          return
        }
        basemapRef.current = layer
        setBasemapError('')
        setReady(true)
        requestAnimationFrame(() => map.invalidateSize())
      })
      .catch((error) => {
        if (cancelled) return
        console.error('FoodGou map basemap', error)
        setBasemapError('Podklad mapy se nepodařilo načíst. Značky podniků zůstávají.')
        setReady(true)
        requestAnimationFrame(() => map.invalidateSize())
      })

    const onResize = () => map.invalidateSize()
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    const ro =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            map.invalidateSize()
          })
        : null
    if (ro && containerRef.current) ro.observe(containerRef.current)

    return () => {
      cancelled = true
      if (mapRef.current) {
        const center = mapRef.current.getCenter()
        writeMapSession({
          lat: center.lat,
          lon: center.lng,
          zoom: mapRef.current.getZoom(),
          selectedId: pickedIdRef.current || '',
        })
      }
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      ro?.disconnect()
      map.off('dragend', markUserAdjust)
      map.off('zoomend', markUserAdjust)
      map.off('moveend')
      map.off('click')
      try {
        if (basemapRef.current) {
          map.removeLayer(basemapRef.current)
          basemapRef.current = null
        }
      } catch {
        /* MapLibre GL layer už může být rozbitá */
      }
      try {
        map.remove()
      } catch {
        /* ignore */
      }
      mapRef.current = null
      clusterRef.current = null
      markersRef.current = new Map()
      userLayerRef.current = null
      fittedFingerprintRef.current = ''
      builtFingerprintRef.current = ''
      selectedMarkerRef.current = ''
      readyNotifiedRef.current = false
      centeredOriginKeyRef.current = ''
      userAdjustedRef.current = false
      setReady(false)
    }
  }, [])

  useEffect(() => {
    onSelectRef.current = onSelect
    pickRef.current = (id) => {
      const next = String(id || '')
      const action = mapPickAction(pickedIdRef.current, next)
      if (action === 'open-search') {
        openInSearch(next)
        return
      }
      if (action === 'clear') {
        setPickedId('')
        onSelectRef.current?.('')
        writeMapSession({ selectedId: '' })
        return
      }
      suppressMapClickRef.current = true
      window.setTimeout(() => {
        suppressMapClickRef.current = false
      }, 80)
      setPickedId(next)
      setPanToken((token) => token + 1)
      onSelectRef.current?.(next)
      writeMapSession({ selectedId: next })
    }
  })

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    window.__foodgouMap = {
      pick: (id) => pickRef.current(String(id || '')),
      selectedId: () => pickedIdRef.current,
      placeIds: () => places.map((place) => place.id),
    }
    return () => {
      if (window.__foodgouMap) delete window.__foodgouMap
    }
  }, [places])

  useEffect(() => {
    if (!ready || readyNotifiedRef.current) return
    readyNotifiedRef.current = true
    onReadyRef.current?.()
  }, [ready])

  useEffect(() => {
    const map = mapRef.current
    const cluster = clusterRef.current
    if (!map || !cluster || !ready) return

    if (builtFingerprintRef.current !== fingerprint) {
      cluster.clearLayers()
      markersRef.current = new Map()

      for (const place of places) {
        const selected = place.id === visibleId
        const marker = L.marker([place.lat, place.lon], {
          title: place.name,
          riseOnHover: true,
          zIndexOffset: selected ? 800 : place.sponsored ? 200 : 0,
          icon: markerIconFor(place, selected),
        })
        marker.on('click', (event) => {
          L.DomEvent.stopPropagation(event)
          pickRef.current(place.id)
        })
        cluster.addLayer(marker)
        markersRef.current.set(place.id, marker)
      }
      builtFingerprintRef.current = fingerprint
      selectedMarkerRef.current = visibleId
    }

    fittedFingerprintRef.current = fingerprint
    requestAnimationFrame(() => map.invalidateSize())
  }, [places, fingerprint, ready, visibleId])

  useEffect(() => {
    if (!ready) return
    const previousId = selectedMarkerRef.current
    if (previousId && previousId !== visibleId) {
      const previous = places.find((place) => place.id === previousId)
      const marker = markersRef.current.get(previousId)
      if (previous && marker) {
        marker.setIcon(markerIconFor(previous, false))
        marker.setZIndexOffset(previous.sponsored ? 200 : 0)
      }
    }
    if (visibleId) {
      const current = places.find((place) => place.id === visibleId)
      const marker = markersRef.current.get(visibleId)
      if (current && marker) {
        marker.setIcon(markerIconFor(current, true))
        marker.setZIndexOffset(800)
      }
    }
    selectedMarkerRef.current = visibleId
  }, [places, ready, visibleId])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return undefined
    const frame = requestAnimationFrame(() => map.invalidateSize())
    return () => cancelAnimationFrame(frame)
  }, [ready, visibleId])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return undefined

    const syncLabels = () => {
      if (!mapRef.current || mapRef.current !== map) return
      let zoom
      try {
        zoom = map.getZoom()
      } catch {
        return
      }
      if (!Number.isFinite(zoom)) return
      const show = zoom >= MAP_LABEL_MIN_ZOOM
      const points = []
      for (const place of places) {
        const marker = markersRef.current.get(place.id)
        if (!marker) continue
        marker.unbindTooltip()
        if (!show) continue
        const point = map.latLngToContainerPoint(marker.getLatLng())
        points.push({
          id: place.id,
          x: point.x,
          y: point.y,
          priority: place.id === visibleId ? 3 : place.sponsored ? 2 : 1,
          name: place.name,
        })
      }
      if (!show) return
      const visible = new Set(pickVisibleLabels(points))
      for (const point of points) {
        if (!visible.has(point.id)) continue
        const marker = markersRef.current.get(point.id)
        marker?.bindTooltip(escapeMapLabel(point.name), {
          permanent: true,
          direction: 'top',
          offset: [0, -30],
          className: 'fg-map-label',
          opacity: 1,
        })
      }
    }

    syncLabels()
    map.on('zoomend moveend', syncLabels)
    return () => {
      map.off('zoomend moveend', syncLabels)
    }
  }, [places, ready, visibleId])

  useEffect(() => {
    if (!panToken || !visibleId || !ready) return
    const marker = markersRef.current.get(visibleId)
    if (!marker || !mapRef.current) return
    const latLng = marker.getLatLng()
    runProgrammatic((map) => {
      map.setView(latLng, Math.max(map.getZoom(), MAP_FOCUS_ZOOM), { animate: true })
    })
  }, [panToken, visibleId, ready])

  useEffect(() => {
    if (!ready || !focusToken || flownFocusRef.current === focusToken) return
    if (!hasFiniteLatLon(userOrigin?.lat, userOrigin?.lon) || !mapRef.current) return
    flownFocusRef.current = focusToken
    userAdjustedRef.current = false
    centeredOriginKeyRef.current = originKey(userOrigin)
    flyToArea(userOrigin.lat, userOrigin.lon)
  }, [focusToken, ready, userOrigin])

  useEffect(() => {
    if (!ready || !hasOrigin || userAdjustedRef.current) return
    const key = originKey(userOrigin)
    if (!key || centeredOriginKeyRef.current === key) return
    centeredOriginKeyRef.current = key
    flyToArea(userOrigin.lat, userOrigin.lon)
  }, [ready, userOrigin, hasOrigin])

  useEffect(() => {
    if (!ready || hasOrigin || centeredOriginKeyRef.current || userAdjustedRef.current) return
    centeredOriginKeyRef.current = 'brno'
    flyToArea(BRNO_MAP_CENTER.lat, BRNO_MAP_CENTER.lon)
  }, [ready, hasOrigin])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return

    if (userLayerRef.current) {
      map.removeLayer(userLayerRef.current)
      userLayerRef.current = null
    }

    if (!hasFiniteLatLon(userOrigin?.lat, userOrigin?.lon)) return
    if (userOrigin.type !== 'gps') return

    const group = L.layerGroup()
    const accuracy =
      typeof userOrigin.accuracy === 'number' && Number.isFinite(userOrigin.accuracy)
        ? Math.min(Math.max(userOrigin.accuracy, 40), 400)
        : 80
    L.circle([userOrigin.lat, userOrigin.lon], {
      radius: accuracy,
      color: GPS_RING,
      weight: 1,
      fillColor: GPS_RING,
      fillOpacity: 0.12,
      interactive: false,
      className: 'fg-user-location-accuracy',
    }).addTo(group)
    L.circleMarker([userOrigin.lat, userOrigin.lon], {
      radius: 8,
      color: '#fff',
      weight: 2.5,
      fillColor: GPS_DOT,
      fillOpacity: 1,
      className: 'fg-user-location',
      title: 'Tvoje poloha',
    }).addTo(group)
    group.addTo(map)
    userLayerRef.current = group
  }, [userOrigin, ready])

  return (
    <section
      className="restaurant-map restaurant-map--immersive"
      aria-label="Mapa restaurací v Brně"
      data-testid="restaurant-map"
      data-map-ready={ready ? 'true' : 'false'}
      data-selected-id={visibleId || undefined}
      data-sheet-open={picked ? 'true' : 'false'}
    >
      <div
        id={`map-${mapId}`}
        ref={containerRef}
        className="restaurant-map-canvas"
        role="application"
        aria-label="Interaktivní mapa Brna"
      />

      <div className="restaurant-map-float-controls" data-testid="map-controls">
        <p className="restaurant-map-count visually-hidden" aria-live="polite">
          {places.length === 0
            ? 'Žádný podnik s platnými souřadnicemi v aktuálních filtrech.'
            : `${places.length} ${places.length === 1 ? 'bod' : places.length < 5 ? 'body' : 'bodů'} na mapě`}
        </p>
        <button
          type="button"
          className="restaurant-map-fab"
          onClick={() => onLocate?.()}
          disabled={locating || !onLocate}
          aria-busy={locating}
          aria-label={locating ? 'Zjišťuji polohu' : 'Moje poloha'}
          data-testid="map-locate"
        >
          <span aria-hidden="true">◎</span>
        </button>
        {places.length > 0 ? (
          <button
            type="button"
            className="restaurant-map-fab"
            onClick={fitAllPlaces}
            aria-label="Všechny body"
            data-testid="map-fit"
          >
            <span aria-hidden="true">▣</span>
          </button>
        ) : null}
        {hasOrigin && onForget ? (
          <button type="button" className="restaurant-map-fab restaurant-map-fab--text" onClick={onForget} aria-label="Zapomenout polohu">
            Zapomenout
          </button>
        ) : null}
        {showAreaSearch && onAreaSearch ? (
          <button
            type="button"
            className="restaurant-map-fab restaurant-map-fab--text"
            data-testid="map-area-search"
            onClick={() => {
              const map = mapRef.current
              if (!map) return
              const bounds = map.getBounds()
              onAreaSearch({
                south: bounds.getSouth(),
                north: bounds.getNorth(),
                west: bounds.getWest(),
                east: bounds.getEast(),
              })
              setShowAreaSearch(false)
            }}
          >
            V oblasti
          </button>
        ) : null}
        {areaFilterActive ? (
          <button
            type="button"
            className="restaurant-map-fab restaurant-map-fab--text"
            onClick={() => {
              onAreaSearch?.(null)
              setShowAreaSearch(false)
            }}
          >
            Zrušit oblast
          </button>
        ) : null}
      </div>

      {locationError ? (
        <p className="restaurant-map-toast" role="status">
          {locationError}
        </p>
      ) : null}
      {basemapError ? (
        <p className="restaurant-map-toast" role="status">
          {basemapError}
        </p>
      ) : null}

      {picked ? (
        <ImmersivePlaceSheet
          place={picked}
          onOpen={openInSearch}
          onClose={() => {
            setPickedId('')
            onSelectRef.current?.('')
            writeMapSession({ selectedId: '' })
          }}
        />
      ) : null}

      {places.length === 0 ? (
        <p className="restaurant-map-empty restaurant-map-empty--overlay" role="status">
          Žádný podnik v aktuálních filtrech.
        </p>
      ) : null}
    </section>
  )
}
