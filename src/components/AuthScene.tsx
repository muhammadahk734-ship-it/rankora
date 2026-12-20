import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer, RoundedBox } from '@react-three/drei'
import { useRef } from 'react'
import * as THREE from 'three'

const glass = { roughness: 0.1, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06, iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessRange: [100, 480] as [number, number] }

function Shapes() {
  const g = useRef<THREE.Group>(null!)
  const knot = useRef<THREE.Mesh>(null!)
  useFrame((state, d) => {
    knot.current.rotation.x += d * 0.18
    knot.current.rotation.y += d * 0.24
    const { x, y } = state.pointer
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, x * 0.4, 0.04)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -y * 0.3, 0.04)
  })
  return (
    <group ref={g}>
      <Float speed={1.3} rotationIntensity={0.4} floatIntensity={0.8}>
        <mesh ref={knot} position={[0.2, 0.1, 0]}>
          <torusKnotGeometry args={[0.95, 0.32, 220, 32]} />
          <meshPhysicalMaterial color="#8b5cff" {...glass} sheen={1} sheenColor="#ffb3e6" />
        </mesh>
      </Float>
      <Float speed={2} rotationIntensity={1.2} floatIntensity={1.4}>
        <mesh position={[-2.1, 1.3, -0.8]}>
          <icosahedronGeometry args={[0.5, 0]} />
          <meshPhysicalMaterial color="#b99aff" {...glass} flatShading />
        </mesh>
      </Float>
      <Float speed={1.6} rotationIntensity={1} floatIntensity={1.2}>
        <RoundedBox args={[0.8, 0.8, 0.8]} radius={0.16} smoothness={6} position={[2.1, -1.2, -0.4]} rotation={[0.5, 0.6, 0]}>
          <meshPhysicalMaterial color="#3e0079" {...glass} />
        </RoundedBox>
      </Float>
      <Float speed={2.4} floatIntensity={2}>
        <mesh position={[1.8, 1.6, -1.2]}>
          <sphereGeometry args={[0.32, 48, 48]} />
          <meshPhysicalMaterial color="#ff66c1" {...glass} />
        </mesh>
      </Float>
      <Float speed={1.8} rotationIntensity={0.8} floatIntensity={1.5}>
        <mesh position={[-1.9, -1.5, 0.3]} rotation={[1.1, 0.2, 0]}>
          <torusGeometry args={[0.42, 0.14, 32, 80]} />
          <meshPhysicalMaterial color="#ffad74" {...glass} />
        </mesh>
      </Float>
      <mesh rotation={[1.3, 0, 0]}>
        <torusGeometry args={[2.6, 0.006, 8, 200]} />
        <meshBasicMaterial color="#7d43ff" transparent opacity={0.35} />
      </mesh>
    </group>
  )
}

export default function AuthScene() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 6.5], fov: 45 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 4, 5]} intensity={1.3} />
      <pointLight position={[-4, -2, 3]} intensity={30} color="#ff66c1" />
      <pointLight position={[4, 2, -2]} intensity={25} color="#7d43ff" />
      <Shapes />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 4]} scale={[8, 3, 1]} />
        <Lightformer form="circle" intensity={2.5} color="#cf8aff" position={[-5, 0, 2]} scale={3} />
        <Lightformer form="circle" intensity={2} color="#ffad74" position={[5, -2, 1]} scale={2.5} />
      </Environment>
    </Canvas>
  )
}
