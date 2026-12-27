// O que vive da correnteza: pedras no leito, espuma, folhas e galhos a deriva
// e os patos, que nadam contra ela.
import * as THREE from './lib/three.module.js';
import { calcularCorrenteza } from './correnteza.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

const RAPIDEZ = 0.75;   // celulas por segundo onde a velocidade vale 1

/**
 * Prepara o campo da correnteza e a textura que o chao usa.
 * classes: 0 terra, 1 riacho, 2 rio, 3 lago, 4 mar, por celula.
 */
export function criarCorrente({ N, PX, Q, classes, molhado, altura }) {
  const T = Q * Q, classe = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : classes[y * N + x]);
  // nascentes: rio que entra pela borda, lago e cada riacho que desagua
  const entradas = []; let lx = 0, ly = 0, ln = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = classe(x, y), borda = x === 0 || y === 0 || x === N - 1 || y === N - 1;
    if (c === 3) { lx += x; ly += y; ln++; }
    if (c === 2 && borda && !entradas.some((e) => Math.hypot(e.x / PX - x, e.y / PX - y) < 5)) entradas.push({ x: (x + 0.5) * PX, y: (y + 0.5) * PX, vazao: 1 });
    if (c === 1) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      if (classe(x + i, y + j) !== 2 || entradas.some((e) => Math.hypot(e.x / PX - x - i, e.y / PX - y - j) < 4)) continue;
      entradas.push({ x: (x + i + 0.5) * PX, y: (y + j + 0.5) * PX, vazao: 0.12 });
    }
  }
  if (ln) entradas.push({ x: (lx / ln + 0.5) * PX, y: (ly / ln + 0.5) * PX, vazao: 0.7, raio: Math.sqrt(ln / Math.PI) * 0.8 * PX });

  // pedras no leito do rio; a agua as contorna
  const pedras = [];
  for (let k = 0; k < N * N && pedras.length < 40; k++) {
    if (classes[k] !== 2 || sorte(k, 90) > 0.2) continue;
    const p = { x: (k % N + 0.5 + (sorte(k, 91) - 0.5) * 0.7) * PX, y: (((k / N) | 0) + 0.5 + (sorte(k, 92) - 0.5) * 0.7) * PX, r: 0.75 + sorte(k, 93) * 0.6 };
    if (molhado[(p.y | 0) * Q + (p.x | 0)] && !pedras.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 2.4 * PX)) pedras.push(p);
  }
  const { vx, vy, margem } = calcularCorrenteza({ molhado, Q, PX, entradas, pedras, ehMar: (x, y) => classe(x, y) === 4 });

  // quanto mais o leito desce, mais depressa e mais branca a agua
  const forca = new Float32Array(T), fonte = new Float32Array(T);
  for (let k = 0; k < T; k++) {
    const v = Math.hypot(vx[k], vy[k]); if (v < 0.02) continue;
    const x = (k % Q + 0.5) / PX, y = (((k / Q) | 0) + 0.5) / PX, dx = vx[k] / v * 1.5, dy = vy[k] / v * 1.5;
    const queda = Math.min(1, Math.max(0, (altura(x - dx, y - dy) - altura(x + dx, y + dy)) / 3 * 14 - 0.12));
    const g = 1 + queda * 0.7, m = Math.min(1, 1.7 / (v * g)); vx[k] *= g * m; vy[k] *= g * m; forca[k] = v * g * m; fonte[k] = queda * 0.45;
  }
  // a espuma nasce nas pedras e corredeiras e desce com a agua, sumindo aos poucos
  for (const p of pedras) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const k = ((p.y | 0) + j) * Q + (p.x | 0) + i; if (k >= 0 && k < T && Math.hypot(i, j) < p.r + 1) fonte[k] = 1;
  }
  const espuma = new Float32Array(T);
  for (let k = 0; k < T; k++) {
    if (forca[k] < 0.05) continue;
    let x = k % Q + 0.5, y = ((k / Q) | 0) + 0.5, m = fonte[k];
    for (let i = 1; i < 14; i++) {
      const q = (y | 0) * Q + (x | 0), f = forca[q]; if (!(f > 0.05)) { m = Math.max(m, fonte[q] === 1 ? 1 - i / 14 : 0); break; }
      x -= vx[q] / f * 0.8; y -= vy[q] / f * 0.8; if (x < 0 || y < 0 || x >= Q || y >= Q) break;
      m = Math.max(m, fonte[(y | 0) * Q + (x | 0)] * (1 - i / 14));
    }
    espuma[k] = m;
  }
  // a textura avanca um pouco sobre a margem, para nao parar de repente nela
  const d = new Uint8Array(T * 4), byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let k = 0; k < T; k++) {
    let q = k;
    if (forca[k] < 0.02) for (const v of [1, -1, Q, -Q, Q + 1, Q - 1, -Q + 1, -Q - 1, 2, -2, 2 * Q, -2 * Q]) if (forca[k + v] > 0.02) { q = k + v; break; }
    d[k * 4] = byte(vx[q] / 4 + 0.5); d[k * 4 + 1] = byte(vy[q] / 4 + 0.5); d[k * 4 + 2] = byte(margem[k] / 4); d[k * 4 + 3] = byte(espuma[q]);
  }
  const textura = new THREE.DataTexture(d, Q, Q); textura.magFilter = textura.minFilter = THREE.LinearFilter; textura.needsUpdate = true;

  /** Velocidade da agua num ponto, em celulas por segundo. */
  const em = (x, y) => { const k = Math.min(Q - 1, Math.max(0, (y * PX) | 0)) * Q + Math.min(Q - 1, Math.max(0, (x * PX) | 0)); return { x: vx[k] * RAPIDEZ, y: vy[k] * RAPIDEZ, margem: margem[k] }; };
  return { textura, em, pedras: pedras.map((p) => ({ x: p.x / PX, y: p.y / PX, r: p.r / PX })), nascentes: entradas.filter((e) => !e.raio).map((e) => ({ x: e.x / PX, y: e.y / PX, vazao: e.vazao })) };
}

