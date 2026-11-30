import type { Device, NetworkLink, PacketRequest, Topology } from '../types/network'
import { addressedVlan, simulate, vlanLane, vlanLinkIssue, wanLink } from './engine'
import { publishedHttps } from './firewall'

function deviceInfo(device: Device) {
  return {
    id: device.id,
    name: device.name,
    ip: device.ip ?? null,
    type: device.type,
    floor: device.floor,
    room: device.room,
    status: device.status,
    mac: device.mac ?? null,
    ssid: device.ssid ?? null,
    bandGHz: device.band ?? null,
    vlans: device.vlans,
    interfaces: device.interfaces,
  }
}

function portOf(device: Device, link: NetworkLink) {
  return device.interfaces.find(({ id }) => id === (link.a === device.id ? link.aPort : link.bPort))
}

export function wanRequests(
  internet: string,
  device: string,
): Record<'inbound' | 'outbound', PacketRequest> {
  const https = { protocol: 'TCP', port: 443, bytes: 1024 } as const
  return {
    inbound: { ...https, source: internet, destination: device },
    outbound: { ...https, source: device, destination: internet },
  }
}

export function getVlanReport(topology: Topology, vlanId: number) {
  const vlan = topology.vlans.find(({ id }) => id === vlanId)
  const deviceMap = new Map(topology.devices.map((device) => [device.id, device]))
  const router = deviceMap.get(topology.routerId)
  const internet = topology.devices.find(({ type }) => type === 'internet')
  if (!vlan || !router || !internet) return undefined
  const wan = wanLink(topology, router, internet)
  const wanAvailable = !!wan && router.status !== 'offline'
  const participants = topology.devices.filter(({ vlans }) => vlans.includes(vlanId))
  const members = new Set(participants.map(({ id }) => id))
  const links = topology.links.flatMap((link) => {
    const from = deviceMap.get(link.a),
      to = deviceMap.get(link.b)
    if (link.kind === 'wan' || !from || !to || !members.has(from.id) || !members.has(to.id))
      return []
    const a = portOf(from, link),
      b = portOf(to, link)
    if (!link.vlans.includes(vlanId) && ![a, b].some((port) => port?.allowedVlans.includes(vlanId)))
      return []
    const issue = vlanLinkIssue(link, from, to, vlanId)
    return [
      {
        ...link,
        fromPort: a?.name ?? null,
        toPort: b?.name ?? null,
        transmission: link.kind === 'trunk' ? 'tagged' : 'untagged',
        active: !issue,
        issue: issue ?? null,
      },
    ]
  })

  const devices = participants.map((device) => {
    const lane = vlanLane(topology, router, device, vlanId)
    const upstream = lane?.at(-1)?.from
    const ipVlan = addressedVlan(device, topology)
    const uplink = links.find(
      (link) => link.kind === 'wireless' && (link.a === device.id || link.b === device.id),
    )
    const associatedAp =
      device.ssid && uplink ? (uplink.a === device.id ? uplink.b : uplink.a) : null
    const requests = wanRequests(internet.id, device.id)
    return {
      ...deviceInfo(device),
      ipVlan: ipVlan ?? null,
      associatedAp,
      upstreamDeviceId: upstream?.id ?? null,
      path: lane
        ? {
            devices: [router.id, ...lane.map(({ to }) => to.id)],
            links: lane.map(({ link }) => link.id),
          }
        : null,
      wanHttps:
        ipVlan === vlanId
          ? {
              inbound: simulate(topology, requests.inbound),
              outbound: simulate(topology, requests.outbound),
            }
          : null,
    }
  })
  return {
    vlan,
    mode: 'simulation' as const,
    wan: {
      external: deviceInfo(internet),
      gateway: deviceInfo(router),
      link: wan ?? topology.links.find(({ kind }) => kind === 'wan') ?? null,
      available: wanAvailable,
      publishedHttps,
      publishedServices: topology.policy?.published ?? [],
    },
    wirelessNetworks: topology.wireless.filter((network) => network.vlan === vlanId),
    devices,
    links,
  }
}

export type VlanReport = NonNullable<ReturnType<typeof getVlanReport>>

export function buildVlanExport(topology: Topology, selectedVlan?: number) {
  const vlans = topology.vlans.filter(({ id }) => !selectedVlan || id === selectedVlan)
  return {
    schemaVersion: 1,
    dataSource: 'simulation' as const,
    scope: selectedVlan ? 'selected-vlan' : 'all-vlans',
    firewall: topology.policy ?? { demonstration: false, blocks: [], published: [] },
    topology: vlans.flatMap(({ id }) => getVlanReport(topology, id) ?? []),
  }
}
