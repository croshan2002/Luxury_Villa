'use client'

import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoundedBox, Stars } from '@react-three/drei'
import { EffectComposer, N8AO, Bloom, ToneMapping, Vignette, HueSaturation } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { Sky } from 'three/examples/jsm/objects/Sky.js'
import { walk, prefersReducedMotion } from '@/lib/store'
import { Palms, BroadTree, Grass, useWind, wind } from './Plants'
import Sea, { BEACH } from './Sea'
import {
  plasterTexture,
  limestoneTexture,
  woodTexture,
  grassTexture,
  sandTexture,
  athangudiTexture,
  mosaicTexture,
  marbleTexture,
  fabricTexture,
  waterNormalTexture,
} from './textures'

/* ------------------------------------------------------------------------------------------------
   Plan (metres; +x = east, towards the sea; +z = south). Floor top at y = 0.3.
   Arrival court x -24..-14 · living x -14..2 / z -7..6 (double height) · kitchen x -14..-2 / z 6..14
   courtyard x -2..4 / z 6..14 (open) · master suite x 4..12 / z 6..14 · deck + pool x 2..16 / z -7..6
------------------------------------------------------------------------------------------------- */
const F = 0.3 // floor level
const EYE = F + 1.62
const POOL = { x: [5, 15.6], z: [-4.5, 1.5], floor: -1.25, water: F - 0.04 }

