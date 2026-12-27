import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ATIVIDADES, avancarAnos, avancarDias, carregar, criarMundo, criarRelogio, diasAtrasados, ficha,
  msPorDia, salvar, sincronizar,
} from '../index.js';
import { cuidarDasCasas, mudarFamilia } from '../construcao.js';
import { parentesco } from '../parentesco.js';
import { afinidade, parentesProximos } from '../populacao.js';
import { terreno } from './apoio.js';

const novo = (semente, extras) => criarMundo({ terreno, semente, inicioReal: 0, ...extras });

function conferir(mundo) {
  const ids = new Map([...mundo.pessoas, ...mundo.mortos].map((p) => [p.id, p]));
  const casas = new Map(mundo.construcoes.map((c) => [c.id, c]));
  const { largura } = terreno;
  const ocupadas = new Map();
  for (const area of [...mundo.construcoes, ...mundo.campos]) {
    for (let y = area.y; y < area.y + area.altura; y++) {
      for (let x = area.x; x < area.x + area.largura; x++) {
        const celula = y * largura + x;
        assert.ok(!ocupadas.has(celula), `duas coisas na célula ${x},${y}`);
        ocupadas.set(celula, area);
        if (area.tipo !== 'pier') assert.equal(terreno.construivel[celula], 1);
      }
    }
  }
  for (const { x, y } of mundo.caminhos) assert.ok(!ocupadas.has(y * largura + x), 'caminho por cima de algo');
  for (const p of mundo.pessoas) {
    assert.ok(casas.has(p.casaId), `${p.nome} sem casa`);
    assert.ok(p.atividade in ATIVIDADES, p.atividade);
    assert.ok([p.x, p.y, p.trabalhoX, p.trabalhoY, p.humor].every(Number.isFinite));
    if (p.conjugeId != null) {
      const par = ids.get(p.conjugeId);
      assert.ok(par.vivo && par.conjugeId === p.id, 'casamento sem par');
      assert.notEqual(par.sexo, p.sexo);
      assert.ok(p.idade >= 15);
    }
    if (p.maeId != null && ids.has(p.maeId)) {
      const idadeDaMae = Math.floor((p.nascimento - ids.get(p.maeId).nascimento) / 360);
      assert.ok(idadeDaMae >= 16 && idadeDaMae <= 42, `mãe com ${idadeDaMae} anos`);
    }
  }
  for (const valor of [...Object.values(mundo.recursos), ...Object.values(mundo.rebanho)]) {
    assert.ok(Number.isFinite(valor) && valor >= 0);
  }
}

test('começa com dois casais, duas casas e um escriba', () => {
  const mundo = novo(1);
  assert.equal(mundo.pessoas.length, 4);
  assert.equal(mundo.construcoes.length, 2);
  assert.ok(mundo.pessoas.some((p) => p.id === mundo.escriba.titularId));
  assert.match(mundo.livro.registros[0].texto, /^Tudo começou com/);
});

for (const semente of [1, 2, 3]) {
  test(`atravessa 120 anos sem se contradizer (semente ${semente})`, () => {
    const mundo = novo(semente);
    for (let decada = 0; decada < 12; decada++) {
      avancarAnos(mundo, 10);
      conferir(mundo);
    }
    assert.ok(mundo.pessoas.length > 40 && mundo.pessoas.length < 340, `${mundo.pessoas.length} moradores`);
    assert.ok(mundo.estatisticas.maiorGeracao >= 5);
  });
}

test('a mesma semente conta a mesma história, mesmo salvando no meio', () => {
  const direto = avancarDias(novo(7), 12000);
  const metade = avancarDias(novo(7), 7001);
  const retomado = avancarDias(carregar(salvar(metade), terreno), 4999);
  assert.equal(salvar(retomado), salvar(direto));
  assert.notEqual(salvar(avancarDias(novo(8), 12000)), salvar(direto));
});

test('um ano dura 48 minutos reais e a ausência é recuperada', () => {
  const mundo = novo(1);
  assert.equal(msPorDia(mundo), 8000);
  assert.equal(diasAtrasados(mundo, 48 * 60000), 360);
  assert.equal(sincronizar(mundo, 48 * 60000), 360);
  assert.equal(mundo.ano, 2);
  const relogio = criarRelogio(mundo);
  assert.equal(relogio.atualizar(48 * 60000 + 7999), 0);
  assert.equal(relogio.atualizar(48 * 60000 + 8000), 1);
  assert.equal(relogio.fracaoDoDia(48 * 60000 + 12000), 0.5);
  assert.equal(diasAtrasados(mundo, 0), 0, 'relógio atrasado não volta no tempo');
});

test('sempre há escriba, e o ofício fica na família quando há herdeiro', () => {
  const mundo = novo(2);
  for (let ano = 0; ano < 120; ano++) {
    avancarAnos(mundo, 1);
    const escriba = mundo.pessoas.find((p) => p.id === mundo.escriba.titularId);
    assert.ok(escriba, `ano ${mundo.ano} sem escriba`);
  }
  const { lista } = mundo.escriba;
  assert.ok(lista.length >= 3);
  const porId = new Map([...mundo.pessoas, ...mundo.mortos].map((p) => [p.id, p]));
  const herdeiros = lista.slice(1).filter((e) => {
    const p = porId.get(e.id);
    return lista.some((antes) => antes.id === p?.paiId || antes.id === p?.maeId);
  });
  assert.ok(herdeiros.length >= 1);
});

