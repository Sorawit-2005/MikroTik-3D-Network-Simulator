import { useMemo } from 'react'
import { Line } from '@react-three/drei'
import type { Device, Topology, Vec3 } from '../types/network'
import { isFlowFocused, useSimulator } from '../stores/simulator'
import { getElevation, showFloor } from './building'
import { Ball, Blocks, type Block } from './geometry'
import { SceneLabel } from './SceneLabel'
import { AddressLabels, type AddressLabel } from './AddressLabels'

export function worldPosition(device: Device, exploded: boolean): Vec3 {
  return [
    device.position[0],
    device.position[1] + getElevation(device.floor, exploded),
    device.position[2],
  ]
}

function sceneName(device: Device) {
  switch (device.type) {
    case 'router':
      return 'MIKROTIK ROUTER'
    case 'core-switch':
      return 'CORE SWITCH'
    case 'access-switch':
      return 'SW-F' + device.floor
    case 'access-point':
      return 'AP ' + device.id.split('-')[1]
    case 'internet':
      return 'INTERNET'
    default:
      return device.name
  }
}

function isInfrastructure(device: Device) {
  return ['router', 'core-switch', 'access-switch', 'access-point', 'internet'].includes(
    device.type,
  )
}

function deviceColor(device: Device, topology: Topology, filter: number) {
  if (device.status === 'offline') return '#f16e87'
  if (filter && !device.vlans.includes(filter)) return '#8193a0'
  return topology.vlans.find(({ id }) => id === (filter || device.vlans[0]))?.color ?? '#83dff5'
}

