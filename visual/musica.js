// A musica de fundo: uma cancao em re dorico, no jeito das dancas medievais,
// escrita para esta vila e tocada aqui mesmo por alaude, flauta e bordao.
// Cada par e [nota, colcheias]; nota 0 e pausa. O compasso tem seis colcheias.
const A = [[62, 2], [64, 1], [65, 2], [67, 1], [69, 3], [67, 2], [65, 1], [64, 2], [65, 1], [67, 2], [64, 1], [62, 3], [57, 3],
  [62, 2], [64, 1], [65, 2], [67, 1], [69, 2], [71, 1], [72, 3], [71, 1], [69, 1], [67, 1], [65, 2], [64, 1], [62, 6]];
const B = [[69, 2], [72, 1], [74, 3], [72, 1], [71, 1], [69, 1], [71, 3], [67, 2], [71, 1], [72, 2], [71, 1], [69, 6],
  [69, 2], [67, 1], [65, 2], [67, 1], [64, 2], [65, 1], [67, 3], [65, 1], [64, 1], [62, 1], [60, 2], [64, 1], [62, 6]];
const C = [[57, 3], [60, 3], [62, 4], [64, 2], [65, 3], [64, 3], [62, 2], [60, 1], [57, 3], [60, 3], [62, 3], [64, 2], [65, 1], [64, 3], [60, 2], [59, 1], [57, 2], [60, 1], [62, 6]];
// baixo de cada compasso: fundamental e quinta
const BAIXO = { A: [50, 50, 48, 50, 50, 53, 55, 50], B: [50, 55, 48, 57, 53, 48, 57, 50], C: [57, 50, 53, 50, 48, 57, 57, 50] };
const PARTES = { A, B, C }, ORDEM = [['A', 'alaude'], ['A', 'ambos'], ['B', 'alaude'], ['A', 'ambos'], ['C', 'flauta'], ['B', 'ambos'], ['A', 'alaude']];
const COLCHEIA = 0.31, hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function criarMusica(ctx, saida) {
  const cordas = new Map();
  let parte = 0, proxima = 0, vivo = false, relogio = 0;
  /** Corda dedilhada (Karplus-Strong): um sopro de ruido que gira e vai amaciando. */
  function corda(n) {
    if (cordas.has(n)) return cordas.get(n);
    const sr = ctx.sampleRate, dura = 2.4, P = sr / hz(n) + 0.5, L = Math.floor(P), b = ctx.createBuffer(1, sr * dura, sr), d = b.getChannelData(0);
    let antes = 0; for (let i = 0; i < L; i++) { antes = antes * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = antes; }
    const f = P - L; for (let i = L + 1; i < d.length; i++) d[i] = 0.4975 * ((1 - f) * (d[i - L] + d[i - L + 1]) + f * (d[i - L - 1] + d[i - L]));
    for (let i = 0; i < d.length; i++) d[i] *= Math.min(1, (d.length - i) / (sr * 0.4));
    cordas.set(n, b); return b;
  }
  function dedilhar(n, t, forca) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = corda(n); g.gain.value = forca; s.connect(g).connect(saida); s.start(t); }
  function soprar(n, t, dura, forca) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), v = ctx.createOscillator(), gv = ctx.createGain();
    o.frequency.value = hz(n); o2.frequency.value = hz(n) * 2; g2.gain.value = 0.13; v.frequency.value = 4.6; gv.gain.setValueAtTime(0, t); gv.gain.linearRampToValueAtTime(hz(n) * 0.006, t + Math.min(0.5, dura));
    v.connect(gv); gv.connect(o.frequency); o.connect(g); o2.connect(g2).connect(g); g.connect(saida);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(forca, t + 0.07); g.gain.setValueAtTime(forca * 0.85, t + Math.max(0.08, dura - 0.09)); g.gain.linearRampToValueAtTime(0, t + dura);
    for (const x of [o, o2, v]) { x.start(t); x.stop(t + dura + 0.02); }
  }
  function tocarParte([nome, voz], t0) {
    let t = t0; const jeito = () => (Math.random() - 0.5) * 0.018;   // ninguem toca como relogio
    for (const [n, c] of PARTES[nome]) {
      const d = c * COLCHEIA;
      if (n && voz !== 'flauta') dedilhar(n, t + 0.02 + jeito(), 0.75 + Math.random() * 0.2);
      if (n && voz !== 'alaude') soprar(n + 12, t + 0.02, d * 0.94, voz === 'flauta' ? 0.2 : 0.09);
      t += d;
    }
    BAIXO[nome].forEach((n, i) => {
      const c = t0 + i * 6 * COLCHEIA; dedilhar(n - 12, c + 0.02, 0.8); dedilhar(n - 5, c + 3 * COLCHEIA + 0.02 + jeito(), 0.4); dedilhar(n, c + 5 * COLCHEIA + 0.02 + jeito(), 0.3);
      if (voz === 'flauta') soprar(50, c, 6 * COLCHEIA, 0.05);
    });
    return t;
  }
  function passo() {
    if (ctx.state !== 'running') return;
    if (proxima < ctx.currentTime) proxima = ctx.currentTime + 0.15;
    if (proxima - ctx.currentTime > 1.5) return;
    proxima = tocarParte(ORDEM[parte], proxima);
    if (++parte === ORDEM.length) { parte = 0; proxima += 18 + Math.random() * 20; }   // descansa antes de recomecar
  }
  return {
    tocar() { if (vivo) return; vivo = true; passo(); relogio = setInterval(passo, 400); },
    parar() { vivo = false; clearInterval(relogio); },
    segundos: ORDEM.length * 48 * COLCHEIA,
  };
}
