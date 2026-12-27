// O mundo e a passagem dos dias.
import { CONFIGURACAO_PADRAO, DIAS_POR_ANO, ESTACOES, combinar } from './configuracao.js';
import {
  casasProntas, indice, primeiraVez, registrar,
} from './estado.js';
import {
  cuidarDasCasas, iniciarObra, planejarObras, trabalharNasObras,
} from './construcao.js';
import {
  comer, cuidarDaMadeira, cuidarDosCampos, distribuirTrabalho, planejarCampos, posicionar,
  rebrotar, sortearInverno,
} from './economia.js';
import {
  cuidarDaSucessao, ensinarHerdeiros, escreverODia, fecharLivroDoAno, fundarLinhagem,
} from './escriba.js';
import { envelhecerMentes, pensarODia } from './mente.js';
import { cuidarDaLideranca, festejar } from './tradicoes.js';
import {
  criarCasal, epidemia, esquecerAntigos, formarCasais, partirDaVila, receberChegadas, viverODia,
} from './populacao.js';

const VERSAO = 1;
const MAXIMO_HISTORICO = 1000;

export const PORTES = [
  { nome: 'sítio', minimo: 0 },
  { nome: 'aldeia', minimo: 15 },
  { nome: 'vila', minimo: 50 },
  { nome: 'cidade', minimo: 120 },
];

export function criarMundo({ terreno, semente = 1, configuracao = {}, inicioReal = Date.now() }) {
  if (!terreno) throw new Error('criarMundo precisa de um terreno');
  const mundo = {
    versao: VERSAO,
    semente,
    inicioReal, // instante real (ms) do primeiro dia; o relógio parte daqui
    rng: Math.imul(semente, 2654435761) >>> 0,
    configuracao: combinar(CONFIGURACAO_PADRAO, configuracao),
    terreno,
    centro: { x: Math.round(terreno.inicio.x), y: Math.round(terreno.inicio.y) },
    diaTotal: 0,
    porte: PORTES[0].nome,
    pessoas: [],
    mortos: [],
    construcoes: [],
    campos: [],
    caminhos: [],
    madeira: Uint8Array.from(terreno.madeira),
    recursos: { comida: 1800, madeira: 60 },
    ultimaColheita: 0,
    climaAnterior: 1,
    lavoura: 0, // trabalho posto nos campos desde a primavera
    fome: 0,
    frio: false,
    invernoRigoroso: false,
    ultimoAvisoFome: -100 * DIAS_POR_ANO,
    festa: null, // { nome, ate } enquanto a vila festeja
    chefe: null, // { id, nome, desde, votos }
    chefes: [],
    eventos: [],
    marcos: [],
    historico: [],
    estatisticas: {
      nascimentos: 0, mortes: 0, casamentos: 0, chegadas: 0, partidas: 0, picoPopulacao: 0, maiorGeracao: 1,
    },
    inicioDoAno: null,
    proximoId: 1,
  };
  atualizarData(mundo);
  indice(mundo);

  const familias = [];
  for (let i = 0; i < mundo.configuracao.populacao.casaisIniciais; i++) {
    const { marido, esposa } = criarCasal(mundo, { fundador: true });
    const casa = iniciarObra(mundo, 'casa', { donos: [marido.id, esposa.id], pronta: true });
    if (!casa) throw new Error('Não há lugar para as primeiras casas perto do início');
    marido.casaId = esposa.casaId = casa.id;
    familias.push(`${esposa.nome} e ${marido.nome} ${marido.familia}`);
  }
  fundarLinhagem(mundo);
  registrar(mundo, 'fundacao', `Tudo começou com ${familias.join(', e ')}.`, { marco: true });
  planejarCampos(mundo);
  distribuirTrabalho(mundo);
  pensarODia(mundo);
  escreverODia(mundo);
  return mundo;
}

