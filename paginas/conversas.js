// O quadro de conversas: abre e fecha ao lado da vila e mostra quem disse o quê
// para quem, da mais antiga para a mais nova.
import { dataDaConversa } from '../logica/index.js';
import { buscarPessoa } from '../logica/estado.js';
import { el, retratoDe } from './janela.js';

const lembrado = (chave, padrao) => { try { return localStorage.getItem(chave) ?? padrao; } catch { return padrao; } };
const guardar = (chave, valor) => { try { localStorage.setItem(chave, valor); } catch { /* navegador sem memória */ } };

/** `localizar(id)` abre a janela de quem falou; `baloes(sim)` liga ou desliga os balões. */
export function criarConversas({ localizar, baloes }) {
  const botao = el('button', 'flutua', 'Conversas');
  botao.type = 'button';
  botao.id = 'abrir-conversas';
  botao.setAttribute('aria-controls', 'conversas');
  const quadro = el('aside', 'flutua');
  quadro.id = 'conversas';
  quadro.setAttribute('aria-label', 'Conversas da vila');
  const topo = el('header');
  const fechar = el('button', 'fechar', '×');
  fechar.type = 'button';
  fechar.setAttribute('aria-label', 'Fechar as conversas');
  const chave = el('label');
  const caixa = el('input');
  caixa.type = 'checkbox';
  chave.append(caixa, ' Balões na vila');
  topo.append(el('h2', '', 'Conversas'), chave, fechar);
  const lista = el('ol');
  lista.tabIndex = 0;
  const vazio = el('p', 'fraco', 'Ninguém puxou assunto ainda.');
  quadro.append(topo, vazio, lista);
  document.body.append(botao, quadro);

  let mundo = null;
  let desenhada = 0; // número da última conversa já na lista

  function quem(v, k) {
    const b = el('button', 'quem', v.nomes[k]);
    b.type = 'button';
    b.onclick = () => localizar(v.ids[k]);
    return b;
  }

  function item(v) {
    const li = el('li');
    li.append(el('small', '', dataDaConversa(v)));
    for (const [k, fala] of v.falas) {
      const linha = el('div', 'fala');
      const p = buscarPessoa(mundo, v.ids[k]);
      const cabeca = el('p', 'nomes');
      cabeca.append(quem(v, k), el('span', 'fraco', ' para '), v.tema === 'tumulo' ? el('span', '', `${v.nomes[1 - k]}, no túmulo`) : quem(v, 1 - k));
      const corpo = el('div');
      corpo.append(cabeca, el('p', '', fala));
      linha.append(p ? retratoDe(p) : el('span'), corpo);
      li.append(linha);
    }
    return li;
  }

  function atualizar(novo = mundo) {
    mundo = novo;
    if (quadro.hidden || !mundo) return;
    const todas = mundo.conversas?.ultimas ?? [];
    const novas = todas.filter((v) => v.n > desenhada);
    vazio.hidden = todas.length > 0;
    if (!novas.length) return;
    const noFim = !desenhada || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 60;
    lista.append(...novas.map(item));
    while (lista.childElementCount > todas.length) lista.firstChild.remove();
    desenhada = todas.at(-1).n;
    if (noFim) lista.scrollTop = lista.scrollHeight;
  }

  function mostrar(sim) {
    quadro.hidden = !sim;
    botao.hidden = sim;
    botao.setAttribute('aria-expanded', String(sim));
    document.body.classList.toggle('com-conversas', sim);
    guardar('conversas abertas', sim ? 'sim' : 'nao');
    if (sim) atualizar();
  }
  botao.onclick = () => { mostrar(true); fechar.focus(); };
  fechar.onclick = () => { mostrar(false); botao.focus(); };
  quadro.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar.click(); } else e.stopPropagation(); });
  caixa.checked = lembrado('balões', 'sim') === 'sim';
  caixa.onchange = () => { guardar('balões', caixa.checked ? 'sim' : 'nao'); baloes(caixa.checked); };
  baloes(caixa.checked);
  mostrar(lembrado('conversas abertas', 'nao') === 'sim');

  return { atualizar };
}
