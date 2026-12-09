'use client'

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { prefersReducedMotion } from '@/lib/store'
import { barkTexture, frondTexture, leafClusterTexture } from './textures'

// shared wind clock, so the palms, the canopy and the grass move as one breeze
export const wind = { t: 0, gust: 0 }

export function useWind() {
  useFrame((_, dt) => {
    if (prefersReducedMotion) return
    wind.t += dt
    // a slow, irregular gust envelope over a steady sea breeze
    wind.gust = 0.55 + 0.25 * Math.sin(wind.t * 0.31) + 0.2 * Math.sin(wind.t * 0.83 + 1.7)
  })
}

function rand(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/* ---------------- coconut palm ---------------- */

function useBark() {
  return useMemo(() => {
    const map = barkTexture()
    map.repeat.set(6, 1)
    return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 0.95 })
  }, [])
}

function frondGeometry(len = 4.6, width = 1.5) {
  // a long strip that arches out and droops, folded slightly along the midrib
  const g = new THREE.PlaneGeometry(width, len, 4, 14)
  g.translate(0, len / 2, 0)
  g.rotateX(-Math.PI / 2) // lie along +z
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = -p.getZ(i) // 0..len outwards
    const t = z / len
    const y = 0.9 * t - 1.9 * t * t + Math.abs(x) * 0.35 // up then down, V-fold
    p.setXYZ(i, x * (1 - t * 0.35), y, z)
  }
  g.computeVertexNormals()
  return g
}

function Palm({ position, height = 8, lean = [0.8, 0.2], seed = 1, frondMat, bark }) {
  const crown = useRef()
  const fronds = useRef([])
  const { trunk, top, list } = useMemo(() => {
    const r = rand(seed * 977)
    const pts = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5
      // a palm bends towards the light: more lean near the top
      return new THREE.Vector3(lean[0] * t * t * height * 0.18, t * height, lean[1] * t * t * height * 0.18)
    })
    const curve = new THREE.CatmullRomCurve3(pts)
    const g = new THREE.TubeGeometry(curve, 24, 0.17, 10, false)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const seg = Math.floor(i / 11)
      const t = seg / 24
      const c = curve.getPointAt(t)
      const k = 1.35 - t * 0.55 + (t < 0.05 ? 0.35 : 0) // flared base, tapering top
      pos.setXYZ(i, c.x + (pos.getX(i) - c.x) * k, pos.getY(i), c.z + (pos.getZ(i) - c.z) * k)
    }
    g.computeVertexNormals()
    const list = Array.from({ length: 18 }, (_, i) => ({
      yaw: (i / 18) * Math.PI * 2 + r() * 0.3,
      pitch: -0.15 + r() * 0.55 - (i % 3 === 0 ? 0.35 : 0),
      len: 0.8 + r() * 0.35,
      phase: r() * 10,
    }))
    return { trunk: g, top: curve.getPointAt(1), list }
  }, [height, lean, seed])
  const geo = useMemo(() => frondGeometry(), [])

  useFrame(() => {
    if (!crown.current) return
    const t = wind.t
    const g = wind.gust
    crown.current.rotation.z = Math.sin(t * 0.7 + seed) * 0.02 * g
    crown.current.rotation.x = Math.sin(t * 0.53 + seed * 2) * 0.015 * g
    fronds.current.forEach((f, i) => {
      if (!f) return
      const d = list[i]
      f.rotation.x = -d.pitch + Math.sin(t * 1.7 + d.phase) * 0.06 * g + Math.sin(t * 3.1 + d.phase * 2) * 0.02
      f.rotation.z = Math.sin(t * 1.3 + d.phase) * 0.05 * g
    })
  })

  return (
    <group position={position}>
      <mesh geometry={trunk} material={bark} castShadow receiveShadow />
      <group ref={crown} position={top}>
        {/* coconuts */}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.7) * 0.28, -0.35, Math.sin(i * 1.7) * 0.28]} castShadow>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color="#5c6b2a" roughness={0.6} />
          </mesh>
        ))}
        {list.map((d, i) => (
          <group key={i} rotation={[0, d.yaw, 0]}>
            <mesh ref={(el) => (fronds.current[i] = el)} geometry={geo} material={frondMat} scale={d.len} castShadow />
          </group>
        ))}
      </group>
    </group>
  )
}

export function Palms({ items }) {
  const bark = useBark()
  const frondMat = useMemo(() => {
    const map = frondTexture()
    return new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, color: '#d8e6c2' })
  }, [])
  return items.map((it, i) => <Palm key={i} {...it} seed={i + 3} frondMat={frondMat} bark={bark} />)
}

/* ---------------- broadleaf tree (tamarind, frangipani) ---------------- */

function canopyGeometry({ cards = 140, radius = [2.6, 1.6, 2.6], centre = [0, 4.6, 0], size = 1.5, seed = 1 }) {
  // many crossed leaf cards in an ellipsoid; normals point out from the centre so the
  // crown shades like a soft volume instead of a pile of flat planes
  const r = rand(seed * 131)
  const c = new THREE.Vector3(...centre)
  const parts = []
  for (let i = 0; i < cards; i++) {
    const u = r() * 2 - 1
    const th = r() * Math.PI * 2
    const rr = Math.cbrt(0.25 + r() * 0.75)
    const s = Math.sqrt(1 - u * u)
    const p = new THREE.Vector3(Math.cos(th) * s * radius[0] * rr, u * radius[1] * rr, Math.sin(th) * s * radius[2] * rr).add(c)
    const g = new THREE.PlaneGeometry(size * (0.7 + r() * 0.6), size * (0.7 + r() * 0.6))
    g.rotateX(r() * Math.PI)
    g.rotateY(r() * Math.PI)
    g.rotateZ(r() * Math.PI)
    g.translate(p.x, p.y, p.z)
    const pos = g.attributes.position
    const nor = g.attributes.normal
    const v = new THREE.Vector3()
    for (let k = 0; k < pos.count; k++) {
      v.set(pos.getX(k), pos.getY(k), pos.getZ(k)).sub(c)
      v.y *= 1.6 // flatter top lighting
      v.normalize()
      nor.setXYZ(k, v.x, v.y, v.z)
    }
    parts.push(g)
  }
  return mergeGeometries(parts)
}

