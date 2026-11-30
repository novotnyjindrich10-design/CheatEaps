/**
 * Měří mapový výkon: DOM markery, frame jank při pan/zoom.
 * Usage: node scripts/profile-map-perf.mjs [label]
 */
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const LABEL = process.argv[2] || 'run'
const PORT = 5179
const BASE = `http://127.0.0.1:${PORT}`

async function waitForUrl(url, ms = 60_000) {
  const start = Date.now()
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 304) return
    } catch {
      /* retry */
    }
    await sleep(400)
  }
  throw new Error(`Server not ready: ${url}`)
}

async function measure(page) {
  await page.goto(`${BASE}/results?view=map&type=pizza`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-testid="restaurant-map"][data-map-ready="true"]', {
    timeout: 45_000,
  })
  await sleep(600)
  await page.evaluate(() => {
    const map = window.__foodgouMapPerf?.map
    if (!map) return
    map.setView([49.1951, 16.6068], 16, { animate: false })
  })
  await sleep(500)

  const snapshot = await page.evaluate(async () => {
    const mapRoot = document.querySelector('[data-testid="restaurant-map"]')
    const canvas = document.querySelector('.restaurant-map-canvas')
    const markers = document.querySelectorAll('.leaflet-marker-icon, .leaflet-interactive').length
    const tooltips = document.querySelectorAll('.leaflet-tooltip').length
    const clusters = document.querySelectorAll('.marker-cluster, .fg-map-cluster-wrap').length
    const dots = document.querySelectorAll('.fg-map-marker, path.fg-map-dot, .leaflet-overlay-pane path').length
    const panes = {
      markerHtml: document.querySelector('.leaflet-marker-pane')?.childElementCount || 0,
      overlayPaths: document.querySelector('.leaflet-overlay-pane svg, .leaflet-overlay-pane canvas')
        ? 1
        : 0,
      canvasTiles: document.querySelectorAll('.leaflet-overlay-pane canvas, .maplibregl-canvas').length,
    }

    const frames = []
    let last = performance.now()
    await new Promise((resolve) => {
      let n = 0
      const step = (now) => {
        frames.push(now - last)
        last = now
        n += 1
        if (n < 90) requestAnimationFrame(step)
        else resolve()
      }
      requestAnimationFrame(step)
      // pan/zoom stress via Leaflet if present on window hook
      const mapEl = canvas
      if (mapEl) {
        mapEl.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true }))
      }
    })

    // Programmatic pan via exposed API / leaflet id
    const leafletMap = window.__foodgouMapPerf?.map
    const panMetrics = { durationMs: null, longFrames: 0, maxFrame: 0, avgFrame: 0 }
    if (leafletMap) {
      const panFrames = []
      let panLast = performance.now()
      let stop = false
      const watch = (now) => {
        if (stop) return
        panFrames.push(now - panLast)
        panLast = now
        requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
      const t0 = performance.now()
      await new Promise((resolve) => {
        leafletMap.once('moveend', resolve)
        leafletMap.panBy([180, 120], { animate: true, duration: 0.45 })
      })
      await new Promise((resolve) => {
        leafletMap.once('zoomend', resolve)
        leafletMap.setZoom(Math.min(17, leafletMap.getZoom() + 1), { animate: true })
      })
      stop = true
      await new Promise((r) => requestAnimationFrame(r))
      const t1 = performance.now()
      panMetrics.durationMs = Math.round(t1 - t0)
      panMetrics.longFrames = panFrames.filter((d) => d > 24).length
      panMetrics.maxFrame = Math.round(Math.max(0, ...panFrames))
      panMetrics.avgFrame = Math.round((panFrames.reduce((a, b) => a + b, 0) / panFrames.length) * 10) / 10
    }

    const idleLong = frames.filter((d) => d > 24).length
    return {
      markers,
      tooltips,
      clusters,
      dots,
      panes,
      idleLongFrames: idleLong,
      idleMaxFrame: Math.round(Math.max(0, ...frames)),
      panMetrics,
      selected: mapRoot?.getAttribute('data-selected-id') || '',
    }
  })

  return snapshot
}

const child = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', String(PORT)], {
  cwd: process.cwd(),
  shell: true,
  stdio: 'ignore',
})

try {
  await waitForUrl(BASE)
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  // Mock map tiles lightly
  await page.route(/openfreemap|cartocdn|openstreetmap|openmaptiles/i, async (route) => {
    const url = route.request().url()
    if (/styles\/|\.json/i.test(url)) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          version: 8,
          sources: {},
          layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#e8eef2' } }],
        }),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    })
  })

  const result = {
    label: LABEL,
    at: new Date().toISOString(),
    viewport: '390x844',
    ...(await measure(page)),
  }
  console.log(JSON.stringify(result, null, 2))
  const outDir = join(process.cwd(), 'reports')
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, `map-perf-${LABEL}.json`), JSON.stringify(result, null, 2))
  await browser.close()
} finally {
  child.kill('SIGTERM')
  try {
    child.kill('SIGKILL')
  } catch {
    /* ignore */
  }
}
