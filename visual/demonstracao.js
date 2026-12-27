// Vila de mentira, no formato combinado com a logica, para ver o desenho sem a simulacao.
import { sorte } from './geometria.js';

const ESTACOES = ['primavera', 'verao', 'outono', 'inverno'];

export function vilaDemonstracao(t) {
  const N = t.largura, ocupado = new Set(), { x: ix, y: iy } = t.inicio;
  const cabe = (x, y, l, a, folga = 1) => {
    for (let j = -folga; j < a + folga; j++) for (let i = -folga; i < l + folga; i++) {
      const k = (y + j) * N + x + i; if (!t.construivel[k] || ocupado.has(k)) return false;
    }
    return true;
  };
  const lugar = (l, a, min, max, semente) => {
    let melhor = null;
    for (let i = 0; i < 900; i++) {
      const an = sorte(semente, i) * 6.283, d = min + sorte(semente, i + 5000) * (max - min);
      const x = Math.round(ix + Math.cos(an) * d), y = Math.round(iy + Math.sin(an) * d);
      if (cabe(x, y, l, a) && (!melhor || d < melhor.d)) melhor = { x, y, d };
    }
    if (melhor) for (let j = 0; j < a; j++) for (let i = 0; i < l; i++) ocupado.add((melhor.y + j) * N + melhor.x + i);
    return melhor;
  };
  const construcoes = [], campos = [], pessoas = [], caminhos = new Map();
  const por = (tipo, min, max, estado = 'pronta') => {
    const p = lugar(2, 2, min, max, construcoes.length + 1); if (!p) return null;
    const b = { id: construcoes.length + 1, tipo, x: p.x, y: p.y, largura: 2, altura: 2, rotacao: sorte(p.x, p.y) < 0.7 ? 0 : 1, estado, progresso: estado === 'obra' ? 0.5 : 1 };
    construcoes.push(b); return b;
  };
  por('igreja', 0, 5); por('armazem', 3, 8); por('celeiro', 4, 9); por('oficina', 4, 9);
  for (let i = 0; i < 13; i++) por('casa', 3, 13); por('casa', 8, 15, 'obra'); por('casa', 12, 18, 'abandonada'); por('celeiro', 10, 16);
  for (let i = 0; i < 11; i++) { const p = lugar(4, 4, 7, 22, 100 + i); if (p) campos.push({ id: i, x: p.x, y: p.y, largura: 4, altura: 4, estagio: 'verde' }); }

  // pier: terra encostada em agua, o mais perto possivel
  let pier = null;
  for (let y = 2; y < N - 4; y++) for (let x = 2; x < N - 3; x++) {
    const agua = (a, b) => t.tipo[b * N + a] <= 1;
    if (!agua(x, y) && agua(x, y + 1) && agua(x, y + 2) && agua(x + 1, y + 1)) { const d = Math.hypot(x - ix, y - iy); if (!pier || d < pier.d) pier = { x, y: y + 1, d }; }
  }
  if (pier) construcoes.push({ id: 900, tipo: 'pier', x: pier.x, y: pier.y, largura: 1, altura: 2, rotacao: 0, estado: 'pronta', progresso: 1 });

  const trilha = (x0, y0, x1, y1, uso) => {
    let x = x0, y = y0;
    for (let i = 0; i < 200 && (x !== x1 || y !== y1); i++) {
      const k = y * N + x; if (t.tipo[k] > 1 && !ocupado.has(k)) caminhos.set(k, Math.max(caminhos.get(k) || 0, uso));
      const dx = Math.sign(x1 - x), dy = Math.sign(y1 - y);
      if (Math.abs(x1 - x) > Math.abs(y1 - y) || (dx && sorte(x, y) < 0.3)) x += dx; else y += dy;
    }
  };
  const centro = construcoes[0];
  for (const b of construcoes.slice(1)) trilha(b.x, b.y + b.altura, centro.x, centro.y + 3, b.tipo === 'casa' ? 2 : 3);
  for (const f of campos) trilha(f.x + 1, f.y + 4, centro.x, centro.y + 3, 1);

  const casas = construcoes.filter((b) => b.tipo === 'casa' && b.estado === 'pronta');
  casas.forEach((c, i) => {
    for (let j = 0; j < 5; j++) {
      const f = campos[(i + j) % campos.length], outro = construcoes[1 + ((i + j) % 3)], alvo = j % 2 ? outro : f;
      pessoas.push({ id: pessoas.length + 1, nome: '', familia: i, sexo: j % 2 ? 'f' : 'm', idade: j < 2 ? 34 : 4 + j * 3, casaId: c.id, x: c.x, y: c.y,
        trabalhoX: alvo.x + 1, trabalhoY: alvo.y + (alvo === f ? 1 : 2) });
    }
  });

  const mundo = { ano: 1, dia: 0, estacao: 'verao', progressoAno: 0.27, construcoes, campos, pessoas, madeira: t.madeira, eventos: [],
    caminhos: [...caminhos].map(([k, uso]) => ({ x: k % N, y: (k / N) | 0, uso })) };
  const fase = (p) => (p < 0.05 ? 'preparo' : p < 0.14 ? 'broto' : p < 0.36 ? 'verde' : p < 0.5 ? 'maduro' : p < 0.66 ? 'colhido' : 'pousio');
  return {
    mundo,
    irPara(p) { mundo.progressoAno = ((p % 1) + 1) % 1; mundo.dia = Math.floor(mundo.progressoAno * 360); mundo.estacao = ESTACOES[Math.floor(mundo.progressoAno * 4)]; for (const f of campos) f.estagio = fase(mundo.progressoAno); },
  };
}
