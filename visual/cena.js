// Junta tudo. So le o mundo; nunca o altera.
import * as THREE from './lib/three.module.js';
import { SEGUNDOS_POR_DIA_DE_LUZ } from '../logica/turno.js';
import { comum } from './neve.js';
import { aparenciaDoAno, sol, luzDoDia, lampiao } from './estacoes.js';
import { criarTerreno } from './terreno.js';
import { criarArvores } from './arvores.js';
import { criarConstrucoes } from './construcoes.js';
import { criarPessoas } from './pessoas.js';
import { criarAnimais } from './animais.js';
import { criarClima } from './clima.js';
import { criarMercador } from './mercador.js';
import { criarVisitante } from './visitante.js';
import { criarQuintal, canteiros } from './quintal.js';
import { criarEstoque } from './estoque.js';
import { criarEnfeites } from './enfeites.js';
import { criarRio } from './rio.js';
import { criarCaminhos } from './caminho.js';
import { criarPlantas } from './plantas.js';
import { criarErvas } from './ervas.js';
import { criarJazidas } from './jazidas.js';
import { criarTumulos } from './tumulos.js';
import { criarPranchas } from './pranchas.js';
import { criarPixel } from './pixel.js';
import { criarCamera } from './camera.js';

const LINHAS = 620;             // altura da imagem em pixels de arte, antes de ampliar
const LUA = new THREE.Color('#a9bbdf'), NUBLADO = new THREE.Color('#c9d6df'), FUNDO_CINZA = new THREE.Color('#8b9aa3');

