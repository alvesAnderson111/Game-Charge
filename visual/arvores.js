// Mata: pinheiros e betulas instanciados, uma ou duas por celula conforme a madeira.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, juntar, sorte } from './geometria.js';

export function criarArvores(t, terreno) {
  const N = t.largura, pinus = t.tipos.indexOf('floresta_pinheiro');
  const lista = { p: [], b: [] };
  for (let k = 0; k < N * N; k++) {
    const m = t.madeira[k]; if (!m) continue;
    const x = k % N, y = (k / N) | 0, ehPinus = t.tipo[k] === pinus;
    for (let i = 0; i < 2; i++) {
      const limiar = (i === 0 ? 4 : 52) + sorte(k, i * 7 + 1) * 46;   // quanto de madeira a arvore precisa
      if (limiar > 100) continue;
      const px = x + 0.08 + sorte(k, i * 7 + 2) * 0.84, py = y + 0.08 + sorte(k, i * 7 + 3) * 0.84;
      const tipo = sorte(k, i * 7 + 4) < (ehPinus ? 0.86 : 0.14) ? 'p' : 'b';
      lista[tipo].push({ k, limiar, px, py, h: terreno.altura(px, py), g: sorte(k, i * 7 + 5) * 6.3, e: 0.78 + sorte(k, i * 7 + 6) * 0.55 });
    }
  }
  /** Junta triangulos com cor e normal por vertice: [[ponto, cor, normal] x 3, ...]. */
  const malhar = (faces) => {
    const g = new THREE.BufferGeometry(), v = faces.flat(), col = new THREE.Color();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((q) => q[0]), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(v.flatMap((q) => new THREE.Vector3(...q[2]).normalize().toArray()), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(v.flatMap((q) => col.set(q[1]).toArray()), 3)); return g;
  };
  /** Uma saia de ramos: pontas caidas e vaos entre elas; escura junto do tronco, clara na ponta. */
  function saia(raio, topo, queda, n, giro, [dentro, meio, ponta]) {
    const f = [], em = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], para = (a, y) => [Math.cos(a), y, Math.sin(a)];
    for (let i = 0; i < n; i++) {
      const a = giro + i / n * 6.2832, m = 3.1416 / n, r = raio * (0.86 + sorte(i, giro * 50 | 0) * 0.28), y = topo - queda * (0.92 + sorte(i, 9 + giro * 50 | 0) * 0.16);
      const alto = [em(a, 0.02, topo), dentro, para(a, 1.1)], bico = [em(a, r, y), ponta, para(a, 0.75)];
      for (const d of [-1, 1]) { const vao = [em(a + d * m, raio * 0.6, topo - queda * 0.66), meio, para(a + d * m, 0.6)]; f.push(d < 0 ? [alto, bico, vao] : [alto, vao, bico]); }
    }
    return malhar(f);
  }
  const tubo = (r0, r1, a, l = 5) => new THREE.CylinderGeometry(r0, r1, a, l, 1, true);
  const VERDES = [['#17463d', '#22624a', '#35835a'], ['#1b5244', '#297251', '#43965f'], ['#22634b', '#348358', '#5cab66']];
  /** Pinheiro: `n` saias que diminuem ate a ponta. */
  const pinheiro = (n, pontas) => juntar([peca(tubo(0.045, 0.085, 0.6), '#7d4a2e', 0, 0.26, 0), ...Array.from({ length: n }, (_, i) => {
    const k = i / (n - 1); return saia(0.56 - k * 0.4, 0.86 + k * 1.24 + (1 - k) * 0.12, 0.52 - k * 0.16 + (n < 5 ? 0.2 : 0), Math.round(pontas - k * 3), i * 0.73, VERDES[Math.min(2, (k * 3) | 0)]);
  })]);
  const gPinus = pinheiro(6, 9), gPinusLonge = pinheiro(3, 6);
  // betula: casca branca com manchas escuras e galhos que sobem
  const galho = (a, y, l, r) => peca(new THREE.CylinderGeometry(0.008, 0.022, l, 3, 1, true).translate(0, l / 2, 0).rotateX(r).rotateY(a), '#a39a8e', 0, y, 0);
  const casca = (y) => new THREE.CylinderGeometry(0.058 - y * 0.018, 0.062 - y * 0.018, 0.035, 6, 1, true);
  const gTronco = juntar([peca(tubo(0.024, 0.062, 1.55, 6), '#e4ded0', 0, 0.75, 0), ...[0.22, 0.45, 0.62, 0.86].map((y) => peca(casca(y), '#4c463f', 0, y, 0)),
    ...[[0.3, 0.78, 0.6, 0.75], [2.5, 0.9, 0.62, 0.7], [4.4, 1, 0.55, 0.65], [1.4, 1.14, 0.5, 0.55], [3.5, 1.26, 0.45, 0.5], [5.4, 1.36, 0.4, 0.45]].map((g) => galho(...g))]);
  const gTroncoLonge = juntar([peca(tubo(0.024, 0.062, 1.55, 4), '#d3cdc0', 0, 0.75, 0)]);
  /** Tufo de folhas: esfera macia, mais escura embaixo e do lado de dentro da copa. */
  const tufo = (r, x, y, z, d) => {
    const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position.array, f = [], col = new THREE.Color(), ponto = (i) => {
      const n = [p[i] / r, p[i + 1] / r, p[i + 2] / r], q = [p[i] + x, p[i + 1] * 0.86 + y, p[i + 2] + z], luz = 0.6 + 0.24 * (n[1] + 1) / 2 + 0.22 * Math.min(1, Math.max(0, (q[1] - 0.75) / 0.95));
      return [q, col.setRGB(luz, luz, luz * 0.96).clone(), [n[0] + x * 0.8, n[1] + 0.15, n[2] + z * 0.8]];
    };
    for (let i = 0; i < p.length; i += 9) f.push([ponto(i), ponto(i + 3), ponto(i + 6)]); return malhar(f);
  };
  const TUFOS = [[0.36, 0, 1.22, 0], [0.27, 0.27, 1.02, 0.1], [0.26, -0.24, 1.06, 0.16], [0.25, 0.02, 0.98, -0.28], [0.25, 0.14, 1.52, 0.04], [0.21, -0.17, 1.46, -0.1], [0.19, 0.02, 1.1, 0.33]];
  const gCopa = juntar(TUFOS.map((q, i) => tufo(...q, i < 5 && i !== 3 ? 1 : 0))), gCopaLonge = juntar([tufo(0.45, 0, 1.18, 0, 1), tufo(0.28, 0.06, 1.55, 0, 0)]);

  const mPinus = materialNeve({ vertexColors: true }, { neve: 0.72, vento: true, ramos: 1 });
  const mTronco = materialNeve({ vertexColors: true }, { neve: 0.4, vento: true });
  const mCopa = materialNeve({ vertexColors: true }, { folha: true, neve: 0.7, vento: true, ramos: 2 });
  const grupo = new THREE.Group(), copas = [], blocos = [], c = new THREE.Color();
  const malha = (g, m, l, esfera) => {
    const i = new THREE.InstancedMesh(g, m, l.length); i.castShadow = i.receiveShadow = true; i.boundingSphere = esfera; grupo.add(i); return i;
  };
  // blocos pequenos: o que esta fora da tela nao e desenhado
  const B = 16, porBloco = (l) => {
    const r = new Map();
    for (const a of l) { const k = ((a.py / B) | 0) * 99 + ((a.px / B) | 0); if (!r.has(k)) r.set(k, []); r.get(k).push(a); }
    return r.values();
  };
  const esfera = (l) => new THREE.Box3().setFromPoints(l.map((a) => new THREE.Vector3(a.px - N / 2, a.h + 1, a.py - N / 2))).expandByScalar(2).getBoundingSphere(new THREE.Sphere());
  for (const l of porBloco(lista.p)) {
    const mp = malha(gPinus, mPinus, l, esfera(l));
    l.forEach((a, i) => mp.setColorAt(i, c.setRGB(0.9 + sorte(a.k, 40) * 0.35, 0.92 + sorte(a.k, 41) * 0.22, 0.85 + sorte(a.k, 42) * 0.2)));
    blocos.push({ l, malhas: [mp] });
  }
  for (const l of porBloco(lista.b)) {
    const e = esfera(l), mt = malha(gTronco, mTronco, l, e), mc = malha(gCopa, mCopa, l, e); copas.push(mc);
    l.forEach((a, i) => mc.setColorAt(i, c.setRGB(0.92 + sorte(a.k, 42) * 0.36, 0.94 + sorte(a.k, 43) * 0.32, 0.95)));
    blocos.push({ l, malhas: [mt, mc] });
  }

  // tocos de quem foi cortada, e arvores tombando
  const gToco = juntar([peca(new THREE.CylinderGeometry(0.085, 0.11, 0.13, 7), '#7a4a2c', 0, 0.065, 0), peca(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 7), '#e6c08a', 0, 0.135, 0)]);
  const TOCOS = 1500, tocos = new THREE.InstancedMesh(gToco, materialNeve({ vertexColors: true }, { neve: 0.8 }), TOCOS), cortadas = new Set();
  tocos.count = 0; tocos.castShadow = tocos.receiveShadow = true; tocos.frustumCulled = false; grupo.add(tocos);
  const gTora = [0, 1, 2].map((i) => juntar([peca(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 7), '#8a5a35', [0, 0.13, 0.065][i], i === 2 ? 0.17 : 0.06, 0, 0, Math.PI / 2), peca(new THREE.CylinderGeometry(0.045, 0.045, 0.63, 7), '#e6c08a', [0, 0.13, 0.065][i], i === 2 ? 0.17 : 0.06, 0, 0, Math.PI / 2)]));
  const quedas = []; let estreia = true, aoCair = null;
  function tombar(a, pinheiro, s) {
    if (quedas.length >= 40) grupo.remove(quedas.shift().g);
    const g = new THREE.Group(), corpo = new THREE.Group(); g.position.set(a.px - N / 2, a.h, a.py - N / 2); g.rotation.y = a.g; g.scale.setScalar(s);
    for (const m of pinheiro ? [new THREE.Mesh(gPinus, mPinus)] : [new THREE.Mesh(gTronco, mTronco), new THREE.Mesh(gCopa, mCopa)]) { m.castShadow = true; corpo.add(m); }
    const toras = new THREE.Group(); toras.position.z = 0.5; toras.visible = false;
    for (const t3 of gTora) { const m = new THREE.Mesh(t3, mTronco); m.castShadow = true; toras.add(m); }
    g.add(corpo, toras); grupo.add(g); quedas.push({ g, corpo, toras, t: 0, x: a.px + Math.sin(a.g) * 0.5, y: a.py + Math.cos(a.g) * 0.5 }); aoCair?.(g.position);
  }

  const o = new THREE.Object3D(), atual = new Map();
  const porCelula = new Map(); for (const a of [...lista.p, ...lista.b]) { if (!porCelula.has(a.k)) porCelula.set(a.k, []); porCelula.get(a.k).push(a); }
  let bloqueio = new Set();
  function tamanho(a, madeira) {
    if (bloqueio.has(a.k)) return 0;
    const f = (madeira[a.k] - a.limiar) / 14 + 0.45;     // muda nova nasce pequena
    return f <= 0.45 ? 0 : a.e * Math.round(Math.min(1, f) * 20) / 20;
  }
  function escrever(l, malhas, madeira) {
    let mudou = false;
    l.forEach((a, i) => {
      const s = tamanho(a, madeira);
      if (atual.get(a) === s) return;
      const antes = atual.get(a); atual.set(a, s); mudou = true;
      // cortada de uma vez: tomba e deixa o toco. Limpeza para casa ou campo nao deixa nada
      if (!s && !bloqueio.has(a.k) && t.madeira[a.k] > a.limiar) { cortadas.add(a); if (antes > 0.4 && !estreia) tombar(a, malhas.length === 1, antes); } else cortadas.delete(a);
      o.position.set(a.px - N / 2, a.h - 0.04, a.py - N / 2); o.rotation.y = a.g; const gordo = s * (0.88 + sorte(a.k, 44 + (a.limiar | 0)) * 0.3); o.scale.set(gordo || 1e-5, s || 1e-5, gordo || 1e-5); o.updateMatrix();
      for (const m of malhas) m.setMatrixAt(i, o.matrix);
    });
    if (mudou) for (const m of malhas) m.instanceMatrix.needsUpdate = true;
  }
  return {
    grupo,
    quantidade: lista.p.length + lista.b.length,
    estacao(a) { mCopa.color.copy(a.betula); for (const m of copas) m.visible = a.folha > 0.02; },
    atualizar(mundo) {
      bloqueio = new Set();
      for (const l of [mundo.construcoes, mundo.campos]) for (const b of l) for (let y = 0; y < b.altura; y++) for (let x = 0; x < b.largura; x++) bloqueio.add((b.y + y) * N + b.x + x);
      for (const p of mundo.caminhos) bloqueio.add(p.y * N + p.x);
      for (const l of [mundo.jazidas, mundo.ervas]) for (const q of l || []) bloqueio.add((q.y | 0) * N + (q.x | 0));
      const madeira = mundo.madeira || t.madeira;
      for (const b of blocos) escrever(b.l, b.malhas, madeira);
      estreia = false; tocos.count = 0; o.scale.setScalar(1);
      for (const a of cortadas) {
        if (tocos.count >= TOCOS) break;
        o.position.set(a.px - N / 2, a.h - 0.01, a.py - N / 2); o.rotation.y = a.g; o.scale.setScalar(a.e); o.updateMatrix(); tocos.setMatrixAt(tocos.count++, o.matrix);
      }
      tocos.instanceMatrix.needsUpdate = true;
    },
    set aoCair(f) { aoCair = f; },
    /** Arvore em pe mais perto do ponto, a no maximo tres celulas, ou null. */
    perto(x, y) {
      let m = null, dm = 3;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) for (const a of porCelula.get(((y | 0) + j) * N + (x | 0) + i) || []) {
        const d = Math.hypot(a.px - x, a.py - y); if (d < dm && atual.get(a) > 0.4) { dm = d; m = a; }
      }
      return m && { x: m.px, y: m.py };
    },
    /** Tronco ja no chao mais perto do ponto, ou null. */
    caida(x, y, raio) {
      let m = null, dm = raio; for (const q of quedas) { const d = Math.hypot(q.x - x, q.y - y); if (d < dm && q.toras.visible && q.toras.children.length) { dm = d; m = q; } } return m;
    },
    /** Alguem pos uma tora do tronco caido nas costas. */
    recolher(x, y) { const q = this.caida(x, y, 1.6); if (q) q.toras.remove(q.toras.children.at(-1)); return !!q; },
    /** `vao`: celulas visiveis na altura da tela; `centro`: para onde se olha. De longe as arvores usam menos triangulos. */
    quadro(dt, vao = 10, centro = null) {
for (const b of blocos) {
        const q = b.malhas[0].boundingSphere.center, longe = vao > (b.longe ? 30 : 34) || (centro && Math.max(Math.abs(q.x - centro.x), Math.abs(q.z - centro.z)) > vao * 1.1 + 9);
        if (longe === b.longe) continue; b.longe = longe;
        const formas = b.malhas.length === 1 ? [longe ? gPinusLonge : gPinus] : longe ? [gTroncoLonge, gCopaLonge] : [gTronco, gCopa]; b.malhas.forEach((m, k) => { m.geometry = formas[k]; });
      }
      for (let i = quedas.length - 1; i >= 0; i--) {
        const q = quedas[i]; q.t += dt;
        const k = Math.min(1, Math.max(0, (q.t - 0.5) / 1.3)); q.corpo.rotation.x = k * k * 1.5 + (q.t < 0.5 ? Math.sin(q.t * 40) * 0.02 : 0);
        if (q.t > 3.2) { q.corpo.visible = false; q.toras.visible = true; }
        if (!q.toras.children.length) { grupo.remove(q.g); quedas.splice(i, 1); }   // as toras so saem dali nas costas de alguem
      }
    },
  };
}
