import type { PacketRequest } from '../types/network'

type Direction = number | 'internet' | 'internal' | 'any'
interface Rule {
  id: string
  from: number | 'any'
  to: Direction
  action: 'allow' | 'deny'
  services?: string[]
}

export const publishedHttps = { publicIp: '198.51.100.20', device: 'server-1', vlan: 50, port: 443 }

const internetServices = ['ICMP', 'TCP/80', 'TCP/443', 'UDP/53', 'TCP/53']
export const firewallRules: Rule[] = [
  {
    id: 'Guest internet services',
    from: 10,
    to: 'internet',
    action: 'allow',
    services: internetServices,
  },
  { id: 'Guest network isolation', from: 10, to: 'internal', action: 'deny' },
  {
    id: 'Student internet services',
    from: 20,
    to: 'internet',
    action: 'allow',
    services: internetServices,
  },
  { id: 'Student academic HTTPS', from: 20, to: 50, action: 'allow', services: ['TCP/443'] },
  { id: 'Student to Admin isolation', from: 20, to: 40, action: 'deny' },
  {
    id: 'Staff internet services',
    from: 30,
    to: 'internet',
    action: 'allow',
    services: internetServices,
  },
  { id: 'Staff academic HTTPS', from: 30, to: 50, action: 'allow', services: ['TCP/443'] },
  {
    id: 'Admin internet services',
    from: 40,
    to: 'internet',
    action: 'allow',
    services: internetServices,
  },
  { id: 'Admin server HTTPS', from: 40, to: 50, action: 'allow', services: ['TCP/443'] },
  { id: 'IoT print services', from: 60, to: 50, action: 'allow', services: ['TCP/9100'] },
  {
    id: 'Network management',
    from: 99,
    to: 99,
    action: 'allow',
    services: ['ICMP', 'TCP/22', 'TCP/443', 'TCP/8291'],
  },
  { id: 'Default deny', from: 'any', to: 'any', action: 'deny' },
]

export const inboundRules: Rule[] = [
  {
    id: 'Published academic HTTPS',
    from: 'any',
    to: publishedHttps.vlan,
    action: 'allow',
    services: ['TCP/443'],
  },
  { id: 'Default inbound deny', from: 'any', to: 'any', action: 'deny' },
]

export function evaluateInbound(request: PacketRequest, destinationVlan: number) {
  return request.destination === publishedHttps.device &&
    destinationVlan === publishedHttps.vlan &&
    request.protocol === 'TCP' &&
    request.port === publishedHttps.port
    ? inboundRules[0]
    : inboundRules[1]
}

export function evaluateFirewall(from: number, to: number | 'internet', request: PacketRequest) {
  const service = request.port ? request.protocol + '/' + request.port : request.protocol
  return firewallRules.find(
    (rule) =>
      (rule.from === from || rule.from === 'any') &&
      (rule.to === to || rule.to === 'any' || (rule.to === 'internal' && to !== 'internet')) &&
      (!rule.services || rule.services.includes(service)),
  )!
}
