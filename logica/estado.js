// Consultas e dados derivados. O que está no índice nunca é salvo:
// é sempre reconstruído a partir do próprio mundo.
import { DIAS_POR_ANO } from './configuracao.js';

const indices = new WeakMap();

export function indice(mundo) {
  let atual = indices.get(mundo);
  if (!atual) {
    const { terreno } = mundo;
    const agua = terreno.tipos.map((nome) => nome.startsWith('agua'));
    atual = {
      porId: new Map([...mundo.mortos, ...mundo.pessoas].map((p) => [p.id, p])),
      agua: Uint8Array.from(terreno.tipo, (tipo) => (agua[tipo] ? 1 : 0)),
      ocupacao: null,
      regioes: null, // calculado em passagem.js quando alguém precisa
      matasPorDistancia: matasPorDistancia(mundo),
    };
    indices.set(mundo, atual);
    refazerOcupacao(mundo);
  }
  return atual;
}

/** Células com árvores no terreno original, da mais perto para a mais longe do centro. */
function matasPorDistancia({ terreno, centro }) {
  const { largura, madeira } = terreno;
  const lista = [];
  madeira.forEach((pontos, celula) => {
    if (!pontos) return;
    const distancia = Math.hypot((celula % largura) - centro.x, Math.floor(celula / largura) - centro.y);
    lista.push({ celula, distancia });
  });
  return lista.sort((a, b) => a.distancia - b.distancia || a.celula - b.celula);
}

export const LIVRE = 0;
export const CONSTRUCAO = 1;
export const CAMPO = 2;
export const CAMINHO = 3;
export const PASSAGEM = 4; // ponte ou píer: pisa-se mesmo sobre a água
export const PATIO = 5; // onde se empilha: pisa-se, mas não se constrói

export function refazerOcupacao(mundo) {
  const dados = indice(mundo);
  const { largura, altura } = mundo.terreno;
  const ocupacao = new Uint8Array(largura * altura);
  const contagem = new Map();
  for (const obra of mundo.construcoes) {
    for (const celula of obra.rota) contagem.set(celula, (contagem.get(celula) ?? 0) + 1);
  }
  mundo.caminhos = [...contagem].map(([celula, vezes]) => {
    ocupacao[celula] = CAMINHO;
    return {
      celula,
      x: celula % largura,
      y: Math.floor(celula / largura),
      uso: vezes >= 10 ? 3 : vezes >= 4 ? 2 : 1,
    };
  });
  for (const campo of mundo.campos) marcar(ocupacao, largura, campo, CAMPO);
  if (mundo.patio) marcar(ocupacao, largura, mundo.patio, PATIO);
  const { agua } = dados;
  for (const obra of mundo.construcoes) {
    if (obra.tipo !== 'ponte' && obra.tipo !== 'pier') {
      marcar(ocupacao, largura, obra, CONSTRUCAO);
      continue;
    }
    for (const celula of celulasDe(largura, obra)) {
      ocupacao[celula] = agua[celula] && obra.estado === 'obra' ? CONSTRUCAO : PASSAGEM;
    }
  }
  mundo.caminhos = mundo.caminhos.filter(({ celula }) => ocupacao[celula] === CAMINHO)
    .map(({ x, y, uso }) => ({ x, y, uso }));
  dados.ocupacao = ocupacao;
  dados.regioes = null;
  dados.margens = null;
  dados.daPraca = null;
  dados.margemDaCasa = new Map();
}

function marcar(ocupacao, largura, area, valor) {
  for (const celula of celulasDe(largura, area)) ocupacao[celula] = valor;
}

export function* celulasDe(larguraMapa, { x, y, largura, altura }) {
  for (let j = y; j < y + altura; j++) {
    for (let i = x; i < x + largura; i++) yield j * larguraMapa + i;
  }
}

export const buscarPessoa = (mundo, id) => (id == null ? undefined : indice(mundo).porId.get(id));
export const buscarConstrucao = (mundo, id) => mundo.construcoes.find((c) => c.id === id);
export const idadeEmDias = (mundo, pessoa) => mundo.diaTotal - pessoa.nascimento;
export const idade = (mundo, pessoa) => Math.floor(idadeEmDias(mundo, pessoa) / DIAS_POR_ANO);
export const moradores = (mundo, casa) => mundo.pessoas.filter((p) => p.casaId === casa.id);
export const casasProntas = (mundo) =>
  mundo.construcoes.filter((c) => c.tipo === 'casa' && c.estado === 'pronta');
export const prontas = (mundo, tipo) =>
  mundo.construcoes.filter((c) => c.tipo === tipo && c.estado === 'pronta');
export const nomeCompleto = (p) => `${p.nome} ${p.patronimico}`;
export const novoId = (mundo) => mundo.proximoId++;

/** Quanto a vila está cheia: 0 vazia, 1 no tamanho-alvo. */
export const lotacao = (mundo) => mundo.pessoas.length / mundo.configuracao.populacao.alvo;

const MAXIMO_EVENTOS = 400;

export function registrar(mundo, tipo, texto, { marco = false, pessoas = [], lugar = null, dados = null } = {}) {
  const evento = { id: novoId(mundo), ano: mundo.ano, dia: mundo.dia, tipo, texto, pessoas, lugar, ...(dados ? { dados } : {}) }; // dados: o que a pena do escriba precisa saber
  mundo.eventos.push(evento);
  if (mundo.eventos.length > MAXIMO_EVENTOS) mundo.eventos.shift();
  if (marco) mundo.marcos.push(evento);
  return evento;
}

/** Marco que só acontece uma vez na história. */
export function primeiraVez(mundo, tipo, texto, extras) {
  if (!mundo.marcos.some((m) => m.tipo === tipo)) {
    registrar(mundo, tipo, texto, { ...extras, marco: true });
  }
}