test('a crônica registra todo nascimento e fecha um livro a cada 25 anos', () => {
  const mundo = avancarAnos(novo(4), 60);
  const registros = [...mundo.estante, mundo.livro].flatMap((l) => l.registros);
  assert.equal(registros.filter((r) => r.tipo === 'nascimento').length, mundo.estatisticas.nascimentos);
  assert.equal(registros.filter((r) => r.tipo === 'balanco').length, 60);
  assert.deepEqual(mundo.estante.map((l) => [l.deAno, l.ateAno]), [[1, 25], [26, 50]]);
});

test('ninguém é igual a ninguém', () => {
  const mundo = avancarAnos(novo(5), 80);
  const jeitos = mundo.pessoas.map((p) => JSON.stringify(p.tracos));
  assert.equal(new Set(jeitos).size, jeitos.length);
});

test('parentesco: irmãos, tio, primos e estranhos', () => {
  const gente = {
    1: {}, 2: {}, 3: { paiId: 1, maeId: 2 }, 4: { paiId: 1, maeId: 2 }, 5: {}, 6: {},
    7: { paiId: 3, maeId: 5 }, 8: { paiId: 4, maeId: 6 }, 9: {}, 10: {},
    11: { paiId: 7, maeId: 9 }, 12: { paiId: 8, maeId: 10 },
  };
  const buscar = (id) => gente[id] && { id: Number(id), ...gente[id] };
  const grau = (a, b) => parentesco(buscar(a), buscar(b), buscar);
  assert.equal(grau(3, 4), 1 / 4);
  assert.equal(grau(3, 8), 1 / 8);
  assert.equal(grau(7, 8), 1 / 16);
  assert.equal(grau(11, 12), 1 / 64);
  assert.equal(grau(5, 6), 0);
  assert.equal(grau(1, 3), 1 / 4);
});

test('casal de parentes próximos não tem filhos; criados juntos quase não têm afinidade', () => {
  const mundo = avancarAnos(novo(3), 100);
  const todos = new Map([...mundo.pessoas, ...mundo.mortos].map((p) => [p.id, p]));
  for (const p of todos.values()) {
    const [pai, mae] = [todos.get(p.paiId), todos.get(p.maeId)];
    if (pai && mae) assert.ok(!parentesProximos(mundo, pai, mae), `${p.nome} é filho de parentes`);
  }
  const irmaos = mundo.pessoas.flatMap((a) => mundo.pessoas
    .filter((b) => a.maeId != null && a.maeId === b.maeId && a.id < b.id).map((b) => [a, b]));
  assert.ok(irmaos.length > 0);
  for (const [a, b] of irmaos) assert.ok(afinidade(mundo, a, b) < 0);
});

test('sem comida a vila passa fome e definha', () => {
  const faminta = novo(1, { configuracao: { comida: { producaoPorCampo: 0, racoesPorPescador: 0, racoesPorColetor: 0 }, rebanho: { leitePorVaca: 0, leitePorOvelha: 0 }, chegadas: { ativas: false } } });
  avancarAnos(faminta, 12);
  assert.ok(faminta.fome > 0.5);
  assert.throws(() => novo(1, { configuracao: { comidas: {} } }), /desconhecida/);
});

test('a ficha funciona para vivos e mortos', () => {
  const mundo = avancarAnos(novo(6), 90);
  for (const p of [...mundo.pessoas, ...mundo.mortos]) {
    const f = ficha(mundo, p.id);
    assert.ok(f.resumo.length > 10);
    assert.doesNotMatch(JSON.stringify(f), /undefined|NaN/);
  }
  assert.equal(ficha(mundo, -1), null);
});

test('filho solteiro adulto que mora junto se muda com os pais', () => {
  const mundo = avancarAnos(novo(1), 40);
  const casas = mundo.construcoes.filter((c) => c.tipo === 'casa' && c.estado === 'pronta');
  const filho = mundo.pessoas.find((p) => p.conjugeId == null && p.idade >= 15 &&
    mundo.pessoas.some((q) => q.id === p.paiId && q.casaId === p.casaId));
  assert.ok(filho, 'a semente precisa ter um caso assim');
  const pai = mundo.pessoas.find((p) => p.id === filho.paiId);
  const destino = casas.find((c) => c.id !== pai.casaId);
  mudarFamilia(mundo, pai, destino);
  assert.equal(filho.casaId, destino.id);
});

test('quem foge do fogo não se abriga em outra casa queimada', () => {
  const mundo = avancarAnos(novo(1), 60);
  mundo.configuracao.desastres.incendioPorCasaAno = 6; // metade das casas no mesmo mês
  cuidarDasCasas(mundo);
  const existentes = new Set(mundo.construcoes.map((c) => c.id));
  assert.ok(mundo.pessoas.every((p) => existentes.has(p.casaId)));
});
