export const roomBounds: [number, number, number, number][] = [
  [-17, -6, -11, -2],
  [-6, 6, -11, -2],
  [6, 17, -11, -2],
  [-17, -2, 2, 11],
  [-2, 17, 2, 11],
]

export const showFloor = (floor: number, selected: number, isolate: boolean) =>
  floor === 0
    ? selected === 0
    : selected === 0 || selected === floor || (!isolate && floor < selected)

export interface Partition {
  axis: 'x' | 'z'
  at: number
  from: number
  to: number
}

/** Interior walls with the doorway spans left open. Coordinates are in meters. */
export const partitions: Partition[] = [
  { axis: 'x', at: -6, from: -11.6, to: -2 },
  { axis: 'x', at: 6, from: -11.6, to: -2 },
  { axis: 'x', at: -2, from: 2, to: 11.8 },
  ...roomBounds.flatMap(([x1, x2], i): Partition[] => {
    const z = i < 3 ? -2 : 2
    const doorway = x2 - (i < 3 ? 2.1 : 3.4)
    return [
      { axis: 'z', at: z, from: x1, to: doorway - 0.6 },
      { axis: 'z', at: z, from: doorway + 0.6, to: x2 },
    ]
  }),
]
