// O mundo e a passagem dos dias.
import {
  CONFIGURACAO_PADRAO, DIAS_POR_ANO, ESTACOES, combinar, dataDoDia,
} from './configuracao.js';
import {
  casasProntas, indice, nomeCompleto, primeiraVez, registrar,
} from './estado.js';
import {
  TERRA_NUA, abrirCampo, abrirPatio, cuidarDasCasas, faseDaObra, iniciarObra, planejarObras, trabalharNasObras,
} from './construcao.js';
import {
  abandonarIlhados, cuidarDaMadeira, distribuirTrabalho, escalarCacadores, planejarCampos, posicionar,
  rebrotar, sortearInverno,
} from './economia.js';
import {
  completarLivro, cuidarDaSucessao, ensinarHerdeiros, escreverODia, fecharLivroDoAno, fundarLinhagem,
} from './escriba.js';
import { ensinarFilhos, envelhecerMentes, pensarODia } from './mente.js';
import { cuidarDaLideranca, festejar } from './tradicoes.js';
import { comer, comidaTotal } from './despensa.js';
import { passarDoencas, talvezComeceSurto } from './doencas.js';
import { cuidarDosCampos, escalarLavradores } from './lavoura.js';
import { cuidarDoRebanho, escalarPastores, recolherAoCurral } from './rebanho.js';
import { cuidarDasRixas, reconhecerRixas } from './brigas.js';
import { cuidarDasErvas, escalarCurandeiras, semearErvas } from './ervas.js';
import { acharJazidas, escalarPedreiros, extrair } from './pedreira.js';
import { cuidarDosSonhos } from './sonhos.js';
import { realcarTracos } from './tracos.js';
import { acertarGuarda, guardaVazia } from './armazem.js';
import { escalarCarregadores, guardarNoArmazem, levarMaterial } from './carga.js';
import { cumprirRecados, escalarRecados } from './necessidades.js';
import { receberMercador } from './comercio.js';
import { cuidarDaFauna, povoarMata } from './fauna.js';
import { cuidarDasFerramentas } from './ferramentas.js';
import { mudarTempo, tempoInicial } from './tempo.js';
import {
  criarCasal, esquecerAntigos, formarCasais, partirDaVila, receberChegadas, viverODia,
} from './populacao.js';

const VERSAO = 9;
const ANOS_DETALHADOS = 500; // depois disso o histórico guarda um ano em cada dez
const MESES_GUARDADOS = 120;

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
    recursos: { comida: 1800, madeira: 60, ferro: 0, ferramentas: 0, sal: 0, sementes: 0, peles: 0, pedra: 0, minerio: 0, ferramentasPedra: 0, ervas: 0 },
    cortes: {}, // célula -> m³ já cortados da árvore que ainda está de pé
    rebanho: { vacas: 2, ovelhas: 6, filhotes: { vacas: 0, ovelhas: 0 }, noCurral: { vacas: 0, ovelhas: 0 } },
    ervas: [], // canteiros de ervas medicinais: { id, x, y, especie, quantidade 0..1 }
    jazidas: [], // { id, x, y, tipo: 'pedra' | 'ferro', resta, total }
    plano: null, // a próxima obra, enquanto se junta o material
    rixas: [], // as brigas da vila, ver brigas.js
    anosDeSobra: 0,
    fauna: [], // os bandos da mata
    mercador: null, // quem está de visita
    ultimoMercador: 0, // dia da última chegada
    tempo: tempoInicial(), // o que faz hoje: { tipo, forca, ate }
    umidade: 0.5, // da terra, 0..1
    pasto: null,
    patio: null, // onde fica ao relento o que não cabe no armazém
    ultimoAbateDeFome: null,
    ultimaColheita: 0,
    clima: 1, // 1 = ano normal; menos, frio e chuva; mais, sol e fartura
    colheitaDoAno: 0,
    fimDaColheita: null,
    fome: 0,
    frio: false,
    invernoRigoroso: false,
    ultimoAvisoFome: -100 * DIAS_POR_ANO,
    surto: null, // { nome, desde, casos, mortes } enquanto uma doença circula
    festa: null, // { nome, ate } enquanto a vila festeja
    chefe: null, // { id, nome, desde, votos }
    chefes: [],
    eventos: [],
    marcos: [],
    historico: [], // um resumo por ano
    mensal: [], // um resumo por mês, dos últimos dez anos
    esquecidos: [], // linhas da árvore genealógica ainda não guardadas em arquivo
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
    familias.push(`${nomeCompleto(esposa)} e ${nomeCompleto(marido)}`);
  }
  abrirPatio(mundo);
  acertarGuarda(mundo);
  fundarLinhagem(mundo);
  povoarMata(mundo);
  acharJazidas(mundo);
  registrar(mundo, 'fundacao', `Tudo começou com ${familias.join(', e ')}.`, { marco: true });
  planejarCampos(mundo);
  semearErvas(mundo);
  distribuirTrabalho(mundo);
  escalarODia(mundo);
  pensarODia(mundo);
  escreverODia(mundo);
  return mundo;
}

