import campus from '../config/campus.json'
import { partitions } from '../config/floorplan'
import type { Device, Vec3, WirelessNetwork } from '../types/network'

export interface RfSettings {
  band: number
  power: number
  wallLoss: number
  floorLoss: number
}

export const defaultRf: RfSettings = { band: 5, power: 20, wallLoss: 6, floorLoss: 15 }

export function referencePathLoss(band: number) {
  return 20 * Math.log10((4 * Math.PI * band * 1e9) / 299_792_458)
}

export function estimateRssi(distance: number, rf: RfSettings, walls = 0, floors = 0, gain = 0) {
  return (
    rf.power +
    gain -
    referencePathLoss(rf.band) -
    30 * Math.log10(Math.max(1, distance)) -
    walls * rf.wallLoss -
    floors * rf.floorLoss
  )
}

export function wallCount(a: Vec3, b: Vec3) {
  let count = 0
  for (const wall of partitions) {
    const normal = wall.axis === 'x' ? 0 : 2
    const along = normal === 0 ? 2 : 0
    if ((a[normal] - wall.at) * (b[normal] - wall.at) >= 0) continue
    const t = (wall.at - a[normal]) / (b[normal] - a[normal])
    const intersection = a[along] + (b[along] - a[along]) * t
    if (intersection > wall.from && intersection < wall.to) count++
  }
  return count
}

export function signalAt(ap: Device, point: Vec3, floor: number, rf: RfSettings) {
  const distance = Math.hypot(
    ap.position[0] - point[0],
    (ap.floor - floor) * campus.building.floorHeight + ap.position[1] - point[1],
    ap.position[2] - point[2],
  )
  return estimateRssi(distance, rf, wallCount(ap.position, point), Math.abs(ap.floor - floor))
}

export function associate(
  client: Device,
  accessPoints: Device[],
  networks: WirelessNetwork[],
  rf: RfSettings,
) {
  const network = networks.find((item) => item.ssid === client.ssid)
  if (!network || client.band === undefined || !network.bands.includes(client.band))
    return undefined
  return accessPoints
    .filter((ap) => ap.status !== 'offline' && ap.vlans.includes(network.vlan))
    .map((ap) => ({
      ap,
      vlan: network.vlan,
      rssi: signalAt(ap, client.position, client.floor, { ...rf, band: client.band! }),
    }))
    .filter(({ rssi }) => rssi >= -89)
    .sort((a, b) => b.rssi - a.rssi || a.ap.id.localeCompare(b.ap.id))[0]
}
