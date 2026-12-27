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
  // cone sem fundo, com poucos triangulos: sao dezenas de milhares de arvores
  const cone = (r, a, y, cor) => {
    const g = new THREE.CylinderGeometry(0, r, a, 7, 1, true), i = g.index.array, bons = [];
    for (let k = 0; k < i.length; k += 6) bons.push(i[k + 3], i[k + 4], i[k + 5]);
    g.setIndex(bons); return peca(g, cor, 0, y + a / 2, 0, y * 9);
  };
  const tubo = (r0, r1, a) => new THREE.CylinderGeometry(r0, r1, a, 4, 1, true);
  const gPinus = juntar([peca(tubo(0.05, 0.08, 0.5), '#8a4f2c', 0, 0.2, 0),
    cone(0.52, 0.95, 0.3, '#2a6a50'), cone(0.41, 0.85, 0.82, '#35805a'), cone(0.27, 0.78, 1.32, '#4c9a5e')]);
  const galho = (a, r) => peca(new THREE.CylinderGeometry(0.012, 0.03, 0.75, 3, 1, true), '#8d857b', Math.sin(a) * 0.17, 1.15, Math.cos(a) * 0.17, a, r);
  const gTronco = juntar([peca(tubo(0.03, 0.06, 1.6), '#d3cdc0', 0, 0.75, 0),
    galho(0, 0.5), galho(2.1, 0.55), galho(4.2, 0.45)]);
  const bola = (r, x, y, z, d) => {
    const g = new THREE.IcosahedronGeometry(r, d); g.setAttribute('normal', new THREE.BufferAttribute(g.attributes.position.array.map((v) => v / r), 3));
    g.scale(1, 1.25, 1); return peca(g, '#ffffff', x, y, z, x * 9);
  };
  const gCopa = juntar([bola(0.42, 0, 1.25, 0, 1), bola(0.3, 0.2, 0.98, 0.12, 0), bola(0.27, -0.17, 1.6, -0.07, 0)]);

  const mPinus = materialNeve({ vertexColors: true }, { neve: 0.8, vento: true });
  const mTronco = materialNeve({ vertexColors: true }, { neve: 0.4, vento: true });
  const mCopa = materialNeve({ vertexColors: true }, { folha: true, neve: 0.7, vento: true });
  const grupo = new THREE.Group(), copas = [], blocos = [], c = new THREE.Color();
  const malha = (g, m, l, esfera) => {
    const i = new THREE.InstancedMesh(g, m, l.length); i.castShadow = i.receiveShadow = true; i.boundingSphere = esfera; grupo.add(i); return i;
  };
  // blocos de 32 celulas: o que esta fora da tela nao e desenhado
  const B = 32, porBloco = (l) => {
    const r = new Map();
    for (const a of l) { const k = ((a.py / B) | 0) * 99 + ((a.px / B) | 0); if (!r.has(k)) r.set(k, []); r.get(k).push(a); }
    return r.values();
  };
  const esfera = (l) => new THREE.Box3().setFromPoints(l.map((a) => new THREE.Vector3(a.px - N / 2, a.h + 1, a.py - N / 2))).expandByScalar(2).getBoundingSphere(new THREE.Sphere());
  for (const l of porBloco(lista.p)) {
    const mp = malha(gPinus, mPinus, l, esfera(l));
    l.forEach((a, i) => mp.setColorAt(i, c.setHSL(0.28 + sorte(a.k, 40) * 0.05, 0.3, 0.78 + sorte(a.k, 41) * 0.2)));
    blocos.push({ l, malhas: [mp] });
  }
  for (const l of porBloco(lista.b)) {
    const e = esfera(l), mt = malha(gTronco, mTronco, l, e), mc = malha(gCopa, mCopa, l, e); copas.push(mc);
    l.forEach((a, i) => mc.setColorAt(i, c.setRGB(0.85 + sorte(a.k, 42) * 0.35, 0.8 + sorte(a.k, 43) * 0.3, 0.8)));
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
      o.position.set(a.px - N / 2, a.h - 0.04, a.py - N / 2); o.rotation.y = a.g; o.scale.setScalar(s || 1e-5); o.updateMatrix();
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
    quadro(dt) {
      for (let i = quedas.length - 1; i >= 0; i--) {
        const q = quedas[i]; q.t += dt;
        const k = Math.min(1, Math.max(0, (q.t - 0.5) / 1.3)); q.corpo.rotation.x = k * k * 1.5 + (q.t < 0.5 ? Math.sin(q.t * 40) * 0.02 : 0);
        if (q.t > 3.2) { q.corpo.visible = false; q.toras.visible = true; }
        if (!q.toras.children.length) { grupo.remove(q.g); quedas.splice(i, 1); }   // as toras so saem dali nas costas de alguem
      }
    },
  };
}
