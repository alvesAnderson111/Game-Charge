// Onde fica cada pessoa no desenho da árvore: gerações em faixas, casais lado a
// lado e filhos embaixo. Posições em colunas; a página transforma em pixels.
// Devolve { faixas [rótulos], colunas, pessoas [{id, x, faixa, laco, mais}], casais [[id, id]], familias [{pais, filhos, altura, niveis}] }.

const CABEM_NA_FAIXA = 30; // pessoas; mais do que isso não se lê de uma vez
const VAO = 0.35; // colunas entre famílias vizinhas

const g = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);
const porNascimento = (gente) => (a, b) => gente.get(a).nasceu - gente.get(b).nasceu || a - b;

/** Os casais e as linhas dos pais aos filhos, para as pessoas já colocadas. */
function ligar(gente, faixas, colocados) {
  const pessoas = [...colocados.values()];
  const menor = Math.min(...pessoas.map((p) => p.x));
  for (const p of pessoas) p.x = Math.round((p.x - menor) * 1000) / 1000;
  const casais = [];
  const familias = new Map();
  for (const { id, x, faixa } of pessoas) {
    const p = gente.get(id);
    for (const par of p.pares) {
      const q = colocados.get(par);
      if (id < par && q?.faixa === faixa && Math.abs(q.x - x) < 1.01) casais.push([id, par]);
    }
    const pais = [p.paiId, p.maeId].filter((q) => colocados.get(q)?.faixa === faixa - 1);
    if (!pais.length) continue;
    const chave = pais.join();
    if (!familias.has(chave)) familias.set(chave, { pais, filhos: [] });
    familias.get(chave).filhos.push(id);
  }
  // Famílias cujas linhas se cruzariam na mesma altura ganham alturas diferentes.
  const lista = [...familias.values()].map((f) => {
    const xs = [...f.pais, ...f.filhos].map((id) => colocados.get(id).x);
    return { ...f, faixa: colocados.get(f.pais[0]).faixa, de: Math.min(...xs), ate: Math.max(...xs) };
  }).sort((a, b) => a.faixa - b.faixa || a.de - b.de);
  for (const f of lista) {
    const usadas = new Set(lista.filter((o) => o.altura != null && o.faixa === f.faixa && o.de <= f.ate && f.de <= o.ate).map((o) => o.altura));
    f.altura = 0;
    while (usadas.has(f.altura)) f.altura++;
  }
  for (const f of lista) f.niveis = 1 + Math.max(...lista.filter((o) => o.faixa === f.faixa).map((o) => o.altura));
  // Quem tem filhos fora do desenho avisa; no casal, basta um dos dois.
  const avisados = new Set();
  for (const p of pessoas.toSorted((a, b) => a.faixa - b.faixa || a.x - b.x)) {
    const faltam = gente.get(p.id).filhos.filter((f) => !colocados.has(f) && !avisados.has(f));
    for (const f of faltam) avisados.add(f);
    p.mais = faltam.length;
  }
  return {
    faixas, colunas: Math.max(...pessoas.map((p) => p.x)) + 1, pessoas, casais,
    familias: lista.map(({ pais, filhos, altura, niveis }) => ({ pais, filhos, altura, niveis })),
  };
}

/** A pessoa com o par à direita; um segundo par fica à esquerda, e os outros, depois. */
const comPares = (id, pares) => [...pares.slice(1, 2), id, ...pares.slice(0, 1), ...pares.slice(2)];

/** Coloca uma família e tudo o que vem dela a partir da coluna x. Devolve a largura ocupada. */
function colocar(ramo, faixa, x, colocados, laco = () => null) {
  const { ids, ramos } = ramo;
  let largura = 0;
  for (const r of ramos) largura += colocar(r, faixa + 1, x + largura, colocados, laco) + VAO;
  largura = Math.max(0, largura - VAO);
  const folga = (largura - ids.length) / 2;
  if (folga < 0) mover(ramos, -folga, colocados);
  ids.forEach((id, i) => colocados.set(id, { id, x: x + Math.max(0, folga) + i, faixa, laco: laco(id) }));
  return Math.max(largura, ids.length);
}

