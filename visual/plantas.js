// Plantacao em tres fases: broto, planta verde e espiga madura; depois, os feixes colhidos.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { caixa, peca, juntar, sorte } from './geometria.js';

const MAX = 12000, FILA = 0.46;
const FASE = { broto: 'broto', verde: 'verde', maduro: 'maduro', colhido: 'colhido' };

export function criarPlantas(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), malhas = {};
  const folha = (cor, a, x, z, g, l = 0.035, cai = 0.22) => caixa(l, a, l, cor, x, 0, z, 0, Math.cos(g) * cai, Math.sin(g) * cai);
  // folha larga e pontuda, que nasce no pe e se abre para fora
  const lamina = (cor, a, g, l, cai, x = 0, z = 0, y = 0) => peca(new THREE.ConeGeometry(l, a, 3).scale(1, 1, 0.45).translate(0, a / 2, 0).rotateX(cai).rotateY(g), cor, x, y, z);
  // leira: a terra puxada para a fileira, com o topo mais claro que os lados
  const L = 0.5, leira = [[-0.19, 0, -0.07, 0.075], [-0.07, 0.075, 0.07, 0.075], [0.07, 0.075, 0.19, 0]].map(([z1, y1, z2, y2], i) => {
    const g = new THREE.BufferGeometry(), h = L / 2 + 0.01;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-h, y1, z1, -h, y2, z2, h, y1, z1, h, y1, z1, -h, y2, z2, h, y2, z2], 3)); g.computeVertexNormals(); g.deleteAttribute('uv');
    return peca(g, ['#6f4a2c', '#8a6038', '#6f4a2c'][i]);
  });
  const formas = {
    leira: juntar(leira),
    broto: juntar([0, 1, 2, 3].map((i) => lamina(i % 2 ? '#a5dc58' : '#7cc142', 0.18 + (i % 2) * 0.04, i * 1.57 + 0.4, 0.055, 0.7))),
    verde: juntar([...[0, 1, 2, 3, 4, 5].map((i) => lamina(i % 2 ? '#4f9a38' : '#74bb48', 0.29 + (i % 3) * 0.04, i * 1.05, 0.07, 0.62)),
      ...[0, 1, 2].map((i) => lamina(i ? '#8fce58' : '#62ab40', 0.36, i * 2.1 + 0.5, 0.055, 0.2))]),
    maduro: juntar([...[0, 1, 2, 3, 4].flatMap((i) => {
      const g = i * 1.26, a = 0.32 + (i % 3) * 0.04, x = Math.cos(g) * 0.05, z = Math.sin(g) * 0.05;
      // a espiga pesa e tomba para fora na ponta da haste
      return [folha('#d8ad4c', a, x, z, 0, 0.024, 0), peca(new THREE.ConeGeometry(0.036, 0.2, 4).translate(0, 0.08, 0).rotateZ(-0.35), i % 2 ? '#ffe07a' : '#f2c550', x * 1.1, a - 0.02, z * 1.1, -g)];
    }), ...[0, 1, 2].map((i) => lamina('#a98f3a', 0.2, i * 2.1, 0.034, 0.6))]),
    colhido: juntar([peca(new THREE.CylinderGeometry(0.06, 0.14, 0.2, 7), '#d6a845', 0, 0.1, 0), peca(new THREE.CylinderGeometry(0.13, 0.06, 0.14, 7), '#f0cb5c', 0, 0.27, 0), peca(new THREE.CylinderGeometry(0.076, 0.076, 0.04, 7), '#8f5f2a', 0, 0.2, 0)]),
    restolho: juntar([0, 1, 2, 3].map((i) => folha(i % 2 ? '#d9b355' : '#bd9444', 0.06 + (i % 2) * 0.03, Math.cos(i * 1.57) * 0.06, Math.sin(i * 1.57) * 0.06, i * 1.57, 0.026))),
    // campo em descanso e beirada: capim alto; aqui e ali, flor
    capim: juntar([0, 1, 2, 3, 4].map((i) => lamina(['#7fae45', '#94bf52', '#6c9c3c'][i % 3], 0.16 + (i % 3) * 0.05, i * 1.26, 0.032, 0.45))),
    flor: juntar([0, 1, 2].flatMap((i) => { const x = Math.cos(i * 2.1) * 0.09, z = Math.sin(i * 2.1) * 0.09, a = 0.14 + i * 0.03; return [folha('#6c9c3c', a, x, z, 0, 0.02, 0), caixa(0.06, 0.045, 0.06, '#ffffff', x, a, z)]; })),
    pedra: juntar([peca(new THREE.IcosahedronGeometry(0.1, 0).scale(1.2, 0.7, 1), '#9aa39a', 0, 0.04, 0), peca(new THREE.IcosahedronGeometry(0.06, 0), '#828c88', 0.12, 0.03, 0.05)]),
  };
  for (const [n, g] of Object.entries(formas)) {
    const m = malhas[n] = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve: 0.8, vento: !['leira', 'pedra', 'colhido', 'restolho'].includes(n), liso: n === 'leira' }), MAX);
    m.count = 0; m.castShadow = n !== 'leira'; m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
    m.setColorAt(0, new THREE.Color('#fff'));
  }
  const tom = new THREE.Color(), PETALA = ['#ffffff', '#f6c945', '#d873c9', '#e8564a'];
  function poe(m, x, y, s, e, cor, sobe = 0) {
    if (m.count >= MAX) return;
    o.position.set(x - N / 2, terreno.altura(x, y) + sobe, y - N / 2); o.rotation.set(0, s * 6, 0); o.scale.setScalar(e); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix);
    // manchas largas de tom, para o campo nao parecer um carimbo
    if (cor) tom.set(cor); else { const v = Math.sin(x * 1.7 + y * 0.6) * Math.sin(y * 1.9 - x * 0.5); tom.setScalar(0.96 + v * 0.13 + (s - 0.5) * 0.14); tom.r *= 1 + v * 0.05; }
    m.setColorAt(m.count++, tom);
  }
  /** Passa por cada pe da lavoura, em fileiras; cada campo tem a sua direcao. */
  function fileiras(f, passo, quando) {
    const deitado = f.id % 2, comp = deitado ? f.largura : f.altura, lado = deitado ? f.altura : f.largura, n = Math.round((lado - 0.6) / FILA);
    for (let i = 0; i <= n; i++) for (let a = 0.3, k = 0; a <= comp - 0.25; a += passo, k++) {
      const b = 0.3 + i * (lado - 0.6) / n, s = sorte(k * 31 + i, f.id * 7 + 5);
      quando(f.x + (deitado ? a : b), f.y + (deitado ? b : a), s, deitado);
    }
  }
  const leiras = (f, cor) => fileiras(f, L, (x, y, s, deitado) => {
    const m = malhas.leira; if (m.count >= MAX) return;
    const dx = deitado ? L / 2 : 0, dy = deitado ? 0 : L / 2, fim = deitado ? f.x + f.largura : f.y + f.altura; if ((deitado ? x : y) + L > fim - 0.1) return;
    const h1 = terreno.altura(x, y), h2 = terreno.altura(x + dx * 2, y + dy * 2);
    o.position.set(x + dx - N / 2, (h1 + h2) / 2 - 0.005, y + dy - N / 2); o.rotation.set(0, deitado ? 0 : -Math.PI / 2, Math.atan2(h2 - h1, L), 'YXZ'); o.scale.set(1, 0.85 + s * 0.35, 0.92 + s * 0.16); o.updateMatrix();
    m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, tom.set(cor).multiplyScalar(0.97 + s * 0.06));
  });
  /** Beirada: tufos de capim e pedras tiradas da terra. */
  function beirada(f) {
    const volta = 2 * (f.largura + f.altura);
    for (let a = 0, k = 0; a < volta; a += 0.42, k++) {
      const s = sorte(k + 40, f.id * 3), q = (a + s * 0.3) % volta, W = f.largura, H = f.altura, d = 0.06 + sorte(k, f.id) * 0.1;
      const [x, y] = q < W ? [q, d] : q < W + H ? [W - d, q - W] : q < 2 * W + H ? [q - W - H, H - d] : [d, q - 2 * W - H];
      if (s < 0.5) poe(malhas.capim, f.x + x, f.y + y, s, 0.6 + s * 0.6); else if (s > 0.86) poe(malhas.pedra, f.x + x, f.y + y, s, 0.7 + (1 - s) * 3, '#fff');
    }
  }
  function descanso(f) {
    for (let k = 0; k < f.largura * f.altura * 4; k++) {
      const s = sorte(k + 9, f.id * 11), x = f.x + 0.25 + sorte(k, f.id * 5) * (f.largura - 0.5), y = f.y + 0.25 + sorte(k, f.id * 5 + 1) * (f.altura - 0.5);
      if (s < 0.8) poe(malhas.capim, x, y, s, 0.65 + s * 0.55); else poe(malhas.flor, x, y, s, 0.9, PETALA[(s * 97 | 0) % 4]);
    }
  }
  /** Os feixes de uma colheita nova. Cada feixe fica no chao ate alguem o pegar. */
  function amontoar(f) {
    const monte = montes.get(f.id); if (!(f.feixes > 0) || monte && !monte.antigo) return;
    const l = [];
    const p = Math.max(1.05, Math.sqrt(f.largura * f.altura / 24));       // campo grande: feixes mais espacados, nunca muito mais de vinte
    for (let y = 0.45; y < f.altura - 0.15; y += p) for (let x = 0.45; x < f.largura - 0.15; x += p) l.push({ campo: f.id, i: l.length, x: f.x + x, y: f.y + y, s: sorte(l.length + 3, f.id * 7) });
    const novos = l.toSorted((a, b) => a.s - b.s).slice(0, Math.ceil(l.length * Math.min(1, f.feixes / (f.colheita || f.feixes))));
    montes.set(f.id, { antigo: false, feixes: novos });
  }
  let marca = '', ultimo = null, vista = { longe: false, perto: new Set() };
  function desenhar() {
    for (const m of Object.values(malhas)) m.count = 0;
    const ralo = vista.longe ? 1.7 : 1;
    for (const f of ultimo.campos) {
      if (!vista.perto.has(f.id)) continue;
      const fase = FASE[f.estagio]; beirada(f);
      if (!fase) { if (f.estagio === 'preparo') leiras(f, '#e6d8cc'); else descanso(f); continue; }
      if (fase === 'colhido') { fileiras(f, 0.27 * ralo, (x, y, s) => poe(malhas.restolho, x, y, s, 0.85 + s * 0.3)); continue; }
      if (fase !== 'maduro') leiras(f, '#ffffff');
      // dentro da fase a planta ainda cresce um pouco, quando a simulacao informa
      const cresce = (f.crescimento == null ? 1 : 0.8 + ((f.crescimento * 3) % 1) * 0.35) * (vista.longe ? 1.15 : 1), sobe = fase === 'maduro' ? 0 : 0.065;
      fileiras(f, (fase === 'maduro' ? 0.2 : 0.27) * ralo, (x, y, s) => { const t = sorte(s * 1e6 | 0, 3) - 0.5; poe(malhas[fase], x + t * 0.07, y + (s - 0.5) * 0.07, s, cresce * (0.85 + s * 0.3), null, sobe); });
    }
    for (const m of montes.values()) for (const q of m.feixes) poe(malhas.colhido, q.x, q.y, q.s, 0.9 + q.s * 0.25);
    for (const m of Object.values(malhas)) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  const montes = new Map();                                     // por campo: os feixes que ninguem pegou ainda
  return {
    grupo,
    /** Um feixe que ainda esta no campo, ou null. */
    feixe(campo, semente) { const l = montes.get(campo)?.feixes; return l?.length ? l[Math.floor(semente * l.length) % l.length] : null; },
    /** O feixe mais perto que a simulacao ja deu por recolhido, mas que ainda esta no chao. */
    sobra(x, y) {
      let m = null, d = 1e9;
      for (const [id, k] of montes) if (k.feixes.length && !(ultimo?.campos.find((f) => f.id === id)?.feixes > 0)) { const q = k.feixes[0], e = Math.hypot(q.x - x, q.y - y); if (e < d) { d = e; m = q; } }
      return m;
    },
    /** Alguem pegou o feixe. */
    levar(f) { if (!f) return; const m = montes.get(f.campo); if (m) m.feixes = m.feixes.filter((q) => q !== f); marca = ''; if (ultimo) this.atualizar(ultimo); },
    atualizar(mundo) {
      ultimo = mundo;
      for (const f of mundo.campos) if (f.estagio === 'colhido') amontoar(f); else if (montes.has(f.id)) montes.get(f.id).antigo = true;
      const nova = mundo.campos.map((f) => `${f.id},${f.x},${f.y},${f.largura}x${f.altura},${f.estagio},${Math.round((f.crescimento ?? 0) * 12)}`).join(';') + [...montes.values()].map((m) => m.feixes.length);
      if (nova !== marca) { marca = nova; desenhar(); }
    },
    /** So os campos perto da vista tem pes plantados; de longe eles ficam mais ralos. */
    quadro(vao, centro) {
      if (!ultimo) return; const longe = vao > (vista.longe ? 40 : 45), perto = new Set(), r = vao * 1.15 + 8;
      for (const f of ultimo.campos) if (Math.abs(f.x + f.largura / 2 - N / 2 - centro.x) < r && Math.abs(f.y + f.altura / 2 - N / 2 - centro.z) < r) perto.add(f.id);
      if (longe === vista.longe && perto.size === vista.perto.size && [...perto].every((id) => vista.perto.has(id))) return;
      vista = { longe, perto }; desenhar();
    },
  };
}
