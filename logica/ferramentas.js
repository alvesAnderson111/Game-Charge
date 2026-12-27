// Machados, enxadas, arpões: gastam com o uso, e quem trabalha com ferramenta
// quebrada rende menos. O ferreiro faz novas com o ferro trazido pelo mercador.
import { prontas } from './estado.js';
import { produtividade } from './mente.js';

const NOMES = {
  lavrador: 'enxada', lenhador: 'machado', construtor: 'martelo', pescador: 'arpão',
  pastor: 'tosquiadeira', coletor: 'lança', artesao: 'malho',
};
const GASTO_POR_DIA = 0.13; // de 100: cerca de três anos de trabalho
const HORA_DE_TROCAR = 12;
export const FERRO_POR_FERRAMENTA = 0.25;
const FABRICO_POR_DIA = 0.12;

export const usaFerramenta = (p) => p.profissao in NOMES;

const estadoDe = (vida) => (vida >= 75 ? 'nova' : vida >= 30 ? 'boa' : vida > 0 ? 'gasta' : 'quebrada');

export const fichaDaFerramenta = (p) =>
  (p.vivo && usaFerramenta(p) ? { nome: NOMES[p.profissao], estado: estadoDe(p.ferramenta) } : null);

export const efeitoDaFerramenta = (p) =>
  (!usaFerramenta(p) || p.ferramenta >= 30 ? 1 : p.ferramenta > 0 ? 0.93 : 0.8);

/** Quantas a vila vai precisar no próximo ano. */
export const ferramentasNecessarias = (mundo) =>
  Math.ceil(mundo.pessoas.filter(usaFerramenta).length / 3) +
  mundo.pessoas.filter((p) => usaFerramenta(p) && p.ferramenta < HORA_DE_TROCAR).length;

export function cuidarDasFerramentas(mundo) {
  const { recursos } = mundo;
  const oficina = prontas(mundo, 'oficina').length > 0;
  const meta = ferramentasNecessarias(mundo);
  for (const p of mundo.pessoas) {
    if (!usaFerramenta(p)) continue;
    const feito = produtividade(p);
    if (feito) p.ferramenta = Math.max(0, p.ferramenta - GASTO_POR_DIA);
    if (oficina && p.profissao === 'artesao' && feito && recursos.ferramentas < meta) {
      const parte = Math.min(feito * FABRICO_POR_DIA, recursos.ferro / FERRO_POR_FERRAMENTA);
      recursos.ferro = Math.max(0, recursos.ferro - parte * FERRO_POR_FERRAMENTA);
      recursos.ferramentas += parte;
    }
  }
  // Quem está com a pior ferramenta escolhe primeiro.
  const pedidos = mundo.pessoas.filter((p) => usaFerramenta(p) && p.ferramenta < HORA_DE_TROCAR)
    .toSorted((a, b) => a.ferramenta - b.ferramenta || a.id - b.id);
  for (const p of pedidos) {
    if (recursos.ferramentas < 1) break;
    recursos.ferramentas--;
    p.ferramenta = 100;
  }
}
