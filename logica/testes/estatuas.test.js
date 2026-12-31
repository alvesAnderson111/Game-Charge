import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarDias, carregar, estatuas, fundadores, salvar } from '../index.js';
import { cuidarDasEstatuas, testemunhas } from '../estatuas.js';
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

test('quem se lembra pede as estátuas; sem ninguém que se lembre, é a criança que pergunta', () => {
  const mundo = novo(3);
  while (fundadores(mundo).some((p) => p.vivo)) avancarDias(mundo, 1);
  const pedir = (copia) => {
    Object.assign(copia, { estatuas: null });
    cuidarDasEstatuas(copia);
    return copia.marcos.at(-1);
  };
  const com = carregar(salvar(mundo), terreno);
  const [primeiro] = fundadores(com);
  const velho = testemunhas(com, primeiro)[0];
  assert.match(pedir(com).texto, /pediu à vila estátuas/);
  assert.deepEqual(com.marcos.at(-1).pessoas, [velho.id]);
  const sem = carregar(salvar(mundo), terreno);
  sem.pessoas = sem.pessoas.filter((p) => !testemunhas(sem, fundadores(sem)[0]).includes(p));
  assert.match(pedir(sem).texto, /perguntou como era o rosto/);
});

test('a estátua não passa na frente de obra da vila que está juntando pedra', () => {
  const mundo = novo(3);
  while (fundadores(mundo).some((p) => p.vivo)) avancarDias(mundo, 1);
  Object.assign(mundo, { estatuas: { passo: 'obra' }, plano: { tipo: 'armazem', pedra: 18 } });
  mundo.construcoes = mundo.construcoes.filter((c) => c.tipo !== 'estatua');
  Object.assign(mundo.recursos, { pedra: 500, madeira: 500, comida: 1e6 });
  assert.equal(cuidarDasEstatuas(mundo), false);
  assert.equal(mundo.plano.tipo, 'armazem');
  assert.equal(estatuas(mundo).length, 0);
});
