import { useEffect, useRef } from 'react'
import {
  ArrowDown,
  ArrowRight,
  FastForward,
  Globe2,
  Hash,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react'
import {
  describeStep,
  deviceRole,
  flowIntros,
  hopColor,
  outcomeThai,
  vlanNames,
} from '../simulation/flow'
import { scenarios } from '../simulation/scenarios'
import { useSimulator } from '../stores/simulator'
import { IconButton } from './ui'

export function FlowControls() {
  const {
    mode,
    result,
    playback,
    activeScenario,
    run,
    pause,
    play,
    next,
    replay,
    stop,
    speed,
    setSpeed,
  } = useSimulator()
  const presentation = mode === 'presentation'
  const noun = presentation ? 'presentation' : 'flow'
  if (!result && !presentation) return null
  const canPlay = Boolean(result?.hops.length)
  return (
    <div
      className="flow-controls"
      aria-label={presentation ? 'Presentation controls' : 'Route playback'}
    >
      {presentation && (
        <select
          aria-label="Presentation scenario"
          value={activeScenario}
          onChange={({ target }) => run(target.value)}
        >
          <option value="" disabled>
            เลือกฉากสาธิต
          </option>
          {scenarios.map(({ id, title, thai }) => (
            <option key={id} value={id}>
              {title} · {thai}
            </option>
          ))}
        </select>
      )}
      <IconButton
        icon={playback === 'playing' ? Pause : Play}
        label={(playback === 'playing' ? 'Pause ' : 'Play ') + noun}
        disabled={!canPlay}
        onClick={playback === 'playing' ? pause : play}
      />
      <IconButton
        icon={FastForward}
        label={'Step ' + noun}
        disabled={!canPlay || playback === 'complete'}
        onClick={() => next(true)}
      />
      <IconButton icon={RotateCcw} label={'Replay ' + noun} disabled={!canPlay} onClick={replay} />
      <IconButton
        icon={Square}
        label={mode === 'auto' ? 'Stop demo' : 'Stop ' + noun}
        disabled={!canPlay || playback === 'stopped'}
        onClick={stop}
      />
      <select
        aria-label={presentation ? 'Presentation speed' : 'Flow speed'}
        value={speed}
        onChange={({ target }) => setSpeed(Number(target.value))}
      >
        {[0.5, 1, 1.5, 2].map((value) => (
          <option key={value} value={value}>
            {value}×
          </option>
        ))}
      </select>
    </div>
  )
}

export function VlanKey({ all = false }: { all?: boolean }) {
  const { result, topology } = useSimulator()
  const activeIds = new Set(result?.hops.map((hop) => hop.vlan))
  const vlans = topology.vlans.filter(({ id }) => all || activeIds.has(id))
  const wan = result?.hops.some(({ link }) =>
    topology.links.some((item) => item.id === link && item.kind === 'wan'),
  )
  if (!vlans.length && !wan) return null
  return (
    <div className="flow-vlans" aria-label="VLAN color legend">
      {vlans.map(({ id, color }) => (
        <span key={id} style={{ '--vlan': color } as React.CSSProperties}>
          <i aria-hidden="true" />
          VLAN {id} <b>{vlanNames[id]}</b>
        </span>
      ))}
      {wan && (
        <span style={{ '--vlan': '#a5eefc' } as React.CSSProperties}>
          <i aria-hidden="true" />
          WAN <b>ออกอินเทอร์เน็ต</b>
        </span>
      )}
    </div>
  )
}

export function FlowPanel() {
  const { result, topology, activeScenario, hopIndex, playback, select, setInspector, setScene } =
    useSimulator()
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const container = list.current
    const current = container?.querySelector<HTMLElement>('[aria-current="step"]')
    if (
      container &&
      current &&
      (current.offsetTop < container.scrollTop ||
        current.offsetTop + current.offsetHeight > container.scrollTop + container.clientHeight)
    ) {
      container.scrollTop = current.offsetTop - 6
    }
  }, [hopIndex])
  if (!result) return null
  const source = topology.devices.find(({ id }) => id === result.request.source)
  const destination = topology.devices.find(({ id }) => id === result.request.destination)
  const heading = flowIntros[activeScenario] ?? 'ติดตามเส้นทางข้อมูลจากเครื่องต้นทางไปยังปลายทาง'
  const isComplete = playback === 'complete'
  const caption = isComplete
    ? outcomeThai[result.status]
    : playback === 'stopped'
      ? 'หยุดการสาธิตแล้ว'
      : playback === 'paused'
        ? 'พักการส่งข้อมูล'
        : 'กำลังส่งข้อมูล'
  return (
    <div className="flow-story">
      <p className="flow-intro" lang="th">
        {heading}
      </p>
      <div className="flow-endpoints">
        {[source, destination].map((device, i) => (
          <div key={i} className="flow-endpoint">
            <small>{i ? 'ปลายทาง' : 'ต้นทาง'}</small>
            <strong>{deviceRole(device)}</strong>
            <code>{device?.ip ?? '—'}</code>
          </div>
        ))}
        <ArrowRight className="flow-endpoint-arrow" size={15} aria-hidden="true" />
      </div>
      <VlanKey />
      <div className={'flow-status ' + (isComplete ? result.status : 'pending')} role="status">
        <strong>{caption}</strong>
        {result.hops.length > 0 && playback !== 'stopped' && (
          <small>
            ขั้น {hopIndex + 1}/{result.hops.length}
          </small>
        )}
      </div>
      <ol className="flow-steps" ref={list} aria-label="ลำดับเส้นทางข้อมูล">
        {result.hops.map((hop, i) => {
          const device = topology.devices.find(({ id }) => id === hop.device)
          const link = topology.links.find(({ id }) => id === hop.link)
          const current = i === hopIndex && playback !== 'stopped'
          return (
            <li
              key={i}
              aria-current={current ? 'step' : undefined}
              className={i <= hopIndex && playback !== 'stopped' ? 'travelled' : ''}
              style={{ '--step-color': hopColor(hop, topology) } as React.CSSProperties}
            >
              <span className="flow-step-number">{i + 1}</span>
              <div>
                <strong>
                  {deviceRole(device)}{' '}
                  {device && device.floor > 0 && <small>ชั้น {device.floor}</small>}
                </strong>
                <span>
                  {playback === 'stopped' || i > hopIndex
                    ? 'รอถึงขั้นนี้'
                    : hop.action === 'deliver' && !isComplete
                      ? 'กำลังเข้าสู่ปลายทาง'
                      : describeStep(hop, link)}
                  {hop.vlan ? ' · VLAN ' + hop.vlan : link?.kind === 'wan' ? ' · WAN' : ''}
                </span>
              </div>
              <code>{device?.ip ?? '—'}</code>
            </li>
          )
        })}
      </ol>
      {isComplete && <p className="flow-reason">{result.reason}</p>}
      <div className="flow-actions">
        <button className="secondary" onClick={() => setScene({ floor: 0 })}>
          ดูเส้นทางทุกชั้น
        </button>
        <button
          className="secondary"
          onClick={() => {
            const id = result.hops[hopIndex]?.device
            if (id) select(id)
            else setInspector('device')
          }}
        >
          ดูอุปกรณ์ในขั้นนี้
        </button>
      </div>
    </div>
  )
}

