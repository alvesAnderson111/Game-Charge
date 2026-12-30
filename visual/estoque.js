// O que a vila guarda fica a vista: toras empilhadas, sacos, lenha ao lado das casas, baldes e o
// material de cada obra. O tamanho de cada pilha vem do mundo; o que alguem larga aparece na hora.
import * as THREE from './lib/three.module.js';
import * as logica from '../logica/index.js';
import { materialNeve } from './neve.js';
import { varianteDaCasa } from './quintal.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

const MAX = { tora: 2600, acha: 4200, saco: 700, cesto: 500, tabua: 900, lingote: 200, bloco: 900, balde: 900, farinha: 60, pao: 40, la: 60, pano: 60, defumado: 60 };
const tora = (r, l) => juntar([peca(new THREE.CylinderGeometry(r, r, l, 7), '#8a5a35', 0, r, 0, 0, Math.PI / 2), peca(new THREE.CylinderGeometry(r * 0.74, r * 0.74, l + 0.012, 7), '#e6c08a', 0, r, 0, 0, Math.PI / 2)]);
const FORMAS = {
  tora: () => tora(0.055, 0.62), acha: () => tora(0.036, 0.2),
  saco: () => juntar([peca(new THREE.CylinderGeometry(0.075, 0.1, 0.17, 7), '#d9c08a', 0, 0.085, 0), peca(new THREE.CylinderGeometry(0.05, 0.03, 0.05, 6), '#c7a868', 0, 0.19, 0), caixa(0.075, 0.015, 0.075, '#8a4a26', 0, 0.16, 0)]),
  cesto: () => juntar([peca(new THREE.CylinderGeometry(0.1, 0.075, 0.11, 8), '#b07a42', 0, 0.055, 0), ...[0, 1, 2, 3, 4].map((i) => caixa(0.06, 0.05, 0.06, ['#d8433f', '#f2c94e', '#86b83a', '#e08f2f', '#d8433f'][i], i < 4 ? Math.cos(i * 1.57) * 0.045 : 0, 0.095, i < 4 ? Math.sin(i * 1.57) * 0.045 : 0))]),
  tabua: () => caixa(0.6, 0.035, 0.085, '#e0b06a'),
  bloco: () => juntar([caixa(0.17, 0.11, 0.13, '#98a19a'), caixa(0.12, 0.012, 0.09, '#b4baa8', 0, 0.11, 0)]),
  lingote: () => juntar([caixa(0.2, 0.05, 0.09, '#6d7a86'), caixa(0.15, 0.02, 0.06, '#94a1ac', 0, 0.05, 0)]),
  balde: () => juntar([peca(new THREE.CylinderGeometry(0.07, 0.055, 0.12, 8), '#b07a42', 0, 0.06, 0), peca(new THREE.CylinderGeometry(0.074, 0.074, 0.02, 8), '#5a5f66', 0, 0.09, 0), peca(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 8), '#5fb7c4', 0, 0.118, 0)]),
  farinha: () => juntar([peca(new THREE.CylinderGeometry(0.07, 0.092, 0.16, 7), '#f4eeda', 0, 0.08, 0), peca(new THREE.CylinderGeometry(0.045, 0.028, 0.045, 6), '#e2d8bd', 0, 0.18, 0), caixa(0.07, 0.014, 0.07, '#3f6fc4', 0, 0.152, 0)]),
  pao: () => juntar([peca(new THREE.CylinderGeometry(0.1, 0.08, 0.09, 8), '#b07a42', 0, 0.045, 0), ...[0, 1, 2, 3].map((i) => peca(new THREE.SphereGeometry(0.045, 6, 4).scale(1.25, 0.8, 1), i % 2 ? '#c98238' : '#dba052', i < 3 ? Math.cos(i * 2.1) * 0.045 : 0, i < 3 ? 0.1 : 0.14, i < 3 ? Math.sin(i * 2.1) * 0.045 : 0, i))]),
  la: () => juntar([[0, 0.07, 0, 0.085], [0.06, 0.06, 0.03, 0.06], [-0.05, 0.06, 0.04, 0.062], [0.01, 0.12, -0.02, 0.055]].map(([x, y, z, r], i) => peca(new THREE.DodecahedronGeometry(r, 0), i % 2 ? '#e2d8c0' : '#f7f1e0', x, y, z, i))),
  // pendurado pelo rabo; a origem e a vara do varal
  defumado: () => juntar([caixa(0.008, 0.05, 0.008, '#e6d3a8', 0, -0.05, 0), caixa(0.05, 0.04, 0.012, '#8a5a35', 0, -0.09, 0), peca(new THREE.SphereGeometry(0.04, 7, 5).scale(0.8, 1.9, 0.5), '#c98a4b', 0, -0.155, 0), caixa(0.012, 0.09, 0.022, '#e6b070', 0, -0.2, 0.012), caixa(0.03, 0.035, 0.026, '#8f5a38', 0, -0.24, 0)]),
  pano: () => juntar([caixa(0.2, 0.04, 0.14, '#ffffff'), caixa(0.204, 0.012, 0.03, '#f4eeda', 0, 0.015, 0.03)]),
};
/** Lugar de cada peca na pilha, no chao da pilha: [x, y, z, giro]. */
const MONTE = {
  // fileiras de 5, 4 e 3 toras; quando enche, comeca outra pilha ao lado
  tora: (i) => { const p = (i / 12) | 0, q = i % 12, f = q < 5 ? 0 : q < 9 ? 1 : 2, n = q - [0, 5, 9][f]; return [(p % 2) * 0.72, f * 0.093, ((p / 2) | 0) * 0.66 + (n + f * 0.5) * 0.112, 0]; },
  acha: (i) => { const f = (i / 6) | 0, n = i % 6; return [0, f * 0.062, (n + (f % 2) * 0.5) * 0.074, 0]; },
  saco: (i) => { const f = i < 12 ? 0 : 1, n = f ? i - 12 : i, c = f ? 3 : 4; return [(n % c + f * 0.5) * 0.2, f * 0.17, ((n / c) | 0) * 0.2 + f * 0.1, sorte(i, 4) * 6]; },
  cesto: (i) => [(i % 4) * 0.23, 0, ((i / 4) | 0) * 0.23, sorte(i, 5) * 6],
  tabua: (i) => [((i / 3) | 0) % 2 * 0.03, ((i / 3) | 0) * 0.04, (i % 3) * 0.1, (sorte(i, 6) - 0.5) * 0.08],
  bloco: (i) => { const f = (i / 15) | 0, n = i % 15; return [(n % 5) * 0.19 + (f % 2) * 0.05, f * 0.115, ((n / 5) | 0) * 0.15 + (f % 2) * 0.03, (sorte(i, 9) - 0.5) * 0.16]; },
  lingote: (i) => [((i / 3) | 0) * 0.02, ((i / 3) | 0) * 0.06, (i % 3) * 0.11, 0],
  balde: (i) => [0, 0, i * 0.17, sorte(i, 7) * 6],
  farinha: (i) => { const f = i < 6 ? 0 : 1, n = f ? i - 6 : i; return [(n % 2) * 0.17 + f * 0.05, f * 0.15, (n / 2 | 0) * 0.17 + f * 0.08, sorte(i, 4) * 6]; },
  pao: (i) => [0, 0, i * 0.2, sorte(i, 5) * 6],
  la: (i) => { const f = i < 6 ? 0 : 1, n = f ? i - 6 : i; return [(n % 2) * 0.16 + f * 0.07, f * 0.11, (n / 2 | 0) * 0.17 + f * 0.08, sorte(i, 4) * 6]; },
  defumado: (i) => [(i % 7) * 0.082, 0, (i / 7 | 0) * -0.07, (sorte(i, 6) - 0.5) * 0.7],
  pano: (i) => [(i / 5 | 0) * 0.21, (i % 5) * 0.042, 0, (sorte(i, 6) - 0.5) * 0.14],
};
const LARGURA = { tora: [1.34, 0.56], saco: [0.7, 0.5], cesto: [0.8, 0.3], lingote: [0.2, 0.3], bloco: [0.95, 0.46] };
const DE = { madeira: ['tora', 'acha', 'tabua'], comida: ['cesto', 'saco', 'defumado'], peixe: ['defumado', 'cesto'], defumado: ['defumado', 'cesto'], ferro: ['lingote'], agua: ['balde'], pedra: ['bloco'], minerio: ['lingote', 'bloco'], farinha: ['farinha', 'saco'], pao: ['pao', 'cesto'], la: ['la', 'cesto'], roupa: ['pano', 'cesto'] };
const COR_PANO = ['#c9453b', '#3f6fc4', '#e0a030', '#4d9a58', '#8c55b0'].map((c) => new THREE.Color(c));
const teto = (v, max) => Math.min(max, Math.max(0, Math.ceil(v)));
const emToras = (m3) => (m3 > 0.5 ? teto(1.7 * m3 ** 0.56, 60) : 0), emSacos = (r) => (r > 1 ? teto(r ** 0.36, 21) : 0), emCestos = (r) => (r > 1 ? teto(r ** 0.22, 8) : 0);

