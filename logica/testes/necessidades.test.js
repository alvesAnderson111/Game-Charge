import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarAnos, avancarDias, carregar, ficha, pilhaDaObra, podeAndar, salvar } from '../index.js';
import { cobertos } from '../armazem.js';
import { fonteDeAgua } from '../necessidades.js';
import { conferir, novo, terreno } from './apoio.js';

const lugares = (mundo) => [mundo.patio, ...cobertos(mundo)];

test('tudo o que a vila tem está em algum lugar, e nada some', () => {
  const mundo = novo(2);
  const usados = new Set();
  for (let dia = 0; dia < 360 * 45; dia++) {
    avancarDias(mundo, 1);
    for (const coisa of ['madeira', 'comida']) {
      const soma = lugares(mundo).reduce((s, l) => s + l.guarda[coisa], 0);
      assert.ok(Math.abs(soma - mundo.recursos[coisa]) < 1e-3, `${coisa}: ${soma} e ${mundo.recursos[coisa]}`);
      for (const l of lugares(mundo)) assert.ok(l.guarda[coisa] >= 0);
    }
    for (const c of mundo.construcoes) if (c.estado === 'obra') assert.ok(pilhaDaObra(c) >= 0);
    for (const p of mundo.pessoas) {
      if (p.recado && p.atividade === p.recado.atividade) usados.add(p.atividade);
      if (p.atividade === 'guardar') usados.add('guardar');
    }
  }
  for (const recado of ['buscar_agua', 'buscar_comida', 'buscar_lenha', 'guardar', 'cuidar_da_horta', 'cuidar_das_galinhas']) assert.ok(usados.has(recado), recado);
  assert.ok(cobertos(mundo).some((c) => c.guarda.madeira > 0 && c.guarda.comida > 0));
});

test('madeira que chega à obra fica no chão e vira parede', () => {
  const mundo = novo(1);
  let pico = 0;
  for (let dia = 0; dia < 360 * 12; dia++) {
    avancarDias(mundo, 1);
    for (const c of mundo.construcoes) if (c.estado === 'obra') pico = Math.max(pico, pilhaDaObra(c));
  }
  assert.ok(pico > 5);
  for (const c of mundo.construcoes) if (c.estado === 'pronta') assert.equal(pilhaDaObra(c), 0);
});

test('a água é buscada no rio ou no poço, e o poço encurta o caminho', () => {
  const mundo = novo(3);
  const casa = mundo.construcoes.find((c) => c.tipo === 'casa');
  const fonte = fonteDeAgua(mundo, casa);
  assert.ok(podeAndar(mundo, fonte.x, fonte.y));
  let sede = 0;
  for (let dia = 0; dia < 360 * 40; dia++) {
    avancarDias(mundo, 1);
    for (const p of mundo.pessoas) sede += p.sede;
  }
  assert.ok(sede / (360 * 40) < 0.5, 'ninguém devia passar sede por muito tempo');
  assert.ok(mundo.construcoes.some((c) => c.tipo === 'poco' && c.estado === 'pronta'));
  assert.equal(typeof ficha(mundo, mundo.pessoas[0].id).despensa.agua, 'number');
});

test('as necessidades crescem com a vila e o escriba conta por quê', () => {
  const mundo = avancarAnos(novo(5), 80);
  conferir(mundo);
  for (const tipo of ['poco', 'armazem', 'curral', 'sauna', 'salao']) {
    assert.ok(mundo.construcoes.some((c) => c.tipo === tipo), tipo);
  }
  const livros = [...mundo.estante, mundo.livro].flatMap((l) => l.registros);
  assert.ok(livros.filter((r) => r.tipo === 'necessidade').length >= 6);
});

test('o mundo da versão 5 ganha pátio e água sem perder nada', () => {
  const mundo = avancarAnos(novo(4), 50);
  const velho = JSON.parse(salvar(mundo));
  velho.versao = 5;
  delete velho.patio;
  velho.construcoes = velho.construcoes.filter((c) => !['poco', 'curral', 'sauna', 'salao'].includes(c.tipo));
  for (const c of velho.construcoes) for (const campo of ['guarda', 'agua', 'ajuda']) delete c[campo];
  for (const p of [...velho.pessoas, ...velho.mortos]) { delete p.sede; delete p.recado; }
  const novoMundo = carregar(JSON.stringify(velho), terreno);
  assert.deepEqual(novoMundo.livro, mundo.livro);
  assert.deepEqual(novoMundo.pessoas.map((p) => p.nome), mundo.pessoas.map((p) => p.nome));
  assert.ok(Math.abs(lugares(novoMundo).reduce((s, l) => s + l.guarda.comida, 0) - mundo.recursos.comida) < 1e-3);
  conferir(novoMundo);
  avancarAnos(novoMundo, 20);
  conferir(novoMundo);
});
