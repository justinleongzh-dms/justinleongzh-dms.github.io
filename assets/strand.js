// The folding RNA. 76 nucleotides, each a rigid model of its real atoms, on springs, pulled towards one of six shapes.
// Shape 0 is a loose strand. Shapes 1 to 4 each add one arm. Shape 5 is the real crystal structure.
import * as THREE from './three/three.module.min.js';
import { smooth } from './ribbon.js';
import { nucleotide, phosphorus, Tube, LETTER } from './molecule.js';
import T from './trna-data.js';

const N = 76, SC = 0.125, SUB = 4;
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
const turn = (M) => new THREE.Quaternion().setFromRotationMatrix(M);
// Put a real arm somewhere else without changing its shape.
function place(S, arm, at, along, out) {
  const M = basis(along, out).multiply(arm.inv);
  for (const i of arm.nts) {
    S.p[i] = realP[i].clone().sub(arm.mid).applyMatrix4(M).add(at);
    S.b[i] = realB[i].clone().applyMatrix4(M); S.q[i] = turn(M);
  }
}
// The loose path the unfolded strand lies on, measured by length.
const PATH = (() => {
  const pts = [], L = [0], K = 900;
  for (let i = 0; i <= K; i++) {
    const u = i / K * 2 - 1, w = u * Math.PI;
    pts.push(new THREE.Vector3(10.6 * u + 3.4 * Math.sin(w * 2.1 + 0.4), 2.5 * Math.cos(w * 2.1 + 0.2) - 1.3 * u, 2.3 * Math.sin(w * 1.7)));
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
  const S = { p: [], b: [], q: [] }, gap = 0.64, folded = ARMS.slice(0, Math.min(k, 3));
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
  const S = { p: [], b: [], q: [] }, v = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  place(S, ARMS[3], v(0, 1.15), v(1, 0), v(0, 1)); place(S, ARMS[0], v(-1.45, 0.05), v(0, -1), v(-1, 0));
  place(S, ARMS[1], v(0, -1.2), v(1, 0), v(0, -1)); place(S, ARMS[2], v(1.45, 0.05), v(0, 1), v(1, 0));
  link(S, 6, 9, v(-0.25, 0.25, 0.2)); link(S, 24, 26, v(-0.2, -0.2, 0.2)); link(S, 42, 48, v(0.8, -0.8, 0.4));
  return S;
}
function crystal() {
  const elbow = realP[55], x = realP[73].clone().sub(elbow), y = elbow.clone().sub(realP[34]);
  const M = basis(x, y).transpose(), S = { p: [], b: [], q: [] };
  for (let i = 0; i < N; i++) { S.p[i] = realP[i].clone().applyMatrix4(M); S.b[i] = realB[i].clone().applyMatrix4(M); S.q[i] = turn(M); }
  return S;
}
const SHAPES = [looseShape(0), looseShape(1), looseShape(2), looseShape(3), clover(), crystal()];
// A nucleotide that is not in a folded arm: turn it so that its own backbone and base follow the strand.
const along = (p, i) => p[Math.min(N - 1, i + 1)].clone().sub(p[Math.max(0, i - 1)]);
const own = realP.map((_, i) => basis(along(realP, i), realB[i]).transpose());
for (const S of SHAPES) for (let i = 0; i < N; i++) if (!S.q[i]) S.q[i] = turn(basis(along(S.p, i), S.b[i]).multiply(own[i]));
// How lit each nucleotide is at each step: the arm that has just folded is brightest.
const LIT = SHAPES.map((_, k) => Array.from({ length: N }, (_, i) => {
  if (k === 0) return 0.5; if (k === 5) return 0.55;
  const a = ARMS.findIndex(a => a.nts.includes(i)); return a < 0 ? (k === 4 ? 0.4 : 0.06) : a === k - 1 ? 0.95 : a < k - 1 ? 0.4 : 0.06;
}));
const PAIR = {}; T.pairs.forEach(([a, b]) => { PAIR[a] = b; PAIR[b] = a; });
const REGION = [[0, 6, 'acceptor stem'], [7, 8, 'link between two stems'], [9, 24, 'D arm'], [25, 25, 'link between two stems'], [26, 42, 'anticodon arm'], [43, 47, 'variable loop'], [48, 64, 'T arm'], [65, 71, 'acceptor stem'], [72, 75, 'free 3′ end']];
export const describe = (i) => ({ n: i + 1, letter: T.seq[i], where: REGION.find(r => i >= r[0] && i <= r[1])[2], pair: i in PAIR ? T.seq[PAIR[i]] + (PAIR[i] + 1) : null });
export const SEQ = T.seq;
// when each nucleotide starts to move in a step: loops first, then the stem zips closed
const DELAY = [0, 1, 2, 3, 4].map(k => Array.from({ length: N }, (_, i) => {
  const a = ARMS[Math.min(k, 3)]; if (k === 4) return 0.3 * Math.abs(i - 38) / 38;
  if (!a.nts.includes(i)) return 0.2;
  const c = (a.first + a.last) / 2, h = Math.abs(a.last - a.first) / 2; return k === 3 ? 0.3 * Math.min(i, 75 - i) / 10 : 0.35 * Math.abs(i - c) / h;
}));
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); };