export function criarEstoque(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), malhas = {}, pilhas = new Map();
  for (const n in FORMAS) {
    const m = malhas[n] = new THREE.InstancedMesh(FORMAS[n](), materialNeve({ vertexColors: true }, { neve: 0.8 }), MAX[n]);
    m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
  }
  let pedreira = null, mudou = true, marca = '', solidos = [], cheio = new Set(), centro = null, sobe = 0;

  /** Chao livre mais perto de x, y onde cabe um monte de l por p celulas. */
  function vaga(x, y, l, p) {
    let melhor = null, dm = Infinity;
    for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) {
      const cx = x + i * 0.5, cy = y + j * 0.5, d = Math.hypot(cx - x, cy - y); if (d >= dm || d < 0.9) continue;
      let ok = true, a0 = Infinity, a1 = -Infinity;
      for (let u = -1; u <= 1 && ok; u++) for (let v = -1; v <= 1 && ok; v++) {
        const qx = cx + u * (l / 2 + 0.12), qy = cy + v * (p / 2 + 0.12), m = terreno.molhado(qx, qy), h = terreno.altura(qx, qy); a0 = Math.min(a0, h); a1 = Math.max(a1, h);
        if (m.agua || m.riacho || cheio.has((qy | 0) * N + (qx | 0)) || solidos.some((s) => Math.abs(s.x - qx) < s.l + 0.1 && Math.abs(s.y - qy) < s.p + 0.1)) ok = false;
      }
      if (ok && a1 - a0 < 0.25) { dm = d; melhor = { x: cx, y: cy }; }
    }
    return melhor;
  }
  const usadas = new Set();
  function por(chave, forma, x, y, giro, alvo) {
    usadas.add(chave); let p = pilhas.get(chave);
    if (!p) { p = { forma, x, y, giro, h: terreno.altura(x, y), mostra: alvo, relogio: 0 }; pilhas.set(chave, p); mudou = true; }
    if (Math.abs(p.x - x) + Math.abs(p.y - y) > 0.01) { Object.assign(p, { x, y, giro, h: terreno.altura(x, y) }); mudou = true; }
    p.alvo = alvo; return p;
  }
  /** Ponto dado no chao da construcao (porta para +z) levado para o mapa. */
  const noMapa = (b, lx, lz) => { const g = -(b.rotacao || 0) * Math.PI / 2, c = Math.cos(g), s = Math.sin(g); return { x: b.x + b.largura / 2 + lx * c + lz * s, y: b.y + b.altura / 2 - lx * s + lz * c, giro: g }; };

  const temPedra = (mundo) => mundo.patio?.guarda?.pedra != null || mundo.recursos.pedra != null;
  function lugares(mundo) {
    solidos = []; cheio = new Set(mundo.caminhos.map((c) => c.y * N + c.x)); cheio.add(mundo.centro.y * N + mundo.centro.x);
    for (const l of [mundo.construcoes, mundo.campos]) for (const b of l) for (let y = 0; y < b.altura; y++) for (let x = 0; x < b.largura; x++) cheio.add((b.y + y) * N + b.x + x);
    const arm = mundo.construcoes.filter((b) => b.tipo === 'armazem' && b.estado === 'pronta'), r = [];
    const separar = (x, y, dono) => {
      const g = { dono };
      for (const f of ['tora', 'saco', 'cesto', 'lingote']) { const v = vaga(x, y, ...LARGURA[f]); if (v) { g[f] = v; solidos.push({ x: v.x, y: v.y, l: Math.max(0.27, LARGURA[f][0] / 2), p: Math.max(0.27, LARGURA[f][1] / 2) }); } }
      r.push(g);
    };
    if (arm.length) for (const b of arm) { const p = noMapa(b, 0, 1.1); separar(p.x, p.y, b.id); }
    else if (mundo.patio) { const { x, y } = mundo.patio; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) cheio.delete((y + j) * N + x + i); separar(x + 1, y + 1, 'patio'); }
    else separar(mundo.centro.x + 0.5, mundo.centro.y + 0.5, 'praca');
    for (const b of mundo.construcoes) if (b.estado === 'obra' && b.tipo !== 'ponte' && b.tipo !== 'pier') { const p = noMapa(b, 0.62, 0.98), d = b.rotacao % 2 === 1; solidos.push({ x: p.x, y: p.y, l: d ? 0.27 : 0.31, p: d ? 0.31 : 0.27 }); }
    // a pedra fica sempre no patio, mesmo depois do armazem
    pedreira = null;
    if (temPedra(mundo)) {
      const q = mundo.patio || mundo.centro; if (mundo.patio) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) cheio.delete((q.y + j) * N + q.x + i);
      pedreira = vaga(q.x + 1, q.y + 1, ...LARGURA.bloco); if (pedreira) solidos.push({ ...pedreira, l: LARGURA.bloco[0] / 2, p: LARGURA.bloco[1] / 2 });
    }
    centro = r;
  }

  return {
    grupo,
    /** Retangulos no chao por onde ninguem passa. */
    get solidos() { return solidos; },
    atualizar(mundo) {
      const nova = `${mundo.construcoes.map((b) => `${b.id}${b.estado[0]}${b.largura}x${b.altura}`).join()}|${mundo.campos.map((f) => f.x * 192 + f.y + f.largura * f.altura)}|${mundo.caminhos.length}|${mundo.patio?.x},${mundo.patio?.y}|${temPedra(mundo)}`;
      if (nova !== marca) { marca = nova; lugares(mundo); }
      usadas.clear(); const R = mundo.recursos;
      centro.forEach((g) => {
        const b = mundo.construcoes.find((c) => c.id === g.dono), guarda = b?.guarda || (g.dono === 'patio' && mundo.patio?.guarda), n = guarda ? 1 : centro.length;
        const madeira = guarda ? guarda.madeira : R.madeira / n, comida = guarda ? guarda.comida : R.comida / n;
        const quanto = { tora: emToras(madeira), saco: emSacos(comida), cesto: emCestos(comida), lingote: teto((R.ferro || 0) / n / 2, 9) };
        for (const f in quanto) if (g[f]) por(`${g.dono}${f}`, f, g[f].x - LARGURA[f][0] / 2 + (f === 'tora' ? 0.31 : 0.1), g[f].y - LARGURA[f][1] / 2 + 0.06, 0, quanto[f]);
      });
      if (pedreira) por('pedra', 'bloco', pedreira.x - 0.38, pedreira.y - 0.15, 0, teto(mundo.patio?.guarda?.pedra ?? mundo.recursos.pedra ?? 0, 80));
      // o que cada oficio produz fica junto dele; a farinha se reparte entre o moinho e o forno
      const dos = mundo.construcoes.filter((b) => b.estado === 'pronta' && ['moinho', 'forno', 'tecelagem', 'defumadouro'].includes(b.tipo)), n = (...t) => dos.filter((b) => t.includes(b.tipo)).length;
      for (const b of dos) for (const [forma, quanto, x, z, max] of { moinho: [['farinha', (R.farinha || 0) / n('moinho', 'forno'), 0.34, 0.5, 5]], forno: [['farinha', (R.farinha || 0) / n('moinho', 'forno'), -0.84, -0.42, 9], ['pao', (R.pao || 0) / n('forno'), 0.12, 0.5, 2]], tecelagem: [['la', (R.la || 0) / n('tecelagem'), -0.8, -0.44, 9], ['pano', (R.roupas || 0) / n('tecelagem'), 0.35, 0.6, 9]], defumadouro: [['defumado', (R.defumado || 0) / 2 / n('defumadouro'), 0.345, 0.36, 14]] }[b.tipo]) {
        const p = noMapa(b, x, z); por(`${forma}${b.id}`, forma, p.x, p.y, p.giro, quanto > 0.5 ? teto(quanto ** 0.5, max) : 0); if (forma === 'pano') pilhas.get(`${forma}${b.id}`).sobre = 0.11; if (forma === 'defumado') pilhas.get(`${forma}${b.id}`).sobre = 0.56;
      }
      for (const b of mundo.construcoes) {
        if (b.estado === 'pronta' && b.tipo === 'casa') {
          if (b.lenha > 0.3) { const p = noMapa(b, -0.84, -0.3); por(`l${b.id}`, 'acha', p.x, p.y, p.giro, teto(b.lenha * 1.4, 24)); }
          if (b.despensa > 3) { const troca = b.horta && !(varianteDaCasa(b) % 2), p = troca ? noMapa(b, -0.86, 0.98) : noMapa(b, 0.3, 0.8); por(`c${b.id}`, 'cesto', p.x, p.y, p.giro + (troca ? Math.PI / 2 : 0), teto(b.despensa / 130, 3)); }
          if (b.agua > 0.2) { const p = noMapa(b, 0.88, -0.36); por(`a${b.id}`, 'balde', p.x, p.y, p.giro, teto(b.agua / 3, 4)); }
        } else if (b.estado === 'obra') {
          const fase = b.fase || 1, m3 = logica.pilhaDaObra?.(b) ?? ((b.material || 0) + ((b.fasesPagas ?? fase) >= fase ? 9 * (1 - (b.progresso * 3 % 1)) : 0));
          const deAgua = b.tipo === 'ponte' || b.tipo === 'pier', fora = deAgua && vaga((b.entrada?.x ?? b.x) + 0.5, (b.entrada?.y ?? b.y) + 0.5, 0.7, 0.5), p = fora ? { ...fora, giro: 0 } : noMapa(b, 0.62, 0.72);
          por(`o${b.id}`, 'tora', p.x, p.y, p.giro, teto(m3 * 0.7, 12));
          // a pedra largada na obra fica a vista ate ser assentada
          if (b.pedraFalta != null && !deAgua) { const q = noMapa(b, -1.05, 0.85); por(`b${b.id}`, 'bloco', q.x, q.y, q.giro, teto(b.pedra ?? 0, 15)); }
        }
      }
      for (const k of pilhas.keys()) if (!usadas.has(k)) { pilhas.delete(k); mudou = true; }
    },
    /** Pilha onde se larga ou de onde se tira `carga` perto do ponto, ou null. */
    perto(carga, x, y, raio = 4) {
      let m = null, dm = raio; for (const p of pilhas.values()) { const i = DE[carga]?.indexOf(p.forma) ?? -1; if (i < 0) continue; const d = Math.hypot(p.x - x, p.y - y) + i * 0.3; if (d < dm) { dm = d; m = p; } } return m;
    },
    /** Alguem largou (+1) ou pegou (-1) uma carga ali. */
    mexer(carga, x, y, quanto) {
      const p = this.perto(carga, x, y); if (!p) return false;
      p.mostra = Math.min(p.alvo + 8, Math.max(0, p.mostra + quanto * (p.forma === 'acha' ? 3 : 1))); p.relogio = -12; mudou = true; return true;
    },
    quadro(dt) {
      sobe += dt; if (sobe < 0.5 && !mudou) return;
      for (const p of pilhas.values()) {
        // o que o mundo gastou ou guardou sem que ninguem visse vai aos poucos, uma peca por vez
        p.relogio += sobe; const falta = p.alvo - p.mostra;
        if (falta && p.relogio > (Math.abs(falta) > 6 ? 1 : 5)) { p.mostra += Math.sign(falta); p.relogio = 0; mudou = true; }
      }
      sobe = 0; if (!mudou) return; mudou = false;
      for (const m of Object.values(malhas)) m.count = 0;
      for (const p of pilhas.values()) {
        const m = malhas[p.forma], c = Math.cos(p.giro), s = Math.sin(p.giro);
        for (let i = 0; i < p.mostra && m.count < MAX[p.forma]; i++) {
          const [x, y, z, g] = MONTE[p.forma](i);
          // as toras das casas apontam para fora da parede; as outras ficam deitadas de lado
          const deitada = p.forma === 'tora' || p.forma === 'acha';
          o.position.set(p.x + x * c + z * s - N / 2, p.h + y + (p.sobre || 0), p.y - x * s + z * c - N / 2); o.rotation.set(0, p.giro + g + (deitada ? Math.PI / 2 : 0), 0); o.scale.setScalar(deitada ? 0.97 + sorte(i, 8) * 0.06 : 1); o.updateMatrix(); if (p.forma === 'pano') { m.setColorAt(m.count, COR_PANO[i % 5]); m.instanceColor.needsUpdate = true; } m.setMatrixAt(m.count++, o.matrix);
        }
      }
      for (const m of Object.values(malhas)) m.instanceMatrix.needsUpdate = true;
    },
    pilhas,
  };
}
