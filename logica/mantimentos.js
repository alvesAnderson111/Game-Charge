// O que há para comer, por tipo. As despensas e o depósito guardam rações; aqui se sabe
// de que são feitas. O que estraga antes se come antes, por isso o que sobra é quase tudo grão.
import { comidaTotal } from './despensa.js';

const NOMES = {
  grao: 'Grão', farinha: 'Farinha', pao: 'Pão', peixe: 'Peixe', carne: 'Carne', leite: 'Leite e queijo',
  frutos: 'Frutos e raízes', hortalicas: 'Hortaliças', ovos: 'Ovos', defumado: 'Defumados',
};
/** Com que pressa se come cada coisa. */
const PRESSA = { leite: 8, ovos: 8, hortalicas: 4, peixe: 3, frutos: 3, carne: 2, grao: 1, defumado: 0.4 };
/** Quanto se perde por dia de cada coisa guardada. O sal segura o peixe e a carne; a fumaça segura mais. */
const ESTRAGA = { leite: 0.007, ovos: 0.007, hortalicas: 0.004, peixe: 0.006, frutos: 0.004, carne: 0.005, grao: 0.0008, defumado: 0 };
const DE_ONDE = { pesca: 'peixe', caca: 'carne', carne: 'carne', coleta: 'frutos', leite: 'leite', horta: 'hortalicas', ovos: 'ovos', comprada: 'grao' };

export const semMantimentos = () => Object.fromEntries(Object.keys(PRESSA).map((t) => [t, 0]));

export const guardarTipo = (mundo, tipo, racoes) => { mundo.mantimentos[tipo] = Math.max(0, mundo.mantimentos[tipo] + racoes); };
/** Chegou comida de uma destas fontes. A colheita só conta quando os feixes entram em casa. */
export const guardarDe = (mundo, fonte, racoes) => { if (DE_ONDE[fonte]) guardarTipo(mundo, DE_ONDE[fonte], racoes); };

/** As despensas e o depósito, em rações: tudo menos farinha e pão, que têm conta própria. */
const guardado = (mundo) => mundo.construcoes.reduce((s, c) => s + (c.despensa ?? 0), mundo.recursos.comida + mundo.recursos.defumado);

/** O que estragou hoje sai dos tipos. Devolve que parte do guardado se perdeu. */
export function estragar(mundo) {
  const { mantimentos: m, configuracao: { comida } } = mundo;
  const salgado = mundo.recursos.sal > 0;
  let perdido = 0;
  let total = 0;
  for (const tipo of Object.keys(ESTRAGA)) {
    const taxa = tipo === 'grao' ? comida.estragoPorDia : ESTRAGA[tipo] * (salgado && (tipo === 'peixe' || tipo === 'carne') ? 0.4 : 1);
    total += m[tipo];
    perdido += m[tipo] * taxa;
    m[tipo] *= 1 - taxa;
  }
  const exposto = total - mundo.recursos.defumado; // o que está no gancho não se perde
  return exposto > 0 ? Math.min(1, perdido / exposto) : 0;
}

/** No fim do dia: o que se comeu sai dos tipos, primeiro do que não dura. */
export function acertarMantimentos(mundo) {
  const { mantimentos: m } = mundo;
  const tipos = Object.keys(PRESSA);
  let saiu = tipos.reduce((s, t) => s + m[t], 0) - guardado(mundo);
  if (saiu < 0) m.grao -= saiu;
  for (let volta = 0; volta < 8 && saiu > 1e-9; volta++) {
    const peso = tipos.reduce((s, t) => s + m[t] * PRESSA[t], 0);
    if (peso <= 0) break;
    const parte = Math.min(saiu / peso, 1 / Math.max(...tipos.filter((t) => m[t] > 0).map((t) => PRESSA[t])));
    for (const t of tipos) {
      const come = m[t] * PRESSA[t] * parte;
      m[t] = Math.max(0, m[t] - come);
      saiu -= come;
    }
  }
}

/** A lista que a tela mostra, da maior quantidade para a menor. A soma é igual ao total arredondado. */
export function comidaPorTipo(mundo) {
  const { recursos, mantimentos } = mundo;
  const tudo = { ...mantimentos, farinha: recursos.farinha, pao: mundo.construcoes.reduce((s, c) => s + (c.pao ?? 0), recursos.pao) };
  const lista = Object.entries(tudo).map(([tipo, n]) => ({ tipo, nome: NOMES[tipo], quantidade: Math.floor(n), resto: n % 1 }));
  let faltam = Math.round(comidaTotal(mundo)) - lista.reduce((s, x) => s + x.quantidade, 0);
  for (const x of lista.toSorted((a, b) => b.resto - a.resto)) if (faltam-- > 0) x.quantidade++;
  return lista.filter((x) => x.quantidade > 0).toSorted((a, b) => b.quantidade - a.quantidade)
    .map(({ tipo, nome, quantidade }) => ({ tipo, nome, quantidade }));
}
