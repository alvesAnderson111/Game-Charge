// Som do vale. Os continuos (rio, chuva, fogo...) sobem e descem conforme o que
// ha onde a camera olha; os outros tocam no instante em que a coisa acontece.
// Usa os arquivos de som/lista.json; o que faltar la toca uma versao simples,
// feita aqui com ruido e osciladores.
// ganho com o volume no maximo; o ouvido pede curva quadrada, e a musica no meio fica bem baixinha
const MAXIMO = { efeitos: 1.4, musica: 0.36 };
const FORCA = { rio: 0.5, passaros: 0.4, chuva: 0.5, vento: 0.7, fogo: 0.45, noite: 0.3 };
const EVENTO = { trovao: 0.8, martelo: 0.5, machado: 0.5, arvore: 0.7, ovelha: 0.35, vaca: 0.4, tora: 0.45, terra: 0.3, mato: 0.22, soco: 0.3, picareta: 0.45, tear: 0.3, tesoura: 0.25, massa: 0.25, roda: 0.16, galinha: 0.14 };
const grampo = (v) => Math.min(1, Math.max(0, v));

/** ouvir() devolve quanto cada som continuo deve soar agora, de 0 a 1; estacao() diz em que epoca do ano a vila esta. */
export function criarSom(ouvir, estacao) {
  let ctx = null, mestre, mesa, comMusica = false, ruido, ligado = false, lista = {}, relogio = 0;
  const canais = {}, gravados = {};

  function preparar() {
    ctx = new AudioContext(); mestre = ctx.createGain(); mestre.gain.value = 0; mestre.connect(ctx.destination);
    mesa = ctx.createGain(); mesa.gain.value = 0; mesa.connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const f = ctx.sampleRate / 4; for (let i = 0; i < f; i++) d[i] = d[i] * Math.sqrt(i / f) + d[d.length - f + i] * Math.sqrt(1 - i / f);   // emenda sem estalo
    for (const n in FORCA) { const g = ctx.createGain(); g.gain.value = 0; g.connect(mestre); canais[n] = { g, alvo: 0, fonte: null }; }
  }
  const filtro = (tipo, hz, q, para) => { const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = hz; f.Q.value = q; f.connect(para); return f; };
  const chiado = (para, taxa = 1) => { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; s.loopEnd = 3.75; s.playbackRate.value = taxa; s.connect(para); s.start(0, Math.random() * 3); return s; };
  /** Balanca um parametro devagar, para o som nao ficar parado. */
  const balanco = (param, hz, quanto) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = quanto; o.connect(g).connect(param); o.start(); return o; };
  const feitos = {
    rio: (g) => { const a = filtro('bandpass', 520, 0.6, g), b = ctx.createGain(); b.gain.value = 0.25; b.connect(g); const c = filtro('bandpass', 1900, 1.4, b); return [chiado(a, 0.8), chiado(c), balanco(a.frequency, 0.23, 120), balanco(c.frequency, 0.61, 500)]; },
    chuva: (g) => { const b = ctx.createGain(); b.gain.value = 0.35; b.connect(g); return [chiado(filtro('highpass', 1500, 0.3, b))]; },
    vento: (g) => { const a = filtro('bandpass', 320, 2.2, g); return [chiado(a, 0.7), balanco(a.frequency, 0.09, 150), balanco(a.frequency, 0.23, 60)]; },
    fogo: (g) => { const b = ctx.createGain(); b.gain.value = 0.5; b.connect(g); return [chiado(filtro('lowpass', 210, 0.4, b), 0.6)]; },
  };
  const agora = () => ctx.currentTime;
  function nota(para, hz0, hz1, dura, forca, atraso = 0, tipo = 'sine') {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = agora() + atraso; o.type = tipo;
    o.frequency.setValueAtTime(hz0, t); o.frequency.exponentialRampToValueAtTime(hz1, t + dura);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(forca, t + dura * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(para); o.start(t); o.stop(t + dura + 0.02);
  }
  function batida(para, hz, dura, forca, atraso = 0, q = 3) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = agora() + atraso; s.buffer = ruido;
    g.gain.setValueAtTime(forca, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dura); g.connect(para); s.connect(filtro('bandpass', hz, q, g)); s.start(t, Math.random() * 3, dura);
  }
  /** Sons soltos, sorteados a cada passo de um quarto de segundo. */
  const soltos = {
    passaros: (g) => { if (Math.random() > 0.13) return; const b = 2300 + Math.random() * 2200, n = 2 + Math.random() * 5 | 0, sobe = Math.random() < 0.5 ? 1.25 : 0.8; for (let i = 0; i < n; i++) nota(g, b * (1 + Math.random() * 0.1), b * sobe, 0.08, 0.12, i * 0.12); },
    noite: (g) => { if (Math.random() < 0.5) for (let i = 0; i < 3; i++) nota(g, 4300, 4350, 0.03, 0.16, i * 0.045); if (Math.random() < 0.006) { nota(g, 420, 360, 0.35, 0.25); nota(g, 400, 330, 0.8, 0.25, 0.55); } },
    fogo: (g) => { if (Math.random() < 0.6) batida(g, 1500 + Math.random() * 2500, 0.03, 0.5 + Math.random(), Math.random() * 0.2); },
  };
  /** Versao simples dos acontecimentos; bicho sem gravacao fica mudo. */
  const imitar = {
    martelo: (g, a) => { batida(g, 900, 0.08, 2.2, a, 6); batida(g, 320, 0.05, 1.4, a, 2); },
    machado: (g, a) => { batida(g, 420, 0.11, 2.6, a, 3); batida(g, 1700, 0.03, 0.8, a, 1); },
    arvore: (g, a) => { for (let i = 0; i < 6; i++) batida(g, 1200 + Math.random() * 900, 0.04, 0.6, a + i * 0.16 + Math.random() * 0.1); batida(g, 110, 0.7, 5, a + 1.25, 0.8); batida(g, 700, 0.5, 0.7, a + 1.25, 0.5); },
    tora: (g, a) => { batida(g, 260, 0.12, 2.6, a, 2.5); batida(g, 700, 0.05, 1, a + 0.05, 3); batida(g, 230, 0.1, 1.5, a + 0.13, 2.5); },
    terra: (g, a) => { batida(g, 200, 0.09, 2, a, 1.2); batida(g, 1500, 0.06, 0.4, a + 0.02, 0.8); },
    picareta: (g, a) => { batida(g, 2600, 0.05, 1.8, a, 9); batida(g, 700, 0.07, 1.6, a, 3); batida(g, 1400, 0.12, 0.35, a + 0.09, 1); },
    soco: (g, a) => { batida(g, 150, 0.1, 2.4, a, 1.1); batida(g, 800, 0.05, 0.6, a, 0.8); },
    tear: (g, a) => { batida(g, 620, 0.05, 1.6, a, 5); batida(g, 380, 0.07, 1.3, a + 0.11, 4); },
    tesoura: (g, a) => { for (const t of [0, 0.13]) { batida(g, 5200, 0.035, 0.7, a + t, 5); batida(g, 3100, 0.03, 0.4, a + t + 0.03, 4); } },
    massa: (g, a) => { batida(g, 130, 0.11, 2, a, 1); batida(g, 520, 0.05, 0.4, a, 0.7); },
    roda: (g, a) => { batida(g, 210, 0.16, 1.2, a, 5); batida(g, 1500, 0.3, 0.5, a + 0.06, 0.7); },
    galinha: (g, a) => { const b = 520 + Math.random() * 160, n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) nota(g, b, b * 0.72, 0.07, 0.5, a + i * 0.17, 'triangle'); nota(g, b * 0.9, b * 1.5, 0.22, 0.45, a + n * 0.17, 'triangle'); },
    mato: (g, a) => batida(g, 2600, 0.16, 0.7, a, 0.6),
    trovao: (g, a) => {
      const s = ctx.createBufferSource(), v = ctx.createGain(), t = agora() + a; s.buffer = ruido; s.loop = true; s.loopEnd = 3.75; v.connect(g);
      v.gain.setValueAtTime(0.0001, t); for (const [q, f] of [[0.15, 1.6], [0.6, 0.6], [1.1, 1.3], [2.4, 0.5], [6, 0.0001]]) v.gain.exponentialRampToValueAtTime(f, t + q);
      s.connect(filtro('lowpass', 130, 0.5, v)); s.start(t); s.stop(t + 6.1);
    },
  };
  let tocando = 0;
  /** Algo aconteceu agora: `forca` de 0 a 1 pela distancia, `lado` de -1 (esquerda) a 1. */
  function evento(nome, forca = 1, lado = 0, atraso = 0) {
    if (!ligado || ctx.state !== 'running' || forca < 0.03 || tocando > 14 || !(gravados[nome] || imitar[nome])) return false;
    const b = gravados[nome]?.[Math.random() * gravados[nome].length | 0], g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = forca * EVENTO[nome]; p.pan.value = Math.max(-0.8, Math.min(0.8, lado)); g.connect(p).connect(mestre);
    tocando++; const dura = (b?.duration || 6.5) + atraso; setTimeout(() => { tocando--; g.disconnect(); p.disconnect(); }, dura * 1000 + 200);
    if (b) { const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = nome === 'trovao' ? 1 : 0.94 + Math.random() * 0.12; s.connect(g); s.start(agora() + atraso); } else imitar[nome](g, atraso);
    return true;
  }
  /** O pe tocando o chao: [tom, largura, duracao, forca] do atrito e do baque. */
  const CHAO = {
    grama: [[1100, 0.7, 0.07, 0.5], [170, 1, 0.05, 0.9]], pedra: [[2100, 1.6, 0.035, 0.9], [420, 2, 0.04, 0.8]], madeira: [[520, 3, 0.06, 1.3], [210, 3, 0.09, 1.8]],
    neve: [[2600, 0.6, 0.13, 0.55], [900, 0.8, 0.09, 0.4]], agua: [[800, 0.8, 0.14, 1], [1900, 1, 0.09, 0.5]],
  };
  let passos = 0;
  /** peso: 1 para gente; bicho leve fica mais agudo e baixo, bicho pesado mais grave. */
  function passada(chao, peso = 1, forca = 1, lado = 0) {
    if (!ligado || ctx.state !== 'running' || forca < 0.05 || passos > 7) return false;
    const g = ctx.createGain(), p = ctx.createStereoPanner(), tom = (0.9 + Math.random() * 0.2) / Math.sqrt(peso); g.gain.value = forca * 0.3 * Math.min(1.5, Math.sqrt(peso)); p.pan.value = Math.max(-0.8, Math.min(0.8, lado)); g.connect(p).connect(mestre);
    passos++; setTimeout(() => { passos--; }, 90); setTimeout(() => { g.disconnect(); p.disconnect(); }, 400);
    const gravado = gravados[`passo_${chao}`];
    if (gravado) { const s = ctx.createBufferSource(); s.buffer = gravado[Math.random() * gravado.length | 0]; s.playbackRate.value = tom; g.gain.value *= 1.6; s.connect(g); s.start(); return true; }
    for (const [hz, q, dura, v] of CHAO[chao] || CHAO.grama) batida(g, hz * tom, dura, v * (0.8 + Math.random() * 0.4), 0, q);
    return true;
  }
  /** Funde o fim no comeco, para a repeticao nao ter emenda nem o silencio que o MP3 acrescenta. */
  function emendar(b) {
    const n = b.numberOfChannels, d0 = b.getChannelData(0); let i0 = 0, i1 = d0.length - 1;
    while (i0 < i1 && Math.abs(d0[i0]) < 1e-4) i0++; while (i1 > i0 && Math.abs(d0[i1]) < 1e-4) i1--;
    const f = Math.min(Math.floor(b.sampleRate * 0.6), Math.floor((i1 - i0) / 4)), l = i1 - i0 - f, r = ctx.createBuffer(n, l, b.sampleRate);
    for (let c = 0; c < n; c++) { const de = b.getChannelData(c), para = r.getChannelData(c); for (let i = 0; i < l; i++) para[i] = i < f ? de[i0 + i] * Math.sqrt(i / f) + de[i0 + l + i] * Math.sqrt(1 - i / f) : de[i0 + i]; }
    return r;
  }

  async function carregar() {
    try { const r = await fetch('./som/lista.json'); if (r.ok) lista = await r.json(); } catch { /* fica com os sons feitos aqui */ }
    if (comMusica) seguirMusica();
    for (const n in lista) if (n !== 'musica' && n !== 'voltas') for (const arquivo of [lista[n]].flat()) fetch(`./som/${arquivo}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b))
      .then((b) => { if (FORCA[n]) gravados[n] = emendar(b); else (gravados[n] ??= []).push(b); if (canais[n]?.fonte) { canais[n].fonte.forEach((s) => s.stop()); canais[n].fonte = null; } }).catch(() => {});
  }
  function passo() {
    if (ctx.state !== 'running') return;
    const e = ouvir();
    for (const n in canais) {
      const c = canais[n]; c.alvo = grampo(e[n] || 0) * FORCA[n]; c.g.gain.setTargetAtTime(c.alvo, agora(), 0.8);
      if (c.alvo > 0.004 && !c.fonte) {
        if (gravados[n]) { const s = ctx.createBufferSource(); s.buffer = gravados[n]; s.loop = true; s.connect(c.g); s.start(0, Math.random() * gravados[n].duration); c.fonte = [s]; } else if (feitos[n]) c.fonte = feitos[n](c.g);
      }
      if (c.alvo > 0.004 && !gravados[n]) soltos[n]?.(c.g);
      if (c.alvo <= 0.004 && c.fonte && c.g.gain.value < 0.002) { c.fonte.forEach((s) => s.stop()); c.fonte = null; }
    }
  }
  /** Prepara ou descansa a mesa de som; ela so para quando nada mais toca. */
  function acordar(sim) {
    if (sim && !ctx) { preparar(); carregar(); }
    if (!ctx) return false;
    if (sim) ctx.resume(); else setTimeout(() => { if (!ligado && !comMusica) ctx.suspend(); }, 700);
    return true;
  }
  /**
   * Prepara a cancao para repetir sem parar. Ao chegar em `volta` (segundos) ela segue do ponto `para`, no mesmo
   * compasso; durante `funde` segundos o fim some enquanto a volta entra. Com `cauda`, a volta entra inteira por
   * cima das ultimas notas, que acabam de soar.
   */
  function emLoop(b, { volta, para = 0, funde = 1.5, cauda = 0 } = {}) {
    const hz = b.sampleRate, T = Math.floor((cauda || funde) * hz), fim = Math.floor(Math.min(volta ?? Infinity, b.duration - funde) * hz), de = Math.floor(para * hz), r = ctx.createBuffer(b.numberOfChannels, fim + T, hz);
    for (let c = 0; c < b.numberOfChannels; c++) {
      const x = b.getChannelData(c), y = r.getChannelData(c); y.set(x.subarray(0, fim));
      for (let i = 0; i < T; i++) { const k = i / T; y[fim + i] = (x[de + i] || 0) * (cauda ? 1 : k) + (x[fim + i] || 0) * (1 - (cauda ? k * k : k)); }
    }
    const s = ctx.createBufferSource(); s.buffer = r; s.loop = true; s.loopStart = (de + T) / hz; s.loopEnd = (fim + T) / hz; return s;
  }
  let faixa = null, pedida = null, maestro = 0;
  function seguirMusica() {
    const arquivo = lista.musica?.[estacao()]; if (!arquivo || !comMusica || pedida === arquivo) return;
    pedida = arquivo;
    fetch(`./som/${arquivo}`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => {
      if (pedida !== arquivo) return;                       // a estacao virou de novo enquanto a cancao chegava
      const som = emLoop(b, lista.voltas?.[arquivo]), g = ctx.createGain(), velha = faixa; g.gain.value = 0; g.gain.setTargetAtTime(1, agora(), velha ? 2.5 : 0.3); som.connect(g).connect(mesa); som.start();
      // virou a estacao: uma some enquanto a outra entra
      if (velha) { velha.g.gain.setTargetAtTime(0, agora(), 1.5); velha.som.stop(agora() + 8); velha.som.onended = () => velha.g.disconnect(); }
      faixa = { arquivo, som, g };
    }).catch(() => setTimeout(() => { if (pedida === arquivo) pedida = faixa?.arquivo ?? null; }, 15000));
  }
  return {
    /** qual: 'efeitos' ou 'musica'; v de 0 (mudo) a 1. So toca depois de um toque da pessoa, regra dos navegadores. */
    volume(qual, v) {
      const sim = v > 0, ganho = MAXIMO[qual] * v * v;
      if (qual === 'efeitos') {
        ligado = sim; if (!acordar(sim)) return;
        clearInterval(relogio); if (sim) relogio = setInterval(passo, 250);
        mestre.gain.setTargetAtTime(ganho, agora(), 0.1);
      } else {
        comMusica = sim; if (!acordar(sim)) return;
        clearInterval(maestro); if (sim) { seguirMusica(); maestro = setInterval(seguirMusica, 1000); }
        mesa.gain.setTargetAtTime(ganho, agora(), 0.1);
      }
    },
    get faixa() { return faixa && { arquivo: faixa.arquivo, tocando: ctx.state === 'running' && comMusica }; },
    get ganhos() { return ctx && [mestre.gain.value, mesa.gain.value]; },
    evento, passada, emLoop, canais, gravados,
  };
}
