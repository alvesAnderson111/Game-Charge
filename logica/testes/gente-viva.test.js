// Memória, favores, reputação, planos, mudança, os três ofícios novos e a pena do escriba.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avancarAnos, avancarDias, carregar, ficha, oQueAVilaLembra, salvar } from '../index.js';
import { abalar, amadurecer } from '../mudanca.js';
import { decidir, reputacao } from '../favores.js';
import { cumprirMissoes, entregar } from '../trocas.js';
import { conferir, novo, terreno } from './apoio.js';

const vila = avancarAnos(novo(5), 60);
const livro = (mundo) => [...mundo.estante, mundo.livro].flatMap((l) => l.registros);

test('cada um lembra o que viveu, e os mais novos o que ouviram', () => {
  assert.ok(vila.fatos.length > 10);
  const historias = vila.pessoas.flatMap((p) => p.historias.map((h) => ({ p, h, fato: vila.fatos.find((f) => f.id === h.id) })));
  assert.ok(historias.every(({ fato }) => fato));
  assert.ok(historias.some(({ h }) => h.como === 'viveu') && historias.some(({ h }) => h.como === 'ouviu'));
  for (const { p, h, fato } of historias) if (h.como === 'viveu') assert.ok((p.nascimento / 360) + 1 <= fato.ano + 1, `${p.nome}: ${fato.titulo}`);
  assert.ok(oQueAVilaLembra(vila)[0].total > 1);
});

test('quem brigou ouve não com mais frequência, e o motivo é dito', () => {
  const mundo = carregar(salvar(vila), terreno);
  mundo.feitos = []; // só o laço entre os dois conta aqui
  for (const p of mundo.pessoas) p.sentimentos = [];
  const [dono, ...outros] = mundo.pessoas.filter((p) => p.idade >= 25 && p.idade < 60 && p.conjugeId == null || p.idade >= 40);
  const parentes = (a, b) => a.casaId === b.casaId || [a.paiId, a.maeId, a.conjugeId].includes(b.id) || [b.paiId, b.maeId].includes(a.id) || (a.maeId != null && a.maeId === b.maeId);
  const quem = outros.find((q) => !parentes(dono, q)); // parente ajuda mesmo brigado
  assert.ok(dono && quem);
  const contar = () => Array.from({ length: 200 }, () => decidir(mundo, dono, quem)).filter((r) => r.sim ?? r.deu ?? r.aceita).length;
  const amostra = decidir(mundo, dono, quem);
  assert.ok(amostra.porque);
  dono.lacos = dono.lacos.filter((l) => l.id !== quem.id).concat({ id: quem.id, valor: 80 });
  const amigos = contar();
  dono.lacos.find((l) => l.id === quem.id).valor = -80;
  const inimigos = contar();
  assert.ok(amigos > inimigos, `${amigos} contra ${inimigos}`);
});

test('há dívidas pagas, reputação com motivo e planos com custo', () => {
  assert.ok(vila.feitos.length > 0);
  const falados = vila.pessoas.map((p) => reputacao(vila, p)).filter((r) => r.motivos.length);
  assert.ok(falados.length > 0);
  for (const p of vila.pessoas) {
    assert.ok(Math.abs(p.fama) <= 100);
    const f = ficha(vila, p.id);
    if (f.plano) assert.ok(f.plano.como && f.plano.custo && f.plano.avanco >= 0 && f.plano.avanco <= 100);
    for (const d of f.dividas) assert.ok(d.texto && d.valor > 0);
    for (const d of f.decisoes) assert.ok(d.texto && d.porque, d.texto);
    if (p.idade >= 15 && !p.doenca) assert.ok(f.porque, f.nome);
  }
});

test('só se deve o que de fato se levou', () => {
  const mundo = carregar(salvar(vila), terreno);
  mundo.dividas = [];
  mundo.recursos.roupas = 1;
  const casas = [...Map.groupBy(mundo.pessoas.filter((p) => p.casaId != null), (p) => p.casaId).values()].map(([p]) => p);
  const [dono, a, b] = casas;
  for (const p of [a, b]) entregar(mundo, p, { coisa: 'roupa', quanto: 1, vale: 24, paraId: p.id, paga: 'fiado', donoId: dono.id });
  assert.deepEqual(mundo.dividas.map((d) => [d.deId, d.paraId, d.valor]), [[a.id, dono.id, 24]]);
});

test('o cuidado de um vizinho não impede as ervas da curandeira', () => {
  const mundo = carregar(salvar(vila), terreno);
  const [doente, vizinho] = mundo.pessoas.filter((p) => p.idade >= 20);
  doente.doenca = { nome: 'febre', ate: mundo.diaTotal + 20 };
  Object.assign(vizinho, { atividade: 'cuidar_de_vizinho', missao: { cuidaDe: doente.id, comQuem: doente.id, ate: mundo.diaTotal + 3 } });
  cumprirMissoes(mundo);
  assert.ok(doente.doenca.amparo > 0);
  assert.ok(!doente.doenca.tratado);
});

