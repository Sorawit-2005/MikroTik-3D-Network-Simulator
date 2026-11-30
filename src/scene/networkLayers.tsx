import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
  type Group,
} from 'three'
import { hopColor } from '../simulation/flow'
import { hopDuration, isFlowFocused, useSimulator, visibleSceneFloor } from '../stores/simulator'
import type { Device, NetworkLink, PacketHop, Topology, Vec3 } from '../types/network'
import { getElevation, showFloor } from './building'
import { worldPosition } from './deviceModels'

function cablePoints(a: Device, b: Device, link: NetworkLink, exploded: boolean): Vec3[] {
  const p = worldPosition(a, exploded),
    q = worldPosition(b, exploded)
  if (link.kind === 'wireless') {
    return Array.from({ length: 17 }, (_, index): Vec3 => {
      const t = index / 16
      return [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t + Math.sin(t * Math.PI) * 1.35,
        p[2] + (q[2] - p[2]) * t,
      ]
    })
  }
  if (link.kind === 'trunk' && a.floor !== b.floor) {
    const offset = ((a.floor === 1 ? b.floor : a.floor) - 1) * 0.42
    const x = -19.2 + offset
    return [p, [x, p[1], p[2]], [x, p[1], -3.65], [x, q[1], -3.65], [x, q[1], q[2]], q]
  }
  if (link.kind === 'wan') {
    const gateway = a.type === 'internet' ? q : p
    const target = a.type === 'internet' ? p : q
    const route: Vec3[] = [gateway, [-19.45, 1.15, gateway[2]], [-23.1, 1.2, target[2]], target]
    return a.type === 'internet' ? route.reverse() : route
  }
  const tray = getElevation(a.floor, exploded) + 0.22
  return [p, [p[0], tray, p[2]], [q[0], tray, p[2]], [q[0], tray, q[2]], q]
}

export function Links({ topology }: { topology: Topology }) {
  const { exploded, hideUpper, vlan } = useSimulator((s) => s.scene)
  const floor = useSimulator(visibleSceneFloor)
  const focus = useSimulator(isFlowFocused)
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
        !showFloor(a.floor, floor, hideUpper) ||
        !showFloor(b.floor, floor, hideUpper)
      )
        continue
      const linked = !vlan || link.vlans.includes(vlan)
      if (link.kind === 'wireless' && !vlan) continue
      const color = new Color(
        a.status === 'offline' || b.status === 'offline' || !link.enabled
          ? '#a04459'
          : !linked
            ? '#4a5864'
            : vlan
              ? (topology.vlans.find(({ id }) => id === vlan)?.color ?? '#52788c')
              : link.kind === 'access'
                ? '#5e7784'
                : '#6298b1',
      )
      const points = cablePoints(a, b, link, exploded)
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
  }, [topology, exploded, floor, hideUpper, vlan])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial vertexColors transparent opacity={focus ? 0.085 : 0.51} />
    </lineSegments>
  )
}

const up = new Vector3(0, 1, 0)

interface MotionPath {
  points: Vec3[]
  vectors: Vector3[]
  lengths: number[]
  total: number
}

function motionPath(points: Vec3[]): MotionPath {
  const vectors = points.map((point) => new Vector3(...point))
  const lengths = vectors.slice(1).map((point, i) => point.distanceTo(vectors[i]))
  return { points, vectors, lengths, total: lengths.reduce((sum, next) => sum + next, 0) }
}

function pointAlong(path: MotionPath, progress: number, out: Vector3) {
  let remaining = progress * path.total
  for (const [i, length] of path.lengths.entries()) {
    if (remaining <= length && length > 0)
      return out.copy(path.vectors[i]).lerp(path.vectors[i + 1], remaining / length)
    remaining -= length
  }
  return out.copy(path.vectors.at(-1)!)
}

interface TraceStep {
  hop: PacketHop
  device: Device
  from?: Device
  link?: NetworkLink
  path: MotionPath
  color: string
  arrow?: { point: Vector3; direction: Quaternion }
}

