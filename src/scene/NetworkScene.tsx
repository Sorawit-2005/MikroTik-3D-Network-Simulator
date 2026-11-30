import {
  Component,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Grid, OrbitControls } from '@react-three/drei'
import { Vector3 } from 'three'
import { TriangleAlert } from 'lucide-react'
import { floors } from '../config/topology'
import {
  isFlowFocused,
  isPacketFollowing,
  useSimulator,
  visibleSceneFloor,
} from '../stores/simulator'
import { Floor, getElevation, showFloor } from './building'
import { Devices, visibleDevices, worldPosition } from './deviceModels'
import { Links, Packets } from './networkLayers'
import { Coverage } from './Coverage'
import { GroundPlaza } from './GroundPlaza'

type CameraPose = { destination: Vector3; center: Vector3 }

function Camera({ packetPosition }: { packetPosition: RefObject<Vector3 | null> }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const path = useRef<CameraPose>(null)
  const beforeFollow = useRef<CameraPose>(null)
  const zooming = useRef(false)
  const offset = useMemo(() => new Vector3(), [])
  const [manualRevision, setManualRevision] = useState<number>()
  const first = useRef(true)
  const cam = useThree((state) => state.camera)
  const aspect = useThree((state) => state.size.width / state.size.height)
  const mode = useSimulator((s) => s.mode)
  const autoAdvance = useSimulator((s) => s.autoAdvance)
  const revision = useSimulator((s) => s.cameraRevision)
  const view = useSimulator((s) => s.camera)
  const following = useSimulator(isPacketFollowing)
  const focused = useSimulator((s) => s.topology.devices.find(({ id }) => id === s.cameraDevice))
  const { floor, exploded, coverage } = useSimulator((s) => s.scene)
  useLayoutEffect(() => {
    if (!controls.current) return
    const center = focused
      ? new Vector3(...worldPosition(focused, exploded))
      : new Vector3(
          view === 'top' ? 0 : -1.7,
          floor ? getElevation(floor, exploded) + 0.2 : exploded ? 7.4 : 5.2,
          0,
        )
    const widthFactor = Math.max(1, 1.28 / aspect)
    const offset =
      view === 'top'
        ? new Vector3(0, floor ? 55 : 73, 0.95)
        : view === 'front'
          ? new Vector3(0.01, floor ? 5 : 8, floor ? 49 : 61)
          : focused
            ? new Vector3(15, 15, 17)
            : floor
              ? new Vector3(32, 31, 31)
              : new Vector3(50, 42, 56)
    const destination = center.clone().add(offset.multiplyScalar(widthFactor))
    if (first.current) {
      first.current = false
      cam.position.copy(destination)
      controls.current.target.copy(center)
      controls.current.update()
    } else path.current = { destination, center }
  }, [aspect, cam, exploded, floor, focused, revision, view])

  useEffect(() => {
    const zoom = (event: Event) => {
      if (!controls.current) return
      path.current = null
      const target = controls.current.target
      const offset = cam.position.clone().sub(target)
      offset.setLength(
        Math.min(210, Math.max(6, offset.length() * (event as CustomEvent<number>).detail)),
      )
      setManualRevision(revision)
      zooming.current = false
      cam.position.copy(target).add(offset)
      controls.current.update()
    }
    window.addEventListener('campus-zoom', zoom)
    return () => window.removeEventListener('campus-zoom', zoom)
  }, [cam, revision])

  useFrame((_, delta) => {
    const orbit = controls.current
    if (!orbit) return
    const decay = 1 - Math.exp(-delta * 7)
    if (following && packetPosition.current) {
      if (!beforeFollow.current) {
        beforeFollow.current = { destination: cam.position.clone(), center: orbit.target.clone() }
        zooming.current = true
      }
      path.current = null
      offset.copy(cam.position).sub(orbit.target)
      if (zooming.current) {
        const distance = offset.length()
        const close = 20 * Math.max(1, 0.9 / aspect)
        offset.setLength(distance + (Math.min(distance, close) - distance) * decay)
        if (distance <= close + 0.2) zooming.current = false
      }
      orbit.target.lerp(packetPosition.current, decay)
      cam.position.copy(orbit.target).add(offset)
      orbit.update()
      return
    }
    if (!following && beforeFollow.current) {
      path.current ??= beforeFollow.current
      beforeFollow.current = null
    }
    if (!path.current) return
    cam.position.lerp(path.current.destination, decay)
    orbit.target.lerp(path.current.center, decay)
    orbit.update()
    if (cam.position.distanceToSquared(path.current.destination) < 0.002) path.current = null
  })
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.1}
      enableRotate
      enablePan
      enableZoom
      minDistance={6}
      maxDistance={210}
      maxPolarAngle={Math.PI * 0.515}
      autoRotate={
        mode === 'auto' &&
        view === 'iso' &&
        !coverage &&
        autoAdvance &&
        !following &&
        manualRevision !== revision
      }
      autoRotateSpeed={0.65}
      onStart={() => {
        path.current = null
        zooming.current = false
        setManualRevision(revision)
      }}
    />
  )
}

