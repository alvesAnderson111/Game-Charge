// Sorteio determinístico: o estado mora no mundo, então a mesma semente
// sempre conta a mesma história, inclusive depois de salvar e carregar.

export function sortear(mundo) {
  mundo.rng = (mundo.rng + 0x6d2b79f5) >>> 0;
  let t = mundo.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const chance = (mundo, probabilidade) => sortear(mundo) < probabilidade;

export const inteiro = (mundo, minimo, maximo) =>
  minimo + Math.floor(sortear(mundo) * (maximo - minimo + 1));

export const escolher = (mundo, lista) => lista[Math.floor(sortear(mundo) * lista.length)];

export function normal(mundo, media, desvio) {
  const u = 1 - sortear(mundo);
  const v = sortear(mundo);
  return media + desvio * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function embaralhar(mundo, lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(sortear(mundo) * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}
