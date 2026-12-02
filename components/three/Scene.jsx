'use client'

import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Sky, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { walk, prefersReducedMotion } from '@/lib/store'

/* ------------------------------------------------------------------------------------------------
   Plan (metres; +x = east, towards the sea; +z = south). Floor top at y = 0.3.
   Arrival court x -24..-14 · living x -14..2 / z -7..6 (double height) · kitchen x -14..-2 / z 6..14
   courtyard x -2..4 / z 6..14 (open) · master suite x 4..12 / z 6..14 · deck + pool x 2..16 / z -7..6
------------------------------------------------------------------------------------------------- */
const F = 0.3 // floor level
const EYE = F + 1.6

// box from extents
function B({ x, y, z, mat, cast = true, receive = true }) {
  const [x1, x2] = x
  const [y1, y2] = y
  const [z1, z2] = z
  return (
    <mesh position={[(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2]} material={mat} castShadow={cast} receiveShadow={receive}>
      <boxGeometry args={[x2 - x1, y2 - y1, z2 - z1]} />
    </mesh>
  )
}

function Glass({ x, z, h = 3.3, y0 = F, mats }) {
  // a run of glass with thin bronze mullions every ~1.6 m
  const [x1, x2] = x
  const [z1, z2] = z
  const len = Math.hypot(x2 - x1, z2 - z1)
  const n = Math.max(1, Math.round(len / 1.6))
  const along = x2 - x1 > z2 - z1 ? 'x' : 'z'
  return (
    <group>
      <B x={x1 === x2 ? [x1 - 0.02, x1 + 0.02] : x} y={[y0, y0 + h]} z={z1 === z2 ? [z1 - 0.02, z1 + 0.02] : z} mat={mats.glass} cast={false} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n
        const px = along === 'x' ? x1 + (x2 - x1) * t : x1
        const pz = along === 'z' ? z1 + (z2 - z1) * t : z1
        return <B key={i} x={[px - 0.03, px + 0.03]} y={[y0, y0 + h]} z={[pz - 0.03, pz + 0.03]} mat={mats.bronze} />
      })}
    </group>
  )
}

function Tree({ p, s = 1, mats }) {
  const blobs = useMemo(
    () => Array.from({ length: 7 }, () => [(Math.random() - 0.5) * 2.6, 3.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2.6, 1 + Math.random() * 0.8]),
    []
  )
  return (
    <group position={p} scale={s}>
      <mesh material={mats.bark} position={[0, 1.8, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 3.6, 10]} />
      </mesh>
      {blobs.map(([x, y, z, r], i) => (
        <mesh key={i} material={mats.leaf} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 0]} />
        </mesh>
      ))}
    </group>
  )
}

function useMats() {
  return useMemo(
    () => ({
      plaster: new THREE.MeshStandardMaterial({ color: '#ebe7df', roughness: 0.92 }),
      plasterDark: new THREE.MeshStandardMaterial({ color: '#d9d3c8', roughness: 0.92 }),
      floor: new THREE.MeshStandardMaterial({ color: '#cdc5b8', roughness: 0.55 }),
      deck: new THREE.MeshStandardMaterial({ color: '#9a7a58', roughness: 0.8 }),
      teak: new THREE.MeshStandardMaterial({ color: '#6e4a2c', roughness: 0.6 }),
      bronze: new THREE.MeshStandardMaterial({ color: '#4a3a2a', metalness: 0.6, roughness: 0.4 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#b8d4da', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false }),
      fabric: new THREE.MeshStandardMaterial({ color: '#c9b79c', roughness: 1 }),
      fabric2: new THREE.MeshStandardMaterial({ color: '#2f4b4f', roughness: 1 }),
      stone: new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.4 }),
      tile: new THREE.MeshStandardMaterial({ color: '#b0543a', roughness: 0.6 }),
      art: new THREE.MeshStandardMaterial({ color: '#1f6f8b', roughness: 0.8 }),
      grass: new THREE.MeshStandardMaterial({ color: '#6b8754', roughness: 1 }),
      sand: new THREE.MeshStandardMaterial({ color: '#d8c7a4', roughness: 1 }),
      sea: new THREE.MeshStandardMaterial({ color: '#2a6f86', roughness: 0.15, metalness: 0.2 }),
      pool: new THREE.MeshStandardMaterial({ color: '#3fb3c9', roughness: 0.05, metalness: 0.1, emissive: '#2fd0e8', emissiveIntensity: 0 }),
      bark: new THREE.MeshStandardMaterial({ color: '#5a4434', roughness: 1 }),
      leaf: new THREE.MeshStandardMaterial({ color: '#4f7a3a', roughness: 0.9, flatShading: true }),
      flower: new THREE.MeshStandardMaterial({ color: '#f3e6d0', roughness: 0.9, flatShading: true }),
      lamp: new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffcf8a', emissiveIntensity: 0 }),
    }),
    []
  )
}

