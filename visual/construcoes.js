// Construcoes da vila norueguesa medieval: toras, turfa, estacas e igreja de madeira.
import * as THREE from './lib/three.module.js';
import { materialNeve, comum } from './neve.js';
import { peca, caixa, telhado, juntar, sorte } from './geometria.js';

const TORA = '#76553a', TORA2 = '#6a4a31', ALCATRAO = '#5f4229', TURFA = '#6d7f3d', PEDRA = '#8b877d', TABUA = '#8f7a5c', TELHA = '#75604a';

function toras(l, p, a, cor, y) {
  const n = Math.round(a / 0.07), r = [];
  for (let i = 0; i < n; i++) r.push(caixa(l + (i % 2) * 0.05, a / n * 0.96, p + ((i + 1) % 2) * 0.05, i % 2 ? cor : TORA2, 0, y + i * a / n, 0));
  return r;
}
const PORTA = '#2e2017', LUZ = '#ffd27a';
const janela = (x, y, z, l = 0.09, a = 0.08) => peca(new THREE.BoxGeometry(l * 1.2, a * 1.2, 0.05), LUZ, x, y, z);

const MODELOS = {
  casa: () => ({
    corpo: [caixa(1.62, 0.5, 0.82, PEDRA, 0, -0.42, 0), ...toras(1.52, 0.72, 0.4, TORA, 0.08), ...telhado(1.78, 0.98, 0.46, 0.09, TURFA, TORA2, 0.47),
      caixa(0.2, 0.31, 0.03, PORTA, -0.2, 0.08, 0.385), caixa(0.14, 0.1, 0.14, PEDRA, 0.2, 0.92, 0),
      caixa(0.42, 0.13, 0.16, TABUA, 0.55, 0, 0.62), caixa(0.36, 0.07, 0.13, '#a48b66', 0.55, 0.13, 0.62)],
    luz: [janela(0.22, 0.3, 0.385), janela(0.5, 0.3, 0.385), janela(-0.52, 0.3, 0.385)], fumaca: [0.2, 1.08, 0],
  }),
  celeiro: () => ({
    corpo: [caixa(1.72, 0.5, 1.12, PEDRA, 0, -0.42, 0), caixa(1.64, 0.55, 1.02, TABUA, 0, 0.08, 0), ...telhado(1.9, 1.3, 0.62, 0.07, TELHA, TABUA, 0.62),
      caixa(0.46, 0.42, 0.04, PORTA, 0, 0.08, 0.515), ...[-0.7, -0.42, 0.42, 0.7].map((x) => caixa(0.05, 0.55, 0.04, ALCATRAO, x, 0.08, 0.52)),
      peca(new THREE.ConeGeometry(0.2, 0.34, 8), '#c4a45a', 0.72, 0.17, 0.78)],
  }),
  armazem: () => ({   // stabbur, erguido em estacas contra ratos
    corpo: [...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].map(([x, z]) => caixa(0.1, 0.72, 0.1, PEDRA, x * 0.42, -0.45, z * 0.34)),
      caixa(1.12, 0.06, 0.92, ALCATRAO, 0, 0.26, 0), ...toras(0.98, 0.78, 0.34, TORA, 0.32), caixa(1.2, 0.06, 1, ALCATRAO, 0, 0.66, 0),
      ...toras(1.12, 0.92, 0.28, TORA, 0.72), ...telhado(1.38, 1.14, 0.5, 0.09, TURFA, TORA2, 0.98), caixa(0.2, 0.27, 0.03, PORTA, 0, 0.32, 0.42), caixa(0.24, 0.13, 0.16, PEDRA, 0, 0, 0.62)],
  }),
  oficina: () => ({
    corpo: [caixa(1.2, 0.86, 0.9, PEDRA, 0, -0.42, 0), ...telhado(1.36, 1.06, 0.44, 0.08, TELHA, TORA2, 0.44), caixa(0.24, 0.95, 0.24, '#77736b', 0.42, 0.2, -0.12),
      caixa(0.36, 0.34, 0.03, PORTA, -0.2, 0.04, 0.455), caixa(0.14, 0.12, 0.1, '#33363a', 0.36, 0, 0.72)],
    luz: [peca(new THREE.BoxGeometry(0.2, 0.18, 0.02), '#ff8a3a', -0.2, 0.16, 0.475)], fumaca: [0.42, 1.2, -0.12],
  }),
  igreja: () => ({    // stavkirke: telhados em degraus
    corpo: [caixa(1.8, 0.5, 1.3, PEDRA, 0, -0.42, 0), caixa(1.66, 0.34, 1.16, ALCATRAO, 0, 0.08, 0), ...telhado(1.86, 1.42, 0.42, 0.06, TELHA, ALCATRAO, 0.4),
      caixa(1.24, 0.6, 0.7, ALCATRAO, 0, 0.5, 0), ...telhado(1.46, 0.94, 0.62, 0.06, TELHA, ALCATRAO, 1.08),
      caixa(0.46, 0.5, 0.46, ALCATRAO, 0, 1.5, 0), peca(new THREE.ConeGeometry(0.44, 0.34, 4), TELHA, 0, 2.15, 0, Math.PI / 4),
      caixa(0.24, 0.3, 0.24, ALCATRAO, 0, 2.2, 0), peca(new THREE.ConeGeometry(0.25, 0.85, 4), TELHA, 0, 2.9, 0, Math.PI / 4),
      caixa(0.03, 0.26, 0.03, '#c9b27a', 0, 3.3, 0), caixa(0.13, 0.03, 0.03, '#c9b27a', 0, 3.43, 0),
      caixa(0.36, 0.36, 0.3, ALCATRAO, 0, 0.08, 0.68), peca(new THREE.ConeGeometry(0.34, 0.32, 4), TELHA, 0, 0.6, 0.68, Math.PI / 4), caixa(0.17, 0.27, 0.03, PORTA, 0, 0.08, 0.84),
      ...[-1, 1].map((d) => caixa(0.04, 0.3, 0.04, '#c9b27a', d * 0.72, 1.62, 0, 0, 0, -d * 0.6))],
    luz: [-0.45, -0.15, 0.15, 0.45].map((x) => janela(x, 0.98, 0.36, 0.07, 0.12)),
  }),
  pier: () => ({
    corpo: [caixa(0.62, 0.06, 2, TABUA, 0, 0.14, 0), ...[-0.9, -0.3, 0.3, 0.9].flatMap((z) => [-0.28, 0.28].map((x) => caixa(0.07, 0.75, 0.07, ALCATRAO, x, -0.45, z))),
      ...barco(0.62, 0.35)],
  }),
};
export function barco(x = 0, z = 0) {
  return [caixa(0.2, 0.09, 0.8, TORA, x, 0.02, z), caixa(0.05, 0.12, 0.84, TABUA, x - 0.12, 0.05, z), caixa(0.05, 0.12, 0.84, TABUA, x + 0.12, 0.05, z),
    caixa(0.06, 0.22, 0.08, ALCATRAO, x, 0.04, z + 0.44), caixa(0.06, 0.22, 0.08, ALCATRAO, x, 0.04, z - 0.44), caixa(0.24, 0.03, 0.08, TABUA, x, 0.11, z)];
}

