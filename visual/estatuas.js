// As quatro estatuas de pedra dos fundadores: cada uma tem o seu jeito e o que segura.
// Olham para +z, o lado da praca.
import * as THREE from './lib/three.module.js';
import { peca, caixa } from './geometria.js';

export const PEDRA_DE_ESTATUA = ['#b9bcae', '#a3a89c', '#cfd0c2'];
const [P, P2, P3] = PEDRA_DE_ESTATUA, BASE = '#7d8777', BASE2 = '#6b7467', MUSGO = '#7d9a48', TORA = '#96633a', ESTACA = '#e0b06a';

const pedestal = () => [
  caixa(0.62, 0.34, 0.62, BASE2, 0, -0.28, 0), caixa(0.52, 0.16, 0.52, BASE, 0, 0.06, 0), caixa(0.44, 0.08, 0.44, P2, 0, 0.22, 0),
  caixa(0.2, 0.08, 0.012, P3, 0, 0.1, 0.262), ...[-0.06, -0.02, 0.03, 0.07].map((x, i) => caixa(0.012, 0.05, 0.008, '#5a5248', x, 0.115, 0.27, 0, 0, (i % 2 ? 1 : -1) * 0.35)),
  ...[[-0.27, 0.24], [0.26, -0.25], [0.28, 0.2]].map(([x, z]) => caixa(0.09, 0.04, 0.09, MUSGO, x, 0.05, z)),
];
const cabeca = () => [caixa(0.19, 0.18, 0.18, P3, 0, 0.87, 0), caixa(0.028, 0.03, 0.012, BASE2, -0.045, 0.95, 0.09), caixa(0.028, 0.03, 0.012, BASE2, 0.045, 0.95, 0.09)];
const bracos = () => [-0.16, 0.16].map((x) => caixa(0.07, 0.25, 0.08, P2, x, 0.6, 0.01));
const homem = () => [
  ...[-0.06, 0.06].map((x) => caixa(0.09, 0.2, 0.11, P2, x, 0.3, 0)),
  peca(new THREE.CylinderGeometry(0.115, 0.17, 0.4, 7), P, 0, 0.67, 0), caixa(0.26, 0.035, 0.22, BASE, 0, 0.6, 0),
  ...bracos(), ...cabeca(), caixa(0.15, 0.11, 0.05, P, 0, 0.8, 0.09), caixa(0.22, 0.07, 0.21, P2, 0, 1.03, -0.01),
];
const mulher = () => [
  peca(new THREE.CylinderGeometry(0.1, 0.23, 0.57, 8), P, 0, 0.585, 0), caixa(0.14, 0.32, 0.03, P3, 0, 0.36, 0.17, 0, -0.2),
  ...bracos(), ...cabeca(), caixa(0.23, 0.07, 0.22, P2, 0, 1.03, -0.01), caixa(0.23, 0.26, 0.07, P2, 0, 0.8, -0.1),
];
// manto as costas e o que cada um segura
const manto = () => [caixa(0.3, 0.5, 0.05, BASE, 0, 0.36, -0.14, 0, 0.14)];
const FIGURAS = [
  // o artesao devoto: o martelo apoiado a frente, as duas maos no cabo
  () => [...homem(), ...manto(), caixa(0.04, 0.42, 0.04, P2, 0, 0.3, 0.2), caixa(0.19, 0.09, 0.09, P3, 0, 0.3, 0.2), ...[-0.08, 0.08].map((x) => caixa(0.1, 0.05, 0.14, P2, x, 0.69, 0.11))],
  // a lavradora: um feixe de trigo no braco
  () => [...mulher(), peca(new THREE.CylinderGeometry(0.035, 0.07, 0.34, 6), P3, 0.1, 0.72, 0.15, 0, 0.15, -0.4), peca(new THREE.ConeGeometry(0.1, 0.16, 6), P3, 0.2, 0.93, 0.18, 0, 0.15, -0.4), caixa(0.1, 0.035, 0.1, BASE, 0.1, 0.71, 0.15, 0, 0, -0.4)],
  // o artesao curioso: o cajado alto e a mao em pala
  () => [...homem(), ...manto(), caixa(0.04, 1.05, 0.04, P2, 0.23, 0.3, 0.06), peca(new THREE.DodecahedronGeometry(0.055, 0), P3, 0.23, 1.39, 0.06)],
  // a lavradora inquieta: tranca longa e um cesto
  () => [...mulher(), caixa(0.07, 0.34, 0.06, P2, -0.11, 0.58, 0.1, 0, -0.1, -0.12), peca(new THREE.CylinderGeometry(0.11, 0.08, 0.11, 8), P2, 0.12, 0.62, 0.18), ...[0, 1, 2].map((i) => caixa(0.06, 0.05, 0.06, P3, 0.08 + i * 0.045, 0.67, 0.18 + (i % 2) * 0.03))],
];

export const modeloDeEstatua = (figura) => ({ corpo: [...pedestal(), ...FIGURAS[figura % 4]()] });

/** As tres fases da obra: o bloco sobre toras; o vulto talhado por alto; o andaime em volta. */
export function obraDeEstatua(fase) {
  const andaime = (alt) => [...[-0.36, 0.36].flatMap((x) => [-0.3, 0.3].map((z) => caixa(0.035, alt, 0.035, ESTACA, x, 0, z))), caixa(0.76, 0.03, 0.14, TORA, 0, alt * 0.62, -0.3), ...[-0.36, 0.36].map((x) => caixa(0.03, 0.03, 0.64, ESTACA, x, alt - 0.04, 0))];
  const lascas = [[-0.34, 0.34], [0.3, 0.38], [0.4, 0.1], [-0.4, -0.05], [0.05, 0.42]].map(([x, z], i) => peca(new THREE.DodecahedronGeometry(0.035 + (i % 3) * 0.012, 0), i % 2 ? P : P2, x, 0.03, z, i));
  if (fase === 1) return [...[-0.18, 0, 0.18].map((z) => peca(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 7), TORA, 0, 0.05, z, 0, 0, Math.PI / 2)), caixa(0.36, 0.5, 0.34, P2, 0, 0.1, 0), ...[-0.36, 0.36].map((x) => caixa(0.035, 0.3, 0.035, ESTACA, x, 0, 0.3)), ...lascas];
  if (fase === 2) return [caixa(0.52, 0.22, 0.52, BASE, 0, 0, 0), caixa(0.32, 0.42, 0.26, P2, 0, 0.22, 0), caixa(0.24, 0.36, 0.22, P, 0, 0.64, 0), ...andaime(1.05), ...lascas];
  return [...andaime(1.25), ...lascas];
}
