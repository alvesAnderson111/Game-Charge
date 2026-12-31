// Construcoes da vila: base de pedra, enxaimel, telhados coloridos, toldos e flores.
import * as THREE from './lib/three.module.js';
import { materialNeve, comum } from './neve.js';
import { nivelDoTablado, rodaDoMoinho, CERCADO } from './caminho.js';
import { peca, caixa, juntar, sorte } from './geometria.js';
import { lampiao } from './estacoes.js';
import { varianteDaCasa } from './quintal.js';
import { modeloDeEstatua, obraDeEstatua, PEDRA_DE_ESTATUA } from './estatuas.js';
import { modelosDeOficio, formaDaRoda, formaDaLevada, RAIO_RODA, TELHA_MOINHO, TELHA_FORNO, TELHA_TEAR, TELHA_FUMO, TELHA_GUILDA } from './oficios.js';

const VIGA = '#8a4a26', VIGA2 = '#6b3820', VIVA = '#c8692f', PEDRA = '#8f9a84', PEDRA2 = '#75836f', TABUA = '#b07a42', PORTA = '#4a2a1c', LUZ = '#ffcf6b';
const REBOCO = ['#d9c9a0', '#cbbf9f', '#dcbf8c', '#bcc2a2', '#d8b7a0'];
const TELHADOS = [['#d8433f', '#b93040', '#ec6a55'], ['#4a63d6', '#3949ad', '#6d8bea'], ['#3f9d72', '#2f7d62', '#69bd84'], ['#dd8a35', '#bd6a2c', '#f0ab4e'], ['#a3486b', '#823657', '#c76f8b']];
const FLOR = ['#f27a9b', '#f6d44c', '#f4f0e0', '#b06be0', '#ee5a4a'], FOLHA = '#5f9a35', FOLHA2 = '#86b83a';

/** Telhado de duas aguas feito de telhas; cumeeira no eixo x. */
function telhas(l, p, a, y, cores, semente = 1, empena = REBOCO[0]) {
  const h = p / 2, inc = Math.atan2(a, h), r = [], fila = Math.max(3, Math.round(Math.hypot(a, h) / 0.13)), n = Math.round(l / 0.15);
  const s = new THREE.Shape([new THREE.Vector2(-h * 0.9, 0), new THREE.Vector2(h * 0.9, 0), new THREE.Vector2(0, a * 0.94)]);
  const miolo = new THREE.ExtrudeGeometry(s, { depth: l * 0.9, bevelEnabled: false }); miolo.translate(0, 0, -l * 0.45);
  r.push(peca(miolo, empena, 0, y, 0, Math.PI / 2));
  for (const d of [1, -1]) for (let i = 0; i < fila; i++) {
    const t = (i + 0.5) / fila * 1.1;
    for (let j = 0; j < n; j++) {
      const v = sorte(i * 31 + j + semente * 97, d + 2);
      r.push(peca(new THREE.BoxGeometry(l / n * 0.96, 0.045, Math.hypot(a, h) / fila * 1.25), cores[v < 0.6 ? 0 : v < 0.85 ? 1 : 2],
        (j + 0.5) / n * l - l / 2, y + a - a * t + 0.03 + (i % 2) * 0.004, d * h * t, 0, d * (inc - 0.1)));
    }
  }
  r.push(caixa(l + 0.06, 0.07, 0.09, VIVA, 0, y + a + 0.015, 0));
  for (const x of [-1, 1]) for (const d of [1, -1]) r.push(peca(new THREE.BoxGeometry(0.06, 0.07, Math.hypot(a, h) * 1.12), VIVA, x * (l / 2 + 0.01), y + a / 2 * 0.95 + 0.01, d * h * 0.54, 0, d * inc));
  return r;
}
/** Paredes: pedra embaixo, reboco em cima, vigas aparentes. */
function paredes(l, p, a, cor, vaos = 3) {
  const r = [caixa(l + 0.08, 0.6, p + 0.08, PEDRA2, 0, -0.48, 0), caixa(l, a, p, cor, 0, 0.1, 0)];
  for (let i = 0; i < l / 0.2; i++) for (const d of [1, -1]) r.push(caixa(0.13 + sorte(i, 5) * 0.05, 0.09, 0.03, sorte(i, d + 8) < 0.5 ? PEDRA : '#a4ab8c', -l / 2 + 0.1 + i * 0.2, 0.01, d * (p / 2 + 0.045)));
  for (const d of [1, -1]) {
    r.push(caixa(l + 0.05, 0.05, 0.04, VIGA, 0, 0.1, d * (p / 2 + 0.01)), caixa(l + 0.05, 0.06, 0.04, VIGA, 0, a + 0.05, d * (p / 2 + 0.01)));
    for (let i = 0; i <= vaos; i++) r.push(caixa(0.055, a, 0.045, i % vaos ? VIGA2 : VIVA, -l / 2 + i * l / vaos, 0.1, d * (p / 2 + 0.01)));
    r.push(caixa(0.05, 0.05, p + 0.04, VIGA, d * (l / 2 + 0.01), 0.1, 0), caixa(0.05, 0.06, p + 0.04, VIGA, d * (l / 2 + 0.01), a + 0.05, 0), caixa(0.05, a, 0.05, VIGA2, d * (l / 2 + 0.01), 0.1, 0));
  }
  return r;
}
const porta = (x, z, l = 0.2, a = 0.33) => [caixa(l + 0.08, a + 0.05, 0.03, VIVA, x, 0.08, z), caixa(l, a, 0.05, PORTA, x, 0.08, z), caixa(0.025, 0.025, 0.03, '#f0c24c', x + l * 0.3, 0.22, z + 0.02), caixa(l + 0.16, 0.05, 0.14, '#aab092', x, 0, z + 0.08)];
const vidro = (x, y, z, l = 0.13, a = 0.14, ry = 0) => peca(new THREE.BoxGeometry(l, a, 0.05), LUZ, x, y, z, ry);
function janela(x, y, z, s) {
  const r = [caixa(0.2, 0.2, 0.03, VIVA, x, y - 0.1, z), caixa(0.14, 0.14, 0.045, '#3c4a5c', x, y - 0.07, z), caixa(0.22, 0.05, 0.09, VIGA2, x, y - 0.15, z + 0.045)];
  for (let i = 0; i < 5; i++) r.push(caixa(0.045, 0.05, 0.05, i % 2 ? FLOR[(s + i) % 5] : FOLHA2, x - 0.09 + i * 0.045, y - 0.1 + sorte(s, i) * 0.02, z + 0.06));
  return r;
}
function barril(x, z, s = 1) {
  return [peca(new THREE.CylinderGeometry(0.075 * s, 0.075 * s, 0.19 * s, 8), TABUA, x, 0.095 * s, z), peca(new THREE.CylinderGeometry(0.083 * s, 0.083 * s, 0.03 * s, 8), '#5a5f66', x, 0.05 * s, z), peca(new THREE.CylinderGeometry(0.083 * s, 0.083 * s, 0.03 * s, 8), '#5a5f66', x, 0.14 * s, z)];
}
function canteiro(x, z, n, s) {
  const r = [];
  for (let i = 0; i < n; i++) {
    const a = x + (sorte(s, i) - 0.5) * 0.34, b = z + (sorte(s, i + 50) - 0.5) * 0.16, h = 0.06 + sorte(s, i + 90) * 0.08;
    r.push(caixa(0.05, h, 0.05, i % 3 ? FOLHA : FOLHA2, a, 0, b)); if (i % 2) r.push(caixa(0.045, 0.045, 0.045, FLOR[(s + i) % 5], a, h, b));
  }
  return r;
}
function toldo(l, p, y, z, cores, n = 7) {
  const r = [];
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + (i + 0.5) * l / n, c = cores[i % 2];
    r.push(peca(new THREE.BoxGeometry(l / n, 0.025, p), c, x, y, z, 0, 0.42), caixa(l / n, 0.07, 0.02, c, x, y - p * 0.2 - 0.075, z + p * 0.46));
  }
  return r;
}
/** Barraca com toldo listrado e frutas. */
function barraca(x, z, cores) {
  const r = [caixa(0.6, 0.2, 0.22, TABUA, 0, 0, 0), caixa(0.64, 0.03, 0.26, VIVA, 0, 0.2, 0), ...[-0.29, 0.29].flatMap((a) => [caixa(0.04, 0.6, 0.04, VIGA2, a, 0, 0.12), caixa(0.04, 0.72, 0.04, VIGA2, a, 0, -0.14)]), ...toldo(0.7, 0.44, 0.68, 0, cores, 7)];
  for (let i = 0; i < 12; i++) r.push(caixa(0.05, 0.05, 0.05, ['#d8433f', '#86b83a', '#e08f2f'][(i / 4) | 0], -0.24 + (i / 4 | 0) * 0.17 + (i % 2) * 0.06, 0.23, -0.05 + ((i % 4) >> 1) * 0.07));
  return r.map((g) => g.translate(x, 0, z));
}
const poste = (x, z) => [caixa(0.05, 0.62, 0.05, '#39464f', x, 0, z), caixa(0.1, 0.05, 0.1, '#4d5b63', x, 0, z), caixa(0.17, 0.035, 0.035, '#39464f', x + 0.06, 0.6, z), caixa(0.09, 0.03, 0.09, '#39464f', x + 0.13, 0.555, z)];

