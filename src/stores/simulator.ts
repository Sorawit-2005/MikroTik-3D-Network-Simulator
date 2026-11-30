import { create } from 'zustand'
import { SimulationDataProvider } from '../providers/SimulationDataProvider'
import { simulate } from '../simulation/engine'
import { defaultPolicy, publishedHttps } from '../simulation/firewall'
import { allScenarios, scenarios } from '../simulation/scenarios'
import { defaultRf, type RfSettings } from '../simulation/wireless'
import type {
  BlockRule,
  NetworkPolicy,
  PacketRequest,
  PacketResult,
  PublishedService,
  Topology,
} from '../types/network'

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
type InspectorTab = 'device' | 'route' | 'mailbox'

const provider = new SimulationDataProvider()
const defaultScene = {
  floor: 0,
  exploded: true,
  walls: true,
  opacity: 0.7,
  roomLabels: false,
  deviceLabels: true,
  ipLabels: false,
  building: true,
  followPacket: false,
  flowFocus: true,
  furniture: true,
  links: true,
  coverage: false,
  hideUpper: true,
  vlan: 0,
  ap: '',
}
export const initialRequest = { ...scenarios[0].request }
export const hopDuration = 1080
const initialDiagram = { vlan: 0, floor: 0, device: 'router' }

function diagramFor(topology: Topology, vlan: number, floor = 0, preferred?: string) {
  const members = topology.devices.filter(
    (d) => (!vlan || d.vlans.includes(vlan)) && (!floor || d.floor === floor),
  )
  const device =
    members.find((d) => d.id === preferred) ??
    members.find((d) =>
      ['desktop', 'laptop', 'smartphone', 'server', 'printer'].includes(d.type),
    ) ??
    members[0]
  return { vlan, floor, device: device?.id ?? '' }
}

