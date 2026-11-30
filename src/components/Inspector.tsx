import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Cable,
  ChevronRight,
  CircleHelp,
  Cpu,
  Info,
  Hash,
  Route,
  Radio,
  Shield,
  SlidersHorizontal,
  Unplug,
} from 'lucide-react'
import {
  evaluateFirewall,
  evaluateInbound,
  firewallRules,
  inboundRules,
  publishedHttps,
} from '../simulation/firewall'
import { signalAt } from '../simulation/wireless'
import { MikroTikDataProvider } from '../providers/MikroTikDataProvider'
import { useSimulator } from '../stores/simulator'
import { deviceKinds, type Device, type Protocol, type Topology } from '../types/network'
import { Switch, deviceIcons, focusComposer, scrollToCampusOnMobile } from './ui'
import { DeviceMailbox } from './DeviceMailbox'
import { AddressDirectory } from './AddressDirectory'
import { FlowPanel } from './OpenHouseFlow'

function DevicesPanel({ topology }: { topology: Topology }) {
  const selected = useSimulator((s) => s.selected)
  const select = useSimulator((s) => s.select)
  const setScene = useSimulator((s) => s.setScene)
  const toggleFailure = useSimulator((s) => s.toggleFailure)
  const { setVlan, setRequest, request, inspector, setInspector, compose } = useSimulator()
  const mail = inspector === 'mailbox'
  const [tab, setTab] = useState<'details' | 'ports'>('details')
  const device = topology.devices.find(({ id }) => id === selected)
  if (!device) return <p className="muted">Select a device in the campus model or topology.</p>
  const Icon = deviceIcons[device.type]
  const status = device.status
  return (
    <>
      <label className="field-label">
        Selected device
        <select value={selected} onChange={(event) => select(event.target.value)}>
          {Object.entries(deviceKinds).map(([kind, label]) => (
            <optgroup key={kind} label={label}>
              {topology.devices
                .filter((d) => d.type === kind)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="device-id">
        <span className="device-icon">
          <Icon size={22} />
        </span>
        <div>
          <strong>{device.name}</strong>
          <span>{deviceKinds[device.type]}</span>
        </div>
        <span className={'device-status ' + status}>
          <i className={'status-dot ' + status} />
          {status === 'online' ? 'Online' : status === 'offline' ? 'Offline' : 'Warning'}
        </span>
      </div>
      <div className="inspector-tabs" aria-label="Device information">
        <button
          aria-pressed={!mail && tab === 'details'}
          className={!mail && tab === 'details' ? 'chosen' : ''}
          onClick={() => {
            setTab('details')
            setInspector('device')
          }}
        >
          Overview
        </button>
        <button
          aria-pressed={!mail && tab === 'ports'}
          className={!mail && tab === 'ports' ? 'chosen' : ''}
          onClick={() => {
            setTab('ports')
            setInspector('device')
          }}
        >
          Interfaces <span>{device.interfaces.length}</span>
        </button>
      </div>
      {mail ? (
        <DeviceMailbox key={selected} device={selected} />
      ) : tab === 'details' ? (
        <>
          <dl className="device-details">
            <div>
              <dt>Location</dt>
              <dd>{device.floor ? 'F' + device.floor + ' · ' + device.room : device.room}</dd>
            </div>
            <div>
              <dt>IP address</dt>
              <dd className="mono">{device.ip ?? '—'}</dd>
            </div>
            <div>
              <dt>MAC address</dt>
              <dd className="mono">{device.mac ?? '—'}</dd>
            </div>
            {device.ssid && (
              <div>
                <dt>SSID</dt>
                <dd>
                  {device.ssid} · {device.band} GHz
                </dd>
              </div>
            )}
            <div>
              <dt>Data source</dt>
              <dd>Simulation</dd>
            </div>
          </dl>
          <div className="inspector-label">VLAN membership</div>
          <div className="vlan-chips">
            {device.vlans.length ? (
              topology.vlans
                .filter(({ id }) => device.vlans.includes(id))
                .map(({ id, color }) => (
                  <button
                    key={id}
                    onClick={() => setVlan(id)}
                    title={'Filter VLAN ' + id}
                    style={{ color }}
                  >
                    <i />
                    {id}
                  </button>
                ))
            ) : (
              <span className="muted">External network</span>
            )}
          </div>
          <div className="inspector-label">
            Connected devices <span>{device.connectedDevices.length}</span>
          </div>
          <div className="neighbors">
            {device.connectedDevices.slice(0, 4).map((id) => {
              const item = topology.devices.find((d) => d.id === id)!
              const ItemIcon = deviceIcons[item.type]
              return (
                <button key={id} onClick={() => select(id)}>
                  <ItemIcon size={15} />
                  <span>{item.name}</span>
                  <ChevronRight size={14} />
                </button>
              )
            })}
            {device.connectedDevices.length > 4 && (
              <small>+{device.connectedDevices.length - 4} additional interfaces</small>
            )}
          </div>
        </>
      ) : (
        <PortList device={device} />
      )}
      <div className="device-actions">
        <button className="secondary" aria-pressed={mail} onClick={() => setInspector('mailbox')}>
          กล่องข้อมูล
        </button>
        <button
          className="secondary"
          onClick={() => {
            compose(selected)
            focusComposer()
          }}
        >
          ส่งข้อความจากเครื่องนี้
        </button>
        <button
          className="secondary"
          aria-pressed={request.source === selected}
          onClick={() => setRequest({ source: selected })}
        >
          ใช้เป็นต้นทาง
        </button>
        <button
          className="secondary"
          aria-pressed={request.destination === selected}
          onClick={() => setRequest({ destination: selected })}
        >
          ใช้เป็นปลายทาง
        </button>
        <button
          className="secondary"
          onClick={() =>
            document.getElementById('simulation-lab')?.scrollIntoView?.({ block: 'start' })
          }
        >
          เปิดตัวส่งแพ็กเก็ต
        </button>
        <button
          className="secondary"
          disabled={!device.floor}
          onClick={() => {
            setScene({ floor: device.floor })
            useSimulator.getState().setView('building')
            useSimulator.getState().setCamera('iso')
          }}
        >
          Focus floor
        </button>
        <button
          className="secondary"
          onClick={() => {
            setScene({ floor: device.floor })
            useSimulator.getState().setView('building')
            useSimulator.getState().setCamera('iso', selected)
          }}
        >
          Focus device
        </button>
        <button className="secondary" onClick={() => toggleFailure(selected)}>
          {status === 'offline' ? 'Restore device' : 'Simulate outage'}
        </button>
      </div>
    </>
  )
}

function PortList({ device }: { device: Device }) {
  return (
    <div className="ports">
      {device.interfaces.map(({ id, name, mode, pvid, taggedVlans, untaggedVlans }) => (
        <div key={id} className="port-row">
          <Cable size={15} />
          <div>
            <strong className="mono">{name}</strong>
            <small>
              {mode === 'trunk'
                ? 'Tagged · ' + taggedVlans.join(', ')
                : mode === 'access'
                  ? 'Untagged · ' + untaggedVlans.join(', ') + ' · PVID ' + pvid
                  : 'WAN interface'}
            </small>
          </div>
          <span>{mode}</span>
        </div>
      ))}
      {!device.interfaces.length && <p className="muted">No active network interfaces.</p>}
    </div>
  )
}

function VlansPanel() {
  const scene = useSimulator((s) => s.scene)
  const vlans = useSimulator((s) => s.topology.vlans)
  const restricted = useSimulator((s) => s.restricted)
  const restrict = useSimulator((s) => s.toggleRestriction)
  const { runDemo, setView, setVlan } = useSimulator()
  return (
    <>
      <p className="panel-description">
        Filter the campus by a broadcast domain. Trunk links carry tagged frames for permitted
        VLANs.
      </p>
      <div className="vlan-list">
        <button className={!scene.vlan ? 'chosen' : ''} onClick={() => setVlan(0)}>
          <span>Show all VLANs</span>
          <ChevronRight size={15} />
        </button>
        {vlans.map((vlan) => (
          <button
            key={vlan.id}
            className={scene.vlan === vlan.id ? 'chosen' : ''}
            onClick={() => setVlan(vlan.id)}
          >
            <i style={{ background: vlan.color }} />
            <span>
              <strong>
                {vlan.id} · {vlan.name}
              </strong>
              <small>{vlan.subnet}</small>
            </span>
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
      <button
        className="primary vlan-run"
        disabled={!scene.vlan}
        onClick={() => {
          setView('building')
          runDemo('vlan-' + scene.vlan)
          scrollToCampusOnMobile()
        }}
      >
        สาธิตการส่งใน VLAN {scene.vlan || 'ที่เลือก'}
      </button>
      <button
        className="secondary vlan-run"
        onClick={() => {
          setView('topology')
          scrollToCampusOnMobile()
        }}
      >
        ดูผังและดาวน์โหลดข้อมูล
      </button>
      <Switch label="Remove VLAN 20 from F3 trunk" checked={restricted} onChange={restrict} />
    </>
  )
}

function WlanPanel() {
  const scene = useSimulator((s) => s.scene),
    topology = useSimulator((s) => s.topology)
  const rf = useSimulator((s) => s.rf),
    setRf = useSimulator((s) => s.setRf)
  const setScene = useSimulator((s) => s.setScene),
    select = useSimulator((s) => s.select)
  const setCamera = useSimulator((s) => s.setCamera)
  const chosen = topology.devices.find((d) => d.id === scene.ap)
  const client = topology.devices.find(
    (d) =>
      d.ssid &&
      d.status === 'online' &&
      d.band === rf.band &&
      (chosen ? d.connectedDevices.includes(chosen.id) : d.connectedDevices.length > 0),
  )
  const ap = chosen ?? topology.devices.find((d) => d.id === client?.connectedDevices[0])
  return (
    <>
      <Switch
        label="Estimated RF coverage"
        checked={scene.coverage}
        onChange={(coverage) => setScene({ coverage })}
      />
      <label className="field-label">
        Access point
        <select
          aria-label="Access point"
          value={scene.ap}
          onChange={(event) => {
            const ap = topology.devices.find(({ id }) => id === event.target.value)
            if (ap) {
              select(ap.id)
              setScene({ ap: ap.id, floor: ap.floor, coverage: true })
              setCamera('top')
            } else setScene({ ap: '', coverage: true })
          }}
        >
          <option value="">All active access points</option>
          {topology.devices
            .filter((d) => d.type === 'access-point')
            .map((d) => (
              <option value={d.id} key={d.id}>
                {d.name} · F{d.floor}
              </option>
            ))}
        </select>
      </label>
      <label className="field-label">
        Coverage frequency
        <select
          value={rf.band}
          onChange={(event) => {
            setRf({ band: Number(event.target.value) })
            setScene({ coverage: true })
          }}
        >
          <option value={2.4}>2.4 GHz</option>
          <option value={5}>5 GHz</option>
        </select>
      </label>
      {(
        [
          ['power', 'Transmit power', 'dBm', 4, 30],
          ['wallLoss', 'Wall attenuation', 'dB', 0, 22],
          ['floorLoss', 'Floor attenuation', 'dB', 0, 35],
        ] as const
      ).map(([key, name, unit, min, max]) => (
        <label key={key} className="range-field">
          <span>
            {name}
            <b>
              {rf[key]} {unit}
            </b>
          </span>
          <input
            type="range"
            value={rf[key]}
            min={min}
            max={max}
            onChange={(event) => {
              setRf({ [key]: Number(event.target.value) })
              setScene({ coverage: true })
            }}
          />
        </label>
      ))}
      <div className="inspector-label">Demo SSID mapping</div>
      <div className="ssid-list">
        {topology.wireless.map((w) => (
          <div key={w.ssid}>
            <span>{w.ssid}</span>
            <span>
              VLAN {w.vlan} · {w.bands.join(' / ')} GHz
            </span>
          </div>
        ))}
      </div>
      <div className="rf-reading" lang="th">
        {ap && (
          <strong>
            {ap.name} · ชั้น {ap.floor} · <code>{ap.ip}</code>
          </strong>
        )}
        {ap && client ? (
          <p>
            {client.name} เชื่อมกับ AP นี้ที่ {rf.band} GHz ·{' '}
            {Math.round(signalAt(ap, client.position, client.floor, rf))} dBm โดยประมาณ
          </p>
        ) : (
          <p>{chosen?.status === 'offline' ? 'AP นี้ออฟไลน์' : 'ยังไม่มีลูกข่ายที่เชื่อมกับ AP นี้ในย่านที่เลือก'}</p>
        )}
        <small>เส้นขอบแสดงระดับสัญญาณจากการจำลองผนังและระยะทาง</small>
      </div>
    </>
  )
}

function SettingsPanel() {
  const scene = useSimulator((s) => s.scene),
    setScene = useSimulator((s) => s.setScene)
  const setIpLabels = useSimulator((s) => s.setIpLabels)
  const [live, setLive] = useState('')
  useEffect(() => {
    let active = true
    void new MikroTikDataProvider().getSnapshot().then(({ message }) => {
      if (active) setLive(message)
    })
    return () => {
      active = false
    }
  }, [])
  return (
    <>
      {(
        [
          ['walls', 'Walls'],
          ['furniture', 'Furniture'],
          ['roomLabels', 'Room labels'],
          ['deviceLabels', 'Device labels'],
          ['ipLabels', 'Show all device IPs'],
          ['links', 'Network links'],
          ['hideUpper', 'Isolate selected floor'],
        ] as const
      ).map(([key, label]) => (
        <Switch
          key={key}
          label={label}
          checked={scene[key]}
          onChange={(value) =>
            key === 'ipLabels'
              ? setIpLabels(value, window.innerWidth <= 740)
              : setScene({ [key]: value })
          }
        />
      ))}
      <label className="range-field">
        <span>
          Wall opacity <b>{Math.round(scene.opacity * 100)}%</b>
        </span>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          value={scene.opacity}
          onChange={(event) => setScene({ opacity: Number(event.target.value) })}
        />
      </label>
      <div className="live-note">
        <Unplug size={17} />
        <div>
          <strong>Live mode · disconnected</strong>
          <p>{live}</p>
        </div>
      </div>
    </>
  )
}

function FirewallPanel() {
  const vlans = useSimulator((s) => s.topology.vlans)
  const [from, setFrom] = useState<number | 'internet'>(10)
  const [to, setTo] = useState<number | 'internet'>(40)
  const [protocol, setProtocol] = useState<Protocol>('TCP')
  const [port, setPort] = useState('443')
  const [decision, setDecision] = useState('')
  const [action, setAction] = useState('')
  return (
    <>
      <p className="panel-description">
        Routed traffic is checked against these rules in order. The first match determines the
        outcome.
      </p>
      <form
        className="policy-form"
        onChange={() => setDecision('')}
        onSubmit={(event) => {
          event.preventDefault()
          if (typeof from === 'number' && from === to) {
            setAction('')
            setDecision('Local switching · this flow stays inside one VLAN.')
            return
          }
          const request = {
            source: from === 'internet' ? 'internet' : '',
            destination: to === publishedHttps.vlan ? publishedHttps.device : '',
            bytes: 64,
            protocol,
            port: protocol === 'ICMP' ? undefined : Number(port),
          }
          const rule =
            from === 'internet'
              ? evaluateInbound(request, typeof to === 'number' ? to : 0)
              : evaluateFirewall(from, to, request)
          setAction(rule.action)
          setDecision(rule.action.toUpperCase() + ' · ' + rule.id)
        }}
      >
        <label className="field-label">
          Source VLAN
          <select
            value={from}
            onChange={(event) =>
              setFrom(event.target.value === 'internet' ? 'internet' : Number(event.target.value))
            }
          >
            <option value="internet">Internet / inbound WAN</option>
            {vlans.map(({ id, name }) => (
              <option key={id} value={id}>
                {id} · {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Destination VLAN
          <select
            value={to}
            onChange={(event) =>
              setTo(event.target.value === 'internet' ? 'internet' : Number(event.target.value))
            }
          >
            {vlans.map(({ id, name }) => (
              <option key={id} value={id}>
                {id} · {name}
              </option>
            ))}
            <option value="internet">Internet</option>
          </select>
        </label>
        <label className="field-label">
          Protocol
          <select
            value={protocol}
            onChange={(event) => setProtocol(event.target.value as Protocol)}
          >
            {['ICMP', 'TCP', 'UDP'].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Destination port
          <input
            type="number"
            min="1"
            max="65535"
            required
            value={port}
            onChange={(event) => setPort(event.target.value)}
            disabled={protocol === 'ICMP'}
          />
        </label>
        <button className="secondary" type="submit">
          Check policy
        </button>
        {from === 'internet' && (
          <p className="policy-wan-note">
            WAN test uses {publishedHttps.publicIp} and the published server in VLAN{' '}
            {publishedHttps.vlan}.
          </p>
        )}
        {decision && <output className={action}>{decision}</output>}
      </form>
      <div className="rules">
        {inboundRules.map((rule) => (
          <div className="rule" key={rule.id}>
            <div>
              <strong>{rule.id}</strong>
              <small>
                Internet →{' '}
                {rule.action === 'allow'
                  ? publishedHttps.publicIp + ' · TCP/443 · VLAN ' + rule.to
                  : 'other services'}
              </small>
            </div>
            <span className={rule.action}>{rule.action}</span>
          </div>
        ))}
        {firewallRules.map((rule) => (
          <div className="rule" key={rule.id}>
            <div>
              <strong>{rule.id}</strong>
              <small>
                {rule.from} → {rule.to}
                {rule.services && ' · ' + rule.services.join(', ')}
              </small>
            </div>
            <span className={rule.action}>{rule.action}</span>
          </div>
        ))}
      </div>
    </>
  )
}

export function Inspector() {
  const view = useSimulator((s) => s.view),
    topology = useSimulator((s) => s.topology)
  const { mode, inspector, result, setInspector } = useSimulator()
  const body = useRef<HTMLDivElement>(null)
  const contextualView =
    view === 'vlan' ||
    view === 'wlan' ||
    view === 'firewall' ||
    view === 'settings' ||
    view === 'addresses'
  const context =
    mode === 'interactive' && contextualView
      ? view
      : result && inspector === 'route'
        ? 'route'
        : 'device'
  const config = {
    device: { title: 'Device inspector', icon: Cpu, body: <DevicesPanel topology={topology} /> },
    route: { title: 'เส้นทางข้อมูล', icon: Route, body: <FlowPanel /> },
    addresses: { title: 'รายการ IP ทุกอุปกรณ์', icon: Hash, body: <AddressDirectory /> },
    vlan: { title: 'VLAN segments', icon: Cable, body: <VlansPanel /> },
    wlan: { title: 'Wireless networks', icon: Radio, body: <WlanPanel /> },
    firewall: { title: 'Firewall policy', icon: Shield, body: <FirewallPanel /> },
    settings: { title: 'Scene settings', icon: SlidersHorizontal, body: <SettingsPanel /> },
  }[context]
  const Icon = config.icon
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [context, inspector])
  return (
    <aside
      className={'panel inspector inspector-' + context}
      id="campus-information"
      aria-label={config.title}
    >
      <div className="panel-head">
        <div className="panel-heading">
          <span className="panel-icon">
            <Icon size={17} />
          </span>
          <h2>{config.title}</h2>
        </div>
        {context === 'device' && result ? (
          <button className="secondary" onClick={() => setInspector('route')}>
            ดูเส้นทาง
          </button>
        ) : (
          <CircleHelp
            size={17}
            className="muted"
            aria-label="Select a device or change the active network view"
          />
        )}
      </div>
      <div className="inspector-body" ref={body}>
        {config.body}
      </div>
      <div className="inspector-footer">
        <Info size={13} />
        <span>Campus data is simulated</span>
      </div>
    </aside>
  )
}
