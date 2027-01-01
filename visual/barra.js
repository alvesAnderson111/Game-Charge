// Barra de cima, como a de um jogo: data e tempo, os numeros da vila e os menus.
// Cronica, arvore e graficos sao paginas proprias; aqui elas abrem num painel sobre a vila.
import * as V from '../logica/index.js';
import { el, retratoDe } from '../paginas/janela.js';

const { comidaTotal, consumoDiario, dataDoDia } = V;
const COR = { m: '#a5683c', l: '#c8692f', v: '#d8433f', a: '#f0c24c', c: '#f3eee1', g: '#5f9a35', f: '#86b83a', p: '#f0b98a', z: '#3f6fc4', b: '#8fc7e8', t: '#8a5a35', e: '#e6c08a', k: '#5b4a4c', s: '#9aa3ab' };
// 12 por 12 pixels, uma letra por cor
const ICONE = {
  gente: ['............', '...mmmm.....', '..mmmmmm....', '..mppppm....', '..pkppkp....', '..pppppp....', '...pppp.....', '..zzzzzz....', '.zzzzzzzz...', '.pzzzzzzp...', '..zzzzzz....', '..mm..mm....'],
  comida: ['............', '.....g......', '....g.......', '..vvgvv.....', '.vcvvvvv.aa.', '.vvvvvvvaaaa', '.vvvvvvvaaaa', '..vvvvv..aa.', 'llllllllllll', '.lmlmlmlmll.', '.lmlmlmlmll.', '..llllllll..'],
  madeira: ['............', '....tttttt..', '...tttttteee', '...ttttteeee', '....ttttteee', '.tttttt.....', 'ttttteee.ttt', 'tttteeeetttt', 'ttttteeettte', '.tttttt..tte', '............', '............'],
  rebanho: ['............', '............', '...ccccccc..', '..ccccccccc.', 'kkcccccccccc', 'kkkccccccccc', 'kkkccccccccc', '.kccccccccc.', '...ccccccc..', '...k.k.k.k..', '...k.k.k.k..', '............'],
  pedra: ['............', '............', '.....sss....', '....scccs...', '...scssss...', '...ssssssk..', '..ssssskkk..', '.scsssskscs.', 'scssssksssss', 'ssssskkssssk', 'kkkkkkkkkkkk', '............'],
  cronica: ['............', '.vvvvvvvvv..', '.vccccccccv.', '.vcmmmmmccv.', '.vccccccccv.', '.vcmmmmcccv.', '.vccccccccv.', '.vcmmmmmccv.', '.vccccccccv.', '.vvvvvvvvvv.', '..ccccccccc.', '............'],
  arvore: ['....ffff....', '..ffggggff..', '.fggvggggff.', 'fgggggggvggf', 'fgvgggggggff', '.fgggvggggf.', '..ffgggfff..', '....gmmg....', '.....mm.....', '.....mm.....', '....mmmm....', '............'],
  graficos: ['............', 'm........vv.', 'm........vv.', 'm........vv.', 'm....aa..vv.', 'm....aa..vv.', 'm....aa..vv.', 'm.zz.aa..vv.', 'm.zz.aa..vv.', 'm.zz.aa..vv.', 'mmmmmmmmmmmm', '............'],
  som: ['............', '.....m......', '....mm..m...', '...mcm...m..', '.mmmcm.m..m.', '.mcccm..m.m.', '.mcccm..m.m.', '.mmmcm.m..m.', '...mcm...m..', '....mm..m...', '.....m......', '............'],
  sol: ['.....a......', '..a..a..a...', '...aaaaa....', '..aaccaaa...', '..acaaaaa...', 'aaaaaaaaaaa.', '..aaaaaaa...', '..aaaaaaa...', '...aaaaa....', '..a..a..a...', '.....a......', '............'],
  nublado: ['............', '............', '....cccc....', '...cccccc...', '.cccccccccc.', 'cccccccccccc', 'cccccccccccc', 'ssssssssssss', '.ssssssssss.', '............', '............', '............'],
  chuva: ['....cccc....', '...cccccc...', '.cccccccccc.', 'cccccccccccc', 'ssssssssssss', '.ssssssssss.', '............', '..b..b..b...', '..b..b..b...', '....b..b..b.', '....b..b..b.', '............'],
  tempestade: ['....ssss....', '...ssssss...', '.ssssssssss.', 'ssssssssssss', '.ssssssssss.', '.....aa.....', '....aa..b...', '..b.aaaa.b..', '..b...aa....', '.....aa...b.', '.....a....b.', '............'],
  neve: ['............', '.....c......', '...c.c.c....', '....ccc.....', '.c..ccc..c..', '..ccccccc...', '.c..ccc..c..', '....ccc.....', '...c.c.c....', '.....c......', '............', '............'],
  neblina: ['............', '..cccccccc..', '............', 'cccccccc.cc.', '............', '.ccccccccccc', '............', 'cc.ccccccc..', '............', '..ccccccccc.', '............', '............'],
};
function icone(nome) {
  const t = document.createElement('canvas'); t.width = t.height = 12; t.className = 'icone'; t.setAttribute('aria-hidden', 'true'); pintar(t, nome); return t;
}
function pintar(t, nome) {
  if (t.dataset.nome === nome) return; t.dataset.nome = nome;
  const c = t.getContext('2d'); c.clearRect(0, 0, 12, 12);
  (ICONE[nome] || ICONE.sol).forEach((l, y) => [...l].forEach((k, x) => { if (COR[k]) { c.fillStyle = COR[k]; c.fillRect(x, y, 1, 1); } }));
}

