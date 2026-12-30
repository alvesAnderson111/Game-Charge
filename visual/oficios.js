// Moinho de agua, forno, tecelagem e defumadouro: as formas, a roda com a levada e o lugar de quem trabalha em cada um.
import * as THREE from './lib/three.module.js';
import { peca, caixa, sorte } from './geometria.js';

const VIGA = '#8a4a26', VIGA2 = '#6b3820', VIVA = '#c8692f', PEDRA = '#8f9a84', PEDRA2 = '#75836f', PEDRA3 = '#a4ab8c', TABUA = '#b07a42', CLARA = '#e0b06a', AGUA = '#5fb7c4', AGUA2 = '#8fd6d8', CREME = '#f4eeda';
const LAS = ['#c9453b', '#3f6fc4', '#e0a030', '#4d9a58', '#f4eeda'];
const cil = (r0, r1, a, cor, x, y, z, rx = 0, rz = 0, n = 9) => peca(new THREE.CylinderGeometry(r0, r1, a, n), cor, x, y, z, 0, rx, rz);
const pao = (x, y, z, i = 0) => peca(new THREE.SphereGeometry(0.05, 7, 5).scale(1.25, 0.75, 1), i % 2 ? '#c98238' : '#dba052', x, y, z, i);
const saco = (x, z, cor = CREME) => [cil(0.075, 0.1, 0.17, cor, x, 0.085, z, 0, 0, 7), cil(0.05, 0.03, 0.05, '#d9c9a0', x, 0.19, z, 0, 0, 6)];

export const TELHA_MOINHO = ['#b0713c', '#8f5a30', '#cc9150'], TELHA_FORNO = ['#d8433f', '#b93040', '#ec6a55'], TELHA_FUMO = ['#6f5a4a', '#584638', '#8a7260'], TELHA_TEAR = ['#7a5fc0', '#6149a0', '#9c84d8'], TELHA_GUILDA = ['#2b7f8c', '#1f6472', '#4fa3ac'];

/** Onde cada um fica, no chao da construcao (porta para +z): [x, z, para onde olha x, z]. O primeiro e o da tarefa principal. */
export const POSTOS = {
  moinho: [[-0.3, 0.92, -0.3, 0.5], [0.42, 0.95, 0.42, 2]],
  forno: [[0.5, 0.96, 0.5, 0.4], [-0.34, 0.92, -0.34, 0.5]],
  defumadouro: [[0.5, 0.94, 0.5, 0.3], [-0.3, 0.92, -0.3, 0.4]],
  tecelagem: [[-0.32, 0.92, -0.32, 0.4], [0.42, 0.95, 0.42, 2]],
};
/** Aula na frente da sede da guilda: quem ensina fica junto da bancada, e os alunos, em meia roda diante dele. */
export const AULA = { mestre: [0.36, 0.98], alunos: [[0.1, 1.5], [0.62, 1.6], [-0.3, 1.2], [1.02, 1.3]] };

