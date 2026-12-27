// Vacas e ovelhas soltas em volta do pasto (mundo.rebanho e mundo.pasto).
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { caixa, juntar, sorte } from './geometria.js';

const MAX = 60, B = '#ffffff';
const patas = (x, z, a, cor) => [[-x, -z], [x, -z], [-x, z], [x, z]].map(([i, j]) => caixa(0.04, a, 0.04, cor, i, 0, j));

export function criarRebanho(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color();
  const formas = {
    vacas: juntar([...patas(0.07, 0.15, 0.13, '#4a3328'), caixa(0.2, 0.19, 0.44, B, 0, 0.12, 0), caixa(0.21, 0.1, 0.13, '#f3ead2', 0, 0.19, -0.06), caixa(0.14, 0.14, 0.15, B, 0, 0.24, 0.27), caixa(0.1, 0.07, 0.05, '#e8b49a', 0, 0.24, 0.35), caixa(0.24, 0.035, 0.035, '#f3ead2', 0, 0.38, 0.25)]),
    ovelhas: juntar([...patas(0.05, 0.08, 0.09, '#3a3030'), caixa(0.19, 0.17, 0.28, B, 0, 0.08, 0), caixa(0.14, 0.05, 0.2, B, 0, 0.24, 0), caixa(0.1, 0.11, 0.1, '#3a3030', 0, 0.15, 0.18)]),
  };
  const malhas = {};
  for (const [n, g] of Object.entries(formas)) {
    const m = malhas[n] = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve: 0 }), MAX);
    m.castShadow = true; m.frustumCulled = false; m.count = 0; grupo.add(m);
    for (let i = 0; i < MAX; i++) m.setColorAt(i, c.set(n === 'vacas' ? ['#a4562e', '#7a4028', '#c98a4b', '#54413a'][i % 4] : ['#f2ead6', '#e2d8c0', '#cfc6b2'][i % 3]));
  }
  let mundo = null;
  return {
    grupo,
    atualizar(m) { mundo = m; },
    quadro(tempo) {
      const p = mundo?.pasto;
      for (const [n, m] of Object.entries(malhas)) {
        m.count = 0; if (!p) continue;
        const qtd = Math.min(MAX, Math.round(mundo.rebanho?.[n] || 0)), raio = 1.2 + Math.sqrt(qtd) * 0.6;
        for (let i = 0; i < qtd; i++) {
          const s = sorte(i, n.length), a = i * 2.4 + s, r = raio * Math.sqrt((i + 0.6) / qtd), t = tempo * 0.03 + s * 50;
          const x = p.x + 0.5 + Math.cos(a) * r + Math.sin(t) * 0.5, y = p.y + 0.5 + Math.sin(a) * r + Math.cos(t * 0.8) * 0.5, h = terreno.altura(x, y);
          if (h < 0.09) continue;                                   // nao entra na agua
          o.position.set(x - N / 2, h, y - N / 2); o.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t * 0.8)); o.scale.setScalar(1.15); o.updateMatrix();
          m.setMatrixAt(m.count++, o.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
