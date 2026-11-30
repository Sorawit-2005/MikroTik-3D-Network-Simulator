import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowDownUp,
  ArrowDownLeft,
  Box,
  ChevronDown,
  CircleDot,
  Cpu,
  FlaskConical,
  Globe2,
  Hash,
  Grid2X2,
  Layers3,
  Maximize,
  Minimize,
  Monitor,
  Network,
  Radio,
  RotateCcw,
  ScanLine,
  Send,
  Smartphone,
  Settings2,
  Shield,
  TimerReset,
  Wifi,
  type LucideIcon,
} from 'lucide-react'
import { CampusView } from '../components/CampusView'
import { Inspector } from '../components/Inspector'
import { EventLogs, SimulationLab } from '../components/SimulationLab'
import { focusComposer, IconButton, scrollToCampus } from '../components/ui'
import { vlanNames } from '../simulation/flow'
import { vlanScenarios } from '../simulation/scenarios'
import {
  hopDuration,
  isFlowFocused,
  useSimulator,
  type DisplayMode,
  type View,
} from '../stores/simulator'

const TrafficChart = lazy(() => import('../components/TrafficChart'))

const navigation: {
  id: View
  title: string
  icon: LucideIcon
  section: 'workspace' | 'simulation'
}[] = [
  { id: 'overview', title: 'Overview', icon: Grid2X2, section: 'workspace' },
  { id: 'building', title: '3D building', icon: Box, section: 'workspace' },
  { id: 'topology', title: 'Topology', icon: Network, section: 'workspace' },
  { id: 'vlan', title: 'VLANs', icon: Layers3, section: 'workspace' },
  { id: 'wlan', title: 'Wireless', icon: Wifi, section: 'workspace' },
  { id: 'addresses', title: 'IP directory', icon: Hash, section: 'workspace' },
  { id: 'firewall', title: 'Firewall', icon: Shield, section: 'simulation' },
  { id: 'traffic', title: 'Traffic', icon: Activity, section: 'simulation' },
  { id: 'lab', title: 'Packet lab', icon: FlaskConical, section: 'simulation' },
  { id: 'settings', title: 'Settings', icon: Settings2, section: 'simulation' },
]

const modes: { id: DisplayMode; label: string; thai: string; icon: LucideIcon }[] = [
  { id: 'interactive', label: 'Interactive', thai: 'ทดลองส่งแพ็กเก็ตด้วยตัวเอง', icon: ScanLine },
  { id: 'auto', label: 'Auto exhibition', thai: 'เล่นเดโมและหมุนอาคารอัตโนมัติ', icon: TimerReset },
  { id: 'presentation', label: 'Presentation', thai: 'นำเสนอแบบเต็มจอ', icon: Monitor },
]

function Metrics() {
  const topology = useSimulator((s) => s.topology)
  const counts = useSimulator((s) => s.counts)
  const devices = topology.devices.filter((device) => device.type !== 'internet')
  const online = devices.filter((device) => device.status === 'online').length
  const wireless = devices.filter(
    (device) => device.ssid && device.connectedDevices.length && device.status !== 'offline',
  ).length
  const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
  const metrics = [
    {
      title: 'Network devices',
      value: devices.length,
      icon: Cpu,
      color: 'cyan',
      detail: online + ' online · ' + (devices.length - online) + ' offline',
    },
    {
      title: 'Active VLANs',
      value: topology.vlans.filter(({ id }) =>
        topology.links.some(({ vlans, enabled }) => enabled && vlans.includes(id)),
      ).length,
      icon: Layers3,
      color: 'purple',
      detail: 'Campus-wide segmentation',
    },
    {
      title: 'Access points',
      value: devices.filter((d) => d.type === 'access-point').length,
      icon: Radio,
      color: 'blue',
      detail: wireless + ' connected clients',
    },
    {
      title: 'Simulated packets',
      value: total,
      icon: ArrowDownUp,
      color: 'green',
      detail: counts.delivered + ' delivered · ' + counts.blocked + ' blocked',
    },
  ]
  return (
    <section className="metrics" aria-label="Campus network metrics">
      {metrics.map(({ title, value, icon: Icon, color, detail }) => (
        <article className="metric" key={title}>
          <div className="metric-top">
            <span>{title}</span>
            <span className={'metric-icon ' + color}>
              <Icon size={17} />
            </span>
          </div>
          <strong>{value}</strong>
          <p>{detail}</p>
        </article>
      ))}
    </section>
  )
}

