import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarDias, carregar, estatuas, fundadores, salvar } from '../index.js';
import { novo, terreno, conferir } from './apoio.js';

test('as quatro estátuas nascem da pergunta, uma de cada vez, e só então chega o visitante', () => {
  const mundo = novo(3);
  let quando = null, pergunta = null, maximoEmObra = 0;
  for (let dia = 1; dia <= 360 * 200 && !mundo.visitante; dia++) {
    avancarDias(mundo, 1);
    if (mundo.estatuas && pergunta === null) {
      pergunta = mundo.ano;
      assert.ok(fundadores(mundo).every((p) => !p.vivo));
    }
    const emObra = estatuas(mundo).filter((e) => e.estado === 'obra').length;
    maximoEmObra = Math.max(maximoEmObra, emObra);
    if (estatuas(mundo).filter((e) => e.estado === 'pronta').length === 4) quando ??= dia;
    else assert.equal(mundo.visitante, null);
  }
  assert.equal(maximoEmObra, 1);
  assert.equal(fundadores(mundo).length, 4);
  assert.deepEqual(estatuas(mundo).map((e) => e.fundadorId).sort((a, b) => a - b), fundadores(mundo).map((p) => p.id));
  assert.equal(mundo.visitante.nome, 'Andersson');
  assert.ok(!mundo.pessoas.some((p) => p.nome === 'Andersson' && p.id == null));
  assert.equal(mundo.marcos.filter((m) => m.tipo === 'visitante').length, 1);
  console.log(`pergunta no ano ${pergunta}, visitante no ano ${mundo.ano}`);
  conferir(mundo);
  const outra = carregar(salvar(mundo), terreno);
  assert.equal(outra.visitante.nome, 'Andersson');
});
