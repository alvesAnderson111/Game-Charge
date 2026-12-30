// Do grão ao pão. O moleiro leva o grão do depósito ao moinho; o padeiro assa a farinha;
// cada casa vai buscar o seu pão e paga em grão. Pão sustenta mais do que papa de grão,
// mas estraga depressa, e quem não tem com que pagar depende da boa vontade do padeiro.
import { consumoDaCasa, consumoDiario } from './despensa.js';
import { buscarConstrucao, prontas } from './estado.js';
import { pedirFiado } from './favores.js';
import { guardarTipo } from './mantimentos.js';
import { produtividade } from './mente.js';
import { porta } from './passagem.js';

const MOI_POR_DIA = 45; // rações de grão
const ASSA_POR_DIA = 50; // rações de farinha
const RENDE = 1.15; // rações de pão para cada uma de farinha
const LENHA_POR_RACAO = 0.0015; // m³ no forno
const VELHO_POR_DIA = 0.015;
export const PARTE_DE_PAO = 0.4; // do que se come num dia
const DIAS_DE_PAO = 12; // o que se leva de uma vez
const PARTE_DO_PADEIRO = 0.1;

export const moleirosNecessarios = (mundo) => (prontas(mundo, 'moinho').length ? 1 + Math.floor(mundo.pessoas.length / 120) : 0);
export const padeirosNecessarios = (mundo) => (prontas(mundo, 'forno').length && prontas(mundo, 'moinho').length ? 1 + Math.floor(mundo.pessoas.length / 100) : 0);

/** De manhã: o caminho da farinha e o do pão. */
export function escalarPadaria(mundo) {
  const [moinho] = prontas(mundo, 'moinho');
  const [forno] = prontas(mundo, 'forno');
  for (const p of mundo.pessoas) {
    if (!p.rotina || p.isolado) continue;
    if (p.profissao === 'moleiro' && moinho) {
      p.rotina = { atividade: 'moer', ...porta(mundo, moinho), ...(forno && mundo.recursos.farinha > 1 ? { carga: 'farinha', entrega: porta(mundo, forno) } : {}) };
    } else if (p.profissao === 'padeiro' && forno) p.rotina = { atividade: 'assar', ...porta(mundo, forno) };
  }
}

export function fazerPao(mundo) {
  const { recursos } = mundo;
  const consumo = consumoDiario(mundo);
  recursos.pao *= 1 - VELHO_POR_DIA;
  for (const p of mundo.pessoas) {
    if (p.atividade === 'moer') {
      // O grão dos próximos dias não se moi: é a reserva de todos.
      const moi = Math.max(0, Math.min(MOI_POR_DIA * produtividade(p), recursos.comida - consumo * 20, consumo * 20 - recursos.farinha));
      recursos.comida -= moi;
      guardarTipo(mundo, 'grao', -moi);
      recursos.farinha += moi;
    } else if (p.atividade === 'assar') {
      const assa = Math.max(0, Math.min(ASSA_POR_DIA * produtividade(p), recursos.farinha, (consumo * 8 - recursos.pao) / RENDE, recursos.madeira / LENHA_POR_RACAO));
      recursos.farinha -= assa;
      recursos.madeira -= assa * LENHA_POR_RACAO;
      recursos.pao += assa * RENDE;
    }
  }
}

export const querPao = (mundo, casa, consumo) => prontas(mundo, 'forno').length > 0 &&
  casa.pao < consumo * PARTE_DE_PAO * 2 && mundo.recursos.pao >= consumo * PARTE_DE_PAO * 4;

/** Quem foi ao forno volta com o pão, se pagou ou se lhe fiaram. */
export function levarPao(mundo, p, casa, gente) {
  const consumo = consumoDaCasa(gente);
  const leva = Math.min(mundo.recursos.pao, consumo * PARTE_DE_PAO * DIAS_DE_PAO);
  if (leva <= 0) return;
  const preco = leva / RENDE;
  const padeiro = mundo.pessoas.find((q) => q.profissao === 'padeiro');
  const doPadeiro = buscarConstrucao(mundo, padeiro?.casaId);
  if (doPadeiro && doPadeiro !== casa) {
    if (casa.despensa >= preco + consumo * 5) {
      casa.despensa -= preco;
      doPadeiro.despensa += preco * PARTE_DO_PADEIRO;
      mundo.recursos.comida += preco * (1 - PARTE_DO_PADEIRO);
    } else if (!pedirFiado(mundo, p, padeiro, { coisa: 'pão', valor: preco })) return;
  }
  mundo.recursos.pao -= leva;
  casa.pao += leva;
}
