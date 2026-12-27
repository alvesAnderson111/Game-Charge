import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarDias, horaDaVila } from '../index.js';
import { capacidadeComum } from '../armazem.js';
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
    // Com o estoque comum cheio, o que passa da conta estraga.
    const cabe = mundo.recursos.comida + antes - agora < capacidadeComum(mundo);
    if (agora < antes - 50 && cabe) assert.ok(comidaTotal(mundo) > comida, 'os feixes sumiram');
    if (agora > 0) assert.ok(dia - desde < 60, 'feixes esquecidos no campo');
  }
  assert.ok(colheitas >= 5);
});

test('a obra só avança de dia, sem festa e com alguém há tempo suficiente no canteiro', () => {
  let avancos = 0;
  for (const semente of [1, 5]) {
    const mundo = novo(semente);
    for (let dia = 0; dia < 360 * 12; dia++) {
      const antes = new Map(mundo.construcoes.map((c) => [c.id, c.progresso]));
      const ontem = new Map(mundo.pessoas.map((p) => [p.id, { ...p }]));
      avancarDias(mundo, 1);
      for (const c of mundo.construcoes) {
        if (!antes.has(c.id) || c.progresso === antes.get(c.id)) continue;
        avancos++;
        const hora = horaDaVila(mundo);
        assert.ok(hora > 9 && hora < 17, `obra andou às ${hora}`);
        assert.equal(mundo.festa, null);
        assert.ok(mundo.pessoas.some((p) => p.atividade === 'construir' && p.obraId === c.id &&
          ontem.get(p.id).atividade === 'construir' && ontem.get(p.id).obraId === c.id), 'obra andou sozinha');
      }
    }
  }
  assert.ok(avancos > 100);
});
