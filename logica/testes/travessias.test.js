import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indice, refazerOcupacao } from '../estado.js';
import { GANHO_QUE_PEDE_PONTE, faltaDePonte, melhorAtalho, olharCaminhos, voltaAte } from '../travessias.js';

const LADO = 64;

/** Um rio de norte a sul com um único vau lá embaixo, e uma casa cheia na outra margem. */
function vilaComVolta(gente) {
  const agua = (x, y) => x >= 30 && x < 33 && y < 58;
  const tipo = Array.from({ length: LADO * LADO }, (_, i) => (agua(i % LADO, Math.floor(i / LADO)) ? 1 : 0));
  const zeros = () => new Array(LADO * LADO).fill(0);
  const terreno = {
    largura: LADO, altura: LADO, tipos: ['grama', 'agua'], tipo,
    elevacao: zeros(), madeira: zeros(), construivel: tipo.map((t) => (t ? 0 : 1)),
  };
  const casa = { id: 1, tipo: 'casa', estado: 'pronta', x: 40, y: 8, largura: 2, altura: 2, rotacao: 1, rota: [] };
  const pessoas = Array.from({ length: gente }, (_, i) => ({ id: 10 + i, nome: 'Ana', patronimico: 'Olsdatter', sexo: 'F', idade: 30, vivo: true, casaId: 1 }));
  return { terreno, centro: { x: 20, y: 8 }, construcoes: [casa], campos: [], pessoas, mortos: [], patio: null };
}

test('quem dá uma volta grande todo dia faz a vila querer uma ponte ali', () => {
  const mundo = vilaComVolta(30);
  refazerOcupacao(mundo);
  assert.ok(voltaAte(mundo, { x: 44, y: 8, largura: 2, altura: 2 }) > 60);
  assert.equal(voltaAte(mundo, { x: 10, y: 8, largura: 2, altura: 2 }), 0);
  olharCaminhos(mundo);
  assert.ok(mundo.travessia.ganho >= GANHO_QUE_PEDE_PONTE);
  assert.equal(mundo.travessia.lugar.largura, 5);
  assert.ok(Math.abs(mundo.travessia.lugar.y - 8) <= 10);
  const falta = faltaDePonte(mundo);
  assert.ok(falta.vontade >= 50);
  assert.match(falta.motivo, /Ana Olsdatter cansou de dar a volta/);

  mundo.construcoes.push({ id: 2, tipo: 'ponte', estado: 'pronta', ...mundo.travessia.lugar, rota: [] });
  refazerOcupacao(mundo);
  assert.equal(melhorAtalho(mundo), null);
  assert.ok(indice(mundo).daPraca);
});

test('uma volta que pouca gente faz não paga uma ponte', () => {
  const mundo = vilaComVolta(30);
  mundo.pessoas.length = 25;
  mundo.pessoas.forEach((p, i) => { if (i >= 3) p.casaId = null; });
  refazerOcupacao(mundo);
  olharCaminhos(mundo);
  assert.equal(mundo.travessia, null);
});