function World() {
  const topology = useSimulator((s) => s.topology)
  const scene = useSimulator((s) => s.scene)
  const floor = useSimulator(visibleSceneFloor)
  const packetPosition = useRef<Vector3>(null)
  const focus = useSimulator(isFlowFocused)
  const light = focus ? 0.22 : 1
  const visible = useMemo(
    () => visibleDevices(topology, floor, scene.hideUpper),
    [topology, floor, scene.hideUpper],
  )
  const byFloor = useMemo(
    () => new Map(floors.map(({ id }) => [id, topology.devices.filter((d) => d.floor === id)])),
    [topology],
  )
  return (
    <>
      <color attach="background" args={[focus ? '#07131e' : '#111f2c']} />
      <fog attach="fog" args={[focus ? '#07131e' : '#111f2c', 92, 165]} />
      <ambientLight intensity={0.85 * light} color="#e4f0ff" />
      <hemisphereLight args={['#dbeeff', '#5e666a', 1.65 * light]} />
      <directionalLight position={[13, 32, 21]} intensity={2.3 * light} color="#fff1dc" />
      <directionalLight position={[-21, 10, -25]} intensity={0.85 * light} color="#8fcbf0" />
      <Grid
        position={[0, -1.27, 0]}
        args={[115, 115]}
        infiniteGrid
        cellSize={2}
        sectionSize={10}
        cellThickness={0.55}
        sectionThickness={0.85}
        cellColor={focus ? '#142837' : '#284158'}
        sectionColor={focus ? '#233847' : '#3a5b76'}
        fadeDistance={100}
        fadeStrength={1.4}
      />
      {scene.building && floor === 0 && <GroundPlaza />}
      {scene.building &&
        floors
          .filter(({ id }) => showFloor(id, floor, scene.hideUpper))
          .map(({ id }) => <Floor key={id} id={id} devices={byFloor.get(id)!} />)}
      <Devices devices={visible} topology={topology} />
      {scene.links && <Links topology={topology} />}
      {scene.coverage && <Coverage topology={topology} />}
      <Packets topology={topology} packetPosition={packetPosition} />
      <Camera packetPosition={packetPosition} />
    </>
  )
}

function WebGlMessage() {
  return (
    <div className="scene-fallback" role="status">
      <TriangleAlert size={28} />
      <strong>3D rendering is unavailable</strong>
      <span>
        Enable WebGL 2 in your browser. The topology and packet simulator are still available.
      </span>
    </div>
  )
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <WebGlMessage /> : this.props.children
  }
}

export default function NetworkScene() {
  return (
    <SceneBoundary>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 34, near: 0.6, far: 230, position: [41, 45, 47] }}
        fallback={<WebGlMessage />}
      >
        <World />
      </Canvas>
    </SceneBoundary>
  )
}
