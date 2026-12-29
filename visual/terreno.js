// Chao: malha do relevo real a 5 m, com textura procedural (nao usa imagens).
import * as THREE from './lib/three.module.js';
import { comum, RUIDO, NEVE } from './neve.js';
import { sorte } from './geometria.js';
import { criarCorrente } from './rio.js';

const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const PX = 4;        // pixels por celula na mascara de agua
const PX_USO = 8;    // pixels por celula na camada de campos e caminhos

function desfocar(a, n, r) {
  const t = new Float32Array(a.length);
  for (let passo = 0; passo < 2; passo++) {
    for (const [de, para, e1, e2] of [[a, t, 1, n], [t, a, n, 1]]) {
      for (let j = 0; j < n; j++) {
        let s = 0;
        const em = (i) => de[j * e2 + Math.min(n - 1, Math.max(0, i)) * e1];
        for (let i = -r; i <= r; i++) s += em(i);
        for (let i = 0; i < n; i++) {
          para[j * e2 + i * e1] = s / (2 * r + 1);
          s += em(i + r + 1) - em(i - r);
        }
      }
    }
  }
  return a;
}

export function criarTerreno(t, fino) {
  const N = t.largura, M = fino.largura, meio = N / 2;
  const h16 = new Int16Array(bytes(fino.elevacao).buffer);
  const agua = bytes(fino.agua);
  const alt = Float32Array.from(h16, (v) => v / 100);  // decimetros -> celulas

  /** Altura do chao em unidades de cena; x, y em celulas. Usa os mesmos triangulos da malha. */
  function altura(x, y) {
    const a = Math.min(M - 1.001, Math.max(0, x * (M - 1) / N)), b = Math.min(M - 1.001, Math.max(0, y * (M - 1) / N));
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * M + i;
    if (u + v <= 1) return alt[k] + (alt[k + 1] - alt[k]) * u + (alt[k + M] - alt[k]) * v;
    return alt[k + M + 1] + (alt[k + M] - alt[k + M + 1]) * (1 - u) + (alt[k + 1] - alt[k + M + 1]) * (1 - v);
  }

  // --- mascara: R agua, G agua larga (profundidade), B riacho, A mata
  const Q = N * PX;
  const tela = new OffscreenCanvas(Q, Q), c = tela.getContext('2d', { willReadFrequently: true });
  const em = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : agua[y * N + x]);
  c.lineCap = 'round';
  const tracar = (classe, largura, corLinha) => {
    c.strokeStyle = corLinha; c.lineWidth = largura * PX; c.beginPath();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (em(x, y) !== classe) continue;
      const borda = x === 0 || y === 0 || x === N - 1 || y === N - 1;
      if (borda) { c.moveTo((x + 0.5) * PX, (y + 0.5) * PX); c.lineTo((x < 1 ? -1 : x > N - 2 ? N + 1 : x + 0.5) * PX, (y < 1 ? -1 : y > N - 2 ? N + 1 : y + 0.5) * PX); }
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]]) {
        if (em(x + dx, y + dy) < classe) continue;
        // evita o atalho diagonal quando ja ha ligacao reta
        if (dx && dy && (em(x + dx, y) >= classe || em(x, y + dy) >= classe)) continue;
        c.moveTo((x + 0.5) * PX, (y + 0.5) * PX); c.lineTo((x + dx + 0.5) * PX, (y + dy + 0.5) * PX);
      }
    }
    c.stroke();
  };
  tracar(1, 0.35, '#00f');
  c.globalCompositeOperation = 'lighter';
  tracar(2, 1.15, '#f00');
  const px = c.getImageData(0, 0, Q, Q).data;
  const R = new Float32Array(Q * Q), G = new Float32Array(Q * Q), B = new Float32Array(Q * Q), A = new Float32Array(Q * Q);
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    const k = y * Q + x, cl = agua[((y / PX) | 0) * N + ((x / PX) | 0)];
    R[k] = cl >= 3 ? 1 : 0; G[k] = cl >= 3 ? 1 : 0;
    B[k] = px[k * 4 + 2] / 255;
    A[k] = t.madeira[((y / PX) | 0) * N + ((x / PX) | 0)] / 100;
  }
  desfocar(R, Q, 3); desfocar(G, Q, 14); desfocar(B, Q, 1); desfocar(A, Q, 5);
  const rio = new Float32Array(Q * Q);
  for (let k = 0; k < Q * Q; k++) rio[k] = px[k * 4] / 255;
  desfocar(rio, Q, 1);
  const dados = new Uint8Array(Q * Q * 4);
  for (let k = 0; k < Q * Q; k++) {
    dados[k * 4] = Math.max(R[k], rio[k]) * 255; dados[k * 4 + 1] = G[k] * 255;
    dados[k * 4 + 2] = B[k] * 255; dados[k * 4 + 3] = A[k] * 255;
  }
  const textura = (d, n) => {
    const x = new THREE.DataTexture(d, n, n); x.magFilter = x.minFilter = THREE.LinearFilter; x.needsUpdate = true; return x;
  };
  const mascara = textura(dados, Q);

  // o rio corre um palmo abaixo das margens
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const q = Math.min(Q - 1, Math.round(j / (M - 1) * Q)) * Q + Math.min(Q - 1, Math.round(i / (M - 1) * Q)), k = j * M + i;
    alt[k] -= 0.17 * Math.min(1, Math.max(0, (rio[q] - 0.25) / 0.45)) * Math.min(1, Math.max(0, alt[k] / 0.3));
  }
  const corrente = criarCorrente({ N, PX, Q, classes: agua, altura, molhado: Uint8Array.from({ length: Q * Q }, (_, k) => (dados[k * 4] > 117 ? 1 : 0)) });

  // --- solo: R campina, G pantano, B charneca, A praia
  const solo = new Uint8Array(N * N * 4), id = (n) => t.tipos.indexOf(n);
  const canais = [id('campina'), id('pantano'), id('charneca'), id('praia')];
  t.tipo.forEach((v, k) => { const i = canais.indexOf(v); if (i >= 0) solo[k * 4 + i] = 255; });
  const texSolo = textura(solo, N);

  // --- campos e caminhos, repintados quando o mundo muda
  const telaUso = document.createElement('canvas'); telaUso.width = telaUso.height = N * PX_USO;
  const cu = telaUso.getContext('2d');
  const texUso = new THREE.CanvasTexture(telaUso);
  texUso.flipY = false; texUso.colorSpace = THREE.SRGBColorSpace; texUso.anisotropy = 4;

  const telaPedra = document.createElement('canvas'); telaPedra.width = telaPedra.height = N * PX_USO;
  const cp = telaPedra.getContext('2d'), texPedra = new THREE.CanvasTexture(telaPedra); texPedra.flipY = false;

  // --- malha
  const pos = new Float32Array(M * M * 3), uv = new Float32Array(M * M * 2), idx = new Uint32Array((M - 1) * (M - 1) * 6);
  const passo = N / (M - 1);  // estica meia celula para fechar a borda
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) {
    pos[k * 3] = i * passo - meio; pos[k * 3 + 1] = alt[k]; pos[k * 3 + 2] = j * passo - meio;
    uv[k * 2] = i / (M - 1); uv[k * 2 + 1] = j / (M - 1);
  }
  for (let j = 0, k = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) {
    const a = j * M + i; idx.set([a, a + M, a + 1, a + 1, a + M, a + M + 1], k); k += 6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, comum, { tMasc: { value: mascara }, tSolo: { value: texSolo }, tUso: { value: texUso }, tPedra: { value: texPedra }, tFluxo: { value: corrente.textura } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNor; varying vec2 vMapa;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vNor = normal; vMapa = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        #define TEM_TEMPO
        varying vec3 vMundo; varying vec3 vNor; varying vec2 vMapa;
        uniform sampler2D tMasc, tSolo, tUso; uniform vec3 uGrama; uniform float uTempo, uFlor, uChuva; uniform sampler2D tPedra, tFluxo; uniform float uCorre, uCheia, uGelo, uNoite, uSolVisivel; uniform vec2 uOlhar; uniform vec3 uCeu;
        ${RUIDO}\n${NEVE}
        float gAgua, gBeira; vec2 gOnda; float gRocha;
        /** Riscos que descem com a agua: ruido esticado no rumo da corrente. Duas camadas se revezam. */
        float riscos(vec2 q, vec2 v, float fr){
          vec2 d = v/max(length(v),.001); float s = 0., f1 = fract(uCorre*.45), f2 = fract(uCorre*.45+.5);
          for(int i=-2;i<=2;i++){ vec2 e = q + d*float(i)*.13;
            s += mix(ruido((e - v*(f2-.5)*1.7)*fr+5.3), ruido((e - v*(f1-.5)*1.7)*fr), 1.-abs(2.*f1-1.)); }
          return s*.2;
        }`)
      .replace('#include <color_fragment>', `
        vec4 m = texture2D(tMasc, vMapa); vec4 so = texture2D(tSolo, vMapa);
        vec3 nn = normalize(vNor); vec2 p = vMundo.xz; float hm = vMundo.y*10.;
        float g1 = fbm(p*.22), g2 = fbm(p*1.6), g3 = ruido(p*11.), g4 = ruido(vec2(p.x*26., p.y*17.));
        // grama: manchas grandes, tufos pequenos
        vec3 grama = uGrama * (.84 + .22*floor(g1*5.)/5. + .16*step(.5,g2));
        grama = mix(grama, uGrama*vec3(1.18,1.06,.72), smoothstep(.5,.72,fbm(p*.5+19.))*.45);
        // tufos e flores: um desenho pequeno por quadradinho do chao
        float detalhe = 1.-smoothstep(.1,.24,fwidth(p.x)+fwidth(p.y));
        vec2 qd = floor(p*3.2), qf = fract(p*3.2)-.5, qr = vec2(aleat(qd),aleat(qd+31.7))-.5;
        vec2 qp = qf-qr*.45; float qs = aleat(qd+7.3), qg = qp.x+qp.y;
        float tufo = step(.45,qs)*step(abs(abs(qp.x-qp.y)-.07-.25*max(0.,-qg)),.045)*step(abs(qg),.17);
        grama = mix(grama, grama*(qs>.74 ? vec3(1.3,1.24,.95) : vec3(.62,.76,.74)), tufo*detalhe);
        float flor = step(.93,qs)*step(.42,ruido(p*.35+5.))*step(length(qp),.12)*step(.75,uFlor)*detalhe;
        float qc = aleat(qd+91.); vec3 petala = qc<.3 ? vec3(.9,.25,.4) : qc<.6 ? vec3(.95,.72,.1) : qc<.8 ? vec3(.9,.88,.75) : vec3(.45,.25,.8);
        grama = mix(grama, petala, flor);
        vec3 chaoMata = mix(vec3(.13,.24,.1), vec3(.24,.3,.1), step(.5,g2));
        vec3 cor = mix(grama, chaoMata, smoothstep(.18,.55,m.a)*.85);
        cor = mix(cor, vec3(.27,.25,.1)*(.7+.6*g3), so.g*.75);
        cor = mix(cor, mix(vec3(.33,.22,.2),vec3(.38,.34,.18),g2*1.6)*(.7+.5*g3), so.b*.8);
        // rocha nas encostas fortes, com camadas e rachaduras
        float incl = 1. - nn.y;
        gRocha = smoothstep(.24,.36, incl + (g2-.45)*.22 + (g3-.5)*.06);
        float faixa = ruido(vec2(vMundo.y*2.6 + g1*3., (p.x+p.y)*.12));
        vec3 rocha = mix(vec3(.24,.3,.28), vec3(.5,.52,.42), step(.5,faixa*.6+g2*.6)) * (.72+.4*g3);
        cor = mix(cor, rocha, gRocha*.9);
        // margem: cascalho claro e faixa umida
        float raso = 1.-smoothstep(.02,.16,incl);
        float margem = smoothstep(.06,.4,m.r + (g2-.45)*.2);
        cor = mix(cor, vec3(.66,.58,.34)*(.85+.25*step(.5,g3)), margem*mix(.35,.9,raso));
        // campos e caminhos
        vec4 uso = texture2D(tUso, vMapa);
        cor = mix(cor, uso.rgb*(.82+.3*g3), uso.a);
        // calcamento: lajes claras e irregulares
        float pd = texture2D(tPedra, vMapa).a;
        vec2 lj = p*vec2(3.4,4.6); lj.x += step(1.,mod(lj.y,2.))*.5; vec2 li = floor(lj), lf = fract(lj);
        float junta = detalhe*(1.-step(.09,min(lf.x,lf.y)*.9)); float lv = aleat(li);
        vec3 laje = (lv<.12 ? vec3(.42,.5,.26) : lv<.24 ? vec3(.66,.58,.34) : vec3(.58,.66,.36))*(.92+.16*aleat(li+3.));
        cor = mix(cor, mix(laje, vec3(.24,.34,.2), junta), step(.42, pd+(g3-.5)*.25));
        // neve
        float nv = neveEm(vMundo, nn.y + .12);
        cor = mix(cor, vec3(1.02,1.08,1.16)*(.95+.07*step(.5,g2)), nv*(1.-.3*uso.a)*(1.-.35*smoothstep(.3,.7,m.a)));
        // agua
        float ag = smoothstep(.485-.055*uCheia,.54-.055*uCheia, m.r), ri = smoothstep(.25,.6,m.b)*(1.-ag);
        float fundo = smoothstep(.5,1.,m.g);
        float perto = 1.-smoothstep(.04,.16,fwidth(p.x)+fwidth(p.y));   // de longe, agua lisa
        float w1 = fbm(p*.9 + vec2(uTempo*.12, uTempo*.05)), w2 = fbm(p*2.7 - vec2(uTempo*.1, uTempo*.16));
        vec4 fx = texture2D(tFluxo, vMapa); vec2 cv = (fx.rg-.5)*4.; float vel = length(cv), corre = smoothstep(.06,.3,vel), fundura = fx.b*4.;
        // o fundo aparece no raso e some no fundo
        vec3 leito = mix(vec3(.42,.46,.3), vec3(.3,.4,.3), step(.5,ruido(p*7.)))*(.85+.25*step(.62,g3));
        float raso2 = exp(-fundura*mix(2.1,3.4,corre)), fd = floor((1.-raso2)*6.+g3*.6)/6.;
        vec3 mar = mix(leito, vec3(.07,.37,.41), smoothstep(.1,.62,fd)); mar = mix(mar, vec3(.02,.14,.25), max(smoothstep(.75,1.05,fd)*.55, floor(fundo*5.)/5.));
        mar = mix(mar, vec3(.27,.27,.17), uCheia*corre*.45);                       // cheia traz barro
        mar *= .92+.16*step(.5,w1);
        // reflexo da margem do outro lado, tremido, e do ceu
        vec2 trem = vec2(w2-.5,w1-.5)*.35; float refl = 0.; vec3 corR = uCeu;
        for(int i=3;i>=1;i--){ float s = float(i)*.3; vec4 mm = texture2D(tMasc, vMapa + (uOlhar*s+trem)/192.); if(mm.r<.46){ refl = 1.-s*.75; corR = mix(vec3(.13,.24,.11), vec3(.03,.13,.1), smoothstep(.15,.5,mm.a)); } }
        mar = mix(mar, corR, mix(.14, .5*refl, step(.01,refl))*mix(.45,1.,smoothstep(.1,.5,fd)));
        // corrente: riscos claros e escuros que andam com a agua
        float rs = riscos(p, cv, 6.5), rf = riscos(p+7., cv, 13.);
        mar *= 1.-.16*corre*perto*step(rs,.4);
        mar += vec3(.09,.16,.15)*corre*perto*step(.6-.05*min(vel,1.6),rs);
        // espuma das pedras e corredeiras, e a que se junta na margem
        float branca = fx.a*corre, beira = smoothstep(.44,.5,m.r)*(1.-smoothstep(.53,.62,m.r))*smoothstep(.36,.6,w2+.16*sin(uTempo*.8+g1*20.));
        float espuma = max(step(.8-branca*.36, rf)*step(.05,branca), step(.62,rs*.6+rf*.5)*step(1.15,vel)*corre);
        mar = mix(mar, vec3(.74,.84,.84), max(espuma*.85*mix(.5,1.,perto), beira*mix(.25,.45,perto)*(1.-corre*.6)));
        // agua parada: ondulacao; e o brilho do sol
        mar += vec3(.08,.14,.14)*step(.66,w2+w1*.25)*perto*(1.-corre);
        vec2 bq = floor(p*15.); float br = step(.985,aleat(bq+floor(uTempo*2.2+aleat(bq)*5.)))*step(.5,w2+.1);
        mar += vec3(.75,.7,.5)*br*uSolVisivel*perto;
        // gelo: comeca na margem e na agua parada; onde corre forte nao fecha
        float gl = uGelo*(1.-smoothstep(-.1,.12, fundura - .85*uGelo*(1.-.72*smoothstep(.15,.9,vel)) + (g2-.45)*.5))*step(vMundo.y, 9.);
        float racha = step(abs(ruido(p*2.3)-.5),.018)+step(abs(ruido(p*3.7+9.)-.5),.012);
        mar = mix(mar, mix(vec3(.72,.86,.92), vec3(.5,.7,.8), min(racha,1.))*(.94+.08*step(.5,g2)), step(.5,gl));
        // pingos de chuva: aneis que abrem na agua
        vec2 gq = floor(p*2.6), gf = fract(p*2.6)-.5; float gt = fract(uTempo*1.1+aleat(gq)*7.), gr = length(gf-(vec2(aleat(gq+3.),aleat(gq+9.))-.5)*.4);
        mar += vec3(.16,.2,.2)*uChuva*detalhe*step(abs(gr-gt*.3),.035)*(1.-gt);
        cor *= 1.-.2*uMolhado*(1.-nv);
        cor = mix(cor, mar, ag);
        cor = mix(cor, mix(vec3(.16,.3,.32), vec3(.75,.82,.84), smoothstep(.12,.4,incl)*(.3+.55*ruido(vec2(p.x*7.,p.y*7.)+vec2(0.,vMundo.y*9.+uCorre*4.)))), ri*.9);
        gBeira = m.r; gAgua = max(ag, ri); gOnda = ((vec2(w1,w2)-.47)*.2 + cv*(rs-.5)*.25*corre)*perto*(1.-step(.5,gl));
        diffuseColor.rgb = cor*nuvens(vMundo);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .55, gAgua);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 1.-smoothstep(.12,.3,gBeira);')   // sem contorno de quina na agua e na margem
      .replace('#include <normal_fragment_maps>', `
        vec2 b = vec2(ruido(p*6.+3.1)-ruido(p*6.+vec2(3.6,3.1)), ruido(p*6.+9.)-ruido(p*6.+vec2(9.,9.5)));
        vec3 d = mix(vec3(b.x,0.,b.y)*mix(.35,1.1,gRocha), vec3(gOnda.x,0.,gOnda.y), gAgua);
        normal = normalize(mix(normal, (viewMatrix*vec4(0.,1.,0.,0.)).xyz, ag) + (viewMatrix*vec4(d,0.)).xyz);   // a agua e plana, mesmo com o leito cavado`);
  };
  const chao = new THREE.Mesh(geo, mat); chao.receiveShadow = true;   // nao projeta: no inverno a encosta deixaria o vale todo no escuro

  // --- laterais do bloco, como uma maquete cortada
  const base = -7, lp = [], lc = [], ln = [];
  const terra = new THREE.Color('#8a6d4c'), pedra = new THREE.Color('#7d776d'), funda = new THREE.Color('#55504a');
  const marC = new THREE.Color('#2b7a90'), marF = new THREE.Color('#174a60');
  const lado = (k0, k1, n) => {
    const p0 = pos.subarray(k0 * 3, k0 * 3 + 3), p1 = pos.subarray(k1 * 3, k1 * 3 + 3);
    const mar = p0[1] < 0.09 && p1[1] < 0.09;
    const niveis = mar ? [[0, marC], [-4, marF], [-4, pedra], [base, funda]] : [[0, terra], [-0.7, terra], [-0.7, pedra], [base, funda]];
    const y = (p, i) => (i === 3 ? base : mar ? p[1] + niveis[i][0] : p[1] + niveis[i][0]);
    for (const [a, b] of [[0, 1], [2, 3]]) {
      const v = [[p0, a], [p0, b], [p1, a], [p1, a], [p0, b], [p1, b]];
      for (const [p, i] of v) { lp.push(p[0], y(p, i), p[2]); const q = niveis[i][1]; lc.push(q.r, q.g, q.b); ln.push(...n); }
    }
  };
  for (let i = 0; i < M - 1; i++) {
    lado((M - 1) * M + i, (M - 1) * M + i + 1, [0, 0, 1]); lado(i + 1, i, [0, 0, -1]);
    lado((i + 1) * M + M - 1, i * M + M - 1, [1, 0, 0]); lado(i * M, (i + 1) * M, [-1, 0, 0]);
  }
  const gl = new THREE.BufferGeometry();
  gl.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  gl.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  gl.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
  const laterais = new THREE.Mesh(gl, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#3a332b' }));

  const grupo = new THREE.Group(); grupo.add(chao, laterais);

  // --- pintura de campos e caminhos
  const TERRA = { preparo: ['#5a3c26', '#6d4a2e', '#48301f'], broto: ['#5f4029', '#71502f', '#4c3420'], verde: ['#5c4429', '#6b5a30', '#4a3820'],
    maduro: ['#a47c34', '#c29a45', '#8a6530'], colhido: ['#a08048', '#b79757', '#8a6c3c'], pousio: ['#87954a', '#99a653', '#767f42'], curral: ['#8d7447', '#b59a5c', '#6f5a38'] };
  let marca = '';
  function pintarUso(mundo) {
    const currais = mundo.construcoes.filter((b) => b.tipo === 'curral' && b.estado === 'pronta');
    const nova = `${mundo.campos.map((f) => `${f.x},${f.y},${f.largura}x${f.altura},${f.estagio}`).join(';')}|${currais.map((b) => `${b.x},${b.y},${b.largura}x${b.altura}`)}|${mundo.caminhos.reduce((s, p) => (s * 31 + p.x * 7 + p.y * 193 + p.uso) % 1e9, mundo.caminhos.length)}`;
    if (nova === marca) return;
    marca = nova;
    const L = PX_USO; cu.clearRect(0, 0, N * L, N * L); cu.lineCap = 'round';
    const uso = new Map(mundo.caminhos.map((p) => [p.y * N + p.x, p.uso]));
    for (const nivel of [1, 2, 3]) {
      cu.strokeStyle = cu.fillStyle = ['', 'rgba(128,110,72,.6)', 'rgba(139,115,78,.85)', 'rgba(150,130,98,1)'][nivel];
      cu.lineWidth = [0, 2, 3.4, 5][nivel]; cu.beginPath();
      for (const [k, u] of uso) {
        if (u !== nivel) continue;
        const x = k % N, y = (k / N) | 0; let ligou = false;
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          if (!uso.has((y + dy) * N + x + dx)) continue;
          if (dx && dy && (uso.has(y * N + x + dx) || uso.has((y + dy) * N + x))) continue;
          ligou = true; cu.moveTo((x + 0.5) * L, (y + 0.5) * L); cu.lineTo((x + 0.5 + dx / 2) * L, (y + 0.5 + dy / 2) * L);
        }
        if (!ligou) { cu.moveTo((x + 0.5) * L, (y + 0.5) * L); cu.lineTo((x + 0.5) * L + 0.1, (y + 0.5) * L); }
      }
      cu.stroke();
    }
    // praca e estradas calcadas
    cp.clearRect(0, 0, N * L, N * L); cp.fillStyle = '#fff';
    for (const [k, u] of uso) if (u === 3) { cp.beginPath(); cp.arc((k % N + 0.5) * L, (((k / N) | 0) + 0.5) * L, L * 0.62, 0, 7); cp.fill(); }
    texPedra.needsUpdate = true;
    for (const f of [...mundo.campos, ...currais.map((b) => ({ x: b.x, y: b.y, largura: b.largura, altura: b.altura, estagio: 'curral' }))]) {
      const [a, claro, escuro] = TERRA[f.estagio] || TERRA.pousio, w = f.largura * L, h = f.altura * L, quieto = !TERRA[f.estagio] || f.estagio === 'pousio' || f.estagio === 'curral';
      // beirada irregular: a terra avanca e recua um pouco no capim
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const s = sorte(f.x * L + x, f.y * L + y), g = sorte((f.x * L + x) >> 1, (f.y * L + y) >> 1), borda = Math.min(x, y, w - 1 - x, h - 1 - y);
        if (borda < 3 && g < (3 - borda) * 0.32) continue;
        cu.globalAlpha = quieto ? 0.55 : 1; cu.fillStyle = s > 0.84 ? claro : s < 0.18 ? escuro : a; cu.fillRect(f.x * L + x, f.y * L + y, 1, 1);
      }
      cu.globalAlpha = 1;
    }
    texUso.needsUpdate = true;
  }

  /** Agua como ela aparece na tela (mesma mascara e mesmo limite do desenho). */
  function molhado(x, y) {
    const i = Math.min(Q - 1, Math.max(0, (x * PX) | 0)), k = Math.min(Q - 1, Math.max(0, (y * PX) | 0)) * Q + i;
    return { agua: dados[k * 4] > 105, riacho: dados[k * 4 + 2] > 80 };
  }

  return { grupo, chao, altura, molhado, corrente, madeira: t.madeira, pintarUso, N };
}