export function atualizarData(mundo) {
  mundo.ano = Math.floor(mundo.diaTotal / DIAS_POR_ANO) + 1;
  mundo.dia = mundo.diaTotal % DIAS_POR_ANO;
  mundo.estacao = ESTACOES[Math.floor(mundo.dia / 90)];
  const { mes, diaDoMes } = dataDoDia(mundo.dia);
  mundo.mes = mes;
  mundo.diaDoMes = diaDoMes;
  mundo.progressoAno = mundo.dia / DIAS_POR_ANO;
}

/** De manhã, cada um sabe o que o ofício e a casa pedem dele. */
function escalarODia(mundo) {
  escalarLavradores(mundo);
  escalarPastores(mundo);
  escalarCacadores(mundo);
  escalarPedreiros(mundo);
  escalarCurandeiras(mundo);
  escalarCarregadores(mundo);
  escalarRecados(mundo);
}

function viverUmDia(mundo) {
  mundo.diaTotal++;
  atualizarData(mundo);
  const { dia } = mundo;

  if (dia === 0) {
    fecharAno(mundo);
    envelhecerMentes(mundo);
    cuidarDosSonhos(mundo);
    ensinarHerdeiros(mundo);
    rebrotar(mundo);
    esquecerAntigos(mundo);
    planejarCampos(mundo);
  }
  if (dia === 60) receberChegadas(mundo);
  if (dia === 290) talvezComeceSurto(mundo);
  if (dia === 230) partirDaVila(mundo);
  if (dia === 270) sortearInverno(mundo);

  mudarTempo(mundo);
  cuidarDaFauna(mundo);
  receberMercador(mundo);
  festejar(mundo);
  escalarODia(mundo);
  pensarODia(mundo);
  cuidarDasRixas(mundo);
  passarDoencas(mundo);
  viverODia(mundo);
  cuidarDaSucessao(mundo);
  formarCasais(mundo);
  if (dia % 30 === 0) {
    cuidarDasCasas(mundo);
    planejarObras(mundo);
    distribuirTrabalho(mundo);
    ensinarFilhos(mundo);
    cuidarDaLideranca(mundo);
  } else if (dia % 10 === 0) {
    posicionar(mundo);
  }
  cumprirRecados(mundo);
  cuidarDosCampos(mundo);
  guardarNoArmazem(mundo);
  levarMaterial(mundo);
  trabalharNasObras(mundo);
  cuidarDaMadeira(mundo);
  extrair(mundo);
  cuidarDasErvas(mundo);
  cuidarDasFerramentas(mundo);
  comer(mundo, cuidarDoRebanho(mundo));
  acertarGuarda(mundo);
  conferirPorte(mundo);
  if (dia % 30 === 0) anotarMes(mundo);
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
  const { nascimentos, mortes, casamentos } = mundo.estatisticas;
  const antes = mundo.inicioDoAno ?? { nascimentos: 0, mortes: 0, casamentos: 0 };
  mundo.inicioDoAno = { ...mundo.estatisticas };
  mundo.historico.push({
    ano: mundo.ano - 1,
    populacao: mundo.pessoas.length,
    casas: casasProntas(mundo).length,
    campos: mundo.campos.length,
    comida: Math.round(comidaTotal(mundo)),
    madeira: Math.round(mundo.recursos.madeira),
    vacas: mundo.rebanho.vacas,
    ovelhas: mundo.rebanho.ovelhas,
    nascimentos: nascimentos - antes.nascimentos,
    mortes: mortes - antes.mortes,
    casamentos: casamentos - antes.casamentos,
  });
  mundo.historico = mundo.historico.filter((h) => h.ano % 10 === 0 || h.ano > mundo.ano - ANOS_DETALHADOS);
}