export function Packets({
  topology,
  packetPosition,
}: {
  topology: Topology
  packetPosition: RefObject<Vector3 | null>
}) {
  const { result, hopIndex, scene, playback } = useSimulator()
  const floor = useSimulator(visibleSceneFloor)
  const marker = useRef<Group>(null)
  const scratch = useMemo(() => new Vector3(), [])
  const heading = useMemo(() => new Vector3(), [])
  const trace = useMemo(() => {
    const devices = new Map(topology.devices.map((device) => [device.id, device]))
    const links = new Map(topology.links.map((link) => [link.id, link]))
    const passes = new Map<string, number>()
    return (
      result?.hops.map((hop): TraceStep | undefined => {
        const device = devices.get(hop.device)
        if (!device) return
        const from = hop.from ? devices.get(hop.from) : undefined
        const link = hop.link ? links.get(hop.link) : undefined
        const points =
          from && link
            ? cablePoints(from, device, link, scene.exploded)
            : [worldPosition(device, scene.exploded)]
        if (link) {
          const pass = passes.get(link.id) ?? 0
          passes.set(link.id, pass + 1)
          if (pass) {
            for (const point of points.slice(1, -1)) {
              point[0] += 0.25 * pass
              point[2] -= 0.24 * pass
            }
          }
        }
        const path = motionPath(points)
        const point = pointAlong(path, 0.56, new Vector3())
        const vector = pointAlong(path, 0.61, new Vector3()).sub(point)
        const arrow =
          vector.lengthSq() > 0.001
            ? { point, direction: new Quaternion().setFromUnitVectors(up, vector.normalize()) }
            : undefined
        return { hop, device, from, link, path, color: hopColor(hop, topology), arrow }
      }) ?? []
    )
  }, [result, scene.exploded, topology])
  const isVisible = (device: Device) => showFloor(device.floor, floor, scene.hideUpper)
  const current = trace[hopIndex]

  useFrame(({ clock }) => {
    if (!marker.current || !current) {
      packetPosition.current = null
      return
    }
    const state = useSimulator.getState()
    const elapsed =
      state.elapsed +
      (state.playback === 'playing' ? (performance.now() - state.hopStart) * state.speed : 0)
    const progress = Math.max(0, Math.min(1, elapsed / hopDuration))
    pointAlong(current.path, progress, scratch)
    if (current.path.total > 0) {
      pointAlong(current.path, progress > 0.97 ? progress - 0.03 : progress + 0.03, heading)
      heading
        .sub(scratch)
        .normalize()
        .multiplyScalar(progress > 0.97 ? -1 : 1)
      if (heading.lengthSq() > 0) marker.current.quaternion.setFromUnitVectors(up, heading)
    } else marker.current.quaternion.identity()
    marker.current.position.copy(scratch)
    packetPosition.current = scratch
    marker.current.scale.setScalar(
      1 + Math.sin(clock.elapsedTime * 8) * (state.playback === 'playing' ? 0.19 : 0.05),
    )
  })

  if (!current || playback === 'idle' || playback === 'stopped') return null
  return (
    <>
      {trace.map((step, index) => {
        if (!step?.from || !isVisible(step.from) || !isVisible(step.device)) return null
        const travelled = index <= hopIndex
        const hot = index === hopIndex
        return (
          <group key={index}>
            <Line
              points={step.path.points}
              color={step.color}
              lineWidth={hot ? 8.7 : 5.2}
              transparent
              opacity={hot ? 0.21 : 0.085}
              depthTest={false}
              depthWrite={false}
              renderOrder={4}
            />
            <Line
              points={step.path.points}
              color={step.color}
              lineWidth={hot ? 3.6 : travelled ? 2.55 : 1.65}
              transparent
              opacity={hot ? 1 : travelled ? 0.87 : 0.45}
              depthTest={false}
              depthWrite={false}
              renderOrder={5}
              dashed={step.link?.kind === 'wireless' || !travelled}
              dashSize={0.75}
              gapSize={0.34}
            />
            {step.arrow && travelled && (
              <mesh position={step.arrow.point} quaternion={step.arrow.direction} renderOrder={6}>
                <coneGeometry args={[0.22, 0.6, 12]} />
                <meshBasicMaterial
                  color={step.color}
                  transparent
                  opacity={hot ? 0.94 : 0.77}
                  depthTest={false}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            )}
          </group>
        )
      })}
      {isVisible(current.device) && (!current.from || isVisible(current.from)) && (
        <group ref={marker} position={current.path.points[0]}>
          <mesh renderOrder={9}>
            <sphereGeometry args={[0.3, 18, 12]} />
            <meshBasicMaterial
              color={current.hop.action === 'drop' ? '#ff7790' : '#ecffff'}
              depthTest={false}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh renderOrder={8}>
            <sphereGeometry args={[0.64, 18, 12]} />
            <meshBasicMaterial
              color={current.color}
              transparent
              opacity={0.53}
              depthTest={false}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          {current.path.points.length > 1 && (
            <mesh position-y={0.57} renderOrder={8}>
              <coneGeometry args={[0.25, 0.54, 12]} />
              <meshBasicMaterial
                color={current.color}
                depthTest={false}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          )}
          {(current.hop.action === 'drop' ||
            current.hop.action === 'deliver' ||
            current.link?.kind === 'wireless') && (
            <mesh rotation-x={Math.PI / 2} renderOrder={7}>
              <torusGeometry args={[1.07, 0.055, 8, 40]} />
              <meshBasicMaterial
                color={current.color}
                transparent
                opacity={0.88}
                depthTest={false}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      )}
    </>
  )
}
