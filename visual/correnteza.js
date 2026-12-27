// A correnteza: a agua entra pelas nascentes, escoa ate o fiorde e contorna
// margens e pedras. A vazao se conserva, entao corre mais onde o leito aperta.
//
// Resolve o potencial da vazao (laplaciano = -fonte) so onde ha agua, com as
// margens fechadas e o mar aberto como saida. A velocidade e o declive dele.

const TERRA = -2, MAR = -1;   // em `dono`; de zero para cima, o numero da casa de agua

/** Gradiente conjugado nas casas de agua de `lista` (indices em malha n x n). */
function resolver(lista, dono, n, fonte, x, voltas) {
  const m = lista.length, viz = new Int32Array(m * 4).fill(-1), diag = new Float32Array(m);
  for (let i = 0; i < m; i++) [1, -1, n, -n].forEach((d, j) => {
    const v = dono[lista[i] + d]; if (v === TERRA) return;   // margem fechada: nada passa
    diag[i]++; viz[i * 4 + j] = v;                           // o mar conta com potencial zero
  });
  const vezes = (a, r) => {
    for (let i = 0, j = 0; i < m; i++, j += 4) {
      let s = diag[i] * a[i];
      if (viz[j] >= 0) s -= a[viz[j]]; if (viz[j + 1] >= 0) s -= a[viz[j + 1]];
      if (viz[j + 2] >= 0) s -= a[viz[j + 2]]; if (viz[j + 3] >= 0) s -= a[viz[j + 3]];
      r[i] = s;
    }
  };
  const r = new Float64Array(m), p = new Float64Array(m), Ap = new Float64Array(m); let rr = 0, meta = 0;
  vezes(x, Ap);
  for (let i = 0; i < m; i++) { r[i] = fonte[i] - Ap[i]; p[i] = r[i] / diag[i]; rr += r[i] * p[i]; meta += fonte[i] * fonte[i]; }
  meta *= 1e-7;
  for (let v = 0; v < voltas && rr > meta; v++) {
    vezes(p, Ap); let pa = 0; for (let i = 0; i < m; i++) pa += p[i] * Ap[i];
    const a = rr / (pa || 1); let novo = 0;
    for (let i = 0; i < m; i++) { x[i] += a * p[i]; r[i] -= a * Ap[i]; novo += r[i] * r[i] / diag[i]; }
    const b = novo / rr; rr = novo; for (let i = 0; i < m; i++) p[i] = r[i] / diag[i] + b * p[i];
  }
  return x;
}

/**
 * molhado: Uint8Array Q x Q, 1 onde ha agua. ehMar(x, y): se a celula e do fiorde. entradas: [{x, y, vazao, raio}] em casas da malha.
 * Devolve {vx, vy, margem}: velocidade (1 = rio comum) e distancia ate a margem, em celulas.
 */
