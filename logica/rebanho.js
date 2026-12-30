// Vacas e ovelhas: leite o ano todo, carne no abate de outono.
import { sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { LIVRE, casasProntas, indice, prontas, registrar } from './estado.js';
import { porta, regiaoDoCentro, regioes } from './passagem.js';
import { anotarFonte } from './fartura.js';
import { produtividade } from './mente.js';

const DIA_CRIAS = 40;
const DIA_ABATE = 255; // antes do inverno, só fica o que cabe abrigado
const CRIAS = { vacas: 0.35, ovelhas: 0.6 };
const LEITE = { primavera: 1.1, verao: 1.2, outono: 0.8, inverno: 0.3 };

// Chão de curral que cada animal pede, em células.
const CHAO = { vacas: 1.3, ovelhas: 0.5 };
export const chaoDoRebanho = ({ rebanho }) => rebanho.vacas * CHAO.vacas + rebanho.ovelhas * CHAO.ovelhas;

/** Quem dorme e come dentro da cerca hoje. O resto fica por perto até a cerca crescer. */
export function recolherAoCurral(mundo) {
  const { rebanho } = mundo;
  let chao = prontas(mundo, 'curral').reduce((s, c) => s + c.largura * c.altura, 0) * 1.05;
  rebanho.noCurral = { vacas: 0, ovelhas: 0 };
  for (const especie of ['vacas', 'ovelhas']) {
    rebanho.noCurral[especie] = Math.min(rebanho[especie], Math.floor(chao / CHAO[especie]));
    chao -= rebanho.noCurral[especie] * CHAO[especie];
  }
}

const cabecas = ({ vacas, ovelhas }) => vacas + ovelhas * 0.25;

export const pastoresNecessarios = (mundo) =>
  Math.ceil(cabecas(mundo.rebanho) / mundo.configuracao.rebanho.cabecasPorPastor);

const leitePorDia = (mundo) => {
  const { leitePorVaca, leitePorOvelha } = mundo.configuracao.rebanho;
  return mundo.rebanho.vacas * leitePorVaca + mundo.rebanho.ovelhas * leitePorOvelha;
};

export const leiteDoAno = (mundo) => leitePorDia(mundo) * 0.8 * DIAS_POR_ANO;

/** Devolve o leite de hoje, em rações, para as famílias repartirem. */
export function cuidarDoRebanho(mundo) {
  const { rebanho, recursos, configuracao } = mundo;
  const necessarios = pastoresNecessarios(mundo);
  let leite = 0;
  if (necessarios) {
    const trabalho = mundo.pessoas.reduce(
      (soma, p) => soma + (p.profissao === 'pastor' ? produtividade(p) : 0), 0);
    // Sem pastor, as famílias ainda ordenham alguma coisa.
    const cuidado = Math.max(0.35, Math.min(1, trabalho / (necessarios * 0.75)));
    leite = leitePorDia(mundo) * LEITE[mundo.estacao] * cuidado;
  }
  // Sem curral o capim acaba: de tempos em tempos o rebanho muda de pasto.
  const curral = curralMaior(mundo);
  if (mundo.dia === 0 && !curral) mundo.pasto = null;
  if (!curral && [60, 120, 180].includes(mundo.dia)) {
    const usado = mundo.pasto;
    mundo.pasto = null;
    pasto(mundo, usado);
  }
  if (mundo.dia === DIA_CRIAS) {
    for (const [especie, taxa] of Object.entries(CRIAS)) {
      rebanho.filhotes[especie] = rebanho[especie] >= 2 ? Math.floor(rebanho[especie] * taxa + sortear(mundo)) : 0;
      rebanho[especie] += rebanho.filhotes[especie];
    }
  }
  if (mundo.dia === DIA_ABATE) {
    rebanho.filhotes = { vacas: 0, ovelhas: 0 }; // já cresceram
    const regras = configuracao.rebanho;
    const vagas = 2 + Math.floor(casasProntas(mundo).length * regras.vacasPorCasa) +
      (Math.min(prontas(mundo, 'celeiro').length, 1 + Math.floor(mundo.pessoas.length / 60)) + (curral ? 1 + Math.floor(mundo.pessoas.length / 120) : 0)) * regras.vacasPorCeleiro;
    abater(mundo, 'vacas', rebanho.vacas - vagas);
    abater(mundo, 'ovelhas', rebanho.ovelhas - Math.floor(vagas * regras.ovelhasPorVaca));
    if (rebanho.vacas < 2 && mundo.fome < 0.1) rebanho.vacas = 2; // trocadas com os vales vizinhos
    if (rebanho.ovelhas < 2 && mundo.fome < 0.1) rebanho.ovelhas = 4;
  }
  // Na fome, os animais são a última reserva.
  if (mundo.fome > 0.05 && recursos.comida < mundo.pessoas.length && cabecas(rebanho) > 0) {
    if (rebanho.ovelhas > 0) abater(mundo, 'ovelhas', Math.ceil(rebanho.ovelhas * 0.1));
    else abater(mundo, 'vacas', 1);
    if (mundo.diaTotal - (mundo.ultimoAbateDeFome ?? -Infinity) >= DIAS_POR_ANO) {
      mundo.ultimoAbateDeFome = mundo.diaTotal;
      registrar(mundo, 'rebanho', 'Sem grão nos depósitos, a vila começou a abater os próprios animais.');
    }
  }
  recolherAoCurral(mundo);
  return leite;
}

const curralMaior = (mundo) => prontas(mundo, 'curral').toSorted((a, b) => b.largura * b.altura - a.largura * a.altura || a.id - b.id)[0];

/** De manhã: quem cuida dos animais vai aonde eles estão. */
export function escalarPastores(mundo) {
  // Com curral, os que não couberam pastam ali ao lado, em frente à porteira.
  const curral = curralMaior(mundo);
  if (curral) mundo.pasto = porta(mundo, curral);
  for (const { id, isolado, rotina } of mundo.pessoas) {
    if (!isolado && ['cuidar_animais', 'pastorear'].includes(rotina?.atividade)) Object.assign(rotina, curral ? { x: curral.x + 0.5 + (id % (curral.largura * 2 - 1)) / 2, y: curral.y + curral.altura / 2 } : pasto(mundo));
  }
}

function abater(mundo, especie, quantos) {
  if (quantos <= 0) return;
  const { carneVaca, carneOvelha } = mundo.configuracao.rebanho;
  const { rebanho } = mundo;
  rebanho[especie] -= quantos;
  rebanho.filhotes[especie] = Math.min(rebanho.filhotes[especie], rebanho[especie]);
  const carne = quantos * (especie === 'vacas' ? carneVaca : carneOvelha);
  mundo.recursos.comida += carne;
  anotarFonte(mundo, 'carne', carne);
}

/** Um descampado livre perto da vila, longe do que acabou de ser usado. */
export function pasto(mundo, usado = null) {
  if (mundo.pasto) return mundo.pasto;
  const { largura, altura, construivel } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const { x: cx, y: cy } = mundo.centro;
  let menor = Infinity;
  mundo.pasto = usado ?? { x: cx + 0.5, y: cy + 0.5 };
  for (let y = Math.max(2, cy - 50); y < Math.min(altura - 2, cy + 50); y++) {
    for (let x = Math.max(2, cx - 50); x < Math.min(largura - 2, cx + 50); x++) {
      const distancia = Math.hypot(x - cx, y - cy);
      if (distancia < 10 || distancia >= menor) continue;
      if (usado && Math.hypot(x - usado.x, y - usado.y) < 9) continue;
      let aberto = true;
      for (let j = -2; j <= 2 && aberto; j++) {
        for (let i = -2; i <= 2 && aberto; i++) {
          const c = (y + j) * largura + x + i;
          aberto = construivel[c] === 1 && mapa[c] === aqui && ocupacao[c] === LIVRE && mundo.madeira[c] < 30;
        }
      }
      if (!aberto) continue;
      menor = distancia;
      mundo.pasto = { x: x + 0.5, y: y + 0.5 };
    }
  }
  return mundo.pasto;
}
