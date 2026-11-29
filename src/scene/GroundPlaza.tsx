import { Blocks, type Block } from './geometry'

const beds: [number, number][] = [
  [-14, 15.7],
  [-8.6, 16.2],
  [10.5, 16.1],
  [15.9, 15.1],
  [21.8, 6.7],
  [21.3, -0.1],
  [-19.7, -10.8],
]
const site: Block[] = [
  { at: [0, -0.95, 2.6], size: [49.6, 0.27, 37.3], color: '#526773' },
  { at: [0, -1.14, 2.6], size: [49.85, 0.13, 37.55], color: '#263947' },
  { at: [0, -0.79, 16.15], size: [35, 0.055, 7.5], color: '#9a9d90' },
  { at: [0, -0.76, 15], size: [7.3, 0.07, 11.0], color: '#b6b3a3' },
  { at: [0, -0.58, 13.2], size: [7.65, 0.3, 2.18], color: '#b4b3a5' },
  { at: [0, -0.4, 12.82], size: [7.65, 0.2, 1.9], color: '#c3bdad' },
  { at: [0, -0.23, 12.44], size: [7.65, 0.18, 1.55], color: '#cac4b5' },
  { at: [0, 2.52, 13.05], size: [8.7, 0.28, 2.4], color: '#6d8592' },
  { at: [0, 2.68, 13.05], size: [8.8, 0.06, 2.47], color: '#b9c7c8' },
]
for (const x of [-4.13, 4.13])
  site.push({ at: [x, 1.09, 13.5], size: [0.18, 2.79, 0.18], color: '#7f9299' })
for (const [x, z] of beds) {
  site.push({ at: [x, -0.68, z], size: [3.38, 0.24, 2.14], color: '#87968b' })
  site.push({ at: [x, -0.53, z], size: [3.17, 0.1, 1.94], color: '#566c55' })
  site.push({ at: [x, 0.08, z], size: [0.17, 1.14, 0.17], color: '#8f7963' })
}
for (let i = 0; i < 13; i++) {
  site.push({ at: [-15.5 + 2.6 * i, -0.75, 17.1], size: [0.036, 0.024, 5.9], color: '#697773' })
}
for (const z of [14.5, 16.8, 19.1])
  site.push({ at: [0, -0.75, z], size: [35.0, 0.024, 0.042], color: '#697773' })

export function GroundPlaza() {
  return (
    <>
      <Blocks blocks={site} />
      {beds.map(([x, z], i) => (
        <group key={x} position={[x, 0.86, z]}>
          <mesh scale={[0.87, 1, 0.85]}>
            <icosahedronGeometry args={[0.88, 1]} />
            <meshStandardMaterial color={i % 2 ? '#5b836b' : '#74927a'} roughness={0.93} />
          </mesh>
          <mesh position={[0.29, 0.33, 0.13]} scale={[0.86, 1, 0.78]}>
            <icosahedronGeometry args={[0.65, 1]} />
            <meshStandardMaterial color="#7d9b72" roughness={0.92} />
          </mesh>
        </group>
      ))}
    </>
  )
}
