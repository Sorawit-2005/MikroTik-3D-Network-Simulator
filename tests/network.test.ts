import { describe, expect, it } from 'vitest'
import { createTopology } from '../src/config/topology'
import { simulate } from '../src/simulation/engine'
import { defaultPolicy } from '../src/simulation/firewall'
import { scenarios, vlanScenarios } from '../src/simulation/scenarios'
import { buildVlanExport, getVlanReport } from '../src/simulation/vlanReport'
import { associate, defaultRf, estimateRssi, referencePathLoss } from '../src/simulation/wireless'
import { MikroTikDataProvider } from '../src/providers/MikroTikDataProvider'
import { SimulationDataProvider } from '../src/providers/SimulationDataProvider'

const topology = createTopology()
const request = (id: string) => scenarios.find((scenario) => scenario.id === id)!.request

describe('Campus network', () => {
  it('builds 104 campus devices, eight access points and valid interface references', () => {
    expect(topology.devices.filter((d) => d.floor)).toHaveLength(104)
    expect(topology.devices.filter((d) => d.type === 'access-point')).toHaveLength(8)
    expect(topology.devices.filter((d) => d.type === 'desktop')).toHaveLength(40)
    expect(new Set(topology.devices.map((d) => d.id)).size).toBe(105)
    expect(new Set(topology.devices.map((d) => d.ip)).size).toBe(105)
    for (const link of topology.links) {
      expect(
        topology.devices
          .find((d) => d.id === link.a)
          ?.interfaces.some((port) => port.id === link.aPort),
      ).toBe(true)
      expect(
        topology.devices
          .find((d) => d.id === link.b)
          ?.interfaces.some((port) => port.id === link.bPort),
      ).toBe(true)
    }
  })
  it('NET-001 switches same-VLAN traffic without the core router', () => {
    const result = simulate(topology, request('same-vlan'))
    expect(result.status).toBe('delivered')
    expect(result.hops.every((hop) => hop.device !== 'router' && hop.vlan === 20)).toBe(true)
    expect(result.hops.find((h) => h.link)?.tagged).toBe(false)
  })
  it('NET-002 forwards tagged VLAN 20 between floors without routing', () => {
    const result = simulate(topology, request('cross-floor'))
    expect(result.status).toBe('delivered')
    expect(result.hops.filter((h) => h.tagged)).toHaveLength(2)
    expect(result.hops.some((h) => h.action === 'route')).toBe(false)
  })
  it('NET-003 routes Staff HTTPS from VLAN 30 to the academic server in VLAN 50', () => {
    const result = simulate(topology, request('routing'))
    expect(result.status).toBe('delivered')
    expect(result.rule).toBe('อนุญาตข้าม VLAN')
    expect(result.hops.find((h) => h.action === 'route')).toMatchObject({
      device: 'router',
      vlan: 50,
    })
    expect(result.hops.at(-1)).toMatchObject({ device: 'server-1', action: 'deliver' })
  })
  it('NET-004 stops a Guest packet at the router', () => {
    const result = simulate(
      { ...topology, policy: { ...defaultPolicy(), demonstration: true } },
      request('blocked'),
    )
    expect(result.status).toBe('blocked')
    expect(result.rule).toBe('Guest network isolation')
    expect(result.hops.at(-1)).toMatchObject({ device: 'router', action: 'drop' })
    expect(result.hops.some((h) => h.device === 'pc-4-1')).toBe(false)
  })
  it('NET-005 forwards Student HTTPS to the Internet with simulated NAT', () => {
    const result = simulate(topology, request('internet'))
    expect(result.status).toBe('delivered')
    expect(result.nat).toBe(true)
    expect(result.hops.at(-1)?.device).toBe('internet')
  })
  it('NET-006 rejects an invalid source', () => {
    expect(simulate(topology, { ...request('internet'), source: 'missing' }).status).toBe('invalid')
  })
  it('NET-007 rejects an invalid destination', () => {
    expect(simulate(topology, { ...request('internet'), destination: 'missing' }).status).toBe(
      'invalid',
    )
  })
  it('NET-008 drops VLAN 20 at the restricted floor 3 trunk and preserves VLAN 30', () => {
    const fault = createTopology(defaultRf, [], true)
    const affected = simulate(fault, request('cross-floor'))
    expect(affected.status).toBe('blocked')
    expect(affected.hops.at(-1)).toMatchObject({ device: 'core', action: 'drop', vlan: 20 })
    expect(simulate(fault, request('routing')).status).toBe('delivered')
  })
  it('NET-009 cannot traverse an offline access switch', () => {
    const result = simulate(createTopology(defaultRf, ['switch-2']), request('same-vlan'))
    expect(result.status).toBe('unreachable')
    expect(result.reason).toContain('Floor 2 Access Switch')
  })
  it('NET-010 cannot deliver to an offline destination', () => {
    const result = simulate(createTopology(defaultRf, ['pc-2-7']), request('same-vlan'))
    expect(result.status).toBe('unreachable')
    expect(result.reason).toContain('Student PC 2.7')
  })
  it('NET-011 associates to an eligible AP and bridges KU-Student to VLAN 20', () => {
    const phone = topology.devices.find((device) => device.id === 'phone-2-1')!
    const aps = topology.devices.filter((device) => device.type === 'access-point')
    expect(associate(phone, aps, topology.wireless, defaultRf)?.vlan).toBe(20)
    const result = simulate(topology, request('wireless'))
    expect(result.status).toBe('delivered')
    expect(result.hops[1]).toMatchObject({ vlan: 20, tagged: false })
    expect(topology.links.find(({ id }) => id === result.hops[1].link)?.kind).toBe('wireless')
  })
  it('rejects access PVID mismatch and disabled ports even when link membership is unchanged', () => {
    const misconfigured = createTopology()
    const pc = misconfigured.devices.find((d) => d.id === 'pc-2-1')!
    pc.interfaces[0].pvid = 10
    expect(simulate(misconfigured, request('cross-floor')).status).toBe('blocked')
    pc.interfaces[0].enabled = false
    expect(simulate(misconfigured, request('cross-floor')).status).toBe('unreachable')
  })
  it('applies default deny to unsupported routed services and limits ARP to a VLAN', () => {
    expect(
      simulate(
        { ...topology, policy: { ...defaultPolicy(), demonstration: true } },
        { ...request('routing'), port: 22 },
      ).rule,
    ).toBe('Default deny')
    expect(
      simulate(topology, { ...request('routing'), protocol: 'ARP', port: undefined }).status,
    ).toBe('blocked')
    expect(simulate(topology, { ...request('cross-floor'), protocol: 'ARP' }).status).toBe(
      'delivered',
    )
  })
  it('reproduces the same results for identical requests', () => {
    expect(simulate(createTopology(), request('routing'))).toEqual(
      simulate(topology, request('routing')),
    )
  })
})