// What the camera looks at in each shape (the arm that has just folded), and where on the screen that point goes.
const middle = (S, ids) => ids.reduce((m, i) => m.add(S.p[i]), new THREE.Vector3()).divideScalar(ids.length), ALL = range(0, N - 1);
const AIM = SHAPES.map((S, k) => middle(S, k >= 1 && k <= 3 ? ARMS[k - 1].nts : ALL));
const view = (rows) => rows.map(([x, y, s, yaw, pitch], k) => ({ x, y, s, yaw, pitch, ax: AIM[k % 6].x, ay: AIM[k % 6].y, az: AIM[k % 6].z }));
// Wide: text on the left. Tall: text at the bottom. The last row is the opening.
const WIDE = view([[5, 0, 1.2, -0.35, 0.16], [5.2, 0.4, 2, 0.35, 0.12], [5.2, 0.2, 1.8, -0.25, 0.08], [5.2, 0.4, 1.95, 0.3, 0.12], [5, 0.1, 1.06, -0.3, 0.08], [4.9, 0.35, 1.2, -0.1, 0.05]]);
const TALL = view([[0, 3, 0.7, -0.35, 0.15], [0, 3.6, 0.95, 0.35, 0.12], [0, 3.6, 0.9, -0.25, 0.08], [0, 3.6, 0.95, 0.3, 0.12], [0, 3.5, 0.5, -0.35, 0.08], [0, 2.3, 0.62, 0.35, 0.05]]);
const OPEN = { wide: { ...WIDE[5], x: 4.3, y: 0.1, s: 1.62, yaw: -0.5, pitch: 0.22 }, tall: { ...TALL[5], x: 0.5, y: 2.5, s: 0.74, yaw: -0.5, pitch: 0.2 } };
export const NIGHT = '#06080d';

// Soft lights for the solid model to reflect: one large cool panel above, warm and cool strips at the sides.
function room(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#141a28');
  const panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(10, 3, 0, 8, 3, '#ffffff', 9); panel(1.6, 9, -9, 1, 2, '#cfe0ff', 7); panel(1.2, 9, 9, 2, -1, '#ffe2c4', 8); panel(9, 1.2, 0, -8, 4, '#5f7dff', 2); panel(2.5, 2.5, 5, 4, 9, '#ffffff', 3);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}
