// Moradores cabecudos, cada um com cabelo e roupa proprios. Andam no relogio do
// desenho, mais lento que o da simulacao, sempre contornando agua e paredes, e o
// corpo faz o que a atividade diz. Quem leva uma carga vai, larga na pilha e volta.
import { CABELOS, PELES, ROUPAS } from './retrato.js';
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';
import { AULA, POSTOS } from './oficios.js';
import { aparece, oMaisForte } from '../logica/sentimentos.js';
import { lugarDaHorta, lugarDoPoleiro } from './quintal.js';
import { NOME_DA_ERVA } from './ervas.js';
import { GESTOS, LEVAR, FERRAMENTA, DURA, DIZER, agachar, gestoDe, nomeDaCarga } from './gestos.js';

const MAX = 1500;
const PASSO = 2.1;   // celulas por segundo
const VELORIO = 16;      // segundos de despedida a beira do tumulo, mesmo que a simulacao ja tenha seguido
const AO_LADO = 0.17;   // meia distancia entre os dois de uma briga, em cada eixo
// o que se faz a dois, frente a frente; e como se diz de quem comeca e de quem recebe: [a caminho, la]
const DOIS = {
  desabafar: ['indo desabafar com', 'desabafando com'], escutar: ['indo escutar', 'escutando'], consolar: ['indo consolar', 'consolando'], ser_consolado: ['indo ao encontro de', 'sendo consolado por'],
  declarar: ['indo se declarar a', 'declarando o seu amor a'], ouvir_declaracao: ['indo encontrar', 'ouvindo o que tem a dizer'], pedir_perdao: ['indo pedir perdão a', 'pedindo perdão a'], ouvir_desculpas: ['indo ouvir', 'ouvindo as desculpas de'], namorar: ['indo encontrar', 'namorando'],
};
const BRIGA = new Set(['discutir', 'brigar', 'fazer_as_pazes', ...Object.keys(DOIS)]), ENCONTRO = 14;   // a dupla fica ao menos estes segundos frente a frente
const DO_OFICIO = { moer: 'moinho', assar: 'forno', tecer: 'tecelagem', defumar: 'defumadouro' };   // atividade e onde ela acontece
const LARGAR = 1.8;  // segundos abaixado para por a carga na pilha
const B = '#ffffff', PAU = '#b98a55', ACO = '#aab4bd';
const cil = (r0, r1, a, cor, x, y, z, rx = 0, rz = 0) => peca(new THREE.CylinderGeometry(r0, r1, a, 8), cor, x, y, z, 0, rx, rz);

// o que se segura: a mao fica na origem e o cabo aponta para +z, que e para a frente com o braco caido
// e para cima com o braco esticado
const cabo = (l, tras = 0.06) => caixa(0.024, 0.024, l, PAU, 0, -0.012, l / 2 - tras);
const NA_MAO = {
  picareta: () => [cabo(0.42, 0.1), caixa(0.036, 0.2, 0.04, '#7c8691', 0, -0.03, 0.31, 0, 0.12), caixa(0.026, 0.12, 0.03, ACO, 0, -0.15, 0.3, 0, 0.35), caixa(0.026, 0.1, 0.03, ACO, 0, 0.09, 0.3, 0, -0.35)],
  machado: () => [cabo(0.34), caixa(0.035, 0.12, 0.085, ACO, 0, -0.1, 0.25)], enxada: () => [cabo(0.44, 0.12), caixa(0.1, 0.12, 0.025, '#8a949d', 0, -0.12, 0.31)],
  martelo: () => [cabo(0.21), caixa(0.05, 0.13, 0.055, '#7c8691', 0, -0.075, 0.14)], foice: () => [cabo(0.1, 0.04), caixa(0.02, 0.03, 0.15, ACO, 0.05, -0.015, 0.1, 0.8), caixa(0.02, 0.03, 0.13, ACO, 0.06, -0.015, 0.2, -0.6)],
  vara: () => [caixa(0.018, 0.018, 0.72, '#c9a267', 0, -0.01, 0.3, 0, 0.25), caixa(0.008, 0.5, 0.008, '#f4f1e6', 0, -0.62, 0.65), caixa(0.03, 0.03, 0.03, '#d8433f', 0, -0.64, 0.65)],
  cajado: () => [caixa(0.024, 0.024, 0.56, '#8a5a30', 0, -0.012, 0), caixa(0.024, 0.09, 0.03, '#8a5a30', 0, -0.08, 0.28)], serra: () => [caixa(0.012, 0.075, 0.32, ACO, 0, -0.06, 0.18), caixa(0.03, 0.07, 0.05, PAU, 0, -0.03, 0)],
  escova: () => [caixa(0.05, 0.03, 0.1, PAU, 0, -0.03, 0.02), caixa(0.045, 0.03, 0.09, '#f0e6cc', 0, -0.055, 0.02)], pena: () => [caixa(0.012, 0.012, 0.09, '#f4f0e0', 0, 0, 0.05), caixa(0.03, 0.012, 0.05, '#f4f0e0', 0, 0, 0.1)],
  cesto: () => [cil(0.085, 0.065, 0.09, '#b07a42', 0, -0.07, 0.03), caixa(0.15, 0.012, 0.02, '#8a4a26', 0, 0.01, 0.03), ...[0, 1, 2].map((i) => caixa(0.05, 0.04, 0.05, ['#d8433f', '#86b83a', '#f2c94e'][i], Math.cos(i * 2.1) * 0.04, -0.045, 0.03 + Math.sin(i * 2.1) * 0.04))],
  balde: () => [cil(0.06, 0.048, 0.1, '#c98f4e', 0, -0.09, 0), cil(0.063, 0.063, 0.018, '#5a5f66', 0, -0.06, 0), caixa(0.1, 0.012, 0.012, '#5a5f66', 0, -0.012, 0)], caneca: () => [caixa(0.05, 0.07, 0.05, '#c98f4e', 0, -0.03, 0.04), caixa(0.05, 0.02, 0.05, '#fbf6e8', 0, 0.035, 0.04)],
  arco: () => [caixa(0.02, 0.14, 0.024, '#8a4a26', 0, 0.02, 0.05, 0, -0.5), caixa(0.02, 0.14, 0.024, '#8a4a26', 0, -0.14, 0.05, 0, 0.5), caixa(0.008, 0.28, 0.008, '#f4f1e6', 0, -0.14, 0.015)].map((g) => g.rotateX(Math.PI / 2)),
  vassoura: () => [caixa(0.022, 0.022, 0.44, PAU, 0, -0.012, 0.02, 0, 0.75), caixa(0.1, 0.06, 0.12, '#d8ab43', 0, -0.22, 0.23, 0, 0.75)], ferro: () => [caixa(0.02, 0.02, 0.16, '#5a5f66', 0, -0.01, 0.05), caixa(0.035, 0.025, 0.09, '#ff8a3a', 0, -0.012, 0.15)],
  ramo: () => [caixa(0.016, 0.016, 0.12, '#5a9f4c', 0, -0.01, 0.05), ...[0.06, 0.1, 0.13].map((z, i) => caixa(0.06, 0.02, 0.035, ['#5a9f4c', '#79b858', '#ffd21f'][i], (i % 2) * 0.02 - 0.01, -0.01, z))], pilao: () => [caixa(0.03, 0.15, 0.03, '#e0b06a', 0, -0.11, 0.02), caixa(0.045, 0.04, 0.045, '#c98f4e', 0, -0.14, 0.02)],
  livro: () => [caixa(0.13, 0.02, 0.1, '#8c3b3b', 0.07, 0.005, 0.03), caixa(0.115, 0.012, 0.085, '#f4eeda', 0.07, 0.022, 0.03)],
  pa: () => [caixa(0.024, 0.024, 0.52, PAU, 0, -0.012, 0.14), caixa(0.12, 0.014, 0.14, '#e0b06a', 0, -0.012, 0.46)], paComPao: () => [caixa(0.024, 0.024, 0.52, PAU, 0, -0.012, 0.14), caixa(0.12, 0.014, 0.14, '#e0b06a', 0, -0.012, 0.46), peca(new THREE.SphereGeometry(0.05, 7, 5).scale(1.1, 0.75, 1.2), '#dba052', 0, 0.02, 0.46)],
  lancadeira: () => [caixa(0.05, 0.025, 0.11, '#e0b06a', 0, -0.02, 0.03), caixa(0.03, 0.03, 0.06, '#c9453b', 0, -0.015, 0.03)], tesoura: () => [caixa(0.014, 0.03, 0.13, ACO, 0.012, -0.02, 0.09, 0.12), caixa(0.014, 0.03, 0.13, ACO, -0.012, -0.02, 0.09, -0.12), caixa(0.05, 0.03, 0.03, '#5a5f66', 0, -0.02, 0)],
  fuso: () => [caixa(0.006, 0.15, 0.006, '#f4eeda', 0, -0.16, 0.02), caixa(0.016, 0.13, 0.016, PAU, 0, -0.27, 0.02), cil(0.034, 0.034, 0.016, '#b8654a', 0, -0.25, 0.02), cil(0.022, 0.03, 0.05, '#f4eeda', 0, -0.21, 0.02)], roca: () => [caixa(0.02, 0.02, 0.26, PAU, 0, -0.01, 0.06), peca(new THREE.DodecahedronGeometry(0.055, 0), '#f7f1e0', 0, 0, 0.19)],
  regador: () => [cil(0.052, 0.058, 0.09, '#7c8691', 0, -0.08, 0.01), caixa(0.02, 0.02, 0.13, '#94a1ac', 0, -0.075, 0.1, 0, -0.5), caixa(0.045, 0.045, 0.02, '#aab4bd', 0, -0.045, 0.165), ...[-0.02, 0.02].map((x) => caixa(0.008, 0.09, 0.008, '#8fd6e8', x, -0.15, 0.19))], cenoura: () => [peca(new THREE.ConeGeometry(0.026, 0.11, 6), '#ee7f2c', 0, -0.05, 0.04, 0, Math.PI), ...[-1, 0, 1].map((d) => caixa(0.012, 0.07, 0.012, '#5a9f4c', d * 0.012, 0.0, 0.04, 0, 0, -d * 0.4))],
  ovos: () => [cil(0.08, 0.06, 0.07, '#b07a42', 0, -0.06, 0.03), ...[0, 1, 2, 3].map((i) => peca(new THREE.SphereGeometry(0.026, 6, 5), i % 2 ? '#f4e2c8' : '#fbf7ea', Math.cos(i * 1.57) * 0.035, -0.02, 0.03 + Math.sin(i * 1.57) * 0.035))], abano: () => [caixa(0.018, 0.018, 0.1, PAU, 0, -0.01, 0.03), caixa(0.13, 0.014, 0.11, '#d8ab43', 0, -0.01, 0.13), caixa(0.13, 0.016, 0.02, '#a8702e', 0, -0.01, 0.13)],
  peixe: () => [peca(new THREE.SphereGeometry(0.04, 7, 5).scale(0.6, 0.9, 2), '#9fb6c4', 0, -0.03, 0.09), caixa(0.015, 0.08, 0.035, '#7f97a8', 0, -0.07, 0.0), caixa(0.05, 0.02, 0.11, '#dfe8ea', 0, -0.065, 0.09)],
  colher: () => [caixa(0.014, 0.014, 0.11, PAU, 0, -0.01, 0.04), caixa(0.03, 0.02, 0.035, PAU, 0, -0.015, 0.1)],
};
// parado no chao, a frente de quem trabalha
const NO_CHAO = {
  bigorna: () => [caixa(0.13, 0.11, 0.13, '#6b3820', 0, 0, 0.24), caixa(0.2, 0.06, 0.09, '#4a545e', 0, 0.11, 0.24)], balde: () => [cil(0.075, 0.06, 0.11, '#c98f4e', 0, 0.055, 0.2), cil(0.06, 0.06, 0.01, '#fbf6e8', 0, 0.108, 0.2)],
  mesa: () => [caixa(0.32, 0.025, 0.18, '#c98f4e', 0, 0.16, 0.22), ...[-0.13, 0.13].map((x) => caixa(0.03, 0.16, 0.14, '#8a4a26', x, 0, 0.22)), caixa(0.15, 0.012, 0.12, '#f4eeda', 0.02, 0.185, 0.21), caixa(0.035, 0.04, 0.035, '#2b3a5c', -0.11, 0.185, 0.25)],
  remedios: () => [caixa(0.36, 0.025, 0.2, '#c98f4e', 0, 0.12, 0.23), ...[-0.15, 0.15].map((x) => caixa(0.03, 0.12, 0.16, '#8a4a26', x, 0, 0.23)), cil(0.06, 0.042, 0.07, '#8f9a84', 0.06, 0.18, 0.22), cil(0.028, 0.034, 0.08, '#b8472f', -0.12, 0.185, 0.27), cil(0.026, 0.032, 0.06, '#4a63d6', -0.05, 0.175, 0.29), ...[0, 1, 2].map((i) => caixa(0.07, 0.03, 0.03, ['#79b858', '#ffd21f', '#fbf7ea'][i], -0.12 + i * 0.03, 0.145, 0.17 + i * 0.025, i))],
  cavalete: () => [caixa(0.5, 0.035, 0.09, '#e0b06a', 0, 0.13, 0.24), ...[-0.17, 0.17].flatMap((x) => [-0.4, 0.4].map((a) => caixa(0.03, 0.15, 0.03, '#8a4a26', x, 0, 0.24 + a * 0.12, 0, a)))], banco: () => [caixa(0.18, 0.03, 0.13, '#c98f4e', 0, 0.06, -0.02), ...[-0.06, 0.06].map((x) => caixa(0.03, 0.06, 0.1, '#8a4a26', x, 0, -0.02))],
};

