// O que falta em casa e o que falta na vila. Água, lenha e comida não aparecem na
// porta: alguém da família vai buscar. E, quanto mais gente, mais a vila precisa.
import { acesso, comidaNoPatio, MADEIRA_NO_PATIO, origem } from './armazem.js';
import { buscarConstrucao, casasProntas, indice, prontas } from './estado.js';
import { consumoDaCasa, levarComida, levarLenha, podeBuscarComida, precisaDeLenha } from './despensa.js';
import { margens, porta } from './passagem.js';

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

/** O que a vila sente falta hoje, do mais urgente ao menos: { tipo, quantas, motivo }. */
export function faltasDaVila(mundo) {
  const populacao = mundo.pessoas.length;
  const { guarda } = mundo.patio;
  const cheio = guarda.madeira > MADEIRA_NO_PATIO * 0.6 || guarda.comida > comidaNoPatio(mundo) * 0.7;
  const armazens = prontas(mundo, 'armazem').length;
  const pedidas = [
    ['poco', populacao >= 8 ? 1 + Math.floor(populacao / 45) : 0,
      populacao < 45 ? 'Buscar água longe toma o dia de muita gente. Decidimos cavar um poço.' : 'Há fila no poço toda manhã. Decidimos cavar outro.'],
    ['pier', populacao >= 8 ? Math.min(3, 1 + Math.floor(populacao / 60)) : 0, 'Há peixe no rio e bocas em casa. Decidimos fazer um píer.'],
    ['armazem', Math.max(populacao >= 20 ? 1 + Math.floor(populacao / 100) : 0,
      cheio && populacao >= 5 ? Math.min(armazens + 1, 1 + Math.floor(populacao / 40)) : 0),
    'A madeira e a comida já não cabem no pátio. Decidimos levantar um armazém.'],
    ['curral', populacao >= 12 ? 1 + Math.floor(populacao / 120) : 0, 'O rebanho precisa de cerca antes do inverno. Decidimos fazer um curral.'],
    ['celeiro', Math.floor(mundo.campos.length / 15), 'As colheitas cresceram. Decidimos levantar um celeiro.'],
    ['sauna', populacao >= 25 ? 1 + Math.floor(populacao / 150) : 0, 'Tanta gente junta adoece mais. Decidimos fazer uma casa de banhos.'],
    ['oficina', populacao >= 35 ? 1 + Math.floor(populacao / 100) : 0, 'Faltam mãos que façam ferramentas. Decidimos levantar uma oficina.'],
    ['salao', populacao >= 45 ? 1 : 0, 'Já não cabemos todos em volta de uma lareira. Decidimos levantar um salão.'],
    ['igreja', populacao >= 60 ? 1 : 0, 'Os deuses pedem uma casa. Decidimos levantar um templo.'],
  ];
  return pedidas.map(([tipo, quantas, motivo]) => ({ tipo, quantas, motivo }))
    .filter(({ tipo, quantas }) => mundo.construcoes.filter((c) => c.tipo === tipo).length < quantas);
}