function mover(ramos, quanto, colocados) {
  for (const { ids, ramos: abaixo } of ramos) {
    for (const id of ids) colocados.get(id).x += quanto;
    mover(abaixo, quanto, colocados);
  }
}

/** Os casais do alto e quantas gerações couberem abaixo deles. Põe em `vistos` quem entrou. */
function arvoreDeRaizes(gente, inicio, vistos, rotulo) {
  const ordem = porNascimento(gente);
  const unir = (id) => {
    const pares = gente.get(id).pares.filter((p) => !vistos.has(p));
    for (const p of [id, ...pares]) vistos.add(p);
    return { ids: comPares(id, pares), ramos: [] };
  };
  const raizes = [];
  for (const id of inicio) if (!vistos.has(id)) raizes.push(unir(id));
  let camada = raizes;
  let faixas = 1;
  while (camada.length) {
    const ids = new Set(camada.flatMap((r) => r.ids));
    const filhos = new Set([...ids].flatMap((id) => gente.get(id).filhos).filter((id) => !vistos.has(id)));
    const gentes = new Set([...filhos].flatMap((id) => [id, ...gente.get(id).pares]));
    if (!filhos.size || (faixas >= 2 && gentes.size > CABEM_NA_FAIXA)) break;
    const proxima = [];
    for (const ramo of camada) {
      const dele = [...new Set(ramo.ids.flatMap((id) => gente.get(id).filhos))].filter((id) => filhos.has(id)).sort(ordem);
      // Quem casou com alguém de outro ramo fica na ponta, perto dele.
      const deFora = (id) => gente.get(id).pares.some((p) => filhos.has(p) && !dele.includes(p));
      for (const id of [...dele.filter((x) => !deFora(x)), ...dele.filter(deFora)]) {
        if (vistos.has(id)) continue;
        const novo = unir(id);
        ramo.ramos.push(novo);
        proxima.push(novo);
      }
    }
    camada = proxima;
    faixas++;
  }
  const colocados = new Map();
  const donos = new Set(raizes.flatMap((r) => r.ids));
  const laco = (id) => (donos.has(id) || gente.get(id).maeId != null ? null : 'veio de fora');
  let x = 0;
  for (const raiz of raizes) x += colocar(raiz, 0, x, colocados, laco) + VAO * 2;
  return ligar(gente, Array.from({ length: faixas }, (_, i) => rotulo(i)), colocados);
}

const GERACOES = ['Fundadores da vila', 'Filhos dos fundadores', 'Netos dos fundadores', 'Bisnetos dos fundadores'];
const DE_FORA = ['1ª geração na vila', 'Filhos', 'Netos', 'Bisnetos'];

/**
 * A vila inteira: a árvore dos fundadores, uma para cada família que chegou
 * depois e tem alguém vivo fora das anteriores, e os ids dos moradores que
 * nasceram abaixo do que cabe nos desenhos.
 */
export function arvoresDaVila(gente) {
  const todos = [...gente.values()].sort((a, b) => a.id - b.id);
  const vistos = new Set();
  const fundadores = arvoreDeRaizes(gente, todos.filter((p) => p.fundador).map((p) => p.id), vistos,
    (i) => `${i + 1}ª geração${GERACOES[i] ? `: ${GERACOES[i].toLowerCase()}` : ''}`);
  const chegadas = [];
  for (const p of todos) {
    if (vistos.has(p.id) || p.fundador || gente.has(p.paiId) || gente.has(p.maeId)) continue;
    const tentativa = new Set(vistos);
    const arvore = arvoreDeRaizes(gente, [p.id], tentativa, (i) => DE_FORA[i] ?? `${i + 1}ª geração`);
    if (!arvore.pessoas.some((q) => gente.get(q.id).vivo)) continue;
    for (const id of tentativa) vistos.add(id);
    chegadas.push({ familia: p.familia, arvore });
  }
  return { fundadores, chegadas, restantes: todos.filter((p) => p.vivo && !vistos.has(p.id)).map((p) => p.id) };
}