function anotarMes(mundo) {
  mundo.mensal.push({
    ano: mundo.ano, dia: mundo.dia, populacao: mundo.pessoas.length,
    comida: Math.round(comidaTotal(mundo)), madeira: Math.round(mundo.recursos.madeira),
  });
  if (mundo.mensal.length > MESES_GUARDADOS) mundo.mensal.shift();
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

/** Versão 2: chão com física, obras e plantações em três fases, meses. A história continua a mesma. */
function atualizarParaVersao2(mundo) {
  mundo.versao = 2;
  mundo.clima = mundo.climaAnterior ?? 1;
  delete mundo.climaAnterior;
  mundo.colheitaDoAno = 0;
  mundo.fimDaColheita = null;
  for (const obra of mundo.construcoes) {
    obra.fase = faseDaObra(obra.progresso);
    obra.fasesPagas = obra.estado === 'obra' ? obra.fase : 3;
  }
  const crescimento = { broto: 0.15, verde: 0.6, maduro: 1 };
  for (const campo of mundo.campos) {
    Object.assign(campo, TERRA_NUA);
    if (!(campo.estagio in crescimento)) continue;
    campo.crescimento = crescimento[campo.estagio];
    campo.fase = { broto: 1, verde: 2, maduro: 3 }[campo.estagio];
    campo.diasPlantado = Math.max(1, mundo.dia - 30);
    campo.cuidado = (campo.diasPlantado * 0.75) / mundo.configuracao.comida.camposPorLavrador;
  }
  for (const p of mundo.pessoas) Object.assign(p, { campoId: null, obraId: null, isolado: false });
  atualizarData(mundo);
  // Campos que ficaram do outro lado do rio são trocados por outros deste lado.
  for (let faltam = abandonarIlhados(mundo); faltam > 0 && abrirCampo(mundo); faltam--);
  distribuirTrabalho(mundo);
  escalarLavradores(mundo);
  // O dia de hoje termina em casa: o destino antigo podia ser do outro lado do rio.
  for (const p of mundo.pessoas) Object.assign(p, { atividade: 'em_casa', trabalhoX: p.x, trabalhoY: p.y });
}

/** Versão 4: tempo, bichos, mercador, ferramentas e madeira carregada. Só acrescenta, então vem antes das outras. */
function acrescentarVersao4(mundo) {
  Object.assign(mundo, { cortes: {}, mercador: null, ultimoMercador: mundo.diaTotal, tempo: tempoInicial(), umidade: 0.5 });
  mundo.tempo.ate = mundo.diaTotal;
  Object.assign(mundo.recursos, { ferro: 0, ferramentas: 0, sal: 0, sementes: 0, peles: 0 });
  mundo.rebanho.filhotes = { vacas: 0, ovelhas: 0 };
  for (const obra of mundo.construcoes) obra.material = 0;
  for (const campo of mundo.campos) Object.assign(campo, { saude: 1, semente: false });
  for (const p of [...mundo.pessoas, ...mundo.mortos]) {
    // Cada um tem a ferramenta já usada por um tempo diferente.
    Object.assign(p, { ferramenta: 40 + ((p.id * 37) % 61), ritmo: 1, cacaId: null, carga: null, entregaX: null, entregaY: null });
  }
}

/** Versão 5: números por mês e linhas da árvore. Nascimentos e mortes de anos passados saem do livro do escriba. */
function acrescentarVersao5(mundo) {
  Object.assign(mundo, { mensal: [], esquecidos: [] });
  const registros = [...mundo.estante, mundo.livro].flatMap((l) => l.registros);
  for (const h of mundo.historico) {
    if (h.ano < (mundo.estante[0] ?? mundo.livro).deAno) continue; // esse livro já está em arquivo
    const quantos = (tipo) => registros.filter((r) => r.ano === h.ano && r.tipo === tipo).length;
    Object.assign(h, { nascimentos: quantos('nascimento'), mortes: quantos('morte'), casamentos: quantos('casamento') });
  }
}

/** Versão 6: pátio, armazém com o que guarda, água em casa e recados. O que a vila já tinha é posto nos lugares. */
function acrescentarVersao6(mundo) {
  for (const c of mundo.construcoes) {
    if (c.tipo === 'casa') Object.assign(c, { agua: 5, ajuda: false });
    if (c.tipo === 'armazem' || c.tipo === 'celeiro') c.guarda = guardaVazia();
  }
  for (const p of [...mundo.pessoas, ...mundo.mortos]) Object.assign(p, { sede: 0, recado: null });
  abrirPatio(mundo);
  acertarGuarda(mundo);
}

/** Versão 9: traços novos, sonhos, rixas, ervas, pedra. Só acrescenta; o que já foi vivido fica como estava. */
function acrescentarVersao9(mundo) {
  Object.assign(mundo, { ervas: [], jazidas: [], plano: null, anosDeSobra: 0 });
  Object.assign(mundo.recursos, { pedra: 0, minerio: 0, ferramentasPedra: 0, ervas: 0 });
  for (const obra of mundo.construcoes) Object.assign(obra, { pedraFalta: 0, pedra: 0 });
  for (const campo of mundo.campos) delete campo.anosSobrando;
  for (const p of [...mundo.pessoas, ...mundo.mortos]) {
    realcarTracos(mundo, p);
    Object.assign(p, {
      desejo: null, briga: null, luto: null, brigaCom: null, material: 'ferro', jazidaId: null, cuidado: null,
      sonhosRealizados: p.sonho.realizadoNoAno == null ? [] : [{ tipo: p.sonho.tipo, ano: p.sonho.realizadoNoAno }],
    });
  }
  reconhecerRixas(mundo);
}

function povoarVersao9(mundo) {
  acharJazidas(mundo);
  semearErvas(mundo);
  recolherAoCurral(mundo);
  acertarGuarda(mundo);
}

export function carregar(texto, terreno) {
  const { mata, ...resto } = JSON.parse(texto);
  if (!(resto.versao <= VERSAO)) throw new Error(`Mundo salvo em uma versão mais nova: ${resto.versao}`);
  const madeira = Uint8Array.from(terreno.madeira);
  for (let i = 0; i < mata.length; i += 2) madeira[mata[i]] = mata[i + 1];
  const mundo = { ...resto, terreno, madeira };
  mundo.configuracao = combinar(CONFIGURACAO_PADRAO, resto.configuracao);
  indice(mundo);
  if (mundo.versao < 9) acrescentarVersao9(mundo);
  if (mundo.versao < 4) acrescentarVersao4(mundo);
  if (mundo.versao < 5) acrescentarVersao5(mundo);
  if (mundo.versao < 2) atualizarParaVersao2(mundo);
  if (mundo.versao < 3) {
    completarLivro(mundo);
    mundo.versao = 3;
  }
  if (mundo.versao < 4) {
    povoarMata(mundo);
    mundo.versao = 4;
  }
  if (mundo.versao < 6) acrescentarVersao6(mundo);
  // Versão 7: os feixes são levados do campo. Os de antes já estavam contados nas despensas.
  if (mundo.versao < 7) for (const campo of mundo.campos) Object.assign(campo, { colheita: 0, feixes: 0 });
  // Versão 8: a obra só anda com gente no canteiro.
  if (mundo.versao < 8) for (const p of [...mundo.pessoas, ...mundo.mortos]) p.naObra = 0;
  if (resto.versao < 9) povoarVersao9(mundo);
  mundo.versao = VERSAO;
  return mundo;
}
