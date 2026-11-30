import { expect, test, type Page } from '@playwright/test'

async function completeRoute(page: Page) {
  const step = page.getByRole('button', { name: 'Step one hop' })
  for (let i = 0; i < 12 && (await step.isEnabled()); i++) await step.click()
}

async function openHttps(page: Page) {
  await page.getByRole('navigation').getByRole('button', { name: 'Firewall', exact: true }).click()
  await page.getByRole('button', { name: 'เปิดบริการขาเข้า', exact: true }).click()
}

async function enableFirewallDemo(page: Page) {
  await page.getByRole('navigation').getByRole('button', { name: 'Firewall', exact: true }).click()
  await page.locator('.switch-line').filter({ hasText: 'สาธิต Firewall แบบแยก VLAN' }).click()
}

test('Settings refreshes RouterOS status independently of the simulation', async ({ page }) => {
  let connected = false
  await page.route('**/api/routeros/status', (route) =>
    route.fulfill({
      json: connected
        ? {
            connection: 'ready',
            telemetry: {
              identity: 'EVE CHR',
              version: '7.x',
              uptime: '2m',
              interfaces: [
                { name: 'ether1', running: true },
                { name: 'ether2', running: false },
              ],
            },
          }
        : { connection: 'disconnected', message: 'Lab offline' },
    }),
  )
  await page.goto('/')
  await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByText('Live mode · disconnected')).toBeVisible()
  connected = true
  await page.getByRole('button', { name: 'อ่านสถานะ RouterOS อีกครั้ง' }).click()
  await expect(page.getByText('Live mode · connected')).toBeVisible()
  await expect(page.getByText('EVE CHR · RouterOS 7.x · Uptime 2m')).toBeVisible()
  await expect(page.getByRole('list', { name: 'RouterOS interfaces' })).toContainText('ether1 · Up')
  await expect(page.getByRole('list', { name: 'RouterOS interfaces' })).toContainText('ether2 · Down')
  await expect(page.getByText('Simulation mode', { exact: true })).toBeVisible()
})

