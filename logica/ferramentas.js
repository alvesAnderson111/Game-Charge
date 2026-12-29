// Machados, enxadas, arpões: gastam com o uso, e quem trabalha com ferramenta
// quebrada rende menos. De pedra qualquer artesão faz, com pedra e um cabo; de ferro,
// que dura mais e rende mais, só na oficina, com ferro do brejo ou do mercador.
import { prontas } from './estado.js';
import { produtividade } from './mente.js';
import { MINERIO_POR_FERRO, pedraReservada } from './pedreira.js';

const NOMES = {
  lavrador: 'enxada', lenhador: 'machado', construtor: 'martelo', pescador: 'arpão',
  pastor: 'tosquiadeira', coletor: 'lança', artesao: 'malho', pedreiro: 'picareta', curandeira: 'faca de colher',
};
const GASTO_POR_DIA = 0.13; // de 100: cerca de três anos de trabalho
const HORA_DE_TROCAR = 12;
export const FERRO_POR_FERRAMENTA = 0.25;
const FABRICO_POR_DIA = 0.12;
const FABRICO_DE_PEDRA = 0.3;
const GASTO_DA_PEDRA = 2; // vezes mais depressa que a de ferro
const RENDE_DE_PEDRA = 0.93;
const CABO = 0.2; // m³ de madeira
const CARVAO_POR_FERRO = 1; // m³ de madeira para fundir uma barra
const FUNDE_POR_DIA = 0.3; // barras

export const usaFerramenta = (p) => p.profissao in NOMES;

const estadoDe = (vida) => (vida >= 75 ? 'nova' : vida >= 30 ? 'boa' : vida > 0 ? 'gasta' : 'quebrada');

export const fichaDaFerramenta = (p) =>
  (p.vivo && usaFerramenta(p) ? { nome: NOMES[p.profissao], estado: estadoDe(p.ferramenta), material: p.material } : null);

export const efeitoDaFerramenta = (p) =>
  (!usaFerramenta(p) ? 1 : p.ferramenta <= 0 ? 0.8 : (p.ferramenta >= 30 ? 1 : 0.93) * (p.material === 'pedra' ? RENDE_DE_PEDRA : 1));

/** Quantas a vila vai precisar no próximo ano. */
export const ferramentasNecessarias = (mundo) =>
  Math.ceil(mundo.pessoas.filter(usaFerramenta).length / 3) +
  mundo.pessoas.filter((p) => usaFerramenta(p) && p.ferramenta < HORA_DE_TROCAR).length;

/** Quantas fazer agora: as que quebram logo, mais uma ou duas de reserva. */
export const ferramentasQueFaltam = (mundo) => Math.max(0,
  mundo.pessoas.filter((p) => usaFerramenta(p) && p.ferramenta < HORA_DE_TROCAR * 2).length + 1 + Math.floor(mundo.pessoas.length / 40) -
  Math.floor(mundo.recursos.ferramentas + mundo.recursos.ferramentasPedra));

/** Um dia de artesão: funde, malha o ferro ou lasca a pedra, conforme o que houver. */
function fabricar(mundo, feito, oficina, meta) {
  const { recursos } = mundo;
  if (oficina && recursos.minerio >= MINERIO_POR_FERRO * 0.1 && recursos.ferro < meta * FERRO_POR_FERRAMENTA + 1 && recursos.madeira > CARVAO_POR_FERRO) {
    const barras = Math.min(FUNDE_POR_DIA * feito, recursos.minerio / MINERIO_POR_FERRO);
    recursos.minerio = Math.max(0, recursos.minerio - barras * MINERIO_POR_FERRO);
    recursos.madeira -= barras * CARVAO_POR_FERRO;
    recursos.ferro += barras;
  }
  if (oficina && recursos.ferro > 0.01 && recursos.ferramentas < meta) {
    const parte = Math.min(feito * FABRICO_POR_DIA, recursos.ferro / FERRO_POR_FERRAMENTA);
    recursos.ferro = Math.max(0, recursos.ferro - parte * FERRO_POR_FERRAMENTA);
    recursos.ferramentas += parte;
    return;
  }
  // As pedras do alicerce em obra não se tocam.
  const livre = recursos.pedra - pedraReservada(mundo);
  if (livre <= 0 || recursos.madeira < CABO || ferramentasQueFaltam(mundo) <= 0) return;
  const parte = Math.min(feito * FABRICO_DE_PEDRA, livre);
  recursos.pedra -= parte;
  recursos.madeira -= parte * CABO;
  recursos.ferramentasPedra += parte;
}

export function cuidarDasFerramentas(mundo) {
  const { recursos } = mundo;
  const oficina = prontas(mundo, 'oficina').length > 0;
  const meta = ferramentasNecessarias(mundo);
  for (const p of mundo.pessoas) {
    if (!usaFerramenta(p)) continue;
    const feito = produtividade(p);
    if (feito) p.ferramenta = Math.max(0, p.ferramenta - GASTO_POR_DIA * (p.material === 'pedra' ? GASTO_DA_PEDRA : 1));
    if (p.profissao === 'artesao' && feito) fabricar(mundo, feito, oficina, meta);
  }
  // Quem está com a pior ferramenta escolhe primeiro.
  const pedidos = mundo.pessoas.filter((p) => usaFerramenta(p) && p.ferramenta < HORA_DE_TROCAR)
    .toSorted((a, b) => a.ferramenta - b.ferramenta || a.id - b.id);
  for (const p of pedidos) {
    const material = recursos.ferramentas >= 1 ? 'ferro' : recursos.ferramentasPedra >= 1 ? 'pedra' : null;
    if (!material) break;
    recursos[material === 'ferro' ? 'ferramentas' : 'ferramentasPedra']--;
    p.ferramenta = 100;
    p.material = material;
  }
}