// A box geometry whose UVs are in metres on every face, so textures keep their real-world scale.
const boxCache = new Map()
function worldBox(w, h, d) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`
  if (boxCache.has(key)) return boxCache.get(key)
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv
  // face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++)
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k
      uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1])
    }
  boxCache.set(key, g)
  return g
}

// box from extents
function B({ x, y, z, mat, cast = true, receive = true }) {
  const [x1, x2] = x
  const [y1, y2] = y
  const [z1, z2] = z
  return (
    <mesh
      position={[(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2]}
      geometry={worldBox(x2 - x1, y2 - y1, z2 - z1)}
      material={mat}
      castShadow={cast}
      receiveShadow={receive}
    />
  )
}

// soft-edged box for upholstery, mattresses and cushions: nothing real has a razor edge
function R({ x, y, z, mat, r = 0.06, rot = 0 }) {
  const [x1, x2] = x
  const [y1, y2] = y
  const [z1, z2] = z
  return (
    <RoundedBox
      args={[x2 - x1, y2 - y1, z2 - z1]}
      radius={Math.min(r, (y2 - y1) / 2 - 0.001, (x2 - x1) / 2 - 0.001, (z2 - z1) / 2 - 0.001)}
      smoothness={4}
      position={[(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2]}
      rotation={[0, rot, 0]}
      material={mat}
      castShadow
      receiveShadow
    />
  )
}

function Glass({ x, z, h = 3.3, y0 = F, mats }) {
  // a run of glass with slim bronze mullions every ~1.6 m, a head and a sill
  const [x1, x2] = x
  const [z1, z2] = z
  const len = Math.hypot(x2 - x1, z2 - z1)
  const n = Math.max(1, Math.round(len / 1.6))
  const along = x2 - x1 > z2 - z1 ? 'x' : 'z'
  const xs = x1 === x2 ? [x1 - 0.012, x1 + 0.012] : x
  const zs = z1 === z2 ? [z1 - 0.012, z1 + 0.012] : z
  const fx = x1 === x2 ? [x1 - 0.04, x1 + 0.04] : x
  const fz = z1 === z2 ? [z1 - 0.04, z1 + 0.04] : z
  return (
    <group>
      <B x={xs} y={[y0, y0 + h]} z={zs} mat={mats.glass} cast={false} receive={false} />
      <B x={fx} y={[y0, y0 + 0.05]} z={fz} mat={mats.bronze} />
      <B x={fx} y={[y0 + h - 0.06, y0 + h]} z={fz} mat={mats.bronze} />
      {Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n
        const px = along === 'x' ? x1 + (x2 - x1) * t : x1
        const pz = along === 'z' ? z1 + (z2 - z1) * t : z1
        return <B key={i} x={[px - 0.025, px + 0.025]} y={[y0, y0 + h]} z={[pz - 0.04, pz + 0.04]} mat={mats.bronze} />
      })}
    </group>
  )
}

function artTexture() {
  // a large abstract canvas for the living-room wall: indigo washes and an ochre band
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 340
  const g = c.getContext('2d')
  const grd = g.createLinearGradient(0, 0, 1024, 340)
  grd.addColorStop(0, '#1d3f57')
  grd.addColorStop(0.55, '#2c6a83')
  grd.addColorStop(1, '#173041')
  g.fillStyle = grd
  g.fillRect(0, 0, 1024, 340)
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(${r() > 0.85 ? '214,160,80' : r() > 0.5 ? '230,236,232' : '12,30,44'},${0.05 + r() * 0.12})`
    g.beginPath()
    g.ellipse(r() * 1024, r() * 340, 20 + r() * 160, 4 + r() * 30, r() * 0.6 - 0.3, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = 'rgba(214,160,80,0.75)'
  g.fillRect(610, 0, 26, 340)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function useMats() {
  return useMemo(() => {
    const plasterMap = plasterTexture('#e2d3bd')
    const plasterDarkMap = plasterTexture('#d3c3ab')
    const stoneFloor = limestoneTexture()
    const deckMap = woodTexture({ light: '#a88158', dark: '#6b4a2f', seed: 7 })
    const teakMap = woodTexture({ plank: 0.3, length: 3, light: '#8a5a35', dark: '#4f2f1a', gap: false, seed: 13, metres: 1.2, size: 512 })
    const oakMap = woodTexture({ plank: 0.25, length: 2.4, light: '#b89470', dark: '#86603f', gap: false, seed: 19, metres: 1.2, size: 512 })
    const grassMap = grassTexture()
    const sandMap = sandTexture()
    const tileMap = athangudiTexture()
    const mosaicMap = mosaicTexture()
    const marbleMap = marbleTexture()
    const linen = fabricTexture('#d9cbb3')
    const indigo = fabricTexture('#2f4b55')
    const white = fabricTexture('#f1ece2')
    const waterN = waterNormalTexture()
    const seaN = waterN.clone()
    seaN.repeat.set(1 / 9, 1 / 9)
    seaN.needsUpdate = true
    const poolN = waterN.clone()
    poolN.repeat.set(1 / 2.5, 1 / 2.5)
    poolN.needsUpdate = true
    const poolN2 = waterN.clone()
    poolN2.repeat.set(1 / 1.3, 1 / 1.3)
    poolN2.needsUpdate = true
    const seaN2 = waterN.clone()
    seaN2.repeat.set(1 / 4, 1 / 4)
    seaN2.needsUpdate = true
    const std = (o) => new THREE.MeshStandardMaterial(o)
    return {
      plaster: std({ map: plasterMap, bumpMap: plasterMap, bumpScale: 0.6, roughness: 0.93 }),
      plasterDark: std({ map: plasterDarkMap, bumpMap: plasterDarkMap, bumpScale: 0.6, roughness: 0.93 }),
      floor: std({ map: stoneFloor, roughness: 0.42, bumpMap: stoneFloor, bumpScale: 0.3 }),
      coping: std({ map: stoneFloor, roughness: 0.6, color: '#f2ece2' }),
      deck: std({ map: deckMap, bumpMap: deckMap, bumpScale: 1.4, roughness: 0.78 }),
      teak: std({ map: teakMap, roughness: 0.5 }),
      teakDoor: std({ map: (() => { const t = teakMap.clone(); t.rotation = Math.PI / 2; t.needsUpdate = true; return t })(), roughness: 0.45 }),
      oak: std({ map: oakMap, roughness: 0.55 }),
      bronze: std({ color: '#3d3126', metalness: 0.85, roughness: 0.38 }),
      brass: std({ color: '#b48a4e', metalness: 1, roughness: 0.3 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: '#e8f2f1',
        metalness: 0,
        roughness: 0.02,
        transparent: true,
        opacity: 0.11,
        envMapIntensity: 1.4,
        specularIntensity: 1,
        ior: 1.5,
        depthWrite: false,
      }),
      fabric: std({ map: linen, roughness: 1, bumpMap: linen, bumpScale: 0.8 }),
      fabric2: std({ map: indigo, roughness: 1, bumpMap: indigo, bumpScale: 0.8 }),
      linen: std({ map: white, roughness: 0.95, bumpMap: white, bumpScale: 0.6 }),
      rug: std({ map: fabricTexture('#c6b69a'), roughness: 1 }),
      stone: std({ map: marbleMap, roughness: 0.22, metalness: 0 }),
      tile: std({ map: tileMap, roughness: 0.35 }),
      mosaic: std({ map: mosaicMap, roughness: 0.25 }),
      art: std({ map: artTexture(), roughness: 0.85 }),
      grass: std({ map: grassMap, roughness: 1 }),
      hedge: std({ map: grassMap, color: '#8da574', bumpMap: grassMap, bumpScale: 4, roughness: 1 }),
      sand: std({ map: sandMap, bumpMap: sandMap, bumpScale: 1, roughness: 1 }),
      gravel: std({ map: sandMap, color: '#b9b3a8', roughness: 1 }),
      sea: new THREE.MeshPhysicalMaterial({
        color: '#0e4254',
        roughness: 0.06,
        metalness: 0,
        normalMap: seaN,
        normalScale: new THREE.Vector2(0.6, 0.6),
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        clearcoatNormalMap: seaN2,
        clearcoatNormalScale: new THREE.Vector2(0.4, 0.4),
        envMapIntensity: 1.2,
      }),
      pool: new THREE.MeshPhysicalMaterial({
        color: '#2aa3b5',
        roughness: 0.02,
        metalness: 0,
        transparent: true,
        opacity: 0.72,
        normalMap: poolN,
        normalScale: new THREE.Vector2(0.25, 0.25),
        clearcoat: 1,
        clearcoatRoughness: 0,
        clearcoatNormalMap: poolN2,
        clearcoatNormalScale: new THREE.Vector2(0.15, 0.15),
        envMapIntensity: 1.6,
        emissive: '#2fd0e8',
        emissiveIntensity: 0,
        depthWrite: false,
      }),
      poolLight: std({ color: '#ffffff', emissive: '#a9f2ff', emissiveIntensity: 0 }),
      lamp: std({ color: '#fff3dc', emissive: '#ffcf8a', emissiveIntensity: 0, roughness: 0.6 }),
      fruit: std({ color: '#5c6b2a', roughness: 0.6 }),
    }
  }, [])
}

/* ---------------- ground: lawn with a hole for the house, beach, sea ---------------- */
function Ground({ mats }) {
  const lawn = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-60, -40)
    s.lineTo(22, -40)
    s.lineTo(22, 40)
    s.lineTo(-60, 40)
    s.closePath()
    const hole = new THREE.Path()
    // shape y becomes -z after the rotation below
    hole.moveTo(-14, -14)
    hole.lineTo(-14, 7)
    hole.lineTo(16, 7)
    hole.lineTo(16, -14)
    hole.closePath()
    s.holes.push(hole)
    const g = new THREE.ShapeGeometry(s)
    g.rotateX(-Math.PI / 2) // shape y → -z; uv stays in metres
    return g
  }, [])
  const beach = useMemo(() => {
    // the sand slopes gently into the water
    const g = new THREE.PlaneGeometry(30, 200, 30, 4)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      p.setY(i, x > BEACH.start - 37 ? -(x - (BEACH.start - 37)) * BEACH.slope : 0.0)
      uv.setXY(i, uv.getX(i) * 30, uv.getY(i) * 200)
    }
    g.computeVertexNormals()
    g.translate(37, 0.005, 0)
    return g
  }, [])
  return (
    <group>
      <mesh geometry={lawn} material={mats.grass} receiveShadow />
      <mesh geometry={beach} material={mats.sand} receiveShadow />
      <Sea material={mats.sea} />
    </group>
  )
}

