import { useLayoutEffect, useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Object3D,
  Vector3,
  type Group,
  type InstancedMesh,
} from 'three'
import { floors } from '../config/topology'
import { signalAt } from '../simulation/wireless'
import { hopDuration, useSimulator } from '../stores/simulator'
import type { Device, NetworkLink, Topology, Vec3 } from '../types/network'
import { getElevation, showFloor } from './building'
import { worldPosition } from './deviceModels'

function cablePoints(a: Device, b: Device, link: NetworkLink, exploded: boolean): Vec3[] {
  const p = worldPosition(a, exploded),
    q = worldPosition(b, exploded)
  if (link.kind === 'wireless') {
    return Array.from({ length: 13 }, (_, index): Vec3 => {
      const t = index / 12
      return [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t + Math.sin(t * Math.PI) * 1.75,
        p[2] + (q[2] - p[2]) * t,
      ]
    })
  }
  if (link.kind === 'trunk' && a.floor !== b.floor) {
    const offset = ((a.floor === 1 ? b.floor : a.floor) - 1) * 0.45
    const x = -17.2 + offset
    return [p, [x, p[1], p[2]], [x, p[1], -3.65], [x, q[1], -3.65], [x, q[1], q[2]], q]
  }
  return [
    p,
    [p[0], Math.min(p[1], q[1]) * 0.85, p[2]],
    [q[0], Math.min(p[1], q[1]) * 0.85, p[2]],
    [q[0], Math.min(p[1], q[1]) * 0.85, q[2]],
    q,
  ]
}

export function Links({ topology }: { topology: Topology }) {
  const scene = useSimulator((s) => s.scene)
  const geometry = useMemo(() => {
    const vertices: number[] = [],
      colors: number[] = []
    const devices = new Map(topology.devices.map((device) => [device.id, device]))
    for (const link of topology.links) {
      const a = devices.get(link.a),
        b = devices.get(link.b)
      if (
        !a ||
        !b ||
        !showFloor(a.floor, scene.floor, scene.hideUpper) ||
        !showFloor(b.floor, scene.floor, scene.hideUpper)
      )
        continue
      const linked = !scene.vlan || link.vlans.includes(scene.vlan)
      if (link.kind === 'wireless' && !scene.vlan) continue
      const color = new Color(
        a.status === 'offline' || b.status === 'offline' || !link.enabled
          ? '#a04459'
          : !linked
            ? '#364252'
            : scene.vlan
              ? topology.vlans.find(({ id }) => id === scene.vlan)!.color
              : link.kind === 'access'
                ? '#4c778b'
                : '#42bada',
      )
      const points = cablePoints(a, b, link, scene.exploded)
      for (let i = 1; i < points.length; i++) {
        if (link.kind === 'wireless' && i % 2 === 0) continue
        vertices.push(...points[i - 1], ...points[i])
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
      }
    }
    const result = new BufferGeometry()
    result.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    result.setAttribute('color', new Float32BufferAttribute(colors, 3))
    return result
  }, [topology, scene.exploded, scene.floor, scene.hideUpper, scene.vlan])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial vertexColors transparent opacity={0.67} />
    </lineSegments>
  )
}

function pointAlong(
  points: Vector3[],
  lengths: number[],
  total: number,
  progress: number,
  out: Vector3,
) {
  let remaining = progress * total
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] && lengths[i] > 0)
      return out.copy(points[i]).lerp(points[i + 1], remaining / lengths[i])
    remaining -= lengths[i]
  }
  return out.copy(points.at(-1)!)
}

