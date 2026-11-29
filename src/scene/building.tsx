import { useMemo } from 'react'
import { SceneLabel } from './SceneLabel'
import { building, floors, roomBounds } from '../config/topology'
import { useSimulator } from '../stores/simulator'
import type { Device, Vec3 } from '../types/network'
import { Blocks, type Block } from './geometry'

const base = '#263b52'
const framing = '#426785'
const slate = '#627788'

export function getElevation(floor: number, exploded: boolean) {
  return floor > 0 ? (floor - 1) * (building.floorHeight + (exploded ? 3 : 0)) : 0
}

function floorShell(floor: (typeof floors)[number]) {
  const shell: Block[] = [],
    furniture: Block[] = [],
    walls: Block[] = [],
    glass: Block[] = []
  const box = (list: Block[], at: Vec3, size: Vec3, color: string) => list.push({ at, size, color })
  box(shell, [0, -0.37, 0], [36.25, 0.7, 24.25], '#22394f')
  box(shell, [0, -0.77, 0], [35.6, 0.16, 23.65], '#162936')
  box(shell, [0, -0.02, 0], [35.8, 0.1, 23.8], '#748592')
  box(shell, [0, -0.42, 12.14], [36.2, 0.14, 0.065], floor.color)
  box(shell, [18.1, -0.42, 0], [0.065, 0.14, 24.2], floor.color)

  roomBounds.forEach(([x1, x2, z1, z2], i) => {
    const color = ['#2c4855', '#4c606e', '#566b74', '#5c717f', '#3d5667'][i]
    box(
      shell,
      [(x1 + x2) / 2, 0.048, (z1 + z2) / 2],
      [x2 - x1 - 0.23, 0.065, z2 - z1 - 0.23],
      color,
    )
    if (i < 3) {
      box(walls, [x1 + (x2 - x1) * 0.29, 0.87, -2], [(x2 - x1) * 0.58, 1.72, 0.14], framing)
      box(walls, [x2 - 0.45, 0.87, -2], [0.85, 1.72, 0.14], framing)
      box(glass, [x2 - 1.45, 0.86, -2], [0.65, 1.68, 0.075], '#7bd8eb')
    } else {
      box(walls, [x1 + (x2 - x1) * 0.31, 0.7, 2], [(x2 - x1) * 0.62, 1.38, 0.12], framing)
      box(walls, [x2 - 1.3, 0.64, 2], [2.4, 1.26, 0.12], framing)
    }
  })

  for (const x of [-17.85, -6, 6, 17.85]) box(walls, [x, 1.12, -6.9], [0.16, 2.24, 10.1], base)
  box(walls, [-2, 0.74, 6.9], [0.14, 1.45, 9.9], base)
  box(walls, [0, 0.31, -11.85], [36, 0.62, 0.16], base)
  box(walls, [0, 2.8, -11.85], [36, 0.25, 0.23], framing)
  box(walls, [-17.9, 2.8, 0], [0.25, 0.25, 23.7], framing)
  box(walls, [-17.9, 0.31, 0], [0.19, 0.62, 23.7], base)
  for (let i = 0; i < 12; i++) {
    const x = -16.5 + i * 3
    box(walls, [x - 1.46, 1.55, -11.85], [0.12, 2.48, 0.19], framing)
    box(glass, [x, 1.63, -11.85], [2.78, 1.92, 0.17], '#79bacd')
  }
  for (let i = 0; i < 8; i++) {
    const z = -10.5 + i * 3
    box(walls, [-17.9, 1.55, z - 1.4], [0.19, 2.48, 0.13], framing)
    box(glass, [-17.9, 1.63, z], [0.17, 1.92, 2.75], '#80c8d7')
  }
  for (const x of [-17.7, 17.7]) {
    for (const z of [-11.65, 11.65]) {
      box(walls, [x, 1.51, z], [0.38, 3.02, 0.38], slate)
    }
  }
  box(walls, [0, 2.9, -11.24], [35.7, 0.19, 1.14], '#425a70')
  box(walls, [0, 0.19, 11.82], [35.8, 0.37, 0.13], '#41596c')
  box(walls, [17.87, 0.19, 0], [0.13, 0.37, 23.76], '#41596c')
  box(glass, [0, 0.65, 11.83], [35.75, 0.54, 0.08], '#74bdce')
  for (let i = 0; i < 14; i++) {
    const h = (i + 1) * 0.22
    box(shell, [16.25, h / 2, -1.6 + i * 0.32], [2.1, h, 0.35], i % 2 ? '#536d83' : '#607489')
  }
  box(shell, [15.05, 2.0, 0.56], [0.08, 0.1, 5.0], '#92a6b6')
  for (let i = 0; i < 10; i++) box(shell, [-16 + i * 3.4, 0.065, 0], [1.4, 0.04, 0.08], '#a1bbc5')
  for (const x of [-12, -4, 4, 12]) {
    box(furniture, [x, 0.34, 10.05], [2.45, 0.58, 0.73], floor.id % 2 ? '#5896a2' : '#616f8f')
    box(furniture, [x, 0.69, 10.3], [2.5, 0.28, 0.18], '#374f64')
    box(furniture, [x + 1.7, 0.38, 10.1], [0.65, 0.69, 0.65], '#556b81')
    box(furniture, [x + 1.7, 0.87, 10.1], [0.53, 0.38, 0.54], '#447f74')
  }
  for (const x of [1, 6, 11]) {
    box(furniture, [x, 0.83, 5.5], [2.05, 0.16, 1.1], '#7b98a5')
    box(furniture, [x, 0.4, 5.5], [1.75, 0.76, 0.14], '#3b5264')
  }
  if (floor.id === 1) {
    box(furniture, [1.6, 0.58, -5.15], [5.7, 1.13, 1.22], '#7296a6')
    box(furniture, [1.6, 1.18, -5.15], [5.9, 0.18, 1.38], '#a0b7c2')
    for (const x of [-14, -10.7]) {
      box(furniture, [x, 1.24, -8.85], [1.15, 2.43, 1.72], '#193144')
      for (let shelf = 0; shelf < 5; shelf++)
        box(
          furniture,
          [x, 0.5 + shelf * 0.33, -7.96],
          [0.94, 0.11, 0.08],
          shelf === 4 ? '#48aac2' : '#3e5f78',
        )
    }
  }
  return { shell, furniture, walls, glass }
}

