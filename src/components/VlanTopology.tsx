import { useMemo, useRef, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  GitBranch,
  Radio,
  Route,
  Unplug,
} from 'lucide-react'
import { floors } from '../config/topology'
import { deviceRole, outcomeThai, vlanNames } from '../simulation/flow'
import {
  buildVlanExport,
  getVlanReport,
  wanRequests,
  type VlanReport,
} from '../simulation/vlanReport'
import { useSimulator } from '../stores/simulator'
import { scrollToCampus } from './ui'

export function VlanTools() {
  const { scene, setVlan, topology } = useSimulator()
  function download(vlan?: number) {
    const report = buildVlanExport(topology, vlan)
    const file = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = vlan
      ? 'mikrotik-vlan-' + vlan + '-topology.json'
      : 'mikrotik-all-vlan-topology.json'
    document.body.append(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <div className="vlan-map-tools">
      <label>
        <span>ดูผัง</span>
        <select
          aria-label="VLAN diagram filter"
          value={scene.vlan}
          onChange={({ target }) => setVlan(Number(target.value))}
        >
          <option value={0}>ทุก VLAN</option>
          {topology.vlans.map(({ id }) => (
            <option key={id} value={id}>
              VLAN {id} · {vlanNames[id]}
            </option>
          ))}
        </select>
      </label>
      {scene.vlan > 0 && (
        <button className="secondary" onClick={() => download(scene.vlan)}>
          <Download size={14} /> ดาวน์โหลด VLAN {scene.vlan}
        </button>
      )}
      <button className={scene.vlan ? 'secondary' : 'primary'} onClick={() => download()}>
        <Download size={14} /> ดาวน์โหลดทุก VLAN
      </button>
    </div>
  )
}

type VlanMember = VlanReport['devices'][number]

export function VlanTopology({ vlan }: { vlan: number }) {
  const topology = useSimulator((s) => s.topology)
  const report = useMemo(() => getVlanReport(topology, vlan), [topology, vlan])
  if (!report) return <p className="vlan-empty">ไม่พบโครงสร้าง VLAN นี้</p>
  return <VlanBranches report={report} />
}

function VlanBranches({ report }: { report: VlanReport }) {
  const send = useSimulator((s) => s.send)
  const inspect = useSimulator((s) => s.select)
  const [floor, setFloor] = useState(0)
  const [selected, setSelected] = useState('')
  const routeCard = useRef<HTMLElement>(null)
  const onFloor = report.devices.filter((device) => !floor || device.floor === floor)
  const active =
    report.devices.find(({ id }) => id === selected) ??
    onFloor.find(
      (device) =>
        device.ipVlan === report.vlan.id &&
        ['desktop', 'laptop', 'smartphone', 'server', 'printer'].includes(device.type),
    ) ??
    onFloor[0]
  const devices = new Map(report.devices.map((device) => [device.id, device]))
  const links = new Map(report.links.map((link) => [link.id, link]))
  const core = report.devices.find(({ type }) => type === 'core-switch')

  function node(device: VlanMember) {
    return (
      <button
        key={device.id}
        className={'vlan-map-node' + (device.id === active?.id ? ' chosen' : '')}
        aria-pressed={device.id === active?.id}
        onClick={() => {
          setSelected(device.id)
          inspect(device.id)
          if (window.innerWidth <= 740)
            requestAnimationFrame(() => routeCard.current?.scrollIntoView({ block: 'nearest' }))
        }}
      >
        <span>
          <strong>{device.name}</strong>
          <small>{device.ip ?? '—'}</small>
        </span>
        {!device.path && <Unplug size={13} aria-label="เส้นทางไม่พร้อม" />}
      </button>
    )
  }
  function test(direction: 'inbound' | 'outbound') {
    if (!active) return
    const request = wanRequests(report.wan.external.id, active.id)[direction]
    send(request)
    scrollToCampus()
  }
  return (
    <div className="vlan-map" style={{ '--map-vlan': report.vlan.color } as React.CSSProperties}>
      <div className="vlan-map-head">
        <div>
          <strong>
            VLAN {report.vlan.id} · {vlanNames[report.vlan.id]}
          </strong>
          <small>
            {report.vlan.subnet} · Gateway {report.vlan.gateway}
          </small>
        </div>
        <label>
          <span>ชั้น</span>
          <select
            aria-label="VLAN diagram floor"
            value={floor}
            onChange={({ target }) => {
              setFloor(Number(target.value))
              setSelected('')
            }}
          >
            <option value={0}>ทุกชั้น</option>
            {floors.map(({ id, thai }) => (
              <option key={id} value={id}>
                F{id} · {thai}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="vlan-map-gateways" aria-label="เส้นทางจากภายนอกถึงสวิตช์กลาง">
        <div>
          <strong>Internet / WAN</strong>
          <small>
            {report.wan.external.ip}
            {report.wan.available ? '' : ' · WAN ไม่พร้อม'}
          </small>
        </div>
        <span>→</span>
        <div>
          <strong>MikroTik · Firewall</strong>
          <small>{report.wan.gateway.ip}</small>
        </div>
        {core && (
          <>
            <span>→</span>
            {node(core)}
          </>
        )}
      </div>
      <p className="vlan-map-caption">กดเครื่องเพื่อดูเส้นทางผ่านสวิตช์ประจำชั้นและ AP ที่เชื่อมจริงในแบบจำลอง</p>
      <div className="vlan-map-body">
        <div className="vlan-map-floors">
          {floors
            .filter(({ id }) => !floor || id === floor)
            .map(({ id, thai }) => {
              const here = report.devices.filter((device) => device.floor === id)
              const switches = here.filter(({ type }) => type === 'access-switch')
              const aps = here.filter(({ type }) => type === 'access-point')
              const clients = here.filter(
                ({ type }) =>
                  !['router', 'core-switch', 'access-switch', 'access-point'].includes(type),
              )
              const wired = clients.filter((device) => !device.ssid)
              const wifi = clients.filter(
                (device) => device.ssid && !aps.some((ap) => ap.id === device.associatedAp),
              )
              if (!here.length) return null
              return (
                <section key={id} className="vlan-floor-card">
                  <h3>
                    F{id} · {thai}
                  </h3>
                  {switches.map(node)}
                  {aps.map((ap) => (
                    <div className="vlan-branch" key={ap.id}>
                      <Radio size={13} aria-hidden="true" />
                      <div>
                        {node(ap)}
                        {report.devices
                          .filter(({ associatedAp }) => associatedAp === ap.id)
                          .map((client) => (
                            <div className="vlan-leaf" key={client.id}>
                              {node(client)}
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}
                  {wired.length > 0 && (
                    <div className="vlan-branch">
                      <GitBranch size={13} aria-hidden="true" />
                      <div>
                        <small>ผ่านสาย LAN</small>
                        {wired.map(node)}
                      </div>
                    </div>
                  )}
                  {wifi.length > 0 && (
                    <div className="vlan-branch">
                      <Radio size={13} aria-hidden="true" />
                      <div>
                        <small>Wi-Fi ผ่าน AP ต่างชั้นหรือยังไม่เชื่อมต่อ</small>
                        {wifi.map(node)}
                      </div>
                    </div>
                  )}
                </section>
              )
            })}
        </div>
        {active && (
          <aside className="vlan-route-card" aria-label="VLAN device route" ref={routeCard}>
            <h3>
              <Route size={15} /> {active.name}
            </h3>
            <small>
              {active.ip ?? '—'} · {active.floor ? 'ชั้น ' + active.floor : ''}
            </small>
            {active.path ? (
              <ol className="vlan-route-steps">
                <li>
                  <strong>Internet / WAN</strong>
                  <small>{report.wan.external.ip} · ผ่าน Firewall ก่อนเข้า LAN</small>
                </li>
                {active.path.devices.map((id, i) => {
                  const device = devices.get(id)
                  const wire = i > 0 ? links.get(active.path!.links[i - 1]) : undefined
                  return (
                    <li key={id}>
                      <strong>{device?.name ?? id}</strong>
                      <small>
                        {device?.ip ?? '—'}
                        {wire
                          ? ' · ' +
                            (wire.kind === 'wireless'
                              ? 'Wi-Fi'
                              : wire.kind === 'trunk'
                                ? 'Trunk VLAN ' + report.vlan.id
                                : 'สาย LAN')
                          : ''}
                      </small>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <p className="request-warning">ไม่มีเส้นทาง LAN ที่ใช้งานได้จาก MikroTik ไปยังอุปกรณ์นี้</p>
            )}
            {active.wanHttps ? (
              <div className="vlan-wan-tests">
                <button className="secondary" onClick={() => test('inbound')}>
                  <ArrowDownLeft size={14} /> ทดสอบเข้า ·{' '}
                  {outcomeThai[active.wanHttps.inbound.status]}
                </button>
                <button className="secondary" onClick={() => test('outbound')}>
                  <ArrowUpRight size={14} /> ทดสอบออก ·{' '}
                  {outcomeThai[active.wanHttps.outbound.status]}
                </button>
              </div>
            ) : (
              <p className="vlan-map-caption">
                IP ของ{deviceRole(active)}อยู่ VLAN {active.ipVlan ?? '—'} ส่วนอุปกรณ์นี้ส่งต่อ VLAN{' '}
                {report.vlan.id}
              </p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
