// O que falta em casa e o que falta na vila. Água, lenha e comida não aparecem na
// porta: alguém da família vai buscar. E, quanto mais gente, mais a vila precisa.
import { acesso, capacidadeComum, comidaNoPatio, MADEIRA_NO_PATIO, origem } from './armazem.js';
import { lugaresLivres, semTumulo } from './cemiterio.js';
import { podeAmpliar, terraLavrada } from './construcao.js';
import { buscarConstrucao, casasProntas, indice, prontas } from './estado.js';
import { comidaTotal, consumoDaCasa, consumoDiario, levarComida, levarLenha, podeBuscarComida, precisaDeLenha } from './despensa.js';
import { memoriaDaVila } from './memoria.js';
import { levarPao, querPao } from './padaria.js';
import { semRoupa } from './tecelagem.js';
import { margens, porta } from './passagem.js';
import { chaoDoRebanho } from './rebanho.js';

export const AGUA_CHEIA = 10; // dias de água nos baldes e barris de uma casa
const AGUA_BAIXA = 3;

const longe = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

function maisPerto(aqui, lugares) {
  let melhor = null;
  let menor = Infinity;
  for (const lugar of lugares) {
    const distancia = longe(aqui, lugar);
    if (distancia < menor) [melhor, menor] = [lugar, distancia];
  }
  return melhor;
}

/** O poço ou a margem mais perto de uma casa. */
export function fonteDeAgua(mundo, casa) {
  const aqui = porta(mundo, casa);
  const { margemDaCasa } = indice(mundo); // a margem só muda quando se constrói
  if (!margemDaCasa.has(casa.id)) margemDaCasa.set(casa.id, maisPerto(aqui, margens(mundo)));
  const rio = margemDaCasa.get(casa.id);
  return maisPerto(aqui, [...prontas(mundo, 'poco').map((c) => porta(mundo, c)), ...(rio ? [rio] : [])]);
}

/** Dias de água que uma pessoa junta num dia de baldes: menos se é longe ou se a família é grande. */
export const aguaPorDia = (distancia, bocas) =>
  Math.max(3, AGUA_CHEIA * Math.min(1, 12 / Math.max(1, distancia)) * Math.min(1, 5 / bocas));

/** Quem costuma ir: os mais novos, depois os mais velhos, depois quem tem o ofício mais solto. */
function ordem(mundo, p) {
  const vez = ((p.id + mundo.diaTotal) % 7) / 10; // para não ir sempre a mesma pessoa
  if (p.idade < 15) return (p.aprendiz ? 1 : 0) + vez;
  if (p.idade > 65) return 1 + vez;
  if (!p.profissao || p.profissao === 'coletor') return 2 + vez;
  return (p.profissao === 'escriba' ? 4 : 3) + vez;
}

/** De manhã: o que cada casa manda buscar hoje, e quem vai. */
export function escalarRecados(mundo) {
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  for (const p of mundo.pessoas) p.recado = null;
  for (const casa of casasProntas(mundo)) {
    const gente = porCasa.get(casa.id);
    casa.ajuda = false;
    if (!gente) continue;
    const livres = gente.filter((p) => p.idade >= 10 && p.idade <= 78 && !p.doenca && !p.isolado)
      .toSorted((a, b) => ordem(mundo, a) - ordem(mundo, b));
    // Só bebês, doentes ou gente ilhada: um vizinho deixa o necessário na porta.
    casa.ajuda = !livres.length;
    if (casa.ajuda) continue;
    const entrega = porta(mundo, casa);
    const mandar = (atividade, carga, de) => {
      const p = livres.shift();
      if (p) p.recado = { atividade, ...de, carga, entrega };
    };
    if (casa.agua < AGUA_BAIXA) {
      const fonte = fonteDeAgua(mundo, casa);
      if (fonte) mandar('buscar_agua', 'agua', fonte);
      else casa.ajuda = true;
    }
    if (podeBuscarComida(mundo, casa, consumoDaCasa(gente))) mandar('buscar_comida', 'comida', acesso(mundo, origem(mundo, 'comida')));
    if (querPao(mundo, casa, consumoDaCasa(gente))) mandar('buscar_pao', 'pao', porta(mundo, prontas(mundo, 'forno')[0]));
    if (precisaDeLenha(mundo, casa)) mandar('buscar_lenha', 'madeira', acesso(mundo, origem(mundo, 'madeira')));
  }
}

/** O que chegou às casas nas mãos de quem foi buscar. */
export function cumprirRecados(mundo) {
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  for (const p of mundo.pessoas) {
    if (!p.recado || p.atividade !== p.recado.atividade) continue;
    const casa = buscarConstrucao(mundo, p.casaId);
    const gente = porCasa.get(p.casaId);
    if (p.atividade === 'buscar_agua') {
      const distancia = longe(p.recado, p.recado.entrega);
      casa.agua = Math.min(AGUA_CHEIA, casa.agua + aguaPorDia(distancia, gente.length));
    } else if (p.atividade === 'buscar_comida') levarComida(mundo, casa, consumoDaCasa(gente));
    else if (p.atividade === 'buscar_pao') levarPao(mundo, p, casa, gente);
    else levarLenha(mundo, casa);
  }
  beber(mundo);
}

