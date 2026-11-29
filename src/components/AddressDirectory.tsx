import { useState } from 'react'
import { Search } from 'lucide-react'
import { floors } from '../config/topology'
import { deviceRole } from '../simulation/flow'
import { useSimulator } from '../stores/simulator'
import { deviceIcons, scrollToCampusOnMobile } from './ui'

export function AddressDirectory() {
  const { topology, setView, setScene, setCamera, select } = useSimulator()
  const [query, setQuery] = useState('')
  const [floor, setFloor] = useState('all')
  const term = query.trim().toLocaleLowerCase()
  const matches = topology.devices.filter(
    (device) =>
      (floor === 'all' || device.floor === Number(floor)) &&
      [device.name, device.ip, deviceRole(device), device.room].some((label) =>
        label?.toLocaleLowerCase().includes(term),
      ),
  )
  return (
    <div className="address-directory">
      <label className="field-label">
        <span>
          <Search size={14} /> ค้นหาชื่อหรือเลข IP
        </span>
        <input
          type="search"
          value={query}
          onChange={({ target }) => setQuery(target.value)}
          placeholder="192.168.20.10"
        />
      </label>
      <label className="field-label">
        ชั้น
        <select value={floor} onChange={({ target }) => setFloor(target.value)}>
          <option value="all">ทุกอุปกรณ์</option>
          {floors.map(({ id, thai }) => (
            <option key={id} value={id}>
              ชั้น {id} · {thai}
            </option>
          ))}
          <option value={0}>อินเทอร์เน็ตจำลอง</option>
        </select>
      </label>
      <p className="address-count" role="status">
        {matches.length} / {topology.devices.length} อุปกรณ์
      </p>
      <ul className="address-list">
        {matches.map((device) => {
          const Icon = deviceIcons[device.type]
          return (
            <li key={device.id}>
              <button
                onClick={() => {
                  select(device.id)
                  setView('building')
                  setScene({ floor: device.floor })
                  setCamera('iso', device.id)
                  scrollToCampusOnMobile()
                }}
              >
                <Icon size={17} />
                <span>
                  <strong>{device.name}</strong>
                  <small>
                    {device.floor ? 'ชั้น ' + device.floor + ' · ' : ''}
                    {deviceRole(device)}
                  </small>
                </span>
                <code>{device.ip ?? '—'}</code>
              </button>
            </li>
          )
        })}
      </ul>
      {!matches.length && <p className="muted">ไม่พบอุปกรณ์ในรายการนี้</p>}
    </div>
  )
}
