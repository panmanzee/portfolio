import * as THREE from 'three';

export const VERT = /* glsl */ `
varying vec2 vUv;
varying float vWx;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWx = w.x;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.0, 3.0); a *= 0.5; }
  return s;
}`;

/** One mountain ridge. The crest height comes from a 1D lookup texture (built once on the CPU), so the per-pixel cost is small. */
export const RIDGE_FRAG = /* glsl */ `
uniform vec3 uInk; uniform vec3 uPaper;
uniform sampler2D uH;
uniform float uX0, uSpan, uFade, uFreq, uSeed;
varying vec2 vUv; varying float vWx;
${NOISE}
void main() {
  float h = texture2D(uH, vec2((vWx - uX0) / uSpan, 0.5)).r;
  float y = vUv.y;
  float aa = fwidth(y) * 1.5;
  float body = 1.0 - smoothstep(h - aa, h + aa, y);
  if (body < 0.002) discard;
  float d = h - y;
  float wash = smoothstep(0.0, uFade, d);
  vec3 col = mix(uInk, mix(uInk, uPaper, 0.82), wash);
  float rim = 1.0 - smoothstep(0.0, 0.02, d);
  col = mix(col, uInk * 0.72, rim * 0.4);
  float x = vWx * uFreq + uSeed;
  float g = vnoise(vec2(x * 5.0, y * 26.0)) * 0.65 + vnoise(vec2(x * 11.0, y * 52.0)) * 0.35;
  float streak = vnoise(vec2(x * 22.0, y * 2.5));
  col = mix(col, uPaper, clamp((g - 0.5) * 0.22 + (streak - 0.5) * 0.12 * wash, 0.0, 0.3));
  gl_FragColor = vec4(col, body);
  #include <colorspace_fragment>
}`;

// CPU twin of the GLSL noise, used only to bake the crest-height lookup.
const fract = (v: number) => v - Math.floor(v);
function hash(x: number, y: number) {
  let px = fract(x * 123.34), py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d; py += d;
  return fract(px * py);
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
function fbm(x: number, y: number) {
  let a = 0.5, s = 0;
  for (let i = 0; i < 4; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 3; a *= 0.5; }
  return s;
}
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** crest height (fraction of the plane height) for world x, as a half-float lookup texture */
export function bakeRidge(x0: number, span: number, freq: number, seed: number, base: number, amp: number, n = 4096) {
  const data = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const x = (x0 + (i / (n - 1)) * span) * freq + seed;
    const a = fbm(x, seed), b = fbm(x * 2.7 + 9, seed + 4);
    data[i] = THREE.DataUtils.toHalfFloat(base + amp * (sstep(0.18, 0.82, a) * 0.95 + b * 0.28 - 0.12));
  }
  const t = new THREE.DataTexture(data, n, 1, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

/** Drifting mist band. */
export const MIST_FRAG = /* glsl */ `
uniform vec3 uPaper;
uniform float uY, uH, uOpacity, uTime, uFreq;
varying vec2 vUv; varying float vWx;
${NOISE}
void main() {
  float b = exp(-pow((vUv.y - uY) / uH, 2.0));
  if (b < 0.03) discard;
  float n = fbm(vec2(vWx * uFreq + uTime * 0.035, vUv.y * 3.0 + uTime * 0.01));
  float a = b * smoothstep(0.28, 0.78, n) * uOpacity;
  gl_FragColor = vec4(uPaper, a);
  #include <colorspace_fragment>
}`;

/** Rice-paper sky, drawn in clip space behind everything. */
export const SKY_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
export const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uBottom; uniform vec2 uRes; uniform float uCam;
varying vec2 vUv;
${NOISE}
void main() {
  vec3 col = mix(uBottom, uTop, smoothstep(0.35, 1.0, vUv.y));
  // faint pale sun, high and soft
  float sun = smoothstep(0.17, 0.0, distance(vUv * vec2(uRes.x / uRes.y, 1.0), vec2(0.78 * uRes.x / uRes.y, 0.74)));
  col = mix(col, vec3(0.97, 0.94, 0.88), sun * 0.55);
  // paper fibres + grain
  vec2 px = gl_FragCoord.xy;
  float fib = fbm(vec2(px.x * 0.012 + uCam * 0.0, px.y * 0.22));
  float grain = hash(px * 0.7);
  col *= 0.975 + fib * 0.04 + (grain - 0.5) * 0.035;
  // vignette
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * 0.22;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export const col = (hex: string) => new THREE.Color(hex);
