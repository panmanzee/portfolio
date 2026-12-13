// Interactive network topology for the hero. Built entirely from code.
import {
  AmbientLight, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  EdgesGeometry, Fog, GridHelper, HemisphereLight, InstancedMesh, LineBasicMaterial,
  LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OctahedronGeometry,
  PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, QuadraticBezierCurve3, Quaternion, Raycaster,
  RingGeometry, Scene, Spherical, TubeGeometry, Vector2, Vector3, WebGLRenderer, BoxGeometry,
} from 'three';
import { OrbitControls } from '../../vendor/three/addons/controls/OrbitControls.js';
import { C, CLUSTERS, OVERVIEW, NODES, LINKS, LINK_STYLE, FLOWS, ROUTE_PRIMARY, ROUTE_BACKUP } from './topology.js';
import { buildDevice, merge } from './devices.js';
import { Packets } from './packets.js';

const FAIL_DETECT = 0.7; // measured BFD failover, seconds
const FAIL_HOLD = 4.2;
const FAIL_END = 6.4;

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const v3 = (a) => new Vector3(a[0], a[1], a[2]);

function radialTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

export function start(stage) {
  const host = stage.querySelector('.stage-canvas');
  const ui = stage.querySelector('.stage-ui');
  const tip = stage.querySelector('.stage-tip');
  const panel = stage.querySelector('.stage-panel');
  const badge = stage.querySelector('.stage-badge');
  const badgeText = badge.querySelector('.badge-text');
  const badgeTime = badge.querySelector('.badge-time');
  const failBtn = stage.querySelector('[data-fail]');
  const viewBtns = [...stage.querySelectorAll('[data-view]')];
  const labelHost = stage.querySelector('.stage-labels');

  const coarse = matchMedia('(pointer: coarse)').matches;

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return false;
  }
  if (!renderer.getContext()) return false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.setClearColor(C.bg, 1);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new Scene();
  scene.background = new Color(C.bg);
  scene.fog = new Fog(C.bg, 22, 48);

  const camera = new PerspectiveCamera(34, 1, 0.1, 120);
  scene.add(new HemisphereLight(0x9fd8ff, 0x05080c, 1.5));
  scene.add(new AmbientLight(0x1a2a3a, 0.6));
  const key = new DirectionalLight(0xffffff, 1.7);
  key.position.set(6, 12, 8);
  scene.add(key);
  const rim = new DirectionalLight(C.accent, 1.1);
  rim.position.set(-8, 5, -10);
  scene.add(rim);

  // ground and cluster pads
  const grid = new GridHelper(96, 64, 0x16314a, 0x0f1e2c);
  grid.position.y = -0.11;
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  scene.add(grid);

  const pickables = [];
  const pads = {};
  const padMat = new MeshStandardMaterial({ color: 0x0e1822, roughness: 1, metalness: 0 });
  for (const [k, cl] of Object.entries(CLUSTERS)) {
    const geo = new CylinderGeometry(cl.pad, cl.pad, 0.1, 6);
    geo.rotateY(Math.PI / 6);
    const mesh = new Mesh(geo, padMat);
    mesh.position.set(cl.center[0], -0.05, cl.center[2]);
    mesh.userData = { pad: k };
    scene.add(mesh);
    pickables.push(mesh);
    const edgeMat = new LineBasicMaterial({ color: C.accent, transparent: true, opacity: 0.32 });
    const edge = new LineSegments(new EdgesGeometry(geo), edgeMat);
    edge.position.copy(mesh.position);
    scene.add(edge);
    pads[k] = { mesh, edgeMat };
  }

  // devices
  const bodyMat = new MeshStandardMaterial({ color: 0x1b2836, roughness: 0.55, metalness: 0.35, flatShading: true });
  const bodyHi = new MeshStandardMaterial({ color: 0x24394b, roughness: 0.5, metalness: 0.35, flatShading: true, emissive: 0x0c4a52 });
  const trimMat = new MeshStandardMaterial({ color: 0x31465c, roughness: 0.45, metalness: 0.5, flatShading: true });
  const cloudMat = new MeshStandardMaterial({ color: 0x22364a, roughness: 0.8, metalness: 0.1, flatShading: true, emissive: 0x08161f });
  const cloudHi = new MeshStandardMaterial({ color: 0x2b4660, roughness: 0.8, metalness: 0.1, flatShading: true, emissive: 0x0c4a52 });
  const glowMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const proxyMat = new MeshBasicMaterial({ visible: false });

  const devs = {};
  const shadowSpots = [];
  for (const n of NODES) {
    const d = buildDevice(n);
    const g = new Object3D();
    g.position.copy(v3(n.p));
    const body = new Mesh(d.body, d.cloud ? cloudMat : bodyMat);
    g.add(body);
    if (d.trim) g.add(new Mesh(d.trim, trimMat));
    if (d.glow) g.add(new Mesh(d.glow, glowMat));
    const bb = d.body.boundingBox.clone();
    if (d.trim) bb.union(d.trim.boundingBox);
    const size = bb.getSize(new Vector3()).addScalar(0.15);
    const proxy = new Mesh(new BoxGeometry(size.x, size.y, size.z), proxyMat);
    bb.getCenter(proxy.position);
    proxy.userData = { dev: n.id };
    g.add(proxy);
    pickables.push(proxy);
    scene.add(g);
    if (d.foot) shadowSpots.push([n.p[0], n.p[2], d.foot]);
    devs[n.id] = {
      n, g, body, cloud: d.cloud, foot: d.foot, size,
      port: new Vector3(n.p[0], n.p[1] + d.port, n.p[2]),
      pulse: 0, idx: Object.keys(devs).length,
    };
  }

  // baked contact shadows
  const shadowTex = radialTexture('rgba(0,0,0,0.6)', 'rgba(0,0,0,0)');
  const shadowGeo = new PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadows = new InstancedMesh(shadowGeo, new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), shadowSpots.length);
  const sm = new Matrix4();
  shadowSpots.forEach(([x, z, f], i) => {
    sm.makeScale(f * 1.3, 1, f * 1.3).setPosition(x, 0.006, z);
    shadows.setMatrixAt(i, sm);
  });
  scene.add(shadows);

  // links
  const dotTex = radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const links = {};
  const arrows = [];
  for (const [a, b, type] of LINKS) {
    const st = LINK_STYLE[type];
    const pa = devs[a].port.clone();
    const pb = devs[b].port.clone();
    const dist = pa.distanceTo(pb);
    const lift = st.lift ?? 0.18 + dist * 0.05;
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    mid.y += lift;
    const curve = new QuadraticBezierCurve3(pa, mid, pb);
    let obj;
    let mat;
    if (type === 'wg' || type === 'backup') {
      const pts = curve.getSpacedPoints(type === 'wg' ? 70 : 34);
      const geo = new BufferGeometry().setFromPoints(pts);
      mat = new PointsMaterial({ color: st.color, size: 0.16, map: dotTex, transparent: true, opacity: st.opacity + 0.3, depthWrite: false, toneMapped: false });
      obj = new Points(geo, mat);
    } else {
      mat = new MeshBasicMaterial({ color: st.color, transparent: true, opacity: st.opacity, toneMapped: false });
      obj = new Mesh(new TubeGeometry(curve, Math.max(12, Math.round(dist * 6)), st.r, 6), mat);
    }
    scene.add(obj);
    if (st.arrow) {
      const t = curve.getTangentAt(0.8);
      const g = new ConeGeometry(0.085, 0.24, 6);
      g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), t));
      const p = curve.getPointAt(0.8);
      g.translate(p.x, p.y, p.z);
      arrows.push({ g, c: st.color });
    }
    links[a + '|' + b] = { a, b, type, curve, len: curve.getLength(), mat, obj, color: st.color, opacity: mat.opacity, down: false };
  }
  if (arrows.length) scene.add(new Mesh(merge(arrows, true), glowMat));

  const primary = links['pe1|hqe'];
  const backup = links['pe2|hqe'];
  const cut = new Mesh(new OctahedronGeometry(0.16, 0), new MeshBasicMaterial({ color: C.fail, toneMapped: false }));
  primary.curve.getPointAt(0.5, cut.position);
  cut.visible = false;
  scene.add(cut);

  function segs(path) {
    const out = [];
    for (let i = 0; i < path.length - 1; i++) {
      const f = links[path[i] + '|' + path[i + 1]];
      const r = links[path[i + 1] + '|' + path[i]];
      out.push(f ? { link: f, rev: false } : { link: r, rev: true });
    }
    return out;
  }

  // packets and flows
  const packets = new Packets(110);
  scene.add(packets.halo, packets.core);
  const flows = FLOWS.map((f) => ({
    ...f,
    segs: segs(f.path),
    timer: f.delay ?? Math.random() * f.every,
    arrive: f.onArrive ? () => { devs[f.onArrive].pulse = 1; } : undefined,
  }));
  const routes = { primary: [segs(ROUTE_PRIMARY), segs([...ROUTE_PRIMARY].reverse())], backup: [segs(ROUTE_BACKUP), segs([...ROUTE_BACKUP].reverse())] };
  let route = 'primary';
  let wanTimer = 0;
  let wanDir = 0;

  // selection ring
  const ring = new Mesh(new RingGeometry(0.62, 0.7, 48), new MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
  ring.geometry.rotateX(-Math.PI / 2);
  ring.visible = false;
  scene.add(ring);

  // cluster labels (HTML, decorative duplicates of the view buttons)
  const labels = Object.entries(CLUSTERS).map(([k, cl]) => {
    const el = document.createElement('span');
    el.className = 'stage-label';
    el.textContent = cl.name;
    labelHost.appendChild(el);
    return { el, pos: new Vector3(cl.center[0], 0.1, cl.center[2] - cl.pad * 0.88), k };
  });

  // camera and controls
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.5;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = 1.3;
  canvas.style.touchAction = 'pan-y';
  let canRotate = true;

  let W = 1;
  let H = 1;
  let view = 'net';
  let fly = null;

  function viewPose(k) {
    const v = k === 'all' ? OVERVIEW : CLUSTERS[k];
    const a = W / H;
    const s = a < 1.3 ? Math.min(2, 1.22 / a) : 1;
    const t = v3(v.target);
    const off = v3(v.offset);
    // portrait: slide the target toward the camera so the cluster sits higher in the frame
    if (s > 1) t.add(off.clone().setY(0).normalize().multiplyScalar(Math.min(1.2, (s - 1) * 0.9)));
    return { t, p: t.clone().add(off.multiplyScalar(s)) };
  }

  function limitAzimuth(free) {
    if (free) {
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      return;
    }
    const sp = new Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    controls.minAzimuthAngle = sp.theta - 0.65;
    controls.maxAzimuthAngle = sp.theta + 0.65;
  }

  function showPanel(k) {
    if (k === 'all') {
      panel.hidden = true;
      return;
    }
    const cl = CLUSTERS[k];
    panel.querySelector('.panel-title').textContent = cl.name;
    panel.querySelector('.panel-text').textContent = cl.summary;
    const a = panel.querySelector('a');
    a.href = cl.href;
    a.querySelector('.sr').textContent = ': ' + cl.name;
    panel.hidden = false;
  }

  function flyTo(k, opts = {}) {
    view = k;
    const to = viewPose(k);
    viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === k)));
    if (!opts.quiet) showPanel(k);
    if (opts.instant) {
      camera.position.copy(to.p);
      controls.target.copy(to.t);
      camera.lookAt(to.t);
      limitAzimuth(false);
      return;
    }
    limitAzimuth(true);
    const from = opts.from || { p: camera.position.clone(), t: controls.target.clone() };
    fly = { from, to, k: 0, dur: opts.dur || 1.1 };
    controls.enabled = false;
  }

  // hover / select
  const ray = new Raycaster();
  const ndc = new Vector2();
  let hovered = null;
  let anchored = null;
  let pendingHover = null;
  let downAt = null;

  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables, false);
    const dev = hits.find((h) => h.object.userData.dev);
    if (dev) return { dev: dev.object.userData.dev };
    if (hits.length) return { pad: hits[0].object.userData.pad };
    return null;
  }

  function setTip(title, text, x, y) {
    tip.querySelector('.tip-title').textContent = title;
    tip.querySelector('.tip-text').textContent = text;
    tip.hidden = false;
    placeTip(x, y);
  }

  function placeTip(x, y) {
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const nx = Math.min(Math.max(8, x + 14), W - w - 8);
    const ny = Math.min(Math.max(8, y - h - 12), H - h - 8);
    tip.style.transform = `translate(${nx}px, ${ny}px)`;
  }

  function highlight(hit) {
    for (const d of Object.values(devs)) d.body.material = d.cloud ? cloudMat : bodyMat;
    for (const p of Object.values(pads)) p.edgeMat.opacity = 0.32;
    ring.visible = false;
    if (!hit) return;
    if (hit.dev) {
      const d = devs[hit.dev];
      d.body.material = d.cloud ? cloudHi : bodyHi;
      const s = Math.max(d.size.x, d.size.z) * 0.85;
      ring.scale.setScalar(s);
      ring.position.set(d.n.p[0], (d.foot ? 0 : d.n.p[1] - (d.cloud ? 0.9 : 0)) + 0.02, d.n.p[2]);
      ring.visible = true;
      pads[d.n.c].edgeMat.opacity = 0.7;
    } else if (hit.pad) {
      pads[hit.pad].edgeMat.opacity = 0.8;
    }
  }

  function hover(x, y) {
    const hit = pick(x, y);
    const id = hit ? hit.dev || 'pad:' + hit.pad : null;
    const r = canvas.getBoundingClientRect();
    if (id !== hovered) {
      hovered = id;
      anchored = null;
      highlight(hit);
      canvas.style.cursor = hit ? 'pointer' : '';
      if (!hit) tip.hidden = true;
    }
    if (!hit) return;
    if (hit.dev) setTip(devs[hit.dev].n.name, devs[hit.dev].n.role, x - r.left, y - r.top);
    else setTip(CLUSTERS[hit.pad].name, 'Click to fly there', x - r.left, y - r.top);
  }

  function select(x, y, touch) {
    const hit = pick(x, y);
    highlight(hit);
    if (!hit) {
      anchored = null;
      tip.hidden = true;
      return;
    }
    const k = hit.dev ? devs[hit.dev].n.c : hit.pad;
    if (k !== view) flyTo(k);
    if (hit.dev && touch) {
      anchored = hit.dev;
      const n = devs[hit.dev].n;
      setTip(n.name, n.role, 0, 0);
    } else if (!hit.dev) {
      anchored = null;
      tip.hidden = true;
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') pendingHover = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerleave', () => {
    pendingHover = null;
    if (anchored) return;
    hovered = null;
    highlight(null);
    tip.hidden = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    downAt = [e.clientX, e.clientY, performance.now()];
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    if (moved < 7 && performance.now() - downAt[2] < 600) select(e.clientX, e.clientY, e.pointerType !== 'mouse');
    downAt = null;
  });
  viewBtns.forEach((b) => b.addEventListener('click', () => {
    anchored = null;
    tip.hidden = true;
    highlight(null);
    flyTo(b.dataset.view);
  }));

  // link failure drill
  let sim = null;
  function setLink(l, color, opacity) {
    l.mat.color.setHex(color);
    l.mat.opacity = opacity;
  }
  function say(text, state) {
    badgeText.textContent = text;
    badge.dataset.state = state;
    badge.hidden = false;
  }
  failBtn.addEventListener('click', () => {
    if (sim) return;
    anchored = null;
    tip.hidden = true;
    highlight(null);
    if (view !== 'net') flyTo('net', { dur: 0.8 });
    sim = { t0: performance.now(), t: 0, phase: 0 };
    failBtn.disabled = true;
    primary.down = true;
    setLink(primary, C.fail, 0.9);
    cut.visible = true;
    say('Primary uplink fails silently. BFD is detecting it.', 'down');
  });

  // wall-clock time, so the 0.7 s matches the measured value even at low frame rates
  function stepSim() {
    sim.t = (performance.now() - sim.t0) / 1000;
    badgeTime.textContent = Math.min(sim.t, FAIL_DETECT).toFixed(1) + ' s';
    if (sim.phase === 0 && sim.t >= FAIL_DETECT) {
      sim.phase = 1;
      route = 'backup';
      setLink(backup, C.ok, 1);
      backup.mat.size = 0.22;
      say('BFD failover 0.7 s. Traffic moved to the backup uplink.', 'ok');
    } else if (sim.phase === 1 && sim.t >= FAIL_HOLD) {
      sim.phase = 2;
      primary.down = false;
      route = 'primary';
      setLink(primary, primary.color, primary.opacity);
      setLink(backup, backup.color, backup.opacity);
      backup.mat.size = 0.16;
      cut.visible = false;
      say('Primary uplink restored. Traffic is back on it.', 'up');
    } else if (sim.phase === 2 && sim.t >= FAIL_END) {
      sim = null;
      badge.hidden = true;
      failBtn.disabled = false;
    }
  }

  // sizing
  let lastW = 0;
  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    // touch screens and narrow stages: no rotation, so page scroll is never captured
    canRotate = !coarse && W >= 520;
    controls.enabled = canRotate && !fly;
    if (!fly && W !== lastW) flyTo(view, { instant: true, quiet: true });
    lastW = W;
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // intro: camera eases in, devices scale up, under one second
  const p0 = viewPose('net');
  flyTo('net', { from: { p: p0.t.clone().add(p0.p.clone().sub(p0.t).multiplyScalar(1.25)), t: p0.t.clone() }, dur: 0.9, quiet: true });
  let introT = 0;
  const order = Object.values(devs);
  for (const d of order) d.g.scale.setScalar(0.001);

  // loop
  let running = false;
  let inView = true;
  let last = 0;
  let clock = 0;
  const tmp = new Vector3();
  const tick = (now) => {
    if (!running) return;
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    clock += dt;
    frame(dt);
  };

  function frame(dt) {
    if (introT < 1.2) {
      introT += dt;
      for (const d of order) {
        const k = Math.min(1, Math.max(0, (introT - d.idx * 0.012) / 0.55));
        d.g.scale.setScalar(Math.max(0.001, 1 - Math.pow(1 - k, 3)));
      }
    }
    if (fly) {
      fly.k = Math.min(1, fly.k + dt / fly.dur);
      const e = ease(fly.k);
      camera.position.lerpVectors(fly.from.p, fly.to.p, e);
      controls.target.lerpVectors(fly.from.t, fly.to.t, e);
      camera.lookAt(controls.target);
      if (fly.k >= 1) {
        fly = null;
        controls.enabled = canRotate;
        limitAzimuth(false);
      }
    } else {
      controls.update();
    }

    for (const f of flows) {
      f.timer -= dt;
      if (f.timer <= 0) {
        f.timer += f.every;
        packets.spawn(f.segs, f.color, f.speed, { big: f.big, onArrive: f.arrive });
      }
    }
    wanTimer -= dt;
    if (wanTimer <= 0) {
      wanTimer += 0.34;
      wanDir ^= 1;
      packets.spawn(routes[route][wanDir], C.accent, 3.4);
    }
    if (sim) stepSim();
    packets.update(dt);

    for (const d of order) {
      if (d.pulse > 0) {
        d.pulse = Math.max(0, d.pulse - dt * 2.2);
        d.g.scale.setScalar(1 + Math.sin(d.pulse * Math.PI) * 0.08);
      }
    }
    devs.web.g.rotation.y += dt * 0.4;
    if (ring.visible) ring.material.opacity = 0.6 + Math.sin(clock * 4) * 0.3;
    if (cut.visible) cut.rotation.y += dt * 3;

    const camDist = camera.position.distanceTo(controls.target);
    scene.fog.near = camDist * 0.9;
    scene.fog.far = camDist * 2.3;

    renderer.render(scene, camera);

    for (const l of labels) {
      tmp.copy(l.pos).project(camera);
      const vis = l.k !== view && tmp.z < 1 && Math.abs(tmp.x) < 0.9 && Math.abs(tmp.y) < 0.9;
      l.el.style.opacity = vis ? '1' : '0';
      if (vis) l.el.style.transform = `translate(${((tmp.x + 1) / 2) * W}px, ${((1 - tmp.y) / 2) * H}px) translate(-50%, 0)`;
    }
    if (anchored) {
      tmp.copy(devs[anchored].port).project(camera);
      placeTip(((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H);
    } else if (pendingHover) {
      hover(pendingHover[0], pendingHover[1]);
      pendingHover = null;
    }
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  function update() {
    const want = inView && !document.hidden && !reduce.matches;
    if (want && !running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(tick);
    } else if (!want) {
      running = false;
    }
  }
  new IntersectionObserver((es) => {
    inView = es[es.length - 1].isIntersecting;
    update();
  }).observe(stage);
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener('change', () => {
    stage.classList.toggle('is-3d', !reduce.matches);
    ui.hidden = reduce.matches;
    update();
  });

  // first frame, then reveal
  frame(0);
  stage.classList.add('is-3d');
  ui.hidden = false;
  update();
  return true;
}
