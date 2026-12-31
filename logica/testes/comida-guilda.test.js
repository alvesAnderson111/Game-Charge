import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avancarAnos, avancarDias, carregar, comidaPorTipo, comidaTotal, consumoDiario, faltasDaVila, ficha, salvar } from '../index.js';
import { PROJETOS, tamanhoDoCampo } from '../construcao.js';
import { colheitaNecessaria, folga, metaDeDias, porcao, vontadeDeFilhos } from '../fartura.js';
import { ARTE, cuidarDaGuilda } from '../guilda.js';
import { acertarMantimentos, estragar } from '../mantimentos.js';
import { escolherDescanso, vigorDaTerra } from '../lavoura.js';
import { correrABoca } from '../favores.js';
import { conferir, novo, terreno } from './apoio.js';

const vila = avancarAnos(novo(7), 45);
const copia = () => carregar(salvar(vila), terreno);
/** Deixa a vila com tantos dias de comida, tudo no depósito. */
function comDias(mundo, dias) {
  for (const c of mundo.construcoes) if (c.despensa) c.despensa = 0;
  Object.assign(mundo.recursos, { defumado: 0, farinha: 0, pao: 0, comida: consumoDiario(mundo) * dias });
  for (const c of mundo.construcoes) if (c.pao) c.pao = 0;
  return mundo;
}

test('perto de um terço da terra descansa, mesmo com campos de tamanhos diferentes', () => {
  const lados = [[6, 10], [4, 8], [8, 4], [10, 10], [4, 4]];
  const campos = lados.map(([largura, altura], id) => ({ id, largura, altura, semDescanso: id % 3 }));
  const total = campos.reduce((s, c) => s + tamanhoDoCampo(c), 0);
  let maisCansado = 0;
  for (let ano = 0; ano < 12; ano++) {
    const param = escolherDescanso({ campos }, total * (2 / 3));
    const parte = [...param].reduce((s, c) => s + tamanhoDoCampo(c), 0) / total;
    assert.ok(parte > 0.2 && parte < 0.46, `descansou ${parte}`);
    for (const c of campos) c.semDescanso = param.has(c) ? 0 : c.semDescanso + 1;
    maisCansado = Math.max(maisCansado, ...campos.map((c) => c.semDescanso));
  }
  assert.ok(maisCansado <= 5, `um campo ficou ${maisCansado} anos sem parar`);
  assert.equal(vigorDaTerra({ semDescanso: 1 }), 1);
  assert.ok(vigorDaTerra({ semDescanso: 5 }) < 0.75);
});

test('com a reserva curta planta-se mais, come-se menos, nascem menos, e o celeiro passa na frente do templo', () => {
  const [pouca, muita] = [comDias(copia(), 25), comDias(copia(), 400)];
  assert.ok(folga(pouca) < 0.4 && folga(muita) > 1);
  assert.ok(colheitaNecessaria(pouca) > colheitaNecessaria(muita));
  assert.ok(vontadeDeFilhos(pouca) < 0.7);
  assert.equal(vontadeDeFilhos(muita), 1);
  assert.equal(porcao(muita, 400), 1);
  assert.ok(porcao({ ...pouca, dia: 260 }, 20) < 0.85);
  const vontade = (mundo, tipo) => faltasDaVila(mundo).find((f) => f.tipo === tipo)?.vontade ?? 0;
  assert.ok(vontade(pouca, 'pier') + vontade(pouca, 'celeiro') > vontade(muita, 'pier') + vontade(muita, 'celeiro'));
  assert.ok(metaDeDias({ ...vila, dia: 230 }) > metaDeDias({ ...vila, dia: 200 }), 'logo depois da colheita guarda-se mais');
});