function Pool({ mats }) {
  const [x1, x2] = POOL.x
  const [z1, z2] = POOL.z
  const fl = POOL.floor
  const w = POOL.water
  return (
    <group>
      {/* shell */}
      <B x={[x1, x2]} y={[fl - 0.1, fl]} z={[z1, z2]} mat={mats.mosaic} cast={false} />
      <B x={[x1 - 0.05, x1]} y={[fl, F]} z={[z1, z2]} mat={mats.mosaic} cast={false} />
      <B x={[x1, x2 + 0.05]} y={[fl, F]} z={[z1 - 0.05, z1]} mat={mats.mosaic} cast={false} />
      <B x={[x1, x2 + 0.05]} y={[fl, F]} z={[z2, z2 + 0.05]} mat={mats.mosaic} cast={false} />
      {/* the infinity edge: a knife-edge weir just under the water line, and the catch channel below */}
      <B x={[x2, x2 + 0.12]} y={[fl, w - 0.01]} z={[z1, z2]} mat={mats.mosaic} cast={false} />
      <B x={[x2 + 0.12, x2 + 0.6]} y={[-0.6, -0.5]} z={[z1, z2]} mat={mats.mosaic} cast={false} />
      <B x={[x2 + 0.6, x2 + 0.8]} y={[-0.6, F - 0.2]} z={[z1 - 0.3, z2 + 0.3]} mat={mats.coping} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x2 + 0.36, -0.42, (z1 + z2) / 2]} material={mats.pool}>
        <planeGeometry args={[0.48, z2 - z1]} />
      </mesh>
      {/* coping on three sides */}
      <B x={[x1 - 0.35, x2 + 0.12]} y={[F - 0.02, F + 0.02]} z={[z1 - 0.35, z1 - 0.05]} mat={mats.coping} />
      <B x={[x1 - 0.35, x2 + 0.12]} y={[F - 0.02, F + 0.02]} z={[z2 + 0.05, z2 + 0.35]} mat={mats.coping} />
      <B x={[x1 - 0.35, x1 - 0.05]} y={[F - 0.02, F + 0.02]} z={[z1 - 0.05, z2 + 0.05]} mat={mats.coping} />
      {/* steps at the house end */}
      <B x={[x1, x1 + 0.9]} y={[fl, F - 0.3]} z={[z1, z1 + 2.2]} mat={mats.mosaic} cast={false} />
      <B x={[x1 + 0.9, x1 + 1.8]} y={[fl, F - 0.65]} z={[z1, z1 + 2.2]} mat={mats.mosaic} cast={false} />
      {/* underwater lights */}
      {[-2.6, 0.6].map((z) => (
        <mesh key={z} position={[x1 + 4, fl + 0.6, z]} rotation={[0, 0, 0]} material={mats.poolLight}>
          <boxGeometry args={[0.3, 0.18, 0.02]} />
        </mesh>
      ))}
      {/* the water */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x1 + x2) / 2 + 0.06, w, (z1 + z2) / 2]} material={mats.pool}>
        <planeGeometry args={[x2 - x1 + 0.12, z2 - z1]} />
      </mesh>
    </group>
  )
}

function Lounger({ x, z, mats }) {
  return (
    <group>
      <B x={[x, x + 2]} y={[F + 0.08, F + 0.26]} z={[z, z + 0.75]} mat={mats.teak} />
      <R x={[x + 0.05, x + 1.95]} y={[F + 0.26, F + 0.36]} z={[z + 0.04, z + 0.71]} mat={mats.linen} r={0.04} />
      <group position={[x + 0.25, F + 0.36, z + 0.375]} rotation={[0, 0, 0.75]}>
        <RoundedBox args={[0.6, 0.08, 0.67]} radius={0.035} smoothness={3} position={[-0.25, 0.04, 0]} material={mats.linen} castShadow receiveShadow />
      </group>
      {[x + 0.1, x + 1.85].map((lx) =>
        [z + 0.05, z + 0.65].map((lz) => <B key={`${lx}${lz}`} x={[lx, lx + 0.05]} y={[F, F + 0.08]} z={[lz, lz + 0.05]} mat={mats.bronze} />)
      )}
    </group>
  )
}

function Chair({ x, z, rot = 0, mats }) {
  return (
    <group position={[x, F, z]} rotation={[0, rot, 0]}>
      <R x={[-0.23, 0.23]} y={[0.42, 0.48]} z={[-0.23, 0.23]} mat={mats.fabric} r={0.025} />
      <B x={[-0.23, 0.23]} y={[0.48, 0.9]} z={[0.19, 0.23]} mat={mats.oak} />
      {[[-0.2, -0.2], [0.17, -0.2], [-0.2, 0.17], [0.17, 0.17]].map(([a, b]) => (
        <B key={`${a}${b}`} x={[a, a + 0.03]} y={[0, 0.42]} z={[b, b + 0.03]} mat={mats.oak} />
      ))}
    </group>
  )
}

