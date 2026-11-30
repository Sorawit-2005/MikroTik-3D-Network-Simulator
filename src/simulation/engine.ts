import type {
  Device,
  NetworkLink,
  PacketHop,
  PacketRequest,
  PacketResult,
  Topology,
} from '../types/network'
import { evaluateFirewall, evaluateInbound, matchingBlock, publishedHttps } from './firewall'

type Segment = { from: Device; to: Device; link: NetworkLink }
type Path = Segment[]

function portCheck(segment: Segment, vlan: number) {
  const { from, to, link } = segment
  if (!link.enabled) return 'Link is disabled'
  if (from.status === 'offline' || to.status === 'offline')
    return 'Device offline: ' + (to.status === 'offline' ? to.name : from.name)
  if (link.kind === 'wan') return 'WAN links require routing'
  const a = from.interfaces.find(
    (port) => port.id === (link.a === from.id ? link.aPort : link.bPort),
  )
  const b = to.interfaces.find((port) => port.id === (link.a === to.id ? link.aPort : link.bPort))
  if (!a?.enabled || !b?.enabled) return 'Network interface is missing or disabled'
  const tagged = link.kind === 'trunk'
  if (
    !link.vlans.includes(vlan) ||
    ![a, b].every(
      (port) =>
        port.allowedVlans.includes(vlan) &&
        (tagged
          ? port.mode === 'trunk' && port.taggedVlans.includes(vlan)
          : port.mode === 'access' && port.pvid === vlan && port.untaggedVlans.includes(vlan)),
    )
  ) {
    return (
      'VLAN ' +
      vlan +
      ' is not permitted on ' +
      from.name +
      ' → ' +
      to.name +
      ' (' +
      link.kind +
      ')'
    )
  }
}

function findPath(
  topo: Topology,
  source: Device,
  destination: Device,
  allows: (segment: Segment) => boolean,
): Path | undefined {
  const devices = new Map(topo.devices.map((device) => [device.id, device]))
  const queue: { device: Device; path: Path }[] = [{ device: source, path: [] }]
  const visited = new Set([source.id])
  for (const { device, path } of queue) {
    if (device.id === destination.id) return path
    if (
      device.id !== source.id &&
      !['core-switch', 'access-switch', 'access-point'].includes(device.type)
    )
      continue
    for (const link of topo.links) {
      if (link.a !== device.id && link.b !== device.id) continue
      const next = devices.get(link.a === device.id ? link.b : link.a)
      if (!next || visited.has(next.id)) continue
      const segment = { from: device, to: next, link }
      if (!allows(segment)) continue
      visited.add(next.id)
      queue.push({ device: next, path: [...path, segment] })
    }
  }
}

export function addressedVlan(device: Device, topology: Topology) {
  const parts = device.ip?.split('.') ?? []
  if (parts.length !== 4 || !parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255))
    return
  return topology.vlans.find(
    (vlan) =>
      device.vlans.includes(vlan.id) &&
      vlan.subnet.split('.').slice(0, 3).join('.') === parts.slice(0, 3).join('.'),
  )?.id
}

export function vlanLane(topology: Topology, source: Device, destination: Device, vlan: number) {
  if (source.status === 'offline' || destination.status === 'offline') return undefined
  return findPath(topology, source, destination, (segment) => !portCheck(segment, vlan))
}

export function vlanLinkIssue(link: NetworkLink, from: Device, to: Device, vlan: number) {
  return portCheck({ link, from, to }, vlan)
}

export function wanLink(topo: Topology, gateway: Device, internet: Device) {
  if (internet.status === 'offline') return
  return topo.links.find((link) => {
    if (link.kind !== 'wan' || !link.enabled) return false
    const out = link.a === gateway.id && link.b === internet.id
    const reverse = link.b === gateway.id && link.a === internet.id
    if (!out && !reverse) return false
    return (
      gateway.interfaces.some(
        (port) =>
          port.id === (out ? link.aPort : link.bPort) && port.enabled && port.mode === 'routed',
      ) &&
      internet.interfaces.some(
        (port) =>
          port.id === (out ? link.bPort : link.aPort) && port.enabled && port.mode === 'routed',
      )
    )
  })
}

export const payloadLimit = 512
export const payloadBytes = (text: string) => new TextEncoder().encode(text).length

