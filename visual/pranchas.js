// Uma tabua sobre o riacho em cada ponto por onde alguem cruza.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { caixa, juntar } from './geometria.js';

const MAX = 120;

export function criarPranchas(terreno, caminhos) {
  const g = juntar([-0.13, 0, 0.13].map((x, i) => caixa(0.12, 0.05, 1.15, i % 2 ? '#b07a42' : '#96633a', x, 0.05 + (i % 2) * 0.008, 0)));
  const m = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }), MAX), o = new THREE.Object3D(); let postas = [];
  m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  const grupo = new THREE.Group(); grupo.add(m);
  return {
    grupo,
    limpar() { postas = []; m.count = 0; },
    /** Recebe um trajeto e poe tabuas onde ele passa por riacho. */
    cruzar(rota) {
      for (let i = 1; i < rota.length; i++) {
        const a = rota[i - 1], b = rota[i], d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.12); let entrou = null;
        for (let k = 0; k <= n; k++) {
          const x = a.x + (b.x - a.x) * k / (n || 1), y = a.y + (b.y - a.y) * k / (n || 1), r = caminhos.emRiacho(x, y);
          if (r && !entrou) entrou = { x, y };
          if (entrou && (!r || k === n)) {
            const cx = (entrou.x + x) / 2, cy = (entrou.y + y) / 2; entrou = null;
            if (m.count >= MAX || postas.some((p) => Math.hypot(p.x - cx, p.y - cy) < 0.9)) continue;
            postas.push({ x: cx, y: cy });
            o.position.set(cx - terreno.N / 2, terreno.altura(cx, cy) + 0.01, cy - terreno.N / 2); o.rotation.y = Math.atan2(b.x - a.x, b.y - a.y); o.updateMatrix();
            m.setMatrixAt(m.count++, o.matrix); m.instanceMatrix.needsUpdate = true;
          }
        }
      }
    },
  };
}
