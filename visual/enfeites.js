// Detalhes que dao vida ao vale: pedras, moitas, juncos, espantalhos, passaros
// e a luz das janelas no chao. Nao fazem parte da simulacao.
import * as THREE from './lib/three.module.js';
import { materialNeve, comum } from './neve.js';
import { lampiao } from './estacoes.js';
import { peca, caixa, juntar, sorte } from './geometria.js';

export function criarEnfeites(t, terreno) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), tipo = (k) => t.tipos[t.tipo[k]];
  const pedra = (r, x, z, c) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, 0.7, 1); return peca(g, c, x, r * 0.4, z, r * 40); };
  const formas = {
    pedras: juntar([pedra(0.13, 0, 0, '#9aa08c'), pedra(0.08, 0.15, 0.06, '#84907d'), pedra(0.05, -0.12, 0.1, '#b0b39a')]),
    moita: juntar([[0.15, 0, 0, '#6f9a35'], [0.11, 0.14, 0.05, '#8fb53c'], [0.1, -0.12, 0.07, '#5c8733']].flatMap(([r, x, z, c]) => [peca(new THREE.IcosahedronGeometry(r, 1), c, x, r * 0.75, z)]).concat([0, 1, 2, 3, 4].map((i) => caixa(0.035, 0.035, 0.035, i % 2 ? '#d8433f' : '#f27a9b', Math.cos(i * 1.4) * 0.13, 0.14 + (i % 3) * 0.03, Math.sin(i * 1.4) * 0.12)))),
    junco: juntar([0, 1, 2, 3, 4, 5].flatMap((i) => { const x = Math.cos(i * 2.1) * 0.05 * (1 + i % 3), z = Math.sin(i * 2.1) * 0.05 * (1 + i % 3), a = 0.24 + (i % 3) * 0.07; return [caixa(0.022, a, 0.022, i % 2 ? '#7f9a45' : '#5f8a3f', x, 0, z), ...(i % 2 ? [caixa(0.035, 0.08, 0.035, '#7a4a28', x, a - 0.02, z)] : [])]; })),
    fetos: juntar([0, 1, 2, 3, 4].map((i) => caixa(0.05, 0.17, 0.03, i % 2 ? '#3f7a45' : '#55944b', Math.cos(i * 1.26) * 0.06, 0, Math.sin(i * 1.26) * 0.06, i * 1.26, 0.5))),
  };
  const lista = Object.fromEntries(Object.keys(formas).map((n) => [n, []]));
  for (let k = 0; k < N * N; k++) {
    const s = sorte(k, 60), x = k % N + 0.15 + sorte(k, 61) * 0.7, y = ((k / N) | 0) + 0.15 + sorte(k, 62) * 0.7, m = terreno.molhado(x, y), tp = tipo(k);
    if (m.agua || m.riacho) continue;
    let n = null;
    const margem = [[0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]].some(([i, j]) => terreno.molhado(x + i, y + j).agua);
    if (margem) n = s < 0.42 ? 'junco' : s < 0.56 ? 'pedras' : null;
    else if (tp === 'campina') n = s < 0.03 ? 'moita' : s < 0.045 ? 'pedras' : null;
    else if (tp === 'pantano') n = s < 0.5 ? 'junco' : null;
    else if (tp.startsWith('floresta')) n = s < 0.12 ? 'fetos' : s < 0.15 ? 'pedras' : s < 0.17 ? 'moita' : null;
    else if (tp === 'rocha') n = s < 0.3 ? 'pedras' : null;
    if (n) lista[n].push({ k, x, y, s });
  }
  const malhas = {};
  for (const n in formas) {
    const l = lista[n], m = malhas[n] = new THREE.InstancedMesh(formas[n], materialNeve({ vertexColors: true }, { vento: n === 'junco' }), l.length); m.castShadow = n !== 'fetos'; m.receiveShadow = true; m.frustumCulled = false; grupo.add(m);
  }
  const espantalho = new THREE.InstancedMesh(juntar([caixa(0.045, 0.62, 0.045, '#8a5a30'), caixa(0.5, 0.04, 0.04, '#8a5a30', 0, 0.36, 0), caixa(0.2, 0.2, 0.11, '#3f6fc4', 0, 0.22, 0), caixa(0.14, 0.08, 0.09, '#3f6fc4', -0.16, 0.33, 0), caixa(0.14, 0.08, 0.09, '#3f6fc4', 0.16, 0.33, 0), caixa(0.14, 0.13, 0.13, '#e6c56a', 0, 0.45, 0), peca(new THREE.ConeGeometry(0.15, 0.14, 8), '#a8743a', 0, 0.64, 0), caixa(0.06, 0.05, 0.05, '#f2c94e', -0.26, 0.33, 0), caixa(0.06, 0.05, 0.05, '#f2c94e', 0.26, 0.33, 0)]), materialNeve({ vertexColors: true }), 120);
  espantalho.castShadow = true; espantalho.frustumCulled = false; espantalho.count = 0; grupo.add(espantalho);

  // luz das janelas no chao, a noite
  const brilho = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, uniforms: { uNoite: comum.uNoite, uTempo: comum.uTempo },
    vertexShader: 'attribute float aceso; varying float vA; varying vec2 vP; varying float vF; void main(){ vA=aceso; vP=uv-.5; vec4 w=instanceMatrix*vec4(position,1.); vF=instanceMatrix[3].x*7.; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec2 vP; varying float vF,vA; uniform float uNoite,uTempo; void main(){ float d=1.-smoothstep(.05,.5,length(vP)); gl_FragColor=vec4(vec3(1.,.55,.2)*d*d*uNoite*vA*(.5+.05*sin(uTempo*5.+vF)),1.); }',
  }), 400);
  const aceso = new THREE.InstancedBufferAttribute(new Float32Array(400), 1), donos = []; brilho.geometry.setAttribute('aceso', aceso);
  brilho.count = 0; brilho.frustumCulled = false; grupo.add(brilho);

  // passaros
  const asa = (d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.07, 0, 0, 0.09, d * 0.3, 0, -0.03], 3)); return g; };
  const penas = new THREE.MeshBasicMaterial({ color: '#f4f1e6', side: THREE.DoubleSide }), passaros = Array.from({ length: 9 }, (_, i) => {
    const p = new THREE.Group(); p.e = new THREE.Mesh(asa(-1), penas); p.d = new THREE.Mesh(asa(1), penas); p.add(p.e, p.d); p.i = i; grupo.add(p); return p;
  });

  let bloqueio = '';
  return {
    grupo,
    atualizar(mundo) {
      const cb = `${mundo.construcoes.length}|${mundo.construcoes.map((b) => b.estado[0] + b.largura * b.altura).join('')}|${mundo.campos.map((f) => `${f.id}${f.estagio}${f.x},${f.y},${f.largura}x${f.altura}`).join()}|${mundo.caminhos.length}|${(mundo.jazidas || []).filter((q) => q.resta > 0).length}`;
      if (cb === bloqueio) return; bloqueio = cb;
      const cheio = new Set(mundo.caminhos.map((p) => p.y * N + p.x));
      for (const l of [mundo.construcoes, mundo.campos]) for (const b of l) for (let y = -0; y < b.altura; y++) for (let x = 0; x < b.largura; x++) cheio.add((b.y + y) * N + b.x + x);
      for (const q of mundo.jazidas || []) if (q.resta > 0) cheio.add((q.y | 0) * N + (q.x | 0));
      for (const n in malhas) {
        const m = malhas[n]; m.count = 0;
        for (const e of lista[n]) { if (cheio.has(e.k)) continue; o.position.set(e.x - N / 2, terreno.altura(e.x, e.y) - 0.01, e.y - N / 2); o.rotation.y = e.s * 99; o.scale.setScalar(0.8 + sorte(e.k, 63) * 0.6); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); }
        m.instanceMatrix.needsUpdate = true;
      }
      o.scale.setScalar(1); espantalho.count = 0;
      for (const f of mundo.campos) if (['broto', 'verde', 'maduro'].includes(f.estagio) && espantalho.count < 120) { const x = f.x + f.largura / 2, y = f.y + f.altura / 2; o.position.set(x - N / 2, terreno.altura(x, y), y - N / 2); o.rotation.y = 0.5 + sorte(f.id, 9) * 0.6; o.updateMatrix(); espantalho.setMatrixAt(espantalho.count++, o.matrix); }
      brilho.count = 0; o.rotation.y = 0;
      for (const b of mundo.construcoes) if (b.estado === 'pronta' && ['casa', 'oficina', 'igreja', 'forno', 'tecelagem', 'defumadouro', 'guilda'].includes(b.tipo) && brilho.count < 400) {
        const [i, j] = [[0, 1], [-1, 0], [0, -1], [1, 0]][b.rotacao || 0], x = b.x + b.largura / 2 + i * 0.75, y = b.y + b.altura / 2 + j * 0.75;
        o.position.set(x - N / 2, terreno.altura(x, y) + 0.05, y - N / 2); o.updateMatrix(); donos[brilho.count] = b.id; brilho.setMatrixAt(brilho.count++, o.matrix);
      }
      espantalho.instanceMatrix.needsUpdate = brilho.instanceMatrix.needsUpdate = true;
    },
    quadro(tempo, hora, noite, camera, fechado) {
      brilho.visible = noite > 0.05;
      if (brilho.visible) { for (let i = 0; i < brilho.count; i++) aceso.array[i] = lampiao(donos[i], hora, noite); aceso.needsUpdate = true; }
      for (const p of passaros) {
        p.visible = noite < 0.4 && fechado < 0.6; if (!p.visible) continue;
        const b = (p.i / 3) | 0, a = tempo * (0.09 + b * 0.02) + b * 2.1 - (p.i % 3) * 0.05, r = 13 + b * 7 + (p.i % 3) * 0.8, cx = t.inicio.x - N / 2 - 6 + b * 5, cz = t.inicio.y - N / 2 + b * 4;
        p.position.set(cx + Math.cos(a) * r, 6 + b * 1.6 + Math.sin(tempo * 0.5 + p.i) * 0.4, cz + Math.sin(a) * r * 0.8); p.rotation.y = -a;
        const w = Math.sin(tempo * 7 + p.i * 2) * (Math.sin(tempo * 0.7 + p.i) > -0.2 ? 0.6 : 0.1); p.e.rotation.z = -w; p.d.rotation.z = w;
      }
    },
  };
}
