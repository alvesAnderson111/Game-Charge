// Liga o tempo real ao da cidade. O dia de hoje depende só da hora real, então
// a cidade "roda" mesmo sem ninguém olhando: quem abre a página vive os dias
// que faltam desde o último mundo salvo e chega ao mesmo presente que todos.
import { DIAS_POR_ANO } from './configuracao.js';
import { avancarDias, carregar, criarMundo } from './mundo.js';

const MAXIMO_DIAS_POR_QUADRO = 90; // para a tela não travar enquanto alcança o presente

export const msPorDia = (mundo) => (mundo.configuracao.tempo.minutosPorAno * 60000) / DIAS_POR_ANO;

const diaReal = (mundo, agora) => (agora - mundo.inicioReal) / msPorDia(mundo);

/** Dias que a cidade ainda precisa viver para chegar ao presente. */
export const diasAtrasados = (mundo, agora = Date.now()) =>
  Math.max(0, Math.floor(diaReal(mundo, agora)) - mundo.diaTotal);

/** Vive de uma vez tudo o que falta. */
export function sincronizar(mundo, agora = Date.now()) {
  const dias = diasAtrasados(mundo, agora);
  avancarDias(mundo, dias);
  return dias;
}

/** estado: texto salvo por salvar(), ou null para um mundo que nasce agora. */
export function abrirMundo({ terreno, estado = null, ...opcoes }) {
  return estado ? carregar(estado, terreno) : criarMundo({ terreno, ...opcoes });
}

export function criarRelogio(mundo) {
  return {
    /** Chame a cada quadro. Devolve quantos dias a cidade viveu agora. */
    atualizar(agora = Date.now()) {
      const dias = Math.min(MAXIMO_DIAS_POR_QUADRO, diasAtrasados(mundo, agora));
      if (dias) avancarDias(mundo, dias);
      return dias;
    },
    /** Quanto do dia atual já passou (0..1), para animar a ida e a volta. */
    fracaoDoDia(agora = Date.now()) {
      return Math.max(0, Math.min(0.999, diaReal(mundo, agora) - mundo.diaTotal));
    },
  };
}
