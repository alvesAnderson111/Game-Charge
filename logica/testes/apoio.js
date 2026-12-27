import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATIVIDADES, criarMundo } from '../index.js';
import { faseDaObra } from '../construcao.js';
import { campoLigado, ligadaAoCentro, regiaoDoCentro, regioes } from '../passagem.js';

export const terreno = JSON.parse(readFileSync(new URL('../../mundo/terreno.json', import.meta.url), 'utf8'));

/** Um mundo de teste que nasceu no instante zero. */
export const novo = (semente, extras) => criarMundo({ terreno, semente, inicioReal: 0, ...extras });

/** O mundo não pode se contradizer: cada regra física e de família, conferida. */
export function conferir(mundo) {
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
        if (area.tipo !== 'pier' && area.tipo !== 'ponte') assert.equal(terreno.construivel[celula], 1);
      }
    }
  }
  for (const { x, y } of mundo.caminhos) assert.ok(!ocupadas.has(y * largura + x), 'caminho por cima de algo');
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  for (const c of mundo.construcoes) {
    assert.ok(ligadaAoCentro(mundo, c), `${c.tipo} sem caminho a pé`);
    assert.equal(c.fase, faseDaObra(c.progresso));
  }
  for (const c of mundo.campos) assert.ok(campoLigado(mundo, c), 'campo sem caminho a pé');
  for (const p of mundo.pessoas) {
    assert.equal(p.isolado, false);
    const destino = Math.floor(p.trabalhoY) * largura + Math.floor(p.trabalhoX);
    const dentro = mundo.construcoes.some((c) => p.trabalhoX >= c.x && p.trabalhoX <= c.x + c.largura &&
      p.trabalhoY >= c.y && p.trabalhoY <= c.y + c.altura);
    assert.ok(dentro || mapa[destino] === aqui, `${p.nome} foi ${p.atividade} onde não se chega`);
  }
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
  for (const valor of [...Object.values(mundo.recursos), mundo.rebanho.vacas, mundo.rebanho.ovelhas]) {
    assert.ok(Number.isFinite(valor) && valor >= 0);
  }
}
