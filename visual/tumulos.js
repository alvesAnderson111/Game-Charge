// Os tumulos do cemiterio: uma pedra para cada pessoa, com o monte de terra a frente. Terra nova e flores no
// primeiro ano; depois o capim cobre.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

const MAX = 1200, RUNA = '#a8412f', P = '#a4aba0', P2 = '#8a948c', P3 = '#b9bdac';
/** Riscos de runa na face da pedra, que olha para +z. */
const runas = (y0, n, z, l = 0.05) => Array.from({ length: n }, (_, i) => [caixa(0.014, 0.045, 0.012, RUNA, (i % 2 ? 1 : -1) * l * 0.5, y0 + i * 0.05, z), caixa(l * 0.8, 0.012, 0.012, RUNA, 0, y0 + 0.02 + i * 0.05, z, 0, 0, i % 2 ? 0.6 : -0.6)]).flat();
const PEDRAS = [
  // pedra runica de topo arredondado
  () => [caixa(0.24, 0.3, 0.085, P, 0, -0.03, 0), peca(new THREE.CylinderGeometry(0.12, 0.12, 0.085, 10), P, 0, 0.27, 0, 0, Math.PI / 2), caixa(0.17, 0.014, 0.012, RUNA, 0, 0.27, 0.046), ...runas(0.07, 3, 0.046)],
  // laje alta e bruta, um pouco tombada
  () => [peca(new THREE.CylinderGeometry(0.07, 0.13, 0.46, 5).scale(1, 1, 0.5), P2, 0, 0.2, 0, 0.3, 0, 0.1), ...runas(0.08, 3, 0.062, 0.04)],
  // estela com a cabeca mais larga, como as de Gotland
  () => [caixa(0.18, 0.24, 0.08, P3, 0, -0.03, 0), peca(new THREE.CylinderGeometry(0.135, 0.105, 0.14, 9).scale(1, 1, 0.4), P3, 0, 0.27, 0), peca(new THREE.TorusGeometry(0.05, 0.012, 4, 8), RUNA, 0, 0.27, 0.055), ...runas(0.05, 2, 0.044)],
];

export function criarTumulos(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D();
  const malha = (g, vento = false) => { const m = new THREE.InstancedMesh(juntar(g), materialNeve({ vertexColors: true }, { neve: 0.85, vento }), MAX); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m); return m; };
  const monte = (cor, c2) => [peca(new THREE.SphereGeometry(0.2, 8, 4, 0, 6.283, 0, 1.571).scale(0.85, 0.42, 1.25), cor, 0, -0.01, 0.3), ...[[-0.17, 0.18], [0.17, 0.2], [-0.18, 0.42], [0.17, 0.44], [0, 0.57]].map(([x, z], i) => peca(new THREE.DodecahedronGeometry(0.04, 0), i % 2 ? P2 : c2, x, 0.02, z))];
  const pedras = PEDRAS.map((f) => malha(f())), relva = malha(monte('#7d9a48', P3)), terra = malha(monte('#6d4a2e', P3));
  const flores = malha([0, 1, 2, 3, 4].flatMap((i) => { const x = (i - 2) * 0.05, z = 0.13 + (i % 2) * 0.05; return [caixa(0.016, 0.1, 0.016, '#6c9c3c', x, 0.03, z), caixa(0.045, 0.04, 0.045, ['#ffffff', '#f6c945', '#d873c9', '#e8564a', '#8fb0f0'][i], x, 0.12, z)]; }), true);
  let marca = '', lista = [], solidos = [], donos = PEDRAS.map(() => []);
  return {
    grupo,
    get solidos() { return solidos; },
    atualizar(mundo) {
      const locais = mundo.construcoes.filter((b) => b.tipo === 'cemiterio' && b.tumulos?.length);
      const nova = locais.map((b) => `${b.id},${b.rotacao},${b.tumulos.map((t) => `${t.id}:${t.x},${t.y}`)}`).join(';') + mundo.ano; if (nova === marca) return; marca = nova;
      lista = locais.flatMap((b) => b.tumulos.map((t) => ({ ...t, giro: -(b.rotacao || 0) * Math.PI / 2 }))); solidos = lista.map((t) => ({ x: t.x, y: t.y, l: 0.15, p: 0.15 }));
      donos = PEDRAS.map(() => []); for (const m of [...pedras, relva, terra, flores]) m.count = 0;
      for (const t of lista) {
        const k = Math.floor(sorte(t.id, 81) * 3), por = (m, giro, e = 1) => { if (m.count >= MAX) return; o.position.set(t.x - N / 2, terreno.altura(t.x, t.y), t.y - N / 2); o.rotation.set(0, giro, 0); o.scale.setScalar(e); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); };
        por(pedras[k], t.giro + (sorte(t.id, 82) - 0.5) * 0.16, 0.95 + sorte(t.id, 83) * 0.2); donos[k].push(t.id);
        const novo = mundo.ano - t.ano < 1; por(novo ? terra : relva, t.giro); if (novo || sorte(t.id, mundo.ano) < 0.3) por(flores, t.giro);
      }
      for (const m of [...pedras, relva, terra, flores]) { m.instanceMatrix.needsUpdate = true; m.boundingSphere = null; }
    },
    perto(x, y, raio = 2) { let m = null, d = raio; for (const t of lista) { const k = Math.hypot(t.x - x, t.y - y); if (k < d) { d = k; m = t; } } return m; },
    /** De quem e a pedra atingida pelo raio: { id, distancia }, ou null. */
    em(raio) {
      let r = null; pedras.forEach((m, k) => { if (!m.count) return; const h = raio.intersectObject(m, false)[0]; if (h && (!r || h.distance < r.distancia)) r = { id: donos[k][h.instanceId], distancia: h.distance }; }); return r;
    },
  };
}