/** Uma pessoa no meio: avós e pais em cima, irmãos e par ao lado, filhos e netos embaixo. */
export function arvoreDaPessoa(gente, id) {
  const p = gente.get(id);
  const ordem = porNascimento(gente);
  const conhecidos = (ids) => ids.filter((x) => gente.has(x));
  const pais = conhecidos([p.paiId, p.maeId]);
  const avos = pais.map((x) => conhecidos([gente.get(x).paiId, gente.get(x).maeId]));
  const irmaos = [...new Set(pais.flatMap((x) => gente.get(x).filhos))].filter((x) => x !== id && !p.pares.includes(x)).sort(ordem);
  const temAvos = avos.some((a) => a.length);
  const meio = (pais.length ? 1 : 0) + (temAvos ? 1 : 0);

  // Entre parentes casados alguém pode caber em dois lugares: vale o primeiro.
  const vistos = new Set([id, ...p.pares, ...irmaos, ...pais, ...avos.flat()]);
  const novos = (ids) => ids.filter((x) => !vistos.has(x) && vistos.add(x));
  const filhos = novos(p.filhos.toSorted(ordem));
  const ramos = filhos.map((f) => ({ f, pares: novos(gente.get(f).pares) }))
    .map(({ f, pares }) => ({ ids: comPares(f, pares), ramos: novos(gente.get(f).filhos.toSorted(ordem)).map((n) => ({ ids: [n], ramos: [] })) }));

  const lacos = new Map([[id, null]]);
  const dizer = (ids, feminino, masculino) => { for (const x of ids) if (!lacos.has(x)) lacos.set(x, g(gente.get(x), feminino, masculino)); };
  dizer(pais, 'mãe', 'pai');
  dizer(p.pares, 'esposa', 'marido');
  dizer(irmaos.filter((x) => gente.get(x).paiId === p.paiId && gente.get(x).maeId === p.maeId), 'irmã', 'irmão');
  dizer(irmaos, 'meia-irmã', 'meio-irmão');
  dizer(avos.flat(), 'avó', 'avô');
  dizer(filhos, 'filha', 'filho');
  dizer(ramos.flatMap((r) => r.ids), 'nora', 'genro');
  dizer(ramos.flatMap((r) => r.ramos.flatMap((n) => n.ids)), 'neta', 'neto');
  const laco = (x) => lacos.get(x);

  const colocados = new Map();
  const maisVelhos = irmaos.filter((x) => ordem(x, id) < 0);
  const maisNovos = irmaos.filter((x) => ordem(x, id) > 0);
  colocar({ ids: comPares(id, p.pares), ramos }, meio, 0, colocados, laco);
  const daFaixa = () => [...colocados.values()].filter((c) => c.faixa === meio).map((c) => c.x);
  const por = (ids, faixa, x) => ids.forEach((q, i) => { if (!colocados.has(q)) colocados.set(q, { id: q, x: x + i, faixa, laco: laco(q) }); });
  por(maisVelhos, meio, Math.min(...daFaixa()) - maisVelhos.length - VAO);
  por(maisNovos, meio, Math.max(...daFaixa()) + 1 + VAO);
  if (pais.length) {
    const xs = [id, ...irmaos].map((q) => colocados.get(q).x);
    const centro = (Math.min(...xs) + Math.max(...xs)) / 2;
    por(pais, meio - 1, centro - (pais.length - 1) / 2);
    const [a, b] = avos;
    if (b?.length && a.length) {
      por(a, 0, centro - a.length - VAO / 2 + 0.5);
      por(b, 0, centro + VAO / 2 + 0.5);
    } else avos.forEach((par, i) => por(par, 0, colocados.get(pais[i]).x - (par.length - 1) / 2));
  }
  const nome = p.nome.split(' ')[0];
  const abaixo = [filhos.length && 'Filhos', ramos.some((r) => r.ramos.length) && 'Netos'].filter(Boolean);
  const dela = [nome, p.pares.length && g(p, 'marido', 'esposa'), irmaos.length && 'irmãos'].filter(Boolean);
  const rotulo = dela.length === 3 ? `${dela[0]}, ${dela[1]} e ${dela[2]}` : dela.join(' e ');
  return ligar(gente, [...(temAvos ? ['Avós'] : []), ...(pais.length ? ['Pais'] : []), rotulo, ...abaixo], colocados);
}