test('production campus renders with WebGL and all eight demos work without remote requests', async ({
  page,
  baseURL,
}, info) => {
  const localOrigin = new URL('/', baseURL).origin
  const errors: string[] = []
  const remote: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === localOrigin) await route.continue()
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
  await page.getByRole('button', { name: 'Show all device IPs' }).click()
  await expect(page.locator('[data-device-ip]')).toHaveCount(105)
  await expect(page.locator('[data-device-ip="internet"]')).toContainText('203.0.113.10')
  await page.getByRole('button', { name: 'Show all device IPs' }).click()
  await page
    .getByRole('region', { name: 'Campus visualization' })
    .getByRole('button', { name: 'IP directory' })
    .click()
  await page.getByRole('searchbox').fill('192.168.50.10')
  await expect(page.locator('.address-list li')).toHaveCount(1)
  await page.locator('.address-list button').click()
  await expect(page.getByLabel('Selected device')).toHaveValue('server-1')
  await page.getByRole('button', { name: 'Reset simulation' }).click()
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
  await expect(page.locator('.rf-legend')).toContainText('แผนที่ความแรง Wi-Fi')
  await page.getByRole('combobox', { name: 'Access point', exact: true }).selectOption('ap-7')
  await expect(page.getByRole('button', { name: 'F4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.rf-reading strong')).toContainText('Access Point 7')
  await expect(page.locator('.rf-contours')).toContainText('−75')
  await page.getByRole('button', { name: 'Wi-Fi coverage' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Topology', exact: true }).click()
  await page.locator('[data-node="ap-4"]').click()
  await expect(page.getByLabel('Selected device')).toHaveValue('ap-4')
  await page.getByRole('button', { name: '3D View' }).click()
  await expect(canvas).toBeVisible()

  const endpointNetworks = page.locator('.flow-endpoint-network')
  await openHttps(page)
  await enableFirewallDemo(page)
  for (const [name, outcome, from, to] of [
    ['Internet access', 'Delivered', 'VLAN 20 · นักศึกษา', 'WAN · อินเทอร์เน็ต'],
    ['Same VLAN', 'Delivered', 'VLAN 20 · นักศึกษา', 'VLAN 20 · นักศึกษา'],
    ['Inter-VLAN routing', 'Delivered', 'VLAN 30 · บุคลากร', 'VLAN 50 · เซิร์ฟเวอร์'],
    ['Wireless client', 'Delivered', 'VLAN 20 · นักศึกษา', 'VLAN 20 · นักศึกษา'],
    ['Firewall block', 'Blocked', 'VLAN 10 · ผู้มาเยือน', 'VLAN 40 · ฝ่ายบริหาร'],
    ['Cross-floor trunk', 'Delivered', 'VLAN 20 · นักศึกษา', 'VLAN 20 · นักศึกษา'],
    ['Inbound HTTPS', 'Delivered', 'WAN · อินเทอร์เน็ต', 'VLAN 50 · เซิร์ฟเวอร์'],
    ['Inbound blocked', 'Blocked', 'WAN · อินเทอร์เน็ต', 'VLAN 50 · เซิร์ฟเวอร์'],
  ]) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('.result-banner strong')).toHaveText('กำลังส่งข้อมูล…')
    await completeRoute(page)
    await expect(page.locator('.result-banner strong')).toHaveText(outcome)
    await expect(endpointNetworks).toHaveText([from, to])
    await expect(page.locator('.scenario-copy [lang="th"]')).toBeVisible()
  }

  await page.getByRole('button', { name: 'Replay packet' }).click()
  await page.getByRole('button', { name: 'Pause packet' }).click()
  await expect(page.getByRole('button', { name: 'Play packet', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Step one hop' }).click()
  await expect(page.locator('.current-hop')).toContainText('Hop 2')
  await page.getByRole('button', { name: 'Stop packet' }).click()
  await expect(page.locator('.scene-step')).toHaveCount(0)

  await page.getByRole('button', { name: 'Auto exhibition' }).click()
  await page.getByRole('combobox', { name: 'Flow speed', exact: true }).selectOption('2')
  const pair = page.locator('.auto-caption > span')
  await expect(pair).toContainText(' → ')
  const firstPair = await pair.textContent()
  await expect(pair).not.toHaveText(firstPair!, { timeout: 18_000 })
  await page.getByRole('button', { name: 'Stop demo' }).click()
  await expect(page.locator('.scene-stopped')).toBeVisible()
  const stoppedPair = await pair.textContent()
  await page.waitForTimeout(1200)
  await expect(pair).toHaveText(stoppedPair!)
  await expect(page.locator('.scene-step')).toHaveCount(0)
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
  await expect(page.getByRole('heading', { name: /Campus network/ })).toBeVisible()
  const quickStart = page.getByRole('button', { name: 'ลองออกอินเทอร์เน็ต' })
  await expect(quickStart).toBeInViewport()
  await quickStart.click()
  await expect(page.locator('.scene-step')).toContainText('192.168.20.10')
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'VLANs' }).click()
  await expect(page.getByRole('heading', { name: 'VLAN segments' })).toBeVisible()
  await page.getByRole('button', { name: 'Send packet' }).click()
  await completeRoute(page)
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
  await completeRoute(page)
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
})

test('guided shortcuts fit the route, emphasize traffic and show WAN directions', async ({
  page,
}) => {
  await page.goto('/')
  await openHttps(page)
  await page.getByRole('button', { name: 'F4', exact: true }).click()
  await page.getByRole('button', { name: 'ลองส่งในตึก', exact: true }).click()
  await expect(page.getByRole('button', { name: 'F2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.app')).toHaveClass(/flow-focused/)
  await expect(page.locator('[data-device-ip="pc-2-1"]')).toBeVisible()
  await page.getByRole('button', { name: 'Focus active data' }).click()
  await expect(page.locator('.app')).not.toHaveClass(/flow-focused/)
  await page.getByRole('button', { name: 'ลองเข้าจากอินเทอร์เน็ต' }).click()
  await expect(page.getByRole('button', { name: 'All floors' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.flow-endpoints')).toContainText('198.51.100.20')
  await expect(page.locator('.flow-vlans')).toContainText('เข้าจากอินเทอร์เน็ต')
  await completeRoute(page)
  await expect(page.locator('.flow-story')).toContainText('DNAT')
  await expect(page.locator('.flow-steps li code').last()).toHaveText('192.168.50.10')
  await expect(page.locator('.flow-steps li code').nth(1)).toHaveText('192.168.99.1')
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
  await page.getByRole('combobox', { name: 'ดูการทำงาน VLAN' }).selectOption('vlan-40')
  await expect(page.getByRole('button', { name: 'F4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.flow-vlans')).toContainText('VLAN 40')
  await expect(page.locator('.flow-vlans > span')).toHaveCount(1)
  await completeRoute(page)
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
})

test('Auto stays paused after manual stepping through the last hop', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Auto exhibition', exact: true }).click()
  await page.getByRole('button', { name: 'Pause flow' }).click()
  const pair = page.locator('.auto-caption > span')
  const pausedPair = await pair.textContent()
  await completeRoute(page)
  await expect(pair).toHaveText(pausedPair!)
  await page.waitForTimeout(3700)
  await expect(pair).toHaveText(pausedPair!)
  await expect(page.getByRole('button', { name: 'Play flow', exact: true })).toBeVisible()
})

test('opening tools from Presentation leaves browser fullscreen consistently', async ({ page }) => {
  await page.goto('/')
  for (const tool of ['IP directory', 'Topology']) {
    await page.getByRole('button', { name: 'Presentation', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
    await page
      .getByRole('region', { name: 'Campus visualization' })
      .getByRole('button', { name: tool, exact: true })
      .click()
    await expect(page.locator('.app')).toHaveClass(/mode-interactive/)
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false)
  }
  await expect(page.getByRole('heading', { name: 'Network topology' })).toBeVisible()
})

test('mobile Auto navigation works and per-floor IP labels stay clear of controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  for (const [item, heading] of [
    ['Wireless', 'Wireless networks'],
    ['IP directory', 'รายการ IP ทุกอุปกรณ์'],
    ['Topology', 'Network topology'],
  ]) {
    await page.getByRole('button', { name: 'Auto exhibition', exact: true }).click()
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('navigation').getByRole('button', { name: item, exact: true }).click()
    await expect(page.locator('.app')).toHaveClass(/mode-interactive/)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Reset simulation' }).click()
  await page.getByRole('button', { name: 'Show all device IPs' }).click()
  await expect(page.getByRole('button', { name: 'F1', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'F2', exact: true }).click()
  await expect(page.locator('.ip-mobile-hint')).toBeVisible()
  const labels = page.locator('[data-device-ip]')
  await expect(labels).toHaveCount(43)
  await expect
    .poll(() =>
      labels.evaluateAll((items) => ({
        visible: items.filter((element) => getComputedStyle(element).visibility === 'visible')
          .length,
        obstructed: items.filter((element) => {
          if (getComputedStyle(element).visibility !== 'visible') return false
          const r = element.getBoundingClientRect()
          return [...document.querySelectorAll('[data-label-obstruction]')].some((hud) => {
            const o = hud.getBoundingClientRect()
            return (
              o.width > 0 &&
              o.height > 0 &&
              r.left < o.right &&
              r.right > o.left &&
              r.top < o.bottom &&
              r.bottom > o.top
            )
          })
        }).length,
      })),
    )
    .toEqual({ visible: 43, obstructed: 0 })

  await page
    .getByRole('region', { name: 'Campus visualization' })
    .getByRole('button', { name: 'IP directory', exact: true })
    .click()
  await page.getByRole('searchbox').fill('192.168.50.10')
  await page.locator('.address-list button').click()
  await expect(page.getByLabel('Selected device')).toHaveValue('server-1')
  await expect(page.locator('.viewport')).toBeInViewport({ ratio: 0.8 })
})

test('returns from a VLAN demo to all VLANs in both views', async ({ page }) => {
  await page.goto('/')
  const picker = page.getByRole('combobox', { name: 'ดูการทำงาน VLAN' })
  await picker.selectOption('vlan-20')
  await expect(page.locator('.floor-filter')).toHaveText('VLAN 20')
  await picker.selectOption('all')
  await expect(page.getByRole('button', { name: 'All floors', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.floor-filter')).toHaveCount(0)
  await expect(page.locator('.scene-step')).toHaveCount(0)
  await picker.selectOption('vlan-20')
  await page.getByRole('button', { name: 'ผังและไฟล์ VLAN' }).click()
  await expect(page.getByRole('combobox', { name: 'VLAN diagram filter' })).toHaveValue('20')
  await page.getByRole('combobox', { name: 'VLAN diagram filter' }).selectOption('0')
  await expect(picker).toHaveValue('all')
  await expect(page.locator('.topology-map')).toBeVisible()
})

test('manual packet shows local and cross-floor routes without stale endpoints', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.getByRole('button', { name: 'F4', exact: true }).click()
  const source = page.getByRole('combobox', { name: 'Source device', exact: true })
  const target = page.getByRole('combobox', { name: 'Destination device', exact: true })
  const button = page.getByRole('button', { name: 'ส่งข้อมูล · Send packet', exact: true })
  await source.selectOption('pc-2-1')
  await target.selectOption('pc-2-7')
  await page.getByRole('combobox', { name: 'Service', exact: true }).selectOption('ping')
  await button.click()
  await expect(page.getByRole('button', { name: 'F2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.viewport')).toBeInViewport({ ratio: 0.8 })
  await expect(page.locator('[data-device-ip="pc-2-1"]')).toBeVisible()
  await target.selectOption('pc-3-1')
  await expect(page.locator('.scene-step')).toHaveCount(0)
  await button.click()
  await expect(page.getByRole('button', { name: 'All floors', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await completeRoute(page)
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
  await target.selectOption('pc-2-1')
  await expect(button).toBeDisabled()
  await expect(page.locator('.request-warning')).toBeVisible()
})

test('VLAN view exposes WAN, floor switch, AP and client and exports the same data', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'ผังและไฟล์ VLAN' }).click()
  await page.getByRole('combobox', { name: 'VLAN diagram filter' }).selectOption('20')
  await page.getByRole('combobox', { name: 'VLAN diagram floor' }).selectOption('2')
  await page.getByRole('button', { name: /^Student Phone 2\.1 / }).click()
  await expect(page.getByLabel('Selected device')).toHaveValue('phone-2-1')
  const route = page.getByRole('complementary', { name: 'VLAN device route' })
  await expect(route.locator('.vlan-route-steps')).toContainText('Internet / WAN')
  await expect(route.locator('.vlan-route-steps')).toContainText('Floor 2 Access Switch')
  await expect(route.locator('.vlan-route-steps')).toContainText('Access Point')
  await expect(route.locator('.vlan-route-steps')).toContainText('Student Phone 2.1')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'ดาวน์โหลด VLAN 20' }).click()
  expect((await download).suggestedFilename()).toBe('mikrotik-vlan-20-topology.json')
  await route.getByRole('button', { name: /ทดสอบเข้า/ }).click()
  await completeRoute(page)
  await expect(page.locator('.result-banner strong')).toHaveText('Blocked')
})

test('returns to the same VLAN, floor, and device after either WAN test and syncs both selectors', async ({
  page,
}) => {
  await page.goto('/')
  const open = page.getByRole('button', { name: 'ผังและไฟล์ VLAN' })
  const vlan = page.getByLabel('VLAN diagram filter')
  const floor = page.getByLabel('VLAN diagram floor')
  const selected = page.getByLabel('Selected device')
  const card = page.getByLabel('VLAN device route')
  await open.click()
  await vlan.selectOption('20')
  await floor.selectOption('2')
  await page.getByRole('button', { name: /^Student Phone 2\.1 / }).click()
  for (const [direction, status] of [
    ['ทดสอบเข้า', 'Blocked'],
    ['ทดสอบออก', 'Delivered'],
  ]) {
    await card.getByRole('button', { name: new RegExp(direction) }).click()
    await completeRoute(page)
    await expect(page.locator('.result-banner strong')).toHaveText(status)
    await open.click()
    await expect(vlan).toHaveValue('20')
    await expect(floor).toHaveValue('2')
    await expect(selected).toHaveValue('phone-2-1')
    await expect(card.locator('h3')).toHaveText('Student Phone 2.1')
  }
  await selected.selectOption('pc-2-7')
  await expect(card.locator('h3')).toHaveText('Student PC 2.7')
  await selected.selectOption('pc-3-2')
  await expect(floor).toHaveValue('3')
  await expect(vlan).toHaveValue('30')
  await expect(card.locator('h3')).toHaveText('Staff PC 3.2')
})

test('mobile floor change brings the WAN origin back to the top of the map', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'ผังและไฟล์ VLAN' }).click()
  await page.getByLabel('VLAN diagram filter').selectOption('20')
  const floor = page.getByLabel('VLAN diagram floor')
  await floor.selectOption('2')
  const map = page.locator('.vlan-map')
  await map.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  expect(await map.evaluate((el) => el.scrollTop)).toBeGreaterThan(400)
  await floor.selectOption('3')
  await expect.poll(() => map.evaluate((el) => el.scrollTop)).toBe(0)
  await expect(page.locator('.vlan-map-gateways')).toBeInViewport()
})

test('a visitor sends Thai text from a phone, reads it on a PC, and replies', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /ลองส่งข้อความจากมือถือ/ }).click()
  await expect(page.getByLabel('Source device')).toHaveValue('phone-2-1')
  await expect(page.getByLabel('Destination device')).toHaveValue('pc-2-1')
  const submit = page.getByRole('button', { name: 'Send packet' })
  const input = page.locator('#packet-message')
  await expect(submit).toBeDisabled()
  await input.fill('ข'.repeat(171))
  await expect(submit).toBeDisabled()
  await input.fill('สวัสดีจากมือถือ 📱')
  await submit.click()
  await completeRoute(page)
  const inbox = page.getByRole('region', { name: 'กล่องข้อมูลของอุปกรณ์' })
  const read = page.getByRole('button', { name: 'เปิดกล่องของผู้รับ' })
  await read.click()
  await expect(inbox).toContainText('สวัสดีจากมือถือ 📱')
  await inbox.getByRole('button', { name: 'ตอบกลับ' }).click()
  await input.fill('คอมชั้น 2 ได้รับแล้ว')
  await submit.click()
  await completeRoute(page)
  await read.click()
  await expect(page.getByLabel('Selected device')).toHaveValue('phone-2-1')
  await expect(inbox).toContainText('คอมชั้น 2 ได้รับแล้ว')
  await inbox.getByRole('button', { name: /ส่งออก/ }).click()
  await expect(inbox).toContainText('สวัสดีจากมือถือ 📱')
  await page.getByRole('button', { name: 'Reset simulation' }).click()
  await page.getByLabel('Selected device').selectOption('phone-2-1')
  await page.getByRole('button', { name: 'กล่องข้อมูล', exact: true }).click()
  await expect(inbox).toContainText('รับแล้ว (0)')
  await expect(inbox).toContainText('ส่งออก (0)')
})

