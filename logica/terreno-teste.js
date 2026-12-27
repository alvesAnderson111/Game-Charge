// Terreno provisório no mesmo formato de mundo/terreno.json. Serve para os
// testes e para a simulação rodar sozinha; o relevo de verdade vem de mundo/.

export const TIPOS = ['agua_funda', 'agua_rasa', 'praia', 'campina', 'pantano', 'floresta_betula', 'floresta_pinheiro', 'charneca', 'rocha', 'neve'];

function ruido(semente) {
  const ponto = (x, y) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(semente, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const suave = (t) => t * t * (3 - 2 * t);
  const camada = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = suave(x - xi);
    const v = suave(y - yi);
    const cima = ponto(xi, yi) * (1 - u) + ponto(xi + 1, yi) * u;
    const baixo = ponto(xi, yi + 1) * (1 - u) + ponto(xi + 1, yi + 1) * u;
    return cima * (1 - v) + baixo * v;
  };
  return (x, y) => (camada(x, y) * 4 + camada(x * 2, y * 2) * 2 + camada(x * 4, y * 4)) / 7;
}

export function criarTerrenoTeste(semente = 1, lado = 192) {
  const relevo = ruido(semente);
  const mata = ruido(semente + 77);
  const total = lado * lado;
  const terreno = {
    largura: lado,
    altura: lado,
    metrosPorCelula: 10,
    nivelAgua: 0,
    tipos: TIPOS,
    elevacao: new Array(total),
    tipo: new Array(total),
    construivel: new Array(total),
    fertilidade: new Array(total),
    madeira: new Array(total),
    inicio: { x: 0, y: 0 },
  };
  const costa = (y) => lado * (0.24 + 0.14 * relevo(3, y / 30));
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const i = y * lado + x;
      const doMar = x - costa(y);
      const subida = Math.max(0, doMar - lado * 0.3);
      const altura = doMar < 0
        ? Math.max(-40, doMar * 1.2)
        : 1 + doMar * 0.15 + subida * 2.4 + relevo(x / 28, y / 28) * (6 + subida);
      const arvores = mata(x / 14, y / 14);
      let tipo;
      if (altura < -8) tipo = 'agua_funda';
      else if (altura < 0) tipo = 'agua_rasa';
      else if (doMar < 2) tipo = 'praia';
      else if (altura > 260) tipo = 'neve';
      else if (altura > 190) tipo = 'rocha';
      else if (altura > 140) tipo = 'charneca';
      else if (arvores > 0.5) tipo = altura > 45 ? 'floresta_pinheiro' : 'floresta_betula';
      else tipo = 'campina';
      terreno.elevacao[i] = Math.round(altura * 10) / 10;
      terreno.tipo[i] = TIPOS.indexOf(tipo);
      terreno.construivel[i] = altura > 1 && altura < 70 && tipo !== 'praia' ? 1 : 0;
      terreno.fertilidade[i] = terreno.construivel[i]
        ? Math.round(85 - altura * 0.6 - relevo(x / 9, y / 9) * 20)
        : 0;
      terreno.madeira[i] = tipo.startsWith('floresta')
        ? Math.min(100, Math.round(40 + (arvores - 0.5) * 300))
        : 0;
    }
  }
  const y = Math.floor(lado / 2);
  terreno.inicio = { x: Math.floor(costa(y)) + 18, y };
  return terreno;
}
