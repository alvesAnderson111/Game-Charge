// Pedra e ferro a flor da terra. Cada pedaco some quando a jazida diminui, dos de cima para os da beira.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, juntar, sorte } from './geometria.js';

const MAX = 400, PEDACOS = 11;
const COR = { pedra: ['#9aa39a', '#7d8885', '#b4baa8', '#8f9a84'], ferro: ['#8c4a2c', '#6e3524', '#b0623a', '#55433c'] };

export function criarJazidas(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), cor = new THREE.Color();
  const lasca = juntar([peca(new THREE.DodecahedronGeometry(0.2, 0).scale(1, 0.85, 0.9), '#ffffff', 0, 0.1, 0), peca(new THREE.TetrahedronGeometry(0.12, 0), '#dfe3da', 0.13, 0.05, 0.1)]);
  // o ferro do brejo aflora numa poca de lama vermelha
  const poca = juntar([peca(new THREE.CylinderGeometry(0.62, 0.7, 0.03, 9), '#7a3f26', 0, 0.01, 0), peca(new THREE.CylinderGeometry(0.4, 0.4, 0.012, 8), '#a8522c', 0.12, 0.03, 0.08), peca(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 7), '#d07a3e', -0.2, 0.034, -0.18)]);
  const cascalho = juntar(Array.from({ length: 12 }, (_, i) => peca(new THREE.TetrahedronGeometry(0.045 + sorte(i, 2) * 0.04, 0), i % 3 ? '#8f9a84' : '#b4baa8', Math.cos(i * 2.4) * (0.35 + sorte(i, 3) * 0.4), 0.02, Math.sin(i * 2.4) * (0.35 + sorte(i, 3) * 0.4), i)));
  const malha = (g, max) => { const m = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve: 0.9 }), max); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m); return m; };
  const mLasca = malha(lasca, MAX), mPoca = malha(poca, 40), mCascalho = malha(cascalho, 40); mLasca.setColorAt(0, cor);
  const meio = (v) => (Number.isInteger(v) ? v + 0.5 : v);
  let marca = '', lista = [], solidos = [];
  return {
    grupo,
    /** Por onde ninguem passa. */
    get solidos() { return solidos; },
    atualizar(mundo) {
      const nova = (mundo.jazidas || []).map((j) => `${j.id},${j.x},${j.y},${j.tipo},${Math.ceil(j.resta / (j.total || 1) * PEDACOS)}`).join(';'); if (nova === marca) return; marca = nova;
      lista = (mundo.jazidas || []).filter((j) => j.resta > 0).map((j) => ({ ...j, x: meio(j.x), y: meio(j.y) }));
      solidos = lista.map((j) => ({ x: j.x, y: j.y, l: 0.42, p: 0.42 })); mLasca.count = mPoca.count = mCascalho.count = 0;
      const por = (m, x, y, sobe, giro, e) => { o.position.set(x - N / 2, terreno.altura(x, y) + sobe, y - N / 2); o.rotation.set(0, giro, 0); o.scale.set(e, e, e); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); };
      for (const j of lista) {
        const pedra = j.tipo !== 'ferro', chao = pedra ? mCascalho : mPoca; if (chao.count < 40) por(chao, j.x, j.y, 0, sorte(j.id, 1) * 6, 1);
        for (let i = 0; i < Math.ceil(Math.min(1, j.resta / (j.total || 1)) * PEDACOS) && mLasca.count < MAX; i++) {
          // um grande no meio, sete em volta e tres em cima, que saem primeiro
          const s = sorte(j.id * 17 + i, 5), g = i * 0.9 + s, topo = i > 7, r = i === 0 ? 0 : topo ? 0.14 : 0.34 + s * 0.08, e = (i === 0 ? 1.75 : topo ? 1.1 : 0.85 + s * 0.45) * (pedra ? 1 : 0.78);
          por(mLasca, j.x + Math.cos(g * (topo ? 2.3 : 1)) * r, j.y + Math.sin(g * (topo ? 2.3 : 1)) * r, topo ? (pedra ? 0.27 : 0.2) : -0.03, s * 6, e);
          mLasca.setColorAt(mLasca.count - 1, cor.set(COR[pedra ? 'pedra' : 'ferro'][Math.floor(sorte(i, j.id + 3) * 4)]));
        }
      }
      for (const m of [mLasca, mPoca, mCascalho]) m.instanceMatrix.needsUpdate = true; mLasca.instanceColor.needsUpdate = true;
    },
    perto(x, y, raio = 4) { let m = null, d = raio; for (const j of lista) { const k = Math.hypot(j.x - x, j.y - y); if (k < d) { d = k; m = j; } } return m; },
  };
}