test('changing the topology VLAN clears the previous VLAN demo when returning to 3D', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByLabel('ดูการทำงาน VLAN').selectOption('vlan-20')
  await completeRoute(page)
  await page.getByRole('button', { name: 'ผังและไฟล์ VLAN', exact: true }).click()
  await page.getByLabel('Selected device').selectOption('pc-3-2')
  await expect(page.getByLabel('VLAN diagram filter')).toHaveValue('30')
  await page.getByRole('button', { name: '3D View', exact: true }).click()
  await expect(page.locator('.floor-filter')).toHaveText('VLAN 30')
  await expect(page.locator('.scene-step')).toHaveCount(0)
  await expect(page.locator('.result-banner')).toHaveCount(0)
})

test('mobile Settings shows one floor of IPs and reset closes the menu at 320 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  await menu.click()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.locator('label.switch-line').filter({ hasText: 'Show all device IPs' }).click()
  await expect(page.getByRole('button', { name: 'F1', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('[data-device-ip]')).toHaveCount(21)
  await menu.click()
  await page.getByRole('button', { name: 'Reset simulation' }).click()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('fullscreen denial feedback clears on return to Interactive or a reset', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = () =>
      Promise.reject(new TypeError('Fullscreen denied'))
  })
  await page.goto('/')
  const notice = page.locator('.inline-warning')
  for (const control of ['Interactive', 'Reset simulation']) {
    await page.getByRole('button', { name: 'Presentation', exact: true }).click()
    await expect(notice).toBeVisible()
    await page.getByRole('button', { name: control, exact: true }).click()
    await expect(notice).toHaveCount(0)
  }
})