describe('RF model', () => {
  it('RF-001 reduces RSSI with distance', () =>
    expect(estimateRssi(10, defaultRf)).toBeLessThan(estimateRssi(2, defaultRf)))
  it('RF-002 increases RSSI with power', () =>
    expect(estimateRssi(10, { ...defaultRf, power: 25 })).toBeGreaterThan(
      estimateRssi(10, defaultRf),
    ))
  it('RF-003 reduces RSSI through each wall', () =>
    expect(estimateRssi(10, defaultRf, 2)).toBeLessThan(estimateRssi(10, defaultRf, 1)))
  it('RF-004 has higher reference loss at 5 GHz than 2.4 GHz', () =>
    expect(referencePathLoss(5)).toBeGreaterThan(referencePathLoss(2.4)))
  it('clamps distances inside the reference point and applies floor attenuation', () => {
    expect(estimateRssi(0, defaultRf)).toBe(estimateRssi(1, defaultRf))
    expect(estimateRssi(5, defaultRf, 0, 1)).toBe(estimateRssi(5, defaultRf) - defaultRf.floorLoss)
  })
})

describe('Providers', () => {
  it('LIVE-001 reports disconnected without a router', async () => {
    expect(await new MikroTikDataProvider().getSnapshot()).toMatchObject({
      mode: 'live',
      connection: 'disconnected',
    })
  })
  it('LIVE-002 supplies no simulated data or traffic capabilities in Live mode', async () => {
    expect(await new MikroTikDataProvider().getSnapshot()).toMatchObject({
      topology: null,
      capabilities: { topology: false, traffic: false, readonly: true },
    })
    expect((await new SimulationDataProvider().getSnapshot()).topology?.devices).toHaveLength(105)
  })
})

