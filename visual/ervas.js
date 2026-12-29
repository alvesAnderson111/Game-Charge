// Ervas de cura que nascem pelo vale. Cada especie tem folha e flor proprias; o canteiro
// encolhe quando alguem colhe e volta a encher conforme a simulacao diz.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

const MAX = 1200, PES = 9;
export const NOME_DA_ERVA = { 'mil-folhas': 'mil-folhas', angelica: 'angélica', tanchagem: 'tanchagem', camomila: 'camomila', hiperico: 'hipérico' };
const folha = (cor, a, g, l, cai, y = 0) => peca(new THREE.ConeGeometry(l, a, 3).scale(1, 1, 0.45).translate(0, a / 2, 0).rotateX(cai).rotateY(g), cor, 0, y, 0);
const roda = (n, f) => Array.from({ length: n }, (_, i) => f(i, i * 6.283 / n)).flat();
const haste = (cor, a, x = 0, z = 0, l = 0.022) => caixa(l, a, l, cor, x, 0, z);
const FORMAS = {
  // buques brancos e chatos sobre folhas finas
  'mil-folhas': () => [...roda(5, (i, g) => folha('#7f9f6a', 0.17, g, 0.022, 0.7)), ...roda(3, (i, g) => { const x = Math.cos(g) * 0.06, z = Math.sin(g) * 0.06, a = 0.24 + i * 0.03; return [haste('#7f9f6a', a, x, z), peca(new THREE.CylinderGeometry(0.075, 0.03, 0.04, 6), i ? '#fbf7ea' : '#f3d9e2', x, a + 0.02, z)]; })],
  // alta, com bolas verde-claras na ponta
  angelica: () => [...roda(5, (i, g) => folha('#4f8f45', 0.26, g, 0.06, 0.95)), haste('#8a5f7a', 0.46, 0, 0, 0.035), peca(new THREE.IcosahedronGeometry(0.095, 0), '#dceba0', 0, 0.51, 0), ...roda(3, (i, g) => [peca(new THREE.IcosahedronGeometry(0.06, 0), '#c5dd84', Math.cos(g) * 0.13, 0.38 + i * 0.03, Math.sin(g) * 0.13), peca(new THREE.BoxGeometry(0.018, 0.16, 0.018), '#8a5f7a', Math.cos(g) * 0.065, 0.32 + i * 0.03, Math.sin(g) * 0.065, -g, 0, -0.9)])],
  // roseta rente ao chao e espigas finas
  tanchagem: () => [...roda(7, (i, g) => folha(i % 2 ? '#5fa04a' : '#79b858', 0.2, g, 0.055, 1.15)), ...roda(3, (i, g) => { const x = Math.cos(g + 0.5) * 0.045, z = Math.sin(g + 0.5) * 0.045, a = 0.2 + i * 0.03; return [haste('#8fae5a', a, x, z, 0.016), caixa(0.034, 0.1, 0.034, '#8a6238', x, a, z)]; })],
  // flores de petala branca e miolo amarelo
  camomila: () => [...roda(5, (i, g) => folha('#86b84e', 0.15, g, 0.024, 0.6)), ...roda(4, (i, g) => { const x = Math.cos(g + 0.3) * 0.085, z = Math.sin(g + 0.3) * 0.085, a = 0.16 + (i % 2) * 0.05; return [haste('#86b84e', a, x, z, 0.018), caixa(0.1, 0.02, 0.1, '#ffffff', x, a, z, g), caixa(0.05, 0.045, 0.05, '#f6c12e', x, a + 0.005, z)]; })],
  // moita com muitas flores amarelas miudas
  hiperico: () => [...roda(6, (i, g) => folha(i % 2 ? '#3f8a4a' : '#5a9f4c', 0.27, g, 0.045, 0.42)), ...roda(7, (i, g) => caixa(0.05, 0.045, 0.05, i % 3 ? '#ffd21f' : '#f0a81c', Math.cos(g) * (0.06 + (i % 3) * 0.035), 0.2 + (i % 3) * 0.045, Math.sin(g) * (0.06 + (i % 3) * 0.035)))],
};

export function criarErvas(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), malhas = {};
  for (const [n, f] of Object.entries(FORMAS)) {
    const m = malhas[n] = new THREE.InstancedMesh(juntar(f()), materialNeve({ vertexColors: true }, { neve: 0.8, vento: true }), MAX); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
  }
  let marca = '', lista = [];
  return {
    grupo,
    atualizar(mundo) {
      lista = mundo.ervas || [];
      const nova = lista.map((e) => `${e.id},${e.x},${e.y},${e.especie},${Math.ceil(e.quantidade * PES)}`).join(';'); if (nova === marca) return; marca = nova;
      for (const m of Object.values(malhas)) m.count = 0;
      for (const e of lista) {
        const m = malhas[e.especie]; if (!m) continue; const cx = Number.isInteger(e.x) ? e.x + 0.5 : e.x, cy = Number.isInteger(e.y) ? e.y + 0.5 : e.y;
        // colhe-se um pe de cada vez; `quantidade` zero deixa o chao vazio
        for (let i = 0; i < Math.ceil(Math.min(1, e.quantidade) * PES) && m.count < MAX; i++) {
          const s = sorte(e.id * 13 + i, 71), g = i * 2.4 + s, r = 0.15 * Math.sqrt(i) + s * 0.05, x = cx + Math.cos(g) * r, y = cy + Math.sin(g) * r; if (terreno.molhado(x, y).agua) continue;
          o.position.set(x - N / 2, terreno.altura(x, y) - 0.01, y - N / 2); o.rotation.y = s * 6; o.scale.setScalar(0.85 + s * 0.4); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix);
        }
      }
      for (const m of Object.values(malhas)) m.instanceMatrix.needsUpdate = true;
    },
    /** Canteiro mais perto do ponto, ou null. */
    perto(x, y, raio = 3) { let m = null, d = raio; for (const e of lista) { const k = Math.hypot(e.x + 0.5 - x, e.y + 0.5 - y); if (k < d) { d = k; m = e; } } return m; },
  };
}
