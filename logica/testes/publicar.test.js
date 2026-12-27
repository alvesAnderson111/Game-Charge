import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { prepararSite } from '../publicar.js';

const raiz = new URL('../../', import.meta.url);

function montar(t, mudar = () => {}) {
  const site = mkdtempSync(join(tmpdir(), 'site-'));
  t.after(() => rmSync(site, { recursive: true }));
  for (const nome of ['index.html', 'cronica.html', 'arvore.html', 'graficos.html', 'logica', 'mundo', 'paginas', 'som', 'visual']) {
    cpSync(new URL(nome, raiz), join(site, nome), { recursive: true });
  }
  mudar(site);
  const versao = prepararSite(site);
  return { versao, ler: (nome) => readFileSync(join(site, nome), 'utf8') };
}

test('o site publicado põe o selo da versão em todo o código e no relevo', (t) => {
  const { versao, ler } = montar(t);
  assert.equal(ler('versao.txt'), versao);
  for (const pagina of ['index.html', 'cronica.html', 'arvore.html', 'graficos.html']) {
    const texto = ler(pagina);
    const { imports } = JSON.parse(texto.match(/<script type="importmap">(.*?)<\/script>/)[1]);
    assert.equal(imports['./logica/mundo.js'], `./logica/mundo.js?v=${versao}`);
    assert.ok(texto.indexOf('importmap') < texto.indexOf('type="module"'));
  }
  assert.ok(ler('index.html').includes(`mundo/terreno.json?v=${versao}'`));
  assert.ok(ler('index.html').includes("estado/mundo.json'"));
  assert.ok(ler('cronica.html').includes(`paginas/estilo.css?v=${versao}"`));
});

test('o selo só muda quando o site muda', (t) => {
  const { versao } = montar(t);
  assert.equal(montar(t).versao, versao);
  assert.notEqual(montar(t, (site) => appendFileSync(join(site, 'logica/mundo.js'), '\n// outra')).versao, versao);
});
