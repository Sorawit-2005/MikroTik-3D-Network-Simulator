import { useState } from 'react'
import { defaultPolicy, publishedHttps } from '../simulation/firewall'
import { useSimulator } from '../stores/simulator'
import type { BlockRule } from '../types/network'
import { Switch } from './ui'

export function FirewallPolicy() {
  const {
    topology,
    setDemonstration,
    addBlock,
    toggleBlock,
    removeBlock,
    addPublished,
    togglePublished,
    removePublished,
  } = useSimulator()
  const policy = topology.policy ?? defaultPolicy()
  const [device, setDevice] = useState('phone-1-3')
  const [peer, setPeer] = useState('')
  const [scope, setScope] = useState<BlockRule['scope']>('all')
  const [target, setTarget] = useState('server-1')
  const [protocol, setProtocol] = useState<'TCP' | 'UDP'>('TCP')
  const [port, setPort] = useState('443')
  const [error, setError] = useState('')
  const name = (id: string) => topology.devices.find((d) => d.id === id)?.name ?? id
  const options = topology.devices.filter((d) => d.type !== 'internet')
  const devices = (excluded?: string) =>
    options
      .filter((d) => d.id !== excluded)
      .map((d) => (
        <option key={d.id} value={d.id}>
          {d.name} · {d.ip}
        </option>
      ))
  return (
    <div className="firewall-policy">
      <p className="panel-description">
        ปกติทุก VLAN ในตึกคุยกันและออกเน็ตได้ กฎบล็อกที่เปิดไว้มีผลทั้งส่งและรับ รวมคำตอบกลับ
      </p>
      <Switch
        label="สาธิต Firewall แบบแยก VLAN"
        checked={policy.demonstration}
        onChange={setDemonstration}
      />
      {policy.demonstration && (
        <p className="policy-note">
          ใช้กฎ Guest isolation และสิทธิ์ข้าม VLAN แบบองค์กร เมื่อต้องการกลับไปทดลองส่งทั่วไปให้ปิดสวิตช์นี้
        </p>
      )}
      <form
        className="policy-editor"
        onSubmit={(event) => {
          event.preventDefault()
          if (device === peer) return
          addBlock({
            device,
            peer: peer || undefined,
            scope,
            name: name(device) + ' ↔ ' + (peer ? name(peer) : 'ทุกเครื่อง'),
          })
        }}
      >
        <h3>บล็อกการติดต่อ</h3>
        <label className="field-label">
          เครื่องที่จะบล็อก
          <select
            aria-label="เครื่องที่จะบล็อก"
            value={device}
            onChange={({ target }) => {
              setDevice(target.value)
              if (peer === target.value) setPeer('')
            }}
          >
            {devices()}
          </select>
        </label>
        <label className="field-label">
          ติดต่อกับ
          <select
            aria-label="คู่เครื่องที่จะบล็อก"
            value={peer}
            onChange={({ target }) => {
              setPeer(target.value)
              if (target.value && scope === 'wan') setScope('lan')
            }}
          >
            <option value="">ทุกเครื่อง</option>
            {devices(device)}
          </select>
        </label>
        <label className="field-label">
          ขอบเขต
          <select
            aria-label="ขอบเขตการบล็อก"
            value={scope}
            onChange={({ target }) => setScope(target.value as BlockRule['scope'])}
          >
            <option value="all">ในตึกและอินเทอร์เน็ต</option>
            <option value="lan">ภายในตึก</option>
            <option value="wan" disabled={!!peer}>
              อินเทอร์เน็ต
            </option>
          </select>
        </label>
        <p className="policy-note">
          เครื่องใน VLAN เดียวกันจะถูกบล็อกที่สวิตช์หรือ AP ส่วนข้าม VLAN และ WAN จะตรวจที่ MikroTik
        </p>
        <button type="submit" className="secondary">
          เพิ่มกฎบล็อก
        </button>
      </form>
      <div className="policy-entries" aria-label="รายการกฎบล็อก">
        {!policy.blocks.length && <p className="muted">ยังไม่มีกฎบล็อกเครื่อง</p>}
        {policy.blocks.map((r) => (
          <article className="policy-entry" key={r.id}>
            <Switch label={r.name} checked={r.enabled} onChange={() => toggleBlock(r.id)} />
            <small>
              {r.scope === 'all' ? 'ในตึกและอินเทอร์เน็ต' : r.scope === 'lan' ? 'ภายในตึก' : 'อินเทอร์เน็ต'}{' '}
              · ทั้งสองทิศทาง
            </small>
            <button type="button" className="secondary" onClick={() => removeBlock(r.id)}>
              ลบกฎ
            </button>
          </article>
        ))}
      </div>
      <form
        className="policy-editor"
        onSubmit={(event) => {
          event.preventDefault()
          setError(
            addPublished({ device: target, protocol, port: Number(port) })
              ? ''
              : 'โปรโตคอลและพอร์ตนี้มีรายการแล้ว กรุณาลบรายการเดิมก่อนเปลี่ยนเครื่อง',
          )
        }}
      >
        <h3>เปิดบริการรับจากอินเทอร์เน็ต</h3>
        <p className="policy-note">
          WAN {publishedHttps.publicIp} ใช้พอร์ตที่เลือกส่งต่อไปยัง IP ของเครื่องนี้
          คำตอบของการออกเน็ตได้รับอนุญาตตามการเชื่อมต่อเดิม
        </p>
        <label className="field-label">
          เครื่องรับจากภายนอก
          <select
            aria-label="เครื่องรับจากภายนอก"
            value={target}
            onChange={(e) => {
              setTarget(e.target.value)
              setError('')
            }}
          >
            {devices()}
          </select>
        </label>
        <label className="field-label">
          โปรโตคอล
          <select
            aria-label="โปรโตคอลบริการขาเข้า"
            value={protocol}
            onChange={(e) => {
              setProtocol(e.target.value as 'TCP' | 'UDP')
              setError('')
            }}
          >
            <option>TCP</option>
            <option>UDP</option>
          </select>
        </label>
        <label className="field-label">
          พอร์ตบริการ
          <input
            aria-label="พอร์ตบริการขาเข้า"
            type="number"
            min="1"
            max="65535"
            required
            value={port}
            onChange={(e) => {
              setPort(e.target.value)
              setError('')
            }}
          />
        </label>
        {error && (
          <p className="request-warning" role="status">
            {error}
          </p>
        )}
        <button className="secondary" type="submit">
          เปิดบริการขาเข้า
        </button>
      </form>
      <div className="policy-entries" aria-label="รายการบริการขาเข้า">
        {!policy.published.length && <p className="muted">การเชื่อมต่อใหม่จากภายนอกยังปิดอยู่</p>}
        {policy.published.map((r) => (
          <article className="policy-entry" key={r.id}>
            <Switch
              label={name(r.device) + ' · ' + r.protocol + '/' + r.port}
              checked={r.enabled}
              onChange={() => togglePublished(r.id)}
            />
            <button className="secondary" type="button" onClick={() => removePublished(r.id)}>
              ลบบริการ
            </button>
          </article>
        ))}
      </div>
    </div>
  )
}
