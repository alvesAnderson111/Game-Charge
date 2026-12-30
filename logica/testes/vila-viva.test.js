// Pessoas que se parecem e se estranham, e a vila que decide o que extrair, fabricar e ampliar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRACOS, avancarAnos, avancarDias, carregar, faltasDaVila, ficha, fraseDaMorte, salvar } from '../index.js';
import { brigar, rixaAberta } from '../brigas.js';
import { afinidade } from '../populacao.js';
import { grupoDaMorte } from '../mortes.js';
import { textoDoSonho } from '../sonhos.js';
import { conferir, novo, terreno } from './apoio.js';

const vilas = [1, 2, 3].map((semente) => avancarAnos(novo(semente), 60));

test('cada morte tem causa que se entende, e a velhice pesa', () => {
  const mortos = vilas.flatMap((m) => m.mortos.filter((p) => !p.partiu));
  for (const p of mortos) {
    assert.notEqual(p.causa, 'doença');
    assert.match(fraseDaMorte(p), /^(de|em|na|no|numa|por|com|depois|atingid|afogad|atacad)/);
  }
  assert.ok(mortos.filter((p) => grupoDaMorte(p) === 'Velhice').length / mortos.length > 0.08);
  assert.ok(new Set(mortos.map((p) => p.causa)).size >= 8);
});

test('os vivos quase nunca têm o mesmo nome', () => {
  for (const m of vilas) assert.ok(m.pessoas.length - new Set(m.pessoas.map((p) => p.nome)).size <= 1);
});

test('os traços vão de um extremo ao outro e nenhum domina', () => {
  const gente = vilas.flatMap((m) => m.pessoas);
  for (const traco of TRACOS) {
    const valores = gente.map((p) => p.tracos[traco]);
    assert.ok(Math.min(...valores) < 20 && Math.max(...valores) > 80, traco);
    const forte = gente.filter((p) => TRACOS.every((t) => p.tracos[t] <= p.tracos[traco])).length;
    assert.ok(forte / gente.length < 0.35, `${traco} domina`);
  }
  const f = ficha(vilas[0], vilas[0].pessoas[0].id);
  assert.equal(f.temperamento.length, 8);
  assert.ok(f.temperamento.every((t) => t.nome && t.efeito && t.valor >= 0 && t.valor <= 100));
});

test('quem se parece se procura mais do que quem é oposto', () => {
  const mundo = novo(1);
  const [a, b, c] = mundo.pessoas;
  for (const p of [a, b, c]) Object.assign(p, { lacos: [], idade: 25 });
  for (const t of TRACOS) [a.tracos[t], b.tracos[t], c.tracos[t]] = [85, 80, 15];
  assert.ok(afinidade(mundo, a, b) > afinidade(mundo, a, c) + 50);
});

test('briga tem motivo, fica na ficha dos dois e pode acabar', () => {
  const mundo = novo(2);
  const [a, , b] = mundo.pessoas;
  brigar(mundo, a, b, { grau: 2, motivo: 'trabalho' });
  assert.equal(rixaAberta(mundo, a.id).com, b);
  for (const [p, q] of [[a, b], [b, a]]) {
    const [briga] = ficha(mundo, p.id).brigas;
    assert.deepEqual([briga.com.id, briga.gravidade, briga.aberta], [q.id, 'briga feia', true]);
  }
  avancarDias(mundo, 1);
  assert.deepEqual([a.atividade, a.brigaCom, b.brigaCom], ['discutir', b.id, a.id]);
  const tipos = new Set(vilas.flatMap((m) => m.rixas.map((r) => r.estado)));
  assert.ok(tipos.has('resolvida'));
});

test('há muitos sonhos diferentes, e quem realiza um ganha outro', () => {
  const gente = vilas.flatMap((m) => [...m.pessoas, ...m.mortos]);
  assert.ok(new Set(gente.map((p) => p.sonho.tipo)).size >= 12);
  assert.ok(gente.some((p) => p.sonhosRealizados.length >= 2));
  for (const p of gente) assert.ok(textoDoSonho(p.sonho));
});

