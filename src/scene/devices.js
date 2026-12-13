// Procedural low-poly devices. Each builder returns parts grouped by material:
// body and trim (lit, flat shaded) and glow (unlit, vertex colours).
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry,
  IcosahedronGeometry, OctahedronGeometry, SphereGeometry, TorusGeometry,
} from 'three';
import { C } from './topology.js';

const PI = Math.PI;

function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

const dim = (hex, k) => new Color(hex).multiplyScalar(k).getHex();

// Merge geometries into one non-indexed geometry (position, normal, optional colour).
export function merge(parts, withColor = false) {
  const list = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    if (g !== p.g) p.g.dispose();
    return { g, c: p.c };
  });
  let n = 0;
  for (const p of list) n += p.g.attributes.position.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = withColor ? new Float32Array(n * 3) : null;
  const tmp = new Color();
  let o = 0;
  for (const p of list) {
    const a = p.g.attributes;
    pos.set(a.position.array, o * 3);
    nor.set(a.normal.array, o * 3);
    if (col) {
      tmp.setHex(p.c ?? 0xffffff);
      for (let i = 0; i < a.position.count; i++) tmp.toArray(col, (o + i) * 3);
    }
    o += a.position.count;
    p.g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  if (col) out.setAttribute('color', new BufferAttribute(col, 3));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

function router() {
  const body = [{ g: at(new CylinderGeometry(0.55, 0.62, 0.34, 12), 0, 0.17) }];
  const trim = [
    { g: at(new CylinderGeometry(0.5, 0.5, 0.03, 12), 0, 0.355) },
    { g: at(new CylinderGeometry(0.022, 0.022, 0.55, 5), 0.32, 0.6, -0.25) },
    { g: at(new CylinderGeometry(0.022, 0.022, 0.55, 5), -0.32, 0.6, -0.25) },
  ];
  const glow = [
    { g: at(new SphereGeometry(0.045, 6, 4), 0.32, 0.89, -0.25), c: C.accent },
    { g: at(new SphereGeometry(0.045, 6, 4), -0.32, 0.89, -0.25), c: C.accent },
  ];
  // the four arrows of the classic router symbol
  for (let k = 0; k < 4; k++) {
    const g = new ConeGeometry(0.075, 0.17, 3);
    g.rotateZ(-PI / 2);
    g.translate(0.27, 0, 0);
    g.rotateY(k * PI / 2 + PI / 4);
    g.translate(0, 0.385, 0);
    glow.push({ g, c: dim(C.accent, 0.7) });
  }
  [-0.45, -0.15, 0.15, 0.45].forEach((a, i) => {
    glow.push({ g: at(new BoxGeometry(0.07, 0.045, 0.03), Math.sin(a) * 0.6, 0.17, Math.cos(a) * 0.6, 0, a), c: i === 3 ? C.v30 : C.ok });
  });
  return { body, trim, glow, port: 0.2, foot: 1.35 };
}

function sw(n) {
  const vl = (n.vlans || ['v10']).map((k) => C[k]);
  const body = [{ g: at(new BoxGeometry(1.4, 0.24, 0.75), 0, 0.12) }];
  const trim = [{ g: at(new BoxGeometry(1.44, 0.03, 0.79), 0, 0.255) }];
  const glow = [];
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 8; i++) {
      const c = vl[i % vl.length];
      glow.push({ g: at(new BoxGeometry(0.1, 0.06, 0.02), -0.56 + i * 0.16, 0.08 + r * 0.09, 0.38), c: r ? dim(c, 0.55) : c });
    }
  }
  glow.push({ g: at(new BoxGeometry(0.05, 0.05, 0.02), 0.62, 0.17, 0.38), c: C.ok });
  return { body, trim, glow, port: 0.14, foot: 1.7 };
}

function pc(n) {
  const body = [
    { g: at(new BoxGeometry(0.42, 0.03, 0.3), 0, 0.015) },
    { g: at(new BoxGeometry(0.06, 0.32, 0.06), 0, 0.18, -0.05) },
    { g: at(new BoxGeometry(0.72, 0.46, 0.05), 0, 0.52, -0.02) },
  ];
  const glow = [{ g: at(new BoxGeometry(0.64, 0.38, 0.01), 0, 0.52, 0.01), c: dim(C[n.tint] ?? C.accent, 0.45) }];
  return { body, trim: [], glow, port: 0.12, foot: 0.95 };
}

function server(n) {
  const body = [{ g: at(new BoxGeometry(0.62, 1.2, 0.62), 0, 0.6) }];
  const trim = [];
  const glow = [];
  for (let i = 0; i < 5; i++) {
    trim.push({ g: at(new BoxGeometry(0.5, 0.03, 0.02), -0.02, 0.18 + i * 0.2, 0.315) });
    glow.push({ g: at(new BoxGeometry(0.045, 0.045, 0.02), 0.22, 0.24 + i * 0.2, 0.32), c: i % 2 ? C.ok : C[n.tint] ?? C.accent });
  }
  return { body, trim, glow, port: 0.25, foot: 1.0 };
}

function minipc() {
  const body = [{ g: at(new BoxGeometry(2.7, 0.46, 1.7), 0, 0.23) }];
  const trim = [{ g: at(new BoxGeometry(2.74, 0.03, 1.74), 0, 0.03) }];
  for (let i = 0; i < 4; i++) trim.push({ g: at(new BoxGeometry(1.1, 0.025, 0.02), -0.6, 0.12 + i * 0.07, 0.855) });
  const glow = [
    { g: at(new SphereGeometry(0.04, 6, 4), 1.15, 0.23, 0.86), c: C.ok },
    { g: at(new BoxGeometry(0.42, 0.045, 0.01), 0.7, 0.23, 0.855), c: 0xe57000 },
  ];
  return { body, trim, glow, port: 0.25, foot: 3.1 };
}