test('em décadas a vila quase não passa fome, e a lista por tipo soma o total', () => {
  const mundo = copia();
  let comFome = 0;
  for (let dia = 0; dia < 360 * 12; dia++) {
    avancarDias(mundo, 1);
    if (mundo.fome > 0.1) comFome++;
    const lista = comidaPorTipo(mundo);
    assert.equal(lista.reduce((s, x) => s + x.quantidade, 0), Math.round(comidaTotal(mundo)));
    assert.ok(lista.every((x) => x.nome && x.quantidade > 0));
  }
  assert.ok(comFome < 360, `${comFome} dias de fome`);
  conferir(mundo);
  for (const fonte of ['colheita', 'pesca', 'leite', 'horta', 'ovos']) assert.ok(mundo.fontesPassadas[fonte] > 0, fonte);
  assert.ok(mundo.construcoes.some((c) => c.horta) && mundo.construcoes.some((c) => c.galinhas));
  assert.ok(PROJETOS.defumadouro && PROJETOS.guilda);
});

/** Uma vila com guilda e um só candidato, que decide conforme os traços que se lhe der. */
function candidato(tracos, extras = {}) {
  const mundo = copia();
  mundo.guilda = { desde: mundo.ano };
  mundo.rng = 7; // a resposta tem um tanto de sorte: fixa, para não depender de tudo o que a vila viveu antes
  mundo.feitos = mundo.feitos.filter((f) => !/guilda/.test(f.texto)); // o que a vila já comentava não conta
  mundo.mortos = mundo.mortos.map((m) => ({ ...m, morte: m.morte - 720 }));
  for (const p of mundo.pessoas) {
    Object.assign(p, { guilda: null, aprendendo: null, convite: null, doenca: null, fome: 0, porcao: 1 });
    if (p.profissao) p.habilidades[p.profissao] = Math.min(60, p.habilidades[p.profissao] ?? 5);
  }
  const p = mundo.pessoas.find((q) => q.profissao in ARTE && q.idade >= 28 && q.idade < 50);
  p.habilidades[p.profissao] = 90;
  Object.assign(p.tracos, tracos);
  Object.assign(p, { sonho: { tipo: 'ver_o_mundo', desde: 1 }, ...extras });
  for (let mes = 0; mes < 40 && !p.convite; mes++) cuidarDaGuilda(mundo);
  assert.ok(p.convite, 'a guilda não chamou');
  return { mundo, p };
}
const SIM = { ambicao: 97, sociavel: 97, empatia: 97, genioso: 10 };
const NAO = { ambicao: 3, sociavel: 3, empatia: 3, genioso: 95 };

test('quem aceita vira mestre e ganha respeito; quem recusa sem motivo perde um pouco, por um ano', () => {
  const sim = candidato(SIM);
  assert.equal(sim.p.guilda.titulo, 'mestre');
  assert.ok(sim.mundo.feitos.some((f) => f.quemId === sim.p.id && f.valor > 0));
  assert.equal(ficha(sim.mundo, sim.p.id).guilda.titulo, 'mestre');

  const { mundo, p } = candidato(NAO);
  assert.notEqual(p.guilda?.titulo, 'mestre'); // pode seguir ensinando como instrutor, por ser quem mais sabe
  assert.equal(p.convite.resposta, 'recusou');
  const castigo = () => mundo.feitos.some((f) => f.quemId === p.id && /guilda/.test(f.texto));
  assert.ok(castigo());
  mundo.diaTotal += 361;
  correrABoca(mundo);
  assert.ok(!castigo(), 'depois de um ano ninguém mais comenta');
});

test('doença não é castigada, e a guilda só volta a chamar depois de anos', () => {
  const { mundo, p } = candidato(NAO, { doenca: { nome: 'febre', ate: 1e9 } });
  assert.equal(p.convite.resposta, 'recusou');
  assert.ok(!mundo.feitos.some((f) => f.quemId === p.id && /guilda/.test(f.texto)));
  const ano = p.convite.ano;
  // Mais gente sabe do ofício, então não há pressa.
  for (const q of mundo.pessoas.filter((x) => x !== p && x.idade >= 20 && x.idade < 60).slice(0, 3)) q.habilidades[p.profissao] = 60;
  mundo.ano = ano + 4;
  for (let i = 0; i < 30; i++) cuidarDaGuilda(mundo);
  assert.equal(p.convite.ano, ano);
  mundo.ano = ano + 5;
  for (let i = 0; i < 30; i++) cuidarDaGuilda(mundo);
  assert.equal(p.convite.ano, ano + 5);
});