test('camera can be dragged and zoomed in Auto while the building and following are switchable', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Auto exhibition', exact: true }).click()
  const canvas = page.locator('canvas')
  await expect(canvas).toBeVisible()
  const bounds = (await canvas.boundingBox())!
  await page.mouse.move(bounds.x + bounds.width * 0.35, bounds.y + bounds.height * 0.4)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.55, bounds.y + bounds.height * 0.5, {
    steps: 10,
  })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect(page.locator('.app')).toHaveClass(/mode-auto/)
  const follow = page.getByRole('button', { name: 'ซูมตามแพ็กเก็ต', exact: true })
  await follow.click()
  await expect(follow).toHaveAttribute('aria-pressed', 'true')
  const building = page.getByRole('button', { name: 'แสดงอาคาร', exact: true })
  await building.click()
  await expect(page.locator('.scene-floor-tag')).toHaveCount(0)
  await expect(page.locator('.scene-step')).toBeVisible()
  await building.click()
  await expect(page.locator('.scene-floor-tag')).toHaveCount(4)
  await follow.click()
  await expect(follow).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.app')).toHaveClass(/mode-auto/)
})

test('a blocked request keeps the target VLAN visible and highlights the router in 3D', async ({
  page,
}) => {
  await page.goto('/')
  await enableFirewallDemo(page)
  await page.getByLabel('Source device').selectOption('phone-1-3')
  await page.getByLabel('Destination device').selectOption('phone-2-6')
  await page.getByLabel('Service', { exact: true }).selectOption('https')
  await page.getByRole('button', { name: 'ส่งข้อมูล · Send packet' }).click()
  await completeRoute(page)
  await expect(page.locator('.flow-endpoint').last()).toContainText('ปลายทางที่ระบุ')
  await expect(page.locator('.flow-endpoint').last()).toContainText('VLAN 20 · นักศึกษา')
  await expect(page.locator('.flow-endpoint').last()).toContainText('ข้อมูลไม่ถึงเครื่องนี้')
  await expect(page.locator('.flow-steps li').last()).toContainText('192.168.99.1')
  await expect(page.locator('[data-device-ip="router"]')).toBeVisible()
  await expect(page.locator('[data-device-ip="phone-2-6"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'ดูอุปกรณ์ในขั้นนี้' }).click()
  await page.getByLabel('Selected device').selectOption('phone-2-6')
  await page.getByRole('button', { name: 'กล่องข้อมูล', exact: true }).click()
  await expect(page.getByRole('region', { name: 'กล่องข้อมูลของอุปกรณ์' })).toContainText('รับแล้ว (0)')
})

test('camera presets and the full route view leave follow mode without clearing the packet', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Cross-floor trunk', exact: true }).click()
  await page.getByRole('button', { name: 'Pause flow', exact: true }).click()
  await page.getByRole('button', { name: 'Step flow', exact: true }).click()
  const step = page.locator('.scene-step-badge')
  const pausedStep = await step.innerText()
  const follow = page.getByRole('button', { name: 'ซูมตามแพ็กเก็ต', exact: true })
  const locations = () =>
    page
      .locator('.scene-floor-tag')
      .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('style')))
  for (const name of ['Top-down view', 'Front view', 'Reset camera']) {
    await follow.click()
    await expect(follow).toHaveAttribute('aria-pressed', 'true')
    const followed = await locations()
    await page.getByRole('button', { name, exact: true }).click()
    await expect(follow).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(locations).not.toEqual(followed)
  }
  await follow.click()
  await page.getByRole('button', { name: 'ดูเส้นทางทุกชั้น', exact: true }).click()
  await expect(follow).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('button', { name: 'All floors', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Isometric view' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.scene-floor-tag').first()).toBeVisible()
  await expect(page.locator('.scene-floor-tag').last()).toBeVisible()
  await expect(step).toHaveText(pausedStep)
})

