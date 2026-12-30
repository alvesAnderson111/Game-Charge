// Cada família tem a sua despensa e a sua lenha. O que sobra vai para o depósito
// comum da vila, que sustenta quem não produz comida e socorre quem ficou sem.
import { DIAS_POR_ANO } from './configuracao.js';
import { capacidadeComum } from './armazem.js';
import { casasProntas, registrar } from './estado.js';
import { anotarFonte, porcao } from './fartura.js';
import { cacar } from './fauna.js';
import { estragar } from './mantimentos.js';
import { PARTE_DE_PAO } from './padaria.js';
import { frioSemRoupa } from './tecelagem.js';
import { produtividade } from './mente.js';

const ESTRAGO_AO_RELENTO = 0.006; // por dia, do que não cabe em lugar nenhum
const DIAS_NA_DESPENSA = 240; // cada casa guarda até isto e entrega o resto
const DIAS_DE_SOCORRO = 10; // abaixo disto a casa busca no depósito comum
export const LENHA_POR_CASA = 14;
const PESCA = { primavera: 1, verao: 1.1, outono: 0.9, inverno: 0.5 };
const COLETA = { primavera: 0.7, verao: 1.2, outono: 1.3, inverno: 0.4 };

const COLHE_CACANDO = 0.25; // frutos e raízes achados no caminho
export const SAL_POR_ANO = 0.1; // sacos por pessoa

export const racao = (anos) => (anos < 3 ? 0.3 : anos < 14 ? 0.6 : anos > 65 ? 0.8 : 1);

export const consumoDiario = (mundo) => mundo.pessoas.reduce((soma, p) => soma + racao(p.idade), 0);

export const consumoDaCasa = (gente) => gente.reduce((soma, p) => soma + racao(p.idade), 0);
export const despensaCheia = (casa, consumo) => casa.despensa >= consumo * DIAS_NA_DESPENSA;

export const comidaTotal = (mundo) =>
  mundo.construcoes.reduce((soma, c) => soma + (c.despensa ?? 0) + (c.pao ?? 0),
    mundo.recursos.comida + mundo.recursos.defumado + mundo.recursos.farinha + mundo.recursos.pao);

export const reservaDeLenha = (mundo) =>
  casasProntas(mundo).length * (mundo.estacao === 'outono' || mundo.estacao === 'inverno' ? 4 : 1);

/** Quanto uma casa pode tirar hoje do depósito comum. Com pouco, cada um leva só a sua parte. */
function parteDaCasa(mundo, consumo, pedido) {
  const { comida } = mundo.recursos;
  const total = consumoDiario(mundo);
  return Math.min(pedido, comida, comida < total * 30 ? (comida / total) * consumo : Infinity);
}

/** Vale a pena ir ao depósito? Só com a despensa baixa e se houver o que trazer. */
export function podeBuscarComida(mundo, casa, consumo) {
  if (casa.despensa >= consumo * DIAS_DE_SOCORRO) return false;
  const vem = parteDaCasa(mundo, consumo, consumo * DIAS_DE_SOCORRO * 2);
  return vem >= consumo * 4 || (casa.despensa < consumo * 2 && vem > consumo * 0.1);
}

export function levarComida(mundo, casa, consumo) {
  const vem = parteDaCasa(mundo, consumo, consumo * DIAS_DE_SOCORRO * 2);
  mundo.recursos.comida -= vem;
  casa.despensa += vem;
}

const gastoDeLenha = ({ estacao, invernoRigoroso, configuracao: { madeira } }) =>
  (estacao === 'inverno' ? madeira.lenhaInverno * (invernoRigoroso ? 1.5 : 1) : madeira.lenhaResto);

export const precisaDeLenha = (mundo, casa) =>
  casa.lenha < gastoDeLenha(mundo) * 12 && mundo.recursos.madeira > 0.2;

export function levarLenha(mundo, casa) {
  const busca = Math.min(mundo.recursos.madeira, LENHA_POR_CASA / 2);
  mundo.recursos.madeira -= busca;
  casa.lenha += busca;
}

/** As famílias de hoje: casa -> moradores e quanto comem por dia. */
function lares(mundo) {
  const mapa = new Map(casasProntas(mundo).map((casa) => [casa.id, { casa, gente: [], consumo: 0 }]));
  const semTeto = { casa: null, gente: [], consumo: 0 };
  for (const p of mundo.pessoas) {
    const lar = mapa.get(p.casaId) ?? semTeto;
    lar.gente.push(p);
    lar.consumo += racao(p.idade);
  }
  const lista = [...mapa.values()].filter((lar) => lar.gente.length);
  if (semTeto.gente.length) lista.push(semTeto);
  return lista;
}

/** Guarda comida em casa até o limite; o resto vai para a vila. */
function entregar(mundo, lar, quantidade) {
  const cabe = lar.casa ? Math.max(0, lar.consumo * DIAS_NA_DESPENSA - lar.casa.despensa) : 0;
  const fica = Math.min(cabe, quantidade);
  if (fica) lar.casa.despensa += fica;
  mundo.recursos.comida += quantidade - fica;
}

/** partes: Map de pessoa -> rações que ela colheu. */
export function repartirColheita(mundo, partes) {
  for (const lar of lares(mundo)) {
    const total = lar.gente.reduce((soma, p) => soma + (partes.get(p) ?? 0), 0);
    if (total) entregar(mundo, lar, total);
  }
}

