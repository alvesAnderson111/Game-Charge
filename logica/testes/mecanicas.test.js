import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarAnos, avancarDias, carregar, ficha, passoDoTempo, podeAndar, salvar } from '../index.js';
import { levarMaterial } from '../carga.js';
import { iniciarObra } from '../construcao.js';
import { cuidarDasFerramentas } from '../ferramentas.js';
import { regiaoDoCentro, regioes } from '../passagem.js';
import { ajudaDaTerra } from '../tempo.js';
import { conferir, novo, terreno } from './apoio.js';

test('o tempo dura dias, segue a estação e atrasa quem anda', () => {
  const mundo = novo(1);
  let desde = 0;
  let antes = mundo.tempo;
  const vistos = new Set();
  for (let dia = 0; dia < 1440; dia++) {
    avancarDias(mundo, 1);
    vistos.add(mundo.tempo.tipo);
    if (mundo.tempo.tipo === 'neve') assert.equal(mundo.estacao, 'inverno');
    if (mundo.estacao === 'inverno') assert.ok(!['chuva', 'tempestade'].includes(mundo.tempo.tipo));
    if (mundo.tempo !== antes) {
      // Só a virada da estação encurta um tempo que não combina mais com ela.
      assert.ok(desde === 0 || mundo.diaTotal - desde >= 5 || mundo.dia % 90 === 0);
      [antes, desde] = [mundo.tempo, mundo.diaTotal];
    }
  }
  assert.equal(vistos.size, 6);
  mundo.tempo = { tipo: 'sol', forca: 1, ate: 0 };
  assert.equal(passoDoTempo(mundo), 1);
  mundo.tempo.tipo = 'neve';
  assert.ok(passoDoTempo(mundo) < 0.7);
  assert.ok(ajudaDaTerra({ umidade: 0.1 }) < ajudaDaTerra({ umidade: 0.5 }));
  assert.ok(ajudaDaTerra({ umidade: 0.95 }) < ajudaDaTerra({ umidade: 0.5 }));
});

test('a árvore cortada cai de uma vez, e depois a mata rebrota', () => {
  const mundo = novo(1);
  const caidas = new Set();
  for (let dia = 0; dia < 355; dia++) {
    const antes = Uint8Array.from(mundo.madeira);
    avancarDias(mundo, 1);
    mundo.madeira.forEach((pontos, i) => {
      if (pontos === antes[i]) return;
      assert.equal(pontos, 0);
      caidas.add(i);
    });
  }
  assert.ok(caidas.size > 0);
  const livre = [...caidas].filter((i) => !mundo.campos.concat(mundo.construcoes)
    .some((a) => i % 256 >= a.x && Math.floor(i / 256) >= a.y) && terreno.madeira[i] > 0);
  avancarDias(mundo, 10);
  assert.ok(livre.length === 0 || livre.some((i) => mundo.madeira[i] > 0));
});

test('a obra só avança com a pedra e a madeira que alguém carregou até ela', () => {
  const mundo = novo(1);
  const obra = iniciarObra(mundo, 'armazem');
  const p = mundo.pessoas[0];
  Object.assign(p, { profissao: 'construtor', obraId: obra.id, atividade: 'carregar' });
  Object.assign(mundo.recursos, { madeira: 100, pedra: 30 });
  const alicerce = obra.pedraFalta;
  assert.ok(alicerce > 0);
  levarMaterial(mundo);
  assert.ok(obra.pedra > 0 && obra.material === 0, 'a pedra vem primeiro');
  while (obra.pedraFalta > 0) levarMaterial(mundo);
  assert.ok(Math.abs(mundo.recursos.pedra + alicerce - 30) < 1e-9);
  levarMaterial(mundo);
  assert.ok(obra.material > 0 && obra.material <= 6);
  assert.ok(Math.abs(mundo.recursos.madeira + obra.material - 100) < 1e-9);
  for (let i = 0; i < 20; i++) levarMaterial(mundo);
  assert.equal(obra.fasesPagas, 1);
  assert.ok(Math.abs(mundo.recursos.madeira - 85) < 1e-9);
});

