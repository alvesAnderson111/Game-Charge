// Acabamento em pixel art: a cena e desenhada pequena, ganha contornos, poucas
// cores e sombras esverdeadas, e so entao e ampliada sem suavizar.
import * as THREE from './lib/three.module.js';
import { comum } from './neve.js';

export function criarPixel(r) {
  const alvo = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
  alvo.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const u = { tCor: { value: alvo.texture }, tProf: { value: alvo.depthTexture }, uTam: { value: new THREE.Vector2() },
    uAlcance: { value: 1 }, uPx: { value: 0.1 }, uDesvio: { value: new THREE.Vector2() }, uNoite: comum.uNoite, uNevoa: { value: 0 }, uTempo: comum.uTempo };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform sampler2D tCor, tProf; uniform vec2 uTam, uDesvio; uniform float uAlcance, uPx, uNoite, uNevoa, uTempo;
      ivec2 c; float prof(int x,int y){ return texelFetch(tProf, clamp(c+ivec2(x,y), ivec2(0), ivec2(uTam)-1), 0).r*uAlcance; }
      float bayer(ivec2 p){ int x=p.x&3, y=p.y&3; int v=((x^y)&1)*8+((y&1))*4+(((x^y)>>1)&1)*2+((y>>1)&1); return (float(v)+.5)/16.-.5; }
      void main(){
        c = ivec2(floor(vUv*uTam)); vec4 lido = texelFetch(tCor, c, 0); vec3 cor = lido.rgb;
        float d=prof(0,0), e=prof(-1,0), f=prof(1,0), g=prof(0,1), h=prof(0,-1);
        // curva da profundidade: zero em qualquer plano, forte nas quinas
        float lx=e+f-2.*d, ly=g+h-2.*d;
        float forte = 1.-smoothstep(.035,.16,uPx);
        float borda = max(max(e-d,f-d),max(g-d,h-d));
        float limite = .34 + uPx*3.;
        float silhueta = step(limite, max(max(d-e,d-f),max(d-g,d-h))) * step(.0, max(lx*-1.,ly*-1.));
        float quina = smoothstep(uPx*.35, uPx*1.1, max(lx,ly)) * (1.-step(limite,borda));
        float dobra = smoothstep(uPx*.35, uPx*1.1, max(-lx,-ly)) * (1.-silhueta);
        quina *= lido.a; dobra *= lido.a;                            // a agua e lisa: nada de quinas nela
        cor = cor*(2.51*cor+.03)/(cor*(2.43*cor+.59)+.14);          // contraste de filme
        cor = pow(clamp(cor,0.,1.), vec3(1./2.2));
        float L = dot(cor, vec3(.3,.59,.11));
        cor = mix(vec3(L), cor, 1.08);
        cor = mix(cor, cor*vec3(.74,1.,.98)+vec3(.0,.035,.045), (1.-smoothstep(.08,.5,L))*.8);   // sombra verde-azulada
        cor = mix(cor, cor*vec3(1.05,1.03,.9), smoothstep(.5,.9,L));                              // luz creme
        cor = mix(cor, cor*vec3(.62,.72,1.1), uNoite*.55*(1.-smoothstep(.5,.75,L)));
        cor *= 1. + .28*quina*forte;
        cor = mix(cor, cor*cor*vec3(.75,.7,.72), dobra*.55*forte);
        cor = mix(cor, cor*vec3(.3,.26,.32), silhueta*.8*mix(.15,1.,forte));
        // neblina: faixas que correm, mais densas no alto da tela (mais longe)
        float fx = sin(vUv.x*5.+uTempo*.07+sin(vUv.y*7.+uTempo*.05)*1.3)*.5+.5, fv = sin(vUv.x*11.-uTempo*.11+vUv.y*9.)*.5+.5;
        cor = mix(cor, mix(vec3(.78,.83,.82), vec3(.2,.26,.36), uNoite), uNevoa*clamp(.18+.42*vUv.y+.18*floor((fx*.6+fv*.4)*4.)/4., 0., .8));
        // poucas tonalidades, com trama leve entre elas
        float M = max(max(cor.r,cor.g),max(cor.b,.001)), n = 11.;
        float q = floor(M*n + .5 + bayer(c)*.35)/n;
        cor = cor/M; cor = floor(cor*14.+.5)/14.*q;
        gl_FragColor = vec4(clamp(cor,0.,1.),1.);
      }`,
  });
  // a imagem pequena vai para a tela em qualquer proporcao sem pixels tortos:
  // cada pixel de arte fica chapado e so a emenda entre dois e misturada
  const arte = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const ua = { tArte: { value: arte.texture }, uTam: u.uTam, uTela: { value: new THREE.Vector2() }, uSobra: { value: new THREE.Vector2() } };
  const ampliar = new THREE.ShaderMaterial({
    uniforms: ua, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tArte; uniform vec2 uTam,uTela,uSobra;
      void main(){ vec2 e=uTela/uTam, p=vUv*uTam+uSobra-.5, i=floor(p), f=clamp((fract(p)-.5)*e+.5,0.,1.);
        gl_FragColor=vec4(texture2D(tArte,(i+f+.5)/uTam).rgb,1.); }`,
  });
  const cena = new THREE.Scene(), cam = new THREE.Camera();
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; cena.add(q);
  return {
    tamanho(l, a) { if (alvo.width !== l || alvo.height !== a) { alvo.setSize(l, a); arte.setSize(l, a); } u.uTam.value.set(l, a); },
    /** sobra: quanto a camera ficou entre dois pixels de arte, para o movimento sair liso. */
    desenhar(mundo, camera, vao, nevoa, sobra) {
      u.uNevoa.value = nevoa;
      u.uAlcance.value = camera.far - camera.near; u.uPx.value = vao / alvo.height;
      r.setRenderTarget(alvo); r.render(mundo, camera); r.setRenderTarget(arte); q.material = mat; r.render(cena, cam);
      ua.uSobra.value.copy(sobra); r.getDrawingBufferSize(ua.uTela.value); r.setRenderTarget(null); q.material = ampliar; r.render(cena, cam);
    },
  };
}