function usePlayback() {
  const mode = useSimulator((s) => s.mode)
  const autoAdvance = useSimulator((s) => s.autoAdvance)
  const playback = useSimulator((s) => s.playback),
    index = useSimulator((s) => s.hopIndex)
  const start = useSimulator((s) => s.hopStart),
    elapsed = useSimulator((s) => s.elapsed)
  const speed = useSimulator((s) => s.speed)
  const result = useSimulator((s) => s.result)
  useEffect(() => {
    if (playback !== 'playing') return
    const remaining = Math.max(0, (hopDuration - elapsed) / speed - (performance.now() - start))
    const timer = window.setTimeout(() => useSimulator.getState().next(), remaining)
    return () => window.clearTimeout(timer)
  }, [playback, index, start, elapsed, speed])

  useEffect(() => {
    if (mode !== 'auto' || !autoAdvance || (playback !== 'complete' && playback !== 'idle')) return
    const hasReturn =
      result?.status === 'delivered' &&
      !result.establishedReply &&
      [result.request.source, result.request.destination].includes('internet')
    const timer = window.setTimeout(
      () => (hasReturn ? useSimulator.getState().respond() : useSimulator.getState().runAuto()),
      playback === 'idle' ? 450 : hasReturn ? 1600 : 3400,
    )
    return () => window.clearTimeout(timer)
  }, [autoAdvance, mode, playback, result])
}

function AutoNotice({ takeControl }: { takeControl: () => void }) {
  const { playback, autoAdvance, result, topology } = useSimulator()
  const from = topology.devices.find(({ id }) => id === result?.request.source)
  const to = topology.devices.find(({ id }) => id === result?.request.destination)
  return (
    <div className="exhibition-notice">
      <Activity size={15} />
      <div className="auto-caption">
        <strong>
          {playback === 'stopped'
            ? 'หยุดการสาธิตแล้ว'
            : !autoAdvance
              ? 'พักการสาธิตชั่วคราว'
              : 'สุ่มคู่ทดลองอัตโนมัติ'}
        </strong>
        {from && to && (
          <span>
            {from.name} → {to.name}
          </span>
        )}
      </div>
      <button className="secondary" onClick={takeControl}>
        Take control
      </button>
    </div>
  )
}