export function simulate(
  topo: Topology,
  request: PacketRequest,
  replyTo?: PacketResult | null,
): PacketResult {
  const earlier = replyTo?.request
  const established =
    replyTo?.status === 'delivered' &&
    !!earlier &&
    earlier.source === request.destination &&
    earlier.destination === request.source &&
    earlier.protocol === request.protocol &&
    earlier.port === request.port &&
    ['TCP', 'UDP', 'ICMP'].includes(request.protocol)
  const responseRule = { id: 'Established reply', action: 'allow' } as const
  const hops: PacketHop[] = []
  const finish = (
    status: PacketResult['status'],
    reason: string,
    rule?: string,
    nat?: boolean,
  ): PacketResult => ({
    status,
    reason,
    rule,
    nat,
    request,
    hops,
    ...(established ? { establishedReply: true } : {}),
    latency:
      Math.round(
        (hops.reduce((latency, hop) => {
          const link = topo.links.find(({ id }) => id === hop.link)
          const base =
            link?.kind === 'wireless' ? 1.8 : link?.kind === 'wan' ? 8.4 : link ? 0.21 : 0
          return latency + base + (hop.action === 'route' ? 0.46 : 0)
        }, 0) +
          (hops.some((hop) => hop.link) ? request.bytes * 0.000008 : 0)) *
          100,
      ) / 100,
  })
  const source = topo.devices.find(({ id }) => id === request.source)
  const destination = topo.devices.find(({ id }) => id === request.destination)
  if (!source) return finish('invalid', 'Select a valid source device.')
  if (!destination) return finish('invalid', 'Select a valid destination device.')
  if (source.id === destination.id) return finish('invalid', 'Choose two different devices.')
  if (!Number.isInteger(request.bytes) || request.bytes < 1 || request.bytes > 1500)
    return finish('invalid', 'Packet size must be 1–1500 bytes.')
  if (
    request.payload &&
    (request.protocol === 'ARP' ||
      payloadBytes(request.payload) > Math.min(request.bytes, payloadLimit))
  )
    return finish('invalid', 'Message exceeds packet capacity or uses an unsupported service.')
  if (!['ICMP', 'TCP', 'UDP', 'ARP', 'DHCP'].includes(request.protocol))
    return finish('invalid', 'Invalid packet protocol.')
  if (request.protocol === 'DHCP')
    return finish('invalid', 'DHCP address acquisition is outside this simulation.')
  if (
    (request.protocol === 'TCP' || request.protocol === 'UDP') &&
    (!Number.isInteger(request.port) || request.port! < 1 || request.port! > 65535)
  )
    return finish('invalid', 'Select a valid destination port.')
  if (source.status === 'offline') return finish('unreachable', source.name + ' is offline.')
  const inbound = source.type === 'internet'
  const sourceVlan = addressedVlan(source, topo)
  const isInternet = destination.type === 'internet'
  const destVlan = addressedVlan(destination, topo)
  const blocked = matchingBlock(topo.policy, request)
  if ((!inbound && !sourceVlan) || (!isInternet && !destVlan))
    return finish('invalid', 'Endpoint IP address and VLAN must match a configured subnet.')
  const routed = inbound || isInternet || sourceVlan !== destVlan
  if (routed && request.protocol === 'ARP')
    return finish('blocked', 'ARP broadcasts stay within their local VLAN.')
  const router = topo.devices.find(({ id }) => id === topo.routerId)
  if (routed && (!router || router.status === 'offline'))
    return finish('unreachable', 'The configured gateway is unavailable.')

  hops.push({
    device: source.id,
    action: 'forward',
    vlan: sourceVlan,
    detail: inbound
      ? 'External client sends to simulated WAN address ' + publishedHttps.publicIp
      : request.protocol === 'ARP'
        ? 'Broadcast ARP within VLAN ' + sourceVlan
        : 'Resolve ' +
          (routed ? 'the default gateway' : 'the local destination') +
          ' MAC (simplified ARP)',
  })

  const append = (
    { from, to, link }: Segment,
    vlan?: number,
    action: PacketHop['action'] = 'forward',
  ) => {
    const egress = link.a === from.id ? link.aPort : link.bPort
    const ingress = link.a === to.id ? link.aPort : link.bPort
    const tagged = link.kind === 'trunk'
    hops.push({
      device: to.id,
      from: from.id,
      link: link.id,
      ingress,
      egress,
      vlan,
      tagged,
      action,
      detail: tagged
        ? '802.1Q tagged frame on trunk · VLAN ' + vlan
        : link.kind === 'wireless'
          ? 'Wireless association bridges traffic into VLAN ' + vlan
          : link.kind === 'wan'
            ? from.type === 'internet'
              ? 'Inbound WAN traffic reaches MikroTik'
              : 'Outbound WAN traffic after source NAT'
            : 'Untagged access frame · PVID ' + vlan,
    })
  }

  const walk = (start: Device, end: Device, vlan: number) => {
    const path = vlanLane(topo, start, end, vlan)
    if (path) {
      for (const segment of path) {
        if (
          !routed &&
          blocked &&
          ['core-switch', 'access-switch', 'access-point'].includes(segment.from.type)
        )
          return dropRule(segment.from, vlan)
        append(segment, vlan)
        if (
          !routed &&
          blocked &&
          ['core-switch', 'access-switch', 'access-point'].includes(segment.to.type)
        )
          return dropRule(segment.to, vlan)
      }
      if (!routed && blocked) return dropRule(start, vlan)
      return
    }
    const physical = findPath(topo, start, end, ({ link }) => link.kind !== 'wan')
    for (const segment of physical ?? []) {
      const reason = portCheck(segment, vlan)
      if (reason) {
        hops.push({ device: segment.from.id, vlan, action: 'drop', detail: reason })
        return finish(reason.startsWith('VLAN') ? 'blocked' : 'unreachable', reason)
      }
      append(segment, vlan)
    }
    const reason =
      start.ssid || end.ssid
        ? 'Wireless association or valid VLAN path is unavailable.'
        : 'No valid network path.'
    hops.push({ device: start.id, vlan, action: 'drop', detail: reason })
    return finish('unreachable', reason)
  }

  function dropRule(device: Device, vlan?: number) {
    const reason = 'ถูกบล็อกตามกฎ ' + blocked!.name + ' ที่ ' + device.name
    hops.push({ device: device.id, action: 'drop', vlan, detail: reason })
    return finish('blocked', reason, blocked!.name)
  }

  if (inbound) {
    const gateway = router!
    const wan = wanLink(topo, gateway, source)
    const wanDestination = established
      ? (replyTo?.sourceNat?.to ?? publishedHttps.publicIp)
      : publishedHttps.publicIp
    if (!wan) return { ...finish('unreachable', 'Inbound WAN path unavailable.'), wanDestination }
    append({ from: source, to: gateway, link: wan })
    if (blocked) return { ...dropRule(gateway), wanDestination }
    const rule = established ? responseRule : evaluateInbound(request, topo.policy)
    if (rule.action === 'deny') {
      const reason = 'Blocked by ' + rule.id + ' at the MikroTik router.'
      hops.push({ device: gateway.id, action: 'drop', detail: reason })
      return { ...finish('blocked', reason, rule.id), wanDestination }
    }
    const destinationNat = { from: wanDestination, to: destination.ip! }
    hops.push({
      device: gateway.id,
      action: 'route',
      vlan: destVlan,
      detail:
        'Firewall allow · ' +
        rule.id +
        ' · destination NAT ' +
        destinationNat.from +
        ' → ' +
        destinationNat.to,
    })
    const error = walk(gateway, destination, destVlan!)
    if (error) return { ...error, rule: rule.id, wanDestination, destinationNat }
    hops.push({
      device: destination.id,
      action: 'deliver',
      vlan: destVlan,
      detail: established
        ? 'Reply delivered to the original sender'
        : 'Delivered to the published service',
    })
    return {
      ...finish(
        'delivered',
        established
          ? 'Reply returned through the existing NAT mapping to the original sender.'
          : 'Inbound service delivered after firewall allow and destination NAT.',
        rule.id,
      ),
      wanDestination,
      destinationNat,
    }
  }

  if (!routed) {
    const failed = walk(source, destination, sourceVlan!)
    if (failed) return failed
    hops.push({
      device: destination.id,
      action: 'deliver',
      vlan: sourceVlan,
      detail: 'Delivered using local switching',
    })
    return finish('delivered', 'Delivered within VLAN ' + sourceVlan + '.')
  }

  const gateway = router!
  const gatewayError = walk(source, gateway, sourceVlan!)
  if (gatewayError) return gatewayError
  if (blocked) return dropRule(gateway, sourceVlan)
  const rule = established
    ? responseRule
    : evaluateFirewall(sourceVlan!, isInternet ? 'internet' : destVlan!, request, topo.policy)
  if (rule.action === 'deny') {
    const reason = 'Blocked by ' + rule.id + ' at the MikroTik router.'
    hops.push({ device: gateway.id, vlan: sourceVlan, action: 'drop', detail: reason })
    return finish('blocked', reason, rule.id)
  }

  hops.push({
    device: gateway.id,
    action: 'route',
    vlan: destVlan,
    detail:
      'Firewall allow · ' +
      rule.id +
      (isInternet
        ? ' · source NAT to simulated WAN'
        : ' · route VLAN ' + sourceVlan + ' → VLAN ' + destVlan),
  })
  if (isInternet) {
    const wan = wanLink(topo, gateway, destination)
    if (!wan) {
      hops.push({
        device: gateway.id,
        action: 'drop',
        detail: 'WAN gateway or external destination is unavailable',
      })
      return finish('unreachable', 'WAN path unavailable.', rule.id)
    }
    append({ from: gateway, to: destination, link: wan }, undefined, 'deliver')
    return {
      ...finish(
        'delivered',
        'Delivered to the Internet after firewall allow and source NAT.',
        rule.id,
        true,
      ),
      sourceNat: { from: source.ip!, to: publishedHttps.publicIp },
    }
  }

  const deliveryError = walk(gateway, destination, destVlan!)
  if (deliveryError) return { ...deliveryError, rule: rule.id }
  hops.push({
    device: destination.id,
    action: 'deliver',
    vlan: destVlan,
    detail: 'Delivered to the destination subnet',
  })
  return finish(
    'delivered',
    'Delivered through MikroTik routing from VLAN ' + sourceVlan + ' to VLAN ' + destVlan + '.',
    rule.id,
  )
}