export function criarPessoas(terreno, caminhos) {
  const N = terreno.N;
  const formas = {
    // perna e braco pendem da origem, que e o quadril ou o ombro
    perna: [caixa(0.052, 0.1, 0.062, '#4a3328', 0, -0.1, 0), caixa(0.054, 0.03, 0.08, '#33231c', 0, -0.1, 0.01)], braco: [caixa(0.052, 0.125, 0.06, B, 0, -0.12, 0)], mao: [caixa(0.046, 0.045, 0.052, B, 0, -0.155, 0)],
    tunica: [peca(new THREE.CylinderGeometry(0.068, 0.1, 0.18, 6), B, 0, 0.18, 0), caixa(0.17, 0.025, 0.15, '#6b4128', 0, 0.15, 0)],
    vestido: [peca(new THREE.CylinderGeometry(0.062, 0.13, 0.25, 7), B, 0, 0.145, 0), caixa(0.11, 0.15, 0.03, '#f0e6cc', 0, 0.03, 0.095)],
    rosto: [caixa(0.16, 0.15, 0.15, B, 0, 0.27, 0), caixa(0.025, 0.05, 0.02, '#2a1c1c', -0.038, 0.315, 0.075), caixa(0.025, 0.05, 0.02, '#2a1c1c', 0.038, 0.315, 0.075)],
    curto: [caixa(0.185, 0.07, 0.175, B, 0, 0.395, -0.008), caixa(0.185, 0.1, 0.06, B, 0, 0.31, -0.065), caixa(0.08, 0.035, 0.03, B, -0.04, 0.38, 0.08)],
    longo: [caixa(0.185, 0.07, 0.175, B, 0, 0.395, -0.008), caixa(0.19, 0.2, 0.06, B, 0, 0.21, -0.07), caixa(0.03, 0.14, 0.1, B, -0.088, 0.26, 0), caixa(0.03, 0.14, 0.1, B, 0.088, 0.26, 0)],
    lenco: [caixa(0.2, 0.065, 0.19, '#f4f0e0', 0, 0.42, -0.008), caixa(0.2, 0.15, 0.07, '#f4f0e0', 0, 0.29, -0.075), caixa(0.202, 0.025, 0.192, '#4d9a58', 0, 0.405, -0.008)], avental: [caixa(0.13, 0.17, 0.02, '#f4f0e0', 0, 0.05, 0.115), caixa(0.045, 0.045, 0.012, '#4d9a58', 0, 0.12, 0.128)],
    cMadeira: [cil(0.055, 0.055, 0.6, '#8a5a35', 0.15, 0.32, 0, Math.PI / 2), cil(0.041, 0.041, 0.612, '#e6c08a', 0.15, 0.32, 0, Math.PI / 2)],
    cTora: [peca(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 8), '#8a5a35', 0, 0.16, 0.2, 0, 0, Math.PI / 2), peca(new THREE.CylinderGeometry(0.041, 0.041, 0.612, 8), '#e6c08a', 0, 0.16, 0.2, 0, 0, Math.PI / 2)],
    cComida: [cil(0.11, 0.08, 0.11, '#b07a42', 0, 0.18, 0.19), ...[0, 1, 2, 3].map((i) => caixa(0.065, 0.055, 0.065, ['#f2c94e', '#d8433f', '#86b83a', '#e08f2f'][i], Math.cos(i * 1.57) * 0.048, 0.22, 0.19 + Math.sin(i * 1.57) * 0.048))],
    cFeixe: [peca(new THREE.ConeGeometry(0.1, 0.34, 7), '#dcb04a', 0, 0.2, 0.2, 0, 0, 1.2), caixa(0.05, 0.16, 0.16, '#9a6a30', 0, 0.12, 0.2, 0, 0, 1.2), caixa(0.09, 0.15, 0.13, '#f2c94e', 0.15, 0.17, 0.2, 0, 0, 1.2)],
    cPedra: [peca(new THREE.DodecahedronGeometry(0.115, 0), '#9aa39a', 0, 0.2, 0.2), peca(new THREE.DodecahedronGeometry(0.06, 0), '#b4baa8', 0.09, 0.3, 0.17)],
    cMinerio: [cil(0.11, 0.08, 0.11, '#b07a42', 0, 0.18, 0.19), ...[0, 1, 2, 3].map((i) => peca(new THREE.DodecahedronGeometry(0.05, 0), ['#8c4a2c', '#b0623a', '#6e3524', '#55433c'][i], Math.cos(i * 1.57) * 0.05, 0.25, 0.19 + Math.sin(i * 1.57) * 0.05))],
    cFerro: [caixa(0.2, 0.07, 0.1, '#6d7a86', 0, 0.15, 0.19), caixa(0.14, 0.05, 0.08, '#94a1ac', 0, 0.22, 0.19)],
    cAgua: [caixa(0.58, 0.026, 0.035, '#8a4a26', 0, 0.255, -0.045), ...[-0.27, 0.27].flatMap((x) => [caixa(0.01, 0.12, 0.01, '#e6d3a8', x, 0.14, -0.045), cil(0.066, 0.052, 0.11, '#c98f4e', x, 0.085, -0.045), cil(0.055, 0.055, 0.01, '#5fb7c4', x, 0.138, -0.045)])],
    cFarinha: [cil(0.09, 0.105, 0.19, '#f4eeda', 0, 0.2, 0.19), cil(0.05, 0.03, 0.05, '#e2d8bd', 0, 0.32, 0.19), caixa(0.1, 0.05, 0.012, '#3f6fc4', 0, 0.18, 0.29)],
    cPao: [cil(0.115, 0.085, 0.1, '#b07a42', 0, 0.175, 0.19), ...[0, 1, 2, 3].map((i) => peca(new THREE.SphereGeometry(0.052, 7, 5).scale(1.2, 0.8, 1), i % 2 ? '#c98238' : '#dba052', i < 3 ? Math.cos(i * 2.1) * 0.055 : 0, i < 3 ? 0.235 : 0.275, 0.19 + (i < 3 ? Math.sin(i * 2.1) * 0.055 : 0), i))],
    cLa: [[0, 0.2, 0.2, 0.12], [0.09, 0.19, 0.18, 0.08], [-0.09, 0.19, 0.18, 0.08], [0.02, 0.28, 0.18, 0.075]].map(([x, y, z, r], i) => peca(new THREE.DodecahedronGeometry(r, 0), i % 2 ? '#e2d8c0' : '#f7f1e0', x, y, z, i)),
    // fieira de peixes na vara, segura ao lado do corpo; e cesto do que ja foi defumado
    cPeixe: [caixa(0.02, 0.02, 0.36, PAU, 0.15, 0.2, 0.08), ...[-0.05, 0.02, 0.09, 0.16, 0.23].flatMap((z, i) => [peca(new THREE.SphereGeometry(0.036, 7, 5).scale(0.5, 1.9, 0.85), i % 2 ? '#8fa9ba' : '#b4c7d0', 0.15, 0.12, z), caixa(0.012, 0.03, 0.05, '#7f97a8', 0.15, 0.03, z)])],
    cDefumado: [cil(0.11, 0.08, 0.11, '#b07a42', 0, 0.18, 0.19), ...[0, 1, 2, 3].map((i) => peca(new THREE.SphereGeometry(0.036, 6, 5).scale(0.6, 1.9, 0.9), i % 2 ? '#c98a4b' : '#a8643c', -0.06 + i * 0.04, 0.27, 0.19 + (i % 2) * 0.03, 0, 0, (i - 1.5) * 0.25))],
    cRoupa: ['#c9453b', '#f4eeda', '#3f6fc4', '#e0a030'].map((k, i) => caixa(0.22 - i % 2 * 0.02, 0.045, 0.15, k, 0, 0.13 + i * 0.045, 0.19)),
    // seguro com as duas maos, a frente
    f_sacoCheio: [cil(0.07, 0.095, 0.2, '#d9c08a', 0, 0.3, 0.21, 0.9), cil(0.04, 0.065, 0.05, '#c7a868', 0, 0.225, 0.305, 0.9)], f_peneira: [cil(0.115, 0.115, 0.045, '#b07a42', 0, 0.235, 0.22), cil(0.098, 0.098, 0.05, '#f4eeda', 0, 0.237, 0.22)],
    // quem ainda nao tem roupa de la usa peles: gola e manto felpudos, com barra irregular
    peles: [cil(0.092, 0.118, 0.07, B, 0, 0.265, 0), caixa(0.2, 0.15, 0.045, '#d9d0c0', 0, 0.11, -0.095, 0, 0.1), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => caixa(0.05, 0.06 + i % 3 * 0.02, 0.03, i % 2 ? B : '#cfc4b2', Math.sin(i * 0.785) * 0.108, 0.195 - i % 3 * 0.02, Math.cos(i * 0.785) * 0.1, i * 0.785))],
    barra: [cil(0.122, 0.13, 0.022, B, 0, 0.05, 0), cil(0.082, 0.086, 0.02, B, 0, 0.245, 0)], barraCurta: [cil(0.096, 0.101, 0.022, B, 0, 0.105, 0), cil(0.074, 0.078, 0.02, B, 0, 0.25, 0)],
    gorro: [caixa(0.192, 0.04, 0.182, '#fbf7ea', 0, 0.45, -0.008), cil(0.115, 0.09, 0.08, '#fbf7ea', 0, 0.525, -0.008)], aventalLiso: [caixa(0.14, 0.19, 0.02, '#fbf7ea', 0, 0.045, 0.112)], faixa: [caixa(0.2, 0.04, 0.17, '#7a5fc0', 0, 0.147, 0), caixa(0.04, 0.12, 0.02, '#f0c24c', 0.06, 0.04, 0.115)],
    grito: [[-0.13, 0.5, 0.6], [0, 0.55, 0], [0.13, 0.5, -0.6]].map(([x, y, r]) => caixa(0.04, 0.12, 0.04, '#f0402c', 0, y, x, 0, -r)),
    poeira: [[-0.12, 0], [0.1, 0.08], [0.02, -0.12], [0.15, -0.06]].map(([x, z], i) => caixa(0.06 + i % 2 * 0.03, 0.05, 0.06, '#d9c9a0', x, 0.01 + i % 3 * 0.025, z)),
    ...Object.fromEntries(Object.entries(NA_MAO).map(([n, f]) => [n, f()])), ...Object.fromEntries(Object.entries(NO_CHAO).map(([n, f]) => [`chao_${n}`, f()])),
  };
  const grupo = new THREE.Group(), malhas = {}, mat = materialNeve({ vertexColors: true }, { neve: 0 });
  for (const n in formas) {
    const m = new THREE.InstancedMesh(juntar(formas[n]), mat, n === 'braco' || n === 'mao' || n === 'perna' ? MAX * 2 : MAX);
    m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(B)); malhas[n] = m; grupo.add(m);
  }
  const anel = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2a8', depthTest: false }));
  anel.visible = false; grupo.add(anel);
  const c = new THREE.Color(), branco = new THREE.Color(B), aparencia = new Map(), onde = new Map();
  const base = new THREE.Matrix4(), corpo = new THREE.Matrix4(), junta = new THREE.Matrix4(), aux = new THREE.Matrix4(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), lugar = new THREE.Vector3(), quat = new THREE.Quaternion(), tam = new THREE.Vector3();
  let lista = [], casas = new Map(), campos = new Map(), igreja = null, centro = null, praca = null;
  const vidas = new Map(), fila = [];
  const veste = (p) => {
    let a = aparencia.get(p.id);
    if (!a) {
      let f = 0; for (const l of String(p.familia)) f = (f * 31 + l.charCodeAt(0)) >>> 0;   // a mesma cor em toda visita
      a = { mulher: /^(f|mulher)/i.test(p.sexo || ''), roupa: new THREE.Color(ROUPAS[(f + (sorte(p.id, 5) < 0.3 ? 3 : 0)) % 8]).offsetHSL((sorte(p.id, 6) - 0.5) * 0.04, 0, (sorte(p.id, 7) - 0.5) * 0.12),
        cabelo: new THREE.Color(CABELOS[Math.floor(sorte(p.id, 8) * 6)]), pele: new THREE.Color(PELES[Math.floor(sorte(p.id, 9) * 3)]) };
      a.manga = a.roupa.clone().multiplyScalar(0.86); a.trama = a.roupa.clone().lerp(branco, 0.62);
      const couro = new THREE.Color(['#7d5433', '#6b4a30', '#8c6a45'][Math.floor(sorte(p.id, 21) * 3)]); a.couro = a.roupa.clone().lerp(couro, 0.6); a.mangaCouro = a.couro.clone().multiplyScalar(0.86); a.pelo = new THREE.Color(['#8a6a4a', '#6e5642', '#a08a6c', '#7d8286'][Math.floor(sorte(p.id, 22) * 4)]); aparencia.set(p.id, a);
    }
    return a;
  };

  // a simulacao da ora o canto da celula, ora o ponto exato
  const meio = (v) => (Number.isInteger(v) ? v + 0.5 : v);
  const casaDe = (p) => { const k = casas.get(p.casaId); return k ? caminhos.porta(k) : { x: meio(p.x), y: meio(p.y) }; };
  const perto = (x, y, tipos, raio = 3) => { let m = null, dm = raio; for (const b of casas.values()) if (tipos.includes(b.tipo)) { const d = Math.hypot(b.x + b.largura / 2 - x, b.y + b.altura / 2 - y); if (d < dm) { dm = d; m = b; } } return m; };
  /** Agua mais perto, para quem pesca ou enche o balde olhar para ela. */
  const agua = (x, y) => { for (let r = 0.5; r < 3; r += 0.4) for (let i = 0; i < 12; i++) { const q = { x: x + Math.sin(i * 0.5236) * r, y: y + Math.cos(i * 0.5236) * r }; if (terreno.molhado(q.x, q.y).agua && caminhos.piso(q.x, q.y) < 0.05) return q; } return null; };

  /** O que a hora do dia pede: dormir, festejar ou trabalhar. */
  function periodo(p, hora) {
    if (BRIGA.has(p.atividade) && hora > 5.5 && hora < 21) return 'dia';   // desavenca nao espera, nem em festa
    if (praca && hora > 5 && hora < 23) return 'festa';
    const sai = 6 + sorte(p.id, 1) * 1.6, volta = 17 + sorte(p.id, 2) * 2.5;
    return hora < sai || hora > volta || p.atividade === 'de_cama' || p.atividade === 'banho' && !perto(meio(p.trabalhoX ?? p.x), meio(p.trabalhoY ?? p.y), ['sauna']) ? 'casa' : 'dia';
  }
  const naObra = (p) => p.obraId != null && (p.atividade === 'construir' || p.atividade === 'carregar');
  /** A simulacao recolhe a colheita em poucos dias; quem lavra termina de carregar os feixes que ainda estao a vista. */
  function ajuda(p, eu) {
    if (p.idade < 13 || BRIGA.has(p.atividade) || p.atividade === 'de_cama' || p.atividade === 'recolher' && campos.get(p.campoId)?.feixes > 0) return null;
    if (naObra(p)) return null;                                       // a obra so sobe com quem esta nela
    return p.profissao === 'lavrador' || !lista.some((o) => o.profissao === 'lavrador' && o.idade >= 13 && o.atividade !== 'de_cama' && !naObra(o)) ? eu.roca?.sobra(meio(p.x), meio(p.y)) : null;
  }
  /** Lugar no meio dos dois, com chao livre para ambos; quem chega depois usa o que o primeiro escolheu. */
  function encontro(p, t) {
    const o = vidas.get(t.com); if (o?.t?.com === p.id && o.t.meio) return o.t.meio;
    const q = lista.find((k) => k.id === t.com), x = q ? (t.x + meio(q.trabalhoX ?? q.x)) / 2 : t.x, y = q ? (t.y + meio(q.trabalhoY ?? q.y)) / 2 : t.y;
    for (let k = 0; k < 60; k++) { const r = Math.sqrt(k) * 0.4, m = { x: x + Math.sin(k * 2.4) * r, y: y + Math.cos(k * 2.4) * r }; if ([3, 1, 0, -1, -3].every((d) => !caminhos.bloqueado(m.x + d * AO_LADO, m.y - d * AO_LADO) && !caminhos.bloqueado(m.x - d * AO_LADO, m.y - d * AO_LADO) && caminhos.piso(m.x, m.y) < 0.05)) return m; }
    return { x, y };
  }
  /** O outro da briga, se os dois ja estao frente a frente. */
  function rival(v, p) { const o = v.t?.com != null && vidas.get(v.t.com); return o && o.t.com === p.id && o.etapa === 'faz' && v.etapa === 'faz' && !o.rota && !o.espera && Math.hypot(o.x - v.x, o.y - v.y) < 1.2 ? o : null; }
  /** A simulacao anda depressa: quem comecou a brigar termina a cena, mesmo que la ja tenha acabado. */
  const brigando = (v, p) => v.t?.com != null && v.etapa === 'faz' && v.juntos < ENCONTRO && v.desde < 60 && vidas.get(v.t.com)?.t.com === p.id;
  /** Le da simulacao a tarefa de agora; o corpo so troca de tarefa em horas boas. */
  function tarefa(v, p, eu) {
    const q = ajuda(p, eu), b = q && (perto(q.x, q.y, ['celeiro', 'armazem'], 60) || casas.get(p.casaId));
    if (b) { v.t = { atividade: 'recolher', x: q.x, y: q.y, carga: 'comida', ex: b.x + b.largura / 2, ey: b.y + b.altura / 2, campo: q.campo }; v.desde = 0; v.vez = 0; v.feito = 0; return; }
    v.t = { atividade: p.atividade, x: meio(p.trabalhoX ?? p.x), y: meio(p.trabalhoY ?? p.y), carga: p.entregaX != null && LEVAR[p.carga] ? p.carga : null, ex: meio(p.entregaX ?? 0), ey: meio(p.entregaY ?? 0), obra: p.obraId, campo: p.campoId, quem: p.comQuem ?? p.missao?.comQuem };
    // a simulacao so soma no estoque; aqui o pastor leva a la ao tear e o moleiro leva a farinha ao forno
    const leva = !v.t.carga && { tosquiar: ['la', 'tecelagem'], moer: ['farinha', 'forno'] }[p.atividade], para = leva && lista.length && [...casas.values()].find((k) => k.tipo === leva[1] && k.estado === 'pronta');
    if (para) { const m = caminhos.porta(para); Object.assign(v.t, { carga: leva[0], ex: m.x, ey: m.y }); }
    if (BRIGA.has(p.atividade) && p.brigaCom != null) { v.t.com = p.brigaCom; v.t.meio = encontro(p, v.t); v.juntos = 0; }
    v.desde = 0; v.vez = 0; v.feito = 0;
  }
  // quem esta recolhendo so para quando nao resta feixe a vista
  const trocou = (v, p, eu) => !brigando(v, p) && !(v.t?.atividade === 'enterrar' && v.etapa === 'faz' && v.desde < 60 && (v.rota || v.tempo < VELORIO)) && !(v.t?.atividade === 'recolher' && v.t.carga && eu.roca?.feixe(v.t.campo, 0)) && (!v.t || ajuda(p, eu) || v.t.atividade !== p.atividade || Math.hypot(v.t.x - meio(p.trabalhoX ?? p.x), v.t.y - meio(p.trabalhoY ?? p.y)) > 1.5);

  /** Onde ficar para fazer a tarefa e para onde olhar. */
  function posto(v, p, eu) {
    // lado a lado na tela, que olha a vila na diagonal
    if (v.t.com != null) { v.bicho = v.caida = null; v.dentro = false; const m = v.t.meio, d = p.id < v.t.com ? AO_LADO : -AO_LADO; return { x: m.x + d, y: m.y - d, olha: { x: m.x - d, y: m.y + d } }; }
    const t = v.t, s = sorte(p.id, 11 + v.vez), a = sorte(p.id, 31 + v.vez * 2) * 6.283, r = Math.sqrt(sorte(p.id, 32 + v.vez * 2)); v.bicho = v.caida = null; v.dentro = false;
    const roda = (x, y, raio) => ({ x: x + Math.cos(a) * r * raio, y: y + Math.sin(a) * r * raio });
    switch (t.atividade) {
      case 'cortar_lenha': {
        const q = eu.mata?.caida(t.x, t.y, 9), f = q || eu.mata?.perto(t.x, t.y); if (!f) break; v.caida = q || null;
        const g = Math.atan2(v.x - f.x, v.y - f.y) + (s - 0.5); return { x: f.x + Math.sin(g) * 0.3, y: f.y + Math.cos(g) * 0.3, olha: f };
      }
      case 'construir': { const b = casas.get(t.obra) || perto(t.x, t.y, ['casa', 'celeiro', 'armazem', 'oficina', 'igreja', 'curral', 'sauna', 'salao', 'poco', 'cemiterio', 'estatua']); const e = b && b.tipo !== 'ponte' && b.tipo !== 'pier' && caminhos.encostar(b, s); if (e) return e; break; }
      case 'fabricar': { const b = perto(t.x, t.y, ['oficina']), e = b && caminhos.encostar(b, s, true, 0.35); if (e) return e; break; }
      case 'rezar': { const b = igreja && Math.hypot(igreja.x + 1 - t.x, igreja.y + 1 - t.y) < 4 && caminhos.encostar(igreja, s, true, 0.25 + s * 0.4); if (b) return b; break; }
      case 'aprender': case 'ouvir_historias': { const b = perto(t.x, t.y, ['salao', 'igreja', 'casa']), e = b && caminhos.encostar(b, s, true, 0.3 + s * 0.5); if (e) return e; break; }
      case 'chorar': case 'preparar_remedios': case 'escrever': case 'descansar': case 'em_casa': { const b = perto(t.x, t.y, ['casa']), e = b && caminhos.encostar(b, s, true, 0.12); if (e) return { ...e, olha: { x: e.x * 2 - e.olha.x, y: e.y * 2 - e.olha.y } }; break; }
      case 'enterrar': case 'visitar_tumulo': {
        const q = eu.tumulos?.perto(t.x, t.y); v.tumulo = q?.nome; if (!q) break; if (t.atividade === 'visitar_tumulo' && !caminhos.bloqueado(t.x, t.y)) return { x: t.x, y: t.y, olha: q };
        // em roda, cada um no seu lugar
        for (let k = 0; k < 14; k++) { const g = a + k * 2.4, d = 0.55 + (k % 3) * 0.17 + s * 0.12, m = { x: q.x + Math.cos(g) * d, y: q.y + Math.sin(g) * d }; if (!caminhos.bloqueado(m.x, m.y)) return { ...m, olha: q }; } break;
      }
      case 'quebrar_pedra': {
        const j = eu.jazidas?.perto(t.x, t.y); v.jazida = j?.tipo || (t.carga === 'minerio' ? 'ferro' : 'pedra'); if (!j) break;
        for (let k = 0; k < 8; k++) { const q = { x: j.x + Math.cos(a + k * 0.785) * 0.72, y: j.y + Math.sin(a + k * 0.785) * 0.72 }; if (!caminhos.bloqueado(q.x, q.y)) return { ...q, olha: j }; } break;
      }
      case 'colher_ervas': {
        const q = eu.ervas?.perto(t.x, t.y); if (!q) return roda(t.x, t.y, 0.6); v.erva = NOME_DA_ERVA[q.especie];
        const m = { x: meio(q.x), y: meio(q.y) }; return { x: m.x + Math.cos(a) * 0.5, y: m.y + Math.sin(a) * 0.5, olha: m };
      }
      // da o preparo na porta e entra para cuidar de quem esta de cama
      case 'tratar': { const b = perto(t.x, t.y, ['casa']); if (!b) break; v.doente = lista.find((q) => q.casaId === b.id && q.id !== p.id && (q.atividade === 'de_cama' || q.doenca))?.nome; if (v.vez % 2) { v.dentro = true; return caminhos.porta(b); } const e = caminhos.encostar(b, s, true, 0.3); if (e) return e; break; }
      // cada oficio tem dois lugares, e quem trabalha alterna entre eles
      case 'moer': case 'assar': case 'tecer': case 'defumar': {
        const tipo = DO_OFICIO[t.atividade], b = perto(t.x, t.y, [tipo]); if (!b) break;
        const vez = lista.filter((q) => q.atividade === t.atividade && q.id < p.id && vidas.get(q.id)?.t?.atividade === t.atividade).length; v.lado = (v.vez + vez) % 2; const [x, z, ox, oz] = POSTOS[tipo][v.lado], m = caminhos.noMapa(b, x + (vez / 2 | 0) * 0.3, z);
        return { ...m, olha: caminhos.noMapa(b, ox, oz) };
      }
      // aula na frente da sede; antes dela existir, no lugar de trabalho do mestre
      case 'ensinar': case 'aprender_oficio': {
        const mestre = t.atividade === 'ensinar' ? p : lista.find((q) => q.id === t.quem), livre = (q) => !caminhos.bloqueado(q.x, q.y); if (!mestre) break;
        const c = { x: meio(mestre.trabalhoX ?? mestre.x), y: meio(mestre.trabalhoY ?? mestre.y) }, b = perto(c.x, c.y, ['guilda']);
        const vez = lista.filter((q) => q.atividade === 'aprender_oficio' && (q.comQuem ?? q.missao?.comQuem) === mestre.id && q.id < p.id).length;
        if (b) { const m = caminhos.noMapa(b, ...AULA.mestre), al = caminhos.noMapa(b, ...AULA.alunos[vez % 4]); return mestre === p ? { ...m, olha: caminhos.noMapa(b, 0.3, 1.5) } : { ...al, olha: m }; }
        let m = c; for (let k = 0; k < 40 && !livre(m); k++) { const d = Math.sqrt(k) * 0.3; m = { x: c.x + Math.sin(k * 2.4) * d, y: c.y + Math.cos(k * 2.4) * d }; }
        for (let k = 0; k < 9; k++) { const g = 0.8 + (mestre === p ? 0 : vez) * 0.75 + k * 0.7, q = { x: m.x + Math.cos(g) * 0.42, y: m.y + Math.sin(g) * 0.42 }; if (livre(q)) return mestre === p ? { ...m, olha: q } : { ...q, olha: m }; } break;
      }
      case 'cuidar_da_horta': {
        const c = casas.get(p.casaId), b = c?.horta ? c : perto(t.x, t.y, ['casa'], 1.6); v.horta = b?.horta?.fase | 0; if (!b?.horta) break; const h = lugarDaHorta(b), g = (s - 0.5) * 0.5, q = { x: h.px + (h.l > h.p ? g : 0), y: h.py + (h.l > h.p ? 0 : g) };
        if (caminhos.bloqueado(q.x, q.y)) break; return { ...q, olha: { x: h.x + q.x - h.px, y: h.y + q.y - h.py } };
      }
      case 'cuidar_das_galinhas': {
        const c = casas.get(p.casaId), b = c?.galinhas >= 1 ? c : perto(t.x, t.y, ['casa'], 1.6); v.lado = (v.vez + p.id) % 2; v.terreiro = b?.id; if (!(b?.galinhas >= 1)) break; const h = lugarDoPoleiro(b), cx = b.x + 1, cy = b.y + 1;
        // ao lado do poleiro, do lado de fora da casa
        for (const [d, g] of [[0.45, 0], [0.45, 0.6], [0.45, -0.6], [0.6, 1.1], [0.6, -1.1]]) { const w = Math.atan2(h.y - cy, h.x - cx) + g, q = { x: h.x + Math.cos(w) * d, y: h.y + Math.sin(w) * d }; if (!caminhos.bloqueado(q.x, q.y)) return { ...q, olha: v.lado ? h : { x: q.x + Math.cos(w), y: q.y + Math.sin(w) } }; } break;
      }
      case 'tosquiar': {
        const b = eu.rebanho?.perto(t.x, t.y, true, 40, Math.floor(s * 5), (q) => q.especie === 'ovelhas' && !(q.tosada > 0) && !(q.cuidado > 3)); if (!b) return roda(t.x, t.y, 1); v.bicho = b; b.cuidado = 12;
        const g = b.giro + (s < 0.5 ? 1.57 : -1.57); return { x: b.x + Math.sin(g) * 0.27, y: b.y + Math.cos(g) * 0.27, olha: b };
      }
      case 'trocar': case 'pedir_ajuda': { const b = perto(t.x, t.y, ['casa']), e = b && caminhos.encostar(b, 0.5 + (s - 0.5) * 0.2, true, 0.2); if (e) return e; break; }
      case 'cuidar_de_vizinho': { const b = perto(t.x, t.y, ['casa']); if (!b) break; v.doente = lista.find((q) => q.casaId === b.id && q.id !== p.id && (q.atividade === 'de_cama' || q.doenca))?.nome; if (v.vez % 2) { v.dentro = true; return caminhos.porta(b); } const e = caminhos.encostar(b, s, true, 0.3); if (e) return e; break; }
      case 'visitar': { const b = perto(t.x, t.y, ['casa']), e = b && caminhos.encostar(b, s, true, 0.35); if (e) return e; break; }
      case 'recolher': {
        v.feixe = eu.roca?.feixe(t.campo, s); if (v.feixe) return { x: v.feixe.x + (s - 0.5) * 0.3, y: v.feixe.y + 0.24, olha: v.feixe };
        const c = campos.get(t.campo) || [...campos.values()].find((f) => t.x >= f.x - 0.5 && t.x <= f.x + f.largura + 0.5 && t.y >= f.y - 0.5 && t.y <= f.y + f.altura + 0.5);
        if (c) return { x: c.x + 0.3 + s * (c.largura - 0.6), y: c.y + 0.3 + sorte(p.id, 12 + v.vez) * (c.altura - 0.6) }; break;
      }
      case 'lavrar': { const f = campos.get(t.campo); if (f) return { x: f.x + 0.3 + sorte(p.id, 31 + v.vez * 2) * (f.largura - 0.6), y: f.y + 0.3 + sorte(p.id, 32 + v.vez * 2) * (f.altura - 0.6) }; break; }
      case 'cuidar_animais': {
        const b = eu.rebanho?.perto(t.x, t.y, true, 40, Math.floor(s * 5)); if (!b) break; v.bicho = b; b.cuidado = 12;
        const g = b.giro + (s < 0.5 ? 1.57 : -1.57), d = b.especie === 'vacas' ? 0.32 : 0.26; return { x: b.x + Math.sin(g) * d, y: b.y + Math.cos(g) * d, olha: b };
      }
      case 'pastorear': return { ...roda(t.x, t.y, 2.4), olha: eu.rebanho?.perto(t.x, t.y, true, 12) };
      case 'cacar': { const b = eu.rebanho?.perto(t.x, t.y, false, 14); if (!b) return roda(t.x, t.y, 2); const g = Math.atan2(v.x - b.x, v.y - b.y) + (s - 0.5) * 1.2; return { x: b.x + Math.sin(g) * 2.2, y: b.y + Math.cos(g) * 2.2, olha: b }; }
      case 'coletar': return roda(t.x, t.y, 2.2);
      case 'banho': { const b = perto(t.x, t.y, ['sauna']); if (!b) break; v.dentro = true; return caminhos.porta(b); }
      case 'passear': return roda(t.x, t.y, 3);
      case 'comerciar': { const g = s * 6.283; return { x: t.x + Math.sin(g) * 0.7, y: t.y + Math.cos(g) * 0.7, olha: { x: t.x, y: t.y } }; }
      case 'pescar': { const q = { x: t.x + (s - 0.5) * 0.4, y: t.y + (sorte(p.id, 12) - 0.5) * 0.8 }; return { ...q, naAgua: true }; }
      case 'buscar_agua': { const b = perto(t.x, t.y, ['poco'], 2.5), e = b && caminhos.encostar(b, s); v.poco = !!e; return e || { x: t.x, y: t.y, naAgua: true }; }
    }
    const m = t.carga && !['pescar', 'cacar', 'lavrar', 'cortar_lenha', 'coletar', 'quebrar_pedra'].includes(t.atividade) && eu.estoque?.perto(t.carga, t.x, t.y);
    if (m) return juntoDe(m, s);
    return { x: t.x + (s - 0.5) * 1.4, y: t.y + (sorte(p.id, 12) - 0.5) * 1.4 };
  }
  /** Beira livre de uma pilha, olhando para ela. */
  function juntoDe(m, s) {
    const cx = m.x + 0.12, cy = m.y + 0.2;
    for (const d of [0.55, 0.8, 1.1]) for (let i = 0; i < 12; i++) { const g = s * 6.283 + i * 0.5236, q = { x: cx + Math.sin(g) * d, y: cy + Math.cos(g) * d }; if (!caminhos.bloqueado(q.x, q.y)) return { ...q, olha: { x: cx, y: cy } }; }
    return { x: m.x, y: m.y, olha: m };
  }
  /** Destino conforme a etapa: casa, festa, faz (trabalho) ou leva (carga). */
  function destino(v, p, eu) {
    if (v.etapa === 'casa') return casaDe(p);
    if (v.etapa === 'festa') { const g = sorte(p.id, 13) * 6.283, r = 1 + sorte(p.id, 14) * 1.8, x = praca.x + 0.5, y = praca.y + 0.5; return { x: x + Math.cos(g) * r, y: y + Math.sin(g) * r, olha: { x, y } }; }
    if (v.etapa === 'leva') { const m = eu.estoque?.perto(v.carga, v.t.ex, v.t.ey); return m ? juntoDe(m, sorte(p.id, 11)) : { x: v.t.ex, y: v.t.ey }; }
    return posto(v, p, eu);
  }
  const mirar = (v, q) => { if (q && Math.hypot(q.x - v.x, q.y - v.y) > 0.03) v.giro = Math.atan2(q.x - v.x, q.y - v.y); };
  function chegar(v) {
    v.rota = null; v.tempo = 0; const q = v.vai?.naAgua ? agua(v.x, v.y) : v.vai?.olha; mirar(v, q);
    if (v.etapa === 'leva') { v.etapa = 'larga'; v.largou = false; }
  }
  const pedir = (v, p) => { if (!v.espera) { v.espera = true; fila.push({ v, p }); } };

  const POSE = { d: 0, e: 0, ad: 0, ae: 0, cx: 0, perna: 0, y: 0, gira: 0, md: null, me: null, f: null, chao: null, banco: false, bate: null, u: 0, vai: 0, grito: false, poeira: 0 }, pose = { ...POSE };
  const por = (n, m, cor = branco) => { const k = malhas[n]; if (k.count >= k.instanceMatrix.count) return; k.setMatrixAt(k.count, m); k.setColorAt(k.count++, cor); };
  /** Matriz de uma junta: desloca e gira a partir de `pai`. */
  const articular = (pai, x, y, z, rx, rz = 0) => { aux.makeRotationFromEuler(eul.set(rx, 0, rz, 'ZXY')).setPosition(x, y, z); return junta.multiplyMatrices(pai, aux); };

  return {
    grupo, onde, escolhida: null, aparencia: veste, mata: null, rebanho: null, estoque: null, roca: null,
    atualizar(mundo, mudouChao) {
      centro = mundo.centro; praca = mundo.festa ? centro : null; lista = mundo.pessoas.filter((p) => p.idade >= 2).slice(0, MAX); casas = new Map(mundo.construcoes.map((k) => [k.id, k])); campos = new Map(mundo.campos.map((f) => [f.id, f]));
      igreja = mundo.construcoes.find((k) => k.tipo === 'igreja' && k.estado === 'pronta') || null;
      const vivos = new Set(lista.map((p) => p.id));
      for (const id of vidas.keys()) if (!vivos.has(id)) vidas.delete(id);
      if (mudouChao) for (const v of vidas.values()) v.refazer = true;     // casa ou ponte nova: refaz os caminhos
    },
    /** O que a pessoa esta fazendo na tela, em palavras; null se ela nao aparece. */
    agora(id) {
      const v = vidas.get(id), p = lista.find((q) => q.id === id); if (!v || !p) return null;
      if (p.atividade === 'de_cama') return 'de cama';
      if (v.etapa === 'casa') return v.rota || v.espera ? 'voltando para casa' : v.hora > 20.5 || v.hora < 6 ? 'dormindo' : 'dentro de casa';
      if (v.etapa === 'leva' || v.etapa === 'larga') {
        const b = perto(v.t.ex, v.t.ey, ['casa', 'armazem', 'celeiro', 'oficina', 'igreja', 'pier', 'ponte', 'poco', 'curral', 'sauna', 'salao', 'cemiterio', 'moinho', 'forno', 'tecelagem', 'defumadouro', 'guilda', 'estatua'], 2.6), para = !b ? 'o depósito' : b.estado === 'obra' ? 'a obra' : b.tipo === 'casa' ? 'casa' : b.tipo === 'armazem' ? 'o armazém' : b.tipo === 'celeiro' ? 'o celeiro' : b.tipo === 'moinho' ? 'o moinho' : b.tipo === 'defumadouro' ? 'o defumadouro' : b.tipo === 'forno' ? 'o forno' : b.tipo === 'tecelagem' ? 'a tecelagem' : 'o depósito';
        return v.etapa === 'leva' ? `levando ${v.deFeixe ? 'a colheita' : nomeDaCarga(v.carga)} para ${para}` : `${v.levou === 'madeira' ? 'empilhando' : 'guardando'} ${v.deFeixe ? 'a colheita' : nomeDaCarga(v.levou)}`;
      }
      const g = DIZER[v.gesto], fala = typeof g === 'function' ? g({ bicho: v.bicho?.especie, erva: v.erva, jazida: v.jazida }) : g;
      if (v.etapa === 'festa') return v.rota ? 'indo para a festa' : fala || 'na festa';
      if (v.t.atividade === 'passear') return 'passeando';
      const outro = v.t.com != null && lista.find((q) => q.id === v.t.com)?.nome;
      if (v.t.atividade === 'chorar') return v.rota || v.espera ? 'procurando um canto' : 'chorando a sós';
      const dois = DOIS[v.t.atividade];
      if (dois && v.t.com != null) {
        const indo = v.rota || v.espera || v.gesto === 'esperarBriga', quem = outro || 'alguém', texto = dois[indo ? 0 : 1], ela = p.sexo === 'F' ? texto.replace('consolado', 'consolada') : texto;
        return v.t.atividade === 'namorar' && !indo ? `namorando ${quem}` : v.t.atividade === 'ouvir_declaracao' && !indo ? `ouvindo o que ${quem} tem a dizer` : `${ela} ${quem}`;
      }
      if (v.t.com != null) { const com = outro ? ` com ${outro}` : ''; if (v.t.atividade === 'fazer_as_pazes') return v.rota || v.espera ? `indo fazer as pazes${com}` : v.gesto === 'esperarBriga' ? `esperando ${outro || 'alguém'} para fazer as pazes` : `fazendo as pazes${com}`; }
      if (v.t.com != null) return v.rota || v.espera ? `indo tirar satisfação${outro ? ` com ${outro}` : ''}` : v.gesto === 'esperarBriga' ? `esperando ${outro || 'alguém'} para tirar satisfação` : `${v.t.atividade === 'brigar' ? 'brigando' : 'discutindo'}${outro ? ` com ${outro}` : ''}`;
      if (['enterrar', 'visitar_tumulo'].includes(v.t.atividade)) { const quem = v.tumulo ? ` de ${v.tumulo}` : ''; return v.t.atividade === 'enterrar' ? (v.rota || v.espera ? `indo ao enterro${quem}` : `despedindo-se${quem}`) : v.rota || v.espera ? 'indo ao cemitério' : `visitando o túmulo${quem}`; }
      if (v.t.atividade === 'cuidar_da_horta' && !v.rota) return { arar: 'revirando a terra da horta', capinar: 'limpando a horta' }[v.gesto] || fala || 'cuidando da horta';
      if (['ensinar', 'aprender_oficio'].includes(v.t.atividade)) { const o = lista.find((q) => q.id === v.t.quem)?.nome, ensina = v.t.atividade === 'ensinar'; return `${v.rota || v.espera ? (ensina ? 'indo ensinar' : 'indo aprender') : ensina ? 'ensinando' : 'aprendendo'} o ofício${o ? ` ${ensina ? 'a' : 'com'} ${o}` : ''}`; }
      if (['trocar', 'pedir_ajuda', 'cuidar_de_vizinho'].includes(v.t.atividade)) {
        const vizinho = lista.find((q) => q.id === v.t.quem)?.nome || (v.t.atividade === 'cuidar_de_vizinho' && v.doente) || null, indo = v.rota || v.espera, a = v.t.atividade;
        return a === 'trocar' ? `${indo ? 'indo fazer uma troca' : 'fazendo uma troca'} com ${vizinho || 'a família vizinha'}` : a === 'pedir_ajuda' ? `${indo ? 'indo pedir' : 'pedindo'} ajuda a ${vizinho || 'uma família vizinha'}` : `${indo ? 'indo cuidar' : 'cuidando'} de ${vizinho || 'um vizinho doente'}`;
      }
      if (v.t.atividade === 'tratar') return `${v.rota || v.espera ? 'indo cuidar' : v.dentro ? 'cuidando' : 'preparando o remédio'} ${v.dentro || v.rota || v.espera ? 'de' : 'para'} ${v.doente || 'quem está doente'}`;
      const NOME = { visitar: 'visitando alguém', pescar: 'pescando', cacar: 'caçando', pastorear: 'pastoreando', rezar: 'rezando', descansar: 'descansando', brincar: 'brincando', carregar: `buscando ${nomeDaCarga(v.t.carga)} para a obra`, guardar: `arrumando ${nomeDaCarga(v.t.carga || 'as coisas')} para guardar`, buscar_lenha: 'buscando lenha', buscar_comida: 'buscando comida', buscar_pao: 'pegando pão no forno', recolher: 'recolhendo os feixes da colheita', banho: 'tomando banho na sauna', em_casa: 'em casa' };
      const IDA = { cuidar_da_horta: 'indo cuidar da horta', cuidar_das_galinhas: 'indo cuidar das galinhas', defumar: 'indo para o defumadouro', moer: 'indo para o moinho', assar: 'indo para o forno', tecer: 'indo para a tecelagem', tosquiar: 'indo tosquiar as ovelhas', buscar_pao: 'indo buscar pão', quebrar_pedra: v.t.carga === 'minerio' ? 'indo buscar minério no brejo' : 'indo para a pedreira', colher_ervas: 'procurando ervas', preparar_remedios: 'indo preparar remédios', cortar_lenha: 'indo cortar lenha', lavrar: 'indo para a lavoura', cuidar_animais: 'indo cuidar dos animais', construir: 'indo para a obra', fabricar: 'indo para a oficina', pescar: 'indo pescar', cacar: 'atrás da caça', coletar: 'andando pela mata', em_casa: 'em casa', pastorear: 'andando com o rebanho', rezar: 'indo rezar', visitar: 'indo visitar alguém', aprender: 'indo estudar', comerciar: 'indo ver o mercador', buscar_agua: 'indo buscar água', banho: 'indo para a sauna', recolher: 'indo buscar os feixes no campo' };
      return v.rota ? IDA[v.t.atividade] || NOME[v.t.atividade] || fala || null : NOME[v.t.atividade] || fala || ({ buscar_agua: 'buscando água', cortar_lenha: 'cortando lenha' })[v.t.atividade] || null;
    },
    quadro(hora, tempo, dt) {
      for (const m of Object.values(malhas)) m.count = 0;
      onde.clear(); anel.visible = false;
      for (const p of lista) {
        let v = vidas.get(p.id); const s = sorte(p.id, 1), crianca = p.idade < 13;
        if (!v) {                                                       // primeira vez na tela: ja esta no lugar
          const casa = caminhos.livre(casaDe(p).x, casaDe(p).y); v = { x: casa?.x ?? 0, y: casa?.y ?? 0, giro: s * 2 - 0.4, tempo: 0, vez: 0, desde: 0 };
          tarefa(v, p, this); const e = periodo(p, hora); v.etapa = e === 'dia' ? 'faz' : e;
          const q = destino(v, p, this), l = caminhos.livre(q.x, q.y, casa ? caminhos.mancha(casa) : 0) || casa; if (!l) continue;
          v.x = l.x; v.y = l.y; v.vai = q; chegar(v); v.tempo = s * 8; vidas.set(p.id, v);
        }
        v.desde += dt; v.hora = hora;
        // a carga sempre chega ao lugar antes de qualquer outra coisa
        const ocupada = v.etapa === 'leva' || v.etapa === 'larga', e = periodo(p, hora);
        if (!ocupada && !v.espera) {
          if (e !== 'dia') { if (v.etapa !== e) { v.etapa = e; pedir(v, p); } }
          else if (v.etapa !== 'faz' || ((v.desde > 22 || (BRIGA.has(p.atividade) || p.atividade === 'enterrar' || p.atividade === 'chorar') && v.t.atividade !== p.atividade) && trocou(v, p, this))) { tarefa(v, p, this); v.etapa = 'faz'; pedir(v, p); }
        }
        if (v.refazer && !v.espera) { v.refazer = false; if (v.rota || caminhos.bloqueado(v.x, v.y)) pedir(v, p); }

        let andando = false, x = v.x, y = v.y; Object.assign(pose, POSE);
        if (v.rota) {
          let resta = v.passo * dt; andando = true;
          while (resta > 0 && v.rota) {
            const q = v.rota[v.i], dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy);
            if (d > 0.01) v.giro = Math.atan2(dx, dy);
            if (d <= resta) { v.x = q.x; v.y = q.y; resta -= d; if (++v.i >= v.rota.length) chegar(v); } else { v.x += dx / d * resta; v.y += dy / d * resta; resta = 0; }
          }
          x = v.x; y = v.y;
        } else if (v.etapa === 'casa' || (v.etapa === 'faz' && v.dentro)) {   // entrou em casa ou na sauna
          v.tempo += dt; if (v.etapa === 'faz' && ['tratar', 'cuidar_de_vizinho'].includes(v.t.atividade) && v.tempo > 14 && !v.espera) { v.vez++; pedir(v, p); } continue;
        }
        if (v.bicho) v.bicho.cuidado = 2;                               // o bicho espera
        const f = tempo * 9 + s * 9, balanco = Math.sin(f);
        const levando = v.carga && LEVAR[v.carga];
        if (andando) {
          pose.d = -balanco * 0.55; pose.e = balanco * 0.55; pose.perna = null;
          // quem nao esconde o que sente mostra no andar
          const s0 = oMaisForte(p, (k) => k.forca >= 35);
          if (s0 && aparece(p, s0)) {
            if (s0.tipo === 'tristeza' || s0.tipo === 'saudade' || s0.tipo === 'vergonha' || s0.tipo === 'culpa') { pose.cx = 0.24; pose.d *= 0.35; pose.e *= 0.35; }
            else if (s0.tipo === 'alegria' || s0.tipo === 'amor' || s0.tipo === 'esperanca') { pose.y = Math.abs(balanco) * 0.028; pose.d *= 1.35; pose.e *= 1.35; }
            else if (s0.tipo === 'raiva' || s0.tipo === 'ciume') { pose.cx = 0.12; pose.d *= 1.5; pose.e *= 1.5; }
            else if (s0.tipo === 'medo') { pose.gira = Math.sin(tempo * 2.1 + s * 9) * 0.35; }
          }
          const md = v.etapa === 'faz' && FERRAMENTA[v.t.atividade]; if (md) { pose.md = md; pose.d = md === 'balde' || md === 'cesto' ? 0.25 : md === 'cajado' ? 0.75 + balanco * 0.1 : 1.15; }
          if (levando) Object.assign(pose, { d: levando.d, e: v.carga === 'madeira' ? balanco * 0.5 : levando.e, ad: levando.ad || 0, ae: levando.ae || 0, md: null });
        } else {
          v.tempo += dt; let gesto = 'parado';
          if (v.espera && v.etapa !== 'larga') v.tempo = 0;            // o trabalho so conta depois de chegar
          if (v.etapa === 'larga') {                                    // abaixa, poe na pilha e so entao solta
            const k = v.tempo / LARGAR; Object.assign(pose, agachar(Math.sin(Math.min(1, k) * Math.PI))); if (v.carga === 'agua') { pose.ad = levando.ad; pose.ae = levando.ae; }
            if (k >= 0.5 && !v.largou) { v.largou = true; this.estoque?.mexer(v.carga, v.x, v.y, 1); if (v.carga === 'madeira') this.aoBater?.('tora', lugar); v.carga = null; }
            if (k >= 1) { v.etapa = 'faz'; v.vez++; if (e === 'dia' && trocou(v, p, this)) tarefa(v, p, this); if (e === 'dia') pedir(v, p); }
            v.gesto = 'larga';
          } else if (v.etapa === 'festa') { gesto = v.gesto = gestoDe('festejar', { vez: Math.floor(tempo / 12 + s * 9) }); Object.assign(pose, GESTOS[gesto](v.tempo, s)); }
          else {
            const t = v.t, dura = t.carga && DURA[t.atividade], feito = (v.feito || 0) + v.tempo;
            if (t.com != null) {
              const o = rival(v, p); if (o) { v.juntos += dt; mirar(v, o); }
              gesto = v.gesto = o ? t.atividade : 'esperarBriga'; Object.assign(pose, GESTOS[gesto](tempo, p.id < t.com ? 0 : 1)); x += Math.sin(v.giro) * pose.vai; y += Math.cos(v.giro) * pose.vai;
            } else if (dura && feito > dura - 1.2) {                         // junta o que fez e poe nas costas
              const k = (feito - dura + 1.2) / 1.2; Object.assign(pose, agachar(Math.sin(Math.min(1, k) * Math.PI)));
              if (k >= 0.5 && !v.carga) { v.carga = v.levou = t.carga; v.deFeixe = t.atividade === 'recolher'; if (v.deFeixe) { this.roca?.levar(v.feixe); v.feixe = null; } else if (t.atividade === 'cortar_lenha') this.mata?.recolher(v.caida?.x ?? v.x, v.caida?.y ?? v.y); else if (['carregar', 'guardar', 'buscar_lenha', 'buscar_comida', 'buscar_pao', 'trocar', 'pedir_ajuda'].includes(t.atividade)) this.estoque?.mexer(v.carga, v.x, v.y, -1); else if (t.atividade === 'tosquiar' && v.bicho) v.bicho.tosada = 300; }
              if (k >= 1) { v.etapa = 'leva'; v.feito = 0; pedir(v, p); }
            } else if (t.atividade === 'passear') { pose.d = pose.e = 0.05; if (v.tempo > 2.5) { v.vez++; pedir(v, p); } }
            else if (t.atividade === 'brincar') {                       // corre em roda
              const r = (v.volta ??= caminhos.folga(v, 0.7)) * Math.min(1, v.tempo * 0.5), a = v.tempo * 0.9; x += Math.sin(a) * r * 0.9; y += Math.sin(a * 0.7) * r * 0.4;
              if (caminhos.bloqueado(x, y)) { x = v.x; y = v.y; } andando = r > 0.1; v.giro = Math.atan2(Math.cos(a), Math.cos(a * 0.7) * 0.4); pose.d = 1.6 + balanco * 0.8; pose.e = 1.6 - balanco * 0.8; pose.perna = null; v.gesto = null;
            } else {
              const b = casas.get(t.obra);
              gesto = v.gesto = gestoDe(t.atividade, { campo: campos.get(t.campo)?.estagio, vez: Math.floor(v.tempo / 9) + v.vez, bicho: v.bicho?.especie, caida: !!v.caida, poco: v.poco, lado: v.lado, horta: v.horta, crianca, faseDaObra: b?.estado === 'obra' ? b.fase || 1 : 2 });
              Object.assign(pose, GESTOS[gesto](v.tempo + s * 3, s));
              if (gesto === 'darMilho') this.rebanho?.chamar(v.terreiro, v.x + Math.sin(v.giro) * 0.55, v.y + Math.cos(v.giro) * 0.55);
              if (t.atividade === 'assar') { x += Math.sin(v.giro) * pose.vai; y += Math.cos(v.giro) * pose.vai; }
              if (t.atividade === 'cacar' || t.atividade === 'pastorear') mirar(v, v.vai?.olha);
              // muda de lugar de vez em quando: outra leira, outro bicho, outro pe de fruta
              const troca = { lavrar: 9, coletar: 7.5, cuidar_animais: 18, pastorear: 9, cacar: 13, construir: 27, colher_ervas: 9, tratar: 7, cuidar_de_vizinho: 7, moer: 13, assar: 13, tecer: 16, tosquiar: 14, defumar: 13, cuidar_da_horta: 11, cuidar_das_galinhas: 10 }[t.atividade];
              if (troca && v.tempo > troca + s * 3 && !(dura && feito > dura - 4)) { if (t.atividade === 'tosquiar' && v.bicho) v.bicho.tosada = 300; v.vez++; v.feito = feito; v.tempo = 0; pedir(v, p); }
            }
          }
        }

        const t = 1.15 * (p.idade < 15 ? 0.55 + p.idade / 33 : 1), a = veste(p), piso = caminhos.piso(x, y), cabelo = p.idade > 58 ? c.set('#dcdcd4') : a.cabelo;
        lugar.set(x - N / 2, Math.max(terreno.altura(x, y), piso) + (andando ? Math.abs(balanco) * 0.03 : 0) + pose.y * t, y - N / 2);
        base.compose(lugar, quat.setFromEuler(eul.set(0, v.giro + pose.gira, andando ? balanco * 0.05 : 0, 'YXZ')), tam.setScalar(t));
        aux.makeRotationX(pose.cx); aux.setPosition(0, 0.1 - Math.cos(pose.cx) * 0.1, -Math.sin(pose.cx) * 0.1); corpo.multiplyMatrices(base, aux);
        for (const d of [1, -1]) por('perna', articular(base, d * 0.043, 0.1, 0, -(pose.perna ?? balanco * d * 0.6)));
        const peles = p.roupa === 0; if (peles) por('peles', corpo, a.pelo); else if (p.roupa > 0) por(a.mulher ? 'barra' : 'barraCurta', corpo, a.trama);
        por(a.mulher ? 'vestido' : 'tunica', corpo, peles ? a.couro : a.roupa); por('rosto', corpo, a.pele); por(a.mulher ? 'longo' : 'curto', corpo, cabelo); if (p.profissao === 'curandeira') { por('lenco', corpo); por('avental', corpo); }
        else if (p.profissao === 'padeiro') { por('gorro', corpo); por('aventalLiso', corpo); } else if (p.profissao === 'moleiro') por('aventalLiso', corpo); else if (p.profissao === 'tecelao') por('faixa', corpo);
        for (const d of [1, -1]) {
          const m = articular(corpo, d * 0.1, 0.262, 0, -(d > 0 ? pose.d : pose.e), d * (0.16 + (d > 0 ? pose.ad : pose.ae)));
          por('braco', m, peles ? a.mangaCouro : a.manga); por('mao', m, a.pele);
          const n = d > 0 ? pose.md : pose.me; if (n) { aux.makeTranslation(0, -0.15, 0); por(n, junta.multiply(aux)); }
        }
        onde.set(p.id, lugar.clone());
        // o pe toca o chao cada vez que o corpo desce
        const pe = Math.floor(f / Math.PI); if (andando && pe !== v.pe) this.aoPisar?.(lugar, 0.45 + 0.55 * Math.min(1, p.idade / 15)); v.pe = pe;
        if (v.carga && LEVAR[v.carga]) por(v.carga === 'comida' && v.deFeixe ? 'cFeixe' : v.carga === 'madeira' && !andando ? 'cTora' : LEVAR[v.carga].malha, corpo);   // na hora de largar a tora desce do ombro para os bracos
        if (pose.f) por(`f_${pose.f}`, corpo);
        if (pose.chao) por(`chao_${pose.chao}`, base); if (pose.banco) por('chao_banco', base);
        if (pose.grito) por('grito', corpo); if (pose.poeira) { aux.makeScale(0.6 + pose.poeira, (1 - pose.poeira) * 1.6 + 0.05, 0.6 + pose.poeira); por('poeira', junta.multiplyMatrices(base, aux)); }
        if (pose.bate) { if (v.u != null && v.u < 0.7 && pose.u >= 0.7) this.aoBater?.(pose.bate, lugar); v.u = pose.u; } else v.u = null;
        if (p.id === this.escolhida) { anel.visible = true; anel.position.copy(lugar); anel.position.y += 0.03; }
      }
      // poucas buscas por quadro, para a tela nao engasgar de manha
      for (let i = 0; i < 4 && fila.length; i++) {
        const { v, p } = fila.shift(); v.espera = false; if (vidas.get(p.id) !== v) continue;
        v.vai = destino(v, p, this); v.volta = undefined; v.rota = caminhos.tracar(v, v.vai); v.i = 0;
        // o caminho anda por meias celulas; o ultimo passo leva ao ponto exato, se der
        let d = 0; for (let k = 1; k < v.rota.length; k++) d += Math.hypot(v.rota[k].x - v.rota[k - 1].x, v.rota[k].y - v.rota[k - 1].y);
        const calmo = v.etapa === 'faz' && ['passear', 'pastorear', 'coletar', 'cacar'].includes(v.t.atividade) ? 0.5 : v.carga ? 0.8 : 1;
        v.passo = Math.max(PASSO * calmo * (0.85 + sorte(p.id, 15) * 0.3), d / (v.t.com != null ? 14 : 32));   // quem vai longe aperta o passo
        this.aoTracar?.(v.rota);
      }
      for (const m of Object.values(malhas)) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
    vidas,
  };
}
