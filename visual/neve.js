// Uniformes comuns e a neve, igual no chao, nas arvores e nos telhados.
import * as THREE from './lib/three.module.js';

export const comum = {
  uTempo: { value: 0 }, uNeve: { value: 900 }, uFolha: { value: 1 },
  uGrama: { value: new THREE.Color('#6f9443') }, uNoite: { value: 0 }, uFlor: { value: 1 },
  uNuvem: { value: 1 }, uMolhado: { value: 0 }, uChuva: { value: 0 }, uVento: { value: 0.7 },
  uCorre: { value: 0 }, uCheia: { value: 0 }, uGelo: { value: 0 }, uOlhar: { value: new THREE.Vector2(-0.7, -0.7) }, uCeu: { value: new THREE.Color() }, uSolVisivel: { value: 1 },
};

export const RUIDO = /* glsl */`
float aleat(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float ruido(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(aleat(i),aleat(i+vec2(1,0)),f.x),mix(aleat(i+vec2(0,1)),aleat(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return ruido(p)*.5+ruido(p*2.03+7.1)*.25+ruido(p*4.1+3.7)*.125+ruido(p*8.2+1.3)*.0625; }
`;
export const NEVE = /* glsl */`
uniform float uNuvem, uMolhado;
#ifndef TEM_TEMPO
uniform float uTempo;
#endif
/** Sombra das nuvens que passam, igual em tudo. */
float nuvens(vec3 w){ return 1. - .3*uNuvem*smoothstep(.47,.56, fbm(w.xz*.045 + vec2(uTempo*.012, uTempo*.007))); }
uniform float uNeve;
float neveEm(vec3 w, float cima){
  float a = w.y*10. + (ruido(w.xz*.35)-.5)*90. + (ruido(w.xz*1.7)-.5)*30.;
  return smoothstep(uNeve-25., uNeve+45., a) * smoothstep(.35,.7,cima);
}`;

/** Material fosco com neve; `folha` faz a copa encolher no inverno. `ramos` pinta folhagem miuda em tres tons e tira
    os riscos entre as faces; com valor 2 tambem recorta a beira da copa, folha por folha.
    `liso` so tira os riscos. */
export function materialNeve(opcoes = {}, { folha = false, neve = 1, vento = false, ramos = 0, liso = ramos > 0 } = {}) {
  const m = new THREE.MeshLambertMaterial(opcoes);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, comum);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vCima; varying vec3 vFolha; uniform float uFolha, uTempo, uVento;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${folha ? 'transformed = mix(vec3(0.,1.1,0.), transformed, uFolha);' : ''}
        ${vento ? `{
          #ifdef USE_INSTANCING
            vec2 lugar = instanceMatrix[3].xz;
          #else
            vec2 lugar = vec2(0.);
          #endif
          float sopro = sin(uTempo*1.3 + lugar.x*.35 + lugar.y*.2) + .5*sin(uTempo*2.9 + lugar.x*1.1);
          transformed.xz += vec2(.045,.02)*uVento*sopro*max(0.,position.y)*max(0.,position.y+.3)*.55;
        }` : ''}
        vec4 pm = vec4(transformed,1.); vec3 nm = normal;
        #ifdef USE_INSTANCING
          pm = instanceMatrix*pm; nm = mat3(instanceMatrix)*nm;
        #endif
        vFolha = position; vMundo = (modelMatrix*pm).xyz; vCima = mat3(modelMatrix)*nm;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vCima; varying vec3 vFolha;\n${RUIDO}\n${NEVE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= .92 + .16*step(.5,ruido(vMundo.xz*4.+vMundo.y*6.));
        float segura = 1.;                                      // quanto a neve pega aqui; nos vaos dos ramos o verde aparece
        ${ramos ? `{
          // manchas do tamanho de um tufo de folhas, presas a arvore: claras por cima, escuras nos vaos
          vec3 q = vFolha*vec3(${ramos === 2 ? '15.,17.,15.' : '13.,17.,13.'}); vec3 i = floor(q + .35*sin(q.yzx*2.3));
          float a = aleat(i.xz + i.y*17.31), cima = normalize(vCima).y;
          diffuseColor.rgb *= a < .3 - cima*.12 ? .7 : a > .76 - cima*.18 ? 1.28 : 1.;
          segura = a < .33 ? .2 : 1.;
          ${ramos === 2 ? 'if (abs(normalize(vNormal).z) < .1 + .5*aleat(i.zx*1.7 + i.y*5.13)) discard;' : ''}
        }` : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.02,1.08,1.16), ${neve.toFixed(2)}*segura*neveEm(vMundo, normalize(vCima).y));
        diffuseColor.rgb *= nuvens(vMundo) * (1.-.13*uMolhado);`);
    if (liso) s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a = 0.;');
  };
  m.customProgramCacheKey = () => `neve${folha}${neve}${vento}${ramos}${liso}`;
  return m;
}
