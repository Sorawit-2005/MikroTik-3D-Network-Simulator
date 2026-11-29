import { create } from 'zustand'
import { SimulationDataProvider } from '../providers/SimulationDataProvider'
import { simulate } from '../simulation/engine'
import { scenarios } from '../simulation/scenarios'
import { defaultRf, type RfSettings } from '../simulation/wireless'
import type { PacketRequest, PacketResult, Topology } from '../types/network'

export type View =
  | 'overview'
  | 'building'
  | 'topology'
  | 'vlan'
  | 'wlan'
  | 'firewall'
  | 'traffic'
  | 'lab'
  | 'settings'
  | 'addresses'
export type CameraView = 'iso' | 'top' | 'front'
export type DisplayMode = 'interactive' | 'auto' | 'presentation'
export type Playback = 'idle' | 'playing' | 'paused' | 'stopped' | 'complete'

const provider = new SimulationDataProvider()
const defaultScene = {
  floor: 0,
  exploded: true,
  walls: true,
  opacity: 0.7,
  roomLabels: false,
  deviceLabels: true,
  ipLabels: false,
  furniture: true,
  links: true,
  coverage: false,
  hideUpper: true,
  vlan: 0,
  ap: '',
}
export const initialRequest = { ...scenarios[0].request }
export const hopDuration = 1080

interface Simulator {
  view: View
  mode: DisplayMode
  scene: typeof defaultScene
  camera: CameraView
  cameraRevision: number
  cameraDevice: string
  selected: string
  inspector: 'device' | 'route'
  recorded: boolean
  rf: RfSettings
  offline: string[]
  restricted: boolean
  topology: Topology
  request: PacketRequest
  activeScenario: string
  result: PacketResult | null
  history: { result: PacketResult; time: number }[]
  counts: Record<PacketResult['status'], number>
  playback: Playback
  hopIndex: number
  hopStart: number
  elapsed: number
  speed: number
  setView(view: View): void
  setMode(mode: DisplayMode): void
  setScene(scene: Partial<typeof defaultScene>): void
  setCamera(camera: CameraView, device?: string): void
  select(id: string): void
  setInspector(inspector: 'device' | 'route'): void
  setRf(patch: Partial<RfSettings>): void
  toggleFailure(id: string): void
  toggleRestriction(): void
  setRequest(request: Partial<PacketRequest>): void
  run(scenarioId?: string): void
  play(): void
  pause(): void
  next(step?: boolean): void
  replay(): void
  stop(): void
  setSpeed(speed: number): void
  reset(): void
}

const playbackDefaults = {
  result: null,
  playback: 'idle' as const,
  hopIndex: 0,
  hopStart: 0,
  elapsed: 0,
  recorded: false,
}
const counts = { delivered: 0, blocked: 0, unreachable: 0, invalid: 0 }
const selection = 'router'

function recordResult(s: Simulator, result: PacketResult): Partial<Simulator> {
  if (s.recorded) return {}
  return {
    recorded: true,
    history: [{ result, time: Date.now() }, ...s.history].slice(0, 50),
    counts: { ...s.counts, [result.status]: s.counts[result.status] + 1 },
  }
}