function Pendant({ p, r = 0.14, mats, drop = 1.2 }) {
  return (
    <group position={p}>
      <mesh position={[0, drop / 2, 0]} material={mats.bronze}>
        <cylinderGeometry args={[0.004, 0.004, drop, 4]} />
      </mesh>
      <mesh material={mats.lamp}>
        <sphereGeometry args={[r, 24, 16]} />
      </mesh>
    </group>
  )
}

/* ---------------- the front door: shut when you arrive, swings open as you walk up ---------------- */
const DOOR = { x: -14.1, pivot: -0.85, width: 2.52, height: 2.88, z1: -1.26 }

function PivotDoor({ mats }) {
  const leaf = useRef()
  const open = useRef(0)
  const { camera } = useThree()
  useFrame((_, dt) => {
    if (!leaf.current) return
    const c = camera.position
    // opens as you approach, stays open once you are inside, closes again if you walk back out
    const d = Math.hypot(c.x - DOOR.x, c.z)
    const target = c.x > DOOR.x - 0.3 ? 1 : 1 - THREE.MathUtils.smoothstep(d, 2.6, 6.5)
    open.current = prefersReducedMotion ? target : THREE.MathUtils.damp(open.current, target, 2.4, Math.min(dt, 0.1))
    // a heavy door: slow to start, slow to settle
    const e = open.current * open.current * (3 - 2 * open.current)
    leaf.current.rotation.y = e * (Math.PI / 2) * 0.97
  })
  const pz = DOOR.pivot
  const near = pz - DOOR.z1 // leaf width on the short side of the pivot
  return (
    <group position={[DOOR.x, F + 0.01, pz]} ref={leaf}>
      {/* the leaf runs from -near to (width - near) along z, so it fills the opening when shut */}
      <mesh position={[0, DOOR.height / 2, DOOR.width / 2 - near]} material={mats.teakDoor} castShadow receiveShadow geometry={worldBox(0.07, DOOR.height, DOOR.width)} />
      {/* full-height brass pulls, inside and out */}
      {[-0.07, 0.07].map((x) => (
        <group key={x}>
          <mesh position={[x, 1.25, DOOR.width - near - 0.22]} material={mats.brass} castShadow>
            <boxGeometry args={[0.025, 1.3, 0.035]} />
          </mesh>
          {[0.68, 1.82].map((y) => (
            <mesh key={y} position={[x / 2, y, DOOR.width - near - 0.22]} material={mats.brass}>
              <boxGeometry args={[0.07, 0.025, 0.025]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Villa({ mats }) {
  return (
    <group>
      <Ground mats={mats} />
      {/* plinth, split around the pool; stone floor on top */}
      <B x={[-14, POOL.x[0] - 0.05]} y={[-0.4, F]} z={[-7, 14]} mat={mats.floor} />
      <B x={[POOL.x[0] - 0.05, 16]} y={[-0.4, F]} z={[-7, POOL.z[0] - 0.05]} mat={mats.floor} />
      <B x={[POOL.x[0] - 0.05, 16]} y={[-0.4, F]} z={[POOL.z[1] + 0.05, 14]} mat={mats.floor} />
      <Pool mats={mats} />
      {/* teak deck around the pool */}
      <B x={[2, POOL.x[0] - 0.4]} y={[F, F + 0.02]} z={[-7, 6]} mat={mats.deck} cast={false} />
      <B x={[POOL.x[0] - 0.4, 16]} y={[F, F + 0.02]} z={[-7, POOL.z[0] - 0.4]} mat={mats.deck} cast={false} />
      <B x={[POOL.x[0] - 0.4, 16]} y={[F, F + 0.02]} z={[POOL.z[1] + 0.4, 6]} mat={mats.deck} cast={false} />

      {/* arrival court: boundary walls, gravel drive, stone path to the door, frangipani */}
      <B x={[-26, -14]} y={[0, 2.4]} z={[-10.2, -10]} mat={mats.plaster} />
      <B x={[-26, -14]} y={[0, 2.4]} z={[10, 10.2]} mat={mats.plaster} />
      <B x={[-26, -14]} y={[2.4, 2.48]} z={[-10.25, -9.95]} mat={mats.coping} />
      <B x={[-26, -14]} y={[2.4, 2.48]} z={[9.95, 10.25]} mat={mats.coping} />
      <B x={[-26, -14.2]} y={[0, 0.02]} z={[3.2, 9.8]} mat={mats.gravel} cast={false} />
      {Array.from({ length: 8 }, (_, i) => (
        <B key={i} x={[-25 + i * 1.35, -24 + i * 1.35]} y={[0, F * (i / 8) + 0.03]} z={[-0.9, 0.9]} mat={mats.coping} />
      ))}
      <B x={[-14.6, -14.2]} y={[0, F]} z={[-1.3, 1.3]} mat={mats.coping} />
      <BroadTree position={[-20, 0, -6.5]} scale={0.6} seed={2} flowers />
      {/* a low hedge along the court walls */}
      {[-9.3, 9.3].map((z) => (
        <R key={z} x={[-25.8, -14.4]} y={[0, 0.7]} z={[z - 0.45, z + 0.45]} mat={mats.hedge} r={0.3} />
      ))}

      {/* front facade with a pivot door */}
      <B x={[-14.2, -14]} y={[F, 3.9]} z={[-7, -1.3]} mat={mats.plaster} />
      <B x={[-14.2, -14]} y={[F, 3.9]} z={[1.3, 14]} mat={mats.plaster} />
      <B x={[-14.2, -14]} y={[3.2, 6.6]} z={[-1.3, 1.3]} mat={mats.plaster} />
      <B x={[-14.2, -14]} y={[3.9, 6.6]} z={[-7, -1.3]} mat={mats.plaster} />
      <B x={[-14.25, -14.15]} y={[F, 3.2]} z={[-1.35, -1.3]} mat={mats.bronze} />
      <B x={[-14.25, -14.15]} y={[F, 3.2]} z={[1.3, 1.35]} mat={mats.bronze} />
      <PivotDoor mats={mats} />

      {/* living: north wall, art, roof, glass to the deck */}
      <B x={[-14, 2]} y={[F, 6.6]} z={[-7.2, -7]} mat={mats.plasterDark} />
      <B x={[-11.05, -2.95]} y={[2.15, 4.85]} z={[-6.99, -6.95]} mat={mats.bronze} />
      <B x={[-11, -3]} y={[2.2, 4.8]} z={[-6.95, -6.92]} mat={mats.art} cast={false} />
      <B x={[-14.2, 2.4]} y={[6.6, 6.9]} z={[-7.4, 6]} mat={mats.plaster} />
      <B x={[-14, 2]} y={[6.52, 6.6]} z={[-7, 6]} mat={mats.oak} cast={false} />
      <Glass x={[2, 2]} z={[-7, 6]} h={6.22} mats={mats} />
      {/* living/kitchen wall with an opening, and the upper wall of the double-height room */}
      <B x={[-14, -10]} y={[F, 3.9]} z={[5.9, 6.1]} mat={mats.plaster} />
      <B x={[-2, 2]} y={[F, 3.9]} z={[5.9, 6.1]} mat={mats.plaster} />
      <B x={[-14, 2]} y={[3.9, 6.6]} z={[5.9, 6.1]} mat={mats.plaster} />
      {/* living furniture: an L sofa with seat and back cushions, a stone table, a rug, a floor lamp */}
      <B x={[-10, -2]} y={[F, F + 0.012]} z={[-5, 1]} mat={mats.rug} cast={false} />
      <R x={[-9, -3]} y={[F + 0.06, F + 0.32]} z={[-4.4, -3.3]} mat={mats.fabric} r={0.05} />
      <R x={[-9, -8]} y={[F + 0.06, F + 0.32]} z={[-3.3, -0.4]} mat={mats.fabric} r={0.05} />
      {[-8.95, -7, -5].map((x) => (
        <R key={x} x={[x, x + 1.95]} y={[F + 0.32, F + 0.48]} z={[-4.15, -3.3]} mat={mats.fabric} r={0.07} />
      ))}
      {[-3.2, -1.7].map((z) => (
        <R key={z} x={[-8.75, -8]} y={[F + 0.32, F + 0.48]} z={[z, z + 1.45]} mat={mats.fabric} r={0.07} />
      ))}
      <R x={[-9, -3]} y={[F + 0.32, F + 0.85]} z={[-4.4, -4.12]} mat={mats.fabric} r={0.09} />
      <R x={[-9, -8.72]} y={[F + 0.32, F + 0.85]} z={[-4.12, -0.4]} mat={mats.fabric} r={0.09} />
      {[[-8.4, -3.95], [-4, -3.95], [-8.5, -1.2]].map(([x, z], i) => (
        <R key={i} x={[x - 0.25, x + 0.25]} y={[F + 0.48, F + 0.92]} z={[z - 0.08, z + 0.08]} mat={i === 1 ? mats.fabric2 : mats.linen} r={0.07} rot={i === 2 ? Math.PI / 2 : 0} />
      ))}
      <B x={[-6.5, -4.5]} y={[F + 0.33, F + 0.38]} z={[-2.2, -0.9]} mat={mats.stone} />
      <B x={[-6.3, -4.7]} y={[F, F + 0.33]} z={[-2.0, -1.1]} mat={mats.oak} />
      <Pendant p={[-2.8, F + 1.6, -4]} r={0.2} drop={0.01} mats={mats} />
      <B x={[-2.83, -2.77]} y={[F, F + 1.4]} z={[-4.03, -3.97]} mat={mats.brass} />
      <mesh position={[-2.8, F + 0.02, -4]} material={mats.bronze} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.2, 0.04, 24]} />
      </mesh>

      {/* kitchen and dining */}
      <B x={[-14.2, 12.2]} y={[F, 3.9]} z={[14, 14.2]} mat={mats.plaster} />
      <B x={[-14.2, -2]} y={[3.9, 4.2]} z={[6, 14.2]} mat={mats.plaster} />
      <B x={[-14, -2]} y={[3.82, 3.9]} z={[6.1, 14]} mat={mats.oak} cast={false} />
      <B x={[-13.8, -13.2]} y={[F, F + 2.4]} z={[7, 13.6]} mat={mats.teak} />
      <B x={[-13.2, -13.18]} y={[F + 0.1, F + 2.3]} z={[7, 13.6]} mat={mats.bronze} cast={false} />
      <B x={[-11, -8]} y={[F, F + 0.88]} z={[9.2, 10.4]} mat={mats.oak} />
      <B x={[-11.05, -7.95]} y={[F + 0.88, F + 0.94]} z={[9.15, 10.45]} mat={mats.stone} />
      {[-10.4, -9.5, -8.6].map((x) => (
        <group key={x}>
          <B x={[x - 0.18, x + 0.18]} y={[F + 0.62, F + 0.68]} z={[10.6, 10.95]} mat={mats.oak} />
          <B x={[x - 0.02, x + 0.02]} y={[F, F + 0.62]} z={[10.76, 10.8]} mat={mats.bronze} />
        </group>
      ))}
      <B x={[-7, -3.5]} y={[F + 0.72, F + 0.78]} z={[10.6, 12]} mat={mats.teak} />
      <B x={[-6.9, -3.6]} y={[F, F + 0.72]} z={[11.2, 11.4]} mat={mats.bronze} />
      {[-6.5, -5.5, -4.5].map((x) => (
        <group key={x}>
          <Chair x={x + 0.25} z={10.25} rot={Math.PI} mats={mats} />
          <Chair x={x + 0.25} z={12.35} mats={mats} />
        </group>
      ))}
      {[-10.4, -9.5, -8.6].map((x) => (
        <Pendant key={x} p={[x, 2.7, 9.8]} mats={mats} />
      ))}
      {[-6, -4.5].map((x) => (
        <Pendant key={x} p={[x, 2.4, 11.3]} r={0.2} drop={1.4} mats={mats} />
      ))}

      {/* courtyard: open to the sky, Athangudi tiles, a tamarind */}
      <Glass x={[-2, -2]} z={[6, 8]} mats={mats} />
      <Glass x={[-2, -2]} z={[11.2, 14]} mats={mats} />
      <B x={[-2, 4]} y={[F, F + 0.012]} z={[6, 14]} mat={mats.tile} cast={false} />
      <B x={[0, 2]} y={[F, F + 0.25]} z={[11, 13]} mat={mats.coping} />
      <BroadTree position={[1, F + 0.25, 12]} scale={0.9} seed={5} />

      {/* master suite */}
      <Glass x={[4, 4]} z={[6, 8]} mats={mats} />
      <Glass x={[4, 4]} z={[11.2, 14]} mats={mats} />
      <B x={[4, 12.4]} y={[3.9, 4.2]} z={[5.6, 14.2]} mat={mats.plaster} />
      <B x={[4, 12]} y={[3.82, 3.9]} z={[6, 14]} mat={mats.oak} cast={false} />
      <Glass x={[12, 12]} z={[6, 14]} mats={mats} />
      <Glass x={[4, 6]} z={[6, 6]} mats={mats} />
      <Glass x={[11, 12]} z={[6, 6]} mats={mats} />
      <B x={[6.5, 11.5]} y={[F, F + 0.012]} z={[9.5, 14]} mat={mats.rug} cast={false} />
      <B x={[7, 11]} y={[F, F + 0.3]} z={[11, 13.6]} mat={mats.oak} />
      <R x={[7.1, 10.9]} y={[F + 0.3, F + 0.55]} z={[11.05, 13.55]} mat={mats.linen} r={0.06} />
      <R x={[7.05, 10.95]} y={[F + 0.5, F + 0.6]} z={[11, 12.2]} mat={mats.fabric2} r={0.04} />
      {[7.4, 9.2].map((x) => (
        <R key={x} x={[x, x + 1.4]} y={[F + 0.55, F + 0.8]} z={[13.1, 13.5]} mat={mats.linen} r={0.1} />
      ))}
      <B x={[7, 11]} y={[F, F + 1.3]} z={[13.6, 13.9]} mat={mats.teak} />
      <B x={[11.15, 11.7]} y={[F, F + 0.5]} z={[12.9, 13.5]} mat={mats.oak} />
      <Pendant p={[11.4, F + 0.75, 13.2]} r={0.13} drop={0.01} mats={mats} />

      {/* deck: teak pergola, loungers */}
      {Array.from({ length: 10 }, (_, i) => (
        <B key={i} x={[2.4, 7]} y={[3.6, 3.75]} z={[-6.8 + i * 1.3, -6.65 + i * 1.3]} mat={mats.teak} />
      ))}
      <B x={[6.8, 7]} y={[3.4, 3.6]} z={[-6.9, 5.5]} mat={mats.teak} />
      <B x={[6.8, 7]} y={[F, 3.6]} z={[-6.9, -6.7]} mat={mats.teak} />
      <B x={[6.8, 7]} y={[F, 3.6]} z={[5.3, 5.5]} mat={mats.teak} />
      <Lounger x={8} z={3.2} mats={mats} />
      <Lounger x={10.8} z={3.2} mats={mats} />
      <B x={[10.05, 10.6]} y={[F, F + 0.4]} z={[3.4, 3.95]} mat={mats.teak} />
      {/* a planter of frangipani at the end of the deck */}
      <B x={[14.3, 15.9]} y={[F, F + 0.5]} z={[3.6, 5.6]} mat={mats.coping} />
      <BroadTree position={[15.1, F + 0.5, 4.6]} scale={0.38} seed={9} flowers />

      {/* the garden wall and gate to the beach */}
      <B x={[22, 22.3]} y={[0, 0.55]} z={[-40, -1]} mat={mats.coping} />
      <B x={[22, 22.3]} y={[0, 0.55]} z={[1, 40]} mat={mats.coping} />
      <Palms
        items={[
          { position: [19.5, 0, -9], height: 9, lean: [1.2, -0.4] },
          { position: [24, 0, 7], height: 10.5, lean: [1.4, 0.3] },
          { position: [20.5, 0, 15], height: 8.2, lean: [0.9, 0.5] },
          { position: [26, 0, -16], height: 11, lean: [1.6, -0.2] },
          { position: [18.5, 0, 3.5], height: 7.4, lean: [0.7, -0.6] },
          { position: [27, 0, 22], height: 9.6, lean: [1.3, 0.2] },
          { position: [-22.5, 0, 6.5], height: 7, lean: [-0.4, -0.6] },
          { position: [-18, 0, -24], height: 9, lean: [0.2, -0.6] },
          { position: [-6, 0, -16], height: 10, lean: [0.4, -1] },
          { position: [6, 0, -14], height: 8.5, lean: [0.9, -0.8] },
          { position: [4, 0, 22], height: 9.5, lean: [0.6, 1] },
        ]}
      />
      <Grass
        density={42}
        areas={[
          [-26, -14.2, -9.8, 9.8],
          [16, 22, -24, 24],
          [-14, 16, -14, -7],
          [-14, 16, 14, 20],
        ]}
        avoid={[[-26, -14.2, -1, 1], [-26, -14.2, 3.2, 9.8], [-26, -14.2, -9.8, -8.8], [-26, -14.2, 8.8, 9.8]]}
      />
    </group>
  )
}

/* ---------------- light: sun from the hour, a physical sky, lamps at night ---------------- */
// three's physical sky goes pitch black once the sun is down; a real night over the sea is a deep navy
// `exposure` < 1 keeps the visible sky a clear blue instead of a white glare behind the white villa
function makeSky(scale, exposure = 1) {
  const sky = new Sky()
  sky.scale.setScalar(scale)
  const m = sky.material
  m.uniforms.nightTint = { value: new THREE.Color(0, 0, 0) }
  m.uniforms.skyExposure = { value: exposure }
  m.fragmentShader = m.fragmentShader
    .replace('uniform float time;', 'uniform float time;\nuniform vec3 nightTint;\nuniform float skyExposure;')
    .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= skyExposure;\ngl_FragColor.rgb += nightTint * (1.0 - 0.6 * clamp(normalize(vWorldPosition - cameraPosition).y, 0.0, 1.0));\n#include <tonemapping_fragment>')
  const u = m.uniforms
  // a clean coastal sky: less haze, a tighter glow round the sun, so a low morning sun doesn't
  // bleach half the sky white
  u.turbidity.value = 2.6
  u.rayleigh.value = 1.6
  u.mieCoefficient.value = 0.0022
  u.mieDirectionalG.value = 0.9
  return sky
}
const NIGHT_SKY = new THREE.Color(0.012, 0.022, 0.05)

function useSkyEnvironment() {
  // the sky is rendered into a prefiltered environment map, so glass, water, brass and stone reflect
  // the actual sky of the hour, and indirect light takes its colour from it
  const { gl, scene } = useThree()
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const s = new THREE.Scene()
    const sky = makeSky(500)
    sky.material.uniforms.cloudCoverage.value = 0.35
    s.add(sky)
    const groundMat = new THREE.MeshBasicMaterial({ color: '#4a5a3a' })
    const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 32), groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -2
    s.add(ground)
    return { pmrem, s, sky, groundMat, rt: null, last: new THREE.Vector3(9, 9, 9) }
  }, [gl])
  useEffect(
    () => () => {
      env.rt?.dispose()
      env.pmrem.dispose()
    },
    [env]
  )
  return (dir, day, night) => {
    if (env.last.distanceToSquared(dir) < 0.00004) return
    env.last.copy(dir)
    env.sky.material.uniforms.sunPosition.value.copy(dir)
    env.sky.material.uniforms.nightTint.value.copy(NIGHT_SKY).multiplyScalar(night)
    // below the horizon the house sees mostly sea and sand, so reflections there are a grey-blue, not green
    env.groundMat.color.setRGB(0.3 * day + 0.01, 0.36 * day + 0.012, 0.38 * day + 0.02)
    const rt = env.pmrem.fromScene(env.s, 0, 0.1, 1000)
    scene.environment = rt.texture
    env.rt?.dispose()
    env.rt = rt
  }
}

function Daylight({ hour, mats }) {
  const sun = useRef()
  const hemi = useRef()
  const moon = useRef()
  const lamps = useRef([])
  const stars = useRef()
  const { scene } = useThree()
  const h = useRef(hour)
  const dir = useMemo(() => new THREE.Vector3(), [])
  const warm = useMemo(() => new THREE.Color('#ff9a52'), [])
  const white = useMemo(() => new THREE.Color('#fff4e3'), [])
  const fogDay = useMemo(() => new THREE.Color('#a9c6d6'), [])
  const fogDusk = useMemo(() => new THREE.Color('#e0b89a'), [])
  const fogNight = useMemo(() => new THREE.Color('#0a121c'), [])
  const tmp = useMemo(() => new THREE.Color(), [])
  const updateEnv = useSkyEnvironment()
  const sky = useMemo(() => {
    const s = makeSky(450, 0.6)
    const u = s.material.uniforms
    u.cloudCoverage.value = 0.38
    u.cloudDensity.value = 0.45
    u.cloudScale.value = 0.00018
    u.cloudSpeed.value = 0.00004
    return s
  }, [])
  useWind()

  useFrame((state, dt) => {
    h.current = prefersReducedMotion ? hour : THREE.MathUtils.damp(h.current, hour, 3, dt)
    // sunrise over the sea (east, +x) at 6:00, overhead at noon, sets in the west at 18:00
    const a = ((h.current - 6) / 12) * Math.PI
    dir.set(Math.cos(a), Math.sin(a) * 0.92, -0.38).normalize()
    const elev = dir.y
    const day = THREE.MathUtils.smoothstep(elev, -0.05, 0.25)
    const golden = 1 - THREE.MathUtils.smoothstep(elev, 0.04, 0.4)
    const night = 1 - THREE.MathUtils.smoothstep(elev, -0.12, 0.12)
    if (sun.current) {
      sun.current.position.copy(dir).multiplyScalar(60)
      sun.current.intensity = day * 2.6
      sun.current.color.lerpColors(warm, white, THREE.MathUtils.smoothstep(elev, 0.04, 0.55))
    }
    if (hemi.current) hemi.current.intensity = 0.04 + day * 0.12
    scene.environmentIntensity = 0.04 + day * 0.32 + night * 0.6
    lamps.current.forEach((l) => l && (l.intensity = night * l.userData.power))
    mats.lamp.emissiveIntensity = night * 6
    mats.pool.emissiveIntensity = night * 0.35
    mats.poolLight.emissiveIntensity = night * 12
    sky.material.uniforms.sunPosition.value.copy(dir)
    sky.material.uniforms.time.value = prefersReducedMotion ? 0 : state.clock.elapsedTime
    sky.material.uniforms.nightTint.value.copy(NIGHT_SKY).multiplyScalar(night)
    updateEnv(dir, day, night)
    if (moon.current) moon.current.intensity = night * 0.35
    if (scene.fog) {
      tmp.lerpColors(fogDay, fogDusk, golden * day)
      scene.fog.color.lerpColors(fogNight, tmp, day)
    }
    walk.night = night
    if (stars.current) stars.current.visible = night > 0.35

    // water: two ripple layers drift across each other
    if (!prefersReducedMotion) {
      const t = wind.t
      mats.pool.normalMap.offset.set(t * 0.012, t * 0.008)
      mats.pool.clearcoatNormalMap.offset.set(-t * 0.018, t * 0.011)
      mats.sea.normalMap.offset.set(-t * 0.006, t * 0.004)
      mats.sea.clearcoatNormalMap.offset.set(-t * 0.012, -t * 0.007)
    }
  })

  return (
    <>
      <primitive object={sky} />
      <Stars ref={stars} radius={200} depth={40} count={2500} factor={3} saturation={0} fade speed={0} />
      <fog attach="fog" args={['#a9c6d6', 110, 420]} />
      <directionalLight ref={moon} position={[-30, 50, 20]} color="#8fa6d6" intensity={0} />
      <hemisphereLight ref={hemi} args={['#dfefff', '#5b6b44', 0.3]} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-far={150}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-radius={3}
      />
      {[
        [-6, 4.5, -1, 18],
        [-9.5, 2.6, 9.8, 10],
        [-5.2, 2.3, 11.3, 8],
        [8.5, 3, 10, 9],
        [10, 1.2, -1.5, 6],
        [-15.2, 2.9, 0, 10],
        [-13, 3, 0, 6],
        [18.8, 0.4, 3.5, 6],
      ].map(([x, y, z, power], i) => (
        <pointLight
          key={i}
          ref={(el) => {
            if (el) {
              el.userData.power = power
              lamps.current[i] = el
            }
          }}
          position={[x, y, z]}
          color="#ffc27a"
          intensity={0}
          distance={16}
          decay={1.8}
        />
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
  [6.2, EYE + 0.05, 2.4],
  [4.0, EYE + 0.55, -1.5],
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
  const length = useMemo(() => curve.getLength(), [curve])
  const p = useRef(0)
  const stride = useRef({ phase: 0, amp: 0, t: 0 })
  const look = useMemo(() => new THREE.Vector3(...LOOKS[0][1]), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const a = useMemo(() => new THREE.Vector3(), [])
  const b = useMemo(() => new THREE.Vector3(), [])
  const side = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.1)
    const prev = p.current
    // a person walks with some weight: ease into and out of each step of the scroll
    p.current = prefersReducedMotion ? walk.p : THREE.MathUtils.damp(p.current, walk.p, 2.6, dt)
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
    look.lerp(tmp, prefersReducedMotion ? 1 : 1 - Math.exp(-dt * 3.2))

    if (!prefersReducedMotion) {
      // footsteps: a gentle bob and side-to-side sway, in step with the distance walked;
      // and when standing still, just breathing
      const s = stride.current
      const dist = Math.abs(p.current - prev) * length
      const speed = dist / Math.max(dt, 1e-4)
      s.amp = THREE.MathUtils.damp(s.amp, Math.min(speed / 1.4, 1), 4, dt)
      s.phase += (dist / 0.72) * Math.PI // one step every 72 cm
      s.t += dt
      const bob = Math.abs(Math.sin(s.phase)) * 0.035 * s.amp
      const sway = Math.sin(s.phase) * 0.018 * s.amp
      const breathe = Math.sin(s.t * 1.15) * 0.006 * (1 - s.amp)
      side.subVectors(look, camera.position).cross(up).normalize()
      camera.position.y += bob - 0.017 * s.amp + breathe
      camera.position.addScaledVector(side, sway)
      tmp.copy(look)
      tmp.y += Math.sin(s.t * 0.37) * 0.04 + Math.sin(s.t * 0.21) * 0.03
      tmp.addScaledVector(side, Math.sin(s.t * 0.29) * 0.05)
      camera.lookAt(tmp)
      camera.rotateZ(Math.sin(s.phase) * 0.004 * s.amp)
    } else camera.lookAt(look)

    // portrait screens need a wider lens to see the rooms
    const fov = size.width / size.height < 1 ? 76 : 58
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  })
  return null
}

function Post() {
  // bloom is for the lamps and the pool lights: by day a bright sky would spread a milky veil over
  // everything, so it fades in only as the evening comes on
  const bloom = useRef()
  useFrame(() => {
    if (bloom.current) bloom.current.intensity = 0.06 + walk.night * 0.55
  })
  return (
    <EffectComposer multisampling={4}>
      <N8AO aoRadius={1.4} distanceFalloff={0.5} intensity={2.4} quality="medium" halfRes />
      <Bloom ref={bloom} mipmapBlur luminanceThreshold={1.6} luminanceSmoothing={0.25} intensity={0.06} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={-0.06} />
      <Vignette offset={0.28} darkness={0.42} />
    </EffectComposer>
  )
}

export default function Scene({ hour, running }) {
  const mats = useMats()
  return (
    <Canvas
      className="walk__canvas"
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.5]}
      camera={{ position: PATH[0], fov: 58, near: 0.05, far: 900 }}
      frameloop={running ? 'always' : 'never'}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
    >
      <Daylight hour={hour} mats={mats} />
      <Villa mats={mats} />
      <Walker />
      <Post />
    </Canvas>
  )
}
