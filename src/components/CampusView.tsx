import { lazy, Suspense } from 'react'
import {
  Box,
  Building2,
  Focus,
  Grid2X2,
  Hash,
  Layers3,
  Move,
  Network,
  Radio,
  RotateCcw,
  Signal,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { floors } from '../config/topology'
import { useSimulator, visibleSceneFloor, type View } from '../stores/simulator'
import { AddressToggle, FlowControls, SceneStep } from './OpenHouseFlow'
import { IconButton, deviceIcons } from './ui'
import { VlanTools, VlanTopology } from './VlanTopology'

const NetworkScene = lazy(() => import('../scene/NetworkScene'))

function TopologyMap() {
  const { topology, select, selected } = useSimulator()
  const node = (id: string, short?: string) => {
    const device = topology.devices.find((d) => d.id === id)
    if (!device) return null
    const Icon = deviceIcons[device.type]
    return (
      <button
        data-node={id}
        className={'topology-node' + (selected === id ? ' chosen' : '')}
        onClick={() => select(id)}
      >
        <Icon size={17} />
        <span>
          {short ?? device.name}
          <small>{device.ip}</small>
        </span>
        <i className={'status-dot ' + device.status} />
      </button>
    )
  }
  return (
    <div className="topology-map">
      <div className="topology-spine">
        {node('internet', 'Internet / ISP')}
        <i className="wire wan" />
        {node('router', 'MikroTik router')}
        <i className="wire trunk" />
        {node('core', 'Core switch')}
      </div>
      <div className="topology-branches">
        {floors.map(({ id, short }) => (
          <div className="topology-branch" key={id}>
            {node('switch-' + id, 'F' + id + ' · ' + short)}
            <div className="topology-leaves">
              {node('ap-' + (id * 2 - 1), 'AP ' + (id * 2 - 1))}
              {node('ap-' + id * 2, 'AP ' + id * 2)}
            </div>
            <span>{topology.devices.filter((d) => d.floor === id).length} devices</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function RfLegend() {
  const rf = useSimulator((s) => s.rf)
  return (
    <div className="rf-legend" data-label-obstruction>
      <Signal size={14} />
      <span>แผนที่ความแรง Wi-Fi · {rf.band} GHz</span>
      <div className="rf-scale" />
      <small>อ่อน −94 dBm</small>
      <small>แรง −50 dBm</small>
      <div className="rf-contours">
        <span>
          <i />
          −67
        </span>
        <span>
          <i />
          −75
        </span>
        <span>
          <i />
          −85 dBm
        </span>
      </div>
    </div>
  )
}

export function CampusView({ navigate }: { navigate: (view: View) => void }) {
  const { view, scene, mode, camera, topology, setView, setScene, setCamera, result, playback } =
    useSimulator()
  const isTopology = view === 'topology' && mode === 'interactive'
  const visibleFloor = useSimulator(visibleSceneFloor)
  const vlan = topology.vlans.find(({ id }) => id === scene.vlan)
  function toggleCoverage() {
    const coverage = !scene.coverage
    if (coverage) {
      if (mode === 'interactive') setView('wlan')
      else navigate('wlan')
      setScene({ coverage, floor: scene.floor || 2 })
      setCamera('top')
    } else setScene({ coverage })
  }
  return (
    <section className="panel campus-panel" id="campus-scene" aria-label="Campus visualization">
      <div className="panel-head campus-head">
        <div className="panel-heading">
          <span className="panel-icon">
            {isTopology ? <Network size={18} /> : <Box size={18} />}
          </span>
          <div>
            <h2>{isTopology ? 'Network topology' : '3D campus view'}</h2>
            <p>{isTopology ? 'แผนผังการเชื่อมต่อเครือข่าย' : 'อาคารมหาวิทยาลัย · 4 ชั้น'}</p>
          </div>
        </div>
        <div className="campus-head-actions">
          <button
            className="secondary address-shortcut"
            aria-label="IP directory"
            title="ค้นหา IP ทุกอุปกรณ์"
            onClick={() => navigate('addresses')}
          >
            <Hash size={15} /> <span>รายการ IP</span>
          </button>
          <div className="segmented scene-tabs" aria-label="Visualization">
            <button
              className={!isTopology ? 'chosen' : ''}
              aria-pressed={!isTopology}
              onClick={() => setView('building')}
            >
              <Box size={15} /> 3D View
            </button>
            <button
              className={isTopology ? 'chosen' : ''}
              aria-pressed={isTopology}
              onClick={() => navigate('topology')}
            >
              <Network size={15} /> Topology
            </button>
          </div>
        </div>
      </div>
      {!isTopology && (
        <div className="scene-footer scene-toolbar">
          <div className="floor-controls" aria-label="Building floors">
            <Layers3 size={16} aria-hidden="true" />
            {[0, ...floors.map(({ id }) => id)].map((floor) => (
              <button
                key={floor}
                className={visibleFloor === floor ? 'chosen' : ''}
                aria-pressed={visibleFloor === floor}
                title={floor ? floors[floor - 1].thai : 'แสดงทุกชั้น'}
                onClick={() =>
                  setScene({
                    floor,
                    followPacket: false,
                    ipLabels: floor || window.innerWidth > 740 ? scene.ipLabels : false,
                  })
                }
              >
                {floor ? 'F' + floor : 'All floors'}
              </button>
            ))}
          </div>
          {vlan && (
            <span className="floor-filter" style={{ color: vlan.color }}>
              VLAN {vlan.id}
            </span>
          )}
          <div className="scene-toggles">
            <button
              title="แสดงหรือซ่อนอาคาร"
              aria-label="แสดงอาคาร"
              aria-pressed={scene.building}
              onClick={() => setScene({ building: !scene.building })}
            >
              <Building2 size={15} />
              <span>อาคาร</span>
            </button>
            <button
              title="แยกชั้นอาคาร"
              aria-label="Exploded floor view"
              aria-pressed={scene.exploded}
              onClick={() => setScene({ exploded: !scene.exploded })}
            >
              <Layers3 size={15} />
              <span>แยกชั้น</span>
            </button>
            <AddressToggle />
            <button
              title="แผนที่สัญญาณ Wi-Fi"
              aria-label="Wi-Fi coverage"
              aria-pressed={scene.coverage}
              onClick={toggleCoverage}
            >
              <Radio size={15} />
              <span>Wi-Fi</span>
            </button>
          </div>
        </div>
      )}
      {isTopology && <VlanTools />}
      {scene.ipLabels && !isTopology && (
        <p className="ip-mobile-hint">บนจอเล็ก แสดงป้าย IP ทีละชั้น · ใช้รายการ IP เพื่อค้นหาทุกอุปกรณ์</p>
      )}
      <div
        className={'viewport' + (isTopology ? ' topology-viewport' : '')}
        aria-label={isTopology ? 'Topology map' : 'Interactive 3D building'}
      >
        {isTopology ? (
          vlan ? (
            <VlanTopology vlan={vlan.id} key={vlan.id} />
          ) : (
            <TopologyMap />
          )
        ) : (
          <>
            <Suspense
              fallback={
                <div className="scene-fallback">
                  <Box size={24} />
                  กำลังโหลดอาคาร…
                </div>
              }
            >
              <NetworkScene />
            </Suspense>
            <div className="viewport-tag" data-label-obstruction>
              <i className="status-dot" />
              {visibleFloor
                ? 'F' + visibleFloor + ' · ' + floors[visibleFloor - 1].short
                : 'CAMPUS MODEL'}
            </div>
            <div className="camera-controls" data-label-obstruction>
              <IconButton icon={RotateCcw} label="Reset camera" onClick={() => setCamera('iso')} />
              <IconButton
                icon={Focus}
                label="Isometric view"
                aria-pressed={camera === 'iso'}
                onClick={() => setCamera('iso')}
              />
              <IconButton
                icon={Grid2X2}
                label="Top-down view"
                aria-pressed={camera === 'top'}
                onClick={() => setCamera('top')}
              />
              <IconButton
                icon={Square}
                label="Front view"
                aria-pressed={camera === 'front'}
                onClick={() => setCamera('front')}
              />
              <span className="camera-divider" />
              <IconButton
                icon={ZoomIn}
                label="Zoom in"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('campus-zoom', { detail: 0.84 }))
                }
              />
              <IconButton
                icon={ZoomOut}
                label="Zoom out"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('campus-zoom', { detail: 1.19 }))
                }
              />
            </div>
            {scene.coverage && <RfLegend />}
            {!result && mode === 'interactive' && (
              <div className="viewport-instructions" data-label-obstruction>
                <Move size={13} /> ลากเพื่อหมุน <span /> เลื่อนเพื่อซูม
              </div>
            )}
            {(result || mode === 'presentation') && (
              <div className="scene-story-overlay">
                {playback === 'stopped' ? (
                  <span className="scene-stopped">หยุดแล้ว · กดเล่นเพื่อเริ่มใหม่</span>
                ) : (
                  <SceneStep />
                )}
                <FlowControls />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