function beber(mundo) {
  const secas = new Set();
  for (const casa of casasProntas(mundo)) {
    if (casa.ajuda) casa.agua = Math.max(casa.agua, 1);
    if (casa.agua < 1) secas.add(casa.id);
    casa.agua = Math.max(0, casa.agua - 1);
  }
  for (const p of mundo.pessoas) p.sede = secas.has(p.casaId) ? Math.min(1, p.sede + 0.25) : Math.max(0, p.sede - 0.5);
}

export const VONTADE_DE_CONSTRUIR = 50; // de 0 a 100; daqui para cima a vila começa a juntar material

const media = (lista, valor) => (lista.length ? lista.reduce((s, x) => s + valor(x), 0) / lista.length : 0);
const limitar = (n) => Math.round(Math.max(0, Math.min(100, n)));

/** Quantas já existem ou estão sendo feitas. */
const quantas = (mundo, tipo) => mundo.construcoes.filter((c) => c.tipo === tipo && !c.ampliaId).length;

/** 50 quando a vila chega ao tamanho que pede mais uma; `primeira` para a primeira, `cada` para as outras. */
const porGente = (mundo, tipo, primeira, cada) => {
  const n = quantas(mundo, tipo);
  return (50 * mundo.pessoas.length) / (n ? n * cada : primeira);
};

/**
 * O que a vila sente falta hoje, do mais urgente ao menos: { tipo, vontade, motivo, ampliaId }.
 * A vontade, de 0 a 100, nasce do que incomoda de verdade: o caminho até a água, o pátio
 * cheio, os bichos apertados, a doença, a ferramenta gasta, a solidão.
 */
