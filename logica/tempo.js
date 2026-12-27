// O tempo que faz: sol, chuva, tempestade, neve e neblina. Molha ou seca a terra
// das lavouras, atrasa quem anda e prende as pessoas em casa.
import { sortear } from './aleatorio.js';
import { registrar } from './estado.js';

const DURACAO = [5, 14]; // dias
const CEU = {
  primavera: { sol: 40, nublado: 25, chuva: 25, neblina: 10 },
  verao: { sol: 55, nublado: 20, chuva: 18, tempestade: 7 },
  outono: { sol: 25, nublado: 26, chuva: 30, tempestade: 9, neblina: 10 },
  inverno: { sol: 25, nublado: 25, neve: 40, neblina: 10 },
};
const MOLHADO = new Set(['chuva', 'tempestade', 'neve']);
const UMIDADE = { sol: 0.15, nublado: 0.4, chuva: 0.9, tempestade: 1, neve: 0.6, neblina: 0.5 };
const ATRASO = { chuva: 0.25, tempestade: 0.45, neve: 0.4, neblina: 0.1 };

export const tempoInicial = () => ({ tipo: 'sol', forca: 0.5, ate: 0 });

export function mudarTempo(mundo) {
  const { tempo } = mundo;
  if (mundo.diaTotal >= tempo.ate || !(tempo.tipo in CEU[mundo.estacao])) {
    // Num ano ruim para a colheita chove mais.
    const pesos = Object.entries(CEU[mundo.estacao])
      .map(([tipo, peso]) => [tipo, MOLHADO.has(tipo) ? peso * (2 - mundo.clima) : peso]);
    let sorte = sortear(mundo) * pesos.reduce((soma, [, peso]) => soma + peso, 0);
    const [tipo] = pesos.find(([, peso]) => (sorte -= peso) < 0) ?? pesos[0];
    mundo.tempo = {
      tipo,
      forca: Math.round((0.3 + sortear(mundo) * 0.7) * 100) / 100,
      ate: mundo.diaTotal + DURACAO[0] + Math.floor(sortear(mundo) * (DURACAO[1] - DURACAO[0] + 1)),
    };
    if (tipo === 'tempestade') castigarLavouras(mundo);
  }
  mundo.umidade += (UMIDADE[mundo.tempo.tipo] - mundo.umidade) * 0.08;
}

function castigarLavouras(mundo) {
  const { forca } = mundo.tempo;
  const plantados = mundo.campos.filter((c) => c.fase > 0);
  if (!plantados.length || forca < 0.6) return;
  for (const campo of plantados) campo.saude = Math.max(0.5, campo.saude - forca * (0.05 + sortear(mundo) * 0.15));
  if (forca > 0.85) registrar(mundo, 'tempestade', 'Uma tempestade deitou parte das plantações.');
}

/** Velocidade de quem anda ao ar livre hoje: 1 no tempo bom, menos na chuva e na neve. */
export const passoDoTempo = (mundo) => 1 - (ATRASO[mundo.tempo.tipo] ?? 0) * mundo.tempo.forca;

/** Quanto a terra ajuda a planta: seca demais ou encharcada, ela cresce menos. */
export const ajudaDaTerra = ({ umidade }) =>
  (umidade < 0.3 ? 0.7 + umidade : umidade > 0.85 ? 0.9 : 1.05);

/** Quanto do dia sobra para o trabalho, depois do caminho. Longe e com neve, sobra menos. */
export function diaUtil(mundo, p) {
  const atraso = 1 - passoDoTempo(mundo);
  if (!atraso) return 1;
  const distancia = Math.hypot(p.trabalhoX - p.x, p.trabalhoY - p.y);
  return 1 - atraso * Math.min(1, 0.25 + distancia / 60);
}
