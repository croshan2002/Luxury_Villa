'use client'

import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { wind } from './Plants'

/* ------------------------------------------------------------------------------------------------
   The Bay of Bengal off Akkarai: a swell rolling in from the east, built from Gerstner waves (the
   water moves in circles, so crests sharpen and troughs flatten, like real sea). The waves run up and
   back down the sloping beach, so the waterline moves on its own. Where the water is shallow it turns
   turquoise over the sand, waves break into lines of foam, and a wash of foam laps the shore.
   The same material as before (env reflections, ripple normal maps); only its shader is extended.
------------------------------------------------------------------------------------------------- */

// the beach slopes down from x = 35 (see Ground in Scene.jsx); keep the two in step
export const BEACH = { start: 29, slope: 0.045 }
const SEA_Y = -0.35

// direction (towards the shore, -x), wavelength (m), amplitude (m), sharpness
const WAVES = [
  [[-1, 0.12], 26, 0.26, 2.6],
  [[-1, -0.32], 14, 0.13, 2.8],
  [[-0.85, 0.5], 8.5, 0.06, 2.6],
  [[-1, 0.05], 4.6, 0.03, 2.4],
  [[-0.6, -0.8], 2.7, 0.016, 2],
]

const glslWaves = WAVES.map(
  ([[dx, dz], L, A, Q]) => `  wave(p, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}), ${L.toFixed(2)}, ${A.toFixed(3)} * shoal, ${Q.toFixed(2)}, disp, nrm, crest);`
).join('\n')

const common = /* glsl */ `
uniform float uTime;
varying vec3 vSeaP;
varying float vCrest;

void wave(vec2 p, vec2 d, float L, float A, float Q, inout vec3 disp, inout vec3 nrm, inout float crest) {
  d = normalize(d);
  float k = 6.2831853 / L;
  float w = sqrt(9.8 * k);               // deep-water dispersion: long waves travel faster
  float f = k * dot(d, p) - w * uTime;
  float c = cos(f);
  float s = sin(f);
  float qa = Q * A;
  disp += vec3(qa * d.x * c, A * s, qa * d.y * c);
  nrm.x -= d.x * k * A * c;
  nrm.z -= d.y * k * A * c;
  nrm.y -= Q * k * A * s;
  crest += A * s;
}
`

const vertexWaves = /* glsl */ `
  vec3 seaWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vec2 p = seaWorld.xz;
  // shoaling: the swell loses height as it meets the beach, so the run-up stays gentle
  float shoal = mix(0.35, 1.0, smoothstep(${BEACH.start + 6}.0, ${BEACH.start + 45}.0, p.x));
  vec3 disp = vec3(0.0);
  vec3 nrm = vec3(0.0, 1.0, 0.0);
  float crest = 0.0;
${glslWaves}
  // far off, the waves are smaller than a pixel: flatten their normals so the sea doesn't shimmer
  nrm.xz *= mix(1.0, 0.35, smoothstep(25.0, 160.0, distance(seaWorld, cameraPosition)));
  vec3 objectNormal = normalize(nrm);
  vCrest = crest / max(shoal, 0.001);
  vSeaP = seaWorld + disp;
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3( tangent.xyz );
  #endif
`

const fragmentFoam = /* glsl */ `
float seaHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float seaNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(seaHash(i), seaHash(i + vec2(1.0, 0.0)), f.x), mix(seaHash(i + vec2(0.0, 1.0)), seaHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`

const fragmentColour = /* glsl */ `
  // depth over the sloping sand
  float seaBed = -max(vSeaP.x - ${BEACH.start}.0, 0.0) * ${BEACH.slope};
  float seaDepth = vSeaP.y - seaBed;
  vec3 shallow = vec3(0.23, 0.55, 0.52);
  diffuseColor.rgb = mix(shallow, diffuseColor.rgb, smoothstep(0.05, 2.2, seaDepth));

  vec2 fp = vSeaP.xz * vec2(0.9, 0.45);
  float fn = seaNoise(fp + vec2(uTime * 0.3, 0.0)) * 0.6 + seaNoise(fp * 3.1 - vec2(0.0, uTime * 0.2)) * 0.4;

  // the wash: a lacy edge of foam where the water runs thin over the sand
  float wash = 1.0 - smoothstep(0.0, 0.08 + 0.12 * fn, seaDepth);
  // lines of broken surf riding in on the main swell, only where it is shallow enough to break
  float k1 = 6.2831853 / 26.0;
  float ph = k1 * dot(normalize(vec2(-1.0, 0.12)), vSeaP.xz) - sqrt(9.8 * k1) * uTime;
  float surf = smoothstep(0.55, 0.98, sin(ph + 0.9 + fn * 0.8)) * smoothstep(0.15, 0.45, seaDepth) * (1.0 - smoothstep(0.7, 1.7, seaDepth));
  // whitecaps on the sharpest crests further out
  float caps = smoothstep(0.3, 0.42, vCrest + fn * 0.12) * 0.5;
  float seaFoam = clamp(max(wash, max(surf, caps)) * smoothstep(0.25, 0.65, fn + 0.25), 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.94), seaFoam);
`

export default function Sea({ material }) {
  const { geometry, mat } = useMemo(() => {
    // fine enough to carry the waves, finest where they meet the beach
    const g = new THREE.PlaneGeometry(300, 600, 300, 160)
    g.rotateX(-Math.PI / 2)
    const uniforms = { uTime: { value: 0 } }
    const m = material
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${common}`)
        .replace('#include <beginnormal_vertex>', vertexWaves)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += disp;')
      sh.fragmentShader = sh.fragmentShader
        // the sea only ever reflects sky: keep reflections above the horizon, as real ocean shaders do
        .replace(
          '#include <envmap_physical_pars_fragment>',
          THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
            'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
            'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n\t\t\treflectVec.y = max( reflectVec.y, 0.03 );\n\t\t\treflectVec = normalize( reflectVec );'
          )
        )
        .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec3 vSeaP;\nvarying float vCrest;\n${fragmentFoam}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${fragmentColour}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, seaFoam);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - seaFoam;\n#endif')
    }
    m.customProgramCacheKey = () => 'villa-sea-v3'
    m.userData.uniforms = uniforms
    m.needsUpdate = true
    return { geometry: g, mat: m }
  }, [material])

  useFrame(() => {
    mat.userData.uniforms.uTime.value = wind.t
  })

  return <mesh geometry={geometry} material={mat} position={[170, SEA_Y, 0]} receiveShadow frustumCulled={false} />
}
