// One nucleotide as a solid model built from its real atoms: rounded sticks, filled rings, and a space-filling version.
import * as THREE from './three/three.module.min.js';
import ATOMS from './trna-atoms.js';
import T from './trna-data.js';
export const LETTER = { A: '#ffb52e', C: '#3fb6ff', G: '#4fe0a0', U: '#ff6a78' };
const VDW = [1.7, 1.55, 1.52, 1.8], SUGAR = '#c9d2e6', PHOS = ['#aab6d4', '#aab6d4', '#e9edf7', '#ffffff'];

const ball = new THREE.SphereGeometry(1, 14, 10), rod = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  add(g, M, col) {
    const at = this.p.length / 3, P = g.attributes.position, Q = g.attributes.normal, v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(M);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(M); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Q, k).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(col.r, col.g, col.b);
    }
    for (const k of g.index.array) this.i.push(at + k);
  }
  plate(pts, th, col) {                                              // a filled ring
    const c = pts.reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(pts.length), n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
    for (const s of [1, -1]) {
      const at = this.p.length / 3, all = [c, ...pts];
      for (const q of all) { const w = q.clone().addScaledVector(n, s * th); this.p.push(w.x, w.y, w.z); this.n.push(n.x * s, n.y * s, n.z * s); this.c.push(col.r, col.g, col.b); }
      for (let k = 0; k < pts.length; k++) { const a = at + 1 + k, b = at + 1 + (k + 1) % pts.length; s > 0 ? this.i.push(at, a, b) : this.i.push(at, b, a); }
    }
  }
  done() {
    const g = new THREE.BufferGeometry(); const f = (n, a) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), 3));
    f('position', this.p); f('normal', this.n); f('color', this.c); g.setIndex(this.i); return g;
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function nucleotide(i, scale, full) {
  const [at, bonds, six, five, sug] = ATOMS[i], n = at.length / 5, b = new Build(), base = new THREE.Color(LETTER[T.seq[i]]), soft = base.clone().lerp(new THREE.Color('#fff'), 0.45);
  const P = [], col = [], kind = [];
  for (let k = 0; k < n; k++) {
    P.push(new THREE.Vector3(at[k * 5], at[k * 5 + 1], at[k * 5 + 2]).multiplyScalar(scale / 100)); kind.push(at[k * 5 + 4]);
    const el = at[k * 5 + 3]; col.push(kind[k] === 2 ? (el === 0 ? base : soft) : new THREE.Color(kind[k] === 1 ? (el === 2 ? '#e9edf7' : SUGAR) : PHOS[el]));
  }
  const put = (g, p, r, c) => b.add(g, M.compose(p, Q.identity(), S.setScalar(r)), c);
  if (full) { for (let k = 0; k < n; k++) put(ball, P[k], VDW[at[k * 5 + 3]] * scale, col[k]); return b.done(); }
  const R = [0.2, 0.2, 0.3];
  for (let k = 0; k < n; k++) put(ball, P[k], (kind[k] === 2 ? 0.36 : 0.26) * scale, col[k]);
  for (let k = 0; k < bonds.length; k += 2) {
    const a = P[bonds[k]], c = P[bonds[k + 1]], d = c.clone().sub(a), l = d.length(); d.divideScalar(l); const q = new THREE.Quaternion().setFromUnitVectors(UP, d), r = R[Math.min(kind[bonds[k]], kind[bonds[k + 1]])] * scale;
    for (const [w, s] of [[0.25, bonds[k]], [0.75, bonds[k + 1]]]) b.add(rod, M.compose(a.clone().lerp(c, w), q, S.set(r, l / 2, r)), col[s]);
  }
  const deep = base.clone().multiplyScalar(0.8); b.plate(six.map(k => P[k]), 0.1 * scale, deep); if (five.length) b.plate(five.map(k => P[k]), 0.1 * scale, deep);
  b.plate(sug.map(k => P[k]), 0.08 * scale, new THREE.Color('#9aa6c4'));
  return b.done();
}
export const phosphorus = (i, scale) => { const [at, , , , , p] = ATOMS[i]; return p < 0 ? null : new THREE.Vector3(at[p * 5], at[p * 5 + 1], at[p * 5 + 2]).multiplyScalar(scale / 100); };

// A round tube whose centre line can change every frame.
export class Tube {
  constructor(samples, sides = 12) {
    this.n = samples; this.k = sides; const v = samples * sides, idx = [];
    this.pos = new Float32Array(v * 3); this.nor = new Float32Array(v * 3);
    for (let i = 0; i < samples - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, b, b + sides, a + sides); }
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  }
  update(P, r) {
    const { n, k, pos, nor } = this; let ux = 0, uy = 1, uz = 0.01;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, c = i * 3;
      let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const d = ux * tx + uy * ty + uz * tz; ux -= d * tx; uy -= d * ty; uz -= d * tz; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
      const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux, e = Math.min(i, n - 1 - i), w = r * Math.sqrt(Math.min(1, (e + 0.05) / 3));
      for (let j = 0; j < k; j++) {
        const t = j / k * Math.PI * 2, co = Math.cos(t), si = Math.sin(t), o = (i * k + j) * 3, x = ux * co + wx * si, y = uy * co + wy * si, z = uz * co + wz * si;
        nor[o] = x; nor[o + 1] = y; nor[o + 2] = z; pos[o] = P[c] + x * w; pos[o + 1] = P[c + 1] + y * w; pos[o + 2] = P[c + 2] + z * w;
      }
    }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.attributes.normal.needsUpdate = true;
  }
}