export function App() {
  usePlayback()
  const view = useSimulator((s) => s.view),
    setView = useSimulator((s) => s.setView),
    mode = useSimulator((s) => s.mode)
  const setMode = useSimulator((s) => s.setMode),
    reset = useSimulator((s) => s.reset)
  const focus = useSimulator(isFlowFocused)
  const vlan = useSimulator((s) => s.scene.vlan)
  const setVlan = useSimulator((s) => s.setVlan)
  const [full, setFull] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const app = useRef<HTMLDivElement>(null)
  const fullscreenAttempt = useRef(0)
  useEffect(() => {
    const changed = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])
  async function toggleFullscreen(enable = !document.fullscreenElement) {
    const attempt = ++fullscreenAttempt.current
    try {
      if (enable && !document.fullscreenElement) await app.current?.requestFullscreen()
      else if (!enable && document.fullscreenElement) await document.exitFullscreen()
      if (attempt === fullscreenAttempt.current) setFullscreenError(false)
    } catch {
      if (attempt === fullscreenAttempt.current) setFullscreenError(true)
    }
  }
  function activateMode(id: DisplayMode) {
    const previous = useSimulator.getState().mode
    if (id === previous) return
    fullscreenAttempt.current++
    setFullscreenError(false)
    setMode(id)
    app.current?.scrollTo?.({ top: 0 })
    window.scrollTo({ top: 0 })
    if (id === 'auto') {
      useSimulator
        .getState()
        .setScene({ floor: 0, coverage: false, vlan: 0, ipLabels: false, flowFocus: true })
      useSimulator.getState().setCamera('iso')
      useSimulator.getState().runAuto()
    }
    if (id === 'presentation') void toggleFullscreen(true)
    else if (previous === 'presentation' && document.fullscreenElement) void toggleFullscreen(false)
  }
  function startWalkthrough(id: string) {
    navigate('building')
    useSimulator.getState().runDemo(id)
    scrollToCampus()
  }
  function navigate(id: View) {
    if (useSimulator.getState().mode !== 'interactive') activateMode('interactive')
    setView(id)
    setMobileNav(false)
    if (
      id === 'lab' ||
      id === 'traffic' ||
      (window.innerWidth <= 740 &&
        ['addresses', 'vlan', 'wlan', 'firewall', 'settings'].includes(id))
    ) {
      window.setTimeout(
        () =>
          document
            .getElementById(
              id === 'lab'
                ? 'simulation-lab'
                : id === 'traffic'
                  ? 'traffic-view'
                  : 'campus-information',
            )
            ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
        50,
      )
    } else if (id === 'topology') scrollToCampus()
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <div className={'app mode-' + mode + (focus ? ' flow-focused' : '')} ref={app}>
      <header className="app-header">
        <button
          className="brand"
          onClick={() => {
            activateMode('interactive')
            navigate('overview')
          }}
          aria-label="MikroTik 3D Network Simulator overview"
        >
          <span className="brand-icon">
            <Network size={23} strokeWidth={2.1} />
          </span>
          <span>
            <b>MikroTik</b>
            <small>3D NETWORK SIMULATOR</small>
          </span>
        </button>
        <div className="head-context">
          <span />
          University Open House
        </div>
        <div className="header-actions">
          <span className="simulation-badge">
            <i className="status-dot" />
            Simulation mode
          </span>
          <IconButton
            icon={RotateCcw}
            label="Reset simulation"
            onClick={() => {
              reset()
              setMobileNav(false)
              fullscreenAttempt.current++
              setFullscreenError(false)
              if (full) void toggleFullscreen(false)
            }}
          />
          <IconButton
            icon={full ? Minimize : Maximize}
            label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={() => void toggleFullscreen()}
          />
          <button
            className="mobile-toggle"
            onClick={() => setMobileNav(!mobileNav)}
            aria-expanded={mobileNav}
          >
            Menu <ChevronDown size={15} />
          </button>
        </div>
      </header>
      <div className="layout">
        <aside className={'sidebar' + (mobileNav ? ' mobile-open' : '')}>
          <nav aria-label="Dashboard navigation">
            {(['workspace', 'simulation'] as const).map((section) => (
              <div key={section} className="nav-section">
                <span>{section}</span>
                {navigation
                  .filter((entry) => entry.section === section)
                  .map(({ id, title, icon: Icon }) => (
                    <button
                      key={id}
                      title={title}
                      aria-current={view === id ? 'page' : undefined}
                      onClick={() => navigate(id)}
                      className={view === id ? 'chosen' : ''}
                    >
                      <Icon size={17} />
                      {title}
                    </button>
                  ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-status">
            <span className="local-icon">
              <CircleDot size={15} />
            </span>
            <div>
              <strong>Local simulator</strong>
              <span>Offline ready</span>
            </div>
          </div>
        </aside>
        <main className="dashboard">
          <div className="dashboard-heading">
            <div>
              <h1>
                Campus network <span>ห้องทดลองเครือข่าย</span>
              </h1>
              <p>ลองส่งข้อมูลจากคอมพิวเตอร์ แล้วดูว่า MikroTik พาข้อมูลไปถึงไหน</p>
            </div>
            <div className="segmented mode-controls" aria-label="Exhibition mode">
              {modes.map(({ id, label, thai, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => activateMode(id)}
                  className={mode === id ? 'chosen' : ''}
                  title={thai}
                  aria-pressed={mode === id}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>
          </div>
          {fullscreenError && (
            <div className="inline-warning" role="status">
              {mode === 'presentation'
                ? 'Browser fullscreen is unavailable. The presentation layout is active.'
                : 'Browser fullscreen is unavailable.'}
            </div>
          )}
          {mode === 'interactive' && (
            <section className="visitor-start" aria-label="Start an Open House demo">
              <button className="primary" onClick={() => startWalkthrough('internet')}>
                <Globe2 size={17} /> ลองออกอินเทอร์เน็ต
              </button>
              <button className="secondary" onClick={() => startWalkthrough('same-vlan')}>
                <Send size={16} /> ลองส่งในตึก
              </button>
              <button className="secondary" onClick={() => activateMode('auto')}>
                <TimerReset size={17} /> ดูเดโมอัตโนมัติ
              </button>
              <button className="text-action" onClick={() => navigate('lab')}>
                เลือกเครื่องเอง
              </button>
            </section>
          )}
          {mode === 'auto' && <AutoNotice takeControl={() => activateMode('interactive')} />}
          <div className="work-grid">
            <CampusView navigate={navigate} />
            <Inspector />
          </div>
          <SimulationLab
            shortcuts={
              mode === 'interactive' && (
                <div className="lab-shortcuts" aria-label="เครื่องมือทดลองเครือข่าย">
                  <button
                    className="secondary"
                    onClick={() => {
                      useSimulator.getState().compose('phone-2-1')
                      focusComposer()
                    }}
                  >
                    <Smartphone size={15} /> ลองส่งข้อความจากมือถือ
                  </button>
                  <button className="secondary" onClick={() => startWalkthrough('inbound')}>
                    <ArrowDownLeft size={15} /> ลองเข้าจากอินเทอร์เน็ต
                  </button>
                  <select
                    className="vlan-demo-picker"
                    aria-label="ดูการทำงาน VLAN"
                    value={vlan ? 'vlan-' + vlan : 'all'}
                    onChange={({ target }) => {
                      if (target.value === 'all') setVlan(0)
                      else startWalkthrough(target.value)
                    }}
                  >
                    <option value="all">ดูทุก VLAN</option>
                    {vlanScenarios.map(({ id, vlan }) => (
                      <option key={id} value={id}>
                        VLAN {vlan} · {vlanNames[vlan!]}
                      </option>
                    ))}
                  </select>
                  <button className="secondary" onClick={() => navigate('topology')}>
                    <Network size={15} /> ผังและไฟล์ VLAN
                  </button>
                </div>
              )
            }
          />
          <Metrics />
          <div id="traffic-view">
            {view === 'traffic' && (
              <Suspense fallback={null}>
                <TrafficChart />
              </Suspense>
            )}
            <EventLogs />
          </div>
          <footer className="page-footer">
            MikroTik 3D Network Simulator <span>University Open House · Offline simulation</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
