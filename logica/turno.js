// A hora que se vê no desenho e o turno de quem trabalha nas obras. Um dia de luz
// e noite na tela vale vários dias do calendário da vila, então a obra segue a hora
// do desenho: só anda enquanto quem a levanta está de fato no canteiro.
import { DIAS_POR_ANO } from './configuracao.js';

/** Segundos reais entre um nascer do sol e outro na tela. */
export const SEGUNDOS_POR_DIA_DE_LUZ = 240;

const COMECO = 7; // horas; antes disso ainda estão saindo de casa
const FIM = 16.5; // às 17h os primeiros já voltam
const DIAS_ATE_CHEGAR = 4; // dias da vila (uns 30 s) para largar o que faziam e andar até a obra

export const msPorDia = (mundo) => (mundo.configuracao.tempo.minutosPorAno * 60000) / DIAS_POR_ANO;

/** Hora na tela, 0 a 24, no meio do dia de hoje do calendário. */
export function horaDaVila(mundo) {
  const segundos = (mundo.inicioReal + (mundo.diaTotal + 0.5) * msPorDia(mundo)) / 1000;
  return ((segundos / SEGUNDOS_POR_DIA_DE_LUZ) % 1) * 24;
}

/** Com sol e sem festa, há trabalho nas obras. */
export function turnoDeObra(mundo) {
  const hora = horaDaVila(mundo);
  return !mundo.festa && hora >= COMECO && hora < FIM;
}

/** Já teve tempo de chegar e está com o martelo na mão. */
export const trabalhandoNaObra = (p) => p.atividade === 'construir' && p.naObra > DIAS_ATE_CHEGAR;
