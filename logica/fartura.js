// A conta da comida: de onde ela vem, quanto deveria estar guardada em cada altura do ano
// e o que muda na vila quando falta. Ninguém faz esta conta por fora: é o que qualquer
// família vê ao abrir a despensa e contar os meses até a próxima colheita.
import { DIAS_POR_ANO } from './configuracao.js';
import { comidaTotal, consumoDiario, racao } from './despensa.js';
import { prontas } from './estado.js';
import { guardarDe } from './mantimentos.js';
import { memoriaDaVila } from './memoria.js';
import { leiteDoAno } from './rebanho.js';

const FONTES = ['colheita', 'pesca', 'caca', 'coleta', 'leite', 'carne', 'horta', 'ovos', 'comprada'];
const META_BAIXA = 110; // dias de comida que ainda devem sobrar quando o grão novo chega
const DIA_DO_GRAO_NOVO = 225;
const MENOR_PORCAO = 0.7;

export const fontesVazias = () => Object.fromEntries(FONTES.map((f) => [f, 0]));

/** Tudo o que entra na vila para comer é anotado aqui: é com isto que se planeja o ano seguinte. */
export function anotarFonte(mundo, fonte, racoes) {
  mundo.fontes[fonte] += racoes;
  guardarDe(mundo, fonte, racoes);
}

/** Que parte da mesa vem de fora da lavoura, de 0 a 0,6. */
const deFora = (mundo) => Math.min(0.6, outrasFontes(mundo) / Math.max(1, consumoDiario(mundo) * DIAS_POR_ANO));

/**
 * Quantos dias de comida deveriam estar guardados hoje. Depois da colheita, o que garante a
 * mesa por um ano inteiro, contando o que o rio e os bichos dão, e ainda uma sobra.
 */
export function metaDeDias(mundo) {
  const falta = (DIA_DO_GRAO_NOVO - mundo.dia + DIAS_POR_ANO) % DIAS_POR_ANO;
  return META_BAIXA + falta * (1 - deFora(mundo));
}

export const diasGuardados = (mundo) => comidaTotal(mundo) / Math.max(1, consumoDiario(mundo));

/** 1 = a reserva está onde deveria; 0 = não há nada. */
export const folga = (mundo) => Math.min(1.5, diasGuardados(mundo) / metaDeDias(mundo));

/** O que o rio, a mata, os bichos e os quintais dão num ano, pelo que deram no ano passado. */
export function outrasFontes(mundo) {
  const antes = mundo.fontesPassadas;
  if (!antes) {
    const pesca = Math.min(prontas(mundo, 'pier').length * 4, mundo.pessoas.length * 0.12) * mundo.configuracao.comida.racoesPorPescador * 0.55;
    return pesca * DIAS_POR_ANO + leiteDoAno(mundo) * 0.8;
  }
  return antes.pesca + antes.caca + antes.coleta + antes.leite + antes.horta + antes.ovos + antes.carne * 0.7;
}

/** Quanto a vila vai comer no ano que começa: as crianças crescem, e outras nascem. */
export const consumoDoAnoQueVem = (mundo) =>
  (mundo.pessoas.reduce((s, p) => s + racao(p.idade + 1), 0) + Math.max(0, (mundo.historico.at(-1)?.nascimentos ?? 0)) * racao(0)) * DIAS_POR_ANO;

/** Rações que a colheita deste ano precisa dar: o que se come, uma margem, e o que falta na reserva. */
export function colheitaNecessaria(mundo, zelo = 0) {
  const ano = consumoDoAnoQueVem(mundo);
  const porDia = ano / DIAS_POR_ANO;
  // Quem já passou fome guarda mais.
  const margem = mundo.configuracao.comida.margemDePlantio + zelo * 0.08 + memoriaDaVila(mundo, 'fome') * 0.1;
  const falta = metaDeDias(mundo) * porDia - comidaTotal(mundo);
  const repor = Math.max(-240 * porDia, Math.min(150 * porDia, falta * (falta > 0 ? 0.6 : 1)));
  return Math.max(ano * 0.15, ano * margem - outrasFontes(mundo) + repor);
}

/**
 * Que parte da porção normal se serve, de 0,7 a 1, com tantos dias de comida à mão.
 * Olha-se quanto falta até o grão novo, descontando o que chega por outros caminhos.
 */
export function porcao(mundo, dias) {
  const espera = (DIA_DO_GRAO_NOVO - mundo.dia + DIAS_POR_ANO) % DIAS_POR_ANO;
  const precisa = Math.max(12, espera * (1 - deFora(mundo)));
  return Math.max(MENOR_PORCAO, Math.min(1, MENOR_PORCAO + (dias / precisa - 0.35) * 0.75));
}

/** Com a despensa curta, os casais esperam por dias melhores. */
export const vontadeDeFilhos = (mundo) => Math.max(0.3, Math.min(1, 0.3 + (folga(mundo) - 0.25) * 1.75));

/** Dia 1 do ano: as contas do ano que passou viram o plano do que começa. */
export function virarContas(mundo) {
  mundo.fontesPassadas = Object.fromEntries(Object.entries(mundo.fontes).map(([f, n]) => [f, Math.round(n)]));
  mundo.fontes = fontesVazias();
}

/** Uma vez por ano, com a despensa curta, alguns casais resolvem esperar. */
export function casaisQueEsperam(mundo) {
  if (vontadeDeFilhos(mundo) > 0.75) return [];
  const { primeiroFilho, ultimoFilho } = mundo.configuracao.populacao;
  return mundo.pessoas.filter((p) => p.sexo === 'F' && p.conjugeId != null && !p.casalSemFilhos && p.idade >= primeiroFilho && p.idade <= ultimoFilho);
}
