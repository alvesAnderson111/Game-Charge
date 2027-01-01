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
  completarLivro, cuidarDaSucessao, ensinarHerdeiros, escreverODia, fecharLivroDoAno, fecharOMes, fundarLinhagem,
} from './escriba.js';
import {
  contarEmCasa, contarNoSalao, esquecerAosPoucos, guardarOAcontecido, noiteDeHistorias, reconstruirMemoria,
} from './memoria.js';
import { acertarDividas, correrABoca } from './favores.js';
import { amadurecer } from './mudanca.js';
import { escalarPadaria, fazerPao } from './padaria.js';
import { escalarTecelagem, tecer } from './tecelagem.js';
import { baterNaPorta, chamarParaCuidar, cumprirMissoes } from './trocas.js';
import { ensinarFilhos, envelhecerMentes, pensarODia } from './mente.js';
import { cuidarDaLideranca, festejar } from './tradicoes.js';
import { comer, comidaTotal } from './despensa.js';
import { fontesVazias, virarContas } from './fartura.js';
import { passarDoencas, talvezComeceSurto } from './doencas.js';
import { cuidarDosCampos, escalarLavradores } from './lavoura.js';
import { cuidarDoRebanho, escalarPastores, recolherAoCurral } from './rebanho.js';
import { cuidarDasRixas, reconhecerRixas } from './brigas.js';
import { cuidarDasErvas, escalarCurandeiras, semearErvas } from './ervas.js';
import { acharJazidas, escalarPedreiros, extrair } from './pedreira.js';
import { cuidarDosSonhos, textoDoSonho } from './sonhos.js';
import { realcarTracos } from './tracos.js';
import { cuidarDosAfetos, sentirOPassado } from './afetos.js';
import { sentimentosNovos } from './sentimentos.js';
import { acertarGuarda, guardaVazia } from './armazem.js';
import { escalarCarregadores, guardarNoArmazem, levarMaterial } from './carga.js';
import { acertarMantimentos, semMantimentos } from './mantimentos.js';
import { colherQuintais, cuidarDosQuintais, defumar, escalarDefumadouro } from './quintal.js';
import { contarAlunos, cuidarDaGuilda, darAulas, escalarAulas } from './guilda.js';
import { cumprirRecados, escalarRecados } from './necessidades.js';
import { receberMercador } from './comercio.js';
import { conversarHoje, semConversas } from './conversas.js';
import { cuidarDaFauna, povoarMata } from './fauna.js';
import { cuidarDasFerramentas } from './ferramentas.js';
import { mudarTempo, tempoInicial } from './tempo.js';
import {
  criarCasal, esquecerAntigos, formarCasais, partirDaVila, pensarEmFilhos, receberChegadas, viverODia,
} from './populacao.js';

const VERSAO = 13;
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
    recursos: { comida: 1800, madeira: 60, ferro: 0, ferramentas: 0, sal: 0, sementes: 0, peles: 0, pedra: 0, minerio: 0, ferramentasPedra: 0, ervas: 0, farinha: 0, pao: 0, la: 0, roupas: 0, defumado: 0 },
    mantimentos: { ...semMantimentos(), grao: 1800 }, // as rações guardadas, por tipo: ver mantimentos.js
    cortes: {}, // célula -> m³ já cortados da árvore que ainda está de pé
    rebanho: { vacas: 2, ovelhas: 6, tosquiadas: 0, filhotes: { vacas: 0, ovelhas: 0 }, noCurral: { vacas: 0, ovelhas: 0 } },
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
    rendePorCampo: null, // rações por campo de 4 por 4 num ano normal, pelo que se viu até aqui
    fontes: fontesVazias(), // de onde veio a comida deste ano, ver fartura.js
    fontesPassadas: null, // e a do ano passado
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
    fatos: [], // os acontecimentos que se contam, ver memoria.js
    ultimoFato: 0, // até que evento já foi guardado
    feitos: [], // o que se comenta de cada um, ver favores.js
    dividas: [], // { id, deId, paraId, valor em rações, coisas, desde, vence, cobrou }
    guilda: null, // { desde } depois que os mestres se juntam
    conversas: semConversas(semente), // quem falou o quê para quem, ver conversas.js
    estatuas: null, // { passo } depois que alguém pergunta pelo rosto dos fundadores, ver estatuas.js
    visitante: null, // quem chega quando as quatro estátuas ficam de pé: não é morador
    ultimoContador: null, // quem contou a história do último Jól
    ultimoSentido: 0, // até que evento já foi sentido, ver afetos.js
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
  guardarOAcontecido(mundo);
  cuidarDosAfetos(mundo);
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
  escalarPadaria(mundo);
  escalarTecelagem(mundo);
  escalarCurandeiras(mundo);
  escalarDefumadouro(mundo);
  escalarCarregadores(mundo);
  escalarRecados(mundo);
  escalarAulas(mundo);
}

