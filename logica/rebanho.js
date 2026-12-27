// Vacas e ovelhas: leite o ano todo, carne no abate de outono.
import { sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { LIVRE, casasProntas, indice, prontas, registrar } from './estado.js';
import { regiaoDoCentro, regioes } from './passagem.js';
import { produtividade } from './mente.js';

const DIA_CRIAS = 40;
const DIA_ABATE = 255; // antes do inverno, só fica o que cabe abrigado
const CRIAS = { vacas: 0.35, ovelhas: 0.6 };
const LEITE = { primavera: 1.1, verao: 1.2, outono: 0.8, inverno: 0.3 };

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
  if (mundo.dia === 0) mundo.pasto = null; // a cada primavera procuram o melhor pasto
  if (mundo.dia === DIA_CRIAS) {
    for (const [especie, taxa] of Object.entries(CRIAS)) {
      if (rebanho[especie] >= 2) rebanho[especie] += Math.floor(rebanho[especie] * taxa + sortear(mundo));
    }
  }
  if (mundo.dia === DIA_ABATE) {
    const regras = configuracao.rebanho;
    const vagas = 2 + Math.floor(casasProntas(mundo).length * regras.vacasPorCasa) +
      prontas(mundo, 'celeiro').length * regras.vacasPorCeleiro;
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
  return leite;
}

function abater(mundo, especie, quantos) {
  if (quantos <= 0) return;
  const { carneVaca, carneOvelha } = mundo.configuracao.rebanho;
  mundo.rebanho[especie] -= quantos;
  mundo.recursos.comida += quantos * (especie === 'vacas' ? carneVaca : carneOvelha);
}

/** Um descampado livre perto da vila. */
export function pasto(mundo) {
  if (mundo.pasto) return mundo.pasto;
  const { largura, altura, construivel } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const { x: cx, y: cy } = mundo.centro;
  let menor = Infinity;
  mundo.pasto = { x: cx + 0.5, y: cy + 0.5 };
  for (let y = Math.max(2, cy - 50); y < Math.min(altura - 2, cy + 50); y++) {
    for (let x = Math.max(2, cx - 50); x < Math.min(largura - 2, cx + 50); x++) {
      const distancia = Math.hypot(x - cx, y - cy);
      if (distancia < 10 || distancia >= menor) continue;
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
