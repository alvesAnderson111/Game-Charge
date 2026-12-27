// Junta tudo. So le o mundo; nunca o altera.
import * as THREE from './lib/three.module.js';
import { comum } from './neve.js';
import { aparenciaDoAno, sol, luzDoDia } from './estacoes.js';
import { criarTerreno } from './terreno.js';
import { criarArvores } from './arvores.js';
import { criarConstrucoes } from './construcoes.js';
import { criarPessoas } from './pessoas.js';
import { criarAnimais } from './animais.js';
import { criarClima } from './clima.js';
import { criarMercador } from './mercador.js';
import { criarEnfeites } from './enfeites.js';
import { criarCaminhos } from './caminho.js';
import { criarPlantas } from './plantas.js';
import { criarPranchas } from './pranchas.js';
import { criarPixel } from './pixel.js';
import { criarCamera } from './camera.js';

const SEGUNDOS_POR_DIA = 240;   // duracao de um dia no desenho: 12 por ano da vila
const LUA = new THREE.Color('#a9bbdf'), NUBLADO = new THREE.Color('#c9d6df'), FUNDO_CINZA = new THREE.Color('#8b9aa3');

export function criarCena(tela, dadosTerreno, relevoFino) {
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: false });
  r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.BasicShadowMap;
  const pixel = criarPixel(r), cena = new THREE.Scene(); cena.background = new THREE.Color();
  const terreno = criarTerreno(dadosTerreno, relevoFino);
  const caminhos = criarCaminhos(terreno), plantas = criarPlantas(terreno), pranchas = criarPranchas(terreno, caminhos);
  const arvores = criarArvores(dadosTerreno, terreno), construcoes = criarConstrucoes(terreno), pessoas = criarPessoas(terreno, caminhos), animais = criarAnimais(terreno, caminhos);
  const clima = criarClima(), mercador = criarMercador(terreno, caminhos), enfeites = criarEnfeites(dadosTerreno, terreno);
  pessoas.aoTracar = pranchas.cruzar;
  cena.add(terreno.grupo, arvores.grupo, construcoes.grupo, pessoas.grupo, animais.grupo, clima.grupo, mercador.grupo, enfeites.grupo, plantas.grupo, pranchas.grupo);
  const ceu = new THREE.HemisphereLight(), luz = new THREE.DirectionalLight(); luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048); luz.shadow.bias = -0.0006; luz.shadow.normalBias = 0.06;
  cena.add(ceu, luz, luz.target);
  const camera = criarCamera(tela, terreno);
  camera.ir({ x: dadosTerreno.inicio.x - 96, z: dadosTerreno.inicio.y - 96 }, true);

  const s = { hora: 9, tempo: 0, progresso: 0.25, horaFixa: null };

  function atualizar(mundo) {
    s.progresso = mundo.progressoAno;
    terreno.pintarUso(mundo); arvores.atualizar(mundo); construcoes.atualizar(mundo); plantas.atualizar(mundo);
    const mudou = caminhos.atualizar(mundo); pessoas.atualizar(mundo, mudou); animais.atualizar(mundo); clima.atualizar(mundo); mercador.atualizar(mundo); enfeites.atualizar(mundo); if (mudou) pranchas.limpar();
  }

  let n = 0, visto = '';
  function quadro(dt) {
    const l = tela.clientWidth, a = tela.clientHeight, px = Math.max(1, Math.round((a > 1000 ? 3 : 2)));   // tamanho do pixel de arte na tela
    const pl = Math.ceil(l / px), pa = Math.ceil(a / px);
    if (tela.width !== pl || tela.height !== pa) r.setSize(pl, pa, false);
    pixel.tamanho(pl, pa);
    s.tempo += dt; s.hora = s.horaFixa ?? (Date.now() / 1000 / SEGUNDOS_POR_DIA % 1) * 24;   // hora real: igual para todos que olham
    const ano = aparenciaDoAno(s.progresso), d = sol(s.progresso, s.hora);
    const lz = luzDoDia(d.y, s.hora), noite = lz.noite, dia = 1 - noite;
    comum.uTempo.value = s.tempo; comum.uNeve.value = ano.neve + (Math.min(ano.neve, -80) - ano.neve) * clima.estado.chao; comum.uFolha.value = Math.max(0.02, ano.folha);
    comum.uGrama.value.copy(ano.grama); comum.uNoite.value = noite; comum.uFlor.value = s.progresso > 0.08 && s.progresso < 0.5 ? 1 : 0; arvores.estacao(ano);

    camera.quadro(dt, pa); clima.quadro(dt, camera, l / a);
    const cinza = clima.estado.cinza;
    // o sol baixo do norte e erguido um pouco para nao cobrir o vale todo de sombra;
    // a lua so assume quando ele ja nao ilumina nada, e por isso a troca nao se ve
    const comSol = lz.forca > 0 && lz.lua <= 0, volta = ((s.hora + 12) % 24 - 12) / 12;
    const dir = comSol ? new THREE.Vector3(d.x, Math.hypot(Math.max(d.y, 0), 0.24), d.z) : new THREE.Vector3(-0.2 - volta * 0.7, 0.75, 0.5);
    dir.normalize();
    luz.color.copy(comSol ? lz.sol : LUA); luz.intensity = (comSol ? lz.forca : lz.lua) * (1 - 0.62 * cinza);
    luz.color.lerp(NUBLADO, cinza * 0.7 * dia);
    ceu.color.copy(lz.ceu); ceu.groundColor.copy(lz.chao); ceu.intensity = lz.forcaCeu * (1 + 0.12 * cinza * dia);
    cena.background.copy(lz.fundo).lerp(FUNDO_CINZA, cinza * 0.6 * dia);
    const raio = Math.min(150, camera.vao * 0.95 + 8);
    // anda em passos de um pixel de sombra, para a borda nao tremer
    luz.target.position.copy(camera.centro); luz.position.copy(camera.centro).addScaledVector(dir, 220);
    const sc = luz.shadow.camera;
    if (Math.abs((sc.right || 0) - raio) > 0.5) { sc.left = sc.bottom = -raio; sc.right = sc.top = raio; sc.near = 1; sc.far = 480; sc.updateProjectionMatrix(); }

    pessoas.quadro(s.hora, s.tempo, dt * clima.passo, dt); animais.quadro(dt, s.tempo, noite); mercador.quadro(dt, s.tempo, clima.passo); arvores.quadro(dt); enfeites.quadro(s.tempo, s.hora, noite, camera, Math.max(clima.estado.chuva, clima.estado.neve) * 1.5);
    construcoes.quadro(s.hora, Math.min(1, noite + cinza * 0.25), pa / camera.vao);
    // sombras sao a parte cara: refaz a cada 6 quadros, ou quando a vista muda
    const vista = [camera.centro.x, camera.centro.z, camera.vao].map((v) => v.toFixed(1)).join();
    r.shadowMap.needsUpdate = n++ % 6 === 0 || vista !== visto; visto = vista;
    pixel.desenhar(cena, camera.camera, camera.vao, clima.estado.nevoa);
  }
  /** Pessoa mais perto do ponto da tela (em pixels da pagina), ou null. */
  function pessoaEm(px, py, raio = 26) {
    let melhor = null, d0 = raio; const v = new THREE.Vector3();
    for (const [id, p] of pessoas.onde) {
      v.copy(p); v.y += 0.28; v.project(camera.camera);
      const d = Math.hypot((v.x + 1) / 2 * tela.clientWidth - px, (1 - v.y) / 2 * tela.clientHeight - py);
      if (d < d0) { d0 = d; melhor = id; }
    }
    return melhor;
  }
  /** Construcao no ponto da tela, ou null. */
  const raio = new THREE.Raycaster();
  function casaEm(px, py) {
    raio.setFromCamera(new THREE.Vector2(px / tela.clientWidth * 2 - 1, 1 - py / tela.clientHeight * 2), camera.camera);
    return construcoes.em(raio);
  }
  /** O que ha no ponto: a pessoa ganha da casa so quando o toque e bem em cima dela. */
  function alvoEm(px, py) {
    const perto = pessoaEm(px, py, 13); if (perto != null) return { pessoa: perto };
    if (mercador.dados) {
      const v = mercador.lugar.clone(); v.y += 0.35; v.project(camera.camera);
      if (Math.hypot((v.x + 1) / 2 * tela.clientWidth - px, (1 - v.y) / 2 * tela.clientHeight - py) < 26) return { mercador: mercador.dados };
    }
    const casa = casaEm(px, py); if (casa != null) return { casa };
    const longe = pessoaEm(px, py); return longe != null ? { pessoa: longe } : null;
  }
  function escolher({ pessoa = null, casa = null } = {}) { pessoas.escolhida = pessoa; construcoes.escolher(casa); }
  return { atualizar, quadro, pessoaEm, casaEm, alvoEm, escolher, pessoas, caminhos, animais, clima, mercador, camera, estado: s, info: r.info, arvores: arvores.quantidade };
}
