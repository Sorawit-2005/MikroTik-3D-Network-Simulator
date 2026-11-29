import { useMemo } from 'react'
import { Line } from '@react-three/drei'
import type { Device, Topology, Vec3 } from '../types/network'
import { useSimulator } from '../stores/simulator'
import { getElevation, showFloor } from './building'
import { Ball, Blocks, type Block } from './geometry'
import { SceneLabel } from './SceneLabel'

export function worldPosition(device: Device, exploded: boolean): Vec3 {
  return [
    device.position[0],
    device.position[1] + getElevation(device.floor, exploded),
    device.position[2],
  ]
}

export function Devices({ devices, topology }: { devices: Device[]; topology: Topology }) {
  const select = useSimulator((s) => s.select)
  const selected = useSimulator((s) => s.selected)
  const scene = useSimulator((s) => s.scene)
  const model = useMemo(() => {
    const parts: Block[] = []
    const labels: { device: Device; at: Vec3; color: string }[] = []
    for (const device of devices) {
      const [x, y, z] = worldPosition(device, scene.exploded)
      const vlan = topology.vlans.find(({ id }) => id === (scene.vlan || device.vlans[0]))
      const off = device.status === 'offline'
      const muted = scene.vlan !== 0 && !device.vlans.includes(scene.vlan)
      const color = off ? '#ec596b' : muted ? '#526175' : (vlan?.color ?? '#62ccef')
      const skin = muted ? '#3e4c5d' : '#223b4d'
      const add = (at: Vec3, size: Vec3, color: string) =>
        parts.push({ at, size, color, device: device.id })
      switch (device.type) {
        case 'internet':
          break
        case 'router':
        case 'core-switch':
        case 'access-switch':
          add([x, y, z], [device.type === 'access-switch' ? 1.72 : 2.25, 0.3, 0.94], '#193347')
          add([x, y - 0.075, z + 0.48], [1.53, 0.11, 0.045], color)
          for (let i = 0; i < 7; i++)
            add([x - 0.63 + i * 0.21, y + 0.065, z + 0.48], [0.12, 0.08, 0.07], '#7aa3b7')
          if (device.type !== 'core-switch')
            labels.push({ device, color, at: [x, y + 0.63, z + 0.3] })
          break
        case 'access-point':
          add([x, y, z], [0.94, 0.2, 0.79], '#c4d6db')
          add([x, y + 0.11, z], [0.57, 0.045, 0.52], color)
          add([x, y - 0.91, z], [0.065, 1.56, 0.065], '#7092a0')
          break
        case 'desktop':
          add([x, y, z - 0.17], [0.91, 0.51, 0.12], skin)
          add([x, y + 0.025, z - 0.105], [0.78, 0.39, 0.02], color)
          add([x, y - 0.28, z - 0.16], [0.34, 0.21, 0.25], skin)
          add([x, y - 0.229, z + 0.27], [0.58, 0.045, 0.22], '#36566d')
          break
        case 'laptop':
          add([x, y - 0.08, z], [0.69, 0.07, 0.5], skin)
          add([x, y + 0.12, z - 0.2], [0.69, 0.38, 0.08], skin)
          add([x, y + 0.12, z - 0.151], [0.59, 0.29, 0.02], color)
          break
        case 'smartphone':
          add([x, y, z], [0.27, 0.43, 0.09], skin)
          add([x, y, z + 0.056], [0.2, 0.34, 0.02], color)
          break
        case 'printer':
          add([x, y, z], [0.91, 0.42, 0.7], '#a8bec7')
          add([x, y + 0.05, z + 0.36], [0.57, 0.074, 0.04], color)
          break
        case 'server':
          add([x, y, z], [0.97, 0.4, 0.79], skin)
          add([x, y + 0.01, z + 0.41], [0.74, 0.08, 0.04], color)
          break
      }
    }
    return { parts, labels }
  }, [devices, scene.exploded, scene.vlan, topology.vlans])

  return (
    <>
      <Blocks blocks={model.parts} emission={0.022} onSelect={select} />
      {devices
        .filter((d) => d.type === 'internet')
        .map((d) => (
          <group key={d.id} position={worldPosition(d, scene.exploded)}>
            <mesh
              onClick={(event) => {
                event.stopPropagation()
                select(d.id)
              }}
            >
              <icosahedronGeometry args={[0.84, 1]} />
              <meshBasicMaterial color="#73dcff" wireframe transparent opacity={0.66} />
            </mesh>
            <Ball at={[0, 0, 0]} size={0.2} color="#a4edff" />
            {scene.deviceLabels && <SceneLabel at={[0, 1.28, 0]} kind="device" text="INTERNET" />}
          </group>
        ))}
      {scene.deviceLabels &&
        model.labels.map(({ device, at, color }) => (
          <SceneLabel
            key={device.id}
            at={at}
            kind="device"
            color={color}
            text={device.type === 'router' ? 'CORE ROUTER' : 'SW-F' + device.floor}
          />
        ))}
      {devices
        .filter((device) => device.id === selected)
        .map((device) => {
          const [x, y, z] = worldPosition(device, scene.exploded)
          const points: Vec3[] = Array.from({ length: 33 }, (_, i) => {
            const a = (i / 32) * Math.PI * 2
            return [x + 1.15 * Math.cos(a), y - 0.15, z + 1.15 * Math.sin(a)]
          })
          return (
            <Line
              key={device.id}
              points={points}
              color="#5ae8fb"
              lineWidth={1.35}
              transparent
              opacity={0.92}
            />
          )
        })}
    </>
  )
}

export function visibleDevices(topology: Topology, floor: number, hideUpper: boolean) {
  return topology.devices.filter((device) => showFloor(device.floor, floor, hideUpper))
}
