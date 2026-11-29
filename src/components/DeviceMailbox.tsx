import { useState } from 'react'
import { Inbox, Reply } from 'lucide-react'
import { useSimulator } from '../stores/simulator'
import { outcomeThai } from '../simulation/flow'
import { focusComposer } from './ui'

export function DeviceMailbox({ device }: { device: string }) {
  const { history, topology, prepareReply } = useSimulator()
  const [folder, setFolder] = useState<'received' | 'sent'>('received')
  const received = history.filter(
    ({ result }) => result.status === 'delivered' && result.request.destination === device,
  )
  const sent = history.filter(({ result }) => result.request.source === device)
  const incoming = folder === 'received'
  const entries = incoming ? received : sent
  return (
    <section className="device-mailbox" aria-label="กล่องข้อมูลของอุปกรณ์">
      <div className="mail-folders">
        <button aria-pressed={incoming} onClick={() => setFolder('received')}>
          รับแล้ว ({received.length})
        </button>
        <button aria-pressed={!incoming} onClick={() => setFolder('sent')}>
          ส่งออก ({sent.length})
        </button>
      </div>
      {!entries.length && (
        <p className="mail-empty">
          <Inbox size={19} />
          {incoming ? 'ยังไม่มีข้อมูลส่งถึงเครื่องนี้' : 'เครื่องนี้ยังไม่ได้ส่งข้อมูล'}
        </p>
      )}
      {entries.map(({ result, time }, i) => {
        const packet = result.request
        const peer = topology.devices.find(
          (d) => d.id === (incoming ? packet.source : packet.destination),
        )
        return (
          <article className="mail-item" key={time + '-' + i}>
            <strong>
              {incoming ? 'จาก ' : 'ถึง '}
              {peer?.name}
            </strong>
            <small>
              {peer?.ip} · {packet.protocol}
              {packet.port ? '/' + packet.port : ''} · {packet.bytes} B
            </small>
            {packet.payload && <p>{packet.payload}</p>}
            <div>
              <span className={result.status}>{outcomeThai[result.status]}</span>
              {incoming && (
                <button
                  className="secondary"
                  onClick={() => {
                    prepareReply(result)
                    focusComposer()
                  }}
                >
                  <Reply size={14} /> ตอบกลับ
                </button>
              )}
            </div>
          </article>
        )
      })}
      <small>แสดงจากแพ็กเก็ต 50 รายการล่าสุดของรอบสาธิต</small>
    </section>
  )
}
