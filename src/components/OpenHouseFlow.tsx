import { useEffect, useRef } from 'react'
import {
  ArrowDown,
  ArrowRight,
  FastForward,
  Focus,
  Globe2,
  Hash,
  Pause,
  Play,
  RotateCcw,
  Square,
  ZoomIn,
} from 'lucide-react'
import {
  describeStep,
  deviceRole,
  flowIntros,
  hopColor,
  outcomeThai,
  vlanNames,
} from '../simulation/flow'
import { addressedVlan } from '../simulation/engine'
import { allScenarios } from '../simulation/scenarios'
import { showFloor } from '../config/floorplan'
import { useSimulator, visibleSceneFloor } from '../stores/simulator'
import { IconButton } from './ui'

export function FlowControls() {
  const {
    mode,
    result,
    playback,
    activeScenario,
    autoAdvance,
    scene,
    setScene,
    runDemo,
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
  const canPause =
    playback === 'playing' || (mode === 'auto' && autoAdvance && playback === 'complete')
  return (
    <div
      className="flow-controls"
      data-label-obstruction
      aria-label={presentation ? 'Presentation controls' : 'Route playback'}
    >
      {presentation && (
        <select
          aria-label="Presentation scenario"
          value={activeScenario}
          onChange={({ target }) => runDemo(target.value)}
        >
          <option value="" disabled>
            เลือกฉากสาธิต
          </option>
          {allScenarios.map(({ id, title, thai }) => (
            <option key={id} value={id}>
              {title} · {thai}
            </option>
          ))}
        </select>
      )}
      <IconButton
        icon={canPause ? Pause : Play}
        label={(canPause ? 'Pause ' : 'Play ') + noun}
        disabled={!canPlay && mode !== 'auto'}
        onClick={canPause ? pause : play}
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
        disabled={(!canPlay && mode !== 'auto') || playback === 'stopped'}
        onClick={stop}
      />
      {canPlay && (
        <>
          <IconButton
            icon={Focus}
            label="Focus active data"
            aria-pressed={scene.flowFocus}
            title="เน้นเส้นทางข้อมูลและลดแสงฉาก"
            onClick={() => setScene({ flowFocus: !scene.flowFocus })}
          />
          <IconButton
            icon={ZoomIn}
            label="ซูมตามแพ็กเก็ต"
            title="ซูมตามแพ็กเก็ต"
            aria-pressed={scene.followPacket && !scene.coverage}
            onClick={() =>
              setScene({ followPacket: !scene.followPacket || scene.coverage, coverage: false })
            }
          />
        </>
      )}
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
          WAN <b>{result?.wanDestination ? 'เข้าจากอินเทอร์เน็ต' : 'ออกอินเทอร์เน็ต'}</b>
        </span>
      )}
    </div>
  )
}

