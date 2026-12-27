import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  arvoreGenealogica, avancarAnos, avancarDias, caminhoDeOrigem, carregar, descendentesDe, salvar,
} from '../index.js';
import { novo, terreno } from './apoio.js';

test('a árvore liga todos aos pais, mesmo depois que o mundo os esquece', () => {
  const mundo = novo(6);
  const todos = new Map();
  for (let ano = 0; ano < 190; ano++) {
    avancarAnos(mundo, 1);
    for (const p of [...mundo.pessoas, ...mundo.mortos]) todos.set(p.id, [p.paiId, p.maeId]);
  }
  assert.ok(mundo.esquecidos.length > 10, 'o teste precisa de gente esquecida');
  // Metade já foi para o arquivo, como na publicação.
  const antigos = JSON.parse(JSON.stringify(mundo.esquecidos.splice(0, 5)));
  const gente = arvoreGenealogica(mundo, antigos);
  assert.equal(gente.size, todos.size);
  for (const [id, pais] of todos) {
    assert.deepEqual([gente.get(id).paiId, gente.get(id).maeId], pais);
    for (const pai of pais) if (pai != null) assert.ok(gente.get(pai).filhos.includes(id));
  }
  const fundadores = [...gente.values()].filter((p) => p.fundador).map((p) => p.id);
  assert.equal(fundadores.length, 4);
  const linha = descendentesDe(gente, fundadores);
  for (const p of gente.values()) {
    const caminho = caminhoDeOrigem(gente, p.id);
    assert.equal(caminho.at(-1), p.id);
    assert.equal(fundadores.includes(caminho[0]), linha.has(p.id) || p.fundador);
    const origem = gente.get(caminho[0]);
    assert.ok(origem.fundador || (!gente.has(origem.paiId) && !gente.has(origem.maeId)), 'o caminho parou em quem tem pais na árvore');
    caminho.slice(1).forEach((id, i) => assert.ok(gente.get(caminho[i]).filhos.includes(id)));
  }
});

test('os números por mês e por ano fecham com a vila', () => {
  const mundo = novo(2);
  for (let mes = 0; mes < 12 * 15; mes++) {
    avancarDias(mundo, 30);
    assert.equal(mundo.mensal.at(-1).populacao, mundo.pessoas.length);
  }
  assert.equal(mundo.mensal.length, 120);
  assert.equal(mundo.historico.length, 15);
  const soma = (campo) => mundo.historico.reduce((s, h) => s + h[campo], 0);
  assert.equal(soma('nascimentos'), mundo.inicioDoAno.nascimentos);
  assert.equal(soma('mortes'), mundo.inicioDoAno.mortes);

  // Um mundo da versão 4 recupera do livro os nascimentos e as mortes dos anos passados.
  const velho = JSON.parse(salvar(mundo));
  velho.versao = 4;
  delete velho.mensal;
  delete velho.esquecidos;
  for (const h of velho.historico) for (const campo of ['nascimentos', 'mortes', 'casamentos']) delete h[campo];
  assert.deepEqual(carregar(JSON.stringify(velho), terreno).historico, mundo.historico);
});
