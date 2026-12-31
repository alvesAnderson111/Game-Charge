// Retratos de 24x24 pixels, com as mesmas cores do boneco. Sem three.js, para as paginas de leitura tambem usarem.
import { sorte } from './sorte.js';

export const ROUPAS = ['#c9453b', '#3f6fc4', '#e0a030', '#4d9a58', '#8c55b0', '#d9703a', '#2f9a96', '#d9c08a'];
export const CABELOS = ['#5a3220', '#8a4a22', '#d9a441', '#c4602c', '#2f2430', '#b98a55'], PELES = ['#f0b98a', '#e3a273', '#d08d5f'];
/** O mesmo lugar nas tres listas em toda visita; a roupa segue a familia. */
export function coresDe(p) {
  let f = 0; for (const l of String(p.familia)) f = (f * 31 + l.charCodeAt(0)) >>> 0;
  return { mulher: /^(f|mulher)/i.test(p.sexo || ''), roupa: ROUPAS[(f + (sorte(p.id, 5) < 0.3 ? 3 : 0)) % 8], cabelo: CABELOS[Math.floor(sorte(p.id, 8) * 6)], pele: PELES[Math.floor(sorte(p.id, 9) * 3)] };
}
const escura = (cor, m) => `#${[1, 3, 5].map((i) => Math.round(parseInt(cor.slice(i, i + 2), 16) * m).toString(16).padStart(2, '0')).join('')}`;
const pincel = (tela) => { tela.width = tela.height = 24; const c = tela.getContext('2d'); return (cor, x, y, l, h) => { c.fillStyle = cor; c.fillRect(x, y, l, h); }; };
const fundo = (P) => { P('#4f7f78', 0, 0, 24, 24); P('#5f918a', 0, 0, 24, 9); P('#416c67', 0, 20, 24, 4); };

/** `f` precisa de id, sexo, familia e idade; com humor, a boca muda. */
export function retrato(tela, f) {
  const P = pincel(tela), a = coresDe(f), crianca = f.idade < 12, d = crianca ? 2 : 0;
  const cab = f.idade > 58 ? ['#dcdcd4', '#b4b8b4'] : [a.cabelo, escura(a.cabelo, 0.78)], pele = a.pele, sombra = escura(a.pele, 0.86);
  fundo(P);
  if (a.mulher) { P(cab[1], 5, 8 + d, 14, 12 - d); P(cab[0], 5, 6 + d, 3, 13 - d); P(cab[0], 16, 6 + d, 3, 13 - d); }
  if (crianca) { P(escura(a.roupa, 0.8), 6, 21, 12, 3); P(a.roupa, 7, 20, 10, 4); } else { P(escura(a.roupa, 0.8), 4, 19, 16, 5); P(a.roupa, 5, 18, 14, 5); }
  P(sombra, 10, 16 + d, 4, 3); P(pele, 7, 6 + d, 10, 11); P(sombra, 7, 15 + d, 10, 2); P(sombra, 11, 12 + d, 2, 1);
  P(cab[0], 6, 3 + d, 12, 4); P(cab[1], 6, 6 + d, 12, 1); P(cab[0], sorte(f.id, 21) < 0.5 ? 7 : 12, 6 + d, 5, 2);
  P('#2a1c1c', 9, 10 + d, 1, 2); P('#2a1c1c', 14, 10 + d, 1, 2);
  const h = f.humor ?? 60, B = '#8a3f36';
  P(B, 10, 14 + d, 4, 1); if (h > 65) { P(B, 9, 13 + d, 1, 1); P(B, 14, 13 + d, 1, 1); } else if (h < 35) { P(B, 9, 15 + d, 1, 1); P(B, 14, 15 + d, 1, 1); }
  if (!a.mulher && f.idade > 24 && sorte(f.id, 22) < 0.65) { P(cab[1], 7, 13, 2, 4); P(cab[1], 15, 13, 2, 4); P(cab[1], 8, 15, 8, 3); P(B, 10, 15, 4, 1); }
}

export function retratoDoMercador(tela) {
  const P = pincel(tela); fundo(P);
  P('#6d3b7a', 4, 18, 16, 6); P('#e3a273', 7, 8, 10, 10); P('#8a4a22', 7, 14, 10, 4); P('#8a3f36', 10, 15, 4, 1); P('#2a1c1c', 9, 11, 1, 2); P('#2a1c1c', 14, 11, 1, 2); P('#3f6f5a', 2, 7, 20, 2); P('#3f6f5a', 7, 2, 10, 5); P('#f0c24c', 16, 2, 1, 4);
}

