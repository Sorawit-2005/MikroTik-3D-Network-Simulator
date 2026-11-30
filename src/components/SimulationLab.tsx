import type { ReactNode } from 'react'
import {
  ArrowDownLeft,
  ArrowRight,
  Activity,
  CheckCircle2,
  CircleAlert,
  FastForward,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  Send,
  Square,
  Terminal,
  Zap,
} from 'lucide-react'
import { allScenarios, scenarios, services } from '../simulation/scenarios'
import { payloadBytes, payloadLimit } from '../simulation/engine'
import { useSimulator } from '../stores/simulator'
import type { Device, PacketResult } from '../types/network'
import { IconButton, scrollToCampus } from './ui'

export const statusLabels: Record<PacketResult['status'], string> = {
  delivered: 'Delivered',
  blocked: 'Blocked',
  unreachable: 'Unreachable',
  invalid: 'Invalid request',
}

function DevicePicker({
  title,
  value,
  devices,
  onChange,
}: {
  title: string
  value: string
  devices: Device[]
  onChange(value: string): void
}) {
  return (
    <label className="field-label">
      {title === 'Source device' ? 'ต้นทาง' : 'ปลายทาง'} <small>{title}</small>
      <select aria-label={title} value={value} onChange={(event) => onChange(event.target.value)}>
        {[1, 2, 3, 4, 0].map((floor) => (
          <optgroup key={floor} label={floor ? 'Floor ' + floor : 'External network'}>
            {devices
              .filter((d) => d.floor === floor)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.ip ?? '—'}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

export function SimulationLab({ shortcuts }: { shortcuts?: ReactNode }) {
  const state = useSimulator()
  const { topology, request, result, activeScenario, mode, playback, hopIndex } = state
  const now = result?.hops[hopIndex]
  const completed = playback === 'complete'
  const playbackCaption =
    playback === 'paused' ? 'พักการส่งข้อมูล' : playback === 'stopped' ? 'หยุดการส่งข้อมูล' : 'กำลังส่งข้อมูล…'
  const currentScenario = allScenarios.find((s) => s.id === activeScenario)
  const candidates = topology.devices
  const sameDevice = request.source === request.destination
  const size = payloadBytes(request.payload ?? '')
  const messageService = request.protocol === 'UDP' && request.port === 5000
  const missingMessage = messageService && !request.payload?.trim()
  const oversize = size > payloadLimit
  const availableServices = [
    ...services,
    ...(topology.policy?.published ?? [])
      .filter(
        (entry) =>
          entry.enabled &&
          !services.some(
            (s) => s.protocol === entry.protocol && 'port' in s && s.port === entry.port,
          ),
      )
      .map((entry) => ({
        id: 'published-' + entry.id,
        label: entry.protocol + '/' + entry.port + ' · บริการที่เปิดไว้',
        protocol: entry.protocol,
        port: entry.port,
        description: 'จำลองการเรียกบริการที่เปิดรับจากภายนอกตามกฎ Firewall',
      })),
  ]
  const service = availableServices.find(
    (s) => s.protocol === request.protocol && ('port' in s ? s.port : undefined) === request.port,
  )
  const currentDevice = topology.devices.find((d) => d.id === now?.device)
  const source = topology.devices.find((d) => d.id === result?.request.source)
  const destination = topology.devices.find((d) => d.id === result?.request.destination)
  const edit = (patch: Parameters<typeof state.setRequest>[0]) => {
    if (mode === 'auto') state.setMode('interactive')
    state.setRequest(patch)
  }
  const run = (id?: string) => {
    if (mode === 'auto') state.setMode('interactive')
    if (!id && (sameDevice || missingMessage || oversize)) return
    state.setView('building')
    state.run(id, true)
    scrollToCampus()
  }
  return (
    <section className="panel lab-panel" id="simulation-lab" aria-label="Packet simulation lab">
      <div className="panel-head">
        <div className="panel-heading">
          <span className="panel-icon">
            <Zap size={17} />
          </span>
          <div>
            <h2>Packet simulator</h2>
            <p>เลือกเครื่อง พิมพ์ข้อความ แล้วตามดูว่าข้อมูลไปถึงไหน</p>
          </div>
        </div>
        <span className="panel-meta">
          <Terminal size={14} /> SIMULATION LAB
        </span>
      </div>
      <div className="lab-body">
        {shortcuts}
        <form
          className="request-form"
          onSubmit={(event) => {
            event.preventDefault()
            run()
          }}
        >
          <DevicePicker
            title="Source device"
            value={request.source}
            devices={candidates}
            onChange={(source) => edit({ source })}
          />
          <ArrowRight className="form-arrow" size={18} aria-hidden="true" />
          <DevicePicker
            title="Destination device"
            value={request.destination}
            devices={candidates}
            onChange={(destination) => edit({ destination })}
          />
          <label className="field-label">
            บริการ <small>Service</small>
            <select
              aria-label="Service"
              value={service?.id ?? 'custom'}
              onChange={(event) => {
                const next = availableServices.find((s) => s.id === event.target.value)
                if (next)
                  edit({
                    protocol: next.protocol,
                    port: 'port' in next ? next.port : undefined,
                    ...(next.protocol === 'ARP' ? { payload: undefined } : {}),
                  })
              }}
            >
              <option value="custom" disabled>
                Custom service
              </option>
              {availableServices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {request.protocol !== 'ARP' && (
            <label className="payload-field" htmlFor="packet-message">
              <span>
                {state.replyTo ? 'ข้อความตอบกลับ' : 'ข้อความถึงผู้รับ'}{' '}
                <small>{messageService ? '' : 'ใส่เพิ่มได้'}</small>
              </span>
              <input
                id="packet-message"
                value={request.payload ?? ''}
                placeholder="เช่น สวัสดีจากชั้น 2"
                autoComplete="off"
                aria-invalid={oversize}
                aria-describedby="payload-size"
                onChange={({ target }) =>
                  edit({ payload: target.value, bytes: Math.max(64, payloadBytes(target.value)) })
                }
              />
              <small id="payload-size">
                {size} / {payloadLimit} ไบต์
              </small>
            </label>
          )}
          <button
            className="primary send"
            aria-label="ส่งข้อมูล · Send packet"
            type="submit"
            disabled={sameDevice || missingMessage || oversize}
          >
            <Send size={16} />
            ส่งข้อมูล
          </button>
        </form>
        {service && <p className="service-description">{service.description}</p>}
        {request.protocol === 'ARP' && (
          <p className="service-description">
            ARP ใช้ภายใน VLAN เดียวกัน เลือก Ping หรือบริการ IP เมื่อต้องการข้าม VLAN
          </p>
        )}
        {state.replyTo && <p className="reply-note">ตอบกลับเครื่องที่ส่งแพ็กเก็ตนี้มา โดยใช้การเชื่อมต่อเดิม</p>}
        {oversize && (
          <p className="request-warning" role="status">
            ข้อความยาวเกิน {payloadLimit} ไบต์ กรุณาย่อข้อความก่อนส่ง
          </p>
        )}
        {sameDevice && (
          <p className="request-warning" role="status">
            เลือกเครื่องต้นทางและปลายทางคนละเครื่องก่อนส่ง
          </p>
        )}
        <div className="preset-row" aria-label="Demo scenarios">
          <span>Scenarios</span>
          {scenarios.map((scenario) => (
            <button
              key={scenario.id}
              aria-pressed={scenario.id === activeScenario}
              className={scenario.id === activeScenario ? 'chosen' : ''}
              title={scenario.thai}
              onClick={() => run(scenario.id)}
            >
              {scenario.title}
            </button>
          ))}
        </div>
        {currentScenario && (
          <div className="scenario-copy" aria-live="polite">
            <strong>{currentScenario.title}</strong>
            <span lang="th">{currentScenario.thai}</span>
            <p>{currentScenario.description}</p>
          </div>
        )}
        <div className="playback" aria-label="Packet playback">
          <IconButton
            icon={playback === 'playing' ? Pause : Play}
            label={playback === 'playing' ? 'Pause packet' : 'Play packet'}
            disabled={!result?.hops.length}
            onClick={playback === 'playing' ? state.pause : state.play}
          />
          <IconButton
            icon={FastForward}
            label="Step one hop"
            onClick={() => state.next(true)}
            disabled={!result?.hops.length || playback === 'complete'}
          />
          <IconButton
            icon={RotateCcw}
            label="Replay packet"
            onClick={state.replay}
            disabled={!result?.hops.length}
          />
          <IconButton
            icon={Square}
            label="Stop packet"
            onClick={state.stop}
            disabled={!result?.hops.length}
          />
          <label className="speed-control">
            <span>Speed</span>
            <select
              value={state.speed}
              onChange={(event) => state.setSpeed(Number(event.target.value))}
            >
              {[0.5, 1, 1.5, 2].map((speed) => (
                <option key={speed} value={speed}>
                  {speed}×
                </option>
              ))}
            </select>
          </label>
          {now && (
            <span className="current-hop">
              Hop {hopIndex + 1} / {result?.hops.length} · {currentDevice?.name}
            </span>
          )}
        </div>
        {result && (
          <div className="result-area">
            <div
              className={'result-banner ' + (completed ? result.status : 'pending')}
              role="status"
            >
              {!completed ? (
                <Activity size={18} />
              ) : result.status === 'delivered' ? (
                <CheckCircle2 size={18} />
              ) : (
                <CircleAlert size={18} />
              )}
              <div>
                <strong>{completed ? statusLabels[result.status] : playbackCaption}</strong>
                {completed && <span>{result.reason}</span>}
              </div>
              {completed && (
                <span className="estimate">{result.latency.toFixed(2)} ms estimated</span>
              )}
            </div>
            <details>
              <summary>
                <ListOrdered size={15} />
                Packet details and hop timeline
              </summary>
              <div className="packet-meta">
                <span>
                  {source?.ip ?? '—'} → {result.wanDestination ?? destination?.ip ?? '—'}
                </span>
                <span>
                  {result.request.protocol}
                  {result.request.port ? '/' + result.request.port : ''} · {result.request.bytes}{' '}
                  bytes
                </span>
                <span>
                  {source?.type === 'internet' ? 'WAN' : 'VLAN ' + (source?.vlans[0] ?? '—')} →{' '}
                  {destination?.type === 'internet'
                    ? 'WAN'
                    : 'VLAN ' + (destination?.vlans[0] ?? '—')}
                </span>
                {completed && result.rule && <span>Rule · {result.rule}</span>}
                {completed && result.nat && <span>Source NAT applied</span>}
                {completed && result.destinationNat && (
                  <span>
                    DNAT · {result.destinationNat.from} → {result.destinationNat.to}
                  </span>
                )}
              </div>
              <ol className="hop-list">
                {result.hops.map((hop, index) => {
                  const device = topology.devices.find((d) => d.id === hop.device)
                  return (
                    <li key={index} className={index === hopIndex ? 'current' : ''}>
                      <span>{index + 1}</span>
                      <button onClick={() => state.select(hop.device)}>{device?.name}</button>
                      <span>
                        {(completed || index <= hopIndex) && playback !== 'stopped'
                          ? hop.detail
                          : 'รอถึงขั้นนี้…'}
                      </span>
                      <b className={hop.action}>
                        {(completed || index <= hopIndex) && playback !== 'stopped'
                          ? hop.action
                          : '—'}
                      </b>
                    </li>
                  )
                })}
              </ol>
            </details>
          </div>
        )}
      </div>
    </section>
  )
}

export function EventLogs() {
  const { history, topology } = useSimulator()
  return (
    <section className="panel event-panel" aria-label="Simulation event log">
      <div className="panel-head">
        <div className="panel-heading">
          <span className="panel-icon">
            <Terminal size={17} />
          </span>
          <div>
            <h2>Event log</h2>
            <p>Latest simulated packet outcomes</p>
          </div>
        </div>
        <span className="panel-meta">{history.length} entries</span>
      </div>
      {history.length ? (
        <div className="event-list">
          {history.map(({ result, time }, i) => (
            <div className="event-row" key={time + '-' + i}>
              <ArrowDownLeft size={15} />
              <time dateTime={new Date(time).toISOString()}>
                {new Date(time).toLocaleTimeString([], { hour12: false })}
              </time>
              <span>
                {topology.devices.find((d) => d.id === result.request.source)?.name ??
                  result.request.source}{' '}
                →{' '}
                {topology.devices.find((d) => d.id === result.request.destination)?.name ??
                  result.request.destination}
              </span>
              <strong className={result.status}>{statusLabels[result.status]}</strong>
              <small>{result.reason}</small>
            </div>
          ))}
        </div>
      ) : (
        <p className="event-empty">
          Send a packet or launch a scenario to record your first event.
        </p>
      )}
    </section>
  )
}
