import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arvoreGenealogica, avancarAnos } from '../index.js';
import { arvoreDaPessoa, arvoresDaVila } from '../../paginas/desenho-arvore.js';
import { novo } from './apoio.js';

function conferirDesenho(gente, arvore) {
  const lugar = new Map(arvore.pessoas.map((p) => [p.id, p]));
  assert.equal(lugar.size, arvore.pessoas.length, 'alguém aparece duas vezes');
  for (const faixa of arvore.faixas.keys()) {
    const xs = arvore.pessoas.filter((p) => p.faixa === faixa).map((p) => p.x).sort((a, b) => a - b);
    assert.ok(xs.length, `faixa ${faixa} vazia`);
    xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] >= 0.999, `quadros sobrepostos na faixa ${faixa}`));
    assert.ok(xs[0] >= 0 && xs.at(-1) + 1 <= arvore.colunas + 1e-6);
  }
  for (const p of arvore.pessoas) assert.ok(arvore.faixas[p.faixa], 'faixa sem rótulo');
  for (const { pais, filhos } of arvore.familias) {
    for (const f of filhos) for (const p of pais) {
      assert.ok(gente.get(p).filhos.includes(f));
      assert.equal(lugar.get(f).faixa, lugar.get(p).faixa + 1);
    }
  }
}

test('o desenho da árvore não sobrepõe ninguém e liga cada filho aos pais', () => {
  for (const [semente, anos] of [[1, 1], [2, 30], [5, 60], [3, 110]]) {
    const mundo = avancarAnos(novo(semente), anos);
    const gente = arvoreGenealogica(mundo, []);
    const { fundadores: inicio, chegadas, restantes } = arvoresDaVila(gente);
    const naPagina = [...restantes];
    for (const arvore of [inicio, ...chegadas.map((c) => c.arvore)]) {
      conferirDesenho(gente, arvore);
      naPagina.push(...arvore.pessoas.map((p) => p.id));
    }
    assert.equal(new Set(naPagina).size, naPagina.length, 'alguém em duas árvores');
    for (const p of mundo.pessoas) assert.ok(naPagina.includes(p.id), `${p.nome} mora na vila e não está na página`);
    assert.equal(inicio.pessoas.filter((p) => p.faixa === 0 && gente.get(p.id).fundador).length, 4);
    for (const id of gente.keys()) {
      const arvore = arvoreDaPessoa(gente, id);
      conferirDesenho(gente, arvore);
      const vistos = new Set(arvore.pessoas.map((p) => p.id));
      const p = gente.get(id);
      for (const x of [...p.filhos, ...p.pares, p.paiId, p.maeId]) if (gente.has(x)) assert.ok(vistos.has(x));
    }
  }
});
