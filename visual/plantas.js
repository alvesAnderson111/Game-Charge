// Plantacao em tres fases: broto, planta verde e espiga madura; depois, os feixes colhidos.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { caixa, peca, juntar, sorte } from './geometria.js';

const MAX = 6000, PASSO = 0.36;
const FASE = { broto: 'broto', verde: 'verde', maduro: 'maduro', colhido: 'colhido' };

export function criarPlantas(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), malhas = {};
  const folha = (cor, a, x, z, g, l = 0.035) => caixa(l, a, l, cor, x, 0, z, 0, Math.cos(g) * 0.22, Math.sin(g) * 0.22);
  const formas = {
    broto: juntar([folha('#8fd04a', 0.08, 0, 0, 0.6, 0.04), folha('#74b93c', 0.07, 0.03, 0.01, 3.6, 0.04)]),
    verde: juntar([0, 1, 2, 3, 4].map((i) => folha(i % 2 ? '#4f9a38' : '#6fb544', 0.2 + (i % 3) * 0.03, Math.cos(i * 1.26) * 0.06, Math.sin(i * 1.26) * 0.06, i * 1.26))),
    maduro: juntar([0, 1, 2, 3, 4].flatMap((i) => {
      const x = Math.cos(i * 1.26) * 0.08, z = Math.sin(i * 1.26) * 0.08, a = 0.3 + (i % 3) * 0.04;
      return [folha('#c99a35', a, x, z, i * 1.26, 0.03), caixa(0.06, 0.11, 0.06, i % 2 ? '#f2c94e' : '#e0ad3a', x * 1.6, a - 0.03, z * 1.6)];
    })),
    colhido: juntar([peca(new THREE.ConeGeometry(0.13, 0.3, 7), '#dcb04a', 0, 0.15, 0), caixa(0.14, 0.03, 0.14, '#9a6a30', 0, 0.15, 0)]),
    restolho: juntar([0, 1, 2, 3].map((i) => folha(i % 2 ? '#c9a24a' : '#b58a3c', 0.05 + (i % 2) * 0.02, Math.cos(i * 1.57) * 0.07, Math.sin(i * 1.57) * 0.07, i * 1.57, 0.028))),
  };
  for (const [n, g] of Object.entries(formas)) {
    const m = malhas[n] = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve: 0.8, vento: true }), MAX);
    m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
  }
  /** Depois da colheita: restolho no campo todo e os feixes que ainda nao foram levados. */
  function colhido(f) {
    const poe = (m, x, y, s, e) => { if (m.count >= MAX) return; o.position.set(x - N / 2, terreno.altura(x, y), y - N / 2); o.rotation.y = s * 6; o.scale.setScalar(e); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); };
    for (let y = 0.3; y < f.altura - 0.15; y += PASSO) for (let x = 0.3; x < f.largura - 0.15; x += PASSO) { const s = sorte((x * 97) | 0, ((y * 89) | 0) + f.id * 7); poe(malhas.restolho, f.x + x + (s - 0.5) * 0.08, f.y + y, s, 0.85 + s * 0.3); }
    let monte = montes.get(f.id); if (!monte && !(f.feixes > 0)) return;
    const l = [];
    for (let y = 0.45; y < f.altura - 0.15; y += 1.05) for (let x = 0.45; x < f.largura - 0.15; x += 1.05) l.push({ campo: f.id, i: l.length, x: f.x + x, y: f.y + y, s: sorte(l.length + 3, f.id * 7) });
    if (!monte) { monte = { ficam: new Set(l.toSorted((a, b) => a.s - b.s).slice(0, Math.ceil(l.length * Math.min(1, f.feixes / (f.colheita || f.feixes)))).map((q) => q.i)), fim: 0 }; montes.set(f.id, monte); }
    if (!(f.feixes > 0) && !monte.fim) monte.fim = performance.now() + 150000;
    const ficam = l.filter((q) => monte.ficam.has(q.i));
    for (const q of ficam) poe(malhas.colhido, q.x, q.y, q.s, 0.9 + q.s * 0.25);
    noChao.set(f.id, ficam);
  }
  let marca = '', ultimo = null;
  const montes = new Map(), noChao = new Map();                  // por campo: feixes que alguem ja pegou, e os que restam a vista
  return {
    grupo,
    /** Um feixe que ainda esta no campo, ou null. */
    feixe(campo, semente) { const l = noChao.get(campo); return l?.length ? l[Math.floor(semente * l.length) % l.length] : null; },
    /** Alguem pegou o feixe. */
    levar(f) { if (!f) return; montes.get(f.campo)?.ficam.delete(f.i); marca = ''; if (ultimo) this.atualizar(ultimo); },
    atualizar(mundo) {
      ultimo = mundo; const t = performance.now();
      // a simulacao recolhe em poucos segundos; a vista, o feixe so sai no colo de alguem, ou depois de um bom tempo
      for (const [id, m] of montes) if (m.fim && t > m.fim) { montes.delete(id); marca = ''; }
      const nova = mundo.campos.map((f) => `${f.id},${f.x},${f.y},${f.estagio},${Math.round((f.crescimento ?? 0) * 12)},${Math.ceil(30 * (f.feixes || 0) / (f.colheita || 1))}`).join(';');
      if (nova === marca) return; marca = nova;
      for (const m of Object.values(malhas)) m.count = 0;
      noChao.clear();
      for (const f of mundo.campos) {
        const fase = FASE[f.estagio]; if (fase !== 'colhido') montes.delete(f.id); if (!fase) continue;
        if (fase === 'colhido') { colhido(f); continue; }
        const m = malhas[fase], p = PASSO;
        // dentro da fase a planta ainda cresce um pouco, quando a simulacao informa
        const cresce = f.crescimento == null ? 1 : 0.8 + ((f.crescimento * 3) % 1) * 0.35;
        for (let y = 0.3; y < f.altura - 0.15; y += p) for (let x = 0.3; x < f.largura - 0.15; x += p) {
          if (m.count >= MAX) break;
          const s = sorte((x * 97) | 0, ((y * 89) | 0) + f.id * 7), px = f.x + x + (s - 0.5) * 0.08, py = f.y + y;
          o.position.set(px - N / 2, terreno.altura(px, py), py - N / 2); o.rotation.y = s * 6; o.scale.setScalar(cresce * (0.85 + s * 0.3)); o.updateMatrix();
          m.setMatrixAt(m.count++, o.matrix);
        }
      }
      for (const m of Object.values(malhas)) m.instanceMatrix.needsUpdate = true;
    },
  };
}