const MODELOS = {
  casa: (v) => ({
    corpo: [...paredes(1.42, 0.8, 0.5, REBOCO[v % 5]), ...telhas(1.62, 1.12, 0.62, 0.6, TELHADOS[v % 5], v + 1, REBOCO[v % 5]),
      ...porta(v % 2 ? 0.02 : -0.44, 0.42), ...janela(v % 2 ? -0.46 : 0.02, 0.36, 0.42, v), ...janela(0.47, 0.36, 0.42, v + 2),
      ...toldo(0.36, 0.2, 0.52, 0.5, [TELHADOS[(v + 2) % 5][0], TELHADOS[(v + 2) % 5][2]], 4).map((g) => g.translate(v % 2 ? 0.02 : -0.44, 0, 0)),
      caixa(0.17, 0.5, 0.17, PEDRA, 0.4, 0.82, -0.2), caixa(0.22, 0.05, 0.22, PEDRA2, 0.4, 1.3, -0.2),
      ...barril(0.84, 0.3), ...(v % 3 ? barril(0.86, 0.1, 0.8) : canteiro(0.86, 0.05, 5, v)), ...canteiro(0.42, 0.58, 8, v * 3 + 1), ...canteiro(-0.78, 0.5, 6, v * 5 + 2)],
    luz: [vidro(v % 2 ? -0.46 : 0.02, 0.36, 0.425), vidro(0.47, 0.36, 0.425), vidro(0.72, 0.38, 0.18, 0.12, 0.14, Math.PI / 2)], fumaca: [0.4, 1.38, -0.2],
  }),
  celeiro: () => ({
    corpo: [caixa(1.7, 0.6, 1.1, PEDRA2, 0, -0.48, 0), caixa(1.6, 0.62, 1, '#b8472f', 0, 0.1, 0), ...Array.from({ length: 13 }, (_, i) => caixa(0.03, 0.62, 0.02, '#8f3227', -0.78 + i * 0.13, 0.1, 0.505)),
      ...[-0.8, 0.8].flatMap((x) => [0.5, -0.5].map((z) => caixa(0.07, 0.62, 0.07, '#ead9ac', x, 0.1, z))), ...telhas(1.86, 1.36, 0.74, 0.72, ['#a0713f', '#825832', '#bd8c50'], 7, '#b8472f'),
      caixa(0.6, 0.5, 0.04, '#ead9ac', 0, 0.1, 0.51), caixa(0.52, 0.45, 0.06, PORTA, 0, 0.1, 0.51), caixa(0.68, 0.05, 0.05, '#ead9ac', 0, 0.3, 0.54, 0, 0, 0.68),
      ...[[0.72, 0.72], [0.5, 0.78], [-0.74, 0.74]].map(([x, z], i) => peca(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 9), i % 2 ? '#e9c45c' : '#d8ab43', x, 0.13, z, i, 0, Math.PI / 2))],
  }),
  armazem: () => ({
    corpo: [...[-0.42, 0, 0.42].flatMap((x) => [-0.32, 0.32].map((z) => caixa(0.12, 0.78, 0.12, PEDRA, x, -0.48, z))), caixa(1.14, 0.06, 0.94, VIVA, 0, 0.28, 0),
      ...Array.from({ length: 5 }, (_, i) => caixa(1 + (i % 2) * 0.05, 0.075, 0.8 - (i % 2) * 0.04, i % 2 ? TABUA : '#96633a', 0, 0.34 + i * 0.075, 0)), caixa(1.2, 0.05, 1, VIVA, 0, 0.71, 0),
      ...Array.from({ length: 3 }, (_, i) => caixa(1.12, 0.08, 0.92 - (i % 2) * 0.04, i % 2 ? '#96633a' : TABUA, 0, 0.76 + i * 0.08, 0)), ...telhas(1.4, 1.2, 0.56, 1, TELHADOS[2], 9, TABUA),
      caixa(0.22, 0.3, 0.05, PORTA, 0, 0.34, 0.4), ...[0, 1, 2].map((i) => caixa(0.3, 0.09, 0.12, '#aab092', 0, i * 0.09, 0.82 - i * 0.12)),
      ...barril(0.62, 0.66), ...barril(0.44, 0.74, 0.85), ...barraca(-0.62, 0.78, ['#e08f2f', '#f4d27a'])],
  }),
  oficina: () => ({
    corpo: [caixa(1.24, 1.08, 0.86, PEDRA, 0, -0.48, 0), ...Array.from({ length: 22 }, (_, i) => caixa(0.12, 0.07, 0.03, i % 3 ? '#a4ab8c' : PEDRA2, -0.52 + (i % 6) * 0.2 + ((i / 6) | 0) % 2 * 0.09, 0.04 + ((i / 6) | 0) * 0.13, 0.43)),
      ...telhas(1.42, 1.14, 0.54, 0.6, ['#5b6b80', '#47556a', '#7c8da0'], 11, PEDRA), caixa(0.28, 1.2, 0.28, PEDRA2, 0.42, 0.1, -0.14), caixa(0.34, 0.06, 0.34, PEDRA, 0.42, 1.3, -0.14),
      caixa(0.46, 0.42, 0.04, VIVA, -0.24, 0.04, 0.44), caixa(0.38, 0.36, 0.05, '#2b1a18', -0.24, 0.04, 0.45), ...toldo(0.7, 0.34, 0.6, 0.56, ['#d8433f', '#f0dcae'], 6).map((g) => g.translate(-0.24, 0, 0)),
      caixa(0.12, 0.12, 0.12, VIGA2, 0.32, 0, 0.68), caixa(0.24, 0.07, 0.1, '#4a545e', 0.32, 0.12, 0.68), ...barril(0.62, 0.6)],
    luz: [peca(new THREE.BoxGeometry(0.26, 0.2, 0.05), '#ff8a3a', -0.24, 0.17, 0.46)], fumaca: [0.42, 1.4, -0.14],
  }),
  igreja: () => ({    // inspirada nas stavkirke, telhados em degraus
    corpo: [caixa(1.86, 0.6, 1.36, PEDRA, 0, -0.46, 0), caixa(1.6, 0.4, 1.1, VIGA, 0, 0.12, 0), ...Array.from({ length: 11 }, (_, i) => caixa(0.05, 0.4, 0.04, i % 2 ? VIVA : VIGA2, -0.78 + i * 0.156, 0.12, 0.55)), ...telhas(1.84, 1.5, 0.5, 0.52, TELHADOS[1], 13, VIGA),
      caixa(1.16, 0.7, 0.64, '#a5603a', 0, 0.62, 0), ...Array.from({ length: 6 }, (_, i) => caixa(0.05, 0.4, 0.04, VIGA2, -0.55 + i * 0.22, 0.95, 0.325)), ...telhas(1.4, 0.96, 0.66, 1.34, TELHADOS[1], 17, '#a5603a'),
      caixa(0.46, 0.54, 0.46, '#a5603a', 0, 1.86, 0), caixa(0.52, 0.05, 0.52, VIVA, 0, 2.36, 0), peca(new THREE.ConeGeometry(0.46, 0.42, 4), TELHADOS[1][0], 0, 2.6, 0, Math.PI / 4), caixa(0.24, 0.24, 0.24, VIGA, 0, 2.66, 0), peca(new THREE.ConeGeometry(0.27, 0.8, 4), TELHADOS[1][1], 0, 3.28, 0, Math.PI / 4),
      caixa(0.045, 0.3, 0.045, '#f6cf58', 0, 3.6, 0), ...[-1, 1].map((d) => caixa(0.05, 0.34, 0.05, '#f6cf58', d * 0.72, 1.94, 0, 0, 0, -d * 0.6)),
      caixa(0.42, 0.42, 0.3, VIGA, 0, 0.1, 0.66), ...telhas(0.44, 0.56, 0.3, 0.52, TELHADOS[1], 19, VIGA).map((g) => g.rotateY(Math.PI / 2).translate(0, 0, 0.7)), caixa(0.24, 0.35, 0.05, VIVA, 0, 0.1, 0.81), caixa(0.18, 0.3, 0.06, PORTA, 0, 0.1, 0.815),
      ...[0, 1].map((i) => caixa(0.5, 0.07, 0.14, '#c3c79f', 0, i * 0.06 - 0.02, 1.02 - i * 0.12)), ...canteiro(0.62, 0.78, 9, 3), ...canteiro(-0.62, 0.78, 9, 8), ...poste(-0.36, 0.98)],
    luz: [...[-0.44, -0.22, 0.22, 0.44].map((x) => vidro(x, 1.15, 0.33, 0.1, 0.18)), vidro(0, 2.12, 0.24, 0.13, 0.2), vidro(-0.23, 0.51, 0.98, 0.07, 0.08)],
  }),
  /** Ponte de tabuas com corrimao; `n` e o comprimento em celulas, no eixo z. */
  ponte: (n) => ({
    corpo: [...Array.from({ length: Math.round((n + 0.9) / 0.15) }, (_, i) => caixa(0.62, 0.05, 0.13, i % 3 ? TABUA : '#c98f4e', 0, 0.14, -(n + 0.9) / 2 + 0.07 + i * 0.15)),
      ...[-0.31, 0.31].flatMap((x) => [caixa(0.07, 0.08, n + 0.9, VIGA2, x, 0.07, 0), caixa(0.05, 0.05, n + 0.9, VIVA, x, 0.42, 0),
        ...Array.from({ length: Math.ceil(n) + 1 }, (_, i) => caixa(0.07, 0.95, 0.07, VIGA, x, -0.5, -(n + 0.8) / 2 + i * (n + 0.8) / Math.ceil(n)))])],
  }),
  poco: () => ({
    corpo: [...Array.from({ length: 10 }, (_, i) => peca(new THREE.BoxGeometry(0.17, 0.26, 0.09), i % 2 ? PEDRA : '#a4ab8c', Math.sin(i * 0.6283) * 0.24, 0.1, Math.cos(i * 0.6283) * 0.24, i * 0.6283)), peca(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10), '#3d8fa3', 0, 0.14, 0),
      ...[-0.27, 0.27].map((x) => caixa(0.05, 0.68, 0.05, VIGA, x, 0, 0)), peca(new THREE.CylinderGeometry(0.035, 0.035, 0.52, 7), TABUA, 0, 0.5, 0, 0, 0, Math.PI / 2), caixa(0.012, 0.16, 0.012, '#e6d3a8', 0, 0.32, 0), peca(new THREE.CylinderGeometry(0.06, 0.048, 0.1, 8), '#c98f4e', 0, 0.28, 0),
      ...telhas(0.74, 0.6, 0.24, 0.68, TELHADOS[0], 23, VIGA)],
  }),
  sauna: () => ({    // de toras, baixa, com chamine e tina ao lado
    corpo: [caixa(1.32, 0.56, 0.94, PEDRA2, 0, -0.5, 0), ...Array.from({ length: 5 }, (_, i) => caixa(1.24 + (i % 2) * 0.07, 0.09, 0.84 + ((i + 1) % 2) * 0.07, i % 2 ? '#96633a' : TABUA, 0, 0.06 + i * 0.09, 0)),
      ...telhas(1.44, 1.14, 0.42, 0.52, ['#6f9a45', '#5c8733', '#8fb53c'], 29, TABUA), caixa(0.19, 0.42, 0.19, PEDRA, -0.38, 0.72, -0.14), caixa(0.24, 0.05, 0.24, PEDRA2, -0.38, 1.13, -0.14),
      ...porta(0.18, 0.46, 0.18, 0.28), ...barril(0.8, 0.22, 1.25), peca(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 8), '#5fb7c4', 0.8, 0.236, 0.22), caixa(0.36, 0.03, 0.13, VIVA, -0.36, 0.1, 0.56), ...[-0.5, -0.22].map((x) => caixa(0.04, 0.1, 0.11, VIGA2, x, 0, 0.56))],
    luz: [vidro(-0.32, 0.34, 0.455, 0.14, 0.1)], fumaca: [-0.38, 1.2, -0.14],
  }),
  salao: () => ({    // casa comprida do chefe e das festas, com as pontas cruzadas no telhado
    corpo: [...paredes(1.76, 1.12, 0.52, '#c98f4e', 5), ...telhas(1.98, 1.5, 0.92, 0.6, TELHADOS[3], 31, '#a5603a'), ...porta(0, 0.58, 0.3, 0.4), ...[-0.62, 0.62].flatMap((x, i) => janela(x, 0.38, 0.58, i * 2 + 1)),
      ...[-1, 1].flatMap((d) => [-1, 1].map((k) => caixa(0.05, 0.36, 0.05, '#f6cf58', d * 0.99, 1.44, k * 0.07, 0, k * 0.5))), ...[-0.3, 0.3].map((x) => caixa(0.06, 0.52, 0.06, VIVA, x, 0, 0.8)), ...toldo(0.8, 0.34, 0.6, 0.72, ['#d8433f', '#f0dcae'], 6),
      ...barril(-0.86, 0.72), ...poste(0.78, 0.82)],
    luz: [vidro(-0.62, 0.38, 0.585), vidro(0.62, 0.38, 0.585), vidro(0.885, 0.38, 0, 0.16, 0.14, Math.PI / 2)], fumaca: [0, 1.6, 0],
  }),
  pier: () => ({
    corpo: [...Array.from({ length: 13 }, (_, i) => caixa(0.6 + sorte(i, 3) * 0.05, 0.05, 0.14, i % 3 ? TABUA : '#c98f4e', 0, 0.14, -0.94 + i * 0.156)), ...[-0.9, -0.3, 0.3, 0.9].flatMap((z) => [-0.3, 0.3].map((x) => caixa(0.08, 0.85, 0.08, VIGA, x, -0.45, z))),
      ...barril(0.12, 0.7).map((g) => g.translate(0, 0.19, 0)), caixa(0.24, 0.1, 0.84, VIVA, 0.62, 0.01, 0.3), caixa(0.17, 0.02, 0.74, '#5a3524', 0.62, 0.11, 0.3), ...[0.1, 0.5].map((z) => caixa(0.24, 0.03, 0.08, '#e0b06a', 0.62, 0.11, z)), ...[0.74, -0.14].map((z) => caixa(0.07, 0.24, 0.08, VIGA, 0.62, 0.03, z))],
  }),
};