export function criarRio(terreno) {
  const N = terreno.N, { corrente } = terreno, grupo = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color();
  const malha = (g, n, neve = 0) => { const m = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; grupo.add(m); return m; };
  const lisa = (r, cor, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, 0.75, 1); return peca(g, cor, x, y, z, r * 50); };
  const rochas = malha(juntar([lisa(1, '#8b9488', 0, 0.12, 0), lisa(0.55, '#a5ab98', 0.35, 0.45, 0.2)]), 40, 0.8);

  // a deriva: folha, galho e tora curta
  const DERIVA = 70, folhas = malha(juntar([caixa(0.09, 0.012, 0.06, '#ffffff')]), DERIVA), galhos = malha(juntar([caixa(0.26, 0.03, 0.035, '#7a5236'), caixa(0.1, 0.025, 0.025, '#8d6a48', 0.05, 0.01, 0.05, 0.7)]), DERIVA);
  const boias = Array.from({ length: DERIVA }, (_, i) => ({ i, galho: i % 5 === 0, vida: 0 }));
  const lugares = [];   // agua corrente, onde uma folha pode cair
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = corrente.em(x + 0.5, y + 0.5); if (Math.hypot(v.x, v.y) > 0.12 && v.margem > 0.2) lugares.push([x + 0.5, y + 0.5]); }

  const PATO = ['#8a6a48', '#6f5a44', '#e9e4d4'];
  const patos = malha(juntar([caixa(0.13, 0.08, 0.22, '#ffffff', 0, 0, 0), caixa(0.09, 0.05, 0.08, '#ffffff', 0, 0.06, -0.12), caixa(0.07, 0.1, 0.07, '#ffffff', 0, 0.07, 0.1), caixa(0.085, 0.075, 0.09, '#2f7a55', 0, 0.15, 0.115), caixa(0.05, 0.025, 0.06, '#f0a63c', 0, 0.165, 0.185), caixa(0.02, 0.02, 0.02, '#141414', -0.045, 0.19, 0.13), caixa(0.02, 0.02, 0.02, '#141414', 0.045, 0.19, 0.13)]), 14);
  const calmos = lugares.filter(([x, y]) => { const v = corrente.em(x, y); return Math.hypot(v.x, v.y) < 0.4 && v.margem > 0.6; });
  const bandos = Array.from({ length: 4 }, (_, b) => calmos[Math.floor(sorte(b, 95) * calmos.length)]).filter(Boolean);
  const aves = bandos.flatMap((l, b) => Array.from({ length: 3 + b % 2 }, (_, i) => ({ casa: l, x: l[0] + i * 0.25, y: l[1] + (i % 2) * 0.2, giro: i, alvo: null, s: sorte(b * 9 + i, 96), filhote: i === 3 })));

  let pontes = '';
  return {
    grupo,
    atualizar(mundo) {
      const p = mundo.construcoes.filter((b) => b.tipo === 'ponte' || b.tipo === 'pier'), nova = p.map((b) => b.id).join(); if (nova === pontes && rochas.count) return; pontes = nova;
      rochas.count = 0;
      for (const q of corrente.pedras) {
        if (p.some((b) => q.x > b.x - 0.4 && q.x < b.x + b.largura + 0.4 && q.y > b.y - 0.4 && q.y < b.y + b.altura + 0.4)) continue;   // a ponte passa por cima
        o.position.set(q.x - N / 2, terreno.altura(q.x, q.y) - 0.02, q.y - N / 2); o.rotation.set(0, q.x * 7, 0); o.scale.setScalar(q.r * 1.05); o.updateMatrix(); rochas.setMatrixAt(rochas.count++, o.matrix);
      }
      rochas.instanceMatrix.needsUpdate = true;
    },
    quadro(dt, tempo, ano, cheia, noite) {
      folhas.count = galhos.count = 0;
      const outono = ano.folha < 0.95 && ano.folha > 0.03, quantas = outono ? DERIVA : 26;
      for (const b of boias) {
        if (b.i >= quantas) continue;
        if ((b.vida -= dt) <= 0) {
          const [x, y] = lugares[Math.floor(Math.random() * lugares.length)]; b.x = x; b.y = y; b.vx = b.vy = 0; b.giro = Math.random() * 6.3; b.vida = b.dura = 25 + Math.random() * 40;
        }
        // a agua arrasta; o corpo demora um pouco a pegar a velocidade dela
        const v = corrente.em(b.x, b.y), k = 1 - Math.exp(-dt * (b.galho ? 1.5 : 4)), r = 1 + cheia * 0.6;
        b.vx += (v.x * r - b.vx) * k; b.vy += (v.y * r - b.vy) * k;
        const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, la = terreno.molhado(nx, ny).agua && corrente.em(nx, ny).margem > 0.08;
        if (nx < 0.2 || ny < 0.2 || nx > N - 0.2 || ny > N - 0.2) { b.vida = 0; continue; }
        if (la) { b.x = nx; b.y = ny; } else { b.vx *= -0.3; b.vy *= -0.3; b.giro += dt * 2; }   // bate na margem e gira
        const g = Math.atan2(b.vx, b.vy) + 1.57; b.giro += Math.sin(g - b.giro) * dt * 0.8 + Math.sin(tempo * 0.7 + b.i) * dt * 0.3;
        o.position.set(b.x - N / 2, terreno.altura(b.x, b.y) + 0.02 + Math.sin(tempo * 2 + b.i) * 0.008, b.y - N / 2);
        o.rotation.set(Math.sin(tempo * 1.7 + b.i) * 0.08, b.giro, 0); o.scale.setScalar(Math.min(1, b.vida, (b.dura - b.vida) * 2) * 1.15 + 1e-4); o.updateMatrix();
        const m = b.galho ? galhos : folhas; m.setColorAt(m.count, b.galho ? c.set('#ffffff') : c.copy(ano.betula).offsetHSL((b.i % 7 - 3) * 0.008, 0, 0)); m.setMatrixAt(m.count++, o.matrix);
      }
      patos.count = 0;
      const gelo = ano.neve < 0;   // no inverno os patos vao embora
      if (!gelo) for (const a of aves) {
        const v = corrente.em(a.x, a.y);
        if (!a.alvo || Math.hypot(a.alvo[0] - a.x, a.alvo[1] - a.y) < 0.2 || (a.prazo -= dt) < 0) { const g = Math.random() * 6.3, r = Math.random() * 2.2; a.alvo = [a.casa[0] + Math.cos(g) * r, a.casa[1] + Math.sin(g) * r]; a.prazo = 4 + Math.random() * 8; }
        const dx = a.alvo[0] - a.x, dy = a.alvo[1] - a.y, d = Math.hypot(dx, dy) || 1, nado = noite > 0.7 ? 0.05 : 0.32;
        const nx = a.x + (dx / d * nado + v.x * 0.35) * dt, ny = a.y + (dy / d * nado + v.y * 0.35) * dt;
        if (terreno.molhado(nx, ny).agua && corrente.em(nx, ny).margem > 0.2) { a.x = nx; a.y = ny; } else a.alvo = [...a.casa];
        const g = Math.atan2(dx, dy); a.giro += Math.atan2(Math.sin(g - a.giro), Math.cos(g - a.giro)) * Math.min(1, dt * 2);
        o.position.set(a.x - N / 2, terreno.altura(a.x, a.y) + 0.005 + Math.sin(tempo * 2.3 + a.s * 9) * 0.01, a.y - N / 2);
        o.rotation.set(Math.sin(tempo * 0.5 + a.s * 40) > 0.96 ? 0.9 : 0, a.giro, 0, 'YXZ'); o.scale.setScalar(a.filhote ? 0.7 : 1.1); o.updateMatrix(); o.rotation.order = 'XYZ';
        patos.setColorAt(patos.count, c.set(PATO[Math.floor(a.s * 3)])); patos.setMatrixAt(patos.count++, o.matrix);
      }
      for (const m of [folhas, galhos, patos]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    },
    boias, aves,
  };
}