export function comer(mundo, leite) {
  const { recursos, configuracao: { comida } } = mundo;
  const familias = lares(mundo);
  const total = familias.reduce((soma, lar) => soma + lar.consumo, 0);
  if (!total) return;
  const coletores = mundo.pessoas.filter((p) => p.profissao === 'coletor').length;
  // A mata alimenta pouca gente: cada coletor a mais rende menos.
  const mata = 1 / (1 + coletores / 20);

  anotarFonte(mundo, 'leite', leite);
  const entrou = { pesca: 0, caca: 0, coleta: 0 };
  for (const lar of familias) {
    let produzido = leite * (lar.consumo / total);
    for (const p of lar.gente) {
      if (p.atividade === 'cacar') {
        // Quem caça volta quase sempre de mãos vazias e, de vez em quando, com comida para semanas.
        const feito = produtividade(p);
        const frutos = feito * COLHE_CACANDO;
        const carne = cacar(mundo, p, feito);
        entrou.coleta += frutos;
        entrou.caca += carne;
        produzido += frutos + carne;
      } else if (p.atividade === 'coletar') {
        const frutos = produtividade(p) * comida.racoesPorColetor * COLETA[mundo.estacao] * mata;
        entrou.coleta += frutos;
        produzido += frutos;
      } else if (p.atividade === 'pescar') {
        const peixe = produtividade(p) * comida.racoesPorPescador * PESCA[mundo.estacao];
        entrou.pesca += peixe;
        produzido += peixe;
      }
    }
    entregar(mundo, lar, produzido);
  }
  for (const [fonte, racoes] of Object.entries(entrou)) anotarFonte(mundo, fonte, racoes);
  recursos.sal = Math.max(0, recursos.sal - (mundo.pessoas.length * SAL_POR_ANO) / DIAS_POR_ANO);
  const estrago = estragar(mundo); // leite e peixe se perdem depressa, grão quase não
  // O que não tem telhado nem espaço no pátio a chuva e os bichos vão levando.
  const demais = Math.max(0, recursos.comida - capacidadeComum(mundo));
  recursos.comida -= recursos.comida * estrago + demais * ESTRAGO_AO_RELENTO;

  const comum = recursos.comida / total;
  let somaFome = 0;
  for (const lar of familias) {
    const { casa, consumo } = lar;
    let reserva = casa ? casa.despensa * (1 - estrago) : 0;
    // Quem tem casa e saúde vai buscar (necessidades.js); os outros recebem na mão.
    if (reserva < consumo * DIAS_DE_SOCORRO && (!casa || casa.ajuda)) {
      const recebido = parteDaCasa(mundo, consumo, consumo * (casa ? DIAS_DE_SOCORRO * 2 : 1));
      recursos.comida -= recebido;
      reserva += recebido;
    }
    // Com pouco em casa e na vila, o prato diminui antes de a comida acabar.
    const parte = porcao(mundo, reserva / consumo + comum);
    const mesa = consumo * parte;
    const pao = Math.min(mesa * PARTE_DE_PAO, casa?.pao ?? 0);
    if (pao) casa.pao -= pao;
    const servido = Math.min(mesa - pao, reserva);
    if (casa) casa.despensa = reserva - servido;
    else recursos.comida += reserva - servido;
    const falta = 1 - (servido + pao) / mesa;
    const vazio = (1 - parte) * 0.35; // porção curta não mata, mas o estômago sente
    for (const p of lar.gente) {
      p.porcao = Math.round(parte * 100) / 100;
      p.fome = falta > 0.02 ? Math.min(1, p.fome + falta * 0.02) : p.fome > vazio ? Math.max(vazio, p.fome - 0.02) : Math.min(vazio, p.fome + 0.01);
      p.comPao = pao > mesa * PARTE_DE_PAO * 0.5;
      somaFome += p.fome;
    }
  }
  mundo.fome = somaFome / mundo.pessoas.length;
  if (mundo.fome > 0.2 && mundo.diaTotal - mundo.ultimoAvisoFome > 2 * DIAS_POR_ANO) {
    mundo.ultimoAvisoFome = mundo.diaTotal;
    registrar(mundo, 'fome', 'As despensas esvaziaram e a vila passa fome.');
  }
}

/** Lenha cortada hoje: primeiro a própria casa, depois a vila. */
export function guardarLenha(mundo, casa, volume) {
  if (casa?.lenha < LENHA_POR_CASA) casa.lenha += volume;
  else mundo.recursos.madeira += volume;
}

export function aquecer(mundo) {
  const inverno = mundo.estacao === 'inverno';
  const gasto = gastoDeLenha(mundo);
  const frias = new Set();
  let casas = 0;
  for (const casa of casasProntas(mundo)) {
    casas++;
    if (casa.ajuda && casa.lenha < gasto * 10) levarLenha(mundo, casa);
    if (casa.lenha < gasto && inverno) frias.add(casa.id);
    casa.lenha = Math.max(0, casa.lenha - gasto);
  }
  for (const p of mundo.pessoas) {
    p.frio = frias.has(p.casaId) ? Math.min(1, p.frio + 0.05) : Math.max(frioSemRoupa(mundo, p), p.frio - 0.1);
  }
  mundo.frio = casas > 0 && frias.size / casas > 0.2;
}