test('quem carrega sai da origem e chega a um lugar aonde se anda', () => {
  const mundo = novo(3);
  const vistas = new Set();
  for (let dia = 0; dia < 3600; dia++) {
    avancarDias(mundo, 1);
    for (const p of mundo.pessoas) {
      if (!p.carga) continue;
      vistas.add(`${p.atividade}/${p.carga}`);
      assert.ok(podeAndar(mundo, p.entregaX, p.entregaY));
    }
  }
  for (const caso of ['carregar/madeira', 'cortar_lenha/madeira', 'recolher/comida', 'cacar/comida']) assert.ok(vistas.has(caso), caso);
});

test('os bichos andam em terra firme, têm filhotes e não somem do vale', () => {
  const mundo = novo(3);
  let filhotes = 0;
  let peles = 0;
  for (let ano = 0; ano < 120; ano++) {
    avancarDias(mundo, 90);
    filhotes += mundo.fauna.reduce((s, b) => s + b.filhotes, 0);
    avancarDias(mundo, 270);
    peles = Math.max(peles, mundo.recursos.peles);
    for (const b of mundo.fauna) {
      assert.ok(podeAndar(mundo, b.x, b.y), b.especie);
      assert.ok(Number.isInteger(b.quantidade) && b.quantidade > 0 && b.filhotes <= b.quantidade);
    }
  }
  assert.ok(filhotes > 100);
  assert.ok(peles > 0, 'ninguém caçou nada');
  for (const especie of ['veado', 'javali', 'lebre', 'lobo', 'urso']) assert.ok(mundo.fauna.some((b) => b.especie === especie), especie);
});

test('o mercador chega a pé, troca e vai embora', () => {
  const mundo = novo(4);
  let visitas = 0;
  let trocas = 0;
  let antes = null;
  for (let dia = 0; dia < 14400; dia++) {
    avancarDias(mundo, 1);
    const { mercador } = mundo;
    if (mercador) {
      for (const { x, y } of [mercador.chegada, mercador]) {
        assert.equal(regioes(mundo)[Math.floor(y) * terreno.largura + Math.floor(x)], regiaoDoCentro(mundo));
      }
      if (!antes) visitas++;
      if (mercador.partida && !antes.partida && mercador.leva.length) trocas++;
    }
    antes = mercador && { ...mercador };
  }
  assert.ok(visitas >= 10 && visitas <= 60, `${visitas} visitas em 40 anos`);
  assert.ok(trocas > 0);
});

test('ferramenta gasta com o uso, e quebrada é trocada quando há outra', () => {
  const mundo = avancarDias(novo(1), 30);
  const p = mundo.pessoas.find((x) => x.profissao && x.profissao !== 'escriba');
  Object.assign(p, { atividade: 'construir', ferramenta: 0.05 });
  mundo.recursos.ferramentas = 0;
  cuidarDasFerramentas(mundo);
  assert.equal(ficha(mundo, p.id).ferramenta.estado, 'quebrada');
  mundo.recursos.ferramentas = 1;
  cuidarDasFerramentas(mundo);
  assert.equal(ficha(mundo, p.id).ferramenta.estado, 'nova');
  assert.equal(mundo.recursos.ferramentas, 0);
});

test('salvar no meio não muda o futuro, e o mundo da versão 3 continua', () => {
  const mundo = avancarAnos(novo(5), 30);
  const copia = carregar(salvar(mundo), terreno);
  avancarAnos(mundo, 3);
  avancarAnos(copia, 3);
  assert.equal(salvar(copia), salvar(mundo));

  // Tira tudo o que a versão 4 trouxe.
  const velho = JSON.parse(salvar(mundo));
  velho.versao = 3;
  for (const campo of ['tempo', 'umidade', 'cortes', 'fauna', 'mercador', 'ultimoMercador']) delete velho[campo];
  velho.recursos = { comida: velho.recursos.comida, madeira: velho.recursos.madeira };
  delete velho.rebanho.filhotes;
  for (const c of velho.construcoes) delete c.material;
  for (const c of velho.campos) { delete c.saude; delete c.semente; }
  for (const p of [...velho.pessoas, ...velho.mortos]) {
    for (const campo of ['ferramenta', 'ritmo', 'cacaId', 'carga', 'entregaX', 'entregaY']) delete p[campo];
  }
  const novoMundo = carregar(JSON.stringify(velho), terreno);
  assert.deepEqual(novoMundo.livro, mundo.livro);
  conferir(novoMundo);
  avancarAnos(novoMundo, 40);
  conferir(novoMundo);
});
