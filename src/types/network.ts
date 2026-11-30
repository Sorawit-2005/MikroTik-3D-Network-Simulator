export type Vec3 = [number, number, number]
export type DeviceType =
  | 'router'
  | 'core-switch'
  | 'access-switch'
  | 'access-point'
  | 'desktop'
  | 'laptop'
  | 'smartphone'
  | 'server'
  | 'printer'
  | 'internet'
export type DeviceStatus = 'online' | 'offline' | 'warning'
export type NetworkMode = 'simulation' | 'live'
export type Protocol = 'ICMP' | 'TCP' | 'UDP' | 'DHCP' | 'ARP'

export interface Vlan {
  id: number
  name: string
  subnet: string
  gateway: string
  color: string
}

export interface NetworkInterface {
  id: string
  name: string
  mode: 'access' | 'trunk' | 'routed'
  pvid?: number
  allowedVlans: number[]
  taggedVlans: number[]
  untaggedVlans: number[]
  enabled: boolean
}

export interface Device {
  id: string
  name: string
  type: DeviceType
  buildingId: string | null
  floor: number
  room: string
  position: Vec3
  rotation: number
  ip?: string
  mac?: string
  status: DeviceStatus
  vlans: number[]
  interfaces: NetworkInterface[]
  connectedDevices: string[]
  source: NetworkMode
  lastUpdated: number
  ssid?: string
  band?: number
}

export interface NetworkLink {
  id: string
  a: string
  b: string
  aPort: string
  bPort: string
  kind: 'access' | 'trunk' | 'wireless' | 'wan'
  vlans: number[]
  enabled: boolean
}

export interface WirelessNetwork {
  ssid: string
  vlan: number
  bands: number[]
}

export interface Topology {
  devices: Device[]
  links: NetworkLink[]
  vlans: Vlan[]
  wireless: WirelessNetwork[]
  routerId: string
  policy?: NetworkPolicy
}

export interface BlockRule {
  id: string
  name: string
  device: string
  peer?: string
  scope: 'lan' | 'wan' | 'all'
  enabled: boolean
}

export interface PublishedService {
  id: string
  device: string
  protocol: 'TCP' | 'UDP'
  port: number
  enabled: boolean
}

export interface NetworkPolicy {
  demonstration: boolean
  blocks: BlockRule[]
  published: PublishedService[]
}

export interface PacketRequest {
  source: string
  destination: string
  protocol: Protocol
  port?: number
  bytes: number
  payload?: string
}

export interface PacketHop {
  device: string
  from?: string
  link?: string
  ingress?: string
  egress?: string
  vlan?: number
  tagged?: boolean
  action: 'forward' | 'route' | 'drop' | 'deliver'
  detail: string
}

export interface PacketResult {
  status: 'delivered' | 'blocked' | 'unreachable' | 'invalid'
  request: PacketRequest
  hops: PacketHop[]
  reason: string
  latency: number
  rule?: string
  nat?: boolean
  wanDestination?: string
  destinationNat?: { from: string; to: string }
  sourceNat?: { from: string; to: string }
  establishedReply?: boolean
}

export const deviceKinds: Record<DeviceType, string> = {
  router: 'Core Router',
  'core-switch': 'Core Switch',
  'access-switch': 'Access Switch',
  'access-point': 'Access Point',
  desktop: 'Desktop',
  laptop: 'Laptop',
  smartphone: 'Smartphone',
  server: 'Server',
  printer: 'Printer',
  internet: 'Internet',
}
