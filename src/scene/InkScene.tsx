import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { view, subscribe } from './store';
import { VERT, RIDGE_FRAG, MIST_FRAG, SKY_VERT, SKY_FRAG, col, bakeRidge } from './inkShaders';

const FOV = 32;
const CAMZ = 14;
const CAMY = 4;
const STEP = 9;
const TAN = Math.tan((FOV * Math.PI) / 360);
const PAPER = '#efe8d8';
const visH = (d: number) => 2 * d * TAN;

interface Layer { d: number; base: number; amp: number; freq: number; ink: string; seed: number; fade: number; mist?: { y: number; h: number; o: number } }
const LAYERS: Layer[] = [
  { d: 64, base: 0.60, amp: 0.2, freq: 1.5, ink: '#b7bdb9', seed: 1.3, fade: 0.38, mist: { y: 0.42, h: 0.1, o: 0.8 } },
  { d: 52, base: 0.52, amp: 0.22, freq: 1.9, ink: '#9ca5a3', seed: 7.1, fade: 0.4, mist: { y: 0.36, h: 0.1, o: 0.85 } },
  { d: 42, base: 0.43, amp: 0.24, freq: 2.3, ink: '#778280', seed: 3.7, fade: 0.38, mist: { y: 0.28, h: 0.09, o: 0.85 } },
  { d: 33, base: 0.34, amp: 0.22, freq: 2.7, ink: '#566260', seed: 11.9, fade: 0.34, mist: { y: 0.2, h: 0.08, o: 0.8 } },
  { d: 23, base: 0.2, amp: 0.15, freq: 3.4, ink: '#363d3c', seed: 5.5, fade: 0.28, mist: { y: 0.1, h: 0.07, o: 0.7 } },
  { d: 15, base: 0.07, amp: 0.09, freq: 4.4, ink: '#1f1d1a', seed: 2.2, fade: 0.14 },
];

/** world position for something that should appear at screen fraction (fx from centre, fy from bottom) when slide k is current */
function at(k: number, d: number, fx: number, fy: number, aspect: number): [number, number, number] {
  const h = visH(d);
  return [k * STEP + fx * h * aspect, CAMY + (fy - 0.5) * h, CAMZ - d];
}

/* ------------------------------------------------------------------ ridges + mist + sky */
function Sky() {
  const size = useThree((s) => s.size);
  const u = useMemo(() => ({ uTop: { value: col('#e6dfcc') }, uBottom: { value: col('#f4efe2') }, uRes: { value: new THREE.Vector2(1, 1) }, uCam: { value: 0 } }), []);
  u.uRes.value.set(size.width, size.height);
  return (
    <mesh frustumCulled={false} renderOrder={-100}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial vertexShader={SKY_VERT} fragmentShader={SKY_FRAG} uniforms={u} depthTest={false} depthWrite={false} />
    </mesh>
  );
}

function RidgeMaterial({ l, x0, span, freq }: { l: Layer; x0: number; span: number; freq: number }) {
  // frequency is "features per screen width", so ridges look alike at every depth
  const tex = useMemo(() => bakeRidge(x0, span, freq, l.seed, l.base, l.amp), [x0, span, freq, l]);
  const uniforms = useMemo(
    () => ({ uInk: { value: col(l.ink) }, uPaper: { value: col(PAPER) }, uH: { value: tex }, uX0: { value: x0 }, uSpan: { value: span }, uFade: { value: l.fade }, uFreq: { value: freq }, uSeed: { value: l.seed } }),
    [tex, x0, span, freq, l],
  );
  return <shaderMaterial vertexShader={VERT} fragmentShader={RIDGE_FRAG} transparent depthTest={false} depthWrite={false} uniforms={uniforms} />;
}

