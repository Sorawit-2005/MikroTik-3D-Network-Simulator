import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Matrix4, Vector3 } from 'three'
import type { Vec3 } from '../types/network'

export interface AddressLabel {
  id: string
  at: Vec3
  text: string
  color: string
  featured: boolean
}

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

const offsets = Array.from({ length: 11 }, (_, i) => i - 5)
  .flatMap((y) => Array.from({ length: 9 }, (_, i) => [i - 4, y] as const))
  .sort(([ax, ay], [bx, by]) => ax * ax * 1.8 + ay * ay - bx * bx * 1.8 - by * by)

function overlaps(a: Rect, b: Rect) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 3 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 2
}

function positionLabel(
  x: number,
  y: number,
  w: number,
  h: number,
  width: number,
  height: number,
  placed: Rect[],
) {
  const minX = w / 2 + 3,
    maxX = Math.max(minX, width - w / 2 - 5)
  const minY = h / 2 + 3,
    maxY = Math.max(minY, height - h / 2 - 5)
  // Use compact offsets so a displaced label still points to the correct physical device.
  for (const [dx, dy] of offsets) {
    const rect = {
      x: Math.round(Math.min(maxX, Math.max(minX, x + dx * (w * 0.42 + 9)))),
      y: Math.round(Math.min(maxY, Math.max(minY, y + dy * (h + 3)))),
      w,
      h,
    }
    if (!placed.some((other) => overlaps(rect, other))) return rect
  }
  // On a small viewport a dense rack can exhaust the nearby slots. Use a free position in the canvas.
  let closest: Rect | undefined
  let shortest = Infinity
  for (let py = minY; py <= maxY; py += h + 3) {
    for (let px = minX; px <= maxX; px += w + 4) {
      const distance = (px - x) ** 2 + (py - y) ** 2
      if (distance >= shortest) continue
      const rect = { x: px, y: py, w, h }
      if (!placed.some((other) => overlaps(rect, other))) {
        closest = rect
        shortest = distance
      }
    }
  }
  return closest
}

export function AddressLabels({ entries }: { entries: AddressLabel[] }) {
  const gl = useThree((state) => state.gl)
  const layout = useRef<
    { label: HTMLSpanElement; leader: HTMLElement; entry: AddressLabel; w: number; h: number }[]
  >([])
  const projection = useMemo(() => new Vector3(), [])
  const world = useMemo(() => new Matrix4(), [])
  const view = useMemo(() => new Matrix4(), [])
  const dimensions = useRef({ w: 0, h: 0, dirty: true })

  useLayoutEffect(() => {
    const parent = gl.domElement.parentElement
    if (!parent) return
    const container = document.createElement('div')
    container.className = 'scene-address-labels'
    container.setAttribute('aria-hidden', 'true')
    parent.appendChild(container)
    layout.current = entries.map((entry) => {
      const label = document.createElement('span')
      const leader = document.createElement('i')
      leader.className = 'scene-address-line'
      leader.style.visibility = 'hidden'
      label.className = 'scene-label-anchor scene-ip-tag' + (entry.featured ? ' featured' : '')
      label.dataset.deviceIp = entry.id
      label.style.setProperty('--ip-accent', entry.color)
      label.style.visibility = 'hidden'
      label.textContent = entry.text
      container.append(leader, label)
      return { entry, label, leader, w: label.offsetWidth, h: label.offsetHeight }
    })
    dimensions.current.dirty = true
    return () => {
      container.remove()
      layout.current = []
    }
  }, [entries, gl])

  useFrame(({ camera, size }) => {
    if (!layout.current.length) return
    const dims = dimensions.current
    const resized = dims.w !== size.width || dims.h !== size.height
    if (
      !dims.dirty &&
      !resized &&
      world.equals(camera.matrixWorld) &&
      view.equals(camera.projectionMatrix)
    )
      return
    dims.dirty = false
    dims.w = size.width
    dims.h = size.height
    world.copy(camera.matrixWorld)
    view.copy(camera.projectionMatrix)
    const canvas = gl.domElement
    const origin = canvas.getBoundingClientRect()
    const occupied: Rect[] = Array.from(
      canvas.closest('.viewport')?.querySelectorAll('[data-label-obstruction]') ?? [],
    )
      .map((element) => element.getBoundingClientRect())
      .filter(({ width, height }) => width > 0 && height > 0)
      .map((rect) => ({
        x: rect.left - origin.left + rect.width / 2,
        y: rect.top - origin.top + rect.height / 2,
        w: rect.width + 6,
        h: rect.height + 5,
      }))
    for (const item of layout.current) {
      if (resized) {
        item.w = item.label.offsetWidth
        item.h = item.label.offsetHeight
      }
      projection.set(...item.entry.at).project(camera)
      const x = ((projection.x + 1) * size.width) / 2
      const y = ((1 - projection.y) * size.height) / 2
      const onScreen =
        projection.z > -1 &&
        projection.z < 1 &&
        x >= 0 &&
        x <= size.width &&
        y >= 0 &&
        y <= size.height
      const rect = onScreen
        ? positionLabel(x, y, item.w, item.h, size.width, size.height, occupied)
        : undefined
      if (!rect) {
        item.label.style.visibility = 'hidden'
        item.leader.style.visibility = 'hidden'
        continue
      }
      occupied.push(rect)
      item.label.style.visibility = 'visible'
      item.label.style.transform =
        'translate3d(' + rect.x + 'px,' + rect.y + 'px,0) translate(-50%,-50%)'
      const dx = rect.x - x,
        dy = rect.y - y,
        distance = Math.hypot(dx, dy)
      if (distance > 10) {
        item.leader.style.width = distance + 'px'
        item.leader.style.transform =
          'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + Math.atan2(dy, dx) + 'rad)'
        item.leader.style.visibility = 'visible'
      } else item.leader.style.visibility = 'hidden'
    }
  })
  return null
}
