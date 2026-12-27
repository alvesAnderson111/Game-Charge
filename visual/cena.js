// Junta tudo. So le o mundo; nunca o altera.
import * as THREE from './lib/three.module.js';
import { comum } from './neve.js';
import { aparenciaDoAno, sol } from './estacoes.js';
import { criarTerreno } from './terreno.js';
import { criarArvores } from './arvores.js';
import { criarConstrucoes } from './construcoes.js';
import { criarPessoas } from './pessoas.js';
import { criarCamera } from './camera.js';

const SEGUNDOS_POR_DIA = 90;   // duracao de um dia no desenho

export function criarCena(tela, dadosTerreno, relevoFino) {
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: true });
  r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  const cena = new THREE.Scene(); cena.background = new THREE.Color();
  const terreno = criarTerreno(dadosTerreno, relevoFino);
  const arvores = criarArvores(dadosTerreno, terreno), construcoes = criarConstrucoes(terreno), pessoas = criarPessoas(terreno);
  cena.add(terreno.grupo, arvores.grupo, construcoes.grupo, pessoas.grupo);
  const ceu = new THREE.HemisphereLight(), luz = new THREE.DirectionalLight(); luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048); luz.shadow.bias = -0.0006; luz.shadow.normalBias = 0.06;
  cena.add(ceu, luz, luz.target);
  const camera = criarCamera(tela, terreno);
  camera.ir({ x: dadosTerreno.inicio.x - 96, z: dadosTerreno.inicio.y - 96 }, true);

  const s = { hora: 9, tempo: 0, progresso: 0.25, relogioParado: false };
  const cor = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  const grampo = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  function atualizar(mundo) {
    s.progresso = mundo.progressoAno;
    terreno.pintarUso(mundo); arvores.atualizar(mundo); construcoes.atualizar(mundo); pessoas.atualizar(mundo);
  }

  let n = 0, visto = '';
  function quadro(dt) {
    const l = tela.clientWidth, a = tela.clientHeight, pr = Math.min(devicePixelRatio, 1.5);
    if (tela.width !== Math.floor(l * pr) || tela.height !== Math.floor(a * pr)) { r.setPixelRatio(pr); r.setSize(l, a, false); }
    s.tempo += dt; if (!s.relogioParado) s.hora = (s.hora + dt * 24 / SEGUNDOS_POR_DIA) % 24;
    const ano = aparenciaDoAno(s.progresso), d = sol(s.progresso, s.hora);
    const dia = grampo((d.y + 0.08) / 0.2), quente = 1 - grampo(d.y / 0.42), noite = 1 - dia;
    comum.uTempo.value = s.tempo; comum.uNeve.value = ano.neve; comum.uFolha.value = Math.max(0.02, ano.folha);
    comum.uGrama.value.copy(ano.grama); comum.uNoite.value = noite; arvores.estacao(ano);

    camera.quadro(dt);
    // o sol baixo do norte e erguido um pouco para nao cobrir o vale todo de sombra
    const dir = dia > 0.02 ? new THREE.Vector3(d.x, Math.max(d.y, 0.3), d.z) : new THREE.Vector3(-0.4, 0.7, 0.5);
    dir.normalize();
    luz.color.copy(cor(cor('#fff1dc', '#ffb070', quente), '#a9bbdf', noite)); luz.intensity = 3.1 * dia + 1.9 * noite;
    ceu.color.copy(cor('#bcd4ea', '#5a6684', noite)); ceu.groundColor.copy(cor('#6d6a4e', '#161b28', noite)); ceu.intensity = 1.5 * dia + 2.1 * noite;
    cena.background.copy(cor(cor('#cfdde2', '#e9cdb0', quente * 0.7), '#121a2b', noite));
    const raio = Math.min(150, camera.vao * 0.95 + 8);
    // anda em passos de um pixel de sombra, para a borda nao tremer
    luz.target.position.copy(camera.centro); luz.position.copy(camera.centro).addScaledVector(dir, 220);
    const sc = luz.shadow.camera;
    if (Math.abs((sc.right || 0) - raio) > 0.5) { sc.left = sc.bottom = -raio; sc.right = sc.top = raio; sc.near = 1; sc.far = 480; sc.updateProjectionMatrix(); }

    pessoas.quadro(s.hora, s.tempo);
    construcoes.quadro(Math.max(noite, grampo(quente - 0.75) * 2), a * pr / camera.vao);
    // sombras sao a parte cara: refaz a cada 6 quadros, ou quando a vista muda
    const vista = [camera.centro.x, camera.centro.z, camera.vao].map((v) => v.toFixed(1)).join();
    r.shadowMap.needsUpdate = n++ % 6 === 0 || vista !== visto; visto = vista;
    r.render(cena, camera.camera);
  }
  return { atualizar, quadro, camera, estado: s, info: r.info, arvores: arvores.quantidade };
}
