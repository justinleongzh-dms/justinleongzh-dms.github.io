// The satin ribbon used for both 3D drawings (the strand and the enzyme).
import * as THREE from './three/three.module.min.js';

// A small photo studio: big soft lights around the ribbon, so satin has something to reflect.
export function studio(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0xb9b4d8).multiplyScalar(0.42);
  const panel = (w, h, x, y, z, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(9, 2.4, 0, 8, 3, 0xffffff, 13);
  panel(2.2, 10, -9, 1, 3, 0xfff1d6, 7);
  panel(2.2, 10, 9, 2, 1, 0xdfe6ff, 5);
  panel(12, 2, 0, -8, 4, 0xffc9b0, 1.6);
  panel(3, 3, 4, 3, 10, 0xffffff, 3);
  const g = new THREE.PMREMGenerator(renderer);
  const env = g.fromScene(s, 0.03).texture;
  g.dispose();
  return env;
}

// Weave along the ribbon and a darker stitched edge, like a graduation stole.
function weave(edge) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 64; i++) {
    x.fillStyle = `rgba(90,50,10,${0.03 + 0.06 * Math.random()})`;
    x.fillRect(0, i, 128, 1);
  }
  if (edge) {
    x.fillStyle = edge; x.fillRect(0, 0, 9, 64); x.fillRect(119, 0, 9, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const ACROSS = 6;                       // vertices across each face
const RING = ACROSS * 2;

export class Ribbon {
  constructor(samples, { front = '#f0727c', back = '#ffc83a', edge = 'rgba(120,40,20,.28)', thickness = 0.05 } = {}) {
    this.n = samples; this.th = thickness;
    const v = samples * RING;
    this.pos = new Float32Array(v * 3); this.nor = new Float32Array(v * 3); this.col = new Float32Array(v * 3);
    const uv = new Float32Array(v * 2), idx = [];
    for (let i = 0; i < samples; i++) for (let j = 0; j < RING; j++) {
      const k = i * RING + j, f = j < ACROSS ? j / (ACROSS - 1) : 1 - (j - ACROSS) / (ACROSS - 1);
      uv[k * 2] = f; uv[k * 2 + 1] = i * 0.12;
      if (i < samples - 1) {
        const a = k, b = i * RING + (j + 1) % RING, c = a + RING, d = b + RING;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = this.geometry = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.material = new THREE.MeshPhysicalMaterial({
      vertexColors: true, map: weave(edge), side: THREE.DoubleSide,
      roughness: 0.3, metalness: 0.05, anisotropy: 0.8, anisotropyRotation: Math.PI / 2,
      sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffe6b8'), envMapIntensity: 1.15
    });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false;
    this.paint(() => [front, back]);
  }
  paint(fn) {
    const a = new THREE.Color(), b = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      const [f, k] = fn(i / (this.n - 1), i); a.set(f); b.set(k);
      for (let j = 0; j < RING; j++) { const c = j < ACROSS ? a : b, o = (i * RING + j) * 3; this.col[o] = c.r; this.col[o + 1] = c.g; this.col[o + 2] = c.b; }
    }
    this.geometry.attributes.color.needsUpdate = true;
  }
  // P: centre line, N: which way the flat face looks, width(i): half width. All in plain arrays.
  update(P, N, width) {
    const { pos, nor, n, th } = this;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, c = i * 3;
      let tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2];
      let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let nx = N[c], ny = N[c + 1], nz = N[c + 2];
      const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz;
      l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const wx = ty * nz - tz * ny, wy = tz * nx - tx * nz, wz = tx * ny - ty * nx;
      const w = width(i);
      for (let j = 0; j < RING; j++) {
        const frontSide = j < ACROSS, f = frontSide ? j / (ACROSS - 1) : 1 - (j - ACROSS) / (ACROSS - 1);
        const s = f * 2 - 1, side = frontSide ? 1 : -1;
        const cup = 0.1 * w * s * s;                         // a very slight cup across the width
        const h = side * th * 0.5 - cup, o = (i * RING + j) * 3;
        pos[o] = P[c] + wx * s * w + nx * h; pos[o + 1] = P[c + 1] + wy * s * w + ny * h; pos[o + 2] = P[c + 2] + wz * s * w + nz * h;
        const b2 = 0.34 * s;
        nor[o] = side * (nx + wx * b2); nor[o + 1] = side * (ny + wy * b2); nor[o + 2] = side * (nz + wz * b2);
      }
    }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.attributes.normal.needsUpdate = true;
  }
}

// Smooth curve through points (Catmull-Rom), s samples per step, plain arrays in and out.
export function smooth(src, n, s, out) {
  for (let i = 0; i < n - 1; i++) {
    const a = Math.max(0, i - 1) * 3, b = i * 3, c = (i + 1) * 3, d = Math.min(n - 1, i + 2) * 3;
    for (let j = 0; j < s; j++) {
      const t = j / s, t2 = t * t, t3 = t2 * t, o = (i * s + j) * 3;
      const q0 = -0.5 * t3 + t2 - 0.5 * t, q1 = 1.5 * t3 - 2.5 * t2 + 1, q2 = -1.5 * t3 + 2 * t2 + 0.5 * t, q3 = 0.5 * t3 - 0.5 * t2;
      for (let k = 0; k < 3; k++) out[o + k] = src[a + k] * q0 + src[b + k] * q1 + src[c + k] * q2 + src[d + k] * q3;
    }
  }
  const e = (n - 1) * s * 3, l = (n - 1) * 3;
  out[e] = src[l]; out[e + 1] = src[l + 1]; out[e + 2] = src[l + 2];
  return out;
}
