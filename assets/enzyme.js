// The enzyme with its six changed positions. Distances come from the crystal structure (PDB 2JIE).
import * as THREE from './three/three.module.min.js';
import { Ribbon, studio, smooth } from './ribbon.js';
import D from './enzyme-data.js';
const words = {
  H119M: ['Histidine 119 became methionine.', 'near', 'Histidine can form hydrogen bonds. Methionine is oily and can’t.'],
  E406Q: ['Glutamate 406 became glutamine.', 'near', 'The two have almost the same shape, but glutamine has lost the negative charge.'],
  N293S: ['Asparagine 293 became serine.', 'near', 'Serine is smaller, so it can’t reach as far.'],
  A145C: ['Alanine 145 became cysteine.', 'far', 'Cysteine is only a little larger. It adds one sulfur atom.'],
  I244Q: ['Isoleucine 244 became glutamine.', 'far', 'This swaps an oily side chain for one that prefers water.'],
  Y333F: ['Tyrosine 333 became phenylalanine.', 'far', 'The two differ by a single oxygen atom.']
};
const meaning = { near: 'This one touches the active site, where the chemistry happens. Changes here badly hurt how well the enzyme works, as you might expect.', far: 'This one sits far from the active site. Changes out here were easier for the enzyme to take, and some changed how stable it is. Comparing predictions with measurements showed where the computer model works and where it doesn’t.' };
export function enzymeFigure(loop, still) {
  const c = document.querySelector('#bgl'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.1;
  const scene = new THREE.Scene(); scene.environment = studio(r); const cam = new THREE.PerspectiveCamera(24, 1, 1, 300), g = new THREE.Group(); scene.add(g);
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-5, 8, 9); scene.add(key);
  const n = D.ca.length / 3, S = 5, m = (n - 1) * S + 1, nor = D.o.slice(), k = 0.1, pos = D.ca.map(v => v * k);
  for (let i = 1; i < n; i++) { const a = i * 3, b = a - 3; if (nor[a] * nor[b] + nor[a + 1] * nor[b + 1] + nor[a + 2] * nor[b + 2] < 0) for (let j = 0; j < 3; j++) nor[a + j] *= -1; }
  for (let pass = 0; pass < 2; pass++) { const q = nor.slice(); for (let i = 1; i < n - 1; i++) for (let j = 0; j < 3; j++) nor[i * 3 + j] = (q[i * 3 + j - 3] + 2 * q[i * 3 + j] + q[i * 3 + j + 3]) / 4; }
  const w = Array.from({ length: m }, (_, i) => D.ss[Math.round(i / S)] === '0' ? 0.035 : 0.13), ws = w.map((_, i) => { let s = 0, t = 0; for (let j = -4; j <= 4; j++) if (w[i + j]) { s += w[i + j]; t++; } return s / t; });
  const rib = new Ribbon(m, { front: '#5f78ff', back: '#5f78ff', edge: null, thickness: 0.045 }); rib.material.sheenColor.set('#cdd6ff'); rib.update(smooth(pos, n, S, new Float32Array(m * 3)), smooth(nor, n, S, new Float32Array(m * 3)), i => ws[i]); g.add(rib.mesh);
  const ball = (p, s, col) => { const b = new THREE.Mesh(new THREE.SphereGeometry(s, 28, 20), new THREE.MeshPhysicalMaterial({ color: col, roughness: .3, clearcoat: .6 })); b.position.set(...p); g.add(b); return b; };
  const sugar = new THREE.Vector3(); D.lig.forEach(p => { const q = p.map(v => v * k); ball(q, .085, '#e0409f'); sugar.add(new THREE.Vector3(...q)); }); sugar.divideScalar(D.lig.length);
  const spots = D.mut.map(q => ball(pos.slice(q.i * 3, q.i * 3 + 3), .15, '#ffc83a')), line = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 8), new THREE.MeshBasicMaterial({ color: '#e0409f' })); g.add(line);
  const box = document.querySelector('.muts'), read = document.querySelector('.mut-read'), goal = new THREE.Quaternion(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); let cur = 0, free = 0, held = null, v = [0, 0];
  const pick = (i) => {
    cur = i; free = 0; const q = D.mut[i], [t, side, why] = words[q.id]; box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.textContent === q.id));
    read.innerHTML = `<h3>${t}</h3><p>${why} In the original enzyme this spot is ${q.d.toFixed(1)} Å from the sugar in the active site, atom to atom.</p><p>${meaning[side]}</p>`;
    const p = spots[i].position, d = sugar.clone().sub(p), dir = p.clone().sub(d.clone().normalize().multiplyScalar(p.dot(d) / d.length())).normalize(), M = new THREE.Matrix4(), X = d.clone().addScaledVector(dir, -d.dot(dir)).normalize(); M.makeBasis(X, dir.clone().cross(X), dir).transpose(); goal.setFromRotationMatrix(M);
    line.position.copy(p).add(sugar).multiplyScalar(.5); line.scale.y = d.length(); line.quaternion.setFromUnitVectors(up, d.normalize()); spots.forEach((s, j) => { s.scale.setScalar(j === i ? 1.7 : 1); s.material.color.set(j === i ? '#ff6b76' : '#ffc83a'); });
  };
  [...box.children].forEach(b => { b.onclick = () => pick(D.mut.findIndex(q => q.id === b.textContent)); });
  const size = () => { const W = c.clientWidth, H = c.clientHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false); cam.aspect = W / H; cam.position.z = 15.5 / Math.min(1, W / H); cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  c.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); free = 1; }); c.addEventListener('pointerup', () => held = null); c.addEventListener('pointercancel', () => held = null); c.addEventListener('pointermove', e => { if (!held) return; v = [(e.clientX - held[0]) * .008, (e.clientY - held[1]) * .008]; held = [e.clientX, e.clientY]; });
  pick(0); g.quaternion.copy(goal);
  loop(c, (t, dt) => { if (free) { turn.setFromEuler(new THREE.Euler(v[1], v[0], 0)); g.quaternion.premultiply(turn); v = v.map(q => q * .92); } else { g.quaternion.slerp(goal, still ? 1 : 1 - Math.exp(-dt * 3.5)); } g.position.y = 0; r.render(scene, cam); });
}