function Ridges({ layers, aspect, mats }: { layers: Layer[]; aspect: number; mats: { current: THREE.ShaderMaterial[] } }) {
  const span = STEP * (view.slides - 1);
  mats.current = [];
  return (
    <>
      {layers.map((l, i) => {
        const h = visH(l.d), w = h * aspect * 1.6 + span + 20;
        const pos: [number, number, number] = [span / 2, CAMY, CAMZ - l.d];
        return (
          <group key={i}>
            <mesh position={pos} scale={[w, h, 1]} renderOrder={10 * i} frustumCulled={false}>
              <planeGeometry />
              <RidgeMaterial l={l} x0={pos[0] - w / 2} span={w} freq={l.freq / (h * aspect)} />
            </mesh>
            {l.mist && (
              <mesh position={[pos[0], pos[1], pos[2] + 0.3]} scale={[w, h, 1]} renderOrder={10 * i + 7} frustumCulled={false}>
                <planeGeometry />
                <shaderMaterial
                  ref={(m) => { if (m) mats.current.push(m); }}
                  vertexShader={VERT}
                  fragmentShader={MIST_FRAG}
                  transparent
                  depthTest={false}
                  depthWrite={false}
                  uniforms={{
                    uPaper: { value: col(PAPER) }, uY: { value: l.mist.y }, uH: { value: l.mist.h },
                    uOpacity: { value: l.mist.o }, uTime: { value: i * 17 }, uFreq: { value: 1.8 / (h * aspect) },
                  }}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ flat ink silhouettes */
const inkMat = (hex: string) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, depthTest: false, depthWrite: false });

function shapeGeo(pts: [number, number][], depth = 0.3) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

function pinePoints(): [number, number][] {
  const right: [number, number][] = [];
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const y = 0.5 + i * 0.42, w = 0.62 * (1 - i * 0.16) + (i % 2 ? 0.05 : -0.03);
    right.push([w, y - 0.08], [w * 0.38, y + 0.1]);
  }
  right.push([0.04, 2.55]);
  const left = right.slice(0, -1).map(([x, y], i) => [-x * (i % 3 === 1 ? 0.9 : 1.08), y + (i % 2 ? 0.03 : -0.02)] as [number, number]).reverse();
  return [[-0.05, 0], [0.05, 0], [0.06, 0.5], ...right, [0, 2.7], ...left, [-0.06, 0.5]];
}

function Pine({ x = 0, y = 0, s = 1, order, color }: { x?: number; y?: number; s?: number; order: number; color: string }) {
  const geo = useMemo(() => shapeGeo(pinePoints(), 0.1), []);
  const m = useMemo(() => inkMat(color), [color]);
  return <mesh geometry={geo} material={m} position={[x, y, 0]} scale={s} renderOrder={order} />;
}

function Pavilion({ order, color }: { order: number; color: string }) {
  const m = useMemo(() => inkMat(color), [color]);
  const roof = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.75, 0.18);
    s.quadraticCurveTo(-1.4, -0.12, -1.0, -0.08);
    s.lineTo(1.0, -0.08);
    s.quadraticCurveTo(1.4, -0.12, 1.75, 0.18);
    s.quadraticCurveTo(1.0, 0.2, 0.55, 0.62);
    s.lineTo(-0.55, 0.62);
    s.quadraticCurveTo(-1.0, 0.2, -1.75, 0.18);
    return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false });
  }, []);
  const R = (props: any) => <mesh material={m} renderOrder={order} {...props} />;
  return (
    <group>
      <R position={[0, 0.07, 0.2]}><boxGeometry args={[3.1, 0.14, 0.9]} /></R>
      {[-1.25, -0.42, 0.42, 1.25].map((x) => <R key={x} position={[x, 0.65, 0.2]}><boxGeometry args={[0.09, 1.0, 0.09]} /></R>)}
      <R position={[0, 0.38, 0.2]}><boxGeometry args={[2.5, 0.05, 0.05]} /></R>
      <R position={[0, 0.5, 0.2]}><boxGeometry args={[2.5, 0.04, 0.04]} /></R>
      <R geometry={roof} position={[0, 1.2, 0]} />
      <R position={[0, 1.55, 0.2]}><boxGeometry args={[0.7, 0.1, 0.3]} /></R>
      <R geometry={roof} position={[0, 1.55, 0.05]} scale={[0.5, 0.5, 0.75]} />
      <R position={[0, 2.1, 0.2]}><coneGeometry args={[0.04, 0.35, 5]} /></R>
    </group>
  );
}