export function FlowPanel() {
  const { result, topology, activeScenario, hopIndex, playback, mode, select, setInspector } =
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
  const heading =
    flowIntros[activeScenario] ??
    allScenarios.find(({ id }) => id === activeScenario)?.thai ??
    'ติดตามเส้นทางข้อมูลจากเครื่องต้นทางไปยังปลายทาง'
  const translated =
    result.destinationNat &&
    playback !== 'stopped' &&
    result.hops.slice(0, hopIndex + 1).some(({ action }) => action === 'route')
  const isComplete = playback === 'complete'
  const missedDestination =
    isComplete && (result.status === 'blocked' || result.status === 'unreachable')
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
        {[source, destination].map((device, i) => {
          const vlanId = device && addressedVlan(device, topology)
          const vlan = topology.vlans.find(({ id }) => id === vlanId)
          const network = vlan
            ? 'VLAN ' + vlan.id + ' · ' + (vlanNames[vlan.id] ?? vlan.name)
            : device?.type === 'internet'
              ? 'WAN · อินเทอร์เน็ต'
              : undefined
          return (
            <div key={i} className="flow-endpoint">
              <small>{i ? 'ปลายทางที่ระบุ' : 'ต้นทาง'}</small>
              <strong>{deviceRole(device)}</strong>
              <code>{device?.ip ?? '—'}</code>
              {network && (
                <span className="flow-endpoint-network" style={{ color: vlan?.color ?? '#a5eefc' }}>
                  {network}
                </span>
              )}
              {i === 1 && result.wanDestination && (
                <small>
                  IP ที่เรียกทาง WAN <code>{result.wanDestination}</code>
                </small>
              )}
              {i === 1 && missedDestination && (
                <span className="flow-endpoint-missed">ข้อมูลไม่ถึงเครื่องนี้</span>
              )}
            </div>
          )
        })}
        <ArrowRight className="flow-endpoint-arrow" size={15} aria-hidden="true" />
      </div>
      <VlanKey />
      {result.sourceNat &&
        playback !== 'stopped' &&
        result.hops.slice(0, hopIndex + 1).some((hop) => hop.action === 'route') && (
          <p className="flow-reason">
            Source NAT ·{' '}
            <code>
              {result.sourceNat.from} → {result.sourceNat.to}
            </code>
          </p>
        )}
      {result.establishedReply && <p className="flow-reason">คำตอบกลับตามการเชื่อมต่อเดิม</p>}
      {translated && (
        <p className="flow-reason">
          DNAT ·{' '}
          <code>
            {result.destinationNat!.from} → {result.destinationNat!.to}
          </code>
        </p>
      )}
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
        {isComplete &&
          result.status === 'delivered' &&
          !result.establishedReply &&
          [result.request.source, result.request.destination].includes('internet') && (
            <button className="primary" onClick={() => useSimulator.getState().respond()}>
              ดูข้อมูลตอบกลับ
            </button>
          )}
        {mode === 'interactive' && isComplete && result.status === 'delivered' && (
          <button
            className="primary"
            onClick={() => {
              select(result.request.destination)
              setInspector('mailbox')
              requestAnimationFrame(() =>
                document
                  .getElementById('campus-information')
                  ?.scrollIntoView?.({ block: 'nearest' }),
              )
            }}
          >
            เปิดกล่องของผู้รับ
          </button>
        )}
        <button className="secondary" onClick={revealRoute}>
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
  const { result, hopIndex, topology, playback, scene } = useSimulator()
  const floor = useSimulator(visibleSceneFloor)
  const hop = result?.hops[hopIndex]
  if (!hop || playback === 'stopped') return null
  const device = topology.devices.find(({ id }) => id === hop.device)
  const link = topology.links.find(({ id }) => id === hop.link)
  const from = topology.devices.find(({ id }) => id === hop.from)
  const seen = (deviceFloor: number) => showFloor(deviceFloor, floor, scene.hideUpper)
  const outsideView = (device && !seen(device.floor)) || (from && !seen(from.floor))
  return (
    <div
      className={'scene-step ' + (hop.action === 'drop' ? 'danger' : '')}
      data-label-obstruction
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
        {outsideView && <span className="route-hidden-note">เส้นทางอยู่นอกชั้นที่แสดง</span>}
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
        onClick={revealRoute}
      >
        <ArrowDown size={14} />
      </button>
    </div>
  )
}

function revealRoute() {
  const { setScene, setCamera } = useSimulator.getState()
  setScene({ floor: 0, coverage: false, ...(window.innerWidth <= 740 ? { ipLabels: false } : {}) })
  setCamera('iso')
}

export function AddressToggle() {
  const ipLabels = useSimulator((s) => s.scene.ipLabels)
  const setIpLabels = useSimulator((s) => s.setIpLabels)
  return (
    <button
      title="แสดง IP ทุกอุปกรณ์ในฉาก"
      aria-label="Show all device IPs"
      aria-pressed={ipLabels}
      onClick={() => setIpLabels(!ipLabels, window.innerWidth <= 740)}
    >
      <Hash size={15} />
      <span>ป้าย IP</span>
    </button>
  )
}
