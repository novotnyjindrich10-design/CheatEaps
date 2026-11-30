import { expect, test, mockApi, guestApi } from './helpers.js'

async function openMap(page) {
  await mockApi(page, guestApi(), { allowMapTiles: true })
  await page.goto('/results?view=map&type=pizza')
  await expect(page.getByTestId('results-map-immersive')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByTestId('restaurant-map')).toHaveAttribute('data-map-ready', 'true', {
    timeout: 25_000,
  })
  await expect(page.locator('.restaurant-map-canvas')).toBeVisible()
}

async function pickFirstPlace(page) {
  const placeId = await page.waitForFunction(() => {
    const api = window.__foodgouMap
    const ids = api?.placeIds?.() || []
    return ids[0] || null
  })
  const id = await placeId.jsonValue()
  expect(id).toBeTruthy()
  await page.evaluate((nextId) => {
    window.__foodgouMap?.pick?.(nextId)
  }, id)
  return id
}

async function pickPlace(page, placeId) {
  await page.evaluate((nextId) => {
    window.__foodgouMap?.pick?.(nextId)
  }, placeId)
}

test.describe('immersive mapa', () => {
  test('plovoucí UI, výběr bodu a karta', async ({ page }) => {
    await openMap(page)
    await expect(page.getByTestId('map-floating-search')).toBeVisible()
    await expect(page.getByTestId('map-controls')).toBeVisible()
    await expect(page.locator('.map-place-sheet-list')).toHaveCount(0)
    await expect(page.locator('.results-head')).toHaveCount(0)

    const placeId = await pickFirstPlace(page)
    await expect(page.getByTestId('map-place-sheet')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('restaurant-map')).toHaveAttribute('data-sheet-open', 'true')
    await expect(page.getByTestId('map-place-card')).toHaveAttribute('data-place-id', placeId)
    await expect(page.getByTestId('restaurant-map')).toHaveAttribute('data-selected-id', placeId)
  })

  test('klik na kartu otevře Hledat s focus ID', async ({ page }) => {
    await openMap(page)
    const placeId = await pickFirstPlace(page)
    const card = page.getByTestId('map-place-card')
    await expect(card).toBeVisible({ timeout: 10_000 })
    await card.click()
    await expect(page).toHaveURL(new RegExp(`[?&]focus=${placeId}`))
    await expect(page).not.toHaveURL(/view=map/)
    await expect(page.locator(`.restaurant-card.is-map-focus[data-place-id="${placeId}"]`)).toBeVisible({
      timeout: 15_000,
    })
  })

  test('druhé kliknutí na stejný bod otevře Hledat', async ({ page }) => {
    await openMap(page)
    const placeId = await pickFirstPlace(page)
    await expect(page.getByTestId('map-place-sheet')).toBeVisible({ timeout: 10_000 })
    await pickPlace(page, placeId)
    await expect(page).toHaveURL(new RegExp(`[?&]focus=${placeId}`), { timeout: 10_000 })
    await expect(page).not.toHaveURL(/view=map/)
  })

  test('návrat na mapu obnoví session viewport a výběr', async ({ page }) => {
    await mockApi(page, guestApi(), { allowMapTiles: true })
    await page.goto('/results?view=map&type=pizza')
    await expect(page.getByTestId('restaurant-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 25_000,
    })
    const placeId = await pickFirstPlace(page)
    await expect(page.getByTestId('map-place-sheet')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('map-place-card').click()
    await expect(page).toHaveURL(new RegExp(`[?&]focus=${placeId}`))
    const stored = await page.evaluate(() => sessionStorage.getItem('foodgou.map.session.v1'))
    expect(stored).toContain(placeId)
    await page.getByRole('button', { name: 'Mapa' }).click()
    await expect(page).toHaveURL(/view=map/)
    await expect(page.getByTestId('restaurant-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 25_000,
    })
    await expect
      .poll(async () => page.getByTestId('restaurant-map').getAttribute('data-selected-id'), {
        timeout: 15_000,
      })
      .toBe(placeId)
    await expect(page.getByTestId('map-place-sheet')).toBeVisible()
  })
})

test.describe('immersive mapa — mobil', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1',
  })

  test('safe-area layout a tabbar zůstávají', async ({ page }) => {
    await openMap(page)
    await expect(page.getByTestId('results-map-immersive')).toBeVisible()
    await expect(page.locator('.mobile-tabbar')).toBeVisible()
    await expect(page.getByTestId('map-floating-search')).toBeVisible()
    const box = await page.getByTestId('results-map-immersive').boundingBox()
    expect(box?.height || 0).toBeGreaterThan(400)
    await pickFirstPlace(page)
    await expect(page.getByTestId('map-place-sheet')).toBeVisible({ timeout: 10_000 })
  })
})
