import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/** Fibonacci-distributed "data nodes" on a sphere shell */
function DataNodes({ count = 420, radius = 2.15 }) {
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const a = new THREE.Color('#b99aff'), b = new THREE.Color('#3e0079'), c = new THREE.Color('#ff66c1')
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const t = golden * i
      pos.set([Math.cos(t) * r * radius, y * radius, Math.sin(t) * r * radius], i * 3)
      const mix = i % 23 === 0 ? c : a.clone().lerp(b, Math.random() * 0.8)
      col.set([mix.r, mix.g, mix.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [count, radius])
  useFrame((_, d) => { ref.current.rotation.y += d * 0.06 })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.045} vertexColors sizeAttenuation transparent opacity={0.95} depthWrite={false} />
    </points>
  )
}

function OrbitRing({ radius, tilt, speed, dot = '#7d43ff' }: { radius: number; tilt: [number, number, number]; speed: number; dot?: string }) {
  const g = useRef<THREE.Group>(null!)
  useFrame((_, d) => { g.current.rotation.z += d * speed })
  return (
    <group rotation={tilt}>
      <group ref={g}>
        <mesh>
          <torusGeometry args={[radius, 0.006, 8, 200]} />
          <meshBasicMaterial color="#7d43ff" transparent opacity={0.35} />
        </mesh>
        <mesh position={[radius, 0, 0]}>
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial color={dot} emissive={dot} emissiveIntensity={0.6} roughness={0.25} />
        </mesh>
        <mesh position={[-radius, 0, 0]}>
          <sphereGeometry args={[0.04, 16, 16]} />
          <meshStandardMaterial color="#b99aff" emissive="#b99aff" emissiveIntensity={0.5} />
        </mesh>
      </group>
    </group>
  )
}

function Core() {
  const shell = useRef<THREE.Mesh>(null!)
  const core = useRef<THREE.Mesh>(null!)
  useFrame((state, d) => {
    shell.current.rotation.y -= d * 0.12
    shell.current.rotation.x += d * 0.04
    const s = 1 + Math.sin(state.clock.elapsedTime * 1.4) * 0.015
    core.current.scale.setScalar(s)
  })
  return (
    <>
      <mesh ref={core}>
        <icosahedronGeometry args={[1.25, 12]} />
        <meshPhysicalMaterial
          color="#8b5cff" roughness={0.12} metalness={0.1} clearcoat={1} clearcoatRoughness={0.08}
          iridescence={1} iridescenceIOR={1.4} iridescenceThicknessRange={[120, 520]} sheen={1} sheenColor="#ffb3e6" sheenRoughness={0.4}
        />
      </mesh>
      <mesh ref={shell}>
        <icosahedronGeometry args={[1.65, 1]} />
        <meshBasicMaterial color="#3e0079" wireframe transparent opacity={0.22} />
      </mesh>
    </>
  )
}

function Rig({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!)
  useFrame((state) => {
    const { x, y } = state.pointer
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, x * 0.35, 0.05)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -y * 0.25, 0.05)
  })
  return <group ref={g}>{children}</group>
}

export default function Orb3D() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 6.4], fov: 42 }} gl={{ antialias: true, alpha: true }} style={{ background: 'transparent' }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 5, 5]} intensity={1.4} />
      <pointLight position={[-4, -2, 3]} intensity={30} color="#ff66c1" />
      <pointLight position={[3, -3, -2]} intensity={25} color="#7d43ff" />
      <Rig>
        <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
          <Core />
          <DataNodes />
          <OrbitRing radius={2.55} tilt={[1.2, 0.2, 0]} speed={0.35} />
          <OrbitRing radius={2.85} tilt={[1.75, -0.5, 0.3]} speed={-0.25} dot="#ff66c1" />
          <OrbitRing radius={3.1} tilt={[0.6, 0.9, 0]} speed={0.18} dot="#3e0079" />
        </Float>
      </Rig>
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 4, 4]} scale={[8, 3, 1]} />
        <Lightformer form="circle" intensity={2.5} color="#cf8aff" position={[-5, 0, 2]} scale={3} />
        <Lightformer form="circle" intensity={2} color="#ffad74" position={[5, -2, 1]} scale={2.5} />
        <Lightformer form="rect" intensity={1.5} color="#edecff" position={[0, -4, -3]} scale={[10, 2, 1]} />
      </Environment>
    </Canvas>
  )
}
