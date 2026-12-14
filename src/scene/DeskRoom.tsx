import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { hub, setActive, hubSubscribe, type Slug } from './hubStore';

/* Ported from the "desk story" sketch: the same low-poly diorama, with the three projects as objects you can click. */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

type P3 = [number, number, number];
function Bx({ s, c, p, r, emissive, em = 0 }: { s: P3; c: string | number; p: P3; r?: P3; emissive?: number; em?: number }) {
  return (
    <mesh position={p} rotation={r}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} flatShading roughness={0.85} emissive={emissive ?? 0x000000} emissiveIntensity={em} />
    </mesh>
  );
}
function Cy({ a, b, h, seg = 10, c, p }: { a: number; b: number; h: number; seg?: number; c: string | number; p: P3 }) {
  return (
    <mesh position={p}>
      <cylinderGeometry args={[a, b, h, seg]} />
      <meshStandardMaterial color={c} flatShading roughness={0.85} />
    </mesh>
  );
}
function Rod({ a, b, r, c }: { a: THREE.Vector3; b: THREE.Vector3; r: number; c: string | number }) {
  const v = b.clone().sub(a);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, v.clone().normalize());
  const m = a.clone().addScaledVector(v, 0.5);
  return (
    <mesh position={m} quaternion={q}>
      <cylinderGeometry args={[r, r, v.length(), 6]} />
      <meshStandardMaterial color={c} flatShading roughness={0.85} />
    </mesh>
  );
}
function Blob({ w, d, x, z, y = 0.004 }: { w: number; d: number; x: number; z: number; y?: number }) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.5)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

function Plant({ p, s = 1 }: { p: P3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Cy a={0.09} b={0.07} h={0.16} seg={8} c={0xd98b5f} p={[0, 0.08, 0]} />
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * 6.283;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.035, 0.3, Math.sin(a) * 0.035]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
            <coneGeometry args={[0.045, 0.34, 4]} />
            <meshStandardMaterial color={0x6f9a5b} flatShading roughness={0.85} />
          </mesh>
        );
      })}
    </group>
  );
}