export function calcularCorrenteza({ molhado, Q, PX, entradas, pedras, ehMar }) {
  const T = Q * Q, dist = new Float32Array(T), agua = Uint8Array.from(molhado);
  for (const p of pedras) for (let y = Math.floor(p.y - p.r); y <= p.y + p.r; y++) for (let x = Math.floor(p.x - p.r); x <= p.x + p.r; x++) if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < p.r) agua[y * Q + x] = 0;
  // distancia ate a margem (sem contar as pedras), em duas passadas
  for (let k = 0; k < T; k++) dist[k] = molhado[k] ? 1e4 : 0;
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) { const k = y * Q + x; if (x) dist[k] = Math.min(dist[k], dist[k - 1] + 1); if (y) { dist[k] = Math.min(dist[k], dist[k - Q] + 1); if (x) dist[k] = Math.min(dist[k], dist[k - Q - 1] + 1.414); if (x < Q - 1) dist[k] = Math.min(dist[k], dist[k - Q + 1] + 1.414); } }
  for (let y = Q - 1; y >= 0; y--) for (let x = Q - 1; x >= 0; x--) { const k = y * Q + x; if (x < Q - 1) dist[k] = Math.min(dist[k], dist[k + 1] + 1); if (y < Q - 1) { dist[k] = Math.min(dist[k], dist[k + Q] + 1); if (x) dist[k] = Math.min(dist[k], dist[k + Q - 1] + 1.414); if (x < Q - 1) dist[k] = Math.min(dist[k], dist[k + Q + 1] + 1.414); } }

  /** Monta a malha com casas de `f` pixels, resolve e devolve o potencial por casa. */
  function nivel(f, chute, voltas) {
    const n = Q / f, dono = new Int32Array(n * n).fill(TERRA), lista = [], cheia = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0, d = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const k = (y * f + j) * Q + x * f + i; s += agua[k]; d = Math.max(d, dist[k]); }
      if (s * 2 >= f * f) cheia[y * n + x] = d > 4 * PX && ehMar((x * f) / PX | 0, (y * f) / PX | 0) ? 2 : 1;   // 2: mar aberto
    }
    // so entra quem tem saida para o mar
    const fila = []; for (let k = 0; k < n * n; k++) if (cheia[k] === 2) { dono[k] = MAR; fila.push(k); }
    while (fila.length) { const k = fila.pop(), x = k % n; for (const [d, ok] of [[1, x < n - 1], [-1, x > 0], [n, k + n < n * n], [-n, k >= n]]) { const v = k + d; if (ok && cheia[v] === 1 && dono[v] === TERRA) { dono[v] = lista.length; lista.push(v); fila.push(v); } } }
    const m = lista.length, fonte = new Float64Array(m), x0 = new Float64Array(m);
    for (const e of entradas) {
      const alvo = [], r = Math.max(1, (e.raio ? e.raio * 0.6 : 2.6) / f);
      for (let i = 0; i < m; i++) if (Math.hypot(lista[i] % n - e.x / f, ((lista[i] / n) | 0) - e.y / f) <= r + 0.5) alvo.push(i);
      for (const i of alvo) fonte[i] += e.vazao / alvo.length;
    }
    if (chute) for (let i = 0; i < m; i++) x0[i] = chute(lista[i] % n, (lista[i] / n) | 0);
    // moldura de terra em volta: a borda do mapa e fechada
    const seguro = new Int32Array((n + 2) * (n + 2)).fill(TERRA), listaS = lista.map((k) => (((k / n) | 0) + 1) * (n + 2) + k % n + 1);
    for (let k = 0; k < n * n; k++) seguro[(((k / n) | 0) + 1) * (n + 2) + k % n + 1] = dono[k];
    const x = resolver(listaS, seguro, n + 2, fonte, x0, voltas), phi = new Float32Array(n * n);
    lista.forEach((k, i) => { phi[k] = x[i]; });
    return { n, dono, phi };
  }
  const grosso = nivel(2, null, 1500);
  const fino = nivel(1, (x, y) => {
    const i = x >> 1, j = y >> 1, n = grosso.n, k = j * n + i; if (grosso.dono[k] !== TERRA) return grosso.phi[k];
    let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const u = i + a, w = j + b; if (u >= 0 && w >= 0 && u < n && w < n && grosso.dono[w * n + u] !== TERRA) { s += grosso.phi[w * n + u]; c++; } }
    return c ? s / c : 0;
  }, 160);

  const vx = new Float32Array(T), vy = new Float32Array(T), { dono, phi } = fino, ESC = 1.15 * PX;
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    const k = y * Q + x; if (dono[k] === TERRA) continue;
    const g = (v, ok) => (ok && dono[v] !== TERRA ? phi[k] - phi[v] : 0);
    const atrito = 0.45 + 0.55 * Math.min(1, dist[k] / (0.5 * PX));   // junto da margem a agua se arrasta
    vx[k] = (g(k + 1, x < Q - 1) - g(k - 1, x > 0)) / 2 * ESC * atrito; vy[k] = (g(k + Q, y < Q - 1) - g(k - Q, y > 0)) / 2 * ESC * atrito;
  }
  for (let k = 0; k < T; k++) dist[k] /= PX;
  return { vx, vy, margem: dist };
}
