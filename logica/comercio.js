// O mercador chega a pé, com um animal de carga, monta a banca perto da praça
// e troca o que sobra na vila por ferro, sal, sementes e ferramentas.
import { venderAoMercador } from './rebanho.js';
import { chance, escolher, sortear } from './aleatorio.js';
import { capacidadeComum } from './armazem.js';
import { terraLavrada } from './construcao.js';
import { SAL_POR_ANO, consumoDiario, reservaDeLenha } from './despensa.js';
import { CAMINHO, LIVRE, indice, prontas, registrar } from './estado.js';
import { anotarFonte, folga, metaDeDias } from './fartura.js';
import { FERRO_POR_FERRAMENTA, ferramentasNecessarias } from './ferramentas.js';
import { SEMENTE_POR_CAMPO } from './lavoura.js';
import { semRoupa } from './tecelagem.js';
import { guardarTipo } from './mantimentos.js';
import { comprarGalinhas } from './quintal.js';
import { celulaEm, podeAndar, pontoDe, regiaoDoCentro, regioes } from './passagem.js';

export const NOMES_DE_MERCADOR = ['Ulf', 'Ketil', 'Orm', 'Snorre', 'Egil', 'Hallbjørn', 'Torgeir', 'Asmund'];
const DIAS_DE_VISITA = [45, 135, 215]; // primavera, verão e outono
const CHANCE_POR_VISITA = 0.2;
const ESPERA_MAXIMA = 500; // dias; depois disso ele vem com certeza
const DIAS_NA_PRACA = 34; // a caminhada da borda até a praça já conta
const DIAS_DE_PARTIDA = 14;
const PRECO = { comida: 1.25, ferro: 28, sal: 36, sementes: 32, ferramentas: 16 }; // em rações
const VALE = { peles: 20, madeira: 20, roupas: 30, la: 12, comida: 1 };
const CABE_NA_CARGA = { peles: 40, madeira: 40, roupas: 6, la: 40, comida: 400 };
const RACOES_QUE_TRAZ = 900; // quando se manda pedir, vem com mais cavalos
const RESERVA_CURTA = 0.6; // ver folga, em fartura.js

function chegadaAPe(mundo) {
  const { largura, altura } = mundo.terreno;
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const { x: cx, y: cy } = mundo.centro;
  let borda = null;
  let perto = Infinity;
  let longe = celulaEm(mundo, cx, cy);
  let maior = 0;
  mapa.forEach((regiao, celula) => {
    if (regiao !== aqui) return;
    const [x, y] = [celula % largura, Math.floor(celula / largura)];
    const distancia = Math.hypot(x - cx, y - cy);
    const naBorda = x === 0 || y === 0 || x === largura - 1 || y === altura - 1;
    if (naBorda && distancia < perto) [perto, borda] = [distancia, celula];
    if (distancia > maior) [maior, longe] = [distancia, celula];
  });
  return pontoDe(mundo, borda ?? longe); // sem saída a pé, vem do ponto mais distante
}

function lugarDaBanca(mundo) {
  const { ocupacao } = indice(mundo);
  const { x: cx, y: cy } = mundo.centro;
  for (let raio = 2; raio < 8; raio++) {
    for (let giro = 0; giro < 8; giro++) {
      const x = Math.floor(cx + Math.cos((giro * Math.PI) / 4) * raio);
      const y = Math.floor(cy + Math.sin((giro * Math.PI) / 4) * raio);
      const celula = celulaEm(mundo, x, y);
      if (podeAndar(mundo, x, y) && [LIVRE, CAMINHO].includes(ocupacao[celula]) &&
        regioes(mundo)[celula] === regiaoDoCentro(mundo)) return pontoDe(mundo, celula);
    }
  }
  return pontoDe(mundo, celulaEm(mundo, cx, cy));
}

/** O que a vila quer, do mais urgente ao menos, e quanto o mercador consegue trazer. */
function pedidos(mundo) {
  const { recursos, pessoas } = mundo;
  const faltam = Math.max(0, ferramentasNecessarias(mundo) - recursos.ferramentas);
  const ferreiro = prontas(mundo, 'oficina').length > 0;
  // Compra-se comida antes de a fome chegar, e isso vem primeiro.
  const quanto = folga(mundo);
  const comida = quanto < RESERVA_CURTA ? Math.min(RACOES_QUE_TRAZ, consumoDiario(mundo) * metaDeDias(mundo) * (RESERVA_CURTA - quanto)) : 0;
  return [
    ['comida', comida],
    ['ferro', ferreiro ? Math.max(0, (faltam + ferramentasNecessarias(mundo)) * FERRO_POR_FERRAMENTA + 2 - recursos.ferro) : 0],
    ['ferramentas', ferreiro ? 0 : Math.min(2, faltam)],
    ['sal', Math.max(0, pessoas.length * SAL_POR_ANO * 1.2 - recursos.sal)],
    ['sementes', Math.max(0, terraLavrada(mundo) * SEMENTE_POR_CAMPO - recursos.sementes)],
  ].map(([nome, quanto]) => [nome, Math.ceil(quanto)]);
}

