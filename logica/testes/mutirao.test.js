import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarDias } from '../index.js';
import { comidaTotal } from '../despensa.js';
import { novo } from './apoio.js';

test('numa vila pequena, quem está sem serviço levanta a obra, também no inverno', () => {
  for (const semente of [1, 2, 3, 4]) {
    const mundo = novo(semente);
    const inicio = new Map();
    const ajudantes = new Set();
    for (let dia = 0; dia < 360 * 12; dia++) {
      avancarDias(mundo, 1);
      for (const p of mundo.pessoas) if (p.atividade === 'construir') ajudantes.add(p.profissao);
      for (const c of mundo.construcoes) {
        if (c.estado === 'obra' && !inicio.has(c.id)) inicio.set(c.id, dia);
        if (c.estado === 'obra') assert.ok(dia - inicio.get(c.id) < 540, `${c.tipo} parado na semente ${semente}`);
      }
    }
    assert.ok(ajudantes.has('lavrador'));
  }
});

test('os feixes saem do campo em poucas semanas e viram comida guardada', () => {
  const mundo = novo(2);
  let desde = null;
  let colheitas = 0;
  for (let dia = 0; dia < 360 * 6; dia++) {
    const antes = mundo.campos.reduce((s, c) => s + c.feixes, 0);
    const comida = comidaTotal(mundo);
    avancarDias(mundo, 1);
    const agora = mundo.campos.reduce((s, c) => s + c.feixes, 0);
    if (antes === 0 && agora > 0) { desde = dia; colheitas++; }
    if (agora < antes - 50) assert.ok(comidaTotal(mundo) > comida, 'os feixes sumiram');
    if (agora > 0) assert.ok(dia - desde < 60, 'feixes esquecidos no campo');
  }
  assert.ok(colheitas >= 5);
});
