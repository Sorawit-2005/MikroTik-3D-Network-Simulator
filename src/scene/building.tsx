import { useMemo } from 'react'
import { SceneLabel } from './SceneLabel'
import { building, floors } from '../config/topology'
import { partitions, roomBounds } from '../config/floorplan'
import { useSimulator } from '../stores/simulator'
import type { Device, Vec3 } from '../types/network'
import { Blocks, type Block } from './geometry'

const concrete = '#aeb7bc'
const graphite = '#2c3c48'
const steel = '#788a94'
const glassBlue = '#87c7d8'
const timber = '#a78061'
const cream = '#c6b9a1'
const roomColors = [
  ['#455665', '#b1b4a7', '#bab2a0', '#b3a994', '#8a9b91'],
  ['#748e99', '#80949e', '#929d9b', '#a6aeb0', '#7d9696'],
  ['#718792', '#b5a895', '#a4a89d', '#88919f', '#7e9792'],
  ['#a79c8c', '#b9a78e', '#9695a0', '#998b79', '#a9a8a2'],
]

export function getElevation(floor: number, exploded: boolean) {
  return floor > 0 ? (floor - 1) * (building.floorHeight + (exploded ? 3 : 0)) : 0
}

export const showFloor = (floor: number, selected: number, isolate: boolean) =>
  floor === 0
    ? selected === 0
    : selected === 0 || selected === floor || (!isolate && floor < selected)

type AddBlock = (at: Vec3, size: Vec3, color: string) => void

function addTable(
  add: AddBlock,
  x: number,
  z: number,
  width: number,
  depth: number,
  finish: string,
) {
  add([x, 0.92, z], [width, 0.12, depth], finish)
  for (const dx of [-0.39, 0.39]) {
    for (const dz of [-0.36, 0.36]) {
      add([x + width * dx, 0.43, z + depth * dz], [0.105, 0.86, 0.105], graphite)
    }
  }
}

function addChair(add: AddBlock, x: number, z: number, finish: string, flipped = false) {
  add([x, 0.47, z], [0.54, 0.14, 0.58], finish)
  add([x, 0.71, z + (flipped ? -0.26 : 0.26)], [0.54, 0.56, 0.12], finish)
  for (const dx of [-0.19, 0.19]) {
    for (const dz of [-0.19, 0.19]) {
      add([x + dx, 0.21, z + dz], [0.065, 0.42, 0.065], graphite)
    }
  }
}

function meeting(add: AddBlock, x: number, z: number, finish: string) {
  addTable(add, x, z, 5.2, 2.05, finish)
  for (const dx of [-1.65, 0, 1.65]) {
    addChair(add, x + dx, z + 1.43, '#526779')
    addChair(add, x + dx, z - 1.43, '#526779', true)
  }
  add([x, 1.01, z], [2.6, 0.055, 0.44], '#43545c')
}

function lounge(add: AddBlock, x: number, z: number, fabric: string) {
  add([x, 0.26, z], [2.85, 0.44, 1.03], graphite)
  add([x, 0.52, z - 0.11], [2.7, 0.24, 0.78], fabric)
  add([x, 0.76, z + 0.45], [2.82, 0.56, 0.23], fabric)
  for (const dx of [-1.33, 1.33]) add([x + dx, 0.62, z], [0.17, 0.38, 0.96], fabric)
  add([x, 0.33, z - 1.42], [1.45, 0.09, 0.61], timber)
  add([x, 0.16, z - 1.42], [0.12, 0.32, 0.31], graphite)
}