test('mestre tem poucos alunos, a aula junta os dois no mesmo lugar, e o aluno aprende', () => {
  const { mundo, p } = candidato(SIM);
  const oficio = p.profissao; // pode mudar de serviço enquanto as aulas correm
  const jovens = mundo.pessoas.filter((q) => q.idade >= 12 && q.idade <= 17).slice(0, 6);
  for (const q of jovens) Object.assign(q, { talento: p.profissao, aprendiz: false, desistiu: undefined, formado: false, paiId: null, maeId: null });
  cuidarDaGuilda(mundo);
  const alunos = mundo.pessoas.filter((q) => q.aprendendo?.mestreId === p.id);
  assert.ok(alunos.length > 0 && alunos.length <= 3);
  const [aluno] = alunos;
  const antes = aluno.habilidades[oficio] ?? 5;
  let aulas = 0;
  for (let dia = 0; dia < 300; dia++) {
    avancarDias(mundo, 1);
    if (aluno.atividade !== 'aprender_oficio') continue;
    assert.equal(aluno.comQuem, p.id);
    assert.equal(p.atividade, 'ensinar');
    assert.deepEqual([aluno.trabalhoX, aluno.trabalhoY], [p.trabalhoX, p.trabalhoY]);
    aulas++;
  }
  assert.ok(aulas > 5, `${aulas} aulas`);
  assert.ok(aluno.habilidades[oficio] > antes + 1);
});

test('o mundo da versão 10 continua, com a mesma comida e o mesmo livro', () => {
  const velho = JSON.parse(salvar(vila));
  velho.versao = 10;
  for (const campo of ['rendePorCampo', 'fontes', 'fontesPassadas', 'mantimentos', 'guilda']) delete velho[campo];
  velho.recursos.comida += velho.recursos.defumado;
  delete velho.recursos.defumado;
  for (const c of velho.campos) { delete c.semDescanso; c.rodizio = c.id % 3; }
  for (const c of velho.construcoes) { delete c.horta; delete c.galinhas; }
  for (const p of [...velho.pessoas, ...velho.mortos]) for (const campo of ['porcao', 'guilda', 'aprendendo', 'convite', 'aula', 'comQuem', 'formado']) delete p[campo];
  velho.configuracao.comida.margemDePlantio = 1;
  velho.construcoes = velho.construcoes.filter((c) => !['defumadouro', 'guilda'].includes(c.tipo));
  const mundo = carregar(JSON.stringify(velho), terreno);
  assert.equal(mundo.versao, 12);
  assert.deepEqual(mundo.livro, velho.livro);
  assert.deepEqual(mundo.pessoas.map((p) => p.id), velho.pessoas.map((p) => p.id));
  assert.equal(Math.round(comidaTotal(mundo)), Math.round(comidaTotal(vila)));
  assert.equal(comidaPorTipo(mundo)[0].tipo, 'grao');
  avancarDias(mundo, 400);
  conferir(mundo);
});

test('defumado não estraga nem vira grão', () => {
  const mundo = copia();
  for (const c of mundo.construcoes) if (c.tipo === 'casa') c.despensa = 0;
  mundo.recursos.comida = 500;
  mundo.recursos.defumado = 1000;
  for (const tipo of Object.keys(mundo.mantimentos)) mundo.mantimentos[tipo] = { peixe: 500, defumado: 1000 }[tipo] ?? 0;
  mundo.recursos.comida *= 1 - estragar(mundo);
  acertarMantimentos(mundo);
  assert.equal(Math.round(mundo.mantimentos.defumado), 1000);
  assert.ok(mundo.mantimentos.peixe < 500 && mundo.mantimentos.grao < 1e-6);
});

test('uma vila de dois campos não esgota a terra', () => {
  const mundo = novo(1, { configuracao: { populacao: { casaisIniciais: 1, fertilidade: 0 }, chegadas: { ativas: false } } });
  avancarAnos(mundo, 8);
  assert.ok(mundo.campos.length < 3);
  for (const c of mundo.campos) assert.equal(vigorDaTerra(c), 1);
});