MODELOS.estatua = modeloDeEstatua;
Object.assign(MODELOS, modelosDeOficio({ telhas, porta, janela, toldo, barril, canteiro, vidro }));

/** Cerca do curral, do tamanho que ele tiver, acompanhando o chao; porteira aberta para +z. `alt(x, z)` da a altura do
    chao; `fase` 1 a 3 e a obra: estacas, uma volta de tabuas, cerca quase inteira. */
function cercado(l, p, alt, fase = 0) {
  const m = l / 2 - 0.1, n = p / 2 - 0.1, V = 0.52, r = [], alturas = fase === 1 ? [] : fase === 2 ? [0.13] : [0.13, 0.28];
  const lados = [[-m, -n, m, -n], [-m, -n, -m, n], [m, -n, m, n], [-m, n, -V, n], [V, n, m, n]];
  lados.forEach(([x, z, x2, z2], lado) => {
    const c = Math.hypot(x2 - x, z2 - z), k = Math.max(1, Math.round(c / (fase === 1 ? 1.1 : 0.62)));
    for (let i = 0; i <= k; i++) {
      const a = x + (x2 - x) * i / k, b = z + (z2 - z) * i / k, h = alt(a, b); r.push(caixa(0.065, fase === 1 ? 0.34 : 0.44, 0.065, VIGA, a, h - 0.06, b));
      if (!i || (fase === 3 && lado === 4)) continue;
      const a0 = x + (x2 - x) * (i - 1) / k, b0 = z + (z2 - z) * (i - 1) / k, h0 = alt(a0, b0), d = Math.hypot(a - a0, b - b0);
      for (const y of alturas) r.push(peca(new THREE.BoxGeometry(Math.hypot(d, h - h0) + 0.02, 0.05, 0.035), TABUA, (a + a0) / 2, (h + h0) / 2 + y + 0.025, (b + b0) / 2, -Math.atan2(b - b0, a - a0), 0, Math.atan2(h - h0, d)));
    }
  });
  if (fase) { r.push(...[0, 1, 2].map((i) => caixa(0.56, 0.05, 0.09, '#e0b06a', 0.2, alt(0.2, 0) + (i >> 1) * 0.05, (i % 2) * 0.1))); return r; }
  for (const x of [-V, V]) r.push(caixa(0.09, 0.58, 0.09, VIVA, x, alt(x, n) - 0.06, n));
  // cochos no fundo, um a cada tres celulas; bebedouro e fardos quando ha espaco
  const cocho = (x, z, dentro) => { const h = alt(x, z); r.push(caixa(0.9, 0.1, 0.24, VIGA2, x, h + 0.05, z), caixa(0.82, 0.05, 0.17, dentro, x, h + 0.12, z), ...[-0.36, 0.36].map((d) => caixa(0.06, 0.08, 0.2, VIGA, x + d, h, z))); };
  const quantos = Math.max(1, Math.floor(l / 3.2)); for (let i = 0; i < quantos; i++) cocho((i + 0.5) / quantos * l - l / 2 - (l > 4 ? 0.3 : 0), 0.28 - n, l > 5 && i === quantos - 1 ? '#5fb7c4' : '#e9c45c');
  const fardos = Math.min(6, 1 + Math.round(l * p / 14)); for (let i = 0; i <= fardos; i++) { const x = m - 0.35 - (i / 3 | 0) * 0.3, z = 0.4 - n + (i % 3) * 0.28; r.push(peca(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 9), i % 2 ? '#e9c45c' : '#d8ab43', x, alt(x, z) + 0.13, z, i, 0, Math.PI / 2)); }
  return r;
}