function Monitor() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 292;
    const g = c.getContext('2d')!;
    const gg = g.createLinearGradient(0, 0, 0, 292);
    gg.addColorStop(0, '#2d2a5c'); gg.addColorStop(1, '#1c1a3b');
    g.fillStyle = gg; g.fillRect(0, 0, 512, 292);
    g.font = '600 19px "JetBrains Mono", ui-monospace, monospace';
    g.textBaseline = 'top';
    const rows: [string, string, number][] = [['pan@desk ~ $ ', 'ls projects/', 20], ['', 'company-network/', 62], ['', 'homelab/', 92], ['', 'delivery-platform/', 122], ['pan@desk ~ $ ', '_', 176]];
    rows.forEach(([pr, cmd, y]) => {
      g.fillStyle = '#ffb454'; g.fillText(pr, 22, y);
      const w = g.measureText(pr).width;
      g.fillStyle = pr ? '#fbe9d0' : '#c3bdff'; g.fillText(cmd, 22 + w, y);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <group>
      <Bx s={[0.36, 0.02, 0.22]} c={0x3a3138} p={[0, 0.78, -2.9]} />
      <Bx s={[0.07, 0.34, 0.05]} c={0x3a3138} p={[0, 0.95, -2.95]} />
      <Bx s={[1.1, 0.66, 0.05]} c={0x2e2733} p={[0, 1.28, -2.95]} />
      <mesh position={[0, 1.28, -2.923]}><planeGeometry args={[1.02, 0.58]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
    </group>
  );
}

function Desk() {
  return (
    <group>
      <Bx s={[2.6, 0.07, 1]} c={0xa0673f} p={[0, 0.735, -2.65]} />
      {([[-1.25, -3.1], [1.25, -3.1], [-1.25, -2.2], [1.25, -2.2]] as [number, number][]).map(([x, z], i) => <Bx key={i} s={[0.06, 0.7, 0.06]} c={0x7a4a2e} p={[x, 0.35, z]} />)}
      <Bx s={[0.5, 0.36, 0.9]} c={0x8b5a3c} p={[-0.95, 0.52, -2.65]} />
      <Bx s={[0.16, 0.02, 0.02]} c={0xe8c79a} p={[-0.95, 0.6, -2.19]} />
      <Blob w={3.1} d={1.4} x={0} z={-2.65} />
      <Monitor />
      <Bx s={[0.62, 0.03, 0.2]} c={0xead7bd} p={[0, 0.785, -2.42]} />
      <Bx s={[0.56, 0.012, 0.14]} c={0xcdb59a} p={[0, 0.805, -2.42]} />
      <Cy a={0.05} b={0.045} h={0.11} c={0xe0866a} p={[-0.55, 0.825, -2.42]} />
      {/* lamp */}
      <Cy a={0.1} b={0.12} h={0.03} seg={12} c={0x2f4b4f} p={[-0.95, 0.785, -2.85]} />
      <Rod a={V(-0.95, 0.8, -2.85)} b={V(-0.86, 1.26, -2.85)} r={0.013} c={0x2f4b4f} />
      <Rod a={V(-0.86, 1.26, -2.85)} b={V(-0.66, 1.41, -2.64)} r={0.013} c={0x2f4b4f} />
      <mesh position={[-0.66, 1.38, -2.64]} rotation={[0.3, 0, 0]}><cylinderGeometry args={[0.045, 0.13, 0.15, 12, 1, true]} /><meshStandardMaterial color={0x2f4b4f} flatShading side={THREE.DoubleSide} /></mesh>
      <mesh position={[-0.66, 1.33, -2.63]}><sphereGeometry args={[0.04, 10, 8]} /><meshBasicMaterial color={0xfff0c8} /></mesh>
      <Plant p={[1.1, 0.77, -2.9]} />
    </group>
  );
}

function Shell({ mobile }: { mobile: boolean }) {
  return (
    <group>
      <Bx s={[7, 0.2, 6]} c={0x6e452f} p={[0, -0.1, -0.2]} />
      <Bx s={[7, 3.2, 0.2]} c={0x8a5d68} p={[0, 1.6, -3.3]} />
      <Bx s={[0.2, 3.2, 6]} c={0x7d5462} p={[-3.6, 1.6, -0.2]} />
      <Bx s={[7, 0.12, 0.04]} c={0x5a3a44} p={[0, 0.06, -3.18]} />
      <Bx s={[0.04, 0.12, 6]} c={0x5a3a44} p={[-3.48, 0.06, -0.2]} />
      <Bx s={[2.5, 0.016, 1.7]} c={0xc98f3a} p={[0.25, 0.008, -1.45]} />
      {/* window */}
      <mesh position={[-1.3, 2, -3.195]}><planeGeometry args={[1.3, 1]} /><meshBasicMaterial color={0xd47a7e} /></mesh>
      <mesh position={[-0.9, 2.28, -3.19]}><circleGeometry args={[0.09, 20]} /><meshBasicMaterial color={0xfff1d6} transparent opacity={0.5} /></mesh>
      {[[1.42, 0.06, -1.3, 2.53], [1.42, 0.06, -1.3, 1.47]].map(([w, h, x, y], i) => <Bx key={i} s={[w, h, 0.06]} c={0xf0dcc4} p={[x, y, -3.17]} />)}
      <Bx s={[0.06, 1.1, 0.06]} c={0xf0dcc4} p={[-1.98, 2, -3.17]} />
      <Bx s={[0.06, 1.1, 0.06]} c={0xf0dcc4} p={[-0.62, 2, -3.17]} />
      <Bx s={[0.03, 1, 0.03]} c={0xf0dcc4} p={[-1.3, 2, -3.17]} />
      <Bx s={[1.3, 0.03, 0.03]} c={0xf0dcc4} p={[-1.3, 2, -3.17]} />
      <Bx s={[1.52, 0.04, 0.14]} c={0xf0dcc4} p={[-1.3, 1.44, -3.13]} />
      {/* pegboard */}
      <Bx s={[1.2, 0.8, 0.03]} c={0xb07a4a} p={[1.1, 1.95, -3.185]} />
      {[0xffe08a, 0xd4e7bf, 0xffe08a, 0xc3bdff, 0xd4e7bf, 0xffc2a8, 0xffe08a, 0xd4e7bf].map((c, i) => (
        <mesh key={i} position={[0.72 + (i % 4) * 0.25, 2.13 - Math.floor(i / 4) * 0.33, -3.167]} rotation={[0, 0, ((i * 37) % 10) / 40 - 0.12]}><planeGeometry args={[0.2, 0.2]} /><meshStandardMaterial color={c} flatShading /></mesh>
      ))}
      {!mobile && (
        <>
          <Plant p={[-3.1, 0, -0.7]} s={2.4} />
          <Bx s={[0.26, 0.03, 1.3]} c={0x8b5a3c} p={[-3.37, 1.75, -1.3]} />
          {Array.from({ length: 11 }, (_, i) => { const h = 0.17 + ((i * 7) % 5) * 0.03; return <Bx key={i} s={[0.18, h, 0.07]} c={[0x6c4a8e, 0x3f6f62, 0xffb454, 0xd98b5f, 0xc3bdff, 0xe9d6b9][i % 6]} p={[-3.38, 1.765 + h / 2, -1.9 + i * 0.12]} />; })}
        </>
      )}
      {/* chair */}
      <group position={[0.85, 0, -1.55]} rotation={[0, -0.6, 0]}>
        <Bx s={[0.52, 0.07, 0.5]} c={0x3f5a64} p={[0, 0.48, 0]} />
        <Bx s={[0.52, 0.55, 0.06]} c={0x3f5a64} p={[0, 0.82, 0.24]} />
        <Cy a={0.025} b={0.025} h={0.42} seg={6} c={0x2a2a30} p={[0, 0.26, 0]} />
      </group>
      <Blob w={0.9} d={0.9} x={0.85} z={-1.55} y={0.02} />
    </group>
  );
}

/* ------------------------------------------------------------ the three project objects */
function Halo({ slug, size, pos }: { slug: Slug; size: P3; pos: P3 }) {
  const m = useRef<THREE.MeshBasicMaterial>(null!);
  const edges = useRef<THREE.LineSegments>(null!);
  useFrame((_, dt) => {
    const on = hub.active === slug;
    const k = Math.min(1, dt * 10);
    m.current.opacity += ((on ? 0.07 : 0) - m.current.opacity) * k;
    const lm = edges.current.material as THREE.LineBasicMaterial;
    lm.opacity += ((on ? 0.95 : 0) - lm.opacity) * k;
  });
  return (
    <group position={pos}>
      <mesh>
        <boxGeometry args={size} />
        <meshBasicMaterial ref={m} color={0xffb454} transparent opacity={0} depthWrite={false} />
      </mesh>
      <lineSegments ref={edges}>
        <edgesGeometry args={[new THREE.BoxGeometry(...size)]} />
        <lineBasicMaterial color={0xffd08a} transparent opacity={0} depthWrite={false} />
      </lineSegments>
    </group>
  );
}

function Clickable({ slug, href, children }: { slug: Slug; href: string; children: React.ReactNode }) {
  return (
    <group
      onPointerOver={(e) => { e.stopPropagation(); setActive(slug); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setActive(null); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); location.href = href; }}
    >
      {children}
    </group>
  );
}

