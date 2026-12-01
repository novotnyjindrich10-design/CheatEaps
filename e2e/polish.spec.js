import { expect, openAsGuest, mockApi, guestApi, test } from './helpers.js'

async function ready(page) {
  await expect(page.locator('#root .app')).toBeVisible()
  await expect(page.locator('#seo-snapshot')).toBeHidden()
}

function noHorizontalOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement
    return {
      client: doc.clientWidth,
      scroll: doc.scrollWidth,
      overflow: doc.scrollWidth > doc.clientWidth + 1,
    }
  })
}

test.describe('final polish — mapa s mock dlaždicemi', () => {
  test('mapa načte mockované dlaždice, atribuci a filtr kategorie', async ({ page }) => {
    await openAsGuest(page, { allowMapTiles: true })
    await page.goto('/results?view=map&type=pizza')
    await ready(page)
    await expect(page.getByTestId('results-map-immersive')).toBeVisible()
    await expect(page.locator('.restaurant-map-canvas')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.restaurant-map-count')).toContainText(/bod/)
    await expect(page.locator('.leaflet-control-attribution')).toContainText(/OpenStreetMap/i)
    await expect(page.locator('.leaflet-control-attribution')).toContainText(/OpenFreeMap|CARTO|OpenMapTiles/i)
    await expect(
      page.locator('.leaflet-tile-pane img, .leaflet-tile-pane canvas, .maplibregl-map').first(),
    ).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Seznam' }).click()
    await expect(page).not.toHaveURL(/view=map/)
    await expect(page.locator('.restaurant-list li').first()).toBeVisible()
  })

  test('karta na mapě otevře Hledat s focus ID', async ({ page }) => {
    await openAsGuest(page, { allowMapTiles: true })
    await page.goto('/results?view=map&type=pizza')
    await ready(page)
    await expect(page.getByTestId('map-locate')).toBeVisible()
    const placeId = await page.waitForFunction(() => {
      const ids = window.__foodgouMap?.placeIds?.() || []
      return ids[0] || null
    })
    const id = await placeId.jsonValue()
    await page.evaluate((nextId) => window.__foodgouMap?.pick?.(nextId), id)
    const card = page.getByTestId('map-place-card')
    await expect(card).toBeVisible({ timeout: 10_000 })
    await expect(card).toHaveAttribute('data-place-id', id)
    await card.click()
    await expect(page).toHaveURL(new RegExp(`[?&]focus=${id}`))
    await expect(page.locator(`.restaurant-card.is-map-focus[data-place-id="${id}"]`)).toBeVisible()
  })

  test('povolená poloha mapu neshodí a ovládání zůstane', async ({ page }) => {
    await page.addInitScript(() => {
      const position = {
        coords: { latitude: 49.1951, longitude: 16.6068, accuracy: 20 },
        timestamp: Date.now(),
      }
      navigator.geolocation.getCurrentPosition = (success) => success(position)
      if (navigator.permissions?.query) {
        navigator.permissions.query = async () => ({
          state: 'granted',
          addEventListener() {},
          removeEventListener() {},
        })
      }
    })
    await openAsGuest(page, { allowMapTiles: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/results?view=map&type=pizza')
    await ready(page)
    await page.getByTestId('map-locate').click()
    await expect(page.locator('.restaurant-map-canvas')).toBeVisible()
    const overflow = await noHorizontalOverflow(page)
    expect(overflow.overflow).toBe(false)
  })

  test('stránka propagace nabízí poptávku, ne nákup', async ({ page }) => {
    await openAsGuest(page)
    await page.goto('/pro-podniky')
    await ready(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Buďte vidět, když lidé hledají, kde se najíst' })).toBeVisible()
    await expect(page.getByRole('table')).toContainText('99 Kč')
    await expect(page.getByRole('button', { name: 'Nezávazná poptávka' }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Zaplatit|Koupit/ })).toHaveCount(0)
    await page.getByRole('link', { name: 'Správa podniku' }).click()
    await expect(page).toHaveURL(/\/pro-podniky\/ucet/)
    await expect(page.getByRole('heading', { name: 'Správa podniku' })).toBeVisible()
  })

  test('odmítnutá poloha mapu neshodí', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_success, error) => {
        error?.({ code: 1, PERMISSION_DENIED: 1, message: 'denied' })
      }
      if (navigator.permissions?.query) {
        navigator.permissions.query = async () => ({
          state: 'denied',
          addEventListener() {},
          removeEventListener() {},
        })
      }
    })
    await openAsGuest(page, { allowMapTiles: true })
    await page.goto('/results?view=map&type=pizza')
    await ready(page)
    await page.getByTestId('map-locate').click()
    await expect(page.locator('.restaurant-map-canvas')).toBeVisible()
    await expect(page.locator('.restaurant-map-count')).toContainText(/bod/)
  })

  test('nedostupné dlaždice neshodí mapový canvas', async ({ page }) => {
    await openAsGuest(page, { allowMapTiles: false })
    await page.goto('/results?view=map&type=pizza')
    await ready(page)
    await expect(page.locator('.restaurant-map-canvas')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.restaurant-map-count')).toContainText(/bod/)
    await expect(page.locator('.leaflet-control-attribution')).toContainText(/OpenStreetMap/i)
    await expect(page.locator('.restaurant-map-count')).toContainText(/bod/)
  })
})