export function retratoDoVisitante(tela) {
  const P = pincel(tela); fundo(P);
  P('#1d1c22', 3, 17, 18, 7); P('#1d1c22', 5, 3, 14, 15); P('#2a2830', 6, 2, 12, 2); P('#d9a47a', 8, 7, 8, 10); P('#8d6a55', 8, 14, 8, 3); P('#5b3f36', 10, 15, 4, 1);
  P('#3b2410', 8, 8, 3, 1); P('#3b2410', 13, 8, 3, 1); P('#6b3f1d', 9, 10, 2, 1); P('#6b3f1d', 13, 10, 2, 1); P('#7a5668', 8, 11, 3, 2); P('#7a5668', 13, 11, 3, 2); P('#2a2830', 12, 18, 1, 6);
}

/** Desenho de 24x24 da construcao, com a cor do telhado que ela tem na vila. */
export function fachada(tela, cores, tipo, abandonada) {
  const P = pincel(tela); fundo(P); P('#7fae5a', 0, 18, 24, 6);
  if (tipo === 'pier') { P('#2f8f96', 0, 10, 24, 14); for (const x of [5, 16]) P('#6b3820', x, 9, 3, 13); P('#b07a42', 3, 11, 18, 4); P('#8a4a26', 3, 15, 18, 1); return; }
  if (tipo === 'estatua') { P('#7d8777', 6, 18, 12, 4); P('#a3a89c', 8, 16, 8, 2); P(cores[0], 9, 8, 6, 8); P(cores[2], 10, 4, 4, 4); P(cores[1], 7, 9, 2, 6); P(cores[1], 15, 9, 2, 6); return; }
  const pedra = (x, y, c) => { P(c, x + 1, y, 3, 1); P(c, x, y + 1, 5, 6); P('#a8412f', x + 2, y + 2, 1, 3); };
  if (tipo === 'cemiterio') { P('#7d8885', 0, 11, 24, 2); P('#9aa39a', 0, 12, 24, 2); pedra(2, 12, '#b4baa8'); pedra(10, 10, '#a4aba0'); pedra(17, 13, '#b9bdac'); P('#6d4a2e', 9, 18, 7, 3); P('#f6c945', 10, 17, 1, 1); P('#ffffff', 14, 17, 1, 1); return; }
  if (tipo === 'curral') { P('#b59a5c', 0, 15, 24, 9); P('#f2ead6', 8, 11, 8, 6); P('#3a3030', 6, 12, 3, 3); P('#3a3030', 9, 17, 1, 2); P('#3a3030', 14, 17, 1, 2); for (const y of [15, 19]) P('#b07a42', 0, y, 24, 1); for (const x of [2, 11, 20]) P('#8a4a26', x, 13, 2, 9); return; }
  const parede = { celeiro: '#b8472f', oficina: '#8f9a84', igreja: '#a5603a', armazem: '#b07a42', moinho: '#c98f4e', forno: '#dcbf8c', tecelagem: '#e4d8b4', guilda: '#ead9b0' }[tipo] || '#d9c9a0';
  P(parede, 5, 12, 14, 8); P('#75836f', 4, 19, 16, 2); P('#8a4a26', 5, 12, 1, 8); P('#8a4a26', 18, 12, 1, 8);
  for (let i = 0; i < 8; i++) { P(cores[i % 3 === 2 ? 1 : 0], 10 - i, 4 + i, 4 + i * 2, 1); P(cores[2], 10 - i + (i * 5) % (4 + i * 2), 4 + i, 1, 1); }
  if (tipo === 'igreja') { P(cores[1], 11, 0, 2, 5); P('#f6cf58', 11, 0, 2, 1); }
  if (tipo === 'moinho') { P('#6b3820', 17, 12, 6, 6); P('#c8692f', 18, 11, 4, 8); P('#c8692f', 16, 13, 8, 4); P('#6b3820', 19, 14, 2, 2); P('#5fb7c4', 15, 20, 9, 2); }
  if (tipo === 'forno') { P('#c77b4c', 13, 13, 9, 7); P('#a85f3a', 14, 12, 7, 1); P('#2b1a18', 15, 15, 5, 5); P('#ff8a3a', 16, 18, 3, 2); P('#4a2a1c', 7, 14, 4, 6); return; }
  if (tipo === 'tecelagem') { P('#6b3820', 13, 13, 5, 7); P('#c9453b', 14, 14, 3, 3); P('#f4eeda', 14, 17, 3, 2); P('#4a2a1c', 7, 14, 4, 6); return; }
  if (tipo === 'guilda') { P('#4a2a1c', 10, 14, 4, 6); for (const x of [6, 15]) { P('#b8323a', x, 13, 3, 5); P('#f0c24c', x, 13, 3, 1); P('#f0c24c', x + 1, 15, 1, 1); } return; }
  P('#4a2a1c', 7, 14, 4, 6); if (tipo !== 'celeiro') P(abandonada ? '#3c4a5c' : '#ffcf6b', 13, 14, 3, 3);
}
