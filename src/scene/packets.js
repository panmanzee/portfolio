// Packets: one instanced core and one instanced additive halo, pooled.
import {
  AdditiveBlending, Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh,
  Matrix4, MeshBasicMaterial, SphereGeometry, Vector3,
} from 'three';
import { C } from './topology.js';

const FAIL = new Color(C.fail);

export class Packets {
  constructor(max = 96) {
    this.max = max;
    this.core = new InstancedMesh(new IcosahedronGeometry(0.09, 1), new MeshBasicMaterial({ toneMapped: false }), max);
    this.halo = new InstancedMesh(
      new SphereGeometry(0.24, 10, 8),
      new MeshBasicMaterial({ transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false, toneMapped: false }),
      max,
    );
    for (const m of [this.core, this.halo]) {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.setColorAt(0, new Color());
    }
    this.items = new Array(max).fill(null);
    this.m = new Matrix4();
    this.v = new Vector3();
    this.c = new Color();
    const zero = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) {
      this.core.setMatrixAt(i, zero);
      this.halo.setMatrixAt(i, zero);
    }
  }

  // segs: [{ link, rev }], link has curve and len
  spawn(segs, color, speed, opts = {}) {
    const i = this.items.indexOf(null);
    if (i < 0 || !segs.length) return;
    this.items[i] = { segs, k: 0, d: 0, speed, big: !!opts.big, onArrive: opts.onArrive, drop: -1, y: 0 };
    this.c.setHex(color);
    this.core.setColorAt(i, this.c);
    this.halo.setColorAt(i, this.c);
    this.core.instanceColor.needsUpdate = true;
    this.halo.instanceColor.needsUpdate = true;
  }

  clear() {
    this.items.fill(null);
  }

  update(dt) {
    let colors = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.items[i];
      let s = 0;
      if (p) {
        const seg = p.segs[p.k];
        const L = seg.link;
        if (p.drop >= 0) {
          p.drop += dt;
          p.y -= dt * 1.6;
          s = Math.max(0, 1 - p.drop / 0.6);
          if (p.drop > 0.6) this.items[i] = null;
        } else {
          p.d += p.speed * dt;
          // silent failure: traffic is dropped mid-link while the link looks up
          if (L.down && p.d > L.len * 0.5) {
            p.drop = 0;
            this.core.setColorAt(i, FAIL);
            this.halo.setColorAt(i, FAIL);
            colors = true;
          }
          if (p.d >= L.len) {
            p.d -= L.len;
            p.k++;
            if (p.k >= p.segs.length) {
              if (p.onArrive) p.onArrive();
              this.items[i] = null;
              p.k = p.segs.length - 1;
              p.d = L.len;
            }
          }
          s = p.big ? 1.45 : 1;
        }
        const sg = p.segs[p.k];
        const u = Math.min(1, p.d / sg.link.len);
        sg.link.curve.getPointAt(sg.rev ? 1 - u : u, this.v);
        this.v.y += p.y;
        if (!this.items[i]) s = 0;
      }
      this.m.makeScale(s, s, s).setPosition(this.v);
      this.core.setMatrixAt(i, this.m);
      this.halo.setMatrixAt(i, this.m);
    }
    this.core.instanceMatrix.needsUpdate = true;
    this.halo.instanceMatrix.needsUpdate = true;
    if (colors) {
      this.core.instanceColor.needsUpdate = true;
      this.halo.instanceColor.needsUpdate = true;
    }
  }
}
