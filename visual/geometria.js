// Pecas simples com cor por vertice, juntadas em uma so malha.
import * as THREE from './lib/three.module.js';

export function peca(geo, cor, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export const caixa = (l, a, p, cor, x = 0, y = 0, z = 0, ...r) => peca(new THREE.BoxGeometry(l, a, p), cor, x, y + a / 2, z, ...r);

/** Telhado de duas aguas; cumeeira no eixo x. */
export function telhado(l, p, a, esp, cor, corLado, y) {
  const h = p / 2, inc = Math.atan2(a, h), c = Math.hypot(a, h);
  const s = new THREE.Shape([new THREE.Vector2(-h, 0), new THREE.Vector2(h, 0), new THREE.Vector2(0, a)]);
  const miolo = new THREE.ExtrudeGeometry(s, { depth: l * 0.92, bevelEnabled: false }); miolo.translate(0, 0, -l * 0.46);
  return [peca(miolo, corLado, 0, y, 0, Math.PI / 2),
    ...[1, -1].map((d) => peca(new THREE.BoxGeometry(l, esp, c * 1.12), cor, 0, y + a / 2 + esp * 0.45, d * h / 2 * 1.06, 0, d * inc))];
}
export function juntar(pecas) {
  const g = new THREE.BufferGeometry();
  for (const n of ['position', 'normal', 'color']) {
    const t = pecas.reduce((s, p) => s + p.attributes[n].array.length, 0), a = new Float32Array(t); let o = 0;
    for (const p of pecas) { a.set(p.attributes[n].array, o); o += p.attributes[n].array.length; }
    g.setAttribute(n, new THREE.BufferAttribute(a, 3));
  }
  return g;
}
/** Aleatorio fixo por celula, para o mundo nao mudar a cada visita. */
export function sorte(a, b = 0) {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
