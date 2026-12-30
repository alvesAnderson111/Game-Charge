// O quintal das casas: o canteiro de verduras na frente e o poleiro das galinhas no canto de tras.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

/** Qual dos modelos de casa e este; nos impares a porta fica no meio, nos pares a esquerda. */
export const varianteDaCasa = (b) => Math.floor(sorte(b.id, 77) * 10);
const noMapa = (b, x, z) => { const g = -(b.rotacao || 0) * Math.PI / 2, c = Math.cos(g), s = Math.sin(g); return { x: b.x + b.largura / 2 + x * c + z * s, y: b.y + b.altura / 2 - x * s + z * c, giro: g }; };
/** Meio do canteiro no mapa, com o lugar de quem cuida dele (`px`, `py`); sempre do lado oposto ao da porta. */
export function lugarDaHorta(b) {
  const lado = varianteDaCasa(b) % 2 ? -1 : 1, m = noMapa(b, lado * 0.6, 0.79), p = noMapa(b, lado * 0.6, 1.14);
  return { ...m, l: b.rotacao % 2 ? 0.19 : 0.38, p: b.rotacao % 2 ? 0.38 : 0.19, px: p.x, py: p.y };
}
/** Meio do poleiro: dos dois cantos de tras, o que a camera ve melhor. */
export function lugarDoPoleiro(b) {
  const [q, r] = [-0.76, 0.76].map((x) => noMapa(b, x, -0.8)), m = q.x + q.y > r.x + r.y ? q : r;
  return { ...m, l: 0.2, p: 0.2 };
}
const temQuintal = (b) => b.tipo === 'casa' && b.estado === 'pronta';
/** Pedacos do chao que os passantes contornam quando podem. */
export const canteiros = (mundo) => mundo.construcoes.filter(temQuintal).flatMap((b) => [...(b.horta ? [lugarDaHorta(b)] : []), ...(b.galinhas >= 1 ? [lugarDoPoleiro(b)] : [])]);

