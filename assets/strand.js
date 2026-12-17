// The folding strand. 76 nucleotides on springs, pulled towards one of six shapes.
// Shape 0 is a loose ribbon. Shapes 1 to 4 each add one arm. Shape 5 is the real crystal structure.
import * as THREE from './three/three.module.min.js';
import { Ribbon, studio, smooth } from './ribbon.js';
import T from './trna-data.js';

const N = 76, SC = 0.125, SUB = 7;
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const realP = T.pos.map(p => V(p).multiplyScalar(SC)), realB = T.base.map(b => V(b).multiplyScalar(SC));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// first and last = the base pair that closes the arm, tip = nucleotides at its far end
const ARMS = [
  { nts: range(9, 24), first: 9, last: 24, tip: range(15, 18) },
  { nts: range(26, 42), first: 26, last: 42, tip: range(32, 36) },
  { nts: range(48, 64), first: 48, last: 64, tip: range(54, 58) },
  { nts: [...range(0, 6), ...range(65, 75)], first: 6, last: 65, tip: [0, 71] }
];
const mean = (ids) => ids.reduce((m, i) => m.add(realP[i]), new THREE.Vector3()).divideScalar(ids.length);
const basis = (e1, e2) => {
  e1 = e1.clone().normalize(); e2 = e2.clone().addScaledVector(e1, -e2.dot(e1)).normalize();
  return new THREE.Matrix4().makeBasis(e1, e2, e1.clone().cross(e2));
};
for (const a of ARMS) {
  a.mid = realP[a.first].clone().add(realP[a.last]).multiplyScalar(0.5);
  a.inv = basis(realP[a.last].clone().sub(realP[a.first]), mean(a.tip).sub(a.mid)).transpose();
}
// Put a real arm somewhere else without changing its shape.
function place(S, arm, at, along, out) {
  const M = basis(along, out).multiply(arm.inv);
  for (const i of arm.nts) {
    S.p[i] = realP[i].clone().sub(arm.mid).applyMatrix4(M).add(at);
    S.b[i] = realB[i].clone().applyMatrix4(M);
  }
}
// The loose path the unfolded ribbon lies on, measured by length.
const PATH = (() => {
  const pts = [], L = [0], K = 900;
  for (let i = 0; i <= K; i++) {
    const u = i / K * 2 - 1, w = u * Math.PI;
    pts.push(new THREE.Vector3(8.6 * u + 2.9 * Math.sin(w * 2.1 + 0.4), 2.5 * Math.cos(w * 2.1 + 0.2) - 1.3 * u, 2.3 * Math.sin(w * 1.7)));
    if (i) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  return { pts, L, total: L[K] };
})();
function onPath(s) {
  s = Math.min(Math.max(s, 0), PATH.total - 1e-3);
  let a = 0, b = PATH.L.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; PATH.L[m] > s ? b = m : a = m; }
  const f = (s - PATH.L[a]) / (PATH.L[b] - PATH.L[a]);
  return { p: PATH.pts[a].clone().lerp(PATH.pts[b], f), t: PATH.pts[b].clone().sub(PATH.pts[a]).normalize() };
}
function looseShape(k) {
  const S = { p: [], b: [] }, gap = 0.5, folded = ARMS.slice(0, Math.min(k, 3));
  const armAt = (i) => folded.find(a => i >= a.first && i <= a.last);
  let len = 0; for (let i = 0; i < N - 1; i++) { const a = armAt(i); if (a && a === armAt(i + 1)) { if (i === a.first) len += 1.95; } else len += gap; }
  let s = (PATH.total - len) / 2;
  for (let i = 0; i < N; i++) {
    const a = armAt(i);
    if (a) {
      if (i !== a.first) continue;
      const q = onPath(s + 0.97), up = new THREE.Vector3(0.1, ARMS.indexOf(a) === 1 ? -1 : 1, 0.25);
      place(S, a, q.p, q.t, up); s += 1.95 + gap; i = a.last; continue;
    }
    const q = onPath(s); S.p[i] = q.p;
    const tw = i * 0.16, side = new THREE.Vector3(0, Math.cos(tw), Math.sin(tw));
    side.addScaledVector(q.t, -side.dot(q.t)).normalize().multiplyScalar(0.62); S.b[i] = side; s += gap;
  }
  return S;
}
function link(S, a, b, bow) {
  for (let i = a + 1; i < b; i++) {
    const f = (i - a) / (b - a);
    S.p[i] = S.p[a].clone().lerp(S.p[b], f).addScaledVector(bow, Math.sin(f * Math.PI));
    S.b[i] = bow.clone().normalize().multiplyScalar(0.62);
  }
}
function clover() {
  const S = { p: [], b: [] }, v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  place(S, ARMS[3], v(0, 1.15), v(1, 0), v(0, 1)); place(S, ARMS[0], v(-1.45, 0.05), v(0, -1), v(-1, 0));
  place(S, ARMS[1], v(0, -1.2), v(1, 0), v(0, -1)); place(S, ARMS[2], v(1.45, 0.05), v(0, 1), v(1, 0));
  link(S, 6, 9, v(-0.25, 0.25, 0.2)); link(S, 24, 26, v(-0.2, -0.2, 0.2)); link(S, 42, 48, v(0.8, -0.8, 0.4));
  return S;
}
function crystal() {
  const elbow = realP[55], x = realP[73].clone().sub(elbow), y = elbow.clone().sub(realP[34]);
  const M = basis(x, y).transpose(), S = { p: [], b: [] };
  for (let i = 0; i < N; i++) { S.p[i] = realP[i].clone().applyMatrix4(M); S.b[i] = realB[i].clone().applyMatrix4(M); }
  return S;
}
const SHAPES = [looseShape(0), looseShape(1), looseShape(2), looseShape(3), clover(), crystal()];
// The ribbon's flat side follows the bases in the stems and turns gently through the loops.
const PAIRED = new Set(T.pairs.flat());
SHAPES.forEach((S, k) => {
  const at = (j) => S.p[Math.min(N - 1, Math.max(0, j))];
  const flat = (v, i) => { const g = at(i + 1).clone().sub(at(i - 1)).normalize(); return v.addScaledVector(g, -v.dot(g)).normalize(); };
  const own = S.b.map((b, i) => flat(b.clone(), i)); let n = own.map(v => v.clone());
  for (let pass = 0; pass < 14; pass++) n = n.map((v, i) => {
    const s = own[i].clone().multiplyScalar(PAIRED.has(i) ? 1.3 : k === 0 ? 1 : 0.12);
    return flat(s.add(n[Math.max(0, i - 1)]).add(n[Math.min(N - 1, i + 1)]).addScaledVector(v, 0.4), i);
  });
  S.n = n.map(v => v.multiplyScalar(0.62));
});
// when each nucleotide starts to move in a step: loops first, then the stem zips closed
const DELAY = [0, 1, 2, 3, 4].map(k => Array.from({ length: N }, (_, i) => {
  const a = ARMS[Math.min(k, 3)]; if (k === 4) return 0.3 * Math.abs(i - 38) / 38;
  if (!a.nts.includes(i)) return 0.2;
  const c = (a.first + a.last) / 2, h = Math.abs(a.last - a.first) / 2; return k === 3 ? 0.3 * Math.min(i, 75 - i) / 10 : 0.35 * Math.abs(i - c) / h;
}));
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); };