function NetworkCorner() {
  const pri = useMemo(() => new THREE.CatmullRomCurve3([V(2.42, 0.93, -3.16), V(2.39, 0.84, -3.1), V(2.25, 0.79, -3.03), V(2.06, 0.775, -2.97)]), []);
  const bak = useMemo(() => new THREE.CatmullRomCurve3([V(2.48, 0.93, -3.16), V(2.56, 0.83, -3.07), V(2.36, 0.785, -3), V(2.15, 0.775, -2.97)]), []);
  const pk = useRef<THREE.Mesh[]>([]);
  const leds = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => {
    const t = hub.reduced ? 0 : clock.elapsedTime;
    pk.current.forEach((m, k) => { if (m) { pri.getPoint((t * 0.32 + k / 5) % 1, m.position); m.position.y += 0.012; } });
    leds.current.forEach((l, i) => { if (l) l.visible = hub.reduced || Math.sin(t * 3 + i * 1.7) > -0.5; });
  });
  return (
    <Clickable slug="company-network" href="/projects/company-network/">
      <Bx s={[0.9, 0.72, 0.65]} c={0x8b5a3c} p={[2.25, 0.36, -2.82]} />
      <Bx s={[0.82, 0.012, 0.01]} c={0x6b4329} p={[2.25, 0.36, -2.49]} />
      <Blob w={1.2} d={0.9} x={2.25} z={-2.82} />
      <group position={[2.1, 0.75, -2.85]}>
        <Bx s={[0.36, 0.06, 0.22]} c={0x3a3138} p={[0, 0, 0]} />
        <Rod a={V(-0.14, 0.03, -0.09)} b={V(-0.18, 0.3, -0.13)} r={0.008} c={0x2e2733} />
        <Rod a={V(0.14, 0.03, -0.09)} b={V(0.18, 0.3, -0.13)} r={0.008} c={0x2e2733} />
        {[[-0.1, 0x9be37a], [-0.06, 0x9be37a], [0.12, 0xffb454]].map(([x, c], i) => <mesh key={i} position={[x, 0.005, 0.111]}><boxGeometry args={[0.022, 0.012, 0.006]} /><meshBasicMaterial color={c} /></mesh>)}
      </group>
      <group position={[2.33, 0.7425, -2.58]}>
        <Bx s={[0.44, 0.045, 0.18]} c={0x4a4048} p={[0, 0, 0]} />
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} ref={(m) => { if (m) leds.current[i] = m; }} position={[-0.17 + i * 0.045, 0.013, 0.091]}><boxGeometry args={[0.008, 0.006, 0.004]} /><meshBasicMaterial color={0xa8c69f} /></mesh>
        ))}
      </group>
      <Bx s={[0.14, 0.18, 0.025]} c={0xeadfce} p={[2.45, 0.95, -3.185]} />
      <Bx s={[0.03, 0.025, 0.01]} c={0x1c1820} p={[2.42, 0.93, -3.17]} />
      <Bx s={[0.03, 0.025, 0.01]} c={0x1c1820} p={[2.48, 0.93, -3.17]} />
      <mesh><tubeGeometry args={[pri, 24, 0.009, 5]} /><meshStandardMaterial color={0xffb454} emissive={0xffb454} emissiveIntensity={0.35} roughness={0.6} /></mesh>
      <mesh><tubeGeometry args={[bak, 24, 0.009, 5]} /><meshStandardMaterial color={0xa8c69f} emissive={0xa8c69f} emissiveIntensity={0.15} roughness={0.6} /></mesh>
      {Array.from({ length: 5 }, (_, k) => (
        <mesh key={k} ref={(m) => { if (m) pk.current[k] = m; }}><icosahedronGeometry args={[0.017, 0]} /><meshBasicMaterial color={0xffb454} /></mesh>
      ))}
      <Halo slug="company-network" size={[1.25, 1.2, 0.95]} pos={[2.25, 0.62, -2.9]} />
    </Clickable>
  );
}

