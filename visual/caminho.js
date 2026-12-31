// Por onde se pode andar, como aparece na tela: nem agua, nem parede.
// Malha de meia celula, busca A* e depois o caminho e esticado em linhas retas.
const G = 2;   // casas da malha por celula

// meia largura e meia profundidade das paredes, com folga para o corpo passar
const PAREDES = { casa: [0.84, 0.54], celeiro: [0.95, 0.66], armazem: [0.7, 0.64], oficina: [0.78, 0.58], igreja: [0.98, 0.82], poco: [0.3, 0.3], sauna: [0.78, 0.6], salao: [0.98, 0.72], moinho: [0.64, 0.74], forno: [0.95, 0.74], tecelagem: [0.88, 0.74], defumadouro: [0.9, 0.72], guilda: [0.74, 0.72], estatua: [0.32, 0.32] };
/** Meia largura e meia profundidade, com a porta para a frente; curral e cemiterio crescem com a vila. */
export const CERCADO = new Set(['curral', 'cemiterio']);
const medidas = (b) => (CERCADO.has(b.tipo) ? [(b.rotacao % 2 ? b.altura : b.largura) / 2 - 0.05, (b.rotacao % 2 ? b.largura : b.altura) / 2 - 0.05] : PAREDES[b.tipo] || PAREDES.casa);
// o curral e so cerca, com a porteira aberta do lado da porta: [x, y, meia largura, meia profundidade]
const cerca = (l, p) => [[0, 0.13 - p, l, 0.14], [0.13 - l, 0, 0.14, p], [l - 0.13, 0, 0.14, p], ...[-1, 1].map((d) => [d * (l + 0.49) / 2, p - 0.13, (l - 0.49) / 2, 0.14])];

const LADOS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
/** Roda do moinho: o lado do rio, `dir` no mapa e `rel` a contar da porta, e a distancia do meio do predio ate a agua. */
export function rodaDoMoinho(terreno, b) {
  const cx = b.x + b.largura / 2, cy = b.y + b.altura / 2, porta = b.rotacao || 0;
  const ate = (l) => { for (let d = 0.95; d < 7; d += 0.1) if (terreno.molhado(cx + LADOS[l][0] * d, cy + LADOS[l][1] * d).agua) return d; return Infinity; };
  const outros = [0, 1, 2, 3].filter((l) => l !== porta), lado = b.roda != null && b.roda !== porta ? b.roda : outros.sort((p, q) => ate(p) - ate(q))[0], longe = ate(lado);
  return { dir: LADOS[lado], rel: (lado - porta + 4) % 4, longe: longe < 7 ? longe : 1 };
}

/** Altura em que se apoia o tablado de ponte ou pier: a margem mais alta. */
export function nivelDoTablado(terreno, b) {
  const cx = b.x + b.largura / 2, cy = b.y + b.altura / 2, eixoX = b.largura > b.altura, c = Math.max(b.largura, b.altura) / 2 + 0.3;
  return Math.max(0.02, terreno.altura(cx - (eixoX ? c : 0), cy - (eixoX ? 0 : c)) - 0.12, terreno.altura(cx + (eixoX ? c : 0), cy + (eixoX ? 0 : c)) - 0.12);
}

