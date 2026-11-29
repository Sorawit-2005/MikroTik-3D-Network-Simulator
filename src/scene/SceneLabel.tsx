import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3, type Group } from 'three'
import type { Vec3 } from '../types/network'

export function SceneLabel({
  at,
  kind,
  text,
  color,
}: {
  at: Vec3
  kind: 'floor' | 'room' | 'device'
  text: string
  color?: string
}) {
  const anchor = useRef<Group>(null)
  const element = useRef<HTMLSpanElement | null>(null)
  const gl = useThree((state) => state.gl)
  const projected = useMemo(() => new Vector3(), [])
  useLayoutEffect(() => {
    const label = document.createElement('span')
    label.textContent = text
    label.className = 'scene-label-anchor scene-' + kind + '-tag'
    label.style.visibility = 'hidden'
    label.setAttribute('aria-hidden', 'true')
    if (color) label.style.setProperty(kind === 'floor' ? '--floor-color' : 'color', color)
    gl.domElement.parentElement?.append(label)
    element.current = label
    return () => {
      element.current = null
      label.remove()
    }
  }, [color, gl, kind, text])
  useFrame(({ camera, size }) => {
    const label = element.current
    if (!label || !anchor.current) return
    anchor.current.getWorldPosition(projected)
    projected.project(camera)
    const x = Math.round(((projected.x + 1) * size.width) / 2)
    const y = Math.round(((1 - projected.y) * size.height) / 2)
    const visible =
      projected.z > -1 && projected.z < 1 && x >= 0 && x <= size.width && y >= 0 && y <= size.height
    const visibility = visible ? 'visible' : 'hidden'
    if (label.style.visibility !== visibility) label.style.visibility = visibility
    if (!visible) return
    const transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)'
    if (label.style.transform !== transform) label.style.transform = transform
  })
  return <group ref={anchor} position={at} />
}