// Where the camera puts the strand at each step. Wide: text on the left. Tall: text at the bottom.
const WIDE = [
  { x: 3.7, y: 0.8, s: 1.2, yaw: -0.15, pitch: 0.12 }, { x: 6.4, y: -0.1, s: 1.38, yaw: 0.25, pitch: 0.1 },
  { x: 5.8, y: 0.3, s: 1.2, yaw: -0.2, pitch: 0.05 }, { x: 5.0, y: -0.5, s: 1.06, yaw: 0.2, pitch: 0.1 },
  { x: 4.0, y: -0.1, s: 1.1, yaw: -0.3, pitch: 0.08 }, { x: 3.5, y: 0.4, s: 1.06, yaw: -0.1, pitch: 0.05 }
];
const TALL = [
  { x: 0.2, y: 2.4, s: 0.62, yaw: -0.15, pitch: 0.15 }, { x: 1.5, y: 2.2, s: 0.72, yaw: 0.25, pitch: 0.1 },
  { x: 0.2, y: 2.9, s: 0.72, yaw: -0.2, pitch: 0.05 }, { x: -1.5, y: 2.0, s: 0.72, yaw: 0.2, pitch: 0.1 },
  { x: 0, y: 2.4, s: 0.62, yaw: -0.35, pitch: 0.08 }, { x: 0, y: 2.75, s: 0.5, yaw: 0.35, pitch: 0.05 }
];

