import { afterEach, expect, it } from 'vitest'
import { createTopology } from '../src/config/topology'
import { simulate } from '../src/simulation/engine'
import { defaultPolicy } from '../src/simulation/firewall'
import { useSimulator } from '../src/stores/simulator'
import { buildVlanExport } from '../src/simulation/vlanReport'
import type { PacketRequest } from '../src/types/network'

const request = (source: string, destination: string): PacketRequest => ({
  source,
  destination,
  protocol: 'TCP',
  port: 443,
  bytes: 64,
})
const s = useSimulator.getState
afterEach(() => s().reset())
function finish() {
  for (let i = 0; i < 24 && s().playback !== 'complete'; i++) s().next(true)
  expect(s().playback).toBe('complete')
  return s().result!
}

it('every internal device can reach every other internal address and the Internet by default', () => {
  const topology = createTopology()
  for (const source of topology.devices.filter((d) => d.type !== 'internet')) {
    for (const destination of topology.devices) {
      if (source.id === destination.id) continue
      const result = simulate(topology, request(source.id, destination.id))
      expect(result.status, source.id + ' → ' + destination.id).toBe('delivered')
      expect(result.hops.at(-1)?.device).toBe(destination.id)
    }
  }
})

it('pair blocks work in both directions at an AP/switch or router and leave other pairs available', () => {
  for (const [source, destination, local] of [
    ['phone-2-1', 'pc-2-1', true],
    ['phone-1-3', 'pc-2-1', false],
  ] as const) {
    const topology = createTopology()
    topology.policy = {
      ...defaultPolicy(),
      blocks: [
        {
          id: 'pair',
          name: 'คู่ทดสอบ',
          device: source,
          peer: destination,
          scope: 'all',
          enabled: true,
        },
      ],
    }
    for (const [a, b] of [
      [source, destination],
      [destination, source],
    ]) {
      const result = simulate(topology, request(a, b))
      expect(result.status).toBe('blocked')
      expect(result.rule).toBe('คู่ทดสอบ')
      const point = topology.devices.find((d) => d.id === result.hops.at(-1)?.device)!
      expect(
        local
          ? ['access-point', 'access-switch', 'core-switch'].includes(point.type)
          : point.type === 'router',
      ).toBe(true)
      expect(result.hops.some((h) => h.action === 'deliver')).toBe(false)
    }
    expect(simulate(topology, request(source, 'pc-3-2')).status).toBe('delivered')
  }
})

it('LAN and WAN block scopes apply before an established reply and an enabled publication', () => {
  const topology = createTopology()
  const sent = simulate(topology, request('phone-2-1', 'internet'))
  topology.policy = {
    ...defaultPolicy(),
    blocks: [{ id: 'one', name: 'บล็อกเน็ต', device: 'phone-2-1', scope: 'wan', enabled: true }],
    published: [{ id: 'web', device: 'phone-2-1', protocol: 'TCP', port: 443, enabled: true }],
  }
  expect(simulate(topology, request('phone-2-1', 'pc-2-1')).status).toBe('delivered')
  expect(simulate(topology, request('phone-2-1', 'internet')).status).toBe('blocked')
  expect(simulate(topology, request('internet', 'phone-2-1'), sent).status).toBe('blocked')
  expect(simulate(topology, request('internet', 'phone-2-1')).status).toBe('blocked')
  topology.policy.blocks[0].scope = 'lan'
  expect(simulate(topology, request('phone-2-1', 'pc-2-1')).status).toBe('blocked')
  expect(simulate(topology, request('internet', 'phone-2-1'), sent).status).toBe('delivered')
  expect(simulate(topology, request('phone-2-1', 'internet')).status).toBe('delivered')
})

it('only enabled inbound services permit new connections and exports use the same policy', () => {
  s().reset()
  expect(simulate(s().topology, request('internet', 'pc-2-1')).status).toBe('blocked')
  expect(s().addPublished({ device: 'pc-2-1', protocol: 'TCP', port: 443 })).toBe(true)
  expect(s().addPublished({ device: 'server-1', protocol: 'TCP', port: 443 })).toBe(false)
  expect(simulate(s().topology, request('internet', 'pc-2-1')).destinationNat).toEqual({
    from: '198.51.100.20',
    to: '192.168.20.10',
  })
  expect(simulate(s().topology, request('internet', 'server-1')).status).toBe('blocked')
  const service = s().topology.policy!.published[0]
  s().toggleFailure('pc-3-2')
  s().setRf({ power: 21 })
  s().toggleRestriction()
  const exportData = buildVlanExport(s().topology, 20)
  expect(
    exportData.topology[0].devices.find((d) => d.id === 'pc-2-1')?.wanHttps?.inbound.status,
  ).toBe('delivered')
  s().togglePublished(service.id)
  expect(simulate(s().topology, request('internet', 'pc-2-1')).status).toBe('blocked')
  s().removePublished(service.id)
  expect(s().topology.policy!.published).toEqual([])
})

it('new rules clear a stale trace, preserve old events, and reset returns to open LAN and closed inbound', () => {
  s().reset()
  s().send(request('phone-1-3', 'pc-2-1'))
  expect(finish().status).toBe('delivered')
  s().addBlock({ device: 'phone-1-3', scope: 'all', name: 'บล็อกเครื่อง' })
  expect(s().result).toBeNull()
  expect(s().history).toHaveLength(1)
  const rule = s().topology.policy!.blocks[0]
  s().run()
  expect(finish().status).toBe('blocked')
  s().toggleBlock(rule.id)
  s().run()
  expect(finish().status).toBe('delivered')
  s().reset()
  expect(simulate(s().topology, request('phone-1-3', 'pc-2-1')).status).toBe('delivered')
  expect(simulate(s().topology, request('internet', 'pc-2-1')).status).toBe('blocked')
})

it('WAN request and response finish at the original sender with the NAT translation recorded', () => {
  s().reset()
  s().send(request('phone-2-1', 'internet'))
  expect(finish().sourceNat).toEqual({ from: '192.168.20.39', to: '198.51.100.20' })
  s().respond()
  const response = finish()
  expect(response).toMatchObject({
    status: 'delivered',
    establishedReply: true,
    request: { source: 'internet', destination: 'phone-2-1' },
  })
  expect(response.hops.at(-1)?.device).toBe('phone-2-1')
  expect(s().history).toHaveLength(2)
})