const TEMPO = { sol: 'sol', nublado: 'céu nublado', chuva: 'chuva', tempestade: 'tempestade', neve: 'neve caindo', neblina: 'neblina' };
const ESTACAO = { primavera: 'Primavera', verao: 'Verão', outono: 'Outono', inverno: 'Inverno' };
const PAGINA = { 'cronica.html': 'Crônica do escriba', 'arvore.html': 'Árvore das famílias', 'graficos.html': 'Gráficos da vila' };
const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/** `aoAbrir` avisa quando um painel cobre a vila; `existe(pagina)` avisa quais paginas esta publicacao tem. */
export function criarBarra({ aoAbrir, existe, buscar, abrirPessoa, localizar }) {
  const $ = (id) => document.getElementById(id), tempo = icone('sol'), numeros = {};
  $('ceu').append(tempo);
  for (const b of document.querySelectorAll('#barra [data-icone]')) b.prepend(icone(b.dataset.icone));
  for (const [n, nome] of [['gente', 'Gente'], ['comida', 'Comida'], ['madeira', 'Madeira'], ['pedra', 'Pedra'], ['rebanho', 'Rebanho']]) {
    // a comida abre uma lista por tipo logo abaixo
    const abre = n === 'comida', d = el(abre ? 'details' : 'div', abre ? '' : 'numero'), t = abre ? el('summary', 'numero') : d, v = el('b');
    t.append(icone(n), v, el('small', '', nome)); if (abre) { d.id = 'comida'; d.append(t, el('div', 'solta')); } $('numeros').append(d); numeros[n] = { d: t, v };
  }

  const soltas = (menos) => { for (const d of [$('volume'), $('comida')]) if (!menos || !d.contains(menos)) d.open = false; };
  function listar(mundo, comida, dias) {
    if (!$('comida').open) return;
    const l = el('dl'), tipos = V.comidaPorTipo?.(mundo) || [];
    for (const t of tipos) l.append(el('dt', '', t.nome), el('dd', '', inteiro.format(t.quantidade)));
    l.append(el('dt', 'total', 'Total'), el('dd', 'total', inteiro.format(Math.round(comida))));
    $('comida').lastChild.replaceChildren(el('h2', '', 'Comida guardada'), el('p', 'fraco', `Em rações. Dá para ${dias} ${dias === 1 ? 'dia' : 'dias'}.`), l);
  }
  let agora = null; $('comida').addEventListener('toggle', () => agora && listar(...agora));
  // cada pagina aberta fica guardada por um tempo: voltar a ela e na hora
  const painel = $('painel'), guardados = new Map(), VALE = 5 * 60 * 1000; let quadro = null, antes = null;
  const arquivo = (endereco) => new URL(endereco, location.href).pathname.split('/').pop();
  function fechar() {
    if (painel.hidden) return; painel.hidden = true; quadro?.contentDocument?.querySelector('dialog[open]')?.close();
    marcar(null); aoAbrir?.(false); antes?.focus?.();
  }
  const marcar = (pagina) => { for (const a of document.querySelectorAll('#menus > a')) a.setAttribute('aria-current', arquivo(a.href) === pagina); $('nome-do-painel').textContent = PAGINA[pagina] || ''; };
  function criarQuadro(endereco) {
    const q = document.createElement('iframe'); q.pagina = arquivo(endereco); q.nasceu = Date.now(); q.title = PAGINA[q.pagina];
    q.onload = () => {
      const w = q.contentWindow; let onde; try { onde = arquivo(w.location.href); } catch { return; }
      if (w.location.href === 'about:blank') return;
      if (!PAGINA[onde]) { guardados.delete(q.pagina); q.remove(); if (q === quadro) fechar(); return; }   // "Ver a vila": a vila ja esta aqui atras
      if (onde !== q.pagina) { guardados.get(onde)?.remove(); guardados.delete(q.pagina); guardados.set(onde, q); q.pagina = onde; q.title = PAGINA[onde]; }
      q.pronto = true; if (q === quadro) marcar(onde);
      w.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !w.document.querySelector('dialog[open]')) fechar(); });
    };
    q.src = endereco; guardados.set(q.pagina, q); $('folha').append(q); return q;
  }
  function abrir(endereco) {
    if (painel.hidden) antes = document.activeElement;
    const pagina = arquivo(endereco), alvo = new URL(endereco, location.href).hash;
    let q = guardados.get(pagina);
    if (q && (!q.pronto || Date.now() - q.nasceu > VALE)) { q.remove(); guardados.delete(pagina); q = null; }
    if (!q) q = criarQuadro(endereco);
    else if (q.contentWindow.location.hash !== alvo) q.contentWindow.location.hash = alvo;   // a arvore de outra pessoa
    for (const outro of guardados.values()) outro.hidden = outro !== q;
    quadro = q; marcar(pagina); painel.hidden = false; aoAbrir?.(true); $('fechar-painel').focus();
  }
  $('fechar-painel').onclick = fechar;
  painel.addEventListener('pointerdown', (e) => { if (e.target === painel) fechar(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { fechar(); soltas(); } });
  // com Ctrl ou o botao do meio a pagina ainda abre em outra aba
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button || !PAGINA[arquivo(a.href)]) return;
    e.preventDefault(); if (!painel.hidden && a.closest('#barra') && a.getAttribute('aria-current') === 'true') fechar(); else abrir(a.href);
  });
  document.addEventListener('pointerdown', (e) => soltas(e.target));
  for (const a of document.querySelectorAll('#menus > a')) fetch(a.href, { method: 'HEAD' }).then((r) => { a.hidden = !r.ok; if (r.ok) existe?.(arquivo(a.href)); }).catch(() => {});

  // o ultimo de cada tipo de aviso: retrato de quem viveu aquilo, ou um desenho
  const DESENHO = { festa: 'comida', obra: 'madeira', construcao: 'madeira' }; let ultimo = null;
  function avisar(eventos) {
    const lista = eventos.slice(-3).reverse(), marca = lista.map((e) => e.id).join(); if (marca === ultimo) return; ultimo = marca;
    $('avisos').hidden = !lista.length;
    $('eventos').replaceChildren(...lista.map((e) => {
      const p = (e.pessoas || []).map(buscar).find(Boolean), b = el(p ? 'button' : 'div'), t = el('span', '', e.texto);
      t.append(el('small', '', dataDoDia(e.dia).texto)); b.append(p ? retratoDe(p) : icone(DESENHO[e.tipo] || 'cronica'), t);
      if (p) { b.type = 'button'; b.onclick = () => abrirPessoa(p.id); }
      return b;
    }));
  }

  // quem chefia a vila fica sempre a vista; o clique mostra onde essa pessoa esta
  let chefia = null; $('chefe').onclick = () => { if (chefia == null) return; fechar(); localizar(chefia); };
  function mostrarChefe(chefe) {
    const f = chefe && buscar(chefe.id); $('chefe').hidden = !f; document.body.classList.toggle('sem-chefe', !f);
    if (!f) { chefia = null; return; } if (chefia === f.id) return; chefia = f.id;
    const t = el('span'); t.append(el('small', '', 'Chefe da vila'), el('b', '', chefe.nome)); $('chefe').replaceChildren(retratoDe(f), t);
  }

  return {
    abrir, fechar,
    atualizar(mundo) {
      avisar(mundo.eventos); mostrarChefe(mundo.chefe);
      $('titulo').textContent = mundo.mes ? `${mundo.diaDoMes === 1 ? '1º' : mundo.diaDoMes} de ${mundo.mes}, ano ${mundo.ano}` : `Ano ${mundo.ano}`;
      $('detalhe').textContent = [ESTACAO[mundo.estacao], TEMPO[mundo.tempo?.tipo], mundo.festa?.nome].filter(Boolean).join(', ');
      pintar(tempo, mundo.tempo?.tipo || 'sol');
      const n = mundo.pessoas.length, R = mundo.rebanho || {}, comida = comidaTotal(mundo), gasto = consumoDiario(mundo), dias = gasto ? Math.round(comida / gasto) : 0;
      const por = (k, v, dica) => { numeros[k].v.textContent = v; numeros[k].d.title = dica; };
      por('gente', n, `${mundo.porte[0].toUpperCase()}${mundo.porte.slice(1)} com ${n} ${n === 1 ? 'pessoa' : 'pessoas'}`);
      por('comida', dias > 999 ? '999+ dias' : `${dias} ${dias === 1 ? 'dia' : 'dias'}`, `${inteiro.format(comida)} rações guardadas`);
      agora = [mundo, comida, dias]; listar(...agora);
      por('madeira', `${inteiro.format(mundo.recursos.madeira)} m³`, 'Madeira guardada pela vila');
      numeros.pedra.d.hidden = mundo.recursos.pedra == null; por('pedra', inteiro.format(mundo.recursos.pedra || 0), 'Blocos de pedra guardados pela vila');
      por('rebanho', inteiro.format((R.vacas || 0) + (R.ovelhas || 0)), `${Math.round(R.vacas || 0)} vacas e ${Math.round(R.ovelhas || 0)} ovelhas`);
      // a proxima obra que a vila decidiu fazer
      const p = mundo.plano, falta = [p?.falta?.madeira > 0 && `${inteiro.format(Math.ceil(p.falta.madeira))} m³ de madeira`, p?.falta?.pedra > 0 && `${inteiro.format(Math.ceil(p.falta.pedra))} de pedra`].filter(Boolean);
      $('plano').hidden = !p;
      if (p) {
        $('plano-nome').textContent = p.nome; $('plano-motivo').textContent = p.motivo || ''; $('plano-falta').textContent = falta.length ? `Falta juntar ${falta.join(' e ')}` : 'Já tem todo o material';
        const v = Math.round(p.vontade ?? 0); $('plano-vontade').style.width = `${v}%`; $('plano-quanto').textContent = `${v}%`;
      }
    },
  };
}
