// Chuva, neve caindo, neblina e ceu fechado, a partir de mundo.tempo.
import * as THREE from './lib/three.module.js';
import { comum } from './neve.js';

const ALVO = {   // quanto de cada coisa em cada tempo
  sol: {}, nublado: { cinza: 0.55 }, chuva: { chuva: 0.6, cinza: 0.75, vento: 0.5 }, tempestade: { chuva: 1, cinza: 1, vento: 1.4 },
  neve: { neve: 1, cinza: 0.6, vento: 0.2 }, neblina: { nevoa: 1, cinza: 0.45 },
};

export function criarClima() {
  const GOTAS = 1500, FLOCOS = 1300, grupo = new THREE.Group();
  const u = { uTempo: comum.uTempo, uCentro: { value: new THREE.Vector3() }, uCaixa: { value: new THREE.Vector3(30, 20, 30) }, uForca: { value: 0 }, uTam: { value: 2 } };
  const nuvem = (n, pontas, vertex, fragment) => {
    const s = new Float32Array(n * pontas * 3), p = new Float32Array(n * pontas);
    for (let i = 0; i < n; i++) { const r = [Math.random(), Math.random(), Math.random()]; for (let k = 0; k < pontas; k++) { s.set(r, (i * pontas + k) * 3); p[i * pontas + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s, 3)); g.setAttribute('ponta', new THREE.BufferAttribute(p, 1));
    const f = { value: 0 }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, uForca: f }, vertexShader: vertex, fragmentShader: fragment });
    const o = new (pontas === 2 ? THREE.LineSegments : THREE.Points)(g, m); o.frustumCulled = false; grupo.add(o); return { o, f };
  };
  const base = 'attribute float ponta; uniform float uTempo,uForca,uTam; uniform vec3 uCentro,uCaixa; varying float vA;';
  const chuva = nuvem(GOTAS, 2, `${base}
    void main(){ vec3 q=position; vec3 v=vec3(.35,-2.1,.12); float some=step(fract(q.x*91.7),uForca);
      vec3 w=(fract(q + v*uTempo*(.8+.3*q.z) - uCentro/uCaixa)-.5)*uCaixa; w+=uCentro+vec3(0.,uCaixa.y*.35,0.)+ponta*vec3(-.07,.42,-.024)*uCaixa.y*.05;
      vA=some*(ponta<.5?.55:.15); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
  'varying float vA; void main(){ if(vA<.02) discard; gl_FragColor=vec4(.62,.76,.86,vA); }');
  const flocos = nuvem(FLOCOS, 1, `${base}
    void main(){ vec3 q=position; float some=step(fract(q.x*91.7),uForca);
      vec3 w=(fract(q + vec3(.012,-.11,.006)*uTempo*(.7+.6*q.z) + vec3(sin(uTempo*.7+q.y*40.),0.,cos(uTempo*.6+q.x*40.))*.008 - uCentro/uCaixa)-.5)*uCaixa;
      w+=uCentro+vec3(0.,uCaixa.y*.35,0.); vA=some; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_PointSize=uTam*(q.z>.7?2.:1.); }`,
  'varying float vA; void main(){ if(vA<.5) discard; gl_FragColor=vec4(.95,.97,1.,.92); }');

  const e = { chuva: 0, neve: 0, cinza: 0, nevoa: 0, vento: 0, chao: 0 }; let alvo = {}, primeira = true, raios = false, proximo = 6;
  return {
    grupo, estado: e, clarao: 0, aoTrovejar: null,
    /** Quanto o tempo atrasa quem anda: 1 = normal. */
    get passo() { return 1 - 0.3 * e.chuva - 0.35 * e.neve; },
    atualizar(mundo) {
      raios = mundo.tempo?.tipo === 'tempestade';
      const t = mundo.tempo, f = Math.min(1, Math.max(0, t?.forca ?? 0.7));
      alvo = Object.fromEntries(Object.entries(ALVO[t?.tipo] || {}).map(([k, v]) => [k, v * (0.5 + 0.5 * f)]));
      if (primeira) { for (const k in e) e[k] = alvo[k] || 0; primeira = false; }
    },
    quadro(dt, camera, prop) {
      // raio: dois clarões seguidos; o trovao chega depois, conforme a distancia
      this.clarao = Math.max(0, this.clarao - dt * 3.2);
      if (raios && e.chuva > 0.5 && (proximo -= dt) < 0) { proximo = 7 + Math.random() * 16; const longe = Math.random(); this.clarao = 1 - longe * 0.6; this.aoTrovejar?.(1 - longe * 0.55, 0.5 + longe * 3); }
      const q = 1 - Math.exp(-dt * 0.6);
      for (const k of ['chuva', 'neve', 'cinza', 'nevoa', 'vento']) e[k] += ((alvo[k] || 0) - e[k]) * q;
      e.chao += ((e.neve > 0.3 ? 1 : 0) - e.chao) * (1 - Math.exp(-dt * 0.12));   // a neve do chao junta e derrete devagar
      comum.uMolhado.value += ((e.chuva > 0.15 ? 1 : 0) - comum.uMolhado.value) * (1 - Math.exp(-dt * 0.25));
      comum.uChuva.value = e.chuva; comum.uNuvem.value = 1 - e.cinza * 0.8; comum.uVento.value = 0.7 + e.vento * 1.6;
      const l = Math.min(110, camera.vao * Math.max(1, prop) * 1.5);
      u.uCentro.value.copy(camera.centro); u.uCaixa.value.set(l, Math.min(60, camera.vao * 1.4), l); u.uTam.value = camera.vao < 30 ? 2 : 1;
      chuva.f.value = e.chuva; flocos.f.value = e.neve; chuva.o.visible = e.chuva > 0.02; flocos.o.visible = e.neve > 0.02;
    },
  };
}