export class Strand {
  constructor(canvas, { still = false } = {}) {
    this.canvas = canvas; this.still = still; this.p = 0; this.spin = 0; this.spinV = 0; this.tilt = 0; this.tiltV = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.14;
    this.scene = new THREE.Scene(); this.scene.environment = studio(r);
    this.cam = new THREE.PerspectiveCamera(26, 1, 1, 100); this.cam.position.z = 26;
    const key = new THREE.DirectionalLight(0xfff3df, 1.7); key.position.set(-5, 8, 9); this.scene.add(key);
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.ribbon = new Ribbon((N - 1) * SUB + 1); this.group.add(this.ribbon.mesh);
    const bg = new THREE.CapsuleGeometry(0.085, 0.86, 4, 12); bg.translate(0, 0.62, 0);
    this.bases = new THREE.InstancedMesh(bg, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.3 }), N);
    this.bases.frustumCulled = false;
    const tone = { A: '#f7f3ff', C: '#d7e0ff', G: '#b9c8ff', U: '#ffd9c9' };
    for (let i = 0; i < N; i++) this.bases.setColorAt(i, new THREE.Color(tone[T.seq[i]]));
    this.group.add(this.bases);
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.bas = new Float32Array(N * 3); this.flat = new Float32Array(N * 3);
    this.P = new Float32Array(this.ribbon.n * 3); this.B = new Float32Array(this.ribbon.n * 3);
    for (let i = 0; i < N; i++) {                                    // it starts above the page and drops in
      const s = SHAPES[0]; this.pos.set([s.p[i].x * 0.55 + 4, s.p[i].y * 0.3 + 11 + i * 0.06, s.p[i].z - 3], i * 3); this.bas.set(s.b[i].toArray(), i * 3); this.flat.set(s.n[i].toArray(), i * 3);
    }
    this.view = { ...WIDE[0] }; this.resize(); this.bind(); if (still) this.settle();
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.75 : 2)); this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.tall = w / h < 0.95; this.fit = this.tall ? Math.min(1, (w / h) / 0.5) : Math.min(1, Math.max(0.72, (w / h) / 1.75));
    if (!this.tall && h < 780) this.fit *= 0.93;
    if (this.tall && (h < 720 || w > 700)) this.fit *= 0.82; this.lift = this.tall && h < 720 ? 0.9 : 0;
    this.cam.updateProjectionMatrix(); this.box = this.canvas.getBoundingClientRect();
  }
  bind() {
    const c = this.canvas; let last = null;
    const ray = new THREE.Raycaster(), m = new THREE.Vector2(), q = new THREE.Vector3(), near = new THREE.Vector3(), inv = new THREE.Matrix3();
    c.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); c.classList.add('held'); });
    const up = () => { last = null; c.classList.remove('held'); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointermove', e => {
      const dx = e.movementX || 0, dy = e.movementY || 0;
      if (last) {
        this.spinV += (e.clientX - last[0]) * 0.035; if (e.pointerType === 'mouse') this.tiltV += (e.clientY - last[1]) * 0.02;
        last = [e.clientX, e.clientY]; this.touched = true; return;
      }
      if (e.pointerType !== 'mouse' || this.still) return;
      const b = c.getBoundingClientRect(); m.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(m, this.cam);
      inv.setFromMatrix4(this.group.matrixWorld).invert();
      const push = new THREE.Vector3(dx, -dy, 0).clampLength(0, 40).multiplyScalar(0.16).applyMatrix3(inv);
      for (let i = 0; i < N; i++) {
        q.fromArray(this.pos, i * 3).applyMatrix4(this.group.matrixWorld); ray.ray.closestPointToPoint(q, near);
        const d = near.distanceTo(q); if (d > 1.5) continue;
        const f = (1 - d / 1.5) ** 2; this.vel[i * 3] += push.x * f; this.vel[i * 3 + 1] += push.y * f; this.vel[i * 3 + 2] += push.z * f;
      }
    });
  }
  target(i, time, outP, outB, outN) {
    const p = Math.min(5, Math.max(0, this.p)), k = Math.min(4, Math.floor(p)), f = ease((p - k) * 1.35 - DELAY[k][i]);
    const a = SHAPES[k], b = SHAPES[k + 1]; outP.copy(a.p[i]).lerp(b.p[i], f); outB.copy(a.b[i]).lerp(b.b[i], f); outN.copy(a.n[i]).lerp(b.n[i], f);
    if (outN.lengthSq() < 0.02) outN.addScaledVector(b.n[i], 0.3);
    if (outB.lengthSq() < 0.04) outB.addScaledVector(b.b[i], 0.3);
    if (!this.still) {
      const loose = 0.34 * Math.max(0.12, 1 - p / 4.2);
      outP.x += loose * 0.6 * Math.sin(time * 0.5 + i * 0.21); outP.y += loose * Math.sin(time * 0.62 + i * 0.17); outP.z += loose * Math.cos(time * 0.45 + i * 0.19);
    }
  }
  settle() { const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < N; i++) { this.target(i, 0, a, b, c); this.flat.set(c.toArray(), i * 3); this.pos.set(a.toArray(), i * 3); this.bas.set(b.toArray(), i * 3); } this.vel.fill(0); this.snap = true; }
  frame(time, dt) {
    dt = Math.min(dt, 1 / 24);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), { pos, vel, bas, flat } = this;
    if (this.still) this.settle(); else {
      const steps = 2, h = dt / steps;
      for (let s = 0; s < steps; s++) for (let i = 0; i < N; i++) {
        this.target(i, time, a, b, c); const t = [a.x, a.y, a.z], g = [b.x, b.y, b.z], e = [c.x, c.y, c.z];
        for (let k = 0; k < 3; k++) {
          const o = i * 3 + k, l = i ? pos[o - 3] : pos[o], r = i < N - 1 ? pos[o + 3] : pos[o];
          const bend = i && i < N - 1 ? (l + r) / 2 - pos[o] : 0;
          vel[o] += (30 * (t[k] - pos[o]) + 10 * bend - 7.2 * vel[o]) * h; pos[o] += vel[o] * h; bas[o] += (g[k] - bas[o]) * Math.min(1, h * 7); flat[o] += (e[k] - flat[o]) * Math.min(1, h * 7);
        }
      }
    }
    smooth(pos, N, SUB, this.P); smooth(flat, N, SUB, this.B);
    this.ribbon.update(this.P, this.B, i => { const e = Math.min(i, this.ribbon.n - 1 - i); return 0.42 * Math.min(1, 0.35 + e / 10); });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      a.fromArray(pos, i * 3); b.fromArray(bas, i * 3); const l = b.length() || 0.01; Q.setFromUnitVectors(up, b.multiplyScalar(1 / l));
      sc.set(1, Math.max(0.2, l * 1.18), 1); this.bases.setMatrixAt(i, M.compose(a, Q, sc));
    }
    this.bases.instanceMatrix.needsUpdate = true;
    // camera
    const L = this.tall ? TALL : WIDE, p = Math.min(5, Math.max(0, this.p)), k = Math.min(4, Math.floor(p)), f = ease(p - k), v = this.view;
    const go = this.snap ? 1 : 1 - Math.exp(-dt * 4); this.snap = false;
    for (const key of ['x', 'y', 's', 'yaw', 'pitch']) v[key] += (L[k][key] + (L[k + 1][key] - L[k][key]) * f - v[key]) * go;
    this.spin += this.spinV * dt * 4; this.tilt += this.tiltV * dt * 4; this.spinV *= Math.exp(-dt * 5); this.tiltV *= Math.exp(-dt * 5);
    if (!this.still && p > 4.5 && !this.touched) this.spin += dt * 0.22 * (p - 4.5) * 2;
    if (p < 3.6) { this.spin -= Math.sin(this.spin) * dt * 0.7; }
    this.tilt = Math.max(-0.9, Math.min(0.9, this.tilt * Math.exp(-dt * 0.25)));
    const z = v.s * this.fit;
    this.group.position.set(v.x * (this.tall ? this.fit : 1), v.y + this.lift, 0); this.group.scale.setScalar(z);
    this.group.rotation.set(v.pitch + this.tilt, v.yaw + this.spin, 0); this.group.updateMatrixWorld();
    this.r.render(this.scene, this.cam);
  }
}