test.describe('final polish — desktop', () => {
  test.beforeEach(async ({ page }) => {
    await openAsGuest(page)
  })

  test('Nevím, co jíst vybere podnik a otevře detail', async ({ page }) => {
    await page.goto('/nevim-co-jist')
    await ready(page)
    await expect(page.getByRole('heading', { name: 'Nevím, co jíst' })).toBeVisible()
    await page.getByRole('button', { name: 'Překvap mě' }).click()
    await expect(page.locator('.restaurant-card').first()).toBeVisible({ timeout: 10_000 })
    await page.getByRole('link', { name: 'Otevřít detail' }).click()
    await expect(page).toHaveURL(/\/restaurant\//)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })

  test('guest oblíbené se uloží v prohlížeči', async ({ page }) => {
    await page.goto('/restaurant/gyros-taverna-athena-stefanikova-4')
    await ready(page)
    await page.getByRole('button', { name: 'Uložit' }).click()
    await expect(page.getByRole('button', { name: 'V oblíbených' })).toBeVisible()
    await page.goto('/oblibene')
    await ready(page)
    await expect(page.getByRole('heading', { name: /Gyros Taverna Athena/i })).toBeVisible()
  })

  test('hlášení chyby přijme validní formulář', async ({ page }) => {
    await mockApi(
      page,
      guestApi((request) => {
        if (request.path === '/api/place-reports' && request.method === 'POST') {
          return { body: { ok: true, stored: true, received: true, id: 'e2e-report' } }
        }
        if (request.path === '/api/place-stats/event') {
          return { body: { ok: true, stored: true, persistent: true } }
        }
        return null
      }),
    )
    await page.goto('/restaurant/dhaba-beas-panska')
    await ready(page)
    await page.locator('.place-report select').selectOption('address')
    await page.locator('.place-report textarea').fill('Špatné číslo popisné na štítku.')
    await page.getByRole('button', { name: 'Odeslat hlášení' }).click()
    await expect(page.getByText(/Hlášení.*uložili ke kontrole/i)).toBeVisible()
  })

  test('detail Athena má ilustraci kebab a otevírací dobu', async ({ page }) => {
    await page.goto('/restaurant/gyros-taverna-athena-stefanikova-4')
    await ready(page)
    await expect(page.getByRole('heading', { level: 1, name: 'Gyros Taverna Athena' })).toBeVisible()
    await expect(page.locator('img[src*="6208833"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Otevírací doba' })).toBeVisible()
    await expect(page.getByText(/Štefánikova/i).first()).toBeVisible()
  })

  test('zamítnutá geolokace na výsledcích nezobrazí falešnou vzdálenost', async ({ page }) => {
    await page.addInitScript(() => {
      const error = { code: 1, PERMISSION_DENIED: 1, message: 'denied' }
      navigator.geolocation.getCurrentPosition = (_ok, fail) => fail?.(error)
      navigator.geolocation.watchPosition = (_ok, fail) => {
        fail?.(error)
        return 1
      }
    })
    await page.goto('/results')
    await ready(page)
    await page.getByRole('button', { name: 'Použít moji polohu' }).click()
    await expect(page.getByText(/Poloha je v prohlížeči zakázaná/i).first()).toBeVisible()
    await expect(page.getByText(/\d+\s*m pěšky|\d+,\d+\s*km pěšky/)).toHaveCount(0)
  })
})

test.describe('final polish — mobil 390', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test.beforeEach(async ({ page }) => {
    await openAsGuest(page)
  })

  test('mobilní menu, mapa a overflow', async ({ page }) => {
    await page.goto('/')
    await ready(page)
    const homeOverflow = await noHorizontalOverflow(page)
    expect(homeOverflow.overflow).toBe(false)

    await page.getByRole('button', { name: 'Otevřít menu' }).click()
    const menu = page.getByRole('navigation', { name: 'Mobilní menu' })
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Zavřít menu' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Nevím, co jíst' })).toHaveCount(0)
    await expect(menu.getByRole('link', { name: 'Domů' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Hledat' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Mapa' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Oblíbené' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Profil' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('navigation', { name: 'Hlavní mobilní navigace' }).getByRole('link', { name: 'Oblíbené' }).click()
    await expect(page).toHaveURL(/oblibene/)

    await openAsGuest(page, { allowMapTiles: true })
    await page.goto('/results?view=map&type=burger')
    await ready(page)
    await expect(page.locator('.restaurant-map-canvas')).toBeVisible({ timeout: 20_000 })
    const mapOverflow = await noHorizontalOverflow(page)
    expect(mapOverflow.overflow).toBe(false)
  })

  test('filtry a detail na úzkém displeji', async ({ page }) => {
    await page.goto('/results?type=pizza')
    await ready(page)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const overflow = await noHorizontalOverflow(page)
    expect(overflow.overflow).toBe(false)
    const detail = page.getByRole('link', { name: 'Detail' }).first()
    await expect(detail).toBeVisible({ timeout: 20_000 })
    const href = await detail.getAttribute('href')
    expect(href).toMatch(/\/restaurant\//)
    // WebKit 390 px: sticky tabbar/header může překrýt kartu; href ověří odkaz i bez hit-test kliku.
    await page.goto(href)
    await ready(page)
    await expect(page).toHaveURL(/\/restaurant\//)
    await expect(page.getByRole('button', { name: /Uložit|V oblíbených/ })).toBeVisible()
  })
})

test.describe('final polish — velmi úzký 320', () => {
  test.use({ viewport: { width: 320, height: 720 } })

  test('320 px bez horizontálního scrollu na úvodu a výsledcích', async ({ page }) => {
    await openAsGuest(page)
    for (const path of ['/', '/results', '/nevim-co-jist', '/oblibene']) {
      await page.goto(path)
      await ready(page)
      const state = await noHorizontalOverflow(page)
      expect(state.overflow, path).toBe(false)
    }
  })
})