export const useSimulator = create<Simulator>((set, get) => ({
  view: 'overview',
  mode: 'interactive',
  scene: { ...defaultScene },
  camera: 'iso',
  cameraRevision: 0,
  cameraDevice: '',
  selected: selection,
  inspector: 'device',
  rf: { ...defaultRf },
  offline: [],
  restricted: false,
  topology: provider.getTopology(),
  request: { ...initialRequest },
  activeScenario: '',
  history: [],
  counts: { ...counts },
  speed: 1,
  ...playbackDefaults,
  setView: (view) => set({ view }),
  setMode: (mode) => {
    if (get().mode === 'auto' && mode === 'interactive') get().pause()
    set({ mode })
  },
  setScene: (patch) =>
    set((s) => ({
      scene: { ...s.scene, ...patch },
      cameraDevice: patch.floor === undefined ? s.cameraDevice : '',
    })),
  setCamera: (camera, cameraDevice = '') =>
    set((s) => ({ camera, cameraDevice, cameraRevision: s.cameraRevision + 1 })),
  select: (selected) => set({ selected, inspector: 'device' }),
  setInspector: (inspector) => set({ inspector }),
  setRf: (patch) =>
    set((s) => {
      const rf = { ...s.rf, ...patch }
      return {
        rf,
        topology: provider.getTopology(rf, s.offline, s.restricted),
        ...playbackDefaults,
      }
    }),
  toggleFailure: (id) =>
    set((s) => {
      const offline = s.offline.includes(id)
        ? s.offline.filter((entry) => entry !== id)
        : [...s.offline, id]
      return {
        offline,
        topology: provider.getTopology(s.rf, offline, s.restricted),
        ...playbackDefaults,
      }
    }),
  toggleRestriction: () =>
    set((s) => ({
      restricted: !s.restricted,
      topology: provider.getTopology(s.rf, s.offline, !s.restricted),
      ...playbackDefaults,
    })),
  setRequest: (patch) => set((s) => ({ request: { ...s.request, ...patch }, activeScenario: '' })),
  run: (scenarioId) =>
    set((s) => {
      const scenario = scenarios.find(({ id }) => id === scenarioId)
      const request = scenario?.request ?? s.request
      const result = simulate(s.topology, request)
      return {
        request,
        activeScenario: scenario?.id ?? '',
        result,
        hopIndex: 0,
        hopStart: performance.now(),
        elapsed: 0,
        playback: result.hops.length ? 'playing' : 'complete',
        inspector: 'route',
        recorded: false,
        ...(result.hops.length ? {} : recordResult({ ...s, recorded: false }, result)),
      }
    }),
  pause: () =>
    set((s) =>
      s.playback === 'playing'
        ? { playback: 'paused', elapsed: s.elapsed + (performance.now() - s.hopStart) * s.speed }
        : s,
    ),
  play: () => {
    const { result, playback } = get()
    if (!result || playback === 'playing') return
    if (playback === 'complete' || playback === 'idle' || playback === 'stopped') get().replay()
    else set({ playback: 'playing', hopStart: performance.now() })
  },
  next: (step = false) =>
    set((s) => {
      if (!s.result || !s.result.hops.length || s.playback === 'complete') return s
      const last = s.result.hops.length - 1
      if (s.hopIndex >= last || (step && s.hopIndex + 1 === last)) {
        return {
          hopIndex: last,
          playback: 'complete',
          elapsed: hopDuration,
          ...recordResult(s, s.result),
        }
      }
      return {
        hopIndex: s.hopIndex + 1,
        elapsed: step ? hopDuration : 0,
        hopStart: performance.now(),
        playback: step ? 'paused' : 'playing',
      }
    }),
  replay: () =>
    set((s) =>
      s.result?.hops.length
        ? { playback: 'playing', hopIndex: 0, hopStart: performance.now(), elapsed: 0 }
        : s,
    ),
  stop: () =>
    set((s) => (s.result?.hops.length ? { playback: 'stopped', hopIndex: 0, elapsed: 0 } : s)),
  setSpeed: (speed) =>
    set((s) => ({
      speed,
      elapsed:
        s.playback === 'playing'
          ? s.elapsed + (performance.now() - s.hopStart) * s.speed
          : s.elapsed,
      hopStart: performance.now(),
    })),
  reset: () =>
    set((s) => ({
      ...playbackDefaults,
      offline: [],
      restricted: false,
      rf: { ...defaultRf },
      topology: provider.getTopology(),
      selected: selection,
      inspector: 'device',
      scene: { ...defaultScene },
      request: { ...initialRequest },
      activeScenario: '',
      history: [],
      counts: { ...counts },
      view: 'overview',
      mode: 'interactive',
      camera: 'iso',
      cameraDevice: '',
      cameraRevision: s.cameraRevision + 1,
      speed: 1,
    })),
}))
