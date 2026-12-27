// Prepara o site montado para ir ao ar: node logica/publicar.js <pasta do site>
// O navegador guarda os arquivos por alguns minutos. Sem isto, logo depois de uma
// atualização ele junta páginas e código antigos com o mundo novo, e nada abre.
//  - Todo código e relevo ganha o selo da versão no endereço, e nunca se mistura.
//  - A página confere o selo no servidor e, se for antiga, busca a nova sozinha.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PAGINAS = ['index.html', 'cronica.html', 'arvore.html', 'graficos.html'];
const PASTAS = ['logica', 'mundo', 'paginas', 'som', 'visual'];

/** Roda dentro da página, antes de tudo. */
function conferirVersao(versao) {
  fetch(`versao.txt?${Date.now()}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.text() : versao))
    .then(async (atual) => {
      // Uma tentativa por versão em cada página, para nunca ficar recarregando sem parar.
      const chave = `versao ${location.pathname}`;
      if (atual === versao || sessionStorage.getItem(chave) === atual) return;
      sessionStorage.setItem(chave, atual);
      await fetch(location.href, { cache: 'reload' });
      location.reload();
    })
    .catch(() => {});
}

export function prepararSite(site) {
  const arquivos = PASTAS.flatMap((pasta) => readdirSync(join(site, pasta), { recursive: true })
    .map((nome) => `${pasta}/${nome.replaceAll('\\', '/')}`)).filter((nome) => /\.(js|json|css|mp3|ogg)$/.test(nome)).sort();
  const resumo = createHash('sha256');
  for (const nome of [...PAGINAS, ...arquivos]) resumo.update(nome).update(readFileSync(join(site, nome)));
  const versao = resumo.digest('hex').slice(0, 12);

  const codigo = arquivos.filter((nome) => nome.endsWith('.js'));
  const imports = Object.fromEntries(codigo.map((nome) => [`./${nome}`, `./${nome}?v=${versao}`]));
  const inicio = `<script>(${conferirVersao})('${versao}');</script>\n` +
    `<script type="importmap">${JSON.stringify({ imports })}</script>\n`;
  for (const pagina of PAGINAS) {
    const texto = readFileSync(join(site, pagina), 'utf8');
    if (!texto.includes('</head>')) throw new Error(`${pagina} não tem </head>`);
    writeFileSync(join(site, pagina), texto
      .replace(/mundo\/[\w-]+\.json(?=')/g, (nome) => (arquivos.includes(nome) ? `${nome}?v=${versao}` : nome))
      .replace(/paginas\/[\w-]+\.css(?=")/g, (nome) => `${nome}?v=${versao}`)
      .replace('</head>', () => `${inicio}</head>`));
  }
  writeFileSync(join(site, 'versao.txt'), versao);
  return versao;
}

if (import.meta.main ?? process.argv[1]?.endsWith('publicar.js')) {
  if (!process.argv[2]) throw new Error('Uso: node logica/publicar.js <pasta do site>');
  console.log(`Site pronto, versão ${prepararSite(process.argv[2])}`);
}
