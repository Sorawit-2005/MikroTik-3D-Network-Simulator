import type { NetworkPolicy, PacketRequest } from '../types/network'

type Direction = number | 'internet' | 'internal' | 'any'
interface Rule {
  id: string
  from: number | 'any'
  to: Direction
  action: 'allow' | 'deny'
  services?: string[]
}

export const publishedHttps = { publicIp: '198.51.100.20', device: 'server-1', vlan: 50, port: 443 }

export function defaultPolicy(): NetworkPolicy {
  return { demonstration: false, blocks: [], published: [] }
}

export function matchingBlock(policy: NetworkPolicy | undefined, request: PacketRequest) {
  const wan = request.source === 'internet' || request.destination === 'internet'
  return policy?.blocks.find(
    (rule) =>
      rule.enabled &&
      (rule.scope === 'all' || rule.scope === (wan ? 'wan' : 'lan')) &&
      ((rule.device === request.source && (!rule.peer || rule.peer === request.destination)) ||
        (rule.device === request.destination && (!rule.peer || rule.peer === request.source))),
  )
}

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

const inboundDeny = { id: 'Default inbound deny', action: 'deny' } as const

export function evaluateInbound(request: PacketRequest, policy?: NetworkPolicy) {
  const service = policy?.published.find(
    (entry) =>
      entry.enabled &&
      entry.device === request.destination &&
      entry.protocol === request.protocol &&
      entry.port === request.port,
  )
  return service
    ? { id: 'เปิดบริการ ' + service.protocol + '/' + service.port, action: 'allow' as const }
    : inboundDeny
}

export function evaluateFirewall(
  from: number,
  to: number | 'internet',
  request: PacketRequest,
  policy?: NetworkPolicy,
) {
  if (!policy?.demonstration)
    return {
      id: to === 'internet' ? 'อนุญาตออกอินเทอร์เน็ต' : 'อนุญาตข้าม VLAN',
      action: 'allow' as const,
    }
  const service = request.port ? request.protocol + '/' + request.port : request.protocol
  return firewallRules.find(
    (rule) =>
      (rule.from === from || rule.from === 'any') &&
      (rule.to === to || rule.to === 'any' || (rule.to === 'internal' && to !== 'internet')) &&
      (!rule.services || rule.services.includes(service)),
  )!
}