/** Usa as mesmas telhas, portas e janelas das outras casas da vila. */
export const modelosDeOficio = ({ telhas, porta, janela, toldo, barril, canteiro, vidro }) => ({
  moinho: () => ({    // pedra embaixo, tabuas em cima, telhado bem inclinado
    corpo: [caixa(1.14, 1, 0.94, PEDRA, 0, -0.52, -0.08), ...Array.from({ length: 15 }, (_, i) => caixa(0.14 + sorte(i, 2) * 0.05, 0.08, 0.03, i % 3 ? PEDRA3 : PEDRA2, -0.46 + (i % 5) * 0.22 + ((i / 5 | 0) % 2) * 0.05, 0.05 + (i / 5 | 0) * 0.14, 0.395)),
      caixa(1.2, 0.07, 1, VIGA, 0, 0.47, -0.08), caixa(1.06, 0.4, 0.86, '#c98f4e', 0, 0.54, -0.08), ...Array.from({ length: 8 }, (_, i) => caixa(0.03, 0.4, 0.02, VIGA2, -0.49 + i * 0.14, 0.54, 0.355)),
      ...telhas(1.3, 1.2, 0.7, 0.93, TELHA_MOINHO, 41, '#c98f4e').map((g) => g.translate(0, 0, -0.08)), ...porta(0.1, 0.4, 0.2, 0.32), ...janela(-0.12, 0.78, 0.365, 3), caixa(0.05, 0.05, 0.3, VIGA2, 0.3, 1.24, 0.5), caixa(0.012, 0.3, 0.012, '#e6d3a8', 0.3, 0.95, 0.62), cil(0.05, 0.06, 0.12, CREME, 0.3, 0.9, 0.62),
      // a moega por onde entra o grao, a gamela onde cai a farinha e uma mo velha encostada
      peca(new THREE.CylinderGeometry(0.17, 0.07, 0.17, 4), TABUA, -0.3, 0.42, 0.56, Math.PI / 4), cil(0.15, 0.15, 0.07, '#b4baa8', -0.3, 0.27, 0.56), cil(0.16, 0.17, 0.09, PEDRA2, -0.3, 0.19, 0.56), ...[-0.14, 0.14].map((x) => caixa(0.05, 0.16, 0.24, VIGA, -0.3 + x, 0, 0.56)), peca(new THREE.ConeGeometry(0.1, 0.07, 4), '#e9c45c', -0.3, 0.52, 0.56, Math.PI / 4),
      cil(0.16, 0.16, 0.06, '#b4baa8', -0.56, 0.16, 0.5, Math.PI / 2 - 0.3), cil(0.04, 0.04, 0.07, PEDRA2, -0.56, 0.16, 0.51, Math.PI / 2 - 0.3)],
    luz: [vidro(-0.12, 0.78, 0.37)],
  }),
  forno: () => ({    // casa pequena com a cupula de barro do lado, boca para a frente
    corpo: [caixa(1.08, 0.6, 0.82, PEDRA2, -0.14, -0.48, -0.1), caixa(1, 0.48, 0.74, '#dcbf8c', -0.14, 0.1, -0.1), ...[-0.64, -0.14, 0.36].flatMap((x) => [caixa(0.055, 0.48, 0.04, VIVA, x, 0.1, 0.275), caixa(0.055, 0.48, 0.04, VIVA, x, 0.1, -0.475)]), caixa(1.06, 0.06, 0.8, VIGA, -0.14, 0.55, -0.1),
      ...telhas(1.2, 1.06, 0.54, 0.6, TELHA_FORNO, 43, '#dcbf8c').map((g) => g.translate(-0.14, 0, -0.1)), ...porta(-0.02, 0.28, 0.18, 0.32),
      caixa(0.74, 0.2, 0.74, PEDRA, 0.5, -0.02, 0.18), ...Array.from({ length: 5 }, (_, i) => caixa(0.13, 0.07, 0.03, i % 2 ? PEDRA3 : PEDRA2, 0.2 + i * 0.15, 0.05, 0.555)), peca(new THREE.SphereGeometry(0.35, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#c77b4c', 0.5, 0.17, 0.16), peca(new THREE.SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#d8935f', 0.5, 0.35, 0.16),
      caixa(0.3, 0.26, 0.1, '#a85f3a', 0.5, 0.17, 0.48), caixa(0.2, 0.17, 0.12, '#2b1a18', 0.5, 0.18, 0.485), caixa(0.36, 0.04, 0.16, PEDRA3, 0.5, 0.15, 0.56), caixa(0.17, 0.6, 0.17, PEDRA, 0.5, 0.42, -0.06), caixa(0.23, 0.05, 0.23, PEDRA2, 0.5, 1.02, -0.06),
      // mesa da massa debaixo do toldo
      ...toldo(0.62, 0.36, 0.62, 0.42, ['#d8433f', '#f0dcae'], 6).map((g) => g.translate(-0.36, 0, 0)), caixa(0.5, 0.035, 0.22, CLARA, -0.36, 0.19, 0.56), ...[-0.2, 0.2].map((x) => caixa(0.04, 0.19, 0.18, VIGA, -0.36 + x, 0, 0.56)), peca(new THREE.SphereGeometry(0.07, 8, 5).scale(1.3, 0.6, 1), CREME, -0.32, 0.245, 0.57), peca(new THREE.SphereGeometry(0.045, 7, 5).scale(1, 0.7, 1), CREME, -0.18, 0.24, 0.55), pao(-0.53, 0.255, 0.52, 1), pao(-0.54, 0.255, 0.61, 2),
      ...[0, 1, 2, 3, 4].map((i) => cil(0.035, 0.035, 0.24, i % 2 ? VIGA : '#8a5a35', 0.94, 0.04 + (i / 3 | 0) * 0.065, 0 + (i % 3) * 0.075 + (i / 3 | 0) * 0.035, 0, Math.PI / 2, 7))],
    luz: [peca(new THREE.BoxGeometry(0.16, 0.11, 0.05), '#ff8a3a', 0.5, 0.24, 0.525)], fumaca: [0.5, 1.1, -0.06],
  }),
  defumadouro: () => ({    // cabana alta de tabuas, com fresta na cumeeira por onde sai a fumaca, e um varal ao lado
    corpo: [caixa(0.94, 0.6, 0.84, PEDRA2, -0.24, -0.48, -0.08), ...Array.from({ length: 8 }, (_, i) => [0.35, -0.51].map((z) => caixa(0.105, 0.72, 0.035, ['#7d5a40', '#6b4a34', '#8f6a4a'][i % 3], -0.62 + i * 0.11, 0.1, z))).flat(), ...Array.from({ length: 7 }, (_, i) => [-0.68, 0.2].map((x) => caixa(0.035, 0.72, 0.115, ['#7d5a40', '#6b4a34', '#8f6a4a'][(i + 1) % 3], x, 0.1, -0.44 + i * 0.12))).flat(), caixa(0.94, 0.05, 0.9, VIGA, -0.24, 0.8, -0.08),
      ...telhas(1.06, 1.08, 0.56, 0.84, TELHA_FUMO, 53, '#6b4a34').map((g) => g.translate(-0.24, 0, -0.08)), caixa(0.6, 0.1, 0.2, '#2b1f1a', -0.24, 1.4, -0.08), ...[-1, 1].map((d) => peca(new THREE.BoxGeometry(0.74, 0.03, 0.19), TELHA_FUMO[2], -0.24, 1.56, -0.08 + d * 0.08, 0, d * 0.5)),
      // porta aberta: la dentro o fogo baixo e peixes na sombra
      caixa(0.34, 0.5, 0.03, VIVA, -0.3, 0.08, 0.36), caixa(0.27, 0.45, 0.045, '#241815', -0.3, 0.08, 0.36), ...[-0.38, -0.3, -0.22].map((x, i) => caixa(0.035, 0.12, 0.02, i % 2 ? '#a8643c' : '#c98a55', x, 0.36, 0.385)), caixa(0.3, 0.02, 0.02, TABUA, -0.3, 0.485, 0.385),
      // varal: a carne fica sempre; os peixes sao a pilha do estoque
      ...[0.28, 0.9].flatMap((x) => [caixa(0.05, 0.62, 0.05, VIGA, x, 0, 0.42), caixa(0.05, 0.7, 0.05, VIGA, x, 0, 0.06)]), ...[0.28, 0.9].map((x) => caixa(0.05, 0.05, 0.42, VIGA2, x, 0.6, 0.24)), ...[0.36, 0.12].map((z) => cil(0.016, 0.016, 0.62, CLARA, 0.59, 0.56, z, 0, Math.PI / 2, 6)),
      ...[0.4, 0.58, 0.76].flatMap((x, i) => [caixa(0.012, 0.07, 0.012, '#e6d3a8', x, 0.49, 0.12), peca(new THREE.SphereGeometry(0.055, 7, 5).scale(0.85, 1.45, 0.75), i % 2 ? '#8f3f2c' : '#a84a34', x, 0.42, 0.12), caixa(0.02, 0.06, 0.02, CREME, x, 0.3, 0.12)]),
      ...[0, 1, 2, 3, 4].map((i) => cil(0.035, 0.035, 0.24, i % 2 ? VIGA : '#8a5a35', -0.82, 0.04 + (i / 3 | 0) * 0.065, -0.2 + (i % 3) * 0.075 + (i / 3 | 0) * 0.035, 0, Math.PI / 2, 7)), ...barril(-0.72, 0.52, 0.95)],
    luz: [peca(new THREE.BoxGeometry(0.17, 0.07, 0.05), '#ff8a3a', -0.3, 0.13, 0.37)], fumaca: [[-0.44, 1.5, -0.08], [-0.04, 1.5, -0.08]],
  }),
  guilda: () => ({    // casa alta de oficio: pedra embaixo, paredes claras com vigas, estandartes, placa e uma bancada de aula na frente
    corpo: [caixa(1.4, 0.72, 0.9, PEDRA2, 0, -0.5, -0.12), ...Array.from({ length: 14 }, (_, i) => caixa(0.15 + sorte(i, 5) * 0.05, 0.08, 0.03, i % 3 ? PEDRA3 : PEDRA, -0.6 + (i % 7) * 0.2, 0.03 + (i / 7 | 0) * 0.1, 0.335)),
      caixa(1.3, 0.72, 0.8, '#ead9b0', 0, 0.22, -0.12), ...[-0.65, -0.22, 0.22, 0.65].flatMap((x) => [caixa(0.06, 0.72, 0.05, VIGA, x, 0.22, 0.285), caixa(0.06, 0.72, 0.05, VIGA, x, 0.22, -0.525)]), caixa(1.36, 0.06, 0.05, VIGA, 0, 0.56, 0.29), caixa(1.4, 0.07, 0.88, VIVA, 0, 0.92, -0.12),
      ...telhas(1.56, 1.16, 0.7, 0.98, TELHA_GUILDA, 53, '#ead9b0').map((g) => g.translate(0, 0, -0.12)), ...[-0.74, 0.74].map((x) => cil(0.03, 0.015, 0.2, '#f0c24c', x, 1.74, -0.12)),
      ...porta(0, 0.24, 0.22, 0.36), ...janela(-0.43, 0.7, 0.29, 2), ...janela(0.43, 0.7, 0.29, 2), caixa(0.17, 0.44, 0.17, PEDRA, -0.44, 1.12, -0.36), caixa(0.22, 0.05, 0.22, PEDRA2, -0.44, 1.55, -0.36),
      // estandartes dos dois lados da porta, com uma faixa dourada e a ponta em V
      ...[-0.22, 0.22].flatMap((x) => [cil(0.012, 0.012, 0.2, '#f0c24c', x, 0.86, 0.33, 0, Math.PI / 2, 6), caixa(0.16, 0.36, 0.015, '#b8323a', x, 0.49, 0.33), caixa(0.16, 0.035, 0.02, '#f0c24c', x, 0.76, 0.33), caixa(0.07, 0.09, 0.02, '#f0c24c', x, 0.6, 0.33), ...[-0.05, 0.05].map((d) => caixa(0.06, 0.06, 0.015, '#b8323a', x + d, 0.44, 0.33))]),
      // placa pendurada na quina, com o martelo da guilda
      caixa(0.04, 0.04, 0.36, VIGA2, 0.68, 0.86, 0.42), ...[0.36, 0.54].map((z) => caixa(0.012, 0.09, 0.012, '#e6d3a8', 0.68, 0.78, z)), caixa(0.035, 0.24, 0.27, VIGA2, 0.68, 0.55, 0.45), caixa(0.045, 0.2, 0.23, CLARA, 0.68, 0.57, 0.45), caixa(0.055, 0.13, 0.025, VIGA2, 0.68, 0.59, 0.45), caixa(0.055, 0.05, 0.12, '#5b6b80', 0.68, 0.7, 0.45),
      // bancada de aula com ferramentas e uma peca pela metade
      caixa(0.56, 0.035, 0.2, CLARA, 0.36, 0.2, 0.62), ...[0.13, 0.59].flatMap((x) => [0.55, 0.69].map((z) => caixa(0.035, 0.2, 0.035, VIGA, x, 0, z))), caixa(0.14, 0.025, 0.025, VIGA2, 0.22, 0.235, 0.62), caixa(0.03, 0.045, 0.07, '#5b6b80', 0.16, 0.235, 0.62), caixa(0.1, 0.06, 0.09, TABUA, 0.4, 0.235, 0.62), cil(0.04, 0.03, 0.07, '#3f6fc4', 0.55, 0.27, 0.62),
      ...canteiro(-0.52, 0.42, 6, 9)],
    luz: [vidro(-0.43, 0.7, 0.295), vidro(0.43, 0.7, 0.295)], fumaca: [-0.44, 1.62, -0.36],
  }),
  tecelagem: () => ({    // tear de pesos encostado na parede e panos secando no varal
    corpo: [caixa(1.28, 0.6, 0.82, PEDRA2, 0, -0.48, -0.1), caixa(1.2, 0.5, 0.74, '#e4d8b4', 0, 0.1, -0.1), ...[-0.6, -0.02, 0.6].flatMap((x) => [caixa(0.055, 0.5, 0.04, VIGA, x, 0.1, 0.275), caixa(0.055, 0.5, 0.04, VIGA, x, 0.1, -0.475)]), caixa(1.26, 0.06, 0.8, VIVA, 0, 0.57, -0.1),
      ...telhas(1.42, 1.08, 0.58, 0.62, TELHA_TEAR, 47, '#e4d8b4').map((g) => g.translate(0, 0, -0.1)), ...porta(0.14, 0.28, 0.18, 0.33), ...janela(0.42, 0.37, 0.28, 2), caixa(0.15, 0.42, 0.15, PEDRA, -0.4, 0.86, -0.3), caixa(0.2, 0.05, 0.2, PEDRA2, -0.4, 1.27, -0.3),
      // tear: dois esteios, o rolo, o pano ja feito, os fios e os pesos
      ...[-0.21, 0.21].map((x) => caixa(0.045, 0.56, 0.05, VIGA2, -0.32 + x, 0, 0.5, 0, -0.12)), cil(0.03, 0.03, 0.52, CLARA, -0.32, 0.54, 0.45, 0, Math.PI / 2), caixa(0.34, 0.2, 0.02, '#c9453b', -0.32, 0.33, 0.475, 0, -0.12), ...[0.36, 0.43, 0.49].map((y) => caixa(0.345, 0.025, 0.026, '#f0c24c', -0.32, y, 0.475)), caixa(0.46, 0.025, 0.03, CLARA, -0.32, 0.24, 0.53),
      ...Array.from({ length: 9 }, (_, i) => caixa(0.012, 0.26, 0.012, CREME, -0.48 + i * 0.04, 0.08, 0.51)), ...Array.from({ length: 5 }, (_, i) => cil(0.026, 0.026, 0.025, '#b8654a', -0.48 + i * 0.08, 0.07, 0.51, Math.PI / 2)),
      // varal do lado
      ...[-0.42, 0.36].map((z) => caixa(0.04, 0.58, 0.04, VIGA, 0.82, 0, z)), caixa(0.012, 0.012, 0.78, '#e6d3a8', 0.82, 0.55, -0.03), ...[0, 1, 2].map((i) => caixa(0.02, 0.3 - i % 2 * 0.07, 0.19, LAS[i], 0.82, 0.255 + i % 2 * 0.07, -0.27 + i * 0.24)),
      caixa(0.34, 0.03, 0.13, CLARA, 0.42, 0.08, 0.6), ...[0.29, 0.55].map((x) => caixa(0.03, 0.08, 0.11, VIGA, x, 0, 0.6)), ...canteiro(-0.7, 0.2, 5, 6)],
    luz: [vidro(0.42, 0.37, 0.285)], fumaca: [-0.4, 1.34, -0.3],
  }),
});

/** Roda de pas, com o eixo em x. */
export const RAIO_RODA = 0.44;
export function formaDaRoda() {
  const r = [cil(0.05, 0.05, 0.5, VIGA2, 0, 0, 0, 0, Math.PI / 2, 8)], n = 12, c = 2 * Math.PI * RAIO_RODA * 0.86 / n;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, y = Math.cos(a), z = Math.sin(a), R = RAIO_RODA * 0.86;
    for (const x of [-0.095, 0.095]) { r.push(peca(new THREE.BoxGeometry(0.03, 0.055, c * 1.06), i % 2 ? TABUA : VIVA, x, y * R, z * R, 0, a)); if (i % 2) r.push(peca(new THREE.BoxGeometry(0.025, R, 0.03), VIGA, x, y * R / 2, z * R / 2, 0, a)); }
    r.push(peca(new THREE.BoxGeometry(0.18, RAIO_RODA * 0.26, 0.022), i % 2 ? CLARA : TABUA, 0, y * RAIO_RODA * 0.92, z * RAIO_RODA * 0.92, 0, a));
  }
  return r;
}
/** Tanque da roda e a levada que o liga ao rio, no chao do moinho. `longe` e a distancia do meio do predio ate a agua. */
export function formaDaLevada(rel, longe, alt) {
  const [i, j] = [[0, 1], [-1, 0], [0, -1], [1, 0]][rel], giro = i ? 0 : Math.PI / 2, r = [], em = (s, w) => [i * s - j * w, j * s + i * w];
  let nivel = -9; for (const s of [0.62, 0.78, 0.95]) for (const w of [-0.55, 0, 0.55]) nivel = Math.max(nivel, alt(...em(s, w)));
  nivel = Math.min(nivel, 0.12) + 0.025; const por = (l, a, p, cor, s, y, w) => { const [x, z] = em(s, w); r.push(peca(new THREE.BoxGeometry(l, a, p), cor, x, y, z, giro)); };
  por(0.3, 0.3, 1.1, AGUA, 0.78, nivel - 0.15, 0); for (let k = 0; k < 5; k++) por(0.12, 0.012, 0.05, AGUA2, 0.72 + (k % 2) * 0.1, nivel + 0.004, -0.42 + k * 0.21);
  for (let k = 0; k < 5; k++) for (const s of k === 2 ? [] : [0.98]) por(0.12, 0.4, 0.2, k % 2 ? PEDRA : PEDRA3, s, nivel - 0.15, -0.46 + k * 0.23);
  for (const w of [-0.6, 0.6]) por(0.42, 0.4, 0.11, PEDRA2, 0.8, nivel - 0.15, w);
  for (const w of [-0.14, 0.14]) por(0.06, 0.62, 0.06, VIGA2, 1.0, nivel + 0.08, w * 0 + Math.sign(w) * 0.05);   // cavalete que segura o eixo
  let y = nivel; const n = Math.max(0, Math.ceil((longe + 0.25 - 0.92) / 0.2));
  for (let k = 0; k < n; k++) {
    const s = 0.98 + k * 0.2; y = Math.max(Math.min(y, alt(...em(s, 0)) + 0.045), -0.6);
    por(0.215, 0.2, 0.26, k % 2 ? AGUA : '#6cc0ca', s, y - 0.1, 0); if (k % 2) por(0.06, 0.012, 0.12, AGUA2, s, y + 0.004, (sorte(k, 3) - 0.5) * 0.12);
    if (s < longe) for (const w of [-0.18, 0.18]) por(0.2, 0.2 + sorte(k, w > 0 ? 1 : 2) * 0.05, 0.1, [PEDRA, PEDRA2, PEDRA3][(k + (w > 0 ? 1 : 0)) % 3], s, y - 0.06, w);
  }
  return { pecas: r, nivel };
}
