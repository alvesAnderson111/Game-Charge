// Moradores cabecudos, cada um com cabelo e roupa proprios. Andam no relogio do
// desenho, mais lento que o da simulacao, sempre contornando agua e paredes.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

const MAX = 1500, ROUPAS = ['#c9453b', '#3f6fc4', '#e0a030', '#4d9a58', '#8c55b0', '#d9703a', '#2f9a96', '#d9c08a'];
const CABELOS = ['#5a3220', '#8a4a22', '#d9a441', '#c4602c', '#2f2430', '#b98a55'], PELES = ['#f0b98a', '#e3a273', '#d08d5f'];
const PASSO = 2.1;   // celulas por segundo

export function criarPessoas(terreno, caminhos) {
  const N = terreno.N, B = '#ffffff';
  const pernas = juntar([caixa(0.05, 0.1, 0.06, '#4a3328', -0.04, 0, 0), caixa(0.05, 0.1, 0.06, '#4a3328', 0.04, 0, 0)]);
  const tunica = juntar([peca(new THREE.CylinderGeometry(0.065, 0.1, 0.18, 6), B, 0, 0.18, 0), caixa(0.17, 0.025, 0.15, '#6b4128', 0, 0.15, 0), caixa(0.045, 0.13, 0.06, B, -0.105, 0.13, 0.01, 0, 0, -0.3), caixa(0.045, 0.13, 0.06, B, 0.105, 0.13, 0.01, 0, 0, 0.3)]);
  const vestido = juntar([peca(new THREE.CylinderGeometry(0.06, 0.13, 0.25, 7), B, 0, 0.145, 0), caixa(0.11, 0.15, 0.03, '#f0e6cc', 0, 0.03, 0.095), caixa(0.045, 0.13, 0.06, B, -0.105, 0.14, 0.01, 0, 0, -0.3), caixa(0.045, 0.13, 0.06, B, 0.105, 0.14, 0.01, 0, 0, 0.3)]);
  const rosto = juntar([caixa(0.16, 0.15, 0.15, B, 0, 0.27, 0), caixa(0.025, 0.05, 0.02, '#2a1c1c', -0.038, 0.315, 0.075), caixa(0.025, 0.05, 0.02, '#2a1c1c', 0.038, 0.315, 0.075)]);
  const curto = juntar([caixa(0.185, 0.07, 0.175, B, 0, 0.395, -0.008), caixa(0.185, 0.1, 0.06, B, 0, 0.31, -0.065), caixa(0.08, 0.035, 0.03, B, -0.04, 0.38, 0.08)]);
  const longo = juntar([caixa(0.185, 0.07, 0.175, B, 0, 0.395, -0.008), caixa(0.19, 0.2, 0.06, B, 0, 0.21, -0.07), caixa(0.03, 0.14, 0.1, B, -0.088, 0.26, 0), caixa(0.03, 0.14, 0.1, B, 0.088, 0.26, 0)]);
  // na mao ou no ombro; o cabo fica do lado direito
  const cabo = (a, x = 0.13) => caixa(0.022, a, 0.022, '#b98a55', x, 0.1, 0.07);
  const machado = juntar([cabo(0.28), caixa(0.03, 0.08, 0.11, '#aab4bd', 0.13, 0.3, 0.11)]), enxada = juntar([cabo(0.36), caixa(0.09, 0.03, 0.09, '#8a949d', 0.13, 0.44, 0.11)]);
  const martelo = juntar([cabo(0.17), caixa(0.05, 0.06, 0.12, '#7c8691', 0.13, 0.25, 0.07)]), vara = juntar([caixa(0.018, 0.6, 0.018, '#c9a267', 0.13, 0.12, 0.12, 0, 0.7), caixa(0.007, 0.36, 0.007, '#f4f1e6', 0.13, 0.16, 0.5)]);
  const cajado = juntar([caixa(0.022, 0.46, 0.022, '#8a5a30', 0.14, 0, 0.06), caixa(0.022, 0.03, 0.08, '#8a5a30', 0.14, 0.45, 0.08)]);
  const cMadeira = juntar([[0.1, 0.36], [0.16, 0.33], [0.13, 0.41]].flatMap(([x, y]) => [peca(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), '#8a5a35', x, y, 0, 0, Math.PI / 2), peca(new THREE.CylinderGeometry(0.026, 0.026, 0.51, 6), '#e6c08a', x, y, 0, 0, Math.PI / 2)]));
  const cComida = juntar([peca(new THREE.CylinderGeometry(0.1, 0.075, 0.1, 8), '#b07a42', 0, 0.2, 0.15), ...[0, 1, 2, 3].map((i) => caixa(0.06, 0.05, 0.06, ['#f2c94e', '#d8433f', '#86b83a', '#e08f2f'][i], Math.cos(i * 1.57) * 0.045, 0.24, 0.15 + Math.sin(i * 1.57) * 0.045))]);
  const cFerro = juntar([caixa(0.2, 0.07, 0.1, '#6d7a86', 0, 0.18, 0.15), caixa(0.14, 0.05, 0.08, '#94a1ac', 0, 0.25, 0.15)]);
  // so bate quem esta mesmo construindo, fabricando, cortando ou lavrando; `som` e o barulho de cada golpe
  const GOLPE = { construir: { com: 'martelo', som: 'martelo' }, fabricar: { com: 'martelo', som: 'martelo' }, cortar_lenha: { com: 'machado', som: 'machado' }, lavrar: { com: 'enxada' } };
  const OFICIO = { lenhador: 'machado', lavrador: 'enxada', construtor: 'martelo', artesao: 'martelo', pescador: 'vara', pastor: 'cajado' }, CARGA = { madeira: 'cMadeira', comida: 'cComida', ferro: 'cFerro' };
  const grupo = new THREE.Group(), malhas = {};
  for (const [n, g] of Object.entries({ pernas, tunica, vestido, rosto, curto, longo, machado, enxada, martelo, vara, cajado, cMadeira, cComida, cFerro })) {
    const m = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve: 0 }), MAX);
    m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(B)); malhas[n] = m; grupo.add(m);
  }
  const anel = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2a8', depthTest: false }));
  anel.visible = false; grupo.add(anel);
  const o = new THREE.Object3D(), c = new THREE.Color(), aparencia = new Map(), onde = new Map();
  let lista = [], casas = new Map(), praca = null, turno = null;
  const vidas = new Map(), fila = [];
  const veste = (p) => {
    let a = aparencia.get(p.id);
    if (!a) {
      let f = 0; for (const l of String(p.familia)) f = (f * 31 + l.charCodeAt(0)) >>> 0;   // a mesma cor em toda visita
      a = { mulher: /^(f|mulher)/i.test(p.sexo || ''), roupa: new THREE.Color(ROUPAS[(f + (sorte(p.id, 5) < 0.3 ? 3 : 0)) % 8]).offsetHSL((sorte(p.id, 6) - 0.5) * 0.04, 0, (sorte(p.id, 7) - 0.5) * 0.12),
        cabelo: new THREE.Color(CABELOS[Math.floor(sorte(p.id, 8) * 6)]), pele: new THREE.Color(PELES[Math.floor(sorte(p.id, 9) * 3)]) };
      aparencia.set(p.id, a);
    }
    return a;
  };

  const casaDe = (p) => { const c = casas.get(p.casaId); return c ? caminhos.porta(c) : { x: p.x + 0.5, y: p.y + 0.5 }; };
  /** Para onde a pessoa quer ir nesta hora. */
  function vontade(p, hora) {
    const s = sorte(p.id, 1), sai = 6 + s * 1.6, volta = 17 + sorte(p.id, 2) * 2.5;
    if (praca && p.idade >= 2 && hora > 5 && hora < 23) {              // festa: todos em roda na praca
      const g = sorte(p.id, 13) * 6.283, r = 1 + sorte(p.id, 14) * 1.8;
      return { nome: 'festa', x: praca.x + 0.5 + Math.cos(g) * r, y: praca.y + 0.5 + Math.sin(g) * r };
    }
    if (hora < sai || hora > volta) return { nome: 'casa', ...casaDe(p) };
    if (turno && p.carga && p.entregaX != null) return { nome: 'entrega', x: p.entregaX + 0.5 + (sorte(p.id, 11) - 0.5) * 1.8, y: p.entregaY + 0.5 + (sorte(p.id, 12) - 0.5) * 1.8 };
    // o lugar que a simulacao da a pessoa e lido de manha e depois do almoco
    return { nome: `dia${turno}`, x: (p.trabalhoX ?? p.x) + 0.5 + (sorte(p.id, 11) - 0.5) * 1.6, y: (p.trabalhoY ?? p.y) + 0.5 + (sorte(p.id, 12) - 0.5) * 1.6 };
  }
  const chegar = (v, p) => { if (v.nome === 'entrega') v.carga = null; v.rota = null; v.volta = v.nome === 'casa' ? 0 : caminhos.folga(v, p.idade < 8 ? 0.7 : 0.3); };

  return {
    grupo, onde, escolhida: null, aparencia: veste,
    atualizar(mundo, mudouChao) {
      praca = mundo.festa ? mundo.centro : null; lista = mundo.pessoas.slice(0, MAX); casas = new Map(mundo.construcoes.map((k) => [k.id, k]));
      const vivos = new Set(lista.map((p) => p.id));
      for (const id of vidas.keys()) if (!vivos.has(id)) vidas.delete(id);
      if (mudouChao) for (const v of vidas.values()) v.nome = null;     // casa ou ponte nova: refaz os caminhos
    },
    quadro(hora, tempo, dt, real = dt) {
      for (const m of Object.values(malhas)) m.count = 0;
      onde.clear(); anel.visible = false; turno = hora < 12.5 ? 0 : 1;
      const por = (n, cor) => { const m = malhas[n]; m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, cor); };
      for (const p of lista) {
        if (p.idade < 2) continue;                                      // bebes ficam em casa
        let v = vidas.get(p.id);
        const quer = vontade(p, hora);
        if (!v) {                                                       // primeira vez na tela: ja esta no lugar
          const casa = caminhos.livre(casaDe(p).x, casaDe(p).y), l = caminhos.livre(quer.x, quer.y, casa ? caminhos.mancha(casa) : 0) || casa;
          if (!l) continue;
          v = { x: l.x, y: l.y, nome: quer.nome, giro: sorte(p.id, 1) * 2 - 0.4, tempo: 0 }; chegar(v, p); vidas.set(p.id, v);
        } else if (v.nome !== quer.nome && !v.espera) { v.espera = true; fila.push({ v, p }); }
        let andando = false, trabalhando = false, x = v.x, y = v.y;
        if (v.rota) {
          let resta = v.passo * dt; andando = true;
          while (resta > 0 && v.rota) {
            const q = v.rota[v.i], dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy);
            if (d > 0.01) v.giro = Math.atan2(dx, dy);
            if (d <= resta) { v.x = q.x; v.y = q.y; resta -= d; if (++v.i >= v.rota.length) chegar(v, p); } else { v.x += dx / d * resta; v.y += dy / d * resta; resta = 0; }
          }
          x = v.x; y = v.y; v.tempo = 0;
        } else if (v.nome === 'casa') continue;                         // entrou em casa
        else if (v.volta) { trabalhando = v.nome.startsWith('dia') && GOLPE[v.fazendo];   // trabalha ou brinca em volta
          v.tempo += dt; const w = p.idade < 8 ? 0.9 : 0.25, a = v.tempo * w, r = v.volta * Math.min(1, v.tempo * 0.5);
          x += Math.sin(a) * r * 0.9; y += Math.sin(a * 0.7) * r * 0.4;
          if (caminhos.bloqueado(x, y)) { x = v.x; y = v.y; }
          if (p.idade < 8) { andando = true; v.giro = Math.atan2(Math.cos(a), Math.cos(a * 0.7) * 0.4); }
        }
        const t = 1.15 * (p.idade < 15 ? 0.55 + p.idade / 33 : 1), a = veste(p), s = sorte(p.id, 1), piso = caminhos.piso(x, y);
        o.position.set(x - N / 2, Math.max(terreno.altura(x, y), piso) + (andando ? Math.abs(Math.sin(tempo * 7 + s * 9)) * 0.04 : 0), y - N / 2);
        o.rotation.set(0, v.giro, andando ? Math.sin(tempo * 7 + s * 9) * 0.08 : 0); o.scale.setScalar(t); o.updateMatrix();
        por('pernas', c.set(B)); por(a.mulher ? 'vestido' : 'tunica', a.roupa); por('rosto', a.pele); por(a.mulher ? 'longo' : 'curto', p.idade > 58 ? c.set('#dcdcd4') : a.cabelo);
        onde.set(p.id, o.position.clone());
        // o pe toca o chao cada vez que o corpo desce
        const pe = Math.floor((tempo * 7 + s * 9) / Math.PI); if (andando && pe !== v.pe) this.aoPisar?.(o.position, 0.45 + 0.55 * Math.min(1, p.idade / 15)); v.pe = pe;
        if (v.carga && CARGA[v.carga]) por(CARGA[v.carga], c.set(B));
        else if ((trabalhando || OFICIO[p.profissao]) && v.nome !== 'festa' && v.nome !== 'casa') {
          if (trabalhando) {
            const golpe = Math.floor((tempo * 4 + s * 9 - 1.4) / 6.283); if (golpe !== v.golpe) { if (v.golpe != null && trabalhando.som) this.aoBater?.(trabalhando.som, o.position); v.golpe = golpe; }
             o.rotation.set(Math.max(-0.25, Math.sin(tempo * 4 + s * 9)) * 0.45, v.giro, 0, 'YXZ'); o.updateMatrix(); }
          por(trabalhando ? trabalhando.com : OFICIO[p.profissao], c.set(B)); o.rotation.order = 'XYZ';
        }
        if (p.id === this.escolhida) { anel.visible = true; anel.position.copy(o.position); anel.position.y += 0.03; }
      }
      // poucas buscas por quadro, para a tela nao engasgar de manha
      for (let i = 0; i < 6 && fila.length; i++) {
        const { v, p } = fila.shift(); v.espera = false; if (vidas.get(p.id) !== v) continue;
        const quer = vontade(p, hora); v.nome = quer.nome; v.fazendo = p.atividade; v.golpe = null; v.carga = quer.nome === 'entrega' ? p.carga : null; v.rota = caminhos.tracar(v, quer); v.i = 0;
        let d = 0; for (let k = 1; k < v.rota.length; k++) d += Math.hypot(v.rota[k].x - v.rota[k - 1].x, v.rota[k].y - v.rota[k - 1].y);
        v.passo = Math.max(PASSO * (0.85 + sorte(p.id, 15) * 0.3), d / 32);   // quem vai longe aperta o passo
        this.aoTracar?.(v.rota);
      }
      for (const m of Object.values(malhas)) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
  };
}
