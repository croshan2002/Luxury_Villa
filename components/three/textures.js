import * as THREE from 'three'

/* ------------------------------------------------------------------------------------------------
   Procedural, tileable textures drawn once on a canvas at load. No image downloads: every surface
   gets real material detail (grain, joints, speckle, mosaic) so the house stops reading as flat
   colour. Each texture is sized in metres (`m`) and the box geometry carries world-space UVs, so a
   plank is a plank wide whatever the size of the box it sits on.
------------------------------------------------------------------------------------------------- */

// deterministic random so the textures look the same on every load
function rng(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Tileable fbm noise, built the fast way: each octave is a tiny random grid that the canvas scales up
// with bilinear filtering (native code), padded with wrapped borders so the result tiles seamlessly.
// The octaves are blended as a weighted average, then read back once as a float field.
function fbmField(size, { base = 4, octaves = 5, seed = 1, sx = 1, sy = 1 } = {}) {
  const r = rng(seed)
  const [out, ctx] = canvas(size)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  let total = 0
  for (let o = 0; o < octaves; o++) {
    const n = base * 2 ** o
    const nx = Math.max(1, Math.round(n * sx))
    const ny = Math.max(1, Math.round(n * sy))
    if (nx > size || ny > size) break
    const w = 0.5 ** o
    total += w
    const small = document.createElement('canvas')
    small.width = nx + 2
    small.height = ny + 2
    const sc = small.getContext('2d')
    const img = sc.createImageData(nx + 2, ny + 2)
    const cell = new Uint8Array(nx * ny).map(() => r() * 255)
    for (let y = 0; y < ny + 2; y++)
      for (let x = 0; x < nx + 2; x++) {
        const v = cell[((y - 1 + ny) % ny) * nx + ((x - 1 + nx) % nx)]
        const i = (y * (nx + 2) + x) * 4
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v
        img.data[i + 3] = 255
      }
    sc.putImageData(img, 0, 0)
    ctx.globalAlpha = w / total
    ctx.drawImage(small, 1, 1, nx, ny, 0, 0, size, size)
  }
  const d = ctx.getImageData(0, 0, size, size).data
  const f = new Float32Array(size * size)
  // stretch the averaged noise back to a usable 0..1 contrast
  let lo = 1
  let hi = 0
  for (let i = 0; i < f.length; i++) {
    const v = d[i * 4] / 255
    f[i] = v
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  const k = 1 / Math.max(hi - lo, 1e-3)
  for (let i = 0; i < f.length; i++) f[i] = 0.2 + (f[i] - lo) * k * 0.6
  out.width = 0
  return f
}

const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v)
const hex = (c) => {
  const col = new THREE.Color(c)
  return [col.r * 255, col.g * 255, col.b * 255]
}

function canvas(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d', { willReadFrequently: true })]
}

function toTexture(c, metres, { srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = aniso
  const [mx, my] = Array.isArray(metres) ? metres : [metres, metres]
  t.repeat.set(1 / mx, 1 / my)
  t.needsUpdate = true
  return t
}

// paint a noise field over a colour, pixel by pixel
function paintField(ctx, size, field, colA, colB, contrast = 1, extra) {
  const img = ctx.getImageData(0, 0, size, size)
  const d = img.data
  const A = hex(colA)
  const Bc = hex(colB)
  for (let i = 0; i < size * size; i++) {
    let t = (field[i] - 0.5) * contrast + 0.5
    t = t < 0 ? 0 : t > 1 ? 1 : t
    let r = A[0] + (Bc[0] - A[0]) * t
    let g = A[1] + (Bc[1] - A[1]) * t
    let b = A[2] + (Bc[2] - A[2]) * t
    if (extra) [r, g, b] = extra(i, r, g, b)
    d[i * 4] = clamp255(r)
    d[i * 4 + 1] = clamp255(g)
    d[i * 4 + 2] = clamp255(b)
    d[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
}

/* ---------------- surfaces ---------------- */

export function plasterTexture(tint = '#ebe6dc') {
  const S = 512
  const [c, ctx] = canvas(S)
  const f = fbmField(S, { base: 4, octaves: 6, seed: 3 })
  const r = rng(9)
  const col = new THREE.Color(tint)
  const dark = col.clone().multiplyScalar(0.9)
  const light = col.clone().lerp(new THREE.Color('#ffffff'), 0.25)
  paintField(ctx, S, f, dark, light, 0.55, (i, R, G, B) => {
    const k = (r() - 0.5) * 7 // trowel speckle
    return [R + k, G + k, B + k]
  })
  return toTexture(c, 3)
}

export function limestoneTexture() {
  // honed limestone in 1.2 × 0.6 m slabs, staggered, with hairline joints
  const S = 1024
  const [c, ctx] = canvas(S)
  const f = fbmField(S, { base: 3, octaves: 6, seed: 11 })
  const v = fbmField(S, { base: 6, octaves: 4, seed: 41, sx: 3, sy: 0.4 })
  paintField(ctx, S, f, '#c9bfae', '#e6dfd2', 1.4, (i, R, G, B) => {
    const vein = Math.max(0, 1 - Math.abs(v[i] - 0.5) * 40) * 10
    return [R - vein, G - vein, B - vein * 0.8]
  })
  // per-slab tone shift + joints (texture = 2.4 m square: 2 slabs across, 4 down)
  const r = rng(5)
  const px = S / 2.4
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 0.6 : 0
    for (let col = -1; col < 3; col++) {
      const x = (col * 1.2 + off) * px
      ctx.fillStyle = `rgba(${r() > 0.5 ? '255,250,240' : '120,105,85'},${0.03 + r() * 0.05})`
      ctx.fillRect(x, row * 0.6 * px, 1.2 * px, 0.6 * px)
      ctx.fillStyle = 'rgba(90,80,65,0.55)'
      ctx.fillRect(x, row * 0.6 * px, 1.5, 0.6 * px)
    }
    ctx.fillRect(0, row * 0.6 * px, S, 1.5)
  }
  return toTexture(c, 2.4)
}

export function woodTexture({ plank = 0.14, length = 1.8, light = '#a37b55', dark = '#6d4a2e', gap = true, seed = 7, metres = 1.68, size = 1024 } = {}) {
  // planks along u, each with its own tone, grain and staggered butt joints
  const S = size
  const [c, ctx] = canvas(S)
  const grain = fbmField(S, { base: 4, octaves: 5, seed, sx: 0.08, sy: 3 })
  const fine = fbmField(S, { base: 32, octaves: 2, seed: seed + 3, sx: 0.05, sy: 2 })
  const r = rng(seed)
  const px = S / metres
  const rows = Math.round(metres / plank)
  const tones = Array.from({ length: rows * 4 }, () => r())
  const joints = Array.from({ length: rows }, () => r() * length)
  paintField(ctx, S, grain, dark, light, 2.2, (i, R, G, B) => {
    const x = i % S
    const y = (i / S) | 0
    const row = Math.floor(y / (plank * px))
    const seg = Math.floor((x / px + joints[row % rows]) / length)
    const t = (tones[(row * 3 + seg) % tones.length] - 0.5) * 34
    const ff = (fine[i] - 0.5) * 30
    return [R + t + ff, G + t * 0.8 + ff * 0.8, B + t * 0.6 + ff * 0.6]
  })
  if (gap) {
    ctx.fillStyle = 'rgba(25,16,10,0.85)'
    for (let row = 0; row < rows; row++) {
      ctx.fillRect(0, row * plank * px, S, 3)
      for (let k = -1; k < metres / length + 1; k++) {
        const x = (k * length - joints[row]) * px
        ctx.fillRect(((x % S) + S) % S, row * plank * px, 2, plank * px)
      }
    }
  }
  return toTexture(c, metres)
}

export function grassTexture() {
  const S = 1024
  const [c, ctx] = canvas(S)
  const f = fbmField(S, { base: 4, octaves: 6, seed: 21 })
  const g = fbmField(S, { base: 64, octaves: 2, seed: 23 })
  const r = rng(2)
  paintField(ctx, S, f, '#3f5a26', '#7f9a48', 1.8, (i, R, G, B) => {
    const blade = (g[i] - 0.5) * 60 + (r() - 0.5) * 26
    const dry = Math.max(0, f[i] - 0.62) * 260 // sun-burnt patches
    return [R + blade * 0.6 + dry * 0.6, G + blade + dry * 0.25, B + blade * 0.3]
  })
  return toTexture(c, 6)
}

export function sandTexture() {
  const S = 512
  const [c, ctx] = canvas(S)
  const f = fbmField(S, { base: 3, octaves: 6, seed: 31 })
  const ripple = fbmField(S, { base: 8, octaves: 3, seed: 33, sx: 0.3, sy: 2.5 })
  const r = rng(4)
  paintField(ctx, S, f, '#c7b088', '#e8d8b6', 1.5, (i, R, G, B) => {
    const k = (r() - 0.5) * 34 + (ripple[i] - 0.5) * 24
    return [R + k, G + k, B + k * 0.9]
  })
  return toTexture(c, 6)
}

export function athangudiTexture() {
  // 30 cm hand-made tiles: ochre field, a quarter-circle motif in ivory and oxide red, black border
  const S = 512
  const [c, ctx] = canvas(S)
  const t = S / 2
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const x = i * t
      const y = j * t
      ctx.fillStyle = '#b5532f'
      ctx.fillRect(x, y, t, t)
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, t, t)
      ctx.clip()
      for (const [cx, cy] of [[x, y], [x + t, y], [x, y + t], [x + t, y + t]]) {
        ctx.fillStyle = '#e9dcc0'
        ctx.beginPath()
        ctx.arc(cx, cy, t * 0.42, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#c98a2f'
        ctx.beginPath()
        ctx.arc(cx, cy, t * 0.3, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#20302f'
        ctx.beginPath()
        ctx.arc(cx, cy, t * 0.12, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      ctx.strokeStyle = 'rgba(30,20,15,0.7)'
      ctx.lineWidth = 3
      ctx.strokeRect(x + 1.5, y + 1.5, t - 3, t - 3)
    }
  // patina: worn, polished, slightly uneven
  const f = fbmField(S, { base: 4, octaves: 5, seed: 51 })
  const img = ctx.getImageData(0, 0, S, S)
  for (let i = 0; i < S * S; i++) {
    const k = (f[i] - 0.5) * 40
    img.data[i * 4] = clamp255(img.data[i * 4] + k)
    img.data[i * 4 + 1] = clamp255(img.data[i * 4 + 1] + k)
    img.data[i * 4 + 2] = clamp255(img.data[i * 4 + 2] + k)
  }
  ctx.putImageData(img, 0, 0)
  return toTexture(c, 0.6)
}

export function mosaicTexture() {
  // 25 mm glass mosaic for the pool shell
  const S = 512
  const [c, ctx] = canvas(S)
  const n = 20
  const t = S / n
  const r = rng(8)
  ctx.fillStyle = '#d7e4e3'
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const k = r()
      const col = new THREE.Color().setHSL(0.53 + (r() - 0.5) * 0.04, 0.55 + r() * 0.2, 0.42 + k * 0.16)
      ctx.fillStyle = `#${col.getHexString()}`
      ctx.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3)
    }
  return toTexture(c, 0.5)
}

export function marbleTexture() {
  // black granite with pale veins for the kitchen island and the coffee table
  const S = 512
  const [c, ctx] = canvas(S)
  const f = fbmField(S, { base: 3, octaves: 6, seed: 61 })
  const w = fbmField(S, { base: 2, octaves: 6, seed: 67 })
  const r = rng(3)
  paintField(ctx, S, f, '#1c1b1a', '#3b3936', 1.2, (i, R, G, B) => {
    const x = i % S
    const vein = Math.max(0, 1 - Math.abs(Math.sin((x / S) * 6 + w[i] * 9)) * 14) * 120
    const fleck = r() > 0.995 ? 60 : 0
    return [R + vein + fleck, G + vein + fleck, B + vein * 0.95 + fleck]
  })
  return toTexture(c, 2)
}

export function fabricTexture(tint) {
  // linen: a fine cross weave with slubs
  const S = 256
  const [c, ctx] = canvas(S)
  const f = fbmField(S, { base: 8, octaves: 3, seed: 71, sx: 4, sy: 0.3 })
  const col = new THREE.Color(tint)
  paintField(ctx, S, f, col.clone().multiplyScalar(0.86), col.clone().lerp(new THREE.Color('#fff'), 0.08), 1.4, (i, R, G, B) => {
    const x = i % S
    const y = (i / S) | 0
    const weave = ((x % 4 < 2) ^ (y % 4 < 2) ? 1 : -1) * 6
    return [R + weave, G + weave, B + weave]
  })
  return toTexture(c, 0.25)
}

export function barkTexture() {
  // coconut trunk: horizontal leaf-scar rings over grey-brown fibre
  const S = 512
  const [c, ctx] = canvas(S)
  // tube UVs run u along the trunk, v around it
  const f = fbmField(S, { base: 4, octaves: 5, seed: 81, sx: 0.4, sy: 6 })
  paintField(ctx, S, f, '#5b4e40', '#9a8b75', 1.6, (i, R, G, B) => {
    const x = i % S
    const ring = Math.pow(Math.abs(Math.sin((x / S) * Math.PI * 14)), 10) * -55
    return [R + ring, G + ring, B + ring]
  })
  return toTexture(c, [1, 1])
}

/* ---------------- foliage (alpha cut-outs) ---------------- */

export function frondTexture() {
  // a single coconut frond seen flat: a midrib with drooping leaflets, cut out with alpha
  const W = 256
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const r = rng(91)
  ctx.lineCap = 'round'
  for (let i = 0; i < 70; i++) {
    const y = 40 + (i / 70) * (H - 60)
    const len = (W / 2 - 6) * Math.sin((i / 70) * Math.PI * 0.92 + 0.15) * (0.85 + r() * 0.15)
    for (const s of [-1, 1]) {
      const g = 90 + r() * 50
      ctx.strokeStyle = `rgb(${50 + r() * 30},${g},${30 + r() * 20})`
      ctx.lineWidth = 5 + r() * 3
      ctx.beginPath()
      ctx.moveTo(W / 2, y)
      ctx.quadraticCurveTo(W / 2 + s * len * 0.6, y + 10, W / 2 + s * len, y + 34 + r() * 20)
      ctx.stroke()
    }
  }
  ctx.strokeStyle = '#8a8a4a'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(W / 2, 0)
  ctx.lineTo(W / 2, H)
  ctx.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function leafClusterTexture(seed = 101, palette = ['#3f6b2a', '#56813a', '#2f5422', '#6b8f45']) {
  // a spray of small pinnate leaves (tamarind / frangipani canopy card)
  const S = 512
  const [c, ctx] = canvas(S)
  ctx.clearRect(0, 0, S, S)
  const r = rng(seed)
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2
    const d = Math.sqrt(r()) * S * 0.42
    const x = S / 2 + Math.cos(a) * d
    const y = S / 2 + Math.sin(a) * d
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(r() * Math.PI * 2)
    ctx.fillStyle = palette[(r() * palette.length) | 0]
    ctx.beginPath()
    const L = 16 + r() * 16
    ctx.ellipse(0, 0, L, L * 0.38, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,220,0.12)'
    ctx.beginPath()
    ctx.ellipse(-L * 0.2, -L * 0.1, L * 0.6, L * 0.14, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/* ---------------- water ripples (normal map) ---------------- */

export function waterNormalTexture() {
  const S = 512
  const h = fbmField(S, { base: 8, octaves: 5, seed: 121 })
  const data = new Uint8Array(S * S * 4)
  const at = (x, y) => h[((y + S) % S) * S + ((x + S) % S)]
  const k = 6
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k * 8
      const dy = (at(x, y + 1) - at(x, y - 1)) * k * 8
      const l = 1 / Math.hypot(dx, dy, 1)
      const i = (y * S + x) * 4
      data[i] = (-dx * l * 0.5 + 0.5) * 255
      data[i + 1] = (-dy * l * 0.5 + 0.5) * 255
      data[i + 2] = (l * 0.5 + 0.5) * 255
      data[i + 3] = 255
    }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}