export function SceneStep() {
  const { result, hopIndex, topology, playback, setScene } = useSimulator()
  const hop = result?.hops[hopIndex]
  if (!hop || playback === 'stopped') return null
  const device = topology.devices.find(({ id }) => id === hop.device)
  const link = topology.links.find(({ id }) => id === hop.link)
  return (
    <div
      className={'scene-step ' + (hop.action === 'drop' ? 'danger' : '')}
      style={{ '--step-color': hopColor(hop, topology) } as React.CSSProperties}
    >
      <span className="scene-step-badge">
        {hopIndex + 1}/{result?.hops.length}
      </span>
      <div>
        <strong>
          {hop.action === 'deliver' && playback !== 'complete'
            ? 'กำลังเข้าสู่ปลายทาง'
            : describeStep(hop, link)}
        </strong>
        <span>
          {deviceRole(device)} · <code>{device?.ip ?? '—'}</code>
        </span>
      </div>
      {link?.kind === 'wan' ? (
        <Globe2 size={16} />
      ) : hop.vlan ? (
        <span className="scene-step-vlan">VLAN {hop.vlan}</span>
      ) : null}
      <button
        type="button"
        className="scene-step-all"
        title="ดูเส้นทางทุกชั้น"
        aria-label="Show all route floors"
        onClick={() => setScene({ floor: 0 })}
      >
        <ArrowDown size={14} />
      </button>
    </div>
  )
}

export function AddressToggle() {
  const ipLabels = useSimulator((s) => s.scene.ipLabels)
  const setScene = useSimulator((s) => s.setScene)
  return (
    <button
      title="แสดง IP ทุกอุปกรณ์ในฉาก"
      aria-label="Show all device IPs"
      aria-pressed={ipLabels}
      onClick={() => setScene({ ipLabels: !ipLabels })}
    >
      <Hash size={15} />
      <span>ป้าย IP</span>
    </button>
  )
}