function Cliff({ order, color, children }: { order: number; color: string; children?: ReactNode }) {
  const geo = useMemo(() => shapeGeo([[-3.4, -9], [-3.3, -3.5], [-3.8, -2.4], [-3.0, -1.4], [-2.9, -0.5], [-2.0, 0], [-0.6, 0.12], [1.4, 0.05], [2.6, -0.3], [2.9, -1.2], [3.8, -2.2], [3.4, -3.6], [3.8, -9]], 1), []);
  const m = useMemo(() => inkMat(color), [color]);
  // a thin waterfall down the rock face
  const fall = useMemo(() => new THREE.MeshBasicMaterial({ color: PAPER, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false }), []);
  return (
    <group>
      <mesh geometry={geo} material={m} renderOrder={order} />
      <mesh position={[3.15, -3.3, 1.02]} material={fall} renderOrder={order + 1}><planeGeometry args={[0.05, 3.6]} /></mesh>
      {children}
    </group>
  );
}

/** pavilion on a cliff, at slide k */
function PavilionScene({ k, aspect, d, scale, fx, fy, order, tone }: { k: number; aspect: number; d: number; scale: number; fx: number; fy: number; order: number; tone: string }) {
  const p = at(k, d, fx, fy, aspect);
  return (
    <group position={p} scale={scale}>
      <Cliff order={order} color={tone}>
        <group position={[-0.1, 0.12, 0.2]}><Pavilion order={order + 2} color={tone} /></group>
        <Pine x={-2.5} y={-0.35} s={0.7} order={order + 2} color={tone} />
        <Pine x={-2.0} y={-0.05} s={0.95} order={order + 2} color={tone} />
        <Pine x={2.1} y={-0.15} s={0.8} order={order + 2} color={tone} />
      </Cliff>
    </group>
  );
}