export function atualizarData(mundo) {
  mundo.ano = Math.floor(mundo.diaTotal / DIAS_POR_ANO) + 1;
  mundo.dia = mundo.diaTotal % DIAS_POR_ANO;
  mundo.estacao = ESTACOES[Math.floor(mundo.dia / 90)];
  mundo.progressoAno = mundo.dia / DIAS_POR_ANO;
}

function viverUmDia(mundo) {
  mundo.diaTotal++;
  atualizarData(mundo);
  const { dia } = mundo;

  if (dia === 0) {
    fecharAno(mundo);
    envelhecerMentes(mundo);
    ensinarHerdeiros(mundo);
    rebrotar(mundo);
    esquecerAntigos(mundo);
    planejarCampos(mundo);
  }
  if (dia === 60) receberChegadas(mundo);
  if (dia === 120) epidemia(mundo);
  if (dia === 230) partirDaVila(mundo);
  if (dia === 270) sortearInverno(mundo);

  festejar(mundo);
  pensarODia(mundo);
  viverODia(mundo);
  cuidarDaSucessao(mundo);
  if (dia % 30 === 15) formarCasais(mundo);
  if (dia % 30 === 0) {
    cuidarDasCasas(mundo);
    planejarObras(mundo);
    distribuirTrabalho(mundo);
    cuidarDaLideranca(mundo);
  } else if (dia % 10 === 0) {
    posicionar(mundo);
  }
  cuidarDosCampos(mundo);
  trabalharNasObras(mundo);
  cuidarDaMadeira(mundo);
  comer(mundo);
  conferirPorte(mundo);
  escreverODia(mundo);
  if (dia === DIAS_POR_ANO - 1) fecharLivroDoAno(mundo, mundo.inicioDoAno);
}

function conferirPorte(mundo) {
  const populacao = mundo.pessoas.length;
  mundo.estatisticas.picoPopulacao = Math.max(mundo.estatisticas.picoPopulacao, populacao);
  const porte = PORTES.findLast((p) => populacao >= p.minimo).nome;
  if (porte === mundo.porte) return;
  mundo.porte = porte;
  if (porte !== PORTES[0].nome) {
    primeiraVez(mundo, `porte_${porte}`, `Com ${populacao} moradores, o lugar já é uma ${porte}.`);
  }
}

function fecharAno(mundo) {
  mundo.inicioDoAno = { ...mundo.estatisticas };
  mundo.historico.push({
    ano: mundo.ano - 1,
    populacao: mundo.pessoas.length,
    casas: casasProntas(mundo).length,
    campos: mundo.campos.length,
    comida: Math.round(mundo.recursos.comida),
    madeira: Math.round(mundo.recursos.madeira),
  });
  if (mundo.historico.length > MAXIMO_HISTORICO) mundo.historico.shift();
}

export function avancarDias(mundo, dias) {
  for (let i = 0; i < dias; i++) viverUmDia(mundo);
  return mundo;
}

export const avancarAnos = (mundo, anos) => avancarDias(mundo, Math.round(anos * DIAS_POR_ANO));

/** Texto JSON. O terreno não vai junto; da mata, só o que mudou. */
export function salvar(mundo) {
  const { terreno, madeira, ...resto } = mundo;
  const mata = [];
  for (let i = 0; i < madeira.length; i++) {
    if (madeira[i] !== terreno.madeira[i]) mata.push(i, madeira[i]);
  }
  return JSON.stringify({ ...resto, mata });
}

export function carregar(texto, terreno) {
  const { mata, ...resto } = JSON.parse(texto);
  if (resto.versao !== VERSAO) throw new Error(`Mundo salvo em outra versão: ${resto.versao}`);
  const madeira = Uint8Array.from(terreno.madeira);
  for (let i = 0; i < mata.length; i += 2) madeira[mata[i]] = mata[i + 1];
  const mundo = { ...resto, terreno, madeira };
  mundo.configuracao = combinar(CONFIGURACAO_PADRAO, resto.configuracao);
  indice(mundo);
  return mundo;
}
