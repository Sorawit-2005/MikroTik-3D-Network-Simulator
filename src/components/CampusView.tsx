import { lazy, Suspense } from 'react'
import {
  Box,
  FastForward,
  Pause,
  Play,
  Focus,
  Grid2X2,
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
import { scenarios } from '../simulation/scenarios'
import { useSimulator } from '../stores/simulator'
import { IconButton, deviceIcons } from './ui'

const NetworkScene = lazy(() => import('../scene/NetworkScene'))

function TopologyMap() {
  const topology = useSimulator((s) => s.topology)
  const select = useSimulator((s) => s.select)
  const active = useSimulator((s) => s.selected)
  const node = (id: string, short?: string) => {
    const device = topology.devices.find((d) => d.id === id)
    if (!device) return null
    const Icon = deviceIcons[device.type]
    return (
      <button
        data-node={id}
        className={'topology-node' + (active === id ? ' chosen' : '')}
        onClick={() => select(id)}
      >
        <Icon size={17} />
        <span>{short ?? device.name}</span>
        <i className={device.status === 'offline' ? 'status-dot offline' : 'status-dot'} />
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

function ExhibitionControls() {
  const state = useSimulator()
  const scenario = scenarios.find((entry) => entry.id === state.activeScenario)
  if (state.mode === 'interactive') return null
  const changeScenario = (event: React.ChangeEvent<HTMLSelectElement>) => {
    if (event.target.value) state.run(event.target.value)
  }
  return (
    <div className="exhibit-dock">
      {scenario && (
        <div className="exhibit-caption">
          <div>
            <strong>{scenario.title}</strong>
            <span lang="th">{scenario.thai}</span>
          </div>
          <p>{scenario.description}</p>
        </div>
      )}
      {state.mode === 'presentation' && (
        <div className="exhibit-transport" aria-label="Presentation controls">
          <select
            value={state.activeScenario}
            aria-label="Presentation scenario"
            onChange={changeScenario}
          >
            <option value="" disabled>
              Choose a demo scenario
            </option>
            {scenarios.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
          <IconButton
            icon={state.playback === 'playing' ? Pause : Play}
            label={state.playback === 'playing' ? 'Pause presentation' : 'Play presentation'}
            disabled={!state.result?.hops.length}
            onClick={state.playback === 'playing' ? state.pause : state.play}
          />
          <IconButton
            icon={FastForward}
            label="Step presentation"
            onClick={() => state.next(true)}
            disabled={!state.result?.hops.length || state.playback === 'complete'}
          />
          <IconButton
            icon={RotateCcw}
            label="Replay presentation"
            disabled={!state.result?.hops.length}
            onClick={state.replay}
          />
          <select
            aria-label="Presentation speed"
            value={state.speed}
            onChange={(event) => state.setSpeed(Number(event.target.value))}
          >
            {[0.5, 1, 1.5, 2].map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}

export function CampusView() {
  const view = useSimulator((s) => s.view)
  const scene = useSimulator((s) => s.scene)
  const mode = useSimulator((s) => s.mode)
  const camera = useSimulator((s) => s.camera)
  const topology = useSimulator((s) => s.topology)
  const setView = useSimulator((s) => s.setView)
  const setScene = useSimulator((s) => s.setScene)
  const setCamera = useSimulator((s) => s.setCamera)
  const result = useSimulator((s) => s.result)
  const current = useSimulator((s) => s.hopIndex)
  const playback = useSimulator((s) => s.playback)
  const active = result?.hops[current]
  const isTopology = view === 'topology' && mode === 'interactive'
  const vlan = topology.vlans.find(({ id }) => id === scene.vlan)
  return (
    <section className="panel campus-panel" aria-label="Campus visualization">
      <div className="panel-head campus-head">
        <div className="panel-heading">
          <span className="panel-icon">
            {isTopology ? <Network size={17} /> : <Box size={17} />}
          </span>
          <div>
            <h2>{isTopology ? 'Network topology' : '3D campus view'}</h2>
            <p>
              {isTopology
                ? 'Campus backbone and wireless access'
                : 'University Building · 4 floors'}
            </p>
          </div>
        </div>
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
            onClick={() => {
              useSimulator.getState().setMode('interactive')
              setView('topology')
            }}
          >
            <Network size={15} /> Topology
          </button>
        </div>
      </div>
      <div
        className={'viewport' + (isTopology ? ' topology-viewport' : '')}
        aria-label={isTopology ? 'Topology map' : 'Interactive 3D building'}
      >
        {isTopology ? (
          <TopologyMap />
        ) : (
          <>
            <Suspense
              fallback={
                <div className="scene-fallback">
                  <Box size={24} />
                  Loading the campus model…
                </div>
              }
            >
              <NetworkScene />
            </Suspense>
            <div className="viewport-tag">
              <i className="status-dot" />
              {scene.floor
                ? 'F' + scene.floor + ' · ' + floors[scene.floor - 1].short
                : 'CAMPUS MODEL'}
            </div>
            <div className="camera-controls">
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
            {mode === 'interactive' && (
              <div className="viewport-instructions">
                <Move size={13} /> Drag to orbit <span /> Scroll to zoom
              </div>
            )}
            <ExhibitionControls />
            {active && playback !== 'idle' && (
              <div className={'hop-bubble ' + (active.action === 'drop' ? 'danger' : '')}>
                <i className="status-dot" />
                <span>{active.detail}</span>
              </div>
            )}
            {scene.coverage && (
              <div className="rf-legend">
                <Signal size={13} />
                <span>Estimated RF Coverage — Simulation</span>
                <div className="rf-scale" />
                <small>−94 dBm</small>
                <small>−55 dBm</small>
              </div>
            )}
          </>
        )}
      </div>
      <div className="scene-footer">
        <div className="floor-controls" aria-label="Building floors">
          <Layers3 size={16} aria-hidden="true" />
          {[0, ...floors.map(({ id }) => id)].map((floor) => (
            <button
              key={floor}
              className={scene.floor === floor ? 'chosen' : ''}
              aria-pressed={scene.floor === floor}
              disabled={isTopology}
              title={floor ? floors[floor - 1].name : 'Show all floors'}
              onClick={() => setScene({ floor })}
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
            title="Exploded floor view"
            aria-label="Exploded floor view"
            aria-pressed={scene.exploded}
            disabled={isTopology}
            onClick={() => setScene({ exploded: !scene.exploded })}
          >
            <Layers3 size={15} />
            <span>Exploded</span>
          </button>
          <button
            title="Wi-Fi coverage"
            aria-label="Wi-Fi coverage"
            aria-pressed={scene.coverage}
            disabled={isTopology}
            onClick={() => setScene({ coverage: !scene.coverage })}
          >
            <Radio size={15} />
            <span>Wi-Fi</span>
          </button>
        </div>
      </div>
    </section>
  )
}