function lxc() {
  const body = [{ g: at(new BoxGeometry(1.05, 0.6, 1.1), 0, 0.3) }];
  const trim = [{ g: at(new BoxGeometry(1.09, 0.03, 1.14), 0, 0.6) }];
  for (let i = 0; i < 7; i++) trim.push({ g: at(new BoxGeometry(0.025, 0.46, 0.02), -0.42 + i * 0.14, 0.27, 0.56) });
  const glow = [{ g: at(new BoxGeometry(0.92, 0.045, 0.01), 0, 0.53, 0.565), c: C.accent }];
  return { body, trim, glow, port: 0.35, foot: 0 };
}

function laptop() {
  const body = [
    { g: at(new BoxGeometry(0.82, 0.05, 0.56), 0, 0.025) },
    { g: at(new BoxGeometry(0.82, 0.52, 0.03), 0, 0.29, -0.3, -0.22) },
  ];
  const glow = [
    { g: at(new BoxGeometry(0.74, 0.44, 0.005), 0, 0.29, -0.28, -0.22), c: dim(C.accent, 0.4) },
    { g: at(new BoxGeometry(0.6, 0.006, 0.26), 0, 0.053, 0.05), c: dim(C.trunk, 0.35) },
  ];
  return { body, trim: [], glow, port: 0.1, foot: 1.0 };
}

function cloud() {
  const blobs = [[0, 0, 0, 0.9], [0.85, -0.12, 0.1, 0.68], [-0.9, -0.15, 0, 0.64], [0.35, 0.38, -0.2, 0.6], [-0.38, 0.32, 0.2, 0.55], [0, -0.25, 0.45, 0.6], [1.45, -0.28, 0, 0.42], [-1.45, -0.3, 0.05, 0.4]];
  const body = blobs.map(([x, y, z, r]) => ({ g: at(new IcosahedronGeometry(r, 1), x, y, z) }));
  return { body, trim: [], glow: [], port: -0.45, foot: 0, cloud: true };
}

function globe() {
  const body = [{ g: new IcosahedronGeometry(0.42, 1) }];
  const trim = [{ g: at(new TorusGeometry(0.62, 0.014, 4, 40), 0, 0, 0, 1.25, 0, 0.3) }];
  const glow = [{ g: at(new SphereGeometry(0.05, 6, 4), 0.6, 0.12, 0), c: C.tunnel }];
  return { body, trim, glow, port: 0, foot: 0 };
}

function ci() {
  const body = [{ g: at(new BoxGeometry(0.9, 0.72, 0.9), 0, 0.36) }];
  const trim = [{ g: at(new TorusGeometry(0.2, 0.06, 4, 10), 0, 0.38, 0.46) }];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    trim.push({ g: at(new BoxGeometry(0.08, 0.09, 0.06), Math.cos(a) * 0.29, 0.38 + Math.sin(a) * 0.29, 0.46, 0, 0, a) });
  }
  const glow = [{ g: at(new CylinderGeometry(0.07, 0.07, 0.03, 8), 0, 0.38, 0.47, PI / 2), c: C.ok }];
  return { body, trim, glow, port: 0.3, foot: 1.1 };
}

function registry() {
  const body = [];
  const trim = [];
  const glow = [];
  for (let i = 0; i < 3; i++) {
    body.push({ g: at(new CylinderGeometry(0.45, 0.45, 0.22, 14), 0, 0.12 + i * 0.27) });
    trim.push({ g: at(new CylinderGeometry(0.47, 0.47, 0.03, 14), 0, 0.245 + i * 0.27) });
    glow.push({ g: at(new BoxGeometry(0.16, 0.04, 0.02), 0.18, 0.12 + i * 0.27, 0.41, 0, 0.4), c: C.accent });
  }
  return { body, trim, glow, port: 0.3, foot: 1.1 };
}

function argo() {
  const body = [{ g: at(new CylinderGeometry(0.34, 0.46, 0.26, 8), 0, 0.13) }];
  const trim = [{ g: at(new OctahedronGeometry(0.36, 0), 0, 0.72) }];
  const glow = [{ g: at(new TorusGeometry(0.5, 0.016, 4, 28), 0, 0.72, 0, PI / 2), c: C.ok }];
  return { body, trim, glow, port: 0.2, foot: 1.1 };
}

function k8s() {
  const body = [{ g: at(new CylinderGeometry(0.95, 0.98, 0.12, 6), 0, 0.06) }];
  const trim = [];
  const glow = [{ g: at(new TorusGeometry(0.2, 0.03, 4, 7), 0, 0.13, 0, PI / 2), c: C.accent }];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * PI * 2 + PI / 6;
    trim.push({ g: at(new BoxGeometry(0.32, 0.32, 0.32), Math.cos(a) * 0.55, 0.28, Math.sin(a) * 0.55, 0, -a) });
    glow.push({ g: at(new BoxGeometry(0.2, 0.02, 0.2), Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.55, 0, -a), c: C.ok });
  }
  return { body, trim, glow, port: 0.2, foot: 2.0 };
}

const BUILDERS = { router, switch: sw, pc, server, minipc, lxc, laptop, cloud, globe, ci, registry, argo, k8s };

export function buildDevice(n) {
  const d = BUILDERS[n.kind](n);
  return {
    body: merge(d.body),
    trim: d.trim.length ? merge(d.trim) : null,
    glow: d.glow.length ? merge(d.glow, true) : null,
    port: d.port,
    foot: d.foot,
    cloud: !!d.cloud,
  };
}
