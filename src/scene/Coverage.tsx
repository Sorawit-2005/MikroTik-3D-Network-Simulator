import { useDeferredValue, useEffect, useMemo } from 'react'
import { CanvasTexture, LinearFilter, SRGBColorSpace } from 'three'
import { building, floors } from '../config/topology'
import { signalAt, type RfSettings } from '../simulation/wireless'
import { useSimulator } from '../stores/simulator'
import type { Device, Topology } from '../types/network'
import { getElevation, showFloor } from './building'

const samplesX = 144
const samplesZ = 96
const displayScale = 3
const colorStops = [
  { level: -94, rgb: [70, 92, 248] },
  { level: -85, rgb: [50, 154, 249] },
  { level: -75, rgb: [41, 222, 202] },
  { level: -67, rgb: [132, 239, 134] },
  { level: -50, rgb: [255, 223, 104] },
]
const contourLevels = [-85, -75, -67]
const contourColors = ['#97c8ff', '#65ffe2', '#fff7b3']

function drawContours(context: CanvasRenderingContext2D, readings: Float32Array) {
  context.save()
  context.scale(displayScale, displayScale)
  context.lineWidth = 0.48
  context.lineCap = 'round'
  for (const [index, level] of contourLevels.entries()) {
    context.strokeStyle = contourColors[index]
    context.beginPath()
    for (let row = 0; row < samplesZ - 1; row++) {
      for (let col = 0; col < samplesX - 1; col++) {
        const i = col + row * samplesX
        const a = readings[i],
          b = readings[i + 1]
        const c = readings[i + 1 + samplesX],
          d = readings[i + samplesX]
        const x = col + 0.5,
          z = row + 0.5
        const points: [number, number][] = []
        if (a < level !== b < level) points.push([x + (level - a) / (b - a), z])
        if (b < level !== c < level) points.push([x + 1, z + (level - b) / (c - b)])
        if (d < level !== c < level) points.push([x + (level - d) / (c - d), z + 1])
        if (a < level !== d < level) points.push([x, z + (level - a) / (d - a)])
        for (let p = 0; p + 1 < points.length; p += 2) {
          context.moveTo(...points[p])
          context.lineTo(...points[p + 1])
        }
      }
    }
    context.stroke()
  }
  context.restore()
}

function mapTexture(aps: Device[], floor: number, rf: RfSettings) {
  const canvas = document.createElement('canvas')
  canvas.width = samplesX
  canvas.height = samplesZ
  const context = canvas.getContext('2d')
  if (!context) return
  const image = context.createImageData(samplesX, samplesZ)
  const readings = new Float32Array(samplesX * samplesZ)
  for (let row = 0; row < samplesZ; row++) {
    const z = ((row + 0.5) / samplesZ - 0.5) * building.depth
    for (let col = 0; col < samplesX; col++) {
      const x = ((col + 0.5) / samplesX - 0.5) * building.width
      let best = -120
      for (const ap of aps) best = Math.max(best, signalAt(ap, [x, 0.15, z], floor, rf))
      readings[col + row * samplesX] = best
    }
  }
  for (let row = 0; row < samplesZ; row++) {
    for (let col = 0; col < samplesX; col++) {
      const index = col + row * samplesX
      const strength = readings[index]
      if (strength < -94) continue
      const next = Math.max(
        1,
        colorStops.findIndex(({ level }) => level > strength),
      )
      const high = strength >= -50 ? colorStops.at(-1)! : colorStops[next]
      const low = strength >= -50 ? high : colorStops[next - 1]
      const fraction =
        high.level === low.level ? 0 : (strength - low.level) / (high.level - low.level)
      const offset = index * 4
      for (let channel = 0; channel < 3; channel++) {
        image.data[offset + channel] =
          low.rgb[channel] + (high.rgb[channel] - low.rgb[channel]) * fraction
      }
      image.data[offset + 3] = 84 + Math.min(48, (strength + 94) * 1.12)
    }
  }
  context.putImageData(image, 0, 0)
  const rendered = document.createElement('canvas')
  rendered.width = samplesX * displayScale
  rendered.height = samplesZ * displayScale
  const renderContext = rendered.getContext('2d')
  if (!renderContext) return
  renderContext.imageSmoothingEnabled = true
  renderContext.drawImage(canvas, 0, 0, rendered.width, rendered.height)
  drawContours(renderContext, readings)
  const texture = new CanvasTexture(rendered)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  return texture
}

export function Coverage({ topology }: { topology: Topology }) {
  const { floor, exploded, hideUpper, ap } = useSimulator((s) => s.scene)
  const rf = useDeferredValue(useSimulator((s) => s.rf))
  const aps = useMemo(
    () =>
      topology.devices.filter(
        (device) =>
          device.type === 'access-point' &&
          device.status !== 'offline' &&
          (!ap || ap === device.id),
      ),
    [ap, topology],
  )
  const maps = useMemo(() => {
    if (!aps.length) return []
    return floors
      .filter(({ id }) => showFloor(id, floor, hideUpper))
      .map(({ id }) => ({
        id,
        texture: mapTexture(aps, id, rf),
      }))
  }, [aps, floor, hideUpper, rf])
  useEffect(() => () => maps.forEach(({ texture }) => texture?.dispose()), [maps])

  return (
    <>
      {maps.map(
        ({ id, texture }) =>
          texture && (
            <mesh
              key={id}
              position={[0, getElevation(id, exploded) + 0.115, 0]}
              rotation-x={-Math.PI / 2}
              renderOrder={2}
            >
              <planeGeometry args={[building.width, building.depth]} />
              <meshBasicMaterial
                map={texture}
                transparent
                depthWrite={false}
                toneMapped={false}
                polygonOffset
                polygonOffsetFactor={-2}
              />
            </mesh>
          ),
      )}
      {aps
        .filter((device) => showFloor(device.floor, floor, hideUpper))
        .map((device) => (
          <mesh
            key={device.id}
            position={[
              device.position[0],
              getElevation(device.floor, exploded) + 0.135,
              device.position[2],
            ]}
            rotation-x={-Math.PI / 2}
            renderOrder={3}
          >
            <ringGeometry args={[0.68, 0.76, 36]} />
            <meshBasicMaterial
              color="#b8fff0"
              transparent
              opacity={0.94}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
    </>
  )
}