/** Cemiterio: muro baixo de pedras soltas, com dois marcos na entrada. As fases da obra levantam o muro aos poucos. */
function murado(l, p, alt, fase = 0) {
  const m = l / 2 - 0.12, n = p / 2 - 0.12, V = 0.52, r = [], camadas = fase === 1 ? 0 : fase === 2 ? 1 : 2;
  [[-m, -n, m, -n], [-m, -n, -m, n], [m, -n, m, n], [-m, n, -V, n], [V, n, m, n]].forEach(([x, z, x2, z2], lado) => {
    const c = Math.hypot(x2 - x, z2 - z), k = Math.max(2, Math.round(c / 0.27)), g = -Math.atan2(z2 - z, x2 - x);
    for (let i = 0; i <= k; i++) for (let y = 0; y < Math.max(1, camadas); y++) {
      const s = sorte(i + y * 57, lado + 21); if (fase === 1 ? i % 4 : fase === 3 && y && lado > 2) continue; if (y && i === k) continue;
      const f = (i + y * 0.5) / k, a = x + (x2 - x) * f, b = z + (z2 - z) * f;
      r.push(peca(new THREE.BoxGeometry(0.24 + s * 0.06, 0.15 + (y ? 0 : 0.1), 0.17 + s * 0.05), [PEDRA, PEDRA2, '#a4ab8c', '#b4baa8'][Math.floor(s * 4)], a, alt(a, b) + 0.05 + y * 0.15, b, g + (s - 0.5) * 0.2));
    }
  });
  if (fase) { r.push(...Array.from({ length: fase === 3 ? 4 : 9 }, (_, i) => caixa(0.17, 0.11, 0.13, i % 2 ? PEDRA : '#b4baa8', 0.1 + (i % 3) * 0.19, alt(0.2, 0) + ((i / 3) | 0) * 0.11, 0))); return r; }
  for (const x of [-V, V]) r.push(peca(new THREE.CylinderGeometry(0.07, 0.12, 0.72, 5), '#8f9a84', x, alt(x, n) + 0.3, n, x), caixa(0.07, 0.014, 0.02, '#a8412f', x, alt(x, n) + 0.42, n + 0.09), caixa(0.014, 0.16, 0.02, '#a8412f', x, alt(x, n) + 0.3, n + 0.095));
  // caminho de lajes da entrada ao fundo
  for (let i = 0; i < p / 0.42 - 1; i++) { const z = n - 0.1 - i * 0.42, x = (sorte(i, 33) - 0.5) * 0.14; r.push(caixa(0.3 + sorte(i, 34) * 0.12, 0.05, 0.28, i % 2 ? '#b4baa8' : '#a4ab8c', x, alt(x, z) - 0.025, z, sorte(i, 35) * 0.5)); }
  return r;
}

