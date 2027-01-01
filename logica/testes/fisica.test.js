import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { avancarAnos, avancarDias, carregar, dataDoDia, podeAndar } from '../index.js';
import { conferir, novo, terreno } from './apoio.js';

test('não se anda sobre a água nem através de paredes, só por ponte e píer', () => {
  const mundo = avancarAnos(novo(1), 90);
  const { largura } = terreno;
  const passagem = new Set();
  for (const c of mundo.construcoes) {
    const deixa = (c.tipo === 'ponte' || c.tipo === 'pier') && c.estado === 'pronta';
    for (let y = c.y; y < c.y + c.altura; y++) {
      for (let x = c.x; x < c.x + c.largura; x++) {
        if (deixa) passagem.add(y * largura + x);
        if (c.tipo !== 'ponte') assert.equal(podeAndar(mundo, x + 0.5, y + 0.5), deixa, c.tipo);
      }
    }
  }
  terreno.tipo.forEach((tipo, i) => {
    if (!terreno.tipos[tipo].startsWith('agua') || passagem.has(i)) return;
    assert.equal(podeAndar(mundo, (i % largura) + 0.5, Math.floor(i / largura) + 0.5), false);
  });
  assert.equal(podeAndar(mundo, -1, 5), false);
  assert.ok(mundo.construcoes.some((c) => c.tipo === 'ponte'), 'a vila grande precisa ter feito uma ponte');
});

test('cada obra passa pelas três fases, na ordem, em pelo menos 60 dias', () => {
  const mundo = novo(1);
  const vistas = new Map();
  for (let dia = 0; dia < 360 * 40; dia++) {
    avancarDias(mundo, 1);
    for (const c of mundo.construcoes) {
      if (c.estado !== 'obra') continue;
      const obra = vistas.get(c.id) ?? { inicio: dia, fases: [] };
      if (obra.fases.at(-1) !== c.fase) obra.fases.push(c.fase);
      obra.fim = dia;
      vistas.set(c.id, obra);
    }
  }
  const abertas = new Set(mundo.construcoes.filter((c) => c.estado === 'obra').map((c) => c.id));
  const terminadas = [...vistas].filter(([id]) => !abertas.has(id)).map(([, obra]) => obra);
  assert.ok(terminadas.length >= 5);
  for (const { inicio, fim, fases } of terminadas) {
    assert.deepEqual(fases, [1, 2, 3]);
    assert.ok(fim - inicio >= 58, `${fim - inicio} dias`);
  }
});

test('a plantação cresce em três fases e é colhida no fim do verão', () => {
  const mundo = avancarAnos(novo(2), 60);
  const fases = new Map(mundo.campos.map((c) => [c.id, [c.fase]]));
  const colheitas = [];
  for (let dia = 0; dia < 359; dia++) {
    const antes = new Map(mundo.campos.map((c) => [c.id, c.fase]));
    avancarDias(mundo, 1);
    for (const c of mundo.campos) {
      const vista = fases.get(c.id);
      if (vista && vista.at(-1) !== c.fase) vista.push(c.fase);
      if (antes.get(c.id) === 3 && c.fase === 0) colheitas.push(mundo.dia);
    }
  }
  const plantados = [...fases.values()].filter((f) => f.length > 1);
  assert.ok(plantados.length >= 2); // o resto descansa
  for (const f of plantados) assert.deepEqual(f, [0, 1, 2, 3, 0]);
  assert.ok(colheitas.every((dia) => dia >= 150 && dia <= 260), colheitas.join());
});

test('os meses seguem as estações', () => {
  const mundo = novo(1);
  assert.deepEqual([mundo.diaDoMes, mundo.mes], [1, 'março']);
  avancarDias(mundo, 110);
  assert.deepEqual([mundo.diaDoMes, mundo.mes, mundo.estacao], [21, 'junho', 'verao']);
  assert.equal(dataDoDia(270).texto, '1º de dezembro');
  assert.equal(dataDoDia(359).texto, '30 de fevereiro');
});

test('o mundo que já estava no ar continua, com a mesma gente e a mesma história', () => {
  const texto = readFileSync(new URL('mundo-versao-1.json', import.meta.url), 'utf8');
  const antes = JSON.parse(texto);
  const mundo = carregar(texto, terreno);
  assert.equal(mundo.versao, 13);
  assert.equal(mundo.diaTotal, antes.diaTotal);
  assert.equal(mundo.inicioReal, antes.inicioReal);
  assert.deepEqual(mundo.pessoas.map((p) => p.id), antes.pessoas.map((p) => p.id));
  assert.deepEqual(mundo.livro, antes.livro);
  assert.equal(mundo.campos.length, antes.campos.length);
  conferir(mundo);
  avancarAnos(mundo, 40);
  conferir(mundo);
});

test('a festa da colheita só vem depois de uma colheita', () => {
  const mundo = novo(1);
  const festas = () => mundo.eventos.filter((e) => e.tipo === 'festa').length;
  avancarDias(mundo, 100);
  assert.equal(festas(), 0);
  assert.equal(mundo.festa, null);
});
