import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, RoundedBox } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const COLS = 8, ROWS = 5, GAP = 0.62

/** A grid of rounded "keyword" bars that grow in, with a magnifying lens scanning across them. */
function City({ active }: { active: boolean }) {
  const bars = useMemo(() => {
    const out: { x: number; z: number; h: number; delay: number }[] = []
    for (let c = 0; c < COLS; c++)
      for (let r = 0; r < ROWS; r++) {
        const wave = Math.sin(c * 0.9) * 0.5 + Math.cos(r * 1.3) * 0.4
        out.push({ x: (c - (COLS - 1) / 2) * GAP, z: (r - (ROWS - 1) / 2) * GAP, h: 0.35 + Math.abs(wave) * 1.6 + ((c * 7 + r * 3) % 5) * 0.12, delay: (c + r) * 0.06 })
      }
    return out
  }, [])
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const mats = useRef<(THREE.MeshPhysicalMaterial | null)[]>([])
  const lens = useRef<THREE.Group>(null!)
  const t0 = useRef<number | null>(null)
  const base = useMemo(() => new THREE.Color('#d9ccff'), [])
  const hot = useMemo(() => new THREE.Color('#7d43ff'), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame((state) => {
    if (!active) return
    if (t0.current === null) t0.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - t0.current
    // lens path: slow figure-eight over the grid
    const lx = Math.sin(t * 0.45) * 2.0, lz = Math.sin(t * 0.9) * 0.9
    lens.current.position.set(lx, 2.35 + Math.sin(t * 2) * 0.06, lz)
    lens.current.rotation.z = Math.sin(t * 0.45) * 0.15
    bars.forEach((b, i) => {
      const m = refs.current[i], mat = mats.current[i]
      if (!m || !mat) return
      const grow = THREE.MathUtils.clamp((t - b.delay) / 1.2, 0, 1)
      const ease = 1 - Math.pow(1 - grow, 3)
      const d = Math.hypot(b.x - lx, b.z - lz)
      const glow = THREE.MathUtils.clamp(1 - d / 0.9, 0, 1)
      const h = b.h * ease * (1 + glow * 0.25)
      m.scale.y = Math.max(0.001, h)
      m.position.y = h / 2
      tmp.copy(base).lerp(hot, 0.25 + glow * 0.75)
      mat.color.copy(tmp)
      mat.emissive.copy(hot)
      mat.emissiveIntensity = glow * 0.55
    })
  })

  return (
    <group rotation={[0, -0.55, 0]} position={[0, -1.1, 0]}>
      {bars.map((b, i) => (
        <RoundedBox key={i} ref={(el: THREE.Mesh | null) => { refs.current[i] = el }} args={[0.44, 1, 0.44]} radius={0.08} smoothness={4} position={[b.x, 0, b.z]} scale={[1, 0.001, 1]}>
          <meshPhysicalMaterial ref={(el: THREE.MeshPhysicalMaterial | null) => { mats.current[i] = el }} color="#d9ccff" roughness={0.25} clearcoat={1} clearcoatRoughness={0.1} />
        </RoundedBox>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[COLS * GAP + 1.4, ROWS * GAP + 1.4]} />
        <meshStandardMaterial color="#f4f0ff" roughness={1} />
      </mesh>
      <group ref={lens} position={[0, 2.35, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.55, 0.07, 24, 80]} />
          <meshPhysicalMaterial color="#26114a" roughness={0.2} metalness={0.3} clearcoat={1} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 0.02, 64]} />
          <meshPhysicalMaterial color="#edecff" transparent opacity={0.35} roughness={0} iridescence={1} />
        </mesh>
        <mesh position={[0.62, 0, 0.62]} rotation={[Math.PI / 2, 0, -Math.PI / 4]}>
          <cylinderGeometry args={[0.07, 0.07, 0.75, 20]} />
          <meshPhysicalMaterial color="#26114a" roughness={0.2} clearcoat={1} />
        </mesh>
        <pointLight position={[0, -0.6, 0]} intensity={6} distance={2.5} color="#b99aff" />
      </group>
    </group>
  )
}

export default function RankCity3D({ active = true }: { active?: boolean }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 4.6, 8.4], fov: 36 }} frameloop={active ? 'always' : 'never'} gl={{ antialias: true, alpha: true }} onCreated={({ camera }) => camera.lookAt(0, -0.2, 0)}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 3]} intensity={1.6} />
      <pointLight position={[-4, 2, -2]} intensity={18} color="#ff66c1" />
      <City active={active} />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2.5} position={[0, 5, 3]} scale={[8, 3, 1]} />
        <Lightformer form="circle" intensity={2} color="#cf8aff" position={[-5, 1, 2]} scale={3} />
      </Environment>
    </Canvas>
  )
}