function Rack() {
  const units = useRef<THREE.Group[]>([]);
  const leds = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => {
    const t = hub.reduced ? 0 : clock.elapsedTime;
    const open = hub.active === 'homelab' ? 0.16 : 0;
    [1, 2].forEach((i) => { const u = units.current[i]; if (u) u.position.z += (open - u.position.z) * 0.1; });
    leds.current.forEach((l, i) => { if (l) l.visible = hub.reduced || Math.sin(t * 2.2 + i * 2.3) > -0.6; });
  });
  const lc = [0xffb454, 0x9be37a, 0xc3bdff];
  return (
    <Clickable slug="homelab" href="/projects/homelab/">
      <group position={[-2.45, 0, -2.7]}>
        {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]).map(([a, b], i) => <Bx key={i} s={[0.04, 1.3, 0.04]} c={0x4a4054} p={[a * 0.28, 0.65, b * 0.28]} />)}
        <Bx s={[0.6, 0.04, 0.6]} c={0x4a4054} p={[0, 1.31, 0]} />
        <Bx s={[0.6, 0.06, 0.6]} c={0x4a4054} p={[0, 0.03, 0]} />
        <Bx s={[0.01, 1.26, 0.56]} c={0x5a4f66} p={[-0.295, 0.65, 0]} />
        <Bx s={[0.01, 1.26, 0.56]} c={0x5a4f66} p={[0.295, 0.65, 0]} />
        <Bx s={[0.56, 1.26, 0.01]} c={0x5a4f66} p={[0, 0.65, -0.295]} />
        {[0, 1, 2, 3].map((i) => (
          <group key={i} position={[0, 0.25 + i * 0.26, 0]} ref={(g) => { if (g) units.current[i] = g; }}>
            <Bx s={[0.52, 0.2, 0.5]} c={0x4d4352} p={[0, 0, 0]} />
            <Bx s={[0.53, 0.21, 0.015]} c={0x5d5264} p={[0, 0, 0.255]} />
            <Bx s={[0.25, 0.008, 0.004]} c={0x2e2733} p={[-0.1, 0.04, 0.264]} />
            <Bx s={[0.25, 0.008, 0.004]} c={0x2e2733} p={[-0.1, -0.04, 0.264]} />
            {[0, 1, 2].map((j) => <mesh key={j} ref={(m) => { if (m) leds.current[i * 3 + j] = m; }} position={[0.14 + j * 0.04, 0.05, 0.265]}><boxGeometry args={[0.02, 0.02, 0.008]} /><meshBasicMaterial color={lc[(i + j) % 3]} /></mesh>)}
          </group>
        ))}
        <Blob w={1} d={1} x={0} z={0} />
      </group>
      <Halo slug="homelab" size={[0.85, 1.5, 0.85]} pos={[-2.45, 0.7, -2.7]} />
    </Clickable>
  );
}

