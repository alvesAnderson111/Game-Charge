/** Aleatorio fixo por celula ou pessoa, para o mundo nao mudar a cada visita. */
export function sorte(a, b = 0) {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