export function criarCaminhos(terreno) {
  const N = terreno.N, L = N * G, T = L * L;
  const agua = new Uint8Array(T), riacho = new Uint8Array(T), custo = new Float32Array(T), grupo = new Int32Array(T), corte = new Uint8Array(T);
  for (let k = 0; k < T; k++) {
    const x = (k % L + 0.5) / G, y = (((k / L) | 0) + 0.5) / G, m = terreno.molhado(x, y);
    agua[k] = m.agua ? 1 : 0; riacho[k] = m.riacho ? 1 : 0;
  }
  let retangulos = new Map(), passagens = [], marca = '', hortas = [];
  const chave = (x, y) => (y | 0) * N + (x | 0);
  const dentro = (r, x, y, f = 0) => Math.abs(x - r.x) < r.l + f && Math.abs(y - r.y) < r.p + f;
  const emPassagem = (x, y) => passagens.find((r) => dentro(r, x, y));

  /** Verdadeiro onde ninguem pode pisar; x, y em celulas. */
  function bloqueado(x, y) {
    if (x < 0.3 || y < 0.3 || x > N - 0.3 || y > N - 0.3) return true;
    for (const r of retangulos.get(chave(x, y)) || []) if (dentro(r, x, y)) return true;
    return terreno.molhado(x, y).agua && !emPassagem(x, y);
  }

  function barrar(r) {
    for (let y = (r.y - r.p) | 0; y <= r.y + r.p; y++) for (let x = (r.x - r.l) | 0; x <= r.x + r.l; x++) {
      const k = y * N + x; if (!retangulos.has(k)) retangulos.set(k, []); retangulos.get(k).push(r);
    }
  }
  /** Da para passar da casa k da malha para a vizinha k + d? */
  const LADO = { 1: 1, [L]: 2, [L + 1]: 4, [L - 1]: 8 }, aberto = (k, d) => !(d > 0 ? corte[k] & LADO[d] : corte[k + d] & LADO[-d]);
  const naHorta = (x, y, f = 0) => hortas.some((r) => dentro(r, x, y, f));
  /** `montes`: pilhas do estoque, que tambem barram a passagem; `canteiros`: hortas e poleiros, que se contornam se der. */
  function atualizar(mundo, montes = [], canteiros = []) {
    const nova = mundo.construcoes.map((b) => `${b.id}:${b.x},${b.y},${b.largura},${b.altura},${b.estado === 'pronta' ? 1 : 0}`).join() + mundo.caminhos.length + montes.map((m) => `${m.x},${m.y}`).join() + canteiros.map((m) => `${m.x},${m.y}`).join('h');
    if (nova === marca) return false;
    marca = nova; hortas = canteiros; retangulos = new Map(); passagens = [];
    for (const b of mundo.construcoes) {
      const cx = b.x + b.largura / 2, cy = b.y + b.altura / 2, deitada = b.rotacao % 2 === 1;
      if (b.ampliaId != null && b.estado === 'obra') continue;         // estacas do curral que cresce: passa-se entre elas
      if (b.tipo === 'ponte' || b.tipo === 'pier') {
        if (b.estado !== 'pronta') continue;
        const comprido = Math.max(b.largura, b.altura) / 2, fora = b.tipo === 'ponte' ? 0.6 : 0.35, eixoX = b.largura > b.altura;
        // o pier so avanca para a terra, do lado da porta
        passagens.push({ x: cx, y: cy, l: eixoX ? comprido + fora : 0.27, p: eixoX ? 0.27 : comprido + fora, topo: nivelDoTablado(terreno, b) + 0.19 });
        continue;
      }
      const [l, p] = medidas(b), g = b.rotacao || 0, vira = (x, y) => [[x, y], [-y, x], [-x, -y], [y, -x]][g];
      const pecas = CERCADO.has(b.tipo) ? cerca(l, p).map(([x, y, a, c]) => { const [i, j] = vira(x, y); return { x: cx + i, y: cy + j, l: deitada ? c : a, p: deitada ? a : c }; }) : [{ x: cx, y: cy, l: deitada ? p : l, p: deitada ? l : p }];
      if (b.tipo === 'moinho') {                                        // a roda e a levada ate o rio
        const { dir: [i, j], longe } = rodaDoMoinho(terreno, b), meia = (longe - 0.6) / 2, s = 0.6 + meia;
        pecas.push({ x: cx + i * 0.8, y: cy + j * 0.8, l: i ? 0.26 : 0.66, p: i ? 0.66 : 0.26 }, { x: cx + i * s, y: cy + j * s, l: i ? meia : 0.27, p: i ? 0.27 : meia });
      }
      for (const r of pecas) barrar(r);
    }
    for (const m of montes) barrar(m);
    const trilha = new Set(mundo.caminhos.map((c) => c.y * N + c.x)), roca = new Set();
    for (const f of mundo.campos) for (let y = 0; y < f.altura; y++) for (let x = 0; x < f.largura; x++) roca.add((f.y + y) * N + f.x + x);
    for (let k = 0; k < T; k++) {
      const x = (k % L + 0.5) / G, y = (((k / L) | 0) + 0.5) / G, c = chave(x, y);
      if ((agua[k] && !passagens.length) || bloqueado(x, y)) { custo[k] = 0; continue; }
      custo[k] = riacho[k] ? 5 : trilha.has(c) ? 1 : roca.has(c) ? 2.6 : terreno.madeira[c] > 40 ? 2.2 : 1.45;
    }
    for (const h of hortas) for (let j = Math.floor((h.y - h.p) * G); j <= (h.y + h.p) * G; j++) for (let i = Math.floor((h.x - h.l) * G); i <= (h.x + h.l) * G; i++) { const k = j * L + i; if (custo[k] && dentro(h, (i + 0.5) / G, (j + 0.5) / G, 0.05)) custo[k] = 7; }
    // entre duas casas livres da malha pode haver um canto de agua ou de parede: 1 fecha a passagem para x+1, 2 para y+1, 4 e 8 para as diagonais
    corte.fill(0);
    for (let k = 0; k < T; k++) {
      const i = k % L, j = (k / L) | 0; if (!custo[k] || i < 2 || j < 2 || i >= L - 2 || j >= L - 2) continue;
      let beira = passagens.some((r) => dentro(r, i / G, j / G, 1.5)); for (let b = -2; b <= 2 && !beira; b++) for (let a = -2; a <= 2; a++) if (!custo[k + b * L + a]) { beira = true; break; }
      if (!beira) continue; const x = (i + 0.5) / G, y = (j + 0.5) / G;
      for (let f = 0.05; f < 0.5; f += 0.05) { if (bloqueado(x + f, y)) corte[k] |= 1; if (bloqueado(x, y + f)) corte[k] |= 2; if (bloqueado(x + f, y + f)) corte[k] |= 4; if (bloqueado(x - f, y + f)) corte[k] |= 8; }
    }
    // manchas ligadas a pe: quem esta em manchas diferentes nao se alcanca
    grupo.fill(0); let g = 0; const pilha = new Int32Array(T);
    for (let s = 0; s < T; s++) {
      if (!custo[s] || grupo[s]) continue;
      let n = 0; pilha[n++] = s; grupo[s] = ++g;
      while (n) { const k = pilha[--n]; for (const d of [1, -1, L, -L]) { const v = k + d; if (v >= 0 && v < T && custo[v] && !grupo[v] && aberto(k, d)) { grupo[v] = g; pilha[n++] = v; } } }
    }
    return true;
  }

  const no = (x, y) => Math.min(L - 1, Math.max(0, (y * G) | 0)) * L + Math.min(L - 1, Math.max(0, (x * G) | 0));
  /** Lugar livre mais perto de x, y; com `mancha`, so entre os que se alcanca a pe. */
  function livre(x, y, mancha = 0) {
    const k = no(x, y); if (custo[k] && (!mancha || grupo[k] === mancha) && !bloqueado(x, y)) return { x, y };
    const i0 = k % L, j0 = (k / L) | 0;
    let melhor = null, dm = Infinity;
    for (let r = 0; r < L; r++) {
      if (melhor && r > dm + 1) break;
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i += (j === j0 - r || j === j0 + r) ? 1 : 2 * r || 1) {
        if (i < 0 || j < 0 || i >= L || j >= L) continue;
        const v = j * L + i; if (!custo[v] || (mancha && grupo[v] !== mancha)) continue;
        const d = Math.hypot(i - i0, j - j0); if (d < dm) { dm = d; melhor = { x: (i + 0.5) / G, y: (j + 0.5) / G }; }
      }
    }
    return melhor;
  }
  const mancha = (p) => grupo[no(p.x, p.y)];

  function reto(a, b) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.05);
    let antes = custo[no(a.x, a.y)] || 1;
    for (let i = 1; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n, c = custo[no(x, y)];
      if (bloqueado(x, y) || !c || c > antes + 0.3) return false;   // nao corta por roca, mata ou riacho
      antes = Math.max(antes, c);
    }
    return true;
  }

  const gasto = new Float64Array(T), veio = new Int32Array(T), vez = new Int32Array(T); let rodada = 0;
  /** Pontos de `de` ate o lugar alcancavel mais perto de `para`. */
  function tracar(de, para) {
    const a = livre(de.x, de.y); if (!a) return [de];
    let b = livre(para.x, para.y, mancha(a)) || a; const s = no(a.x, a.y), t = no(b.x, b.y), m = { x: (t % L + 0.5) / G, y: (((t / L) | 0) + 0.5) / G };
    for (let i = 1; i < 12; i++) if (bloqueado(b.x + (m.x - b.x) * i / 12, b.y + (m.y - b.y) * i / 12)) { b = m; break; }   // quina ou margem entre o ponto e o meio da malha
    rodada++; const fila = [], ft = [], tx = t % L, ty = (t / L) | 0;
    const est = (k) => { const dx = Math.abs(k % L - tx), dy = Math.abs(((k / L) | 0) - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const por = (k, f) => { let i = fila.length; fila.push(k); ft.push(f); while (i) { const p = (i - 1) >> 1; if (ft[p] <= f) break; fila[i] = fila[p]; ft[i] = ft[p]; i = p; } fila[i] = k; ft[i] = f; };
    const tirar = () => {
      const r = fila[0], k = fila.pop(), f = ft.pop(), n = fila.length; if (!n) return r;
      let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && ft[c + 1] < ft[c]) c++; if (ft[c] >= f) break; fila[i] = fila[c]; ft[i] = ft[c]; i = c; }
      fila[i] = k; ft[i] = f; return r;
    };
    gasto[s] = 0; vez[s] = rodada; veio[s] = -1; por(s, est(s));
    while (fila.length) {
      const k = tirar(); if (k === t) break;
      const i = k % L, j = (k / L) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= L || y >= L) continue;
        const v = y * L + x; if (!custo[v]) continue;
        if (di && dj) { if (!custo[j * L + x] || !custo[y * L + i] || !aberto(k, dj * L + di)) continue; }   // nao raspa em quina
        else if (!aberto(k, di || dj * L)) continue;
        const c = gasto[k] + custo[v] * (di && dj ? 1.414 : 1);
        if (vez[v] !== rodada || c < gasto[v]) { vez[v] = rodada; gasto[v] = c; veio[v] = k; por(v, c + est(v)); }
      }
    }
    if (vez[t] !== rodada) return [a];
    const p = [b]; for (let k = t; k >= 0; k = veio[k]) p.push({ x: (k % L + 0.5) / G, y: (((k / L) | 0) + 0.5) / G });
    p.push(a); p.reverse();
    const r = [p[0]];
    for (let i = 0; i < p.length - 1;) { let j = i + 1; while (j + 1 < p.length && j - i < 40 && reto(p[i], p[j + 1])) j++; r.push(p[j]); i = j; }
    return r;
  }

  /** Ponto em frente a porta. */
  function porta(b) {
    const [l, p] = medidas(b), cx = b.x + b.largura / 2, cy = b.y + b.altura / 2, d = p + (CERCADO.has(b.tipo) ? 0.3 : 0.08);
    const [i, j] = [[0, 1], [-1, 0], [0, -1], [1, 0]][b.rotacao || 0];
    return { x: cx + i * d, y: cy + j * d };
  }
  /** Ponto do chao da construcao, com a porta para +z, levado para o mapa. */
  function noMapa(b, x, z) { const g = -(b.rotacao || 0) * Math.PI / 2, c = Math.cos(g), s = Math.sin(g); return { x: b.x + b.largura / 2 + x * c + z * s, y: b.y + b.altura / 2 - x * s + z * c }; }
  /** Maior volta que se pode dar em torno de um ponto sem bater em nada. */
  function folga(p, max) {
    for (let r = max; r > 0.08; r *= 0.6) {
      let ok = true;
      for (let i = 0; i < 12 && ok; i++) for (const f of [0.5, 1]) if (bloqueado(p.x + Math.cos(i * 0.5236) * r * f, p.y + Math.sin(i * 0.5236) * r * f)) ok = false;
      if (ok) return r;
    }
    return 0;
  }
  /** Lugar junto da parede, de frente para ela; a `semente` espalha quem trabalha na mesma construcao. */
  function encostar(b, semente, soFrente = false, longe = 0.14) {
    const [l0, p0] = medidas(b), deitada = b.rotacao % 2 === 1, cx = b.x + b.largura / 2, cy = b.y + b.altura / 2; let l = (deitada ? p0 : l0) + longe, p = (deitada ? l0 : p0) + longe;
    const [i, j] = [[0, 1], [-1, 0], [0, -1], [1, 0]][b.rotacao || 0], frente = Math.atan2(i, j);
    for (let k = 0; k < 48; k++) {
      if (k === 24) { l += 0.2; p += 0.2; }   // predio pequeno: a malha so abre um pouco mais longe
      const a = soFrente ? frente + ((semente + k * 0.17) % 1 - 0.5) * 1.5 : (semente + k * 0.19) * 6.283, s = Math.sin(a), c = Math.cos(a), e = Math.min(l / (Math.abs(s) || 1e-6), p / (Math.abs(c) || 1e-6));
      const x = cx + s * e, y = cy + c * e; if (bloqueado(x, y) || !custo[no(x, y)] || k < 40 && hortas.length && naHorta(x, y, 0.06)) continue;
      const lado = l - Math.abs(x - cx) < p - Math.abs(y - cy);
      return { x, y, olha: lado ? { x: cx, y } : { x, y: cy } };
    }
    return null;
  }
  return { atualizar, bloqueado, encostar, livre, mancha, tracar, porta, noMapa, folga, emRiacho: (x, y) => riacho[no(x, y)] === 1, piso: (x, y) => emPassagem(x, y)?.topo ?? 0.04 };
}