function Cloud() {
  const g = useRef<THREE.Group>(null!);
  const path = useMemo(() => new THREE.CatmullRomCurve3([V(0, 1.63, -2.93), V(0.33, 1.84, -2.7), V(0.05, 2.04, -2.45), V(0.42, 2.2, -2.4), V(0.45, 2.36, -2.52)]), []);
  const pk = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => {
    const t = hub.reduced ? 0 : clock.elapsedTime;
    g.current.position.y = 2.6 + Math.sin(t * 0.8) * 0.03;
    pk.current.forEach((m, k) => { if (m) { path.getPoint((t * 0.16 + k / 5) % 1, m.position); m.rotation.set(t * 1.3 + k, t + k, 0); } });
  });
  const blobs: [number, number, number, number][] = [[0, 0, 0, 0.28], [0.28, -0.04, 0.02, 0.2], [-0.27, -0.05, 0, 0.2], [0.12, 0.13, -0.03, 0.2], [-0.12, 0.1, 0.05, 0.18], [0, -0.08, 0.12, 0.17]];
  return (
    <Clickable slug="delivery-platform" href="/projects/delivery-platform/">
      <group ref={g} position={[0.45, 2.6, -2.55]}>
        {blobs.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><icosahedronGeometry args={[r, hub.mobile ? 0 : 1]} /><meshStandardMaterial color={0xfff1e6} flatShading roughness={0.85} emissive={0x6a5a80} emissiveIntensity={0.3} /></mesh>)}
        {[0, 1, 2].map((i) => <mesh key={i} position={[-0.1 + i * 0.1, -0.3, 0.05]}><boxGeometry args={[0.06, 0.06, 0.06]} /><meshStandardMaterial color={0xc3bdff} emissive={0xc3bdff} emissiveIntensity={0.4} flatShading /></mesh>)}
      </group>
      {[0.3, 0.55, 0.8].map((t) => {
        const p = path.getPoint(t);
        const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), path.getTangent(t));
        return <mesh key={t} position={p} quaternion={q}><torusGeometry args={[0.065, 0.01, 6, 20]} /><meshStandardMaterial color={0xffe2b8} emissive={0xffb454} emissiveIntensity={0.15} roughness={0.5} /></mesh>;
      })}
      <mesh><tubeGeometry args={[path, 40, 0.004, 4]} /><meshBasicMaterial color={0xc3bdff} transparent opacity={0.5} /></mesh>
      {Array.from({ length: 5 }, (_, k) => <mesh key={k} ref={(m) => { if (m) pk.current[k] = m; }}><boxGeometry args={[0.04, 0.04, 0.04]} /><meshBasicMaterial color={0xffb454} /></mesh>)}
      <Halo slug="delivery-platform" size={[1.0, 1.1, 0.7]} pos={[0.4, 2.0, -2.55]} />
    </Clickable>
  );
}