export function Devices({ devices, topology }: { devices: Device[]; topology: Topology }) {
  const select = useSimulator((s) => s.select)
  const focus = useSimulator(isFlowFocused)
  const selected = useSimulator((s) => s.selected)
  const panel = useSimulator((s) => s.inspector)
  const { exploded, vlan, deviceLabels, ipLabels, floor } = useSimulator((s) => s.scene)
  const result = useSimulator((s) => s.result)
  const hopIndex = useSimulator((s) => s.hopIndex)
  const playback = useSimulator((s) => s.playback)
  const active = playback === 'stopped' ? undefined : result?.hops[hopIndex]
  const focused = active && panel === 'route' ? '' : selected
  const routeSource = active ? result?.request.source : undefined
  const routeTarget = active ? result?.request.destination : undefined
  const model = useMemo(() => {
    const blocks: Block[] = [],
      round: Block[] = []
    for (const d of devices) {
      const [x, y, z] = worldPosition(d, exploded)
      const color = deviceColor(d, topology, vlan)
      const muted = !!vlan && !d.vlans.includes(vlan)
      const metal = muted ? '#60707c' : '#3b4d59'
      const plastic = muted ? '#697c86' : '#283e4d'
      const add = (at: Vec3, size: Vec3, color: string) =>
        blocks.push({ at, size, color, device: d.id })
      const disk = (at: Vec3, size: Vec3, color: string) =>
        round.push({ at, size, color, device: d.id })

      switch (d.type) {
        case 'internet':
          break
        case 'router':
        case 'core-switch':
        case 'access-switch': {
          const router = d.type === 'router'
          const core = d.type === 'core-switch'
          const width = router ? 2.65 : core ? 2.35 : 1.76
          const depth = router ? 1.17 : 0.92
          const face = z + depth / 2
          add([x, y, z], [width, router ? 0.46 : 0.28, depth], router ? '#627781' : metal)
          add([x, y + (router ? 0.203 : 0.132), z], [width * 0.92, 0.047, depth * 0.96], '#8093a0')
          add([x, y, face], [width * 0.94, router ? 0.3 : 0.23, 0.07], '#253847')
          add(
            [x + width * 0.34, y + 0.025, face + 0.041],
            [0.21, 0.109, 0.024],
            router ? '#63b4d1' : '#4c6474',
          )
          for (const side of [-1, 1]) {
            add([x + side * (width / 2 - 0.06), y - 0.025, face], [0.09, 0.32, 0.14], '#86939a')
          }
          const ports = router ? 8 : core ? 12 : 8
          const pitch = router ? 0.178 : core ? 0.123 : 0.116
          for (let i = 0; i < ports; i++) {
            const px = x - width * 0.38 + i * pitch
            add([px, y - 0.016, face + 0.042], [pitch * 0.76, 0.103, 0.027], '#111d29')
            add(
              [px, y + 0.057, face + 0.06],
              [pitch * 0.55, 0.021, 0.014],
              i % 4 === 0 ? '#eac079' : color,
            )
          }
          if (router) {
            for (let i = 0; i < 6; i++)
              add([x - 0.78 + i * 0.13, y + 0.235, z - 0.27], [0.058, 0.017, 0.35], '#3b4e59')
          }
          break
        }
        case 'access-point':
          disk([x, y, z], [0.98, 0.18, 0.98], '#d7e2df')
          disk([x, y + 0.093, z], [0.88, 0.08, 0.88], '#edf2ed')
          disk([x, y + 0.14, z], [0.31, 0.023, 0.31], color)
          disk([x, y + 0.153, z], [0.23, 0.02, 0.23], '#f3f5e9')
          break
        case 'desktop':
          add([x, y + 0.06, z - 0.17], [0.98, 0.58, 0.095], plastic)
          add([x, y + 0.07, z - 0.115], [0.89, 0.47, 0.028], '#38576a')
          add([x, y + 0.292, z - 0.091], [0.87, 0.046, 0.012], color)
          add([x + 0.29, y + 0.106, z - 0.091], [0.2, 0.22, 0.013], '#608da0')
          add([x - 0.2, y + 0.146, z - 0.092], [0.35, 0.04, 0.015], '#b0c3c7')
          add([x, y - 0.273, z - 0.16], [0.25, 0.249, 0.19], plastic)
          add([x, y - 0.262, z + 0.25], [0.63, 0.044, 0.22], '#334b5a')
          for (let i = 0; i < 3; i++)
            add([x, y - 0.232, z + 0.185 + 0.065 * i], [0.55, 0.016, 0.034], '#748691')
          add([x + 0.44, y - 0.254, z + 0.21], [0.1, 0.06, 0.16], '#405764')
          add(
            [x + 0.64, 0.37 + getElevation(d.floor, exploded), z - 0.2],
            [0.29, 0.64, 0.52],
            metal,
          )
          break
        case 'laptop':
          add([x, y - 0.124, z], [0.72, 0.058, 0.47], '#9aa7ad')
          add([x, y - 0.09, z - 0.03], [0.56, 0.017, 0.24], metal)
          add([x, y - 0.085, z + 0.144], [0.21, 0.013, 0.094], '#bac5cb')
          add([x, y + 0.075, z - 0.229], [0.72, 0.37, 0.055], plastic)
          add([x, y + 0.085, z - 0.196], [0.65, 0.29, 0.017], '#476b81')
          add([x, y + 0.217, z - 0.185], [0.64, 0.035, 0.009], color)
          break
        case 'smartphone':
          add([x, y, z], [0.23, 0.43, 0.067], '#252e38')
          add([x, y + 0.015, z + 0.039], [0.19, 0.359, 0.015], '#657a98')
          add([x, y + 0.166, z + 0.051], [0.17, 0.045, 0.009], color)
          break
        case 'printer':
          add([x, y, z], [1.03, 0.43, 0.78], '#bec8ca')
          add([x, y + 0.226, z - 0.05], [0.8, 0.067, 0.57], '#e5e6dc')
          add([x, y - 0.012, z + 0.4], [0.7, 0.13, 0.042], '#5a6a77')
          add([x, y + 0.015, z + 0.46], [0.48, 0.031, 0.14], '#e7e6d9')
          add([x + 0.28, y + 0.18, z + 0.33], [0.17, 0.078, 0.037], color)
          break
        case 'server':
          add([x, y, z], [0.98, 0.43, 0.83], '#2c3a46')
          add([x, y + 0.19, z], [0.94, 0.039, 0.8], '#687b86')
          for (let i = 0; i < 4; i++) {
            add([x - 0.29 + i * 0.19, y + 0.012, z + 0.422], [0.15, 0.22, 0.044], '#637887')
            add([x - 0.29 + i * 0.19, y + 0.073, z + 0.45], [0.065, 0.028, 0.02], color)
          }
          break
      }
    }
    return { blocks, round }
  }, [devices, exploded, topology, vlan])

  const addresses = useMemo(() => {
    const labels: AddressLabel[] = []
    for (const device of devices) {
      const current = [routeSource, routeTarget, active?.device].includes(device.id)
      const featured = device.id === focused || current
      if (!device.ip || (!ipLabels && !featured)) continue
      const [x, y, z] = worldPosition(device, exploded)
      const height = device.type === 'internet' ? 1.41 : device.type === 'router' ? 0.82 : 0.62
      labels.push({
        id: device.id,
        at: [x, y + height, z],
        featured,
        text: featured ? sceneName(device) + '\n' + device.ip : device.ip,
        color: deviceColor(device, topology, vlan),
      })
    }
    return labels.sort((a, b) => Number(b.featured) - Number(a.featured))
  }, [
    active?.device,
    devices,
    exploded,
    focused,
    ipLabels,
    routeSource,
    routeTarget,
    topology,
    vlan,
  ])
  const addressed = useMemo(() => new Set(addresses.map(({ id }) => id)), [addresses])

  return (
    <>
      <Blocks blocks={model.blocks} emission={0.012} onSelect={select} />
      <Blocks blocks={model.round} shape="round" emission={0.023} onSelect={select} />
      {devices
        .filter((d) => d.type === 'internet')
        .map((d) => (
          <group key={d.id} position={worldPosition(d, exploded)}>
            <mesh
              onClick={(event) => {
                event.stopPropagation()
                select(d.id)
              }}
            >
              <icosahedronGeometry args={[1.02, 2]} />
              <meshBasicMaterial color="#9ee6fb" wireframe transparent opacity={0.64} />
            </mesh>
            <Ball at={[0, 0, 0]} size={0.28} color="#a4edff" />
          </group>
        ))}
      <AddressLabels entries={addresses} />
      {devices.map((device) => {
        if (
          focus ||
          !deviceLabels ||
          addressed.has(device.id) ||
          !isInfrastructure(device) ||
          (device.type === 'access-point' && !floor)
        )
          return null
        const [x, y, z] = worldPosition(device, exploded)
        const height = device.type === 'internet' ? 1.41 : device.type === 'router' ? 0.82 : 0.62
        return (
          <SceneLabel
            key={device.id}
            at={[x, y + height, z]}
            kind="device"
            text={sceneName(device)}
            color={deviceColor(device, topology, vlan)}
          />
        )
      })}
      {devices
        .filter(({ id }) => id === selected)
        .map((device) => {
          const [x, y, z] = worldPosition(device, exploded)
          const radius = device.type === 'router' ? 1.47 : 1.02
          const points: Vec3[] = Array.from({ length: 33 }, (_, i) => {
            const a = (i / 32) * Math.PI * 2
            return [x + radius * Math.cos(a), y - 0.2, z + radius * Math.sin(a)]
          })
          return (
            <Line
              key={device.id}
              points={points}
              color="#82e5f5"
              lineWidth={1.8}
              transparent
              opacity={0.9}
            />
          )
        })}
    </>
  )
}

export function visibleDevices(topology: Topology, floor: number, hideUpper: boolean) {
  return topology.devices.filter((device) => showFloor(device.floor, floor, hideUpper))
}