function sobras(mundo) {
  const { recursos } = mundo;
  const temos = {
    peles: Math.floor(recursos.peles),
    madeira: Math.floor(Math.max(0, recursos.madeira - 40 - reservaDeLenha(mundo) * 3)),
    roupas: Math.floor(Math.max(0, recursos.roupas - semRoupa(mundo))),
    la: Math.floor(Math.max(0, recursos.la - 20)),
    // Grão só sai se a vila tem mais do que precisa guardar, ou se já não tem onde pôr.
    comida: folga(mundo) < 1.05 && recursos.comida < capacidadeComum(mundo) ? 0
      : Math.floor(Math.max(0, recursos.comida - Math.min(consumoDiario(mundo) * 120, capacidadeComum(mundo) * 0.7)) * 0.5),
  };
  return Object.fromEntries(Object.entries(temos).map(([nome, n]) => [nome, Math.min(n, CABE_NA_CARGA[nome])]));
}

const conta = {
  ferro: (n) => (n === 1 ? 'uma barra de ferro' : `${n} barras de ferro`),
  ferramentas: (n) => (n === 1 ? 'uma ferramenta' : `${n} ferramentas`),
  sal: (n) => (n === 1 ? 'um saco de sal' : `${n} sacos de sal`),
  sementes: (n) => (n === 1 ? 'um saco de sementes' : `${n} sacos de sementes`),
  peles: (n) => (n === 1 ? 'uma pele' : `${n} peles`),
  roupas: (n) => (n === 1 ? 'uma roupa de lã' : `${n} roupas de lã`),
  la: (n) => (n === 1 ? 'um saco de lã' : `${n} sacos de lã`),
  madeira: (n) => (n === 1 ? 'uma carga de madeira' : `${n} cargas de madeira`),
  comida: (n) => (n === 1 ? 'uma ração de comida' : `${n} rações de comida`),
};
const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
const descrever = (mapa) => Object.entries(mapa).filter(([, n]) => n > 0).map(([nome, n]) => conta[nome](n));

function negociar(mundo) {
  const { recursos, mercador } = mundo;
  const oferta = sobras(mundo);
  let credito = Object.entries(oferta).reduce((soma, [nome, n]) => soma + n * VALE[nome], 0);
  const comprado = {};
  for (const [nome, quer] of pedidos(mundo)) {
    const leva = Math.min(quer, Math.floor(credito / PRECO[nome]));
    if (!leva) continue;
    comprado[nome] = leva;
    credito -= leva * PRECO[nome];
  }
  let divida = Object.entries(comprado).reduce((soma, [nome, n]) => soma + n * PRECO[nome], 0);
  const pago = {};
  for (const [nome, vale] of Object.entries(VALE)) {
    const quantos = Math.min(oferta[nome], Math.ceil(divida / vale));
    if (quantos <= 0) continue;
    pago[nome] = quantos;
    recursos[nome] -= quantos;
    divida -= quantos * vale;
  }
  if (pago.comida) guardarTipo(mundo, 'grao', -pago.comida);
  for (const [nome, n] of Object.entries(comprado)) recursos[nome] += n;
  if (comprado.comida) anotarFonte(mundo, 'comprada', comprado.comida);
  mercador.leva = descrever(pago);
  registrar(mundo, 'mercador', mercador.leva.length
    ? `Trocamos com o mercador ${mercador.nome} ${juntar(mercador.leva)} por ${juntar(descrever(comprado))}.`
    : `O mercador ${mercador.nome} mostrou o que trazia, mas não tínhamos o que trocar.`,
  { dados: { nome: mercador.nome, leva: juntar(mercador.leva), traz: juntar(descrever(comprado)) } });
}

export function receberMercador(mundo) {
  const { mercador, diaTotal } = mundo;
  if (!mercador) {
    // Fica conhecido o caminho: a uma vila maior ele vem mais vezes.
    const fama = Math.min(1.8, 0.8 + mundo.pessoas.length / 100);
    if (!DIAS_DE_VISITA.includes(mundo.dia)) return;
    const sumido = diaTotal - mundo.ultimoMercador > ESPERA_MAXIMA;
    // Com a reserva curta manda-se recado pelos vales, e ele vem quase sempre.
    const chamado = folga(mundo) < RESERVA_CURTA && mundo.pessoas.length >= 15 ? 3 : 1;
    if (!chance(mundo, CHANCE_POR_VISITA * fama * chamado) && !sumido) return;
    mundo.ultimoMercador = diaTotal;
    mundo.mercador = {
      nome: escolher(mundo, NOMES_DE_MERCADOR), chegada: chegadaAPe(mundo), ...lugarDaBanca(mundo), partida: false,
      traz: ['ferro', 'sal', 'sementes', 'ferramentas', 'galinhas', ...(folga(mundo) < RESERVA_CURTA ? ['comida'] : [])], leva: [],
      negocia: diaTotal + 16 + Math.floor(sortear(mundo) * 5), ate: diaTotal + DIAS_NA_PRACA,
    };
    registrar(mundo, 'mercador', `O mercador ${mundo.mercador.nome} chegou a pé pelo vale, com um cavalo carregado.`, { dados: { nome: mundo.mercador.nome, chega: true } });
    return;
  }
  if (diaTotal === mercador.negocia) {
    negociar(mundo);
    venderAoMercador(mundo);
    comprarGalinhas(mundo);
  }
  if (diaTotal >= mercador.ate) mercador.partida = true;
  if (diaTotal >= mercador.ate + DIAS_DE_PARTIDA) mundo.mercador = null;
  // Se construíram onde estava a banca, ele muda de lugar.
  else if (!podeAndar(mundo, mercador.x, mercador.y)) Object.assign(mercador, lugarDaBanca(mundo));
}

export const bancaAberta = ({ mercador }) => Boolean(mercador && !mercador.partida);