export function criarCena(tela, dadosTerreno, relevoFino) {
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: false });
  r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap;
  const pixel = criarPixel(r), cena = new THREE.Scene(); cena.background = new THREE.Color();
  const terreno = criarTerreno(dadosTerreno, relevoFino);
  const caminhos = criarCaminhos(terreno), plantas = criarPlantas(terreno), ervas = criarErvas(terreno), jazidas = criarJazidas(terreno), tumulos = criarTumulos(terreno), pranchas = criarPranchas(terreno, caminhos);
  const arvores = criarArvores(dadosTerreno, terreno), construcoes = criarConstrucoes(terreno), pessoas = criarPessoas(terreno, caminhos), animais = criarAnimais(terreno, caminhos);
  const quintal = criarQuintal(terreno), clima = criarClima(), mercador = criarMercador(terreno, caminhos), enfeites = criarEnfeites(dadosTerreno, terreno), visitante = criarVisitante(terreno, caminhos), estoque = criarEstoque(terreno), rio = criarRio(terreno);
  pessoas.aoTracar = pranchas.cruzar; pessoas.mata = arvores; pessoas.rebanho = animais; pessoas.estoque = estoque; pessoas.roca = plantas; pessoas.ervas = ervas; pessoas.jazidas = jazidas; pessoas.tumulos = tumulos;
  // cada barulho nasce de algo que aconteceu na cena, e enfraquece longe do centro da vista
  const soar = (nome, p) => {
    if (!s.aoSoar) return; const v = new THREE.Vector3(p.x, p.y, p.z).project(camera.camera), d = Math.hypot(v.x, v.y);
    s.aoSoar(nome, grampo(1.25 - d * 0.85) * grampo(1.35 - camera.vao / 40), v.x);
  };
  // passo de quem anda, com o som do chao em que pisou; so se ouve de perto
  const pisar = (p, peso) => {
    if (!s.aoPisar || camera.vao > 20) return;
    const v = new THREE.Vector3(p.x, p.y, p.z).project(camera.camera), forca = grampo(1.15 - Math.hypot(v.x, v.y)) * grampo(1.35 - camera.vao / 15); if (forca < 0.05) return;
    const x = p.x + 96, y = p.z + 96, chao = caminhos.piso(x, y) > 0.05 ? 'madeira' : caminhos.emRiacho(x, y) ? 'agua' : p.y * 10 > comum.uNeve.value + 10 ? 'neve' : calcada.has((y | 0) * 192 + (x | 0)) ? 'pedra' : 'grama';
    s.aoPisar(chao, peso, forca, v.x);
  };
  pessoas.aoPisar = animais.aoPisar = mercador.aoPisar = visitante.aoPisar = pisar;
  pessoas.aoBater = construcoes.aoBater = soar; animais.aoBerrar = soar; arvores.aoCair = (p) => soar('arvore', p); clima.aoTrovejar = (forca, atraso) => s.aoSoar?.('trovao', forca, 0, atraso);
  cena.add(terreno.grupo, arvores.grupo, construcoes.grupo, pessoas.grupo, animais.grupo, clima.grupo, mercador.grupo, visitante.grupo, enfeites.grupo, rio.grupo, plantas.grupo, ervas.grupo, jazidas.grupo, tumulos.grupo, pranchas.grupo, estoque.grupo, quintal.grupo);
  const ceu = new THREE.HemisphereLight(), luz = new THREE.DirectionalLight(); luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048); luz.shadow.bias = -0.0006; luz.shadow.normalBias = 0.06;
  cena.add(ceu, luz, luz.target);
  const camera = criarCamera(tela, terreno);
  camera.ir({ x: dadosTerreno.inicio.x - 96, z: dadosTerreno.inicio.y - 96 }, true);

  const s = { hora: 9, tempo: 0, progresso: 0.25, horaFixa: null, cheia: 0, sombraACada: 1, aoSoar: null, aoPisar: null };
  const grampo = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  let predios = [], calcada = new Set(), madeiraEm = () => 0;
  function atualizar(mundo) {
    predios = mundo.construcoes; calcada = new Set(mundo.caminhos.filter((c) => c.uso === 3).map((c) => c.y * 192 + c.x)); madeiraEm = (x, y) => (mundo.madeira || dadosTerreno.madeira)[(y | 0) * 192 + (x | 0)];
    s.progresso = mundo.progressoAno;
    terreno.pintarUso(mundo); arvores.atualizar(mundo); construcoes.atualizar(mundo); plantas.atualizar(mundo); ervas.atualizar(mundo); jazidas.atualizar(mundo); tumulos.atualizar(mundo); quintal.atualizar(mundo);
    estoque.atualizar(mundo); const mudou = caminhos.atualizar(mundo, [...estoque.solidos, ...jazidas.solidos, ...tumulos.solidos], canteiros(mundo)); pessoas.atualizar(mundo, mudou); animais.atualizar(mundo); clima.atualizar(mundo); mercador.atualizar(mundo); visitante.atualizar(mundo, mudou); enfeites.atualizar(mundo); rio.atualizar(mundo); if (mudou) pranchas.limpar();
  }

  let n = 0;
  function quadro(dt, desenhar = true) {
    const l = tela.clientWidth, a = tela.clientHeight, nitidez = Math.min(2, devicePixelRatio || 1), tl = Math.round(l * nitidez), ta = Math.round(a * nitidez);
    if (tela.width !== tl || tela.height !== ta) { r.setSize(tl, ta, false); desenhar = true; }   // mudar o tamanho apaga o desenho
    const pa = Math.round(Math.min(a, LINHAS)), pl = Math.round(pa * l / a); pixel.tamanho(pl, pa);
    s.tempo += dt; s.hora = s.horaFixa ?? (Date.now() / 1000 / SEGUNDOS_POR_DIA_DE_LUZ % 1) * 24;   // hora real: igual para todos que olham
    const ano = aparenciaDoAno(s.progresso), d = sol(s.progresso, s.hora);
    const lz = luzDoDia(d.y, s.hora), noite = lz.noite, dia = 1 - noite;
    comum.uTempo.value = s.tempo; comum.uNeve.value = ano.neve + (Math.min(ano.neve, -80) - ano.neve) * clima.estado.chao; comum.uFolha.value = Math.max(0.02, ano.folha);
    comum.uGrama.value.copy(ano.grama); comum.uNoite.value = noite; comum.uFlor.value = s.progresso > 0.08 && s.progresso < 0.5 ? 1 : 0; arvores.estacao(ano);

    camera.quadro(dt, pa); clima.quadro(dt, camera, l / a);
    // chuva e degelo enchem o rio: mais largo, mais rapido e barrento; no inverno ele gela pelas beiras
    const degelo = grampo(1 - Math.abs(s.progresso - 0.1) / 0.1) * 0.6, frio = s.progresso > 0.7 ? grampo((s.progresso - 0.7) / 0.1) : grampo(1 - s.progresso / 0.05);
    s.cheia += (Math.max(clima.estado.chuva, degelo) - s.cheia) * (1 - Math.exp(-dt * 0.08));
    comum.uCheia.value = s.cheia; comum.uCorre.value += dt * (1 + s.cheia * 0.6); comum.uGelo.value = frio; comum.uOlhar.value.copy(camera.olhar);
    const cinza = clima.estado.cinza;
    // o sol baixo do norte e erguido um pouco para nao cobrir o vale todo de sombra;
    // a lua so assume quando ele ja nao ilumina nada, e por isso a troca nao se ve
    const comSol = lz.forca > 0 && lz.lua <= 0, volta = ((s.hora + 12) % 24 - 12) / 12;
    const dir = comSol ? new THREE.Vector3(d.x, Math.hypot(Math.max(d.y, 0), 0.24), d.z) : new THREE.Vector3(-0.2 - volta * 0.7, 0.75, 0.5);
    dir.normalize();
    luz.color.copy(comSol ? lz.sol : LUA); luz.intensity = (comSol ? lz.forca : lz.lua) * (1 - 0.62 * cinza);
    luz.color.lerp(NUBLADO, cinza * 0.7 * dia);
    ceu.color.copy(lz.ceu); ceu.groundColor.copy(lz.chao); ceu.intensity = lz.forcaCeu * (1 + 0.12 * cinza * dia);
    if (clima.clarao > 0) { const c = Math.floor(clima.clarao * 6) % 2 ? clima.clarao : clima.clarao * 0.4; luz.intensity += c * 2; ceu.intensity += c * 2.2; }
    cena.background.copy(lz.fundo).lerp(FUNDO_CINZA, cinza * 0.6 * dia);
    comum.uCeu.value.copy(cena.background).multiplyScalar(0.55 * (0.35 + 0.65 * dia)); comum.uSolVisivel.value = (comSol ? Math.min(1, lz.forca) : lz.lua * 0.25) * (1 - cinza);
    const raio = Math.min(150, camera.vao * 0.95 + 8);
    // a luz anda em passos de um pixel de sombra, para a borda nao tremer quando a camera se move
    const lado = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), cima = dir.clone().cross(lado), foco = camera.centro.clone(), passo = raio * 2 / 2048;
    for (const v of [lado, cima]) { const q = foco.dot(v); foco.addScaledVector(v, Math.round(q / passo) * passo - q); }
    luz.target.position.copy(foco); luz.position.copy(foco).addScaledVector(dir, 220);
    const sc = luz.shadow.camera;
    if (Math.abs((sc.right || 0) - raio) > 0.5) { sc.left = sc.bottom = -raio; sc.right = sc.top = raio; sc.near = 1; sc.far = 480; sc.updateProjectionMatrix(); }

    pessoas.quadro(s.hora, s.tempo, dt * clima.passo); animais.quadro(dt, s.tempo, noite); mercador.quadro(dt, s.tempo, clima.passo); visitante.quadro(s.tempo); arvores.quadro(dt, camera.vao, camera.centro); plantas.quadro(camera.vao, camera.centro); estoque.quadro(dt); enfeites.quadro(s.tempo, s.hora, noite, camera, Math.max(clima.estado.chuva, clima.estado.neve) * 1.5);
    construcoes.quadro(s.hora, Math.min(1, noite + cinza * 0.25), pa / camera.vao);
    rio.quadro(dt, s.tempo, ano, s.cheia, noite);
    if (!desenhar) return;
    r.shadowMap.needsUpdate = n++ % s.sombraACada === 0;   // so as maquinas lentas pulam quadros
    pixel.desenhar(cena, camera.camera, camera.vao, clima.estado.nevoa, camera.sobra);
  }
  /** O que se ouve de onde a camera esta: cada som de 0 a 1. */
  function ouvir() {
    const cx = camera.centro.x + 96, cy = camera.centro.z + 96, perto = grampo(1.25 - camera.vao / 60, 0.12, 1), raio = 3 + camera.vao * 0.5, e = clima.estado;
    let agua = 0, mata = 0, lareira = 0;
    for (let i = 0; i < 90; i++) {
      const r = raio * Math.sqrt(i / 90), g = i * 2.4, x = cx + Math.cos(g) * r, y = cy + Math.sin(g) * r; if (x < 0 || y < 0 || x >= 192 || y >= 192) continue;
      const v = terreno.corrente.em(x, y), f = 1 - r / raio * 0.6; agua = Math.max(agua, grampo(Math.hypot(v.x, v.y) * 1.8 + (terreno.molhado(x, y).agua ? 0.15 : 0)) * f);
      if (madeiraEm(x, y) > 30) mata += 1 / 40;
    }
    // lareira: a de cada casa acesa; no frio ela queima o dia todo
    for (const b of predios) if (b.estado === 'pronta' && ['casa', 'oficina', 'forno', 'tecelagem', 'defumadouro', 'guilda'].includes(b.tipo)) {
      const d = Math.hypot(b.x + 1 - cx, b.y + 1 - cy); if (d < raio) lareira = Math.max(lareira, Math.max(lampiao(b.id, s.hora, comum.uNoite.value), 0.6 * comum.uGelo.value) * (1 - d / raio * 0.7));
    }
    const noite = comum.uNoite.value, quente = 1 - comum.uGelo.value, calma = 1 - Math.max(e.chuva, e.neve);
    return {
      rio: agua * perto * (1 + s.cheia * 0.4) * (1 - 0.5 * comum.uGelo.value), chuva: e.chuva,
      vento: 0.12 + e.vento * 0.45 + e.neve * 0.5 + (1 - perto) * 0.35, passaros: (0.15 + grampo(mata)) * (1 - noite) * quente * calma * perto,
      noite: noite * quente * calma * (0.4 + 0.6 * perto), fogo: lareira * grampo(1.4 - camera.vao / 16),
    };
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
    if (visitante.lugar) {
      const v = visitante.lugar.clone(); v.y += 0.3; v.project(camera.camera);
      if (Math.hypot((v.x + 1) / 2 * tela.clientWidth - px, (1 - v.y) / 2 * tela.clientHeight - py) < 20) return { visitante: visitante.dados };
    }
    const casa = casaEm(px, py), pedra = tumulos.em(raio); if (pedra) return { pessoa: pedra.id };   // tocar no tumulo abre a vida de quem esta ali
    if (casa != null) return { casa };
    const longe = pessoaEm(px, py); return longe != null ? { pessoa: longe } : null;
  }
  function escolher({ pessoa = null, casa = null } = {}) { pessoas.escolhida = pessoa; construcoes.escolher(casa); }
  return { atualizar, quadro, ouvir, corrente: terreno.corrente, pessoaEm, casaEm, alvoEm, escolher, pessoas, estoque, caminhos, animais, clima, mercador, visitante, rio, camera, estado: s, info: r.info, arvores: arvores.quantidade };
}
