import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Float, Lightformer } from '@react-three/drei'
import { useRef } from 'react'
import * as THREE from 'three'

const metal = { metalness: 1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 }

function Coin({ position, color, speed = 1, scale = 1 }: { position: [number, number, number]; color: string; speed?: number; scale?: number }) {
  const m = useRef<THREE.Group>(null!)
  useFrame((_, d) => { m.current.rotation.y += d * speed })
  return (
    <Float speed={1.4 * speed} rotationIntensity={0.5} floatIntensity={1.2}>
      <group ref={m} position={position} scale={scale}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.12, 64]} />
          <meshPhysicalMaterial color={color} {...metal} />
        </mesh>
        <mesh position={[0, 0, 0.065]}>
          <torusGeometry args={[0.4, 0.03, 16, 64]} />
          <meshPhysicalMaterial color="#ffffff" {...metal} />
        </mesh>
        <mesh position={[0, 0, -0.065]}>
          <torusGeometry args={[0.4, 0.03, 16, 64]} />
          <meshPhysicalMaterial color="#ffffff" {...metal} />
        </mesh>
      </group>
    </Float>
  )
}

function Scene() {
  const g = useRef<THREE.Group>(null!)
  const ico = useRef<THREE.Mesh>(null!)
  useFrame((state, d) => {
    ico.current.rotation.x += d * 0.08
    ico.current.rotation.y += d * 0.12
    const { x, y } = state.pointer
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, x * 0.25, 0.04)
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -y * 0.2, 0.04)
  })
  return (
    <group ref={g}>
      <mesh ref={ico} position={[0, 0, -2.5]}>
        <icosahedronGeometry args={[3.2, 1]} />
        <meshBasicMaterial color="#7d43ff" wireframe transparent opacity={0.18} />
      </mesh>
      <Coin position={[-2.6, 1.7, 0]} color="#b99aff" speed={0.9} />
      <Coin position={[2.7, 1.9, -0.6]} color="#ffad74" speed={1.2} scale={0.8} />
      <Coin position={[-2.9, -1.9, -0.4]} color="#ff66c1" speed={1.1} scale={0.7} />
      <Coin position={[2.5, -1.7, 0.3]} color="#8b5cff" speed={0.8} scale={0.9} />
      <Float speed={2} floatIntensity={2}>
        <mesh position={[0.4, 2.6, -1]}>
          <sphereGeometry args={[0.18, 32, 32]} />
          <meshPhysicalMaterial color="#ffffff" iridescence={1} roughness={0.05} clearcoat={1} />
        </mesh>
      </Float>
      <mesh rotation={[1.35, 0, 0]}>
        <torusGeometry args={[3.4, 0.008, 8, 200]} />
        <meshBasicMaterial color="#b99aff" transparent opacity={0.4} />
      </mesh>
    </group>
  )
}

export default function CheckoutScene() {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 7], fov: 45 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 4, 5]} intensity={1.4} />
      <pointLight position={[-4, -2, 3]} intensity={30} color="#ff66c1" />
      <pointLight position={[4, 3, 2]} intensity={25} color="#7d43ff" />
      <Scene />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 4]} scale={[8, 3, 1]} />
        <Lightformer form="circle" intensity={2.5} color="#cf8aff" position={[-5, 0, 2]} scale={3} />
        <Lightformer form="circle" intensity={2} color="#ffad74" position={[5, -2, 1]} scale={2.5} />
      </Environment>
    </Canvas>
  )
}
