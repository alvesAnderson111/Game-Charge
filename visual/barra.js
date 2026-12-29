// Barra de cima, como a de um jogo: data e tempo, os numeros da vila e os menus.
// Cronica, arvore e graficos sao paginas proprias; aqui elas abrem num painel sobre a vila.
import { comidaTotal, consumoDiario } from '../logica/index.js';

const COR = { m: '#6b3820', l: '#c8692f', v: '#d8433f', a: '#f0c24c', c: '#f3eee1', g: '#5f9a35', f: '#86b83a', p: '#f0b98a', z: '#3f6fc4', b: '#8fc7e8', t: '#8a5a35', e: '#e6c08a', k: '#2a1c1c', s: '#9aa3ab' };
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
export function criarBarra({ aoAbrir, existe }) {
  const $ = (id) => document.getElementById(id), tempo = icone('sol'), numeros = {};
  $('ceu').append(tempo);
  for (const b of document.querySelectorAll('#barra [data-icone]')) b.prepend(icone(b.dataset.icone));
  for (const [n, nome] of [['gente', 'Gente'], ['comida', 'Comida'], ['madeira', 'Madeira'], ['pedra', 'Pedra'], ['rebanho', 'Rebanho']]) {
    const d = document.createElement('div'), v = document.createElement('b'), r = document.createElement('small'); r.textContent = nome; d.className = 'numero'; d.append(icone(n), v, r); $('numeros').append(d); numeros[n] = { d, v };
  }

  const painel = $('painel'); let quadro = null, antes = null;
  const arquivo = (endereco) => new URL(endereco, location.href).pathname.split('/').pop();
  function fechar() {
    if (painel.hidden) return; painel.hidden = true; quadro?.remove(); quadro = null; marcar(null); aoAbrir?.(false); antes?.focus?.();
  }
  const marcar = (pagina) => { for (const a of document.querySelectorAll('#barra nav a')) a.setAttribute('aria-current', arquivo(a.href) === pagina); $('nome-do-painel').textContent = PAGINA[pagina] || ''; };
  function abrir(endereco) {
    if (painel.hidden) antes = document.activeElement;
    quadro?.remove(); quadro = document.createElement('iframe'); const este = quadro; quadro.title = PAGINA[arquivo(endereco)]; marcar(arquivo(endereco));
    este.onload = () => {
      const w = este.contentWindow; let onde; try { onde = arquivo(w.location.href); } catch { return; }
      if (este !== quadro || w.location.href === 'about:blank') return;
      if (!PAGINA[onde]) { fechar(); return; }                 // "Ver a vila": a vila ja esta aqui atras
      marcar(onde);
      // a barra ja tem o titulo e os menus que a pagina repete; as cores passam a ser as da vila
      const s = w.document.createElement('style'); s.textContent = '.pagina > header { display: none; } .pagina { padding-top: 14px; } :root:root { color-scheme: light; --fundo: #f3eee1; --folha: #fdfaf2; --linha: #d3c9ab; --tinta: #2b2a24; --fraca: #635c4c; --musgo: #56683a; --garanca: #a3372a; --serie-1: #2a78d6; --serie-2: #b0641c; }'; w.document.head.append(s);
      w.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !w.document.querySelector('dialog[open]')) fechar(); });
    };
    este.src = endereco; painel.append(este); painel.hidden = false; aoAbrir?.(true); $('fechar-painel').focus();
  }
  $('fechar-painel').onclick = fechar;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { fechar(); $('volume').open = false; } });
  // com Ctrl ou o botao do meio a pagina ainda abre em outra aba
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button || !PAGINA[arquivo(a.href)]) return;
    e.preventDefault(); if (!painel.hidden && a.closest('#barra') && a.getAttribute('aria-current') === 'true') fechar(); else abrir(a.href);
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#volume')) $('volume').open = false; });
  for (const a of document.querySelectorAll('#barra nav a')) fetch(a.href, { method: 'HEAD' }).then((r) => { a.hidden = !r.ok; if (r.ok) existe?.(arquivo(a.href)); }).catch(() => {});

  return {
    abrir, fechar,
    atualizar(mundo) {
      $('titulo').textContent = mundo.mes ? `${mundo.diaDoMes === 1 ? '1º' : mundo.diaDoMes} de ${mundo.mes}, ano ${mundo.ano}` : `Ano ${mundo.ano}`;
      $('detalhe').textContent = [ESTACAO[mundo.estacao], TEMPO[mundo.tempo?.tipo], mundo.festa?.nome].filter(Boolean).join(', ');
      pintar(tempo, mundo.tempo?.tipo || 'sol');
      const n = mundo.pessoas.length, R = mundo.rebanho || {}, comida = comidaTotal(mundo), gasto = consumoDiario(mundo), dias = gasto ? Math.round(comida / gasto) : 0;
      const por = (k, v, dica) => { numeros[k].v.textContent = v; numeros[k].d.title = dica; };
      por('gente', n, `${mundo.porte[0].toUpperCase()}${mundo.porte.slice(1)} com ${n} ${n === 1 ? 'pessoa' : 'pessoas'}${mundo.chefe ? `, chefe: ${mundo.chefe.nome}` : ''}`);
      por('comida', dias > 999 ? '999+ dias' : `${dias} ${dias === 1 ? 'dia' : 'dias'}`, `${inteiro.format(comida)} rações guardadas`);
      por('madeira', `${inteiro.format(mundo.recursos.madeira)} m³`, 'Madeira guardada pela vila');
      numeros.pedra.d.hidden = mundo.recursos.pedra == null; por('pedra', inteiro.format(mundo.recursos.pedra || 0), 'Blocos de pedra guardados pela vila');
      por('rebanho', inteiro.format((R.vacas || 0) + (R.ovelhas || 0)), `${Math.round(R.vacas || 0)} vacas e ${Math.round(R.ovelhas || 0)} ovelhas`);
      // a proxima obra que a vila decidiu fazer
      const p = mundo.plano, falta = [p?.falta?.madeira > 0 && `${inteiro.format(Math.ceil(p.falta.madeira))} m³ de madeira`, p?.falta?.pedra > 0 && `${inteiro.format(Math.ceil(p.falta.pedra))} de pedra`].filter(Boolean);
      $('plano').hidden = !p;
      if (p) {
        $('plano-nome').textContent = p.nome; $('plano-motivo').textContent = p.motivo || ''; $('plano-falta').textContent = falta.length ? `Falta juntar ${falta.join(' e ')}` : 'Já tem todo o material';
        $('plano-vontade').value = p.vontade ?? 0; $('plano-vontade').title = `Vontade da vila: ${Math.round(p.vontade ?? 0)}%`;
      }
    },
  };
}
