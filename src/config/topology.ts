import campus from './campus.json'
import { associate, defaultRf, type RfSettings } from '../simulation/wireless'
import type {
  Device,
  DeviceType,
  NetworkInterface,
  NetworkLink,
  Topology,
  Vec3,
} from '../types/network'

export const floors = campus.floors
export const campusVlanIds = campus.vlans.map(({ id }) => id)
export const building = campus.building
export const roomBounds: [number, number, number, number][] = [
  [-17, -6, -11, -2],
  [-6, 6, -11, -2],
  [6, 17, -11, -2],
  [-17, -2, 2, 11],
  [-2, 17, 2, 11],
]

export function createTopology(
  rf: RfSettings = defaultRf,
  offline: string[] = [],
  restricted = false,
): Topology {
  const devices: Device[] = []
  const links: NetworkLink[] = []
  const addresses = new Map<number, number>()
  const add = (
    id: string,
    name: string,
    type: DeviceType,
    floor: number,
    room: string,
    position: Vec3,
    vlans: number[],
    ssid?: string,
    band?: number,
  ) => {
    const vlan = vlans.at(0)
    const part = vlan === undefined ? undefined : (addresses.get(vlan) ?? 9) + 1
    if (vlan !== undefined && part !== undefined) addresses.set(vlan, part)
    const current = devices.length + 1
    const device: Device = {
      id,
      name,
      type,
      floor,
      room,
      position,
      rotation: 0,
      vlans,
      ssid,
      band,
      status: offline.includes(id) ? 'offline' : 'online',
      buildingId: floor ? building.id : null,
      ip:
        type === 'internet'
          ? '203.0.113.10'
          : type === 'router'
            ? '192.168.99.1'
            : part === undefined
              ? undefined
              : '192.168.' + vlan + '.' + part,
      mac:
        type === 'internet'
          ? undefined
          : '02:CA:00:00:00:' + current.toString(16).padStart(2, '0').toUpperCase(),
      interfaces: [],
      connectedDevices: [],
      source: 'simulation',
      lastUpdated: 0,
    }
    devices.push(device)
    return device
  }
  const connect = (a: Device, b: Device, kind: NetworkLink['kind'], vlans: number[]) => {
    const aVlans =
      restricted && a.id === 'core' && b.id === 'switch-3' ? vlans.filter((id) => id !== 20) : vlans
    const port = (d: Device, configured: number[]): NetworkInterface => {
      const name =
        kind === 'wireless'
          ? 'wlan' + (d.interfaces.length + 1)
          : 'ether' + (d.interfaces.length + 1)
      const p: NetworkInterface = {
        name,
        id: d.id + ':' + name,
        mode: kind === 'wan' ? 'routed' : kind === 'trunk' ? 'trunk' : 'access',
        allowedVlans: configured,
        taggedVlans: kind === 'trunk' ? configured : [],
        untaggedVlans: kind === 'access' || kind === 'wireless' ? configured : [],
        pvid: kind === 'access' || kind === 'wireless' ? configured[0] : undefined,
        enabled: true,
      }
      d.interfaces.push(p)
      return p
    }
    const aPort = port(a, aVlans)
    const bPort = port(b, vlans)
    a.connectedDevices.push(b.id)
    b.connectedDevices.push(a.id)
    links.push({
      id: a.id + '~' + b.id,
      a: a.id,
      b: b.id,
      aPort: aPort.id,
      bPort: bPort.id,
      kind,
      vlans: aVlans.filter((id) => vlans.includes(id)),
      enabled: true,
    })
  }

  const managementVlans = [99, ...campusVlanIds.filter((id) => id !== 99)]
  const router = add(
    'router',
    'MikroTik Core Router',
    'router',
    1,
    'Server Room',
    [-14, 0.98, -7.9],
    managementVlans,
  )
  const core = add(
    'core',
    'Core Managed Switch',
    'core-switch',
    1,
    'Server Room',
    [-10.3, 0.85, -7.9],
    managementVlans,
  )
  const internet = add(
    'internet',
    'Internet / ISP',
    'internet',
    0,
    'External network',
    [-28, 2.2, 13],
    [],
  )
  connect(router, internet, 'wan', [])
  connect(router, core, 'trunk', campusVlanIds)

  const aps: Device[] = []
  const clients: Device[] = []
  for (const floor of floors) {
    const n = floor.id
    const sw = add(
      'switch-' + n,
      'Floor ' + n + ' Access Switch',
      'access-switch',
      n,
      floor.rooms[0],
      [-11.5, 0.45, -4.1],
      managementVlans,
    )
    connect(core, sw, 'trunk', campusVlanIds)
    for (let i = 0; i < 2; i++) {
      const number = (n - 1) * 2 + i + 1
      const ap = add(
        'ap-' + number,
        'Access Point ' + number,
        'access-point',
        n,
        floor.rooms[i === 0 ? 0 : 2],
        [i === 0 ? -9.5 : 10, 2.65, -0.2],
        [99, 10, 20, 30, 40, 60],
      )
      aps.push(ap)
      connect(sw, ap, 'trunk', ap.vlans)
    }
    for (let i = 0; i < floor.desktop; i++) {
      const lab = n === 2
      const secondLab = lab && i >= 12
      const room = lab ? Number(secondLab) : 2
      const offset = secondLab ? i - 12 : i
      const x = (lab ? (secondLab ? -4.9 : -15.9) : 7.4) + (offset % 4) * 2.25
      const z = -9.4 + Math.floor(offset / 4) * 2.35
      const vlan = n === 3 && i === 0 ? 20 : floor.wiredVlan
      const name = campus.vlans.find((v) => v.id === vlan)?.name ?? 'Campus'
      const desktop = add(
        'pc-' + n + '-' + (i + 1),
        name + ' PC ' + n + '.' + (i + 1),
        'desktop',
        n,
        floor.rooms[room],
        [x, 1.28, z],
        [vlan],
      )
      connect(sw, desktop, 'access', [vlan])
    }
    for (let i = 0; i < floor.laptop + floor.mobile; i++) {
      const laptop = i < floor.laptop
      const index = laptop ? i : i - floor.laptop
      const kind = laptop ? 'Laptop' : 'Phone'
      const net = campus.wireless.find((w) => w.vlan === floor.wirelessVlan)!
      const x = laptop ? -14.5 + (index % 4) * 3.55 : 1 + (index % 5) * 3.2
      const z = laptop ? 5.35 + Math.floor(index / 4) * 3.05 : 4.4 + Math.floor(index / 5) * 2.5
      const client = add(
        (laptop ? 'laptop-' : 'phone-') + n + '-' + (index + 1),
        net.ssid.slice(3) + ' ' + kind + ' ' + n + '.' + (index + 1),
        laptop ? 'laptop' : 'smartphone',
        n,
        floor.rooms[laptop ? 3 : 4],
        [x, laptop ? 1.16 : 0.82, z],
        [net.vlan],
        net.ssid,
        net.bands.includes(5) ? 5 : net.bands[0],
      )
      clients.push(client)
    }
    for (let i = 0; i < floor.printer; i++) {
      const printer = add(
        'printer-' + n + '-' + (i + 1),
        'Floor ' + n + ' Printer',
        'printer',
        n,
        floor.rooms[4],
        [14 - i, 0.65, 8.6],
        [60],
      )
      connect(sw, printer, 'access', [60])
    }
    if (n === 1) {
      for (const [i, label] of ['Academic Server', 'Campus Services Server'].entries()) {
        const server = add(
          'server-' + (i + 1),
          label,
          'server',
          1,
          floor.rooms[0],
          [-14 + i * 3.3, 1.35, -9.8],
          [50],
        )
        connect(sw, server, 'access', [50])
      }
    }
  }
  for (const client of clients) {
    const association = associate(client, aps, campus.wireless, rf)
    if (association) connect(association.ap, client, 'wireless', [association.vlan])
  }
  return { devices, links, vlans: campus.vlans, wireless: campus.wireless, routerId: router.id }
}
