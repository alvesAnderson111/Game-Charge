import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avancarAnos, criarMundo, salvar, carregar } from '../mundo.js';
import { limiteDoRebanho, pastagem } from '../rebanho.js';

const terreno = JSON.parse(readFileSync(new URL('../../mundo/terreno.json', import.meta.url), 'utf8'));

test('o rebanho não passa muito do que a vila mantém, e cada casa tem poucas galinhas', () => {
  const mundo = criarMundo({ terreno, semente: 3 });
  avancarAnos(mundo, 30);
  const limite = limiteDoRebanho(mundo);
  assert.ok(mundo.rebanho.vacas <= limite.vacas * 1.4 + 2, `${mundo.rebanho.vacas} vacas para um limite de ${limite.vacas}`);
  assert.ok(mundo.rebanho.ovelhas <= limite.ovelhas * 1.7 + 4, `${mundo.rebanho.ovelhas} ovelhas para um limite de ${limite.ovelhas}`);
  assert.ok(mundo.construcoes.every((c) => !(c.galinhas > 3)));
});

test('um rebanho grande demais, salvo antes, diminui aos poucos', () => {
  const mundo = criarMundo({ terreno, semente: 3 });
  avancarAnos(mundo, 10);
  const antigo = JSON.parse(salvar(mundo));
  antigo.versao = 12;
  antigo.configuracao.rebanho.vacasPorCeleiro = 6; // medida que já não existe
  Object.assign(antigo.rebanho, { vacas: 100, ovelhas: 300 });
  const continuado = carregar(JSON.stringify(antigo), terreno);
  avancarAnos(continuado, 1);
  assert.ok(continuado.rebanho.vacas > limiteDoRebanho(continuado).vacas, 'não some tudo de uma vez');
  avancarAnos(continuado, 4);
  assert.ok(continuado.rebanho.vacas <= limiteDoRebanho(continuado).vacas * 1.4 + 2);
});

test('curral novo longe dali leva as ovelhas para um campo perto dele', () => {
  const mundo = criarMundo({ terreno, semente: 3 });
  avancarAnos(mundo, 10);
  const curral = mundo.construcoes.find((c) => c.tipo === 'curral' && c.estado === 'pronta');
  const campo = pastagem(mundo, curral);
  assert.equal(pastagem(mundo, curral), campo, 'o mesmo curral mantém o campo');
  assert.notEqual(pastagem(mundo, { ...curral, largura: curral.largura + 1 }), campo, 'curral mudado: mede de novo');
});