function branchGeometry(seed, height, spread) {
  const r = rand(seed * 71)
  const parts = []
  const trunkTop = new THREE.Vector3(0, height, 0)
  const trunk = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, height * 0.5, 0.05), trunkTop]),
    10,
    0.2,
    8
  )
  parts.push(trunk)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r()
    const start = new THREE.Vector3(0.1, height * (0.75 + r() * 0.25), 0)
    const mid = start.clone().add(new THREE.Vector3(Math.cos(a) * spread * 0.4, 0.8 + r() * 0.5, Math.sin(a) * spread * 0.4))
    const end = start.clone().add(new THREE.Vector3(Math.cos(a) * spread, 1.3 + r() * 0.8, Math.sin(a) * spread))
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, end]), 8, 0.07 + r() * 0.04, 6))
  }
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))
}

export function BroadTree({ position, scale = 1, seed = 1, flowers = false }) {
  const canopy = useRef()
  const { wood, leaves, bark, leafMat } = useMemo(() => {
    const tex = leafClusterTexture(100 + seed, flowers ? ['#3e6a2c', '#4f7c35', '#f4ead6', '#f7e7b0'] : undefined)
    const bm = barkTexture()
    bm.repeat.set(2, 1)
    return {
      wood: branchGeometry(seed, 3.2, 2),
      leaves: canopyGeometry({ seed, centre: [0, 4.9, 0], radius: [2.8, 1.7, 2.8], cards: 150 }),
      bark: new THREE.MeshStandardMaterial({ map: bm, bumpMap: bm, bumpScale: 2, color: '#8a7a68', roughness: 1 }),
      leafMat: new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }),
    }
  }, [seed, flowers])

  useFrame(() => {
    if (!canopy.current) return
    const t = wind.t + seed * 3
    canopy.current.rotation.z = Math.sin(t * 0.9) * 0.012 * wind.gust
    canopy.current.rotation.x = Math.sin(t * 0.7 + 1) * 0.01 * wind.gust
    canopy.current.position.y = Math.sin(t * 2.3) * 0.01
  })

  return (
    <group position={position} scale={scale}>
      <mesh geometry={wood} material={bark} castShadow receiveShadow />
      <group ref={canopy}>
        <mesh geometry={leaves} material={leafMat} castShadow receiveShadow />
      </group>
    </group>
  )
}

/* ---------------- grass ---------------- */

const bladeGeometry = (() => {
  let g
  return () => {
    if (g) return g
    // a tapered blade, 3 segments tall; normals face up so it lights like the lawn beneath
    const h = 1
    const pts = [
      [-0.5, 0], [0.5, 0],
      [-0.4, 0.35], [0.4, 0.35],
      [-0.25, 0.7], [0.25, 0.7],
      [0, 1],
    ]
    const pos = new Float32Array(pts.flatMap(([x, y]) => [x, y * h, 0]))
    const nor = new Float32Array(pts.flatMap(() => [0, 1, 0]))
    const uv = new Float32Array(pts.flatMap(([x, y]) => [x + 0.5, y]))
    g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6])
    return g
  }
})()

export function Grass({ areas, density = 30, avoid = [] }) {
  const ref = useRef()
  const { mesh, uniforms } = useMemo(() => {
    const r = rand(17)
    const mats = []
    const colors = []
    const m4 = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const base = [new THREE.Color('#4e6b2c'), new THREE.Color('#6f8a3a'), new THREE.Color('#8a9a4a'), new THREE.Color('#5d7a30')]
    for (const [x1, x2, z1, z2] of areas) {
      const n = Math.round((x2 - x1) * (z2 - z1) * density)
      for (let i = 0; i < n; i++) {
        const x = x1 + r() * (x2 - x1)
        const z = z1 + r() * (z2 - z1)
        if (avoid.some(([a1, a2, b1, b2]) => x > a1 && x < a2 && z > b1 && z < b2)) continue
        e.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.5)
        q.setFromEuler(e)
        const h = 0.07 + r() * r() * 0.14 // a kept lawn, not a meadow
        const w = 0.02 + r() * 0.025
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, 1))
        mats.push(m4.clone())
        colors.push(base[(r() * base.length) | 0].clone().multiplyScalar(0.8 + r() * 0.4))
      }
    }
    const uniforms = { uTime: { value: 0 }, uGust: { value: 0.6 } }
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85 })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime
      sh.uniforms.uGust = uniforms.uGust
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uGust; varying float vH;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = uv.y;')
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
          float sway = sin(uTime * 1.6 + mvPosition.x * 0.35 + mvPosition.z * 0.2) * 0.7 + sin(uTime * 3.7 + mvPosition.x * 1.3) * 0.3;
          mvPosition.x += sway * uGust * uv.y * uv.y * 0.04;
          mvPosition.z += sway * uGust * uv.y * uv.y * 0.015;
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`
        )
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.45, 1.1, vH);')
    }
    const mesh = new THREE.InstancedMesh(bladeGeometry(), mat, mats.length)
    mats.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, colors[i])
    })
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    return { mesh, uniforms }
  }, [areas, density, avoid])

  useFrame(() => {
    uniforms.uTime.value = wind.t
    uniforms.uGust.value = wind.gust
  })

  return <primitive ref={ref} object={mesh} />
}
