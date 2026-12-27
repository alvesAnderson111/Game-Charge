// Moradores cabecudos: cada um com cabelo, roupa e trajeto proprios. Andam no
// relogio do desenho, que e mais lento que o da simulacao.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

const MAX = 1500, ROUPAS = ['#c9453b', '#3f6fc4', '#e0a030', '#4d9a58', '#8c55b0', '#d9703a', '#2f9a96', '#d9c08a'];
const CABELOS = ['#5a3220', '#8a4a22', '#d9a441', '#c4602c', '#2f2430', '#b98a55'], PELES = ['#f0b98a', '#e3a273', '#d08d5f'];
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function criarPessoas(terreno) {
  const N = terreno.N, B = '#ffffff';
  const pernas = juntar([caixa(0.05, 0.1, 0.06, '#4a3328', -0.04, 0, 0), caixa(0.05, 0.1, 0.06, '#4a3328', 0.04, 0, 0)]);
  const tunica = juntar([peca(new THREE.CylinderGeometry(0.065, 0.1, 0.18, 6), B, 0, 0.18, 0), caixa(0.17, 0.025, 0.15, '#6b4128', 0, 0.15, 0), caixa(0.045, 0.13, 0.06, B, -0.105, 0.13, 0.01, 0, 0, -0.3), caixa(0.045, 0.13, 0.06, B, 0.105, 0.13, 0.01, 0, 0, 0.3)]);
  const vestido = juntar([peca(new THREE.CylinderGeometry(0.06, 0.13, 0.25, 7), B, 0, 0.145, 0), caixa(0.11, 0.15, 0.03, '#f0e6cc', 0, 0.03, 0.095), caixa(0.045, 0.13, 0.06, B, -0.105, 0.14, 0.01, 0, 0, -0.3), caixa(0.045, 0.13, 0.06, B, 0.105, 0.14, 0.01, 0, 0, 0.3)]);
  const rosto = juntar([caixa(0.16, 0.15, 0.15, B, 0, 0.27, 0), caixa(0.025, 0.05, 0.02, '#2a1c1c', -0.038, 0.315, 0.075), caixa(0.025, 0.05, 0.02, '#2a1c1c', 0.038, 0.315, 0.075)]);
  const curto = juntar([caixa(0.185, 0.07, 0.175, B, 0, 0.395, -0.008), caixa(0.185, 0.1, 0.06, B, 0, 0.31, -0.065), caixa(0.08, 0.035, 0.03, B, -0.04, 0.38, 0.08)]);
  const longo = juntar([caixa(0.185, 0.07, 0.175, B, 0, 0.395, -0.008), caixa(0.19, 0.2, 0.06, B, 0, 0.21, -0.07), caixa(0.03, 0.14, 0.1, B, -0.088, 0.26, 0), caixa(0.03, 0.14, 0.1, B, 0.088, 0.26, 0)]);
  const grupo = new THREE.Group(), malhas = {};
  for (const [n, g] of Object.entries({ pernas, tunica, vestido, rosto, curto, longo })) {
    const m = new THREE.InstancedMesh(g, materialNeve({ vertexColors: true }, { neve: 0 }), MAX);
    m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color(B)); malhas[n] = m; grupo.add(m);
  }
  const anel = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2a8', depthTest: false }));
  anel.visible = false; grupo.add(anel);
  const o = new THREE.Object3D(), c = new THREE.Color(), aparencia = new Map(), onde = new Map();
  let lista = [], casas = new Map(), amanhecer = null, destinos = new Map(), praca = null;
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
  return {
    grupo, onde, escolhida: null, aparencia: veste,
    atualizar(mundo) { praca = mundo.festa ? mundo.centro : null; lista = mundo.pessoas.slice(0, MAX); casas = new Map(mundo.construcoes.map((k) => [k.id, k])); },
    quadro(hora, tempo) {
      // O dia do desenho cobre varios dias da simulacao. De madrugada, cada um
      // recebe o lugar em que a simulacao o ve agora, e cumpre esse dia inteiro.
      if (amanhecer === null || (hora < 5 && amanhecer > 5)) destinos = new Map();
      amanhecer = hora;
      for (const m of Object.values(malhas)) m.count = 0;
      onde.clear(); anel.visible = false;
      const por = (n, cor) => { const m = malhas[n]; m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, cor); };
      for (const p of lista) {
        if (p.idade < 2) continue;                                   // bebes ficam em casa
        if (!destinos.has(p.id)) destinos.set(p.id, [p.trabalhoX ?? p.x, p.trabalhoY ?? p.y]);
        // em dia de festa todos vao para a praca, em roda
        const roda = sorte(p.id, 13) * 6.283, raio = 1 + sorte(p.id, 14) * 1.8;
        const [dx, dy] = praca ? [praca.x + Math.cos(roda) * raio, praca.y + Math.sin(roda) * raio] : destinos.get(p.id);
        const s = sorte(p.id, 1), sai = 6 + s * 1.6, volta = 17 + sorte(p.id, 2) * 2.5, casa = casas.get(p.casaId);
        const hx = p.x + (casa ? casa.largura / 2 : 0) + (s - 0.5) * 0.9, hy = p.y + (casa ? casa.altura / 2 + 0.4 : 0.6);
        const tx = dx + 0.5 + (sorte(p.id, 11) - 0.5) * 2.4, ty = dy + 0.5 + sorte(p.id, 12) * 1.1;
        const ida = suave(sai, sai + 2, hora) - suave(volta, volta + 2, hora), lado = Math.sin(ida * Math.PI) * (s - 0.5) * 1.4;
        const d = Math.hypot(tx - hx, ty - hy) || 1;
        let x = hx + (tx - hx) * ida + (ty - hy) / d * lado, y = hy + (ty - hy) * ida - (tx - hx) / d * lado;
        let andando = ida > 0.02 && ida < 0.98, giro = Math.atan2(tx - hx, ty - hy) + (hora > 12 ? Math.PI : 0);
        if (ida > 0.98 || p.idade < 8) {                             // trabalha ou brinca em volta
          const r = p.idade < 8 ? 0.7 : 0.35, v = p.idade < 8 ? 0.5 : 0.12;
          x += Math.sin(tempo * v + s * 40) * r; y += Math.cos(tempo * v * 0.8 + s * 70) * r * 0.7;
          giro = p.idade < 8 ? Math.atan2(Math.cos(tempo * v + s * 40), -Math.sin(tempo * v * 0.8 + s * 70)) : s * 2 - 0.4;
          andando = andando || p.idade < 8;
        }
        if (hora < sai - 0.4 || hora > volta + 2.6) continue;        // dormindo
        const t = 1.15 * (p.idade < 15 ? 0.55 + p.idade / 33 : 1), a = veste(p);
        o.position.set(x - N / 2, Math.max(terreno.altura(x, y), 0.04) + (andando ? Math.abs(Math.sin(tempo * 7 + s * 9)) * 0.04 : 0), y - N / 2);
        o.rotation.set(0, giro, andando ? Math.sin(tempo * 7 + s * 9) * 0.08 : 0); o.scale.setScalar(t); o.updateMatrix();
        por('pernas', c.set(B)); por(a.mulher ? 'vestido' : 'tunica', a.roupa); por('rosto', a.pele); por(a.mulher ? 'longo' : 'curto', p.idade > 58 ? c.set('#dcdcd4') : a.cabelo);
        onde.set(p.id, o.position.clone());
        if (p.id === this.escolhida) { anel.visible = true; anel.position.copy(o.position); anel.position.y += 0.03; }
      }
      for (const m of Object.values(malhas)) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
  };
}