const variante = (b) => (b.tipo === 'casa' ? varianteDaCasa(b) : b.tipo === 'estatua' ? b.figura : 0);
/** As tres cores de telha de uma construcao, para o retrato dela na janela. */
export function telhadoDe(b) {
  return { estatua: PEDRA_DE_ESTATUA, guilda: TELHA_GUILDA, defumadouro: TELHA_FUMO, moinho: TELHA_MOINHO, forno: TELHA_FORNO, tecelagem: TELHA_TEAR, armazem: TELHADOS[2], igreja: TELHADOS[1], salao: TELHADOS[3], poco: TELHADOS[0], cemiterio: [PEDRA, PEDRA2, '#b4baa8'], curral: [TABUA, VIGA, '#c98f4e'], sauna: ['#6f9a45', '#5c8733', '#8fb53c'], oficina: ['#5b6b80', '#47556a', '#7c8da0'], celeiro: ['#a0713f', '#825832', '#bd8c50'] }[b.tipo] || TELHADOS[variante(b) % 5];
}

export function criarConstrucoes(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), modelos = {}, vivas = new Map();
  const mat = materialNeve({ vertexColors: true }), velho = materialNeve({ vertexColors: true, color: '#8f958a' });
  const luz = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0 }); luz.color.setScalar(1.6);
  // obra em tres fases: 1 tabuas e estacas, 2 vigas e porta, 3 casa em pe com andaime
  const MEDIDA = { casa: [1.42, 0.8, 0.6, 0.62], celeiro: [1.6, 1, 0.72, 0.74], armazem: [1.12, 0.9, 0.95, 0.56], oficina: [1.24, 0.86, 0.6, 0.54], igreja: [1.6, 1.1, 1, 0.9], poco: [0.5, 0.5, 0.6, 0.2], sauna: [1.24, 0.84, 0.48, 0.42], salao: [1.76, 1.12, 0.6, 0.92], moinho: [1.06, 0.94, 0.93, 0.7], forno: [1.2, 0.8, 0.58, 0.54], tecelagem: [1.2, 0.8, 0.6, 0.58], defumadouro: [0.9, 0.8, 0.8, 0.6], guilda: [1.3, 0.84, 0.95, 0.7] };
  const obras = {};
  const pilha = (x, z, n) => Array.from({ length: n }, (_, i) => caixa(0.56 - (i % 2) * 0.05, 0.05, 0.09, ['#e0b06a', TABUA, '#c98f4e'][i % 3], x + (i % 2) * 0.03, ((i / 3) | 0) * 0.055, z + (i % 3) * 0.1));
  function etapa(tipo, fase, n) {
    const k = `${tipo}${fase}${n}`; if (obras[k]) return obras[k];
    if (tipo === 'ponte' || tipo === 'pier') {
      const c = tipo === 'ponte' ? n + 0.8 : 1.8, postes = [-0.3, 0.3].flatMap((x) => Array.from({ length: Math.ceil(c) + 1 }, (_, i) => caixa(0.08, 0.72, 0.08, VIGA, x, -0.5, -c / 2 + i * c / Math.ceil(c))));
      const r = fase === 1 ? postes.filter((_, i) => i % 3 === 0) : [...postes, ...[-0.3, 0.3].map((x) => caixa(0.07, 0.08, c, VIGA2, x, 0.07, 0)), ...(fase === 3 ? Array.from({ length: Math.round(c / 0.3) }, (_, i) => caixa(0.6, 0.05, 0.13, TABUA, 0, 0.14, -c / 2 + 0.07 + i * 0.3)) : [])];
      return (obras[k] = juntar(r));
    }
    if (tipo === 'poco') {
      const pedras = Array.from({ length: fase === 1 ? 5 : 10 }, (_, i) => peca(new THREE.BoxGeometry(0.17, fase === 1 ? 0.12 : 0.24, 0.09), i % 2 ? PEDRA : '#a4ab8c', Math.sin(i * 0.6283) * 0.24, fase === 1 ? 0.06 : 0.12, Math.cos(i * 0.6283) * 0.24, i * 0.6283));
      return (obras[k] = juntar([peca(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10), '#5a4030', 0, 0.02, 0), ...pedras, ...(fase === 3 ? [-0.27, 0.27].map((x) => caixa(0.05, 0.68, 0.05, VIGA, x, 0, 0)) : []), ...pilha(0.42, 0.05, 3)]));
    }
    if (tipo === 'estatua') return (obras[k] = juntar(obraDeEstatua(fase)));
    const [l, p, a, t] = MEDIDA[tipo] || MEDIDA.casa, cantos = [-1, 0, 1].flatMap((i) => [-1, 1].map((j) => [i * l / 2, j * p / 2]));
    let r;
    if (fase === 1) r = [caixa(l + 0.1, 0.03, p + 0.1, '#8a6a42', 0, 0, 0), ...cantos.map(([x, z]) => caixa(0.05, 0.2, 0.05, VIVA, x, 0, z)), ...pilha(-0.2, -0.15, 9), ...pilha(0.42, 0.12, 6), ...barril(-0.55, 0.22, 0.8)];
    else if (fase === 2) {
      const h = Math.hypot(t, p / 2), inc = Math.atan2(t, p / 2);
      r = [caixa(l + 0.08, 0.1, p + 0.08, PEDRA, 0, 0, 0), ...cantos.map(([x, z]) => caixa(0.07, a, 0.07, VIGA, x, 0.05, z)), ...[-1, 1].map((d) => caixa(l + 0.05, 0.06, 0.06, VIVA, 0, a, d * p / 2)), ...[-1, 0, 1].map((i) => caixa(0.06, 0.06, p, VIGA2, i * l / 2, a, 0)),
        ...[-1, -0.33, 0.33, 1].flatMap((i) => [-1, 1].map((d) => peca(new THREE.BoxGeometry(0.05, 0.05, h), '#e0b06a', i * l / 2, a + t / 2 + 0.03, d * p / 4, 0, d * inc))), caixa(l + 0.05, 0.06, 0.06, VIVA, 0, a + t, 0),
        ...porta(-l * 0.3, p / 2 + 0.02), ...pilha(0.35, p / 2 + 0.16, 4)];
    } else {
      const z = p / 2 + 0.2, y = a * 0.62;
      r = [...[-1, 0, 1].map((i) => caixa(0.04, a + 0.35, 0.04, '#e0b06a', i * l / 2, 0, z)), caixa(l + 0.1, 0.035, 0.17, TABUA, 0, y, z - 0.06), caixa(l + 0.1, 0.035, 0.035, '#e0b06a', 0, a + 0.3, z), ...pilha(l / 2 + 0.12, -0.1, 3)];
    }
    return (obras[k] = juntar(r));
  }
  const compr = (b) => (b.tipo === 'ponte' ? Math.max(b.largura, b.altura) : 0);
  /** Altura do chao em um ponto da construcao, a contar do piso dela. */
  const altLocal = (b, h) => { const g = -(b.rotacao || 0) * Math.PI / 2, co = Math.cos(g), se = Math.sin(g), cx = b.x + b.largura / 2, cy = b.y + b.altura / 2; return (x, z) => Math.max(0.02, terreno.altura(cx + x * co + z * se, cy - x * se + z * co)) - h; };
  let geoRoda = null;
  /** Curral e cemiterio: cada um tem a sua forma, refeita quando cresce. */
  const cercas = new Map();
  function curral(b, h) {
    const k = `${b.x},${b.y},${b.largura}x${b.altura},${b.rotacao}`; let c = cercas.get(b.id);
    if (!c || c.k !== k) {
      if (c) for (const g of Object.values(c.fases)) g.dispose();
      c = { k, fases: {}, medida: b.rotacao % 2 ? [b.altura, b.largura] : [b.largura, b.altura], alt: altLocal(b, h) }; cercas.set(b.id, c);
    }
    return (fase) => (c.fases[fase] ??= juntar((b.tipo === 'curral' ? cercado : murado)(...c.medida, c.alt, fase)));
  }
  const modelo = (b) => {
    const v = variante(b), k = b.tipo + v + '-' + compr(b);
    if (!modelos[k]) { const m = (MODELOS[b.tipo] || MODELOS.casa)(v || compr(b)); modelos[k] = { corpo: juntar(m.corpo), luz: m.luz && juntar(m.luz), fumaca: m.fumaca }; }
    return modelos[k];
  };

  // seta sobre a construcao escolhida
  const seta = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffd84a' }));
  seta.visible = false; grupo.add(seta);
  let escolhida = null, corria = null;
  const ALTURA = { igreja: 4.1, pier: 0.9, ponte: 1.1, celeiro: 1.9, armazem: 1.95, oficina: 1.8, poco: 1.2, curral: 0.9, cemiterio: 0.9, sauna: 1.5, salao: 1.95, moinho: 2, forno: 1.6, tecelagem: 1.65, defumadouro: 1.75, guilda: 2.05, estatua: 1.65 };

  // fumaca das lareiras, em bolinhas de pixel
  const MAX = 900, pf = new Float32Array(MAX * 3), fases = new Float32Array(MAX), geoF = new THREE.BufferGeometry();
  geoF.setAttribute('position', new THREE.BufferAttribute(pf, 3)); geoF.setAttribute('fase', new THREE.BufferAttribute(fases, 1));
  const matF = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...comum, uEscala: { value: 10 } },
    vertexShader: `attribute float fase; uniform float uTempo,uEscala; varying float vA;
      void main(){ float f=fract(fase+uTempo*.09); vec3 p=position; p.y+=f*1.7; p.x+=f*f*.8+sin(f*7.+fase*20.)*.07;
      vA=1.-f; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=uEscala*(.1+f*.2); }`,
    fragmentShader: `uniform float uNoite; varying float vA; void main(){ if(length(gl_PointCoord-.5)>.5) discard; gl_FragColor=vec4(mix(vec3(.75,.74,.68),vec3(.12,.15,.2),uNoite),vA*.6); }`,
  });
  const fumaca = new THREE.Points(geoF, matF); fumaca.frustumCulled = false; grupo.add(fumaca);

  function atualizar(mundo) {
    const vistos = new Set(), focos = [];
    for (const b of mundo.construcoes) {
      vistos.add(b.id);
      const cx = b.x + b.largura / 2, cy = b.y + b.altura / 2, eCurral = CERCADO.has(b.tipo), m = eCurral ? {} : modelo(b);
      let v = vivas.get(b.id);
      const medida = `${b.x},${b.y},${b.largura}x${b.altura}`; if (v && eCurral && v.medida !== medida) { grupo.remove(v); v.chao.geometry.dispose(); v = null; }
      if (!v) {
        v = new THREE.Group(); v.tipo = b.tipo; v.medida = medida;
        let h = 0; for (const [i, j] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.4], [0, -0.4]]) h += terreno.altura(cx + i, cy + j) / 5;
        v.position.set(cx - N / 2, b.tipo === 'ponte' || b.tipo === 'pier' ? nivelDoTablado(terreno, b) : Math.max(h, 0.02), cy - N / 2); v.rotation.y = -(b.rotacao || 0) * Math.PI / 2;
        if (eCurral) {
          m.corpo = curral(b, v.position.y)(0);
          v.chao = new THREE.Mesh(new THREE.PlaneGeometry(b.rotacao % 2 ? b.altura : b.largura, b.rotacao % 2 ? b.largura : b.altura).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ visible: false })); v.add(v.chao);   // so para o clique acertar dentro da cerca
        }
        v.corpo = new THREE.Mesh(m.corpo, mat); v.corpo.castShadow = v.corpo.receiveShadow = true;
        v.obra = new THREE.Mesh(m.corpo, mat); v.obra.castShadow = true; v.add(v.corpo, v.obra);
        if (b.tipo === 'moinho') {
          const { rel, longe } = rodaDoMoinho(terreno, b), { pecas, nivel } = formaDaLevada(rel, longe, altLocal(b, v.position.y)), eixo = new THREE.Group(), [i, j] = [[0, 1], [-1, 0], [0, -1], [1, 0]][rel];
          v.levada = new THREE.Mesh(juntar(pecas), mat); v.levada.receiveShadow = true;
          v.roda = new THREE.Mesh(geoRoda ??= juntar(formaDaRoda()), mat); v.roda.castShadow = true; eixo.add(v.roda); eixo.position.set(i * 0.8, nivel + RAIO_RODA - 0.07, j * 0.8); eixo.rotation.y = i ? 0 : Math.PI / 2; v.add(v.levada, eixo);
        }
        if (m.luz) { v.luz = new THREE.Mesh(m.luz, luz.clone()); v.add(v.luz); }
        v.updateMatrixWorld(); vivas.set(b.id, v); grupo.add(v);
      }
      const obra = b.estado === 'obra', fase = b.fase || (b.progresso < 1 / 3 ? 1 : b.progresso < 2 / 3 ? 2 : 3);
      const deAgua = b.tipo === 'ponte' || b.tipo === 'pier';
      v.obra.visible = obra; if (obra) v.obra.geometry = eCurral ? curral(b, v.position.y)(fase) : etapa(b.tipo, fase, compr(b));
      v.corpo.visible = !obra || (fase === 3 && !deAgua && !eCurral && b.tipo !== 'poco');
      v.corpo.material = b.estado === 'abandonada' ? velho : mat;
      v.pronta = b.estado === 'pronta'; if (v.roda) v.roda.visible = v.levada.visible = v.corpo.visible;
      if (m.fumaca && b.estado === 'pronta') for (const f of [m.fumaca].flat(typeof m.fumaca[0] === 'number' ? 0 : 1)) focos.push(new THREE.Vector3(...f).applyMatrix4(v.matrixWorld));
    }
    for (const [id, v] of vivas) if (!vistos.has(id)) { grupo.remove(v); vivas.delete(id); v.levada?.geometry.dispose(); const c = cercas.get(id); if (c) { for (const g of Object.values(c.fases)) g.dispose(); cercas.delete(id); } }
    let n = 0;
    focos.forEach((f, i) => { for (let q = 0; q < 6 && n < MAX; q++, n++) { pf.set([f.x, f.y, f.z], n * 3); fases[n] = q / 6 + sorte(i, q) * 0.13; } });
    geoF.setDrawRange(0, n); geoF.attributes.position.needsUpdate = geoF.attributes.fase.needsUpdate = true;
  }
  return {
    grupo, atualizar, aoBater: null,
    escolher(id) { escolhida = id; },
    /** Construcao atingida pelo raio, ou null. */
    em(raio) {
      let melhor = null, d = Infinity;
      for (const [id, v] of vivas) for (const m of [v.corpo, v.obra, v.chao]) {
        if (!m?.visible) continue;
        const h = raio.intersectObject(m, false)[0]; if (h && h.distance < d) { d = h.distance; melhor = id; }
      }
      return melhor;
    },
    quadro(hora, noite, pxPorCelula) {
      const v = vivas.get(escolhida); seta.visible = !!v;
      if (v) { seta.position.copy(v.position); seta.position.y += (ALTURA[v.tipo] || 1.75) + Math.sin(comum.uTempo.value * 3) * 0.08; }
      for (const [id, k] of vivas) if (k.luz) { const l = k.pronta ? lampiao(id, hora, noite) : 0; k.luz.visible = l > 0.02; k.luz.material.opacity = l; }
      // a roda gira com o rio: mais depressa na cheia, parada quando ele gela
      const gira = (comum.uCorre.value - (corria ?? comum.uCorre.value)) * (1 - comum.uGelo.value) * 0.9; corria = comum.uCorre.value;
      for (const k of vivas.values()) if (k.roda && k.pronta && gira) { const antes = Math.floor(k.roda.rotation.x * 6 / Math.PI / 2); k.roda.rotation.x += gira; if (Math.floor(k.roda.rotation.x * 6 / Math.PI / 2) !== antes) this.aoBater?.('roda', k.position); }
      matF.uniforms.uEscala.value = pxPorCelula;
    },
  };
}
