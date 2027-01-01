// Sentimentos: nascem de um fato, pesam conforme o jeito, passam com o tempo e viram gestos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avancarAnos, avancarDias, carregar, ficha, salvar } from '../index.js';
import { fixarSentimentos, passarSentimentos, quanto, sentir } from '../sentimentos.js';
import { conferir, novo, terreno } from './apoio.js';

const vila = avancarAnos(novo(5), 40);
const copia = () => carregar(salvar(vila), terreno);
const adulto = (mundo) => mundo.pessoas.find((p) => p.idade >= 25);

test('o mesmo fato pesa mais em uns do que em outros, e passa com o tempo', () => {
  const mundo = copia();
  const [a, b] = mundo.pessoas.filter((p) => p.idade >= 20);
  for (const p of [a, b]) p.sentimentos = [];
  a.tracos.genioso = 90;
  b.tracos.genioso = 10;
  sentir(mundo, a, 'raiva', 40, { causa: 'teste' });
  sentir(mundo, b, 'raiva', 40, { causa: 'teste' });
  assert.ok(quanto(a, 'raiva') > quanto(b, 'raiva'));
  const antes = quanto(a, 'raiva');
  for (let d = 0; d < 120; d++) passarSentimentos(a);
  assert.ok(quanto(a, 'raiva') < antes * 0.6);
  for (let d = 0; d < 900; d++) passarSentimentos(a);
  assert.equal(a.sentimentos.length, 0);
});

test('quem só sente saudade e tristeza não sente outra coisa, e isso não passa', () => {
  const mundo = copia();
  const p = adulto(mundo);
  fixarSentimentos(mundo, p, { saudade: 'sente falta de um mundo que não é este', tristeza: 'só olha as estátuas' });
  sentir(mundo, p, 'alegria', 90, { causa: 'teste' });
  for (let d = 0; d < 2000; d++) passarSentimentos(p);
  assert.deepEqual(p.sentimentos.map((s) => s.tipo).toSorted(), ['saudade', 'tristeza']);
  assert.ok(quanto(p, 'saudade') >= 80);
});

test('a morte de um filho deixa tristeza e saudade, com nome', () => {
  const mundo = copia();
  avancarAnos(mundo, 15);
  const comSaudade = mundo.pessoas.flatMap((p) => p.sentimentos.filter((s) => s.tipo === 'saudade' && s.alvoId != null));
  assert.ok(comSaudade.length > 0);
});

test('a vila sente, faz gestos, escreve sobre eles e continua inteira', () => {
  const mundo = copia();
  const gestos = new Set();
  for (let d = 0; d < 360 * 25; d += 3) {
    avancarDias(mundo, 3);
    for (const p of mundo.pessoas) if (p.ato) gestos.add(p.ato.atividade);
  }
  for (const gesto of ['consolar', 'ser_consolado', 'namorar', 'desabafar']) assert.ok(gestos.has(gesto), gesto);
  for (const p of mundo.pessoas) {
    const f = ficha(mundo, p.id);
    for (const s of f.sentimentos) assert.ok(s.forca > 0 && s.forca <= 100 && s.causa && s.visivel, `${f.nome}: ${s.tipo}`);
    assert.ok(!f.coracao || !/\{|undefined|null/.test(f.coracao), f.coracao);
    assert.ok(p.sentimentos.length <= 9);
  }
  conferir(mundo);
});

test('um mundo da versão 11 ganha o que a vida deixou, sem mudar quem vive', () => {
  const antigo = JSON.parse(salvar(vila));
  antigo.versao = 11;
  delete antigo.ultimoSentido;
  for (const p of [...antigo.pessoas, ...antigo.mortos]) for (const chave of ['sentimentos', 'datas', 'ato', 'soSente', 'atoDepois']) delete p[chave];
  const mundo = carregar(JSON.stringify(antigo), terreno);
  assert.equal(mundo.versao, 13);
  assert.equal(mundo.pessoas.length, vila.pessoas.length);
  assert.ok(mundo.pessoas.some((p) => p.sentimentos.length));
  avancarAnos(mundo, 2);
  conferir(mundo);
});
