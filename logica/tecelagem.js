// Da ovelha à roupa. Na primavera o pastor tosquia; a tecelã faz da lã a roupa, e cada um
// compra a sua. Roupa de lã dura uns três anos. Quem só tem peles passa mais frio.
import { prontas } from './estado.js';
import { produtividade } from './mente.js';
import { porta } from './passagem.js';

const TOSQUIA = [55, 88]; // dias do ano
const TOSQUIA_POR_DIA = 2;
const TECE_POR_DIA = 0.06;
const GASTO_POR_DIA = 100 / (3 * 360);
const LA_GUARDADA = 120;
const LA_POR_OVELHA = 2.5; // poucas ovelhas, velo cheio
export const ROUPA_GASTA = 8; // daqui para baixo já se procura outra
export const LA_POR_ROUPA = 1.5;

export const teceloesNecessarios = (mundo) => (prontas(mundo, 'tecelagem').length ? 1 + Math.floor(mundo.pessoas.length / 60) : 0);
export const semRoupa = (mundo) => mundo.pessoas.filter((p) => p.idade >= 2 && p.roupa <= ROUPA_GASTA).length;

export function escalarTecelagem(mundo) {
  const [oficina] = prontas(mundo, 'tecelagem');
  if (!oficina) return;
  const tosquia = mundo.dia >= TOSQUIA[0] && mundo.dia <= TOSQUIA[1] && mundo.rebanho.tosquiadas < mundo.rebanho.ovelhas;
  for (const p of mundo.pessoas) {
    if (!p.rotina || p.isolado) continue;
    if (p.profissao === 'tecelao') p.rotina = { atividade: 'tecer', ...porta(mundo, oficina) };
    else if (tosquia && p.profissao === 'pastor' && p.rotina.atividade !== 'em_casa') {
      p.rotina = { ...p.rotina, atividade: 'tosquiar', carga: 'la', entrega: porta(mundo, oficina) };
    }
  }
}

export function tecer(mundo) {
  const { recursos, rebanho } = mundo;
  if (mundo.dia === 0) rebanho.tosquiadas = 0;
  const falta = semRoupa(mundo) + 2;
  for (const p of mundo.pessoas) {
    if (p.roupa > 0) p.roupa = Math.max(0, p.roupa - GASTO_POR_DIA * (p.idade < 14 ? 1.5 : 1)); // criança cresce e perde a roupa
    if (p.atividade === 'tosquiar') {
      const tira = Math.max(0, Math.min(TOSQUIA_POR_DIA * produtividade(p), rebanho.ovelhas - rebanho.tosquiadas));
      rebanho.tosquiadas += tira;
      recursos.la = Math.min(LA_GUARDADA + rebanho.ovelhas * LA_POR_OVELHA, recursos.la + tira * LA_POR_OVELHA);
    } else if (p.atividade === 'tecer' && recursos.roupas < falta) {
      const feito = Math.min(TECE_POR_DIA * produtividade(p), recursos.la / LA_POR_ROUPA);
      recursos.la -= feito * LA_POR_ROUPA;
      recursos.roupas += feito;
    }
  }
}

/** O frio de que a lareira não livra: o de quem trabalha no inverno só com peles. */
export const frioSemRoupa = (mundo, p) => (mundo.estacao !== 'inverno' || p.idade < 2 || p.roupa > 0 ? 0 : mundo.invernoRigoroso ? 0.18 : 0.06);