const TERRA = '#6b4630', TERRA2 = '#7d5439', TABUA = '#b07a42', VERDE = '#4f9a3a', VERDE2 = '#79b846', COUVE = '#5fa88a', COUVE2 = '#8cc9a4';
/** Tres fileiras: cenoura, couve e ervilha na estaca. `fase` 0 terra, 1 brotos, 2 verdes, 3 prontas. */
function canteiro(fase) {
  const r = [caixa(0.76, 0.16, 0.38, TERRA, 0, -0.11, 0), ...[-0.2, 0.2].map((z) => caixa(0.82, 0.15, 0.03, TABUA, 0, -0.09, z)), ...[-0.4, 0.4].map((x) => caixa(0.03, 0.15, 0.4, TABUA, x, -0.09, 0))];
  for (let f = 0; f < 3; f++) {
    const z = 0.12 - f * 0.12; r.push(caixa(0.72, 0.03, 0.07, TERRA2, 0, 0.045, z));
    if (!fase) { for (let i = 0; i < 4; i++) r.push(caixa(0.05, 0.03, 0.04, i % 2 ? TERRA : '#8a6042', -0.3 + i * 0.18 + f * 0.03, 0.06, z, i)); continue; }
    const n = f === 1 && fase > 1 ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const x = -0.33 + i * 0.66 / (n - 1), s = sorte(i, f + 11);
      if (fase === 1) { for (const d of [-1, 1]) r.push(caixa(0.022, 0.05 + s * 0.02, 0.014, VERDE2, x + d * 0.012, 0.07, z, 0, 0, d * -0.4)); continue; }
      if (f === 0) {                                                    // cenoura: tufo fino, com o ombro laranja a mostra
        const a = fase === 2 ? 0.09 : 0.13; for (let k = 0; k < 4; k++) r.push(caixa(0.014, a + s * 0.03, 0.014, k % 2 ? VERDE : VERDE2, x + Math.cos(k * 1.6) * 0.012, 0.075, z + Math.sin(k * 1.6) * 0.012, k, Math.sin(k * 1.6) * 0.35, -Math.cos(k * 1.6) * 0.35));
        if (fase === 3) r.push(peca(new THREE.CylinderGeometry(0.024, 0.02, 0.05, 6), '#ee7f2c', x, 0.085, z + 0.005));
      } else if (f === 1) {                                             // couve: folhas abertas, depois cabeca fechada
        const a = fase === 2 ? 0.045 : 0.06; for (let k = 0; k < 5; k++) r.push(caixa(a * 1.2, 0.014, a, k % 2 ? COUVE : COUVE2, x + Math.cos(k * 1.257) * a * 0.75, 0.09, z + Math.sin(k * 1.257) * a * 0.75, -k * 1.257, 0, 0.45));
        r.push(peca(new THREE.IcosahedronGeometry(fase === 2 ? 0.026 : 0.05, 0), COUVE2, x, 0.11, z));
      } else {                                                          // ervilha: sobe pela estaca
        const a = fase === 2 ? 0.17 : 0.27; r.push(caixa(0.013, 0.3, 0.013, TABUA, x, 0.06, z)); for (let k = 0; k < a / 0.055; k++) r.push(caixa(0.055, 0.03, 0.04, k % 2 ? VERDE : VERDE2, x + (k % 2 ? 0.014 : -0.014), 0.08 + k * 0.052, z, k));
        if (fase === 3) for (const k of [0, 1]) r.push(caixa(0.014, 0.05, 0.014, i % 2 ? '#c5e07a' : '#fbf7ea', x + (k ? 0.03 : -0.03), 0.14 + k * 0.08, z + 0.024));
      }
    }
  }
  return r;
}
/** Casinha sobre estacas, com rampa e um comedouro. */
const poleiro = () => [...[-0.13, 0.13].flatMap((x) => [-0.1, 0.1].map((z) => caixa(0.03, 0.16, 0.03, '#8a4a26', x, -0.03, z))), caixa(0.33, 0.2, 0.27, '#c98f4e', 0, 0.12, 0), ...[-0.1, 0, 0.1].map((x) => caixa(0.012, 0.2, 0.01, '#96633a', x, 0.12, 0.138)), caixa(0.1, 0.12, 0.02, '#4a2a1c', 0.03, 0.13, 0.135),
  ...[-1, 1].map((d) => peca(new THREE.BoxGeometry(0.4, 0.025, 0.22), d > 0 ? '#d8433f' : '#b93040', 0, 0.37, d * 0.08, 0, d * 0.6)), caixa(0.42, 0.03, 0.03, '#c8692f', 0, 0.425, 0), peca(new THREE.BoxGeometry(0.08, 0.015, 0.2), '#e0b06a', 0.03, 0.065, 0.22, 0, 0.6), caixa(0.16, 0.03, 0.05, '#6b3820', -0.18, 0, 0.22), caixa(0.13, 0.012, 0.03, '#e9c45c', -0.18, 0.028, 0.22)];

export function criarQuintal(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), mat = materialNeve({ vertexColors: true }, { neve: 0.7 });
  const nova = (pecas) => { const m = new THREE.InstancedMesh(juntar(pecas), mat, 220); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m); return m; };
  const hortas = [0, 1, 2, 3].map((f) => nova(canteiro(f))), casinhas = nova(poleiro()); let marca = '';
  return {
    grupo,
    atualizar(mundo) {
      const casas = mundo.construcoes.filter(temQuintal), agora = casas.map((b) => `${b.id},${b.x},${b.y},${b.rotacao},${b.horta?.fase},${b.galinhas >= 1}`).join(); if (agora === marca) return; marca = agora;
      for (const m of [...hortas, casinhas]) m.count = 0;
      const por = (m, q, y) => { if (m.count >= 220) return; o.position.set(q.x - N / 2, y, q.y - N / 2); o.rotation.y = q.giro; o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); };
      for (const b of casas) {
        if (b.horta) { const q = lugarDaHorta(b); por(hortas[Math.max(0, Math.min(3, b.horta.fase | 0))], q, Math.max(...[-1, 0, 1].map((k) => terreno.altura(q.x + k * q.l, q.y + k * q.p))) + 0.01); }
        if (b.galinhas >= 1) { const q = lugarDoPoleiro(b); por(casinhas, q, terreno.altura(q.x, q.y)); }
      }
      for (const m of [...hortas, casinhas]) m.instanceMatrix.needsUpdate = true;
    },
  };
}
