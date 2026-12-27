// Moradores: andam de casa ao trabalho no relogio do desenho, que e mais lento que o da simulacao.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, juntar, sorte } from './geometria.js';

const MAX = 1500, TUNICAS = ['#9c3f34', '#3f6076', '#b98a35', '#5e7345', '#7b4b66', '#a8643a', '#4c7f78', '#8f8672'];
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function criarPessoas(terreno) {
  const N = terreno.N;
  const corpo = juntar([peca(new THREE.CylinderGeometry(0.045, 0.095, 0.24, 7), '#ffffff', 0, 0.14, 0)]);
  const cabeca = juntar([peca(new THREE.SphereGeometry(0.052, 8, 6), '#d9ab84', 0, 0.31, 0),
    peca(new THREE.SphereGeometry(0.056, 8, 5, 0, 6.3, 0, 1.5), '#6b4a2c', 0, 0.32, -0.008)]);
  const a = new THREE.InstancedMesh(corpo, materialNeve({ vertexColors: true }, { neve: 0 }), MAX);
  const b = new THREE.InstancedMesh(cabeca, materialNeve({ vertexColors: true }, { neve: 0 }), MAX);
  a.castShadow = true; a.frustumCulled = b.frustumCulled = false; a.count = b.count = 0;
  const grupo = new THREE.Group(); grupo.add(a, b);
  const o = new THREE.Object3D(), c = new THREE.Color(), familias = new Map();
  let lista = [], casas = new Map();

  return {
    grupo,
    atualizar(mundo) {
      lista = mundo.pessoas.slice(0, MAX);
      casas = new Map(mundo.construcoes.map((k) => [k.id, k]));
      lista.forEach((p, i) => {
        if (!familias.has(p.familia)) familias.set(p.familia, familias.size);
        a.setColorAt(i, c.set(TUNICAS[familias.get(p.familia) % TUNICAS.length]).multiplyScalar(0.85 + sorte(p.id, 3) * 0.4));
      });
      if (a.instanceColor) a.instanceColor.needsUpdate = true;
    },
    quadro(hora, tempo) {
      let n = 0;
      for (const p of lista) {
        const s = sorte(p.id, 1), sai = 6 + s * 1.6, volta = 17 + sorte(p.id, 2) * 2.5;
        const casa = casas.get(p.casaId), porta = (casa ? casa.altura / 2 + 0.05 : 0.3);
        const hx = p.x + (casa ? casa.largura / 2 : 0) + (s - 0.5) * 0.9, hy = p.y + porta + 0.35;
        const tx = (p.trabalhoX ?? p.x) + 0.5, ty = (p.trabalhoY ?? p.y) + 0.5;
        const ida = suave(sai, sai + 1.6, hora) - suave(volta, volta + 1.6, hora);
        const lado = Math.sin(ida * Math.PI) * (s - 0.5) * 1.4;    // cada um com o seu trajeto
        let x = hx + (tx - hx) * ida, y = hy + (ty - hy) * ida;
        const d = Math.hypot(tx - hx, ty - hy) || 1;
        x += (ty - hy) / d * lado; y -= (tx - hx) / d * lado;
        if (ida > 0.98 || p.idade < 8) {                             // trabalha ou brinca em volta
          const r = p.idade < 8 ? 0.8 : 0.5, v = p.idade < 8 ? 0.5 : 0.14;
          x += Math.sin(tempo * v + s * 40) * r; y += Math.cos(tempo * v * 0.8 + s * 70) * r * 0.7;
        }
        if (hora < sai - 0.4 || hora > volta + 2.2) continue;        // dormindo
        const t = p.idade < 14 ? 0.5 + p.idade / 28 : 1;
        o.position.set(x - N / 2, Math.max(terreno.altura(x, y), 0.04) + Math.abs(Math.sin(tempo * 5 + s * 9)) * 0.018, y - N / 2);
        o.rotation.y = Math.atan2(tx - hx, ty - hy) + (hora > 12 ? Math.PI : 0); o.scale.setScalar(t); o.updateMatrix();
        a.setMatrixAt(n, o.matrix); b.setMatrixAt(n, o.matrix); n++;
      }
      a.count = b.count = n; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
    },
  };
}
