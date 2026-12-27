// Cada família tem a sua despensa e a sua lenha. O que sobra vai para o depósito
// comum da vila, que sustenta quem não produz comida e socorre quem ficou sem.
import { DIAS_POR_ANO } from './configuracao.js';
import { casasProntas, prontas, registrar } from './estado.js';
import { cacar } from './fauna.js';
import { produtividade } from './mente.js';

const DIAS_NA_DESPENSA = 240; // cada casa guarda até isto e entrega o resto
const DIAS_DE_SOCORRO = 10; // abaixo disto a casa busca no depósito comum
const LENHA_POR_CASA = 14;
const PESCA = { primavera: 1, verao: 1.1, outono: 0.9, inverno: 0.5 };
const COLETA = { primavera: 0.7, verao: 1.2, outono: 1.3, inverno: 0.4 };

const COLHE_CACANDO = 0.25; // frutos e raízes achados no caminho
export const SAL_POR_ANO = 0.1; // sacos por pessoa

export const racao = (anos) => (anos < 3 ? 0.3 : anos < 14 ? 0.6 : anos > 65 ? 0.8 : 1);

export const consumoDiario = (mundo) => mundo.pessoas.reduce((soma, p) => soma + racao(p.idade), 0);

export const capacidadeComum = (mundo) =>
  1800 + casasProntas(mundo).length * 150 + prontas(mundo, 'armazem').length * 9000 +
  prontas(mundo, 'celeiro').length * 6000;

export const comidaTotal = (mundo) =>
  mundo.construcoes.reduce((soma, c) => soma + (c.despensa ?? 0), mundo.recursos.comida);

export const reservaDeLenha = (mundo) =>
  casasProntas(mundo).length * (mundo.estacao === 'outono' || mundo.estacao === 'inverno' ? 4 : 1);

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
  mundo.recursos.comida = Math.min(mundo.recursos.comida, capacidadeComum(mundo));
}

export function comer(mundo, leite) {
  const { recursos, configuracao: { comida } } = mundo;
  const familias = lares(mundo);
  const total = familias.reduce((soma, lar) => soma + lar.consumo, 0);
  if (!total) return;
  const coletores = mundo.pessoas.filter((p) => p.profissao === 'coletor').length;
  // A mata alimenta pouca gente: cada coletor a mais rende menos.
  const mata = 1 / (1 + coletores / 20);

  for (const lar of familias) {
    let produzido = leite * (lar.consumo / total);
    for (const p of lar.gente) {
      if (p.profissao === 'pescador') produzido += produtividade(p) * comida.racoesPorPescador * PESCA[mundo.estacao];
      if (p.atividade === 'cacar') {
        // Quem caça volta quase sempre de mãos vazias e, de vez em quando, com comida para semanas.
        const feito = produtividade(p);
        produzido += feito * COLHE_CACANDO + cacar(mundo, p, feito);
      } else if (p.profissao === 'coletor') {
        produzido += produtividade(p) * comida.racoesPorColetor * COLETA[mundo.estacao] * mata;
      }
    }
    entregar(mundo, lar, produzido);
  }
  // Carne e peixe salgados duram mais.
  const salgado = recursos.sal > 0;
  recursos.sal = Math.max(0, recursos.sal - (mundo.pessoas.length * SAL_POR_ANO) / DIAS_POR_ANO);
  const estrago = comida.estragoPorDia * (salgado ? 0.5 : 1);
  recursos.comida *= 1 - estrago;
  const apertado = recursos.comida < total * 30;
  const cota = recursos.comida / total; // com pouco no depósito, cada um leva só a sua parte

  let somaFome = 0;
  for (const lar of familias) {
    const { casa, consumo } = lar;
    let reserva = casa ? casa.despensa * (1 - estrago) : 0;
    if (reserva < consumo * DIAS_DE_SOCORRO) {
      const pedido = consumo * (casa ? DIAS_DE_SOCORRO * 2 : 1);
      const recebido = Math.min(pedido, recursos.comida, apertado ? cota * consumo : Infinity);
      recursos.comida -= recebido;
      reserva += recebido;
    }
    const servido = Math.min(consumo, reserva);
    if (casa) casa.despensa = reserva - servido;
    else recursos.comida += reserva - servido;
    const falta = 1 - servido / consumo;
    for (const p of lar.gente) {
      p.fome = falta > 0.02 ? Math.min(1, p.fome + falta * 0.02) : Math.max(0, p.fome - 0.02);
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
  const fica = casa ? Math.min(volume, Math.max(0, LENHA_POR_CASA - casa.lenha)) : 0;
  if (fica) casa.lenha += fica;
  mundo.recursos.madeira += volume - fica;
}

export function aquecer(mundo) {
  const { recursos, configuracao: { madeira } } = mundo;
  const inverno = mundo.estacao === 'inverno';
  const gasto = inverno ? madeira.lenhaInverno * (mundo.invernoRigoroso ? 1.5 : 1) : madeira.lenhaResto;
  const frias = new Set();
  let casas = 0;
  for (const casa of casasProntas(mundo)) {
    casas++;
    if (casa.lenha < gasto * 10) {
      const busca = Math.min(recursos.madeira, LENHA_POR_CASA / 2);
      recursos.madeira -= busca;
      casa.lenha += busca;
    }
    if (casa.lenha < gasto && inverno) frias.add(casa.id);
    casa.lenha = Math.max(0, casa.lenha - gasto);
  }
  for (const p of mundo.pessoas) {
    p.frio = frias.has(p.casaId) ? Math.min(1, p.frio + 0.05) : Math.max(0, p.frio - 0.1);
  }
  mundo.frio = casas > 0 && frias.size / casas > 0.2;
}