describe('Internet boundary and VLAN demos', () => {
  const topology = createTopology()
  topology.policy = {
    ...defaultPolicy(),
    published: [
      { id: 'test-https', device: 'server-1', protocol: 'TCP', port: 443, enabled: true },
    ],
  }
  const inbound = scenarios.find(({ id }) => id === 'inbound')!.request

  it('translates inbound HTTPS to the published server after crossing WAN and firewall', () => {
    const result = simulate(topology, inbound)
    expect(result.status).toBe('delivered')
    expect(result.rule).toBe('เปิดบริการ TCP/443')
    expect(result.destinationNat).toEqual({ from: '198.51.100.20', to: '192.168.50.10' })
    expect(result.hops[1]).toMatchObject({
      from: 'internet',
      device: 'router',
      link: 'router~internet',
    })
    expect(result.hops.at(-1)).toMatchObject({ device: 'server-1', action: 'deliver', vlan: 50 })
    expect(result.nat).toBeUndefined()
  })

  it('stops unapproved inbound ports and private destinations at MikroTik', () => {
    for (const request of [
      { ...inbound, port: 22 },
      { ...inbound, destination: 'server-2' },
    ]) {
      const result = simulate(topology, request)
      expect(result.status).toBe('blocked')
      expect(result.rule).toBe('Default inbound deny')
      expect(result.hops.at(-1)).toMatchObject({ device: 'router', action: 'drop' })
      expect(result.hops.every(({ device }) => ['internet', 'router'].includes(device))).toBe(true)
      expect(result.destinationNat).toBeUndefined()
    }
  })

  it('uses the same WAN link in both directions and reports when it is unavailable', () => {
    const disconnected = createTopology()
    disconnected.links.find(({ kind }) => kind === 'wan')!.enabled = false
    const outbound = scenarios.find(({ id }) => id === 'internet')!.request
    expect(simulate(disconnected, inbound).status).toBe('unreachable')
    expect(simulate(disconnected, outbound).status).toBe('unreachable')
    expect(simulate(topology, outbound).nat).toBe(true)
  })

  it.each(vlanScenarios)('uses only $title for a same-VLAN demo', ({ vlan, request }) => {
    const result = simulate(topology, request)
    expect(result.status).toBe('delivered')
    expect(new Set(result.hops.map((hop) => hop.vlan))).toEqual(new Set([vlan]))
    expect(result.hops.some(({ action }) => action === 'route')).toBe(false)
  })
})

describe('VLAN topology export', () => {
  it('exports the campus switch, serving AP and wireless client in path order', () => {
    const topology = createTopology()
    const report = getVlanReport(topology, 20)!
    const phone = report.devices.find(({ id }) => id === 'phone-2-1')!
    expect(phone.path?.devices).toEqual([
      'router',
      'core',
      'switch-2',
      phone.associatedAp,
      'phone-2-1',
    ])
    expect(report.links.find(({ id }) => id === phone.path?.links.at(-1))?.kind).toBe('wireless')
    expect(phone.wanHttps?.inbound.status).toBe('blocked')
    expect(phone.wanHttps?.outbound.status).toBe('delivered')
    expect(report.wan.external.type).toBe('internet')
  })

  it('retains isolated members and reports the restricted trunk', () => {
    const report = getVlanReport(createTopology(undefined, [], true), 20)!
    expect(report.devices.find(({ id }) => id === 'pc-3-1')?.path).toBeNull()
    expect(report.links.find(({ id }) => id === 'core~switch-3')).toMatchObject({ active: false })
  })

  it('exports all seven VLANs and the WAN policy result for the published server', () => {
    const topology = createTopology()
    topology.policy = {
      ...defaultPolicy(),
      published: [{ id: 'https', device: 'server-1', protocol: 'TCP', port: 443, enabled: true }],
    }
    const data = buildVlanExport(topology)
    expect(data.topology.map(({ vlan }) => vlan.id)).toEqual([10, 20, 30, 40, 50, 60, 99])
    const server = data.topology
      .find(({ vlan }) => vlan.id === 50)
      ?.devices.find(({ id }) => id === 'server-1')
    expect(server?.wanHttps?.inbound).toMatchObject({
      status: 'delivered',
      destinationNat: { from: '198.51.100.20', to: '192.168.50.10' },
    })
  })
})