test('a vida muda um traço aos poucos e nunca faz o oposto de quem nasceu', () => {
  const mundo = carregar(salvar(vila), terreno);
  const p = mundo.pessoas.find((x) => x.idade >= 20 && !x.mudando.length && x.tracos.coragem > 40 && x.tracos.coragem === x.nascenca.coragem);
  const antes = p.tracos.coragem;
  for (let i = 0; i < 10; i++) { abalar(mundo, p, 'coragem', -20, 'uma prova'); for (let mes = 0; mes < 25; mes++) amadurecer(mundo); }
  assert.ok(p.tracos.coragem < antes);
  assert.ok(p.tracos.coragem >= antes - 25);
  assert.match(ficha(mundo, p.id).mudancas[0].texto, /caiu .* depois de uma prova/);
});

test('moinho, forno e tecelagem funcionam, e a porta do moinho não fica do lado da roda', () => {
  const mundo = [5, 4, 9].map((s) => (s === 5 ? vila : avancarAnos(novo(s), 60)))
    .find((m) => ['moinho', 'forno', 'tecelagem'].every((t) => m.construcoes.some((c) => c.tipo === t && c.estado === 'pronta')));
  assert.ok(mundo, 'nenhuma das três vilas chegou a ter os três');
  for (const m of mundo.construcoes.filter((c) => c.tipo === 'moinho')) assert.notEqual(m.roda, m.rotacao);
  for (const oficio of ['moleiro', 'padeiro', 'tecelao']) assert.ok(mundo.pessoas.some((p) => p.profissao === oficio), oficio);
  assert.ok(mundo.pessoas.some((p) => p.roupa > 0));
  assert.ok(mundo.construcoes.some((c) => c.pao > 0) || mundo.recursos.pao > 0);
  conferir(mundo);
});

test('o escriba quase não se repete', () => {
  const vistos = new Map();
  const registros = livro(vila).filter((r) => r.ano > 5);
  for (const r of registros) { const t = r.texto.replace(/\d+/g, '#'); vistos.set(t, (vistos.get(t) ?? 0) + 1); }
  const repetidos = registros.filter((r) => vistos.get(r.texto.replace(/\d+/g, '#')) > 1).length;
  assert.ok(repetidos / registros.length < 0.12, `${repetidos} de ${registros.length}`);
  for (const r of registros) assert.doesNotMatch(r.texto, /undefined|NaN|null|\[object|\s{2}|\.\./, r.texto);
  for (const tipo of ['festa', 'nascimento']) {
    const textos = registros.filter((r) => r.tipo === tipo).map((r) => r.texto);
    for (let i = 1; i < textos.length; i++) assert.notEqual(textos[i], textos[i - 1]);
  }
});

test('o mundo da versão 9 continua, com o mesmo livro, e já nasce com lembranças', () => {
  const mundo = avancarAnos(novo(6), 40);
  const velho = JSON.parse(salvar(mundo));
  velho.versao = 9;
  for (const campo of ['fatos', 'feitos', 'dividas']) delete velho[campo];
  for (const campo of ['farinha', 'pao', 'la', 'roupas']) delete velho.recursos[campo];
  delete velho.escriba.usadas;
  delete velho.escriba.rascunho;
  velho.construcoes = velho.construcoes.filter((c) => !['moinho', 'forno', 'tecelagem'].includes(c.tipo) && c.estado !== 'obra');
  for (const c of velho.construcoes) delete c.pao;
  for (const e of [...velho.eventos, ...velho.marcos]) delete e.dados;
  const novos = ['historias', 'licoes', 'recordacao', 'porque', 'decisoes', 'fama', 'roupa', 'nascenca', 'mudando', 'mudancas', 'missao', 'preparo'];
  for (const p of [...velho.pessoas, ...velho.mortos]) {
    for (const campo of novos) delete p[campo];
    for (const campo of ['profissao', 'talento']) if (['moleiro', 'padeiro', 'tecelao'].includes(p[campo])) p[campo] = 'coletor';
    p.atividade = 'em_casa';
  }
  const continuado = carregar(JSON.stringify(velho), terreno);
  assert.equal(continuado.versao, 12);
  assert.deepEqual(continuado.livro, mundo.livro);
  assert.deepEqual(continuado.pessoas.map((p) => p.nome), mundo.pessoas.map((p) => p.nome));
  assert.ok(continuado.pessoas.some((p) => p.historias.length));
  avancarDias(continuado, 360 * 10);
  conferir(continuado);
  assert.deepEqual(livro(continuado).slice(0, livro(mundo).length), livro(mundo));
});