function viverUmDia(mundo) {
  mundo.diaTotal++;
  atualizarData(mundo);
  const { dia } = mundo;

  if (dia === 0) {
    fecharAno(mundo);
    envelhecerMentes(mundo);
    esquecerAosPoucos(mundo);
    cuidarDosSonhos(mundo);
    ensinarHerdeiros(mundo);
    rebrotar(mundo);
    esquecerAntigos(mundo);
    virarContas(mundo);
    planejarCampos(mundo);
  }
  if (dia === 60) receberChegadas(mundo);
  if (dia === 290) talvezComeceSurto(mundo);
  if (dia === 230) partirDaVila(mundo);
  if (dia === 270) {
    sortearInverno(mundo);
    pensarEmFilhos(mundo);
  }

  mudarTempo(mundo);
  cuidarDaFauna(mundo);
  receberMercador(mundo);
  festejar(mundo);
  noiteDeHistorias(mundo);
  baterNaPorta(mundo);
  chamarParaCuidar(mundo);
  escalarODia(mundo);
  pensarODia(mundo);
  cumprirMissoes(mundo);
  darAulas(mundo);
  contarNoSalao(mundo);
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
    contarEmCasa(mundo);
    cuidarDosQuintais(mundo);
    cuidarDaGuilda(mundo);
    contarAlunos(mundo);
    correrABoca(mundo);
    acertarDividas(mundo);
    amadurecer(mundo);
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
  fazerPao(mundo);
  tecer(mundo);
  colherQuintais(mundo);
  defumar(mundo);
  comer(mundo, cuidarDoRebanho(mundo));
  acertarMantimentos(mundo);
  acertarGuarda(mundo);
  conversarHoje(mundo, textoDoSonho);
  conferirPorte(mundo);
  if (dia % 30 === 0) anotarMes(mundo);
  cuidarDosAfetos(mundo); // o que aconteceu vira sentimento, e o que já havia esfria um pouco
  guardarOAcontecido(mundo);
  escreverODia(mundo);
  fecharOMes(mundo);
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

/** Versão 10: memória, favores, planos, pão e lã. Todos começam sem fama nem dívida; as lembranças vêm no fim. */
function acrescentarVersao10(mundo) {
  Object.assign(mundo, { fatos: [], ultimoFato: 0, ultimoContador: null, feitos: [], dividas: [] });
  Object.assign(mundo.recursos, { farinha: 0, pao: 0, la: 0, roupas: 0 });
  mundo.rebanho.tosquiadas = 0;
  Object.assign(mundo.escriba, { usadas: {}, rascunho: [] });
  for (const c of mundo.construcoes) if (c.tipo === 'casa') c.pao = 0;
  for (const p of [...mundo.pessoas, ...mundo.mortos]) {
    Object.assign(p, {
      historias: [], licoes: {}, recordacao: null, nascenca: { ...p.tracos }, mudando: [], mudancas: [], decisoes: [], porque: null,
      fama: 0, missao: null, preparo: 0, roupa: 0, comPao: false,
    });
  }
}

/** Versão 11: a conta da comida. A terra guarda há quantos anos não descansa. Só acrescenta. */
function acrescentarVersao11(mundo) {
  Object.assign(mundo, { rendePorCampo: null, fontes: fontesVazias(), fontesPassadas: null });
  // Um plano feito com folga; quem mudou o próprio mundo de propósito fica com o que escolheu.
  const { comida } = mundo.configuracao;
  if (comida.margemDePlantio === 1) comida.margemDePlantio = CONFIGURACAO_PADRAO.comida.margemDePlantio;
  for (const campo of mundo.campos) {
    campo.semDescanso = campo.estagio === 'pousio' ? 0 : campo.rodizio || 1;
    delete campo.rodizio;
    delete campo.anosSobrando;
  }
  for (const p of [...mundo.pessoas, ...mundo.mortos]) Object.assign(p, { porcao: 1, guilda: null, aprendendo: null, formado: false, convite: null, aula: null, comQuem: null });
  mundo.guilda = null;
  // De onde veio o que já estava guardado ninguém anotou. O que não dura se comeu primeiro: conta como grão.
  mundo.recursos.defumado = 0;
  mundo.mantimentos = semMantimentos();
  acertarMantimentos(mundo);
}

/** Versão 12: o que cada um sente, as estátuas dos fundadores, o visitante e as conversas. Só acrescenta. */
function acrescentarVersao12(mundo) {
  Object.assign(mundo, { estatuas: null, visitante: null, conversas: semConversas(mundo.semente) });
  for (const p of [...mundo.pessoas, ...mundo.mortos]) Object.assign(p, sentimentosNovos());
  sentirOPassado(mundo);
}

export function carregar(texto, terreno) {
  const { mata, ...resto } = JSON.parse(texto);
  if (!(resto.versao <= VERSAO)) throw new Error(`Mundo salvo em uma versão mais nova: ${resto.versao}`);
  const madeira = Uint8Array.from(terreno.madeira);
  for (let i = 0; i < mata.length; i += 2) madeira[mata[i]] = mata[i + 1];
  const mundo = { ...resto, terreno, madeira };
  // Até a versão 12 o rebanho tinha outras medidas. Versão 13: menos animais, que rendem mais.
  const { rebanho: antigas, ...outras } = resto.configuracao ?? {};
  mundo.configuracao = combinar(CONFIGURACAO_PADRAO, resto.versao < 13 ? outras : resto.configuracao);
  indice(mundo);
  if (mundo.versao < 11) acrescentarVersao11(mundo);
  if (mundo.versao < 10) acrescentarVersao10(mundo);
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
  if (resto.versao < 10) {
    for (const p of [...mundo.pessoas, ...mundo.mortos]) p.nascenca = { ...p.tracos }; // os traços podem ter mudado nas versões do meio
    reconstruirMemoria(mundo);
  }
  if (resto.versao < 12) acrescentarVersao12(mundo); // por último: lê rixas, mortos e eventos já migrados
  mundo.versao = VERSAO;
  return mundo;
}