/* ------------------------------------------------------------------ the jian on a stone (foreground, lit) */
function Sword({ k, aspect }: { k: number; aspect: number }) {
  const p = at(k, 9, 0.27, 0.2, aspect);
  const blade = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.05); s.lineTo(2.6, -0.04); s.lineTo(2.95, 0); s.lineTo(2.6, 0.04); s.lineTo(0, 0.05); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
  }, []);
  const tassel = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.36, 0, 0.02), new THREE.Vector3(-0.55, -0.12, 0.05), new THREE.Vector3(-0.62, -0.3, 0.08), new THREE.Vector3(-0.58, -0.5, 0.08)]), 16, 0.012, 5), []);
  return (
    <group position={p} scale={0.55} renderOrder={100}>
      {/* stone */}
      <mesh position={[0.9, 0.16, 0]} scale={[1.7, 0.78, 1.0]} renderOrder={100}><dodecahedronGeometry args={[0.9, 0]} /><meshLambertMaterial color="#55524c" flatShading transparent /></mesh>
      <mesh position={[-0.2, -0.12, 0.1]} scale={[0.9, 0.42, 0.6]} renderOrder={100}><dodecahedronGeometry args={[0.8, 0]} /><meshLambertMaterial color="#46433e" flatShading transparent /></mesh>
      {/* sword lying across the stone */}
      <group position={[-0.3, 0.9, 0.55]} rotation={[0, 0, -0.1]}>
        <mesh geometry={blade} position={[0.28, 0, -0.01]} renderOrder={101}><meshLambertMaterial color="#d3d8d4" transparent /></mesh>
        <mesh position={[1.5, 0, 0.012]} renderOrder={102}><boxGeometry args={[2.5, 0.012, 0.012]} /><meshBasicMaterial color="#8d9490" transparent /></mesh>
        <mesh position={[0.24, 0, 0]} renderOrder={102}><boxGeometry args={[0.05, 0.26, 0.07]} /><meshLambertMaterial color="#6b5a3a" transparent /></mesh>
        <mesh position={[-0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={102}><cylinderGeometry args={[0.035, 0.035, 0.52, 10]} /><meshLambertMaterial color="#25201c" transparent /></mesh>
        <mesh position={[-0.33, 0, 0]} renderOrder={102}><sphereGeometry args={[0.055, 10, 8]} /><meshLambertMaterial color="#6b5a3a" transparent /></mesh>
        <mesh geometry={tassel} renderOrder={103}><meshBasicMaterial color="#b3321f" transparent /></mesh>
        <mesh position={[-0.58, -0.54, 0.08]} renderOrder={103}><coneGeometry args={[0.04, 0.18, 6]} /><meshBasicMaterial color="#b3321f" transparent /></mesh>
      </group>
    </group>
  );
}

/** one vermilion seal in the sky, like a painter's chop: the single accent. Abstract cut-outs, no lettering. */
function Seal({ k, aspect }: { k: number; aspect: number }) {
  const p = at(k, 16, 0.36, 0.78, aspect);
  const cut = (x: number, y: number, w: number, h: number) => (
    <mesh position={[x, y, 0.01]} renderOrder={82}><planeGeometry args={[w, h]} /><meshBasicMaterial color={PAPER} transparent opacity={0.9} depthTest={false} depthWrite={false} /></mesh>
  );
  return (
    <group position={p} rotation={[0, 0, -0.05]}>
      <mesh renderOrder={80}><planeGeometry args={[0.62, 0.62]} /><meshBasicMaterial color="#b3321f" transparent depthTest={false} depthWrite={false} /></mesh>
      {cut(-0.12, 0.12, 0.26, 0.05)}{cut(0.12, 0.0, 0.05, 0.3)}{cut(-0.1, -0.12, 0.3, 0.05)}{cut(-0.17, 0.0, 0.05, 0.14)}
    </group>
  );
}

/* ------------------------------------------------------------------ petals */
function Petals({ count, aspect }: { count: number; aspect: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const data = useMemo(() => Array.from({ length: count }, () => ({ rx: Math.random(), ph: Math.random(), sp: 0.018 + Math.random() * 0.025, d: 8 + Math.random() * 14, s: 0.07 + Math.random() * 0.07, a: Math.random() * 6 })), [count]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (!ref.current) return;
    const c = new THREE.Color();
    data.forEach((_, i) => ref.current.setColorAt(i, c.set(i % 7 === 0 ? '#b3321f' : i % 2 ? '#e3b9b3' : '#f2dcd6')));
    ref.current.instanceColor!.needsUpdate = true;
  }, [data]);
  useFrame(({ clock, camera }) => {
    const t = view.reduced ? 3 : clock.elapsedTime;
    data.forEach((p, i) => {
      const h = visH(p.d), w = h * aspect;
      const f = (p.ph + t * p.sp) % 1;
      const x = camera.position.x * 0.9 + (p.rx - 0.5) * w * 1.1 + Math.sin(t * 0.5 + p.a) * 0.4 + f * w * 0.15;
      const y = CAMY + h * (0.62 - f * 1.2);
      dummy.position.set(x, y, CAMZ - p.d);
      dummy.rotation.set(t * 0.6 + p.a, t * 0.9 + p.a * 2, t * 0.4 + p.a);
      dummy.scale.setScalar(p.s * (0.8 + 0.2 * Math.sin(t + p.a)));
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={95}>
      <circleGeometry args={[1, 8]} />
      <meshBasicMaterial transparent opacity={0.9} side={THREE.DoubleSide} depthTest={false} depthWrite={false} />
    </instancedMesh>
  );
}

/** Fades everything below it in and out as the camera moves toward / away from slide k, so objects never sit behind another slide's text. */
function Fade({ k, children }: { k: number; children: ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  const mats = useRef<(THREE.Material & { opacity: number; userData: Record<string, any> })[] | null>(null);
  useFrame(() => {
    if (!mats.current) {
      const set = new Set<THREE.Material>();
      g.current.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => set.add(x)); });
      mats.current = [...set] as any;
      mats.current!.forEach((m) => { m.transparent = true; m.userData.o0 = m.opacity; });
    }
    const d = Math.abs(view.p - k);
    const t = Math.min(1, Math.max(0, (d - 0.3) / 0.6));
    const a = 1 - t * t * (3 - 2 * t);
    g.current.visible = a > 0.01;
    mats.current!.forEach((m) => { m.opacity = (m.userData.o0 ?? 1) * a; });
  });
  return <group ref={g}>{children}</group>;
}

/* ------------------------------------------------------------------ the scene */
export default function InkScene() {
  const { size, invalidate, set, camera } = useThree();
  const aspect = size.width / size.height;
  const mist = useRef<THREE.ShaderMaterial[]>([]);
  const layers = view.mobile ? LAYERS.filter((_, i) => i !== 1 && i !== 3) : LAYERS;
  const petals = view.mobile ? 10 : 26;

  // pause when the tab is hidden or plain mode is on
  useEffect(() => {
    const apply = () => set({ frameloop: document.hidden || view.reduced ? 'never' : 'always' });
    apply();
    document.addEventListener('visibilitychange', apply);
    const off = subscribe(() => { apply(); if (!view.reduced) invalidate(); });
    return () => { document.removeEventListener('visibilitychange', apply); off(); };
  }, [set, invalidate]);
  useEffect(() => { (camera as THREE.PerspectiveCamera).updateProjectionMatrix(); if (!view.reduced) invalidate(); }, [size, camera, invalidate]);

  useFrame(({ clock, camera: cam }) => {
    const t = clock.elapsedTime;
    cam.position.set(view.p * STEP, CAMY + (view.reduced ? 0 : Math.sin(t * 0.15) * 0.05), CAMZ);
    cam.lookAt(cam.position.x, CAMY, 0);
    if (!view.reduced) mist.current.forEach((m) => { m.uniforms.uTime.value += 0.016 + 0; });
  });

  const stone = '#4d5452';
  return (
    <>
      <color attach="background" args={[PAPER]} />
      <ambientLight intensity={1.6} color="#f4efe2" />
      <directionalLight position={[-4, 6, 6]} intensity={1.7} color="#fff4dc" />
      <Sky />
      <Ridges layers={layers} aspect={aspect} mats={mist} />
      {!view.mobile && (
        <>
          <Fade k={0}><PavilionScene k={0} aspect={aspect} d={28} scale={1.15} fx={0.22} fy={0.4} order={35} tone={stone} /></Fade>
          <Fade k={7}><PavilionScene k={7} aspect={aspect} d={36} scale={1.05} fx={0.22} fy={0.42} order={25} tone="#667070" /></Fade>
          <Fade k={2}>
            <Pine x={at(2, 15, 0.22, 0.08, aspect)[0]} y={at(2, 15, 0, 0.06, aspect)[1]} s={1.15} order={51} color="#26241f" />
            <Pine x={at(2, 15, 0.3, 0.08, aspect)[0]} y={at(2, 15, 0, 0.05, aspect)[1]} s={0.8} order={51} color="#26241f" />
          </Fade>
          <Fade k={5}><Pine x={at(5, 15, 0.12, 0.08, aspect)[0]} y={at(5, 15, 0, 0.06, aspect)[1]} s={1.0} order={51} color="#26241f" /></Fade>
          <Fade k={4}><Sword k={4} aspect={aspect} /></Fade>
          <Fade k={7}><Seal k={7} aspect={aspect} /></Fade>
        </>
      )}
      <Petals count={petals} aspect={aspect} />
    </>
  );
}

export const CAM = { FOV, CAMZ, CAMY };
export type { ReactNode };
