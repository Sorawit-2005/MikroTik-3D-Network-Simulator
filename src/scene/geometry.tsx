import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Color, Object3D, type InstancedMesh } from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import type { Vec3 } from '../types/network'

export interface Block {
  at: Vec3
  size: Vec3
  color: string
  rotation?: number
  device?: string
}

export function Blocks({
  blocks,
  opacity = 1,
  emission = 0,
  shape = 'box',
  onSelect,
}: {
  blocks: Block[]
  opacity?: number
  emission?: number
  shape?: 'box' | 'round'
  onSelect?: (id: string) => void
}) {
  const mesh = useRef<InstancedMesh>(null)
  const transform = useMemo(() => new Object3D(), [])
  useLayoutEffect(() => {
    if (!mesh.current) return
    for (const [i, block] of blocks.entries()) {
      transform.position.set(...block.at)
      transform.scale.set(...block.size)
      transform.rotation.y = block.rotation ?? 0
      transform.updateMatrix()
      mesh.current.setMatrixAt(i, transform.matrix)
      mesh.current.setColorAt(i, new Color(block.color))
    }
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [blocks, transform])

  const hit = (event: ThreeEvent<MouseEvent>) => {
    const id = event.instanceId === undefined ? undefined : blocks[event.instanceId]?.device
    if (id && onSelect) {
      event.stopPropagation()
      onSelect(id)
    }
  }
  if (!blocks.length) return null
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, blocks.length]}
      onClick={onSelect ? hit : undefined}
    >
      {shape === 'box' ? <boxGeometry /> : <cylinderGeometry args={[0.5, 0.5, 1, 24]} />}
      <meshStandardMaterial
        color="#ffffff"
        roughness={0.65}
        metalness={0.24}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
        emissive="#33d8ff"
        emissiveIntensity={emission}
      />
    </instancedMesh>
  )
}

export function Ball({
  at,
  size,
  color,
  children,
}: {
  at: Vec3
  size: number
  color: string
  children?: ReactNode
}) {
  return (
    <group position={at}>
      <mesh>
        <sphereGeometry args={[size, 14, 10]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {children}
    </group>
  )
}