// The measuring grid behind the molecule. One small square is 10 angstrom.
function grid() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { step: { value: 10 * SC }, fade: { value: 15 }, power: { value: 1 } },
    vertexShader: 'varying vec2 p;varying float d;void main(){p=position.xy;vec4 q=modelViewMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: `uniform float step,fade,power;varying vec2 p;varying float d;
      float line(float s,float w){vec2 q=p/s,f=fwidth(q);vec2 g=abs(fract(q-.5)-.5)/f;return 1.-min(min(g.x,g.y)/w,1.);}
      void main(){float r=length(p)/fade,a=(line(step,1.1)*.13+line(step*5.,1.5)*.3)*smoothstep(1.,.15,r)*power;gl_FragColor=vec4(.82,.88,1.,a);}` });
  return new THREE.Mesh(new THREE.PlaneGeometry(60, 60), m);
}

export class Strand {
  constructor(canvas, { still = false, onHover } = {}) {
    this.canvas = canvas; this.still = still; this.onHover = onHover; this.p = 0; this.spin = 0; this.spinV = 0; this.tilt = 0; this.tiltV = 0; this.hot = -1; this.open = true; this.p = 5;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color(NIGHT); sc.environment = room(r); sc.environmentIntensity = 0.55; sc.fog = new THREE.Fog(NIGHT, 22, 40);
    this.cam = new THREE.PerspectiveCamera(26, 1, 1, 100); this.cam.position.z = 26;
    const key = this.key = new THREE.DirectionalLight('#fff4e6', 3.1); key.position.set(-7, 11, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 45 }); sc.add(key, key.target);
    const rim = new THREE.DirectionalLight('#7fa4ff', 1.5); rim.position.set(8, -3, -9); sc.add(rim);
    this.back = grid(); this.back.position.z = -9; sc.add(this.back); this.floor = grid(); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -6.4; this.floor.material.uniforms.power.value = 1.25; this.floor.material.uniforms.fade.value = 24; sc.add(this.floor);
    this.group = new THREE.Group(); sc.add(this.group);
    this.nts = Array.from({ length: N }, (_, i) => {
      const c = new THREE.Color(LETTER[T.seq[i]]), m = new THREE.Mesh(nucleotide(i, SC), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25, emissive: c, emissiveIntensity: 0 }));
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); return m;
    });
    this.tube = new Tube((N - 1) * SUB + 1, 12); const tm = this.tubeMesh = new THREE.Mesh(this.tube.geometry, new THREE.MeshPhysicalMaterial({ color: '#dfe6f5', roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 })); tm.castShadow = tm.receiveShadow = true; tm.frustumCulled = false; this.group.add(tm);
    this.phos = realP.map((_, i) => phosphorus(i, SC)); this.mid = realB;
    // light around each base
    const g = this.glow = new THREE.BufferGeometry(); this.gp = new Float32Array(N * 3); this.gc = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.gp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.gc, 3));
    this.glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { size: { value: 100 } }, vertexShader: 'attribute vec3 color;varying vec3 c;uniform float size;void main(){c=color;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=size/-q.z;}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.4);gl_FragColor=vec4(c*a,1.);}' });
    const pts = new THREE.Points(g, this.glowMat); pts.frustumCulled = false; this.group.add(pts);
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.rot = SHAPES[5].q.map(q => q.clone()); this.lit = new Float32Array(N); this.flash = new Float32Array(N);
    this.line = new Float32Array(N * 3); this.P = new Float32Array(this.tube.n * 3);
    for (let i = 0; i < N; i++) { const s = SHAPES[5]; this.pos.set([s.p[i].x * 1.5, s.p[i].y * 1.5, s.p[i].z * 1.5], i * 3); }   // it closes up as the page opens
    this.resize(); this.view = { ...OPEN[this.tall ? 'tall' : 'wide'] }; this.bind(); if (still) this.settle();
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, w < 700 ? 1.75 : 2) * (this.slow ? 0.7 : 1); this.r.setPixelRatio(dpr); this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.tall = w / h < 0.95; this.fit = this.tall ? Math.min(1, (w / h) / 0.5) : Math.min(1, Math.max(0.72, (w / h) / 1.75));
    if (!this.tall && h < 780) this.fit *= 0.93; if (this.tall && (h < 720 || w > 700)) this.fit *= 0.82; this.lift = this.tall && h < 720 ? 0.6 : 0;
    this.px = h * dpr; this.cam.updateProjectionMatrix();
  }
  solid(on) {                                                          // sticks, or every atom at its full size
    this.full ??= Array.from({ length: N }, (_, i) => nucleotide(i, SC, true)); this.thin ??= this.nts.map(m => m.geometry);
    this.nts.forEach((m, i) => { m.geometry = on ? this.full[i] : this.thin[i]; }); this.tubeMesh.visible = !on; this.isFull = on;
  }
  pick(e) {
    const b = this.canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - b.left, y = e.clientY - b.top; let best = -1, near = 34 * 34;
    for (let i = 0; i < N; i++) { v.fromArray(this.gp, i * 3).applyMatrix4(this.group.matrixWorld).project(this.cam); const dx = (v.x + 1) / 2 * b.width - x, dy = (1 - v.y) / 2 * b.height - y, d = dx * dx + dy * dy + v.z * 200; if (d < near) { near = d; best = i; } }
    return best;
  }
  show(i, from) { if (i === this.hot) return; this.hot = i; this.onHover?.(i, from); }
  where(i) { const v = new THREE.Vector3().fromArray(this.gp, i * 3).applyMatrix4(this.group.matrixWorld).project(this.cam); return [(v.x + 1) / 2 * this.canvas.clientWidth, (1 - v.y) / 2 * this.canvas.clientHeight]; }
  bind() {
    const c = this.canvas; let last = null, moved = 0;
    c.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; moved = 0; c.setPointerCapture(e.pointerId); c.classList.add('held'); });
    const up = (e) => { if (last && moved < 6 && e.pointerType !== 'mouse') this.show(this.pick(e), 'model'); last = null; c.classList.remove('held'); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { last = null; c.classList.remove('held'); this.show(-1, 'model'); });   // a finger that starts to scroll
    c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.show(-1, 'model'); });   // after a tap the label stays
    c.addEventListener('pointermove', e => {
      if (last) {
        moved += Math.abs(e.clientX - last[0]) + Math.abs(e.clientY - last[1]);
        this.spinV += (e.clientX - last[0]) * 0.035; if (e.pointerType === 'mouse') this.tiltV += (e.clientY - last[1]) * 0.02; last = [e.clientX, e.clientY]; this.touched = true; return;
      }
      if (e.pointerType === 'mouse') this.show(this.pick(e), 'model');
    });
  }
  step(i) { const p = Math.min(5, Math.max(0, this.p)), k = Math.min(4, Math.floor(p)); return [k, ease((p - k) * 1.35 - DELAY[k][i])]; }
  target(i, time, out) {
    const [k, f] = this.step(i); out.copy(SHAPES[k].p[i]).lerp(SHAPES[k + 1].p[i], f);
    if (!this.still) { const loose = 0.3 * Math.max(0.1, 1 - this.p / 4.2); out.x += loose * 0.6 * Math.sin(time * 0.5 + i * 0.21); out.y += loose * Math.sin(time * 0.62 + i * 0.17); out.z += loose * Math.cos(time * 0.45 + i * 0.19); }
  }
  // The opening shows the finished shape. The story starts again from the loose strand, behind the panel in between.
  opening(on, p) { if (on === this.open) return; this.open = on; this.p = on ? 5 : p; this.spin = this.spinV = this.tilt = 0; this.touched = false; this.settle(); }
  settle() { const a = new THREE.Vector3(); for (let i = 0; i < N; i++) { this.target(i, 0, a); this.pos.set(a.toArray(), i * 3); } this.vel.fill(0); this.snap = true; }
  frame(time, dt) {
    dt = Math.min(dt, 1 / 24); const a = new THREE.Vector3(), b = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), c = new THREE.Color(), { pos, vel } = this;
    if (this.still) this.settle(); else {
      const h = dt / 2;
      for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) {
        this.target(i, time, a); const t = [a.x, a.y, a.z];
        for (let k = 0; k < 3; k++) { const o = i * 3 + k, l = i ? pos[o - 3] : pos[o], r = i < N - 1 ? pos[o + 3] : pos[o], bend = i && i < N - 1 ? (l + r) / 2 - pos[o] : 0; vel[o] += (30 * (t[k] - pos[o]) + 6 * bend - 7.6 * vel[o]) * h; pos[o] += vel[o] * h; }
      }
    }
    const pulse = this.still ? -99 : (time * 15) % (N + 34) - 8, pair = this.hot >= 0 ? PAIR[this.hot] : -1;
    for (let i = 0; i < N; i++) {
      const [k, f] = this.step(i), m = this.nts[i]; q.copy(SHAPES[k].q[i]).slerp(SHAPES[k + 1].q[i], f); this.rot[i].slerp(q, this.snap ? 1 : 1 - Math.exp(-dt * 8));
      a.fromArray(pos, i * 3); m.matrix.compose(a, this.rot[i], one); m.matrixWorldNeedsUpdate = true;
      const base = LIT[k][i] + (LIT[k + 1][i] - LIT[k][i]) * f, run = Math.exp(-((i - pulse) ** 2) / 7) * 0.8, hot = i === this.hot ? 2.1 : i === pair ? 1.2 : 0;
      this.lit[i] += (base + hot - this.lit[i]) * (this.snap ? 1 : 1 - Math.exp(-dt * 9)); const on = this.lit[i] + run * (0.35 + base);
      m.material.emissiveIntensity = on * 0.34; const dim = 0.3 + 0.7 * Math.min(1, on * 2.2); m.material.color.setScalar(dim);
      b.copy(this.mid[i]).multiplyScalar(1.15).applyQuaternion(this.rot[i]).add(a); b.toArray(this.gp, i * 3);
      c.set(LETTER[T.seq[i]]).multiplyScalar(0.16 * on * (hot ? 1.7 : 1)); c.toArray(this.gc, i * 3);
      const p = this.phos[i]; if (p) b.copy(p).applyQuaternion(this.rot[i]).add(a); else b.copy(a); b.lerp(a, 0.35).toArray(this.line, i * 3);
    }
    this.glow.attributes.position.needsUpdate = this.glow.attributes.color.needsUpdate = true;
    this.tube.update(smooth(this.line, N, SUB, this.P), 1.05 * SC);
    // camera
    const L = this.tall ? TALL : WIDE, p = Math.min(5, Math.max(0, this.p)), k = Math.min(4, Math.floor(p)), f = ease(p - k), v = this.view, A = this.open ? OPEN[this.tall ? 'tall' : 'wide'] : L[k], Z = this.open ? A : L[k + 1], go = this.snap ? 1 : 1 - Math.exp(-dt * 4); this.snap = false;
    for (const key of Object.keys(v)) v[key] += (A[key] + (Z[key] - A[key]) * f - v[key]) * go;
    this.spin += this.spinV * dt * 4; this.tilt += this.tiltV * dt * 4; this.spinV *= Math.exp(-dt * 5); this.tiltV *= Math.exp(-dt * 5);
    if (!this.still && p > 4.5 && !this.touched) this.spin += dt * (this.open ? 0.1 : 0.22); if (p < 3.6) this.spin -= Math.sin(this.spin) * dt * 0.7;
    this.tilt = Math.max(-0.9, Math.min(0.9, this.tilt * Math.exp(-dt * 0.25)));
    const z = v.s * this.fit, x = v.x * (this.tall ? this.fit : 1), y = v.y + this.lift;
    this.glowMat.uniforms.size.value = this.px * 3.1 * z; this.group.scale.setScalar(z); this.group.rotation.set(v.pitch + this.tilt, v.yaw + this.spin, 0);
    a.set(v.ax, v.ay, v.az).multiplyScalar(-z).applyEuler(this.group.rotation); this.group.position.set(x + a.x, y + a.y, a.z * 0.6); this.group.updateMatrixWorld();
    const sway = (v.yaw + this.spin) * 0.06; this.back.position.x = x * 0.5; this.back.rotation.y = Math.sin(sway); this.floor.rotation.z = sway; this.floor.position.x = x * 0.6;
    this.r.render(this.scene, this.cam);
    if (!this.still && !this.slow) { this.avg = (this.avg ?? 0.016) * 0.97 + dt * 0.03; this.seen = (this.seen || 0) + 1; if (this.seen > 150 && this.avg > 0.034) { this.slow = true; this.resize(); } }   // a slow graphics chip gets fewer pixels
  }
}