/* ------------------------------------------------------------ camera: overview, eases toward the hovered / focused project */
type Stop = [P3, P3];
const OVERVIEW: Stop = [[4.9, 3.5, 3.9], [-0.1, 1.05, -2]];
const STOPS: Record<Slug, Stop> = {
  'company-network': [[1.45, 1.32, -0.6], [2.3, 0.82, -2.85]],
  homelab: [[-1.2, 1.3, -0.5], [-2.45, 0.72, -2.6]],
  'delivery-platform': [[1.95, 1.75, 0.4], [0.25, 1.95, -2.6]],
};

function Rig({ mobile }: { mobile: boolean }) {
  const { camera, size } = useThree();
  const pos = useRef(V(...OVERVIEW[0]));
  const tgt = useRef(V(...OVERVIEW[1]));
  const look = useRef(V(0, 0, 0));
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = mobile ? 46 : 40;
    cam.updateProjectionMatrix();
  }, [camera, mobile]);
  useFrame(({ clock }, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const [p, t] = hub.active ? STOPS[hub.active] : OVERVIEW;
    const k = hub.reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 3);
    const pv = V(...p), tv = V(...t);
    // closer stops sit well back so the object keeps some of the room around it
    if (hub.active) pv.sub(tv).multiplyScalar(1.5).add(tv);
    const wide = !hub.active && aspect < 1.2 ? 1 + (1.2 - aspect) * (mobile ? 0.55 : 1.2) : 1;
    if (wide > 1) pv.sub(tv).multiplyScalar(wide).add(tv);
    pos.current.lerp(pv, k);
    tgt.current.lerp(tv, k);
    const s = hub.reduced ? 0 : 1;
    const sway = Math.sin(clock.elapsedTime * 0.25) * 0.12 * s;
    const mx = (hub.px / size.width - 0.5) * 0.35 * s, my = (hub.py / size.height - 0.5) * 0.2 * s;
    cam.position.set(pos.current.x + sway + mx, pos.current.y - my, pos.current.z);
    look.current.copy(tgt.current);
    cam.lookAt(look.current);
    // leave room for the text panel on desktop by shifting the view right
    if (!mobile && aspect > 1.1) cam.setViewOffset(size.width, size.height, -size.width * 0.1, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateMatrixWorld();
  });
  return null;
}

export default function DeskRoom({ mobile }: { mobile: boolean }) {
  const { invalidate, set } = useThree();
  useEffect(() => {
    const apply = () => set({ frameloop: document.hidden || hub.reduced ? 'never' : 'always' });
    apply();
    document.addEventListener('visibilitychange', apply);
    const onMove = () => { if (!hub.reduced) invalidate(); };
    const onSub = () => { apply(); if (!hub.reduced) invalidate(); };
    window.addEventListener('pointermove', onMove);
    const off = hubSubscribe(onSub);
    return () => { document.removeEventListener('visibilitychange', apply); window.removeEventListener('pointermove', onMove); off(); };
  }, [set, invalidate]);
  return (
    <>
      <color attach="background" args={['#2a1824']} />
      <hemisphereLight args={[0xffd9b0, 0x5a3442, 1.3]} />
      <pointLight position={[-0.66, 1.29, -2.6]} intensity={1.3} distance={8} decay={2} color={0xffb070} />
      <pointLight position={[0, 1.3, -2.55]} intensity={0.35} distance={3.5} decay={2} color={0xb9b4ff} />
      <directionalLight position={[-2, 3.5, 3]} intensity={0.8} color={0xffc28a} />
      <Rig mobile={mobile} />
      <Shell mobile={mobile} />
      <Desk />
      <NetworkCorner />
      <Rack />
      <Cloud />
    </>
  );
}