export function Packets({ topology }: { topology: Topology }) {
  const { result, hopIndex, scene, playback } = useSimulator()
  const group = useRef<Group>(null)
  const scratch = useMemo(() => new Vector3(), [])
  const heading = useMemo(() => new Vector3(), [])
  const up = useMemo(() => new Vector3(0, 1, 0), [])
  const devices = useMemo(() => new Map(topology.devices.map((d) => [d.id, d])), [topology])
  const current = result?.hops[hopIndex]
  const color =
    current?.action === 'drop'
      ? '#ff496a'
      : (topology.vlans.find(({ id }) => id === current?.vlan)?.color ?? '#59e9fb')
  const path = useMemo(() => {
    if (!current) return []
    const end = devices.get(current.device),
      start = current.from ? devices.get(current.from) : undefined
    const link = topology.links.find((item) => item.id === current.link)
    return end && start && link
      ? cablePoints(start, end, link, scene.exploded)
      : end
        ? [worldPosition(end, scene.exploded)]
        : []
  }, [current, devices, topology.links, scene.exploded])
  const vectors = useMemo(() => path.map((point) => new Vector3(...point)), [path])
  const lengths = useMemo(
    () => vectors.slice(1).map((point, i) => point.distanceTo(vectors[i])),
    [vectors],
  )
  const total = lengths.reduce((distance, length) => distance + length, 0)
  useFrame(({ clock }) => {
    if (!group.current || !vectors.length) return
    const state = useSimulator.getState()
    const elapsed =
      state.elapsed +
      (state.playback === 'playing' ? (performance.now() - state.hopStart) * state.speed : 0)
    const progress = Math.max(0, Math.min(1, elapsed / hopDuration))
    pointAlong(vectors, lengths, total, progress, scratch)
    if (total > 0) {
      pointAlong(
        vectors,
        lengths,
        total,
        progress > 0.97 ? progress - 0.03 : progress + 0.03,
        heading,
      )
      heading
        .sub(scratch)
        .normalize()
        .multiplyScalar(progress > 0.97 ? -1 : 1)
      if (heading.lengthSq() > 0) group.current.quaternion.setFromUnitVectors(up, heading)
    } else group.current.quaternion.identity()
    group.current.position.copy(scratch)
    group.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 9) * 0.13)
  })
  if (!current || !path.length || playback === 'idle') return null
  const destination = devices.get(current.device)
  if (!destination || !showFloor(destination.floor, scene.floor, scene.hideUpper)) return null
  const wireless = topology.links.find((link) => link.id === current.link)?.kind === 'wireless'
  return (
    <>
      {path.length > 1 && (
        <Line
          points={path}
          color={color}
          lineWidth={2.45}
          transparent
          opacity={0.8}
          dashed={wireless}
          dashSize={0.55}
          gapSize={0.36}
        />
      )}
      <group ref={group} position={path[0]}>
        <mesh>
          <sphereGeometry args={[0.31, 18, 12]} />
          <meshBasicMaterial color={color} depthTest={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.48, 18, 12]} />
          <meshBasicMaterial color={color} transparent opacity={0.24} depthWrite={false} />
        </mesh>
        {path.length > 1 && (
          <mesh position-y={0.4}>
            <coneGeometry args={[0.26, 0.52, 12]} />
            <meshBasicMaterial color={color} depthTest={false} />
          </mesh>
        )}
        {current.action === 'drop' && (
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.98, 0.045, 8, 36]} />
            <meshBasicMaterial color="#ff496a" />
          </mesh>
        )}
        {wireless && (
          <mesh rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.75, 0.035, 8, 32]} />
            <meshBasicMaterial color={color} transparent opacity={0.5} />
          </mesh>
        )}
      </group>
    </>
  )
}

const heatColors = ['#3050d6', '#2697e0', '#2de0b6', '#8df37d', '#f4dd6b']

export function Coverage({ topology }: { topology: Topology }) {
  const scene = useSimulator((s) => s.scene)
  const rf = useSimulator((s) => s.rf)
  const samples = useMemo(() => {
    const aps = topology.devices.filter(
      (d) =>
        d.type === 'access-point' && d.status !== 'offline' && (!scene.ap || scene.ap === d.id),
    )
    return floors.flatMap(({ id }) => {
      if (!showFloor(id, scene.floor, scene.hideUpper)) return []
      const cells = []
      for (let x = -17; x <= 17; x += 1.4) {
        for (let z = -11; z <= 11; z += 1.4) {
          const rssi = Math.max(-110, ...aps.map((ap) => signalAt(ap, [x, 0.15, z], id, rf)))
          if (rssi < -94) continue
          const index = rssi >= -55 ? 4 : rssi >= -67 ? 3 : rssi >= -75 ? 2 : rssi >= -85 ? 1 : 0
          cells.push({
            x,
            y: getElevation(id, scene.exploded) + 0.115,
            z,
            color: heatColors[index],
          })
        }
      }
      return cells
    })
  }, [topology, scene.floor, scene.hideUpper, scene.exploded, scene.ap, rf])
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    if (!mesh.current) return
    const dummy = new Object3D()
    for (const [i, p] of samples.entries()) {
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.x = -Math.PI / 2
      dummy.updateMatrix()
      mesh.current.setMatrixAt(i, dummy.matrix)
      mesh.current.setColorAt(i, new Color(p.color))
    }
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [samples])
  if (!samples.length) return null
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, samples.length]}>
      <planeGeometry args={[1.4, 1.4]} />
      <meshBasicMaterial transparent opacity={0.5} depthWrite={false} />
    </instancedMesh>
  )
}