test('pedra sai das jazidas e vira ferramenta e alicerce; a curandeira colhe e trata', () => {
  const vistas = new Set();
  const mundo = novo(4);
  for (let dia = 0; dia < 360 * 25; dia++) {
    const resta = mundo.jazidas.reduce((s, j) => s + j.resta, 0);
    avancarDias(mundo, 1);
    for (const p of mundo.pessoas) vistas.add(p.atividade);
    if (mundo.pessoas.some((p) => p.material === 'pedra' && p.ferramenta > 95)) vistas.add('ferramenta nova de pedra');
    assert.ok(mundo.recursos.pedra >= 0 && resta >= 0);
  }
  for (const caso of ['quebrar_pedra', 'colher_ervas', 'preparar_remedios', 'tratar', 'fabricar', 'ferramenta nova de pedra']) assert.ok(vistas.has(caso), caso);
});

test('o rebanho cabe no curral, e a terra cresce em vez de se espalhar', () => {
  for (const m of vilas) {
    conferir(m);
    const { noCurral } = m.rebanho;
    assert.ok(noCurral.vacas <= m.rebanho.vacas && noCurral.ovelhas <= m.rebanho.ovelhas);
    assert.ok(m.construcoes.some((c) => c.tipo === 'curral' && c.largura * c.altura > 9));
    assert.ok(m.campos.length <= 8);
    assert.ok(m.campos.some((c) => c.largura * c.altura > 16));
  }
});

test('os mortos têm túmulo, sem dois no mesmo lugar', () => {
  for (const m of vilas) {
    for (const c of m.construcoes.filter((x) => x.tipo === 'cemiterio')) {
      assert.equal(new Set(c.tumulos.map((t) => `${t.x},${t.y}`)).size, c.tumulos.length);
      for (const t of c.tumulos) {
        assert.ok(t.x > c.x && t.x < c.x + c.largura && t.y > c.y && t.y < c.y + c.altura);
        assert.equal(ficha(m, t.id).vivo, false);
      }
    }
  }
  assert.ok(vilas.some((m) => m.construcoes.some((c) => c.tumulos?.length)));
});

test('a vontade de construir segue o incômodo: rebanho apertado pede curral maior', () => {
  const mundo = vilas[0];
  const vontade = () => faltasDaVila(mundo).find((f) => f.tipo === 'curral')?.vontade ?? 0;
  const obras = mundo.construcoes;
  const rebanho = { ...mundo.rebanho };
  mundo.construcoes = obras.filter((c) => c.tipo !== 'curral' || c.estado === 'pronta');
  mundo.rebanho.ovelhas = 0;
  const antes = vontade();
  mundo.rebanho.ovelhas = 400;
  assert.ok(vontade() > antes && vontade() >= 50);
  Object.assign(mundo, { construcoes: obras, rebanho });
});

test('o mundo da versão 8 continua, com a mesma gente e o mesmo livro', () => {
  const mundo = avancarAnos(novo(5), 45);
  const velho = JSON.parse(salvar(mundo));
  velho.versao = 8;
  for (const campo of ['ervas', 'jazidas', 'plano', 'rixas', 'anosDeSobra']) delete velho[campo];
  for (const campo of ['pedra', 'minerio', 'ferramentasPedra', 'ervas']) delete velho.recursos[campo];
  delete velho.rebanho.noCurral;
  velho.construcoes = velho.construcoes.filter((c) => c.tipo !== 'cemiterio' && c.estado !== 'obra');
  for (const c of velho.construcoes) { delete c.pedraFalta; delete c.pedra; }
  for (const p of [...velho.pessoas, ...velho.mortos]) {
    for (const campo of ['desejo', 'sonhosRealizados', 'briga', 'brigaCom', 'luto', 'material', 'jazidaId', 'cuidado']) delete p[campo];
    delete p.tracos.empatia;
    delete p.tracos.ambicao;
    if (['curandeira', 'pedreiro'].includes(p.profissao)) p.profissao = 'coletor';
    if (['curandeira', 'pedreiro'].includes(p.talento)) p.talento = 'coletor';
    p.atividade = 'em_casa';
  }
  const novoMundo = carregar(JSON.stringify(velho), terreno);
  assert.equal(novoMundo.versao, 11);
  assert.deepEqual(novoMundo.livro, mundo.livro);
  assert.deepEqual(novoMundo.pessoas.map((p) => p.nome), mundo.pessoas.map((p) => p.nome));
  avancarAnos(novoMundo, 15);
  conferir(novoMundo);
  assert.ok(novoMundo.construcoes.some((c) => c.tipo === 'cemiterio'));
});