function Villa({ mats }) {
  return (
    <group>
      {/* site */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={mats.grass} receiveShadow>
        <planeGeometry args={[120, 80]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[34, 0.01, 0]} material={mats.sand} receiveShadow>
        <planeGeometry args={[24, 80]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[120, -0.05, 0]} material={mats.sea}>
        <planeGeometry args={[150, 300]} />
      </mesh>
      {/* plinth */}
      <B x={[-14, 16]} y={[0, F]} z={[-7, 14]} mat={mats.floor} />
      {/* deck boards around the pool (the water sits flush with the deck) */}
      <B x={[2, 5]} y={[F - 0.02, F + 0.01]} z={[-7, 6]} mat={mats.deck} cast={false} />
      <B x={[5, 16]} y={[F - 0.02, F + 0.01]} z={[-7, -4.5]} mat={mats.deck} cast={false} />
      <B x={[5, 16]} y={[F - 0.02, F + 0.01]} z={[1.5, 6]} mat={mats.deck} cast={false} />

      {/* arrival court */}
      <B x={[-26, -14]} y={[0, 2.4]} z={[-10.2, -10]} mat={mats.plaster} />
      <B x={[-26, -14]} y={[0, 2.4]} z={[10, 10.2]} mat={mats.plaster} />
      <Tree p={[-20, 0, -7]} s={0.55} mats={mats} />

      {/* front facade with a pivot door */}
      <B x={[-14.2, -14]} y={[F, 3.9]} z={[-7, -1.3]} mat={mats.plaster} />
      <B x={[-14.2, -14]} y={[F, 3.9]} z={[1.3, 14]} mat={mats.plaster} />
      <B x={[-14.2, -14]} y={[3.2, 6.6]} z={[-1.3, 1.3]} mat={mats.plaster} />
      <B x={[-14.2, -14]} y={[3.9, 6.6]} z={[-7, -1.3]} mat={mats.plaster} />
      <mesh position={[-13.6, F + 1.45, -0.4]} rotation={[0, 1.2, 0]} material={mats.teak} castShadow>
        <boxGeometry args={[1.5, 2.9, 0.08]} />
      </mesh>

      {/* living: north wall, art, roof, glass to the deck */}
      <B x={[-14, 2]} y={[F, 6.6]} z={[-7.2, -7]} mat={mats.plasterDark} />
      <B x={[-11, -3]} y={[2.2, 4.8]} z={[-6.98, -6.95]} mat={mats.art} cast={false} />
      <B x={[-14.2, 2.4]} y={[6.6, 6.9]} z={[-7.4, 6]} mat={mats.plaster} />
      <Glass x={[2, 2]} z={[-7, 6]} h={6.3} mats={mats} />
      {/* living/kitchen wall with an opening, and the upper wall of the double-height room */}
      <B x={[-14, -10]} y={[F, 3.9]} z={[5.9, 6.1]} mat={mats.plaster} />
      <B x={[-2, 2]} y={[F, 3.9]} z={[5.9, 6.1]} mat={mats.plaster} />
      <B x={[-14, 2]} y={[3.9, 6.6]} z={[5.9, 6.1]} mat={mats.plaster} />
      {/* living furniture */}
      <B x={[-9, -3]} y={[F, F + 0.45]} z={[-4.2, -3.2]} mat={mats.fabric} />
      <B x={[-9, -8]} y={[F, F + 0.45]} z={[-3.2, -0.5]} mat={mats.fabric} />
      <B x={[-9, -3]} y={[F + 0.45, F + 0.85]} z={[-4.4, -4.2]} mat={mats.fabric} />
      <B x={[-6.5, -4.5]} y={[F, F + 0.38]} z={[-2.2, -0.9]} mat={mats.stone} />
      <B x={[-10, -2]} y={[F, F + 0.01]} z={[-5, 1]} mat={mats.fabric2} cast={false} />
      <mesh position={[-2.8, F + 1.6, -4]} material={mats.lamp}>
        <sphereGeometry args={[0.22, 16, 12]} />
      </mesh>
      <B x={[-2.83, -2.77]} y={[F, F + 1.4]} z={[-4.03, -3.97]} mat={mats.bronze} />

      {/* kitchen and dining */}
      <B x={[-14.2, 12.2]} y={[F, 3.9]} z={[14, 14.2]} mat={mats.plaster} />
      <B x={[-14.2, -2]} y={[3.9, 4.2]} z={[6, 14.2]} mat={mats.plaster} />
      <B x={[-13.8, -13.2]} y={[F, F + 2.4]} z={[7, 13.6]} mat={mats.teak} />
      <B x={[-11, -8]} y={[F, F + 0.92]} z={[9.2, 10.4]} mat={mats.stone} />
      <B x={[-7, -3.5]} y={[F + 0.72, F + 0.78]} z={[10.6, 12]} mat={mats.teak} />
      <B x={[-6.9, -3.6]} y={[F, F + 0.72]} z={[11.2, 11.4]} mat={mats.bronze} />
      {[-10.4, -9.5, -8.6].map((x) => (
        <mesh key={x} position={[x, 2.7, 9.8]} material={mats.lamp}>
          <sphereGeometry args={[0.14, 14, 10]} />
        </mesh>
      ))}

      {/* courtyard: open to the sky, tiled, with a tamarind */}
      <Glass x={[-2, -2]} z={[6, 8]} mats={mats} />
      <Glass x={[-2, -2]} z={[11.2, 14]} mats={mats} />
      <B x={[-2, 4]} y={[F, F + 0.012]} z={[6, 14]} mat={mats.tile} cast={false} />
      <Tree p={[1, F, 12]} s={1} mats={mats} />

      {/* master suite */}
      <Glass x={[4, 4]} z={[6, 8]} mats={mats} />
      <Glass x={[4, 4]} z={[11.2, 14]} mats={mats} />
      <B x={[4, 12.4]} y={[3.9, 4.2]} z={[5.6, 14.2]} mat={mats.plaster} />
      <Glass x={[12, 12]} z={[6, 14]} mats={mats} />
      <Glass x={[4, 6]} z={[6, 6]} mats={mats} />
      <Glass x={[11, 12]} z={[6, 6]} mats={mats} />
      <B x={[7, 11]} y={[F, F + 0.5]} z={[11, 13.6]} mat={mats.fabric} />
      <B x={[7, 11]} y={[F, F + 1.3]} z={[13.6, 13.9]} mat={mats.teak} />
      <mesh position={[11.4, F + 0.9, 13.2]} material={mats.lamp}>
        <sphereGeometry args={[0.16, 14, 10]} />
      </mesh>

      {/* deck, pergola, infinity pool */}
      {Array.from({ length: 10 }, (_, i) => (
        <B key={i} x={[2.4, 7]} y={[3.6, 3.75]} z={[-6.8 + i * 1.3, -6.65 + i * 1.3]} mat={mats.teak} />
      ))}
      <B x={[6.8, 7]} y={[F, 3.6]} z={[-6.9, -6.7]} mat={mats.teak} />
      <B x={[6.8, 7]} y={[F, 3.6]} z={[5.3, 5.5]} mat={mats.teak} />
      <B x={[5, 15.6]} y={[F - 0.05, F + 0.005]} z={[-4.5, 1.5]} mat={mats.pool} cast={false} />
      <B x={[15.6, 16]} y={[0, F - 0.1]} z={[-4.5, 1.5]} mat={mats.stone} />
      <B x={[8, 10]} y={[F, F + 0.35]} z={[2.6, 4.6]} mat={mats.fabric2} />
      <B x={[10.8, 12.8]} y={[F, F + 0.35]} z={[2.6, 4.6]} mat={mats.fabric2} />

      {/* a few palms between the garden and the sand */}
      {[
        [22, -9],
        [24, 7],
        [21, 15],
      ].map(([x, z]) => (
        <Tree key={`${x}${z}`} p={[x, 0, z]} s={1.25} mats={mats} />
      ))}
    </group>
  )
}

/* ---------------- light: sun from the hour, lamps at night ---------------- */
function Daylight({ hour, mats }) {
  const sun = useRef()
  const amb = useRef()
  const hemi = useRef()
  const lamps = useRef([])
  const sky = useRef()
  const stars = useRef()
  const { scene } = useThree()
  const h = useRef(hour)
  const dir = useMemo(() => new THREE.Vector3(), [])
  const warm = useMemo(() => new THREE.Color('#ffb26b'), [])
  const white = useMemo(() => new THREE.Color('#fff6e8'), [])
  const fogDay = useMemo(() => new THREE.Color('#cfe0e6'), [])
  const fogNight = useMemo(() => new THREE.Color('#0b1420'), [])

  useFrame((_, dt) => {
    h.current = prefersReducedMotion ? hour : THREE.MathUtils.damp(h.current, hour, 3, dt)
    // sunrise over the sea (east, +x) at 6:00, overhead at noon, sets in the west at 18:00
    const a = ((h.current - 6) / 12) * Math.PI
    dir.set(Math.cos(a), Math.sin(a) * 0.92, -0.38).normalize()
    const elev = dir.y
    const day = THREE.MathUtils.smoothstep(elev, -0.05, 0.25)
    const night = 1 - THREE.MathUtils.smoothstep(elev, -0.12, 0.12)
    if (sun.current) {
      sun.current.position.copy(dir).multiplyScalar(60)
      sun.current.intensity = day * 3.2
      sun.current.color.lerpColors(warm, white, THREE.MathUtils.smoothstep(elev, 0.05, 0.5))
    }
    if (amb.current) amb.current.intensity = 0.12 + day * 0.45
    if (hemi.current) hemi.current.intensity = 0.15 + day * 0.6
    lamps.current.forEach((l) => l && (l.intensity = night * 14))
    mats.lamp.emissiveIntensity = night * 3
    mats.pool.emissiveIntensity = night * 0.5
    if (sky.current) sky.current.material.uniforms.sunPosition.value.copy(dir).multiplyScalar(100)
    if (scene.fog) scene.fog.color.lerpColors(fogNight, fogDay, day)
    walk.night = night
    if (stars.current) stars.current.visible = night > 0.35
  })

  return (
    <>
      <Sky ref={sky} distance={450000} sunPosition={[1, 0.2, -0.3]} turbidity={6} rayleigh={1.6} mieCoefficient={0.006} mieDirectionalG={0.85} />
      <Stars ref={stars} radius={200} depth={40} count={1500} factor={4} fade speed={0} />
      <fog attach="fog" args={['#cfe0e6', 40, 160]} />
      <ambientLight ref={amb} intensity={0.4} />
      <hemisphereLight ref={hemi} args={['#dfefff', '#6b8754', 0.5]} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-camera-far={150}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      {[
        [-6, 4.5, -1],
        [-9.5, 3, 10],
        [8.5, 3, 10],
        [10, 1.2, -1.5],
      ].map((p, i) => (
        <pointLight key={i} ref={(el) => (lamps.current[i] = el)} position={p} color="#ffc983" intensity={0} distance={14} decay={1.6} />
      ))}
    </>
  )
}

/* ---------------- first-person walk ---------------- */
const PATH = [
  [-23, EYE + 0.1, 0],
  [-17, EYE, 0],
  [-12, EYE, -0.3],
  [-7, EYE, 1.2],
  [-5.6, EYE, 5],
  [-6.5, EYE, 9],
  [-1, EYE, 9.6],
  [2, EYE, 9.4],
  [6.5, EYE, 9.6],
  [8.6, EYE, 7.5],
  [9.2, EYE, 4.4],
  [6.2, EYE + 0.1, 2.4],
  [4.0, EYE + 0.45, -1.5],
]
// where to look at each part of the walk (blended along the path)
const LOOKS = [
  [0, [-14, 2.2, 0]],
  [0.12, [2, 3, -2]],
  [0.24, [2, 2.8, -1]],
  [0.33, [-9, 1.6, 10]],
  [0.45, [1, 3.2, 12]],
  [0.58, [1, 3.5, 12]],
  [0.66, [9, 1.4, 12.5]],
  [0.78, [16, 0.6, -2]],
  [1, [60, 0.2, -1.5]],
]

function Walker() {
  const { camera, size } = useThree()
  const curve = useMemo(() => new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p)), false, 'centripetal', 0.5), [])
  const p = useRef(0)
  const look = useMemo(() => new THREE.Vector3(...LOOKS[0][1]), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const a = useMemo(() => new THREE.Vector3(), [])
  const b = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    p.current = prefersReducedMotion ? walk.p : THREE.MathUtils.damp(p.current, walk.p, 4, dt)
    const t = THREE.MathUtils.clamp(p.current, 0, 1)
    camera.position.copy(curve.getPointAt(t))
    let i = 0
    while (i < LOOKS.length - 2 && t > LOOKS[i + 1][0]) i++
    const [t0, l0] = LOOKS[i]
    const [t1, l1] = LOOKS[i + 1]
    const k = THREE.MathUtils.smoothstep(t, t0, t1)
    a.set(...l0)
    b.set(...l1)
    tmp.lerpVectors(a, b, k)
    look.lerp(tmp, prefersReducedMotion ? 1 : 1 - Math.exp(-dt * 5))
    camera.lookAt(look)
    // portrait screens need a wider lens to see the rooms
    const fov = size.width / size.height < 1 ? 78 : 62
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  })
  return null
}

export default function Scene({ hour, running }) {
  const mats = useMats()
  return (
    <Canvas
      className="walk__canvas"
      shadows
      dpr={[1, 1.5]}
      camera={{ position: PATH[0], fov: 62, near: 0.05, far: 600 }}
      frameloop={running ? 'always' : 'never'}
      gl={{ antialias: true }}
    >
      <Daylight hour={hour} mats={mats} />
      <Villa mats={mats} />
      <Walker />
    </Canvas>
  )
}