export function faltasDaVila(mundo) {
  const { pessoas } = mundo;
  const populacao = pessoas.length;
  const { guarda } = mundo.patio;
  const casas = casasProntas(mundo);
  const lista = [];
  const pedir = (tipo, vontade, motivo, extras = {}) => {
    if (vontade > 0) lista.push({ tipo, vontade: limitar(vontade), motivo, ...extras });
  };

  const caminhada = media(casas, (casa) => { const f = fonteDeAgua(mundo, casa); return f ? longe(porta(mundo, casa), f) : 20; });
  if (populacao >= 6) {
    pedir('poco', quantas(mundo, 'poco') ? porGente(mundo, 'poco', 8, 45) + caminhada : caminhada * 3 + populacao * 2.5,
      quantas(mundo, 'poco') ? 'Há fila no poço toda manhã. Decidimos cavar outro.' : 'Buscar água longe toma o dia de muita gente. Decidimos cavar um poço.');
  }

  const diasDeComida = comidaTotal(mundo) / Math.max(1, consumoDiario(mundo));
  if (quantas(mundo, 'pier') < 3) {
    pedir('pier', porGente(mundo, 'pier', 8, 60) * (diasDeComida < 90 ? 1.4 : diasDeComida < 200 ? 1.1 : 0.9),
      'Há peixe no rio e bocas em casa. Decidimos fazer um píer.');
  }

  const patioCheio = Math.max(guarda.madeira / MADEIRA_NO_PATIO, guarda.comida / comidaNoPatio(mundo));
  if (populacao >= 5 && quantas(mundo, 'armazem') < 1 + Math.floor(populacao / 40)) {
    pedir('armazem', Math.max(patioCheio * 80, porGente(mundo, 'armazem', 20, 100) * 0.95) * (1 + memoriaDaVila(mundo, 'fome') * 0.2),
      'A madeira e a comida já não cabem no pátio. Decidimos levantar um armazém.');
  }

  const currais = prontas(mundo, 'curral');
  const chao = currais.reduce((s, c) => s + c.largura * c.altura, 0);
  const aperto = (50 * chaoDoRebanho(mundo)) / Math.max(1, chao);
  if (!currais.length) {
    if (!quantas(mundo, 'curral') && populacao >= 6) {
      pedir('curral', Math.max(porGente(mundo, 'curral', 12, 120), chaoDoRebanho(mundo) * 5), 'O rebanho anda solto e os lobos sabem disso. Decidimos fazer um curral.');
    }
  } else if (!mundo.construcoes.some((c) => c.tipo === 'curral' && c.estado === 'obra') && aperto >= 50) {
    // Aumenta o que já existe. Se está apertado demais ou sem para onde crescer, o rebanho muda para um cercado novo, maior.
    const cresce = currais.toSorted((a, b) => b.largura * b.altura - a.largura * a.altura).find((c) => podeAmpliar(mundo, c));
    if (cresce && currais.length === 1 && aperto < 110) pedir('curral', aperto, 'Os animais já não cabem no curral. Decidimos aumentar a cerca.', { ampliaId: cresce.id });
    else {
      const lado = Math.min(14, Math.ceil(Math.sqrt(chaoDoRebanho(mundo) * 1.3)));
      if (lado * lado > chao * 1.1) pedir('curral', aperto, 'O rebanho cresceu tanto que o curral ficou pequeno demais. Decidimos cercar um bem maior.', { lado });
    }
  }

  // Os mortos sem túmulo pesam na vila, mais ainda para quem é devoto.
  const esperando = semTumulo(mundo).length;
  const cemiterios = prontas(mundo, 'cemiterio');
  const fe = 0.7 + media(pessoas, (p) => p.tracos.devoto) / 165;
  if (!quantas(mundo, 'cemiterio')) {
    if (populacao >= 8) pedir('cemiterio', Math.min(85, esperando * 14 * fe), 'Os nossos mortos merecem um lugar. Decidimos cercar um cemitério.',
      { lado: Math.max(4, Math.min(8, Math.ceil(Math.sqrt(esperando * 1.5)))) });
  } else if (cemiterios.length && !mundo.construcoes.some((c) => c.tipo === 'cemiterio' && c.estado === 'obra') && lugaresLivres(mundo) < 3) {
    const cresce = cemiterios.find((c) => podeAmpliar(mundo, c));
    if (cresce) pedir('cemiterio', 52 + esperando * 6, 'Já não há lugar no cemitério. Decidimos aumentá-lo.', { ampliaId: cresce.id });
    else pedir('cemiterio', 52 + esperando * 6, 'O cemitério não tem mais para onde crescer. Decidimos cercar outro.');
  }

  const cheio = comidaTotal(mundo) / Math.max(1, capacidadeComum(mundo));
  pedir('celeiro', (50 * terraLavrada(mundo)) / (15 * (1 + quantas(mundo, 'celeiro'))) * (cheio > 0.9 ? 1.25 : 0.9) * (1 + memoriaDaVila(mundo, 'fome') * 0.3),
    'As colheitas cresceram. Decidimos levantar um celeiro.');

  const doentes = media(pessoas, (p) => (p.doenca ? 1 : 0));
  pedir('sauna', porGente(mundo, 'sauna', 25, 150) * (0.85 + doentes * 3 + media(pessoas, (p) => p.cansaco) / 300 + memoriaDaVila(mundo, 'doenca') * 0.3),
    'Tanta gente junta adoece mais. Decidimos fazer uma casa de banhos.');

  if (populacao >= 15 && !quantas(mundo, 'moinho')) {
    pedir('moinho', porGente(mundo, 'moinho', 38, 999) * (0.7 + Math.min(1, terraLavrada(mundo) / 8) * 0.4),
      'Moer grão à mão toma a noite das casas. Decidimos levantar um moinho na beira do rio.');
  }
  if (prontas(mundo, 'moinho').length && quantas(mundo, 'forno') < 1 + Math.floor(populacao / 200)) {
    pedir('forno', porGente(mundo, 'forno', 34, 200), 'Há farinha e falta quem asse. Decidimos fazer um forno para a vila toda.');
  }
  if (mundo.rebanho.ovelhas >= 6 && !quantas(mundo, 'tecelagem')) {
    pedir('tecelagem', porGente(mundo, 'tecelagem', 36, 999) * (0.75 + (semRoupa(mundo) / populacao) * 0.25 + memoriaDaVila(mundo, 'frio') * 0.4),
      'Há lã no pasto e gente a passar frio com peles. Decidimos levantar uma tecelagem.');
  }

  const operarios = pessoas.filter((p) => p.profissao);
  const mal = media(operarios, (p) => (p.ferramenta < 30 ? 1 : p.material === 'pedra' ? 0.5 : 0));
  pedir('oficina', porGente(mundo, 'oficina', 35, 100) * (0.85 + mal * 0.6),
    quantas(mundo, 'oficina') ? 'Uma oficina só não dá conta. Decidimos levantar outra.' : 'De pedra as ferramentas quebram logo. Decidimos levantar uma oficina para malhar o ferro.');

  if (!quantas(mundo, 'salao')) {
    pedir('salao', porGente(mundo, 'salao', 45, 999) * (0.8 + media(pessoas, (p) => p.solidao + p.tedio) / 250),
      'Já não cabemos todos em volta de uma lareira. Decidimos levantar um salão.');
  }
  if (!quantas(mundo, 'igreja')) {
    pedir('igreja', porGente(mundo, 'igreja', 60, 999) * (0.6 + media(pessoas, (p) => p.tracos.devoto) / 125),
      'Os deuses pedem uma casa. Decidimos levantar um templo.');
  }
  return lista.toSorted((a, b) => b.vontade - a.vontade);
}
