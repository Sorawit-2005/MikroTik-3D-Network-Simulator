import { expect, test } from '@playwright/test'

test('production campus renders with WebGL and all six demos work without remote requests', async ({
  page,
}, info) => {
  const errors: string[] = []
  const remote: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === 'http://127.0.0.1:4173') await route.continue()
    else {
      remote.push(url.href)
      await route.abort()
    }
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '3D campus view' })).toBeVisible()
  const canvas = page.locator('canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.scene-floor-tag')).toHaveCount(4)
  expect(
    await canvas.evaluate((element: HTMLCanvasElement) => Boolean(element.getContext('webgl2'))),
  ).toBe(true)
  await page.locator('.scene-floor-tag').last().waitFor({ state: 'visible' })
  await expect(page.locator('.scene-floor-tag').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('campus-dashboard.png') })
  const fps = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let count = 0
        const start = performance.now()
        function frame(now: number) {
          count++
          if (now - start < 1500) requestAnimationFrame(frame)
          else resolve(Math.round((count * 1000) / (now - start)))
        }
        requestAnimationFrame(frame)
      }),
  )
  console.log('Observed headless render loop: ' + fps + ' animation frames/sec')

  await page.getByRole('button', { name: 'F2', exact: true }).click()
  await expect(page.locator('.scene-floor-tag')).toHaveCount(1)
  await expect(page.getByText('F2 · Computer Labs')).toBeVisible()
  await page.getByRole('button', { name: 'Top-down view' }).click()
  await expect(page.getByRole('button', { name: 'Top-down view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await page.getByRole('button', { name: 'Reset camera' }).click()
  await page.getByRole('button', { name: 'All floors' }).click()
  await page.getByRole('button', { name: 'Wi-Fi coverage' }).click()
  await expect(page.getByText('Estimated RF Coverage — Simulation', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Wi-Fi coverage' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Topology', exact: true }).click()
  await page.locator('[data-node="ap-4"]').click()
  await expect(page.getByLabel('Selected device')).toHaveValue('ap-4')
  await page.getByRole('button', { name: '3D View' }).click()
  await expect(canvas).toBeVisible()

  for (const [name, outcome] of [
    ['Internet access', 'Delivered'],
    ['Same VLAN', 'Delivered'],
    ['Inter-VLAN routing', 'Delivered'],
    ['Wireless client', 'Delivered'],
    ['Firewall block', 'Blocked'],
    ['Cross-floor trunk', 'Delivered'],
  ]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('.result-banner strong')).toHaveText(outcome)
    await expect(page.locator('.scenario-copy [lang="th"]')).toBeVisible()
  }

  await page.getByRole('button', { name: 'Replay packet' }).click()
  await page.getByRole('button', { name: 'Pause packet' }).click()
  await expect(page.getByRole('button', { name: 'Play packet', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Step one hop' }).click()
  await expect(page.locator('.current-hop')).toContainText('Hop 2')
  await page.getByRole('button', { name: 'Stop packet' }).click()
  await expect(page.locator('.hop-bubble')).toHaveCount(0)

  await page.getByRole('button', { name: 'Auto exhibition' }).click()
  await page.getByRole('combobox', { name: 'Speed' }).selectOption('2')
  await expect(page.locator('.scenario-copy strong')).toHaveText('Same VLAN', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Take control' }).click()
  await expect(page.getByRole('button', { name: 'Interactive' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page.getByRole('button', { name: 'Presentation' }).click()
  await expect(page.locator('.mode-presentation')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset simulation' }).click()
  await expect(page.locator('.result-banner')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Interactive' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText('Live mode · disconnected')).toBeVisible()
  expect(remote).toEqual([])
  expect(errors).toEqual([])
})

test('narrow mobile viewport keeps core controls usable and page within the viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Campus network', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'VLANs' }).click()
  await expect(page.getByRole('heading', { name: 'VLAN segments' })).toBeVisible()
  await page.getByRole('button', { name: 'Send packet' }).click()
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('falls back to topology and packet simulation if WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      return type.startsWith('webgl') ? null : Reflect.apply(getContext, this, [type, ...args])
    } as typeof getContext
  })
  await page.goto('/')
  await expect(page.getByText('3D rendering is unavailable')).toBeVisible()
  await page.getByRole('navigation').getByRole('button', { name: 'Topology', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Network topology' })).toBeVisible()
  await page.getByRole('button', { name: 'Same VLAN', exact: true }).click()
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
})