const floorMeshes = floors.map(floorShell)
export const showFloor = (floor: number, selected: number, hideUpper: boolean) =>
  floor === 0
    ? selected === 0
    : selected === 0 || selected === floor || (!hideUpper && floor < selected)

export function Floor({ id, devices }: { id: number; devices: Device[] }) {
  const scene = useSimulator((s) => s.scene)
  const floor = floors[id - 1]
  const mesh = floorMeshes[id - 1]
  const desks = useMemo(
    () =>
      devices.flatMap(({ position: [x, , z], type }): Block[] => {
        if (type !== 'desktop' && type !== 'laptop') return []
        return [
          { at: [x, 0.96, z], size: [1.65, 0.14, 1.13], color: '#8d9ca1' },
          { at: [x, 0.47, z], size: [1.3, 0.82, 0.16], color: '#435b6e' },
          { at: [x, 0.51, z + 0.87], size: [0.65, 0.17, 0.64], color: '#39788a' },
          { at: [x, 0.76, z + 1.13], size: [0.65, 0.52, 0.12], color: '#39788a' },
        ]
      }),
    [devices],
  )

  return (
    <group position-y={getElevation(id, scene.exploded)}>
      <Blocks blocks={mesh.shell} />
      {scene.furniture && (
        <>
          <Blocks blocks={mesh.furniture} />
          <Blocks blocks={desks} />
        </>
      )}
      {scene.walls && (
        <>
          <Blocks blocks={mesh.walls} opacity={scene.opacity} />
          <Blocks blocks={mesh.glass} opacity={scene.opacity * 0.42} />
        </>
      )}
      <SceneLabel at={[-18.7, 0.1, 8.2]} kind="floor" text={'F' + floor.id} color={floor.color} />
      {scene.roomLabels &&
        roomBounds.map(([x1, x2, z1, z2], index) => (
          <SceneLabel
            key={index}
            at={[(x1 + x2) / 2, 0.45, (z1 + z2) / 2]}
            kind="room"
            text={floor.rooms[index]}
          />
        ))}
    </group>
  )
}