test('visitors control device and pair blocks and see an Internet reply', async ({ page }) => {
  await page.goto('/')
  const firewall = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Firewall', exact: true })
  const submit = page.getByRole('button', { name: 'ส่งข้อมูล · Send packet' })
  const source = page.getByLabel('Source device')
  const dest = page.getByLabel('Destination device')
  const run = async (from: string, to: string, status: string) => {
    await source.selectOption(from)
    await dest.selectOption(to)
    await submit.click()
    await completeRoute(page)
    await expect(page.locator('.result-banner strong')).toHaveText(status)
  }
  await run('phone-1-3', 'pc-2-1', 'Delivered')
  await firewall.click()
  await page.getByLabel('คู่เครื่องที่จะบล็อก').selectOption('pc-2-1')
  await page.getByRole('button', { name: 'เพิ่มกฎบล็อก', exact: true }).click()
  await run('phone-1-3', 'pc-2-1', 'Blocked')
  await run('pc-2-1', 'phone-1-3', 'Blocked')
  await run('phone-1-3', 'pc-3-2', 'Delivered')
  await firewall.click()
  await page.getByRole('button', { name: 'ลบกฎ', exact: true }).click()
  await page.getByLabel('เครื่องที่จะบล็อก', { exact: true }).selectOption('phone-2-1')
  await page.getByLabel('คู่เครื่องที่จะบล็อก').selectOption('')
  await page.getByRole('button', { name: 'เพิ่มกฎบล็อก', exact: true }).click()
  await run('phone-2-1', 'pc-2-1', 'Blocked')
  await expect(page.locator('.flow-steps li').last()).toContainText('จุดกระจาย Wi-Fi')
  await run('pc-2-1', 'phone-2-1', 'Blocked')
  await run('phone-2-1', 'internet', 'Blocked')
  await firewall.click()
  await page.locator('.policy-entry .switch-line').click()
  await run('phone-2-1', 'internet', 'Delivered')
  await page.getByRole('button', { name: 'ดูข้อมูลตอบกลับ', exact: true }).click()
  await completeRoute(page)
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
  await expect(source).toHaveValue('internet')
  await expect(dest).toHaveValue('phone-2-1')
  await page.getByRole('button', { name: 'เปิดกล่องของผู้รับ', exact: true }).click()
  await expect(page.getByRole('region', { name: 'กล่องข้อมูลของอุปกรณ์' })).toContainText(
    'คำตอบจาก Internet / ISP',
  )
})

test('only the chosen published service admits a new WAN request and the rule can be removed', async ({
  page,
}) => {
  await page.goto('/')
  const firewall = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Firewall', exact: true })
  const run = async () => {
    await page.getByLabel('Source device').selectOption('internet')
    await page.getByLabel('Destination device').selectOption('pc-2-1')
    await page.getByLabel('Service', { exact: true }).selectOption('https')
    await page.getByRole('button', { name: 'ส่งข้อมูล · Send packet' }).click()
    await completeRoute(page)
  }
  await run()
  await expect(page.locator('.result-banner strong')).toHaveText('Blocked')
  await firewall.click()
  await page.getByLabel('เครื่องรับจากภายนอก').selectOption('pc-2-1')
  await page.getByRole('button', { name: 'เปิดบริการขาเข้า', exact: true }).click()
  await run()
  await expect(page.locator('.result-banner strong')).toHaveText('Delivered')
  await expect(page.locator('.flow-story')).toContainText('198.51.100.20 → 192.168.20.10')
  await firewall.click()
  await page.getByRole('button', { name: 'ลบบริการ', exact: true }).click()
  await run()
  await expect(page.locator('.result-banner strong')).toHaveText('Blocked')
})