export function criarConstrucoes(terreno) {
  const N = terreno.N, grupo = new THREE.Group(), modelos = {}, vivas = new Map();
  const mat = materialNeve({ vertexColors: true }), velho = materialNeve({ vertexColors: true, color: '#c4c6c0' });
  const luz = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, toneMapped: false });
  const gObra = juntar([...[-0.7, 0, 0.7].flatMap((x) => [-0.42, 0.42].map((z) => caixa(0.05, 0.8, 0.05, '#b59a6c', x, 0, z))),
    ...[-0.42, 0.42].map((z) => caixa(1.5, 0.05, 0.05, '#b59a6c', 0, 0.78, z)), caixa(0.5, 0.12, 0.2, '#a48b66', 0.3, 0, 0.75)]);
  const modelo = (tipo) => {
    if (!modelos[tipo]) {
      const m = (MODELOS[tipo] || MODELOS.casa)();
      modelos[tipo] = { corpo: juntar(m.corpo), luz: m.luz && juntar(m.luz), fumaca: m.fumaca };
    }
    return modelos[tipo];
  };

  // fumaca das lareiras
  const MAX = 900, pf = new Float32Array(MAX * 3), geoF = new THREE.BufferGeometry();
  geoF.setAttribute('position', new THREE.BufferAttribute(pf, 3));
  const fases = new Float32Array(MAX); geoF.setAttribute('fase', new THREE.BufferAttribute(fases, 1));
  const matF = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...comum, uEscala: { value: 10 } },
    vertexShader: `attribute float fase; uniform float uTempo,uEscala; varying float vA;
      void main(){ float f=fract(fase+uTempo*.11); vec3 p=position; p.y+=f*2.3; p.x+=f*f*1.1+sin(f*7.+fase*20.)*.08;
      vA=(1.-f)*smoothstep(0.,.12,f); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); gl_PointSize=uEscala*(.16+f*.5); }`,
    fragmentShader: `uniform float uNoite; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d)*vA*.6; gl_FragColor=vec4(mix(vec3(.82),vec3(.2,.24,.33),uNoite),a); }`,
  });
  const fumaca = new THREE.Points(geoF, matF); fumaca.frustumCulled = false; grupo.add(fumaca);

  function atualizar(mundo) {
    const vistos = new Set(), focos = [];
    for (const b of mundo.construcoes) {
      vistos.add(b.id);
      const m = modelo(b.tipo), cx = b.x + b.largura / 2, cy = b.y + b.altura / 2;
      let v = vivas.get(b.id);
      if (!v) {
        v = new THREE.Group();
        let h = 0; for (const [i, j] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.4], [0, -0.4]]) h += terreno.altura(cx + i, cy + j) / 5;
        v.position.set(cx - N / 2, Math.max(h, 0.02), cy - N / 2);
        v.rotation.y = -(b.rotacao || 0) * Math.PI / 2 + (b.tipo === 'pier' ? 0 : (sorte(b.x, b.y) - 0.5) * 0.24);
        v.corpo = new THREE.Mesh(m.corpo, mat); v.corpo.castShadow = v.corpo.receiveShadow = true; v.add(v.corpo);
        v.obra = new THREE.Mesh(gObra, mat); v.obra.castShadow = true; v.add(v.obra);
        if (m.luz) { v.luz = new THREE.Mesh(m.luz, luz); v.add(v.luz); }
        v.updateMatrixWorld(); vivas.set(b.id, v); grupo.add(v);
      }
      const obra = b.estado === 'obra';
      v.obra.visible = obra; v.corpo.visible = !obra || b.progresso > 0.15;
      v.corpo.scale.y = obra ? Math.max(0.15, b.progresso * 0.8) : 1;
      v.corpo.material = b.estado === 'abandonada' ? velho : mat;
      if (v.luz) v.luz.visible = b.estado === 'pronta';
      if (m.fumaca && b.estado === 'pronta') focos.push(new THREE.Vector3(...m.fumaca).applyMatrix4(v.matrixWorld));
    }
    for (const [id, v] of vivas) if (!vistos.has(id)) { grupo.remove(v); vivas.delete(id); }
    let n = 0;
    focos.forEach((f, i) => { for (let q = 0; q < 6 && n < MAX; q++, n++) { pf.set([f.x, f.y, f.z], n * 3); fases[n] = q / 6 + sorte(i, q) * 0.13; } });
    geoF.setDrawRange(0, n); geoF.attributes.position.needsUpdate = geoF.attributes.fase.needsUpdate = true;
  }
  return { grupo, atualizar, quadro(noite, pxPorCelula) { luz.opacity = noite; matF.uniforms.uEscala.value = pxPorCelula; } };
}