interface Simulator {
  view: View
  mode: DisplayMode
  autoAdvance: boolean
  scene: typeof defaultScene
  diagram: typeof initialDiagram
  camera: CameraView
  cameraRevision: number
  cameraDevice: string
  selected: string
  inspector: InspectorTab
  recorded: boolean
  rf: RfSettings
  offline: string[]
  restricted: boolean
  topology: Topology
  request: PacketRequest
  replyTo: PacketResult | null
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
  setIpLabels(visible: boolean, singleFloor?: boolean): void
  setVlan(vlan: number): void
  setDiagramFloor(floor: number): void
  prepareReply(packet: PacketResult): void
  compose(source: string): void
  send(request: PacketRequest): void
  setCamera(camera: CameraView, device?: string): void
  select(id: string): void
  setInspector(inspector: InspectorTab): void
  setRf(patch: Partial<RfSettings>): void
  toggleFailure(id: string): void
  toggleRestriction(): void
  setRequest(request: Partial<PacketRequest>): void
  run(scenarioId?: string, focusDemo?: boolean): void
  runDemo(scenarioId: string): void
  runAuto(): void
  setDemonstration(enabled: boolean): void
  addBlock(rule: Omit<BlockRule, 'id' | 'enabled'>): void
  toggleBlock(id: string): void
  removeBlock(id: string): void
  addPublished(service: Omit<PublishedService, 'id' | 'enabled'>): boolean
  togglePublished(id: string): void
  removePublished(id: string): void
  respond(): void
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

function clearMismatchedVlan(s: Simulator, vlan: number): Partial<Simulator> {
  return s.activeScenario.startsWith('vlan-') && s.activeScenario !== 'vlan-' + vlan
    ? { ...playbackDefaults, activeScenario: '', inspector: 'device' }
    : {}
}

function withPolicy(s: Simulator, policy: NetworkPolicy): Partial<Simulator> {
  return {
    topology: { ...s.topology, policy },
    ...playbackDefaults,
    activeScenario: '',
    inspector: 'device',
  }
}

function recordResult(s: Simulator, result: PacketResult): Partial<Simulator> {
  if (s.recorded) return {}
  return {
    recorded: true,
    history: [{ result, time: Date.now() }, ...s.history].slice(0, 50),
    counts: { ...s.counts, [result.status]: s.counts[result.status] + 1 },
  }
}

function demoView(s: Simulator, result: PacketResult, scenarioVlan?: number): Partial<Simulator> {
  const devices = new Map(s.topology.devices.map((device) => [device.id, device]))
  const origin = devices.get(result.request.source)
  const destination = devices.get(result.request.destination)
  const sourceFloor = origin?.floor
  const floor =
    sourceFloor &&
    sourceFloor === destination?.floor &&
    result.hops.every(({ device }) => devices.get(device)?.floor === sourceFloor)
      ? sourceFloor
      : 0
  const vlan =
    scenarioVlan ?? (result.hops.some((hop) => hop.vlan === s.scene.vlan) ? s.scene.vlan : 0)
  return {
    scene: { ...s.scene, floor, vlan, coverage: false, ipLabels: false, flowFocus: true },
    camera: 'iso',
    cameraDevice: '',
    cameraRevision: s.cameraRevision + 1,
  }
}

export const isFlowFocused = ({ scene, result, playback }: Simulator) =>
  scene.flowFocus &&
  !!result?.hops.length &&
  playback !== 'idle' &&
  playback !== 'stopped' &&
  !scene.coverage

export const isPacketFollowing = ({ scene, result, playback }: Simulator) =>
  scene.followPacket && !!result?.hops.length && playback !== 'stopped' && !scene.coverage

export const visibleSceneFloor = (s: Simulator) => (isPacketFollowing(s) ? 0 : s.scene.floor)

export const useSimulator = create<Simulator>((set, get) => ({
  view: 'overview',
  mode: 'interactive',
  autoAdvance: false,
  scene: { ...defaultScene },
  diagram: initialDiagram,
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
  replyTo: null,
  activeScenario: '',
  history: [],
  counts: { ...counts },
  speed: 1,
  ...playbackDefaults,
  setView: (view) =>
    set((s) =>
      view === 'topology'
        ? {
            view,
            scene: { ...s.scene, vlan: s.diagram.vlan },
            selected: s.diagram.device,
            inspector: 'device',
            ...clearMismatchedVlan(s, s.diagram.vlan),
          }
        : { view },
    ),
  setMode: (mode) => {
    if (get().mode === 'auto' && mode === 'interactive') get().pause()
    set({ mode, autoAdvance: mode === 'auto' })
  },
  setDemonstration: (enabled) =>
    set((s) =>
      withPolicy(s, {
        ...(s.topology.policy ?? defaultPolicy()),
        demonstration: enabled,
      }),
    ),
  addBlock: (rule) =>
    set((s) => {
      if (
        !s.topology.devices.some((d) => d.id === rule.device && d.type !== 'internet') ||
        (rule.peer &&
          (!s.topology.devices.some((d) => d.id === rule.peer) || rule.peer === rule.device))
      )
        return s
      const policy = s.topology.policy ?? defaultPolicy()
      return withPolicy(s, {
        ...policy,
        blocks: [...policy.blocks, { ...rule, id: crypto.randomUUID(), enabled: true }],
      })
    }),
  toggleBlock: (id) =>
    set((s) => {
      const policy = s.topology.policy ?? defaultPolicy()
      return withPolicy(s, {
        ...policy,
        blocks: policy.blocks.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
      })
    }),
  removeBlock: (id) =>
    set((s) => {
      const policy = s.topology.policy ?? defaultPolicy()
      return withPolicy(s, { ...policy, blocks: policy.blocks.filter((r) => r.id !== id) })
    }),
  addPublished: (service) => {
    const s = get(),
      policy = s.topology.policy ?? defaultPolicy()
    if (
      !s.topology.devices.some((d) => d.id === service.device && d.type !== 'internet') ||
      !['TCP', 'UDP'].includes(service.protocol) ||
      !Number.isInteger(service.port) ||
      service.port < 1 ||
      service.port > 65535 ||
      policy.published.some((r) => r.protocol === service.protocol && r.port === service.port)
    )
      return false
    set(
      withPolicy(s, {
        ...policy,
        published: [...policy.published, { ...service, id: crypto.randomUUID(), enabled: true }],
      }),
    )
    return true
  },
  togglePublished: (id) =>
    set((s) => {
      const policy = s.topology.policy ?? defaultPolicy()
      return withPolicy(s, {
        ...policy,
        published: policy.published.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
      })
    }),
  removePublished: (id) =>
    set((s) => {
      const policy = s.topology.policy ?? defaultPolicy()
      return withPolicy(s, { ...policy, published: policy.published.filter((r) => r.id !== id) })
    }),
  setScene: (patch) =>
    set((s) => ({
      scene: { ...s.scene, ...patch },
      cameraDevice: patch.floor === undefined ? s.cameraDevice : '',
    })),
  setIpLabels: (visible, singleFloor = false) => {
    const s = get()
    if (visible && singleFloor) {
      const floor =
        s.scene.floor || s.topology.devices.find((device) => device.id === s.selected)?.floor || 1
      s.setScene({ ipLabels: true, floor, hideUpper: true, flowFocus: false })
      s.setCamera('top')
    } else s.setScene(visible ? { ipLabels: true, flowFocus: false } : { ipLabels: false })
  },
  setVlan: (vlan) =>
    set((s) => {
      const diagram =
        vlan === s.diagram.vlan
          ? s.diagram
          : diagramFor(s.topology, vlan, 0, vlan ? undefined : s.selected)
      return {
        diagram,
        ...(s.view === 'topology'
          ? { selected: diagram.device, inspector: 'device' as const }
          : {}),
        scene: { ...s.scene, vlan, ...(vlan ? {} : { floor: 0, ipLabels: false }) },
        ...(vlan ? {} : { camera: 'iso', cameraDevice: '', cameraRevision: s.cameraRevision + 1 }),
        ...clearMismatchedVlan(s, vlan),
      }
    }),
  setDiagramFloor: (floor) =>
    set((s) => {
      const diagram = diagramFor(s.topology, s.diagram.vlan, floor, s.selected)
      return { diagram, selected: diagram.device, inspector: 'device' }
    }),
  setCamera: (camera, cameraDevice = '') =>
    set((s) => ({
      camera,
      cameraDevice,
      cameraRevision: s.cameraRevision + 1,
      scene: { ...s.scene, followPacket: false },
    })),
  select: (selected) =>
    set((s) => {
      const device = s.topology.devices.find((d) => d.id === selected)
      if (!device) return s
      if (s.view !== 'topology') return { selected, inspector: 'device' }
      const vlan =
        !s.diagram.vlan || device.vlans.includes(s.diagram.vlan)
          ? s.diagram.vlan
          : (device.vlans[0] ?? 0)
      const floor = vlan && s.diagram.floor ? device.floor : 0
      return {
        selected,
        inspector: 'device',
        diagram: { vlan, floor, device: selected },
        scene: { ...s.scene, vlan },
        ...clearMismatchedVlan(s, vlan),
      }
    }),
  setInspector: (inspector) => set({ inspector }),
  setRf: (patch) =>
    set((s) => {
      const rf = { ...s.rf, ...patch }
      return {
        rf,
        topology: {
          ...provider.getTopology(rf, s.offline, s.restricted),
          policy: s.topology.policy,
        },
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
        topology: {
          ...provider.getTopology(s.rf, offline, s.restricted),
          policy: s.topology.policy,
        },
        ...playbackDefaults,
      }
    }),
  toggleRestriction: () =>
    set((s) => ({
      restricted: !s.restricted,
      topology: {
        ...provider.getTopology(s.rf, s.offline, !s.restricted),
        policy: s.topology.policy,
      },
      ...playbackDefaults,
    })),
  setRequest: (patch) =>
    set((s) => ({
      ...playbackDefaults,
      request: { ...s.request, ...patch },
      replyTo: ['source', 'destination', 'port', 'protocol'].some((key) => key in patch)
        ? null
        : s.replyTo,
      activeScenario: '',
      inspector: 'device',
    })),
  compose: (source) => {
    const s = get()
    const device = s.topology.devices.find((d) => d.id === source)
    if (!device) return
    const wan = device.type === 'internet'
    const peers = s.topology.devices.filter(
      (d) => d.id !== source && d.vlans[0] === device.vlans[0],
    )
    const destination = wan
      ? publishedHttps.device
      : (peers.find((d) => d.status !== 'offline') ?? peers[0])?.id
    if (!destination) return
    s.setMode('interactive')
    s.setRequest({
      source,
      destination,
      protocol: wan ? 'TCP' : 'UDP',
      port: wan ? publishedHttps.port : 5000,
      bytes: 64,
      payload: '',
    })
    s.setView('lab')
  },
  prepareReply: (packet) =>
    set((s) => {
      if (packet.status !== 'delivered' || !s.history.some(({ result }) => result === packet))
        return s
      return {
        ...playbackDefaults,
        view: 'lab',
        mode: 'interactive',
        autoAdvance: false,
        inspector: 'device',
        activeScenario: '',
        replyTo: packet,
        request: {
          source: packet.request.destination,
          destination: packet.request.source,
          protocol: packet.request.protocol,
          port: packet.request.port,
          bytes: packet.request.bytes,
        },
      }
    }),
  send: (request) => {
    const state = get()
    state.setRequest({ payload: undefined, port: undefined, ...request })
    state.setView('building')
    state.run(undefined, true)
  },
  respond: () => {
    const s = get()
    if (
      s.playback !== 'complete' ||
      s.result?.status !== 'delivered' ||
      s.result.establishedReply ||
      ![s.result.request.source, s.result.request.destination].includes('internet')
    )
      return
    const earlier = s.result
    set({
      request: {
        ...earlier.request,
        source: earlier.request.destination,
        destination: earlier.request.source,
        payload:
          'คำตอบจาก ' + s.topology.devices.find((d) => d.id === earlier.request.destination)?.name,
        bytes: 512,
      },
      replyTo: earlier,
    })
    get().run()
  },
  run: (scenarioId, focusDemo = false) =>
    set((s) => {
      const scenario = allScenarios.find(({ id }) => id === scenarioId)
      const request = scenario?.request ?? s.request
      const replyTo =
        !scenario && s.history.some(({ result }) => result === s.replyTo) ? s.replyTo : null
      const result = simulate(s.topology, request, replyTo)
      const focus = focusDemo ? demoView(s, result, scenario?.vlan) : {}
      return {
        ...focus,
        ...(scenario?.vlan && scenario.vlan !== s.diagram.vlan
          ? { diagram: diagramFor(s.topology, scenario.vlan) }
          : {}),
        request,
        replyTo,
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
  runDemo: (scenarioId) => get().run(scenarioId, true),
  runAuto: () => {
    const { mode, topology, request, setRequest, run } = get()
    if (mode !== 'auto' || topology.devices.length < 2) return
    const pick = (devices: Topology['devices']) =>
      devices[Math.floor(Math.random() * devices.length)]
    const from = pick(topology.devices)
    const peers = topology.devices.filter(({ id }) => id !== from.id)
    const nextPeers =
      from.id === request.source && peers.length > 1
        ? peers.filter(({ id }) => id !== request.destination)
        : peers
    const to = pick(nextPeers)
    setRequest({
      source: from.id,
      destination: to.id,
      protocol: 'TCP',
      port: 443,
      bytes: 1024,
      payload: undefined,
    })
    run()
  },
  pause: () =>
    set((s) =>
      s.playback === 'playing'
        ? {
            playback: 'paused',
            autoAdvance: false,
            elapsed: s.elapsed + (performance.now() - s.hopStart) * s.speed,
          }
        : s.autoAdvance
          ? { autoAdvance: false }
          : s,
    ),
  play: () => {
    const { result, playback } = get()
    if (playback === 'playing') return
    if (!result?.hops.length) {
      if (get().mode === 'auto') {
        set({ autoAdvance: true })
        get().runAuto()
      }
      return
    }
    if (playback === 'complete' || playback === 'idle' || playback === 'stopped') get().replay()
    else
      set((state) => ({
        playback: 'playing',
        autoAdvance: state.mode === 'auto',
        hopStart: performance.now(),
      }))
  },
  next: (step = false) =>
    set((s) => {
      if (!s.result || !s.result.hops.length || s.playback === 'complete') return s
      const last = s.result.hops.length - 1
      if (s.hopIndex >= last || (step && s.hopIndex + 1 === last)) {
        return {
          hopIndex: last,
          playback: 'complete',
          autoAdvance: !step && s.autoAdvance,
          elapsed: hopDuration,
          ...recordResult(s, s.result),
        }
      }
      return {
        hopIndex: s.hopIndex + 1,
        elapsed: step ? hopDuration : 0,
        hopStart: performance.now(),
        playback: step ? 'paused' : 'playing',
        autoAdvance: !step && s.autoAdvance,
      }
    }),
  replay: () =>
    set((s) =>
      s.result?.hops.length
        ? {
            playback: 'playing',
            autoAdvance: s.mode === 'auto',
            hopIndex: 0,
            hopStart: performance.now(),
            elapsed: 0,
          }
        : s,
    ),
  stop: () =>
    set((s) =>
      s.result ? { playback: 'stopped', autoAdvance: false, hopIndex: 0, elapsed: 0 } : s,
    ),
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
      diagram: initialDiagram,
      request: { ...initialRequest },
      replyTo: null,
      activeScenario: '',
      history: [],
      counts: { ...counts },
      view: 'overview',
      mode: 'interactive',
      autoAdvance: false,
      camera: 'iso',
      cameraDevice: '',
      cameraRevision: s.cameraRevision + 1,
      speed: 1,
    })),
}))
