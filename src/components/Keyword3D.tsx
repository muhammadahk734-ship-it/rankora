import { Canvas, useFrame } from '@react-three/fiber'
import { Html, OrbitControls, RoundedBox } from '@react-three/drei'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { KeywordIdea } from '../lib/api'
import { INTENT_ORDER, estVolume, fmtVol } from '../lib/kw'
import { difficultyColor, difficultyLabel } from './ui'

const LANE = 1.5
const SPAN = 10

interface Bar { k: KeywordIdea; x: number; z: number; h: number; vol: number; color: string; delay: number }

function Column({ b, active, dim, onHover }: { b: Bar; active: boolean; dim: boolean; onHover: (b: Bar | null) => void }) {
  const g = useRef<THREE.Group>(null!)
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const t = useRef(0)
  useFrame((_, d) => {
    t.current += d
    const grow = THREE.MathUtils.clamp((t.current - b.delay) / 0.9, 0, 1)
    const e = 1 - Math.pow(1 - grow, 3)
    g.current.scale.y = THREE.MathUtils.lerp(g.current.scale.y, Math.max(0.001, e), 0.25)
    mat.current.emissiveIntensity = THREE.MathUtils.lerp(mat.current.emissiveIntensity, active ? 0.9 : 0.08, 0.2)
    mat.current.opacity = THREE.MathUtils.lerp(mat.current.opacity, dim ? 0.25 : 1, 0.2)
  })
  return (
    <group ref={g} position={[b.x, 0, b.z]} scale={[1, 0.001, 1]}>
      <RoundedBox args={[0.26, b.h, 0.26]} radius={0.05} smoothness={3} position={[0, b.h / 2, 0]}
        onPointerOver={(e) => { e.stopPropagation(); onHover(b) }} onPointerOut={() => onHover(null)}>
        <meshStandardMaterial ref={mat} color={b.color} emissive={b.color} emissiveIntensity={0.08} roughness={0.35} metalness={0.15} transparent />
      </RoundedBox>
    </group>
  )
}

function Scene({ ideas, onHover, hover }: { ideas: KeywordIdea[]; hover: Bar | null; onHover: (b: Bar | null) => void }) {
  const bars = useMemo<Bar[]>(() => {
    const top = [...ideas].sort((a, b) => estVolume(b) - estVolume(a)).slice(0, 70)
    const maxLog = Math.log10(Math.max(100, ...top.map(estVolume)))
    const used = new Map<string, number>()
    return top.map((k, i) => {
      const lane = INTENT_ORDER.indexOf(k.intent)
      const vol = estVolume(k)
      const slot = `${lane}:${Math.round(k.difficulty / 3)}`
      const n = used.get(slot) ?? 0
      used.set(slot, n + 1)
      return {
        k, vol,
        x: (k.difficulty / 100) * SPAN - SPAN / 2 + (n % 2 ? 0.14 : 0) * Math.ceil(n / 2),
        z: (lane - 1.5) * LANE + ((n % 3) - 1) * 0.32,
        h: 0.2 + (Math.log10(vol) / maxLog) * 2.6,
        color: difficultyColor(k.difficulty),
        delay: 0.15 + i * 0.02,
      }
    })
  }, [ideas])

  return (
    <>
      {/* floor + lanes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[SPAN + 2, LANE * 4 + 1.2]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      {INTENT_ORDER.map((it, i) => (
        <group key={it}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (i - 1.5) * LANE]}>
            <planeGeometry args={[SPAN + 1, LANE - 0.12]} />
            <meshBasicMaterial color={i % 2 ? '#efeaff' : '#f7f5ff'} toneMapped={false} />
          </mesh>
          <Html position={[-SPAN / 2 - 0.9, 0, (i - 1.5) * LANE]} center zIndexRange={[20, 5]}>
            <span className="whitespace-nowrap rounded-pill bg-white/90 px-2 py-0.5 text-[11px] font-medium text-plum shadow-sm">{it}</span>
          </Html>
        </group>
      ))}
      {[0, 25, 50, 75, 100].map((kd) => (
        <Html key={kd} position={[(kd / 100) * SPAN - SPAN / 2, 0, LANE * 2 + 0.6]} center zIndexRange={[20, 5]}>
          <span className="whitespace-nowrap text-[10px] font-semibold text-slate">KD {kd}</span>
        </Html>
      ))}
      {bars.map((b) => <Column key={b.k.keyword} b={b} active={hover === b} dim={!!hover && hover !== b} onHover={onHover} />)}
      {/* Tooltip stays mounted (mounting/unmounting drei Html per hover warns in React 19) */}
      <Html position={hover ? [hover.x, hover.h + 0.35, hover.z] : [0, -50, 0]} center zIndexRange={[40, 30]}>
        <div className={`pointer-events-none w-52 -translate-y-1/2 rounded-card bg-iris px-3 py-2 text-xs text-white shadow-xl transition-opacity ${hover ? 'opacity-100' : 'opacity-0'}`}>
          {hover && (<>
            <div className="font-bold">{hover.k.keyword}</div>
            <div className="mt-1 grid grid-cols-2 gap-x-3 text-white/80">
              <span>Volume</span><b className="text-right text-white">~{fmtVol(hover.vol)}/mo</b>
              <span>KD</span><b className="text-right text-white">{hover.k.difficulty} · {difficultyLabel(hover.k.difficulty)}</b>
              <span>Opportunity</span><b className="text-right text-white">{hover.k.opportunity}</b>
              <span>Intent</span><b className="text-right text-white">{hover.k.intent}</b>
            </div>
          </>)}
        </div>
      </Html>
    </>
  )
}

export default function Keyword3D({ ideas, active = true }: { ideas: KeywordIdea[]; active?: boolean }) {
  const [hover, setHover] = useState<Bar | null>(null)
  const [interacting, setInteracting] = useState(false)
  return (
    <Canvas dpr={[1, 2]} frameloop={active ? 'always' : 'never'} camera={{ position: [9, 8, 12.5], fov: 34 }} gl={{ antialias: true, alpha: true }}
      onPointerMissed={() => setHover(null)} style={{ cursor: hover ? 'pointer' : interacting ? 'grabbing' : 'grab' }}>
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 10, 6]} intensity={1.4} />
      <pointLight position={[-6, 4, -4]} intensity={25} color="#b99aff" />
      <Scene ideas={ideas} hover={hover} onHover={setHover} />
      <OrbitControls enablePan={false} enableZoom minDistance={9} maxDistance={22} maxPolarAngle={Math.PI / 2.15} target={[0, 0.6, 0]}
        autoRotate={!hover && !interacting} autoRotateSpeed={0.5} onStart={() => setInteracting(true)} onEnd={() => setInteracting(false)} />
    </Canvas>
  )
}