function floorShell(floor: (typeof floors)[number]) {
  const shell: Block[] = []
  const furniture: Block[] = []
  const walls: Block[] = []
  const glass: Block[] = []
  const trim: Block[] = []
  const at =
    (list: Block[]): AddBlock =>
    (at, size, color) =>
      list.push({ at, size, color })
  const solid = at(shell),
    wall = at(walls),
    pane = at(glass),
    frame = at(trim),
    item = at(furniture)

  solid([0, -0.36, 0], [36.28, 0.69, 24.28], concrete)
  solid([0, -0.73, 0], [35.86, 0.12, 23.86], graphite)
  solid([0, -0.02, 0], [35.85, 0.105, 23.85], '#8e989b')
  solid([0, -0.41, 12.15], [36.1, 0.05, 0.035], floor.color)
  solid([18.15, -0.41, 0], [0.035, 0.05, 24.1], floor.color)
  for (const sign of [-1, 1]) {
    solid([0, -0.21, 12.17 * sign], [36.3, 0.12, 0.065], '#d7d9d5')
    solid([18.18 * sign, -0.21, 0], [0.065, 0.12, 24.3], '#d7d9d5')
  }

  roomBounds.forEach(([x1, x2, z1, z2], i) => {
    solid(
      [(x1 + x2) / 2, 0.048, (z1 + z2) / 2],
      [x2 - x1 - 0.16, 0.055, z2 - z1 - 0.16],
      roomColors[floor.id - 1][i],
    )
    if (i === 0 && floor.id === 1) {
      solid([(x1 + x2) / 2, 0.064, -6], [9.8, 0.035, 0.12], '#deb367')
    }
    const nearDoor = x2 - (i < 3 ? 2.1 : 3.4)
    const z = i < 3 ? -2 : 2
    for (const dx of [-0.63, 0.63]) {
      frame([nearDoor + dx, 0.86, z], [0.07, 1.72, 0.21], '#59666a')
    }
    frame([nearDoor, 1.72, z], [1.3, 0.07, 0.21], '#59666a')
    solid([nearDoor, 0.087, z], [1.24, 0.03, 0.42], '#c8b795')
  })

  for (const part of partitions) {
    const middle = (part.from + part.to) / 2
    const length = part.to - part.from
    const alongX = part.axis === 'z'
    const hall = part.at === 2 || part.at === -2
    const height = hall ? 0.95 : 1.83
    const pos = (y: number): Vec3 => (alongX ? [middle, y, part.at] : [part.at, y, middle])
    const size = (h: number, thickness: number): Vec3 =>
      alongX ? [length, h, thickness] : [thickness, h, length]
    wall(pos(height / 2), size(height, 0.16), hall ? '#8798a1' : '#9ba6aa')
    frame(pos(height + 0.022), size(0.048, 0.205), '#667982')
    if (hall) pane(pos(1.31), size(0.69, 0.07), glassBlue)
  }

  frame([0, 0.16, -11.89], [36, 0.32, 0.23], graphite)
  frame([-17.92, 0.16, 0], [0.23, 0.32, 23.8], graphite)
  for (const y of [0.46, 1.22, 2.8]) {
    frame([0, y, -11.88], [36, 0.065, 0.15], steel)
    frame([-17.91, y, 0], [0.15, 0.065, 23.8], steel)
  }
  for (let i = 0; i < 12; i++) {
    const x = -16.5 + i * 3
    frame([x - 1.46, 1.56, -11.89], [0.11, 2.52, 0.22], graphite)
    pane([x, 1.66, -11.89], [2.84, 2.28, 0.09], i % 3 === 0 ? '#a9ced7' : glassBlue)
  }
  for (let i = 0; i < 8; i++) {
    const z = -10.5 + i * 3
    frame([-17.92, 1.57, z - 1.46], [0.22, 2.53, 0.11], graphite)
    pane([-17.92, 1.66, z], [0.09, 2.28, 2.84], glassBlue)
  }
  for (const x of [-17.68, -5.98, 5.98, 17.68]) {
    frame([x, 1.42, -11.56], [0.32, 2.84, 0.39], '#c4cacc')
    if (Math.abs(x) > 15) frame([x, 0.55, 11.56], [0.32, 1.1, 0.39], '#b9c2c7')
  }
  wall([0, 2.89, -11.26], [35.7, 0.23, 1.36], graphite)
  if (floor.id === 4) {
    wall([0, 2.93, -10.25], [35.6, 0.24, 1.07], '#a2aeb1')
    frame([0, 3.12, -11.95], [36.28, 0.14, 0.33], '#cccfcb')
  }
  frame([0, 0.14, 11.84], [35.8, 0.27, 0.16], '#647b88')
  frame([17.88, 0.14, 0], [0.16, 0.27, 23.63], '#647b88')
  if (floor.id !== 1) pane([0, 0.53, 11.84], [35.76, 0.5, 0.07], glassBlue)

  solid([0, 0.069, 0], [35.3, 0.055, 3.72], '#b8b6ac')
  for (const z of [-1.72, 1.72]) {
    solid([0, 0.102, z], [34.9, 0.021, 0.07], '#637179')
  }
  for (let i = 0; i < 15; i++) {
    const height = (i + 1) * 0.205
    solid([16.1, height / 2, -2.6 + i * 0.34], [2.13, height, 0.36], i % 2 ? '#86969a' : '#a4b1b2')
  }
  for (const x of [14.99, 17.21]) {
    for (let i = 0; i < 6; i++) {
      frame([x, 0.73 + i * 0.46, -2.64 + i * 0.91], [0.055, 1.36 + i * 0.92, 0.055], steel)
    }
  }
  frame([16.1, 3.06, 2.63], [2.13, 0.18, 0.7], '#a4b1b2')

  if (floor.id === 1) {
    item([1.2, 0.48, 6.4], [5.9, 0.92, 1.2], timber)
    item([1.2, 1.005, 6.4], [6.07, 0.13, 1.38], cream)
    item([1.2, 0.25, 6.995], [5.33, 0.13, 0.055], '#e3bd82')
    for (const x of [8, 12.2]) lounge(item, x, 10.0, '#648e81')
    for (const x of [-15.25, -12.7, -10.15]) {
      item([x, 1.24, -9.65], [1.29, 2.4, 1.63], '#283642')
      item([x, 1.29, -8.81], [1.1, 2.19, 0.07], '#4e6880')
      for (let shelf = 0; shelf < 10; shelf++) {
        item([x, 0.31 + shelf * 0.21, -8.75], [1.02, 0.055, 0.04], '#273644')
        item(
          [x + 0.31, 0.35 + shelf * 0.21, -8.719],
          [0.055, 0.026, 0.03],
          shelf % 3 ? '#61c8ad' : '#e2b480',
        )
      }
    }
  } else if (floor.id === 2) {
    for (const x of [9.0, 12.4]) {
      for (const z of [-9.1, -6.0]) {
        addTable(item, x, z, 2.52, 1.18, '#a0acac')
        addChair(item, x, z + 0.89, '#437f91')
      }
    }
    item([10.7, 1.67, -11.43], [6.85, 1.42, 0.105], '#496a7a')
    item([10.7, 1.71, -11.354], [6.52, 1.21, 0.05], '#c8d4d5')
    for (const x of [2.8, 6.9, 10.9]) addTable(item, x, 8.7, 2.3, 1.45, '#99a5a1')
  } else if (floor.id === 3) {
    meeting(item, -9.45, 9.05, timber)
    for (const x of [-3.85, 1.25]) {
      item([x, 0.62, -10.77], [2.5, 1.18, 0.83], '#8c765e')
      item([x, 1.23, -10.77], [2.75, 0.12, 0.94], '#c0a57f')
      addTable(item, x, -6.35, 2.5, 1.5, '#ae9271')
      addChair(item, x, -5.2, '#586c79')
    }
    lounge(item, 12.7, 10.05, '#749a95')
  } else {
    meeting(item, 7.9, 9.15, '#807060')
    addTable(item, 0.05, -7.45, 3.84, 1.56, '#987556')
    addChair(item, 0.05, -6.2, '#7c655e')
    item([0.03, 0.58, -10.73], [6.75, 1.1, 0.73], '#937b63')
    lounge(item, -12.65, 9.75, '#7e8294')
    lounge(item, 13.9, 10.0, '#827a80')
  }
  if (floor.id > 1) {
    for (const x of [7.7, 12.0]) frame([x, 0.36, 11.28], [0.64, 0.57, 0.64], '#6d7e87')
  }
  return { shell, furniture, walls, glass, trim }
}

const floorMeshes = floors.map(floorShell)

export function Floor({ id, devices }: { id: number; devices: Device[] }) {
  const scene = useSimulator((s) => s.scene)
  const floor = floors[id - 1]
  const mesh = floorMeshes[id - 1]
  const desks = useMemo(() => {
    const result: Block[] = []
    const add: AddBlock = (at, size, color) => {
      result.push({ at, size, color })
    }
    for (const {
      position: [x, , z],
      type,
    } of devices) {
      if (type !== 'desktop' && type !== 'laptop') continue
      addTable(add, x, z, 1.63, 1.1, id === 3 || id === 4 ? '#b19475' : '#a7b2b1')
      addChair(add, x, z + 0.88, id === 4 ? '#6b6678' : '#41687a')
    }
    return result
  }, [devices, id])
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
          <Blocks blocks={mesh.glass} opacity={0.43 * scene.opacity} />
          <Blocks blocks={mesh.trim} opacity={Math.min(1, scene.opacity + 0.22)} />
        </>
      )}
      <SceneLabel at={[-18.9, 0.12, 8.2]} kind="floor" text={'F' + floor.id} color={floor.color} />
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
