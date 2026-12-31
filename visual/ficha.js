// Janela sobre a vila: uma pessoa, uma construcao ou o mercador. O conteudo da pessoa vem de paginas/janela.js,
// que a cronica e a arvore tambem usam.
import { anos, comecar, el, listaDeGente, maiuscula, memorias, mostrarPessoa, secao, tela } from '../paginas/janela.js';
import { fachada, retratoDoMercador, retratoDoVisitante } from './retrato.js';

export function criarFicha(caixa, { buscar, agora, buscarCasa, arvore, telhado, buscarVisitante, aoAbrir, aoFechar }) {
  let relogio = 0;
  function fechar() { if (caixa.hidden) return; caixa.hidden = true; clearInterval(relogio); aoFechar?.(); }
  function pronta(o) { caixa.hidden = false; caixa.scrollTop = 0; aoAbrir?.(o); return true; }
  const corpo = () => { const d = el('div', 'corpo'); caixa.append(d); return d; };

  function abrirCasa(id) {
    const d = buscarCasa(id); if (!d) return false;
    clearInterval(relogio); caixa.classList.remove('partiu');
    comecar(caixa, { desenho: tela((t) => fachada(t, telhado(d), d.tipo, d.abandonada)), nome: d.nome, linhas: [d.estado], fechar });
    if (d.texto) caixa.append(el('p', 'resumo', d.texto));
    const c = corpo();
    if (d.tituloGente) secao(c, d.tituloGente).append(listaDeGente(d.gente.slice(0, 24).map(buscar).filter(Boolean).map((p) => ({ p, nota: [p.profissao && maiuscula(p.profissao), anos(p.idade)].filter(Boolean).join(', ') })), abrir));
    if (d.despensa.length) {
      const l = el('dl'), s = secao(c, d.tipo === 'casa' ? 'Despensa' : d.tipo === 'curral' ? 'Rebanho' : 'Estoque');
      for (const x of d.despensa) { const [nome, valor] = x.split(/: (.*)/); if (valor) l.append(el('dt', '', nome), el('dd', '', maiuscula(valor))); else s.append(el('p', '', x)); }
      if (l.childElementCount) s.append(l);
    }
    memorias(c, `Aqui descansam (${d.tumulos?.length})`, d.tumulos?.map((x) => ({ ano: x.ano, quem: x })), abrir);
    memorias(c, 'O que aconteceu aqui', d.historia, abrir);
    return pronta({ casa: id });
  }

  /** O mercador nao mora na vila: a janela so diz quem e e o que negocia. */
  function abrirMercador(m) {
    clearInterval(relogio); caixa.classList.remove('partiu');
    comecar(caixa, { desenho: tela(retratoDoMercador), nome: m.nome || 'Mercador', linhas: ['Mercador de passagem'], fechar });
    caixa.append(el('p', 'resumo', m.partida ? 'Já desmontou a banca e segue viagem.' : 'Veio a pé, com o cavalo de carga, para trocar o que sobra na vila.'));
    const c = corpo();
    if (m.traz?.length) secao(c, 'O que traz', maiuscula(m.traz.join(', ')));
    if (m.leva?.length) secao(c, 'O que leva', maiuscula(m.leva.join(', ')));
    return pronta({});
  }

  /** O visitante nao e da vila: a janela so diz o nome e o que ele sente. */
  function abrirVisitante(v) {
    clearInterval(relogio); caixa.classList.remove('partiu');
    comecar(caixa, { desenho: tela(retratoDoVisitante), nome: v.nome, linhas: ['Não é morador. Não envelhece.'], fechar });
    const agoraE = el('p', 'resumo', v.onde); caixa.append(agoraE);
    const c = corpo(); for (const s of v.sentimentos ?? []) secao(c, maiuscula(s.tipo), maiuscula(s.causa) + '.');
    relogio = setInterval(() => { const d = buscarVisitante?.(); if (d && d.onde !== agoraE.textContent) agoraE.textContent = d.onde; }, 500);
    return pronta({});
  }

  function abrir(id) {
    const f = buscar(id); if (!f) return false;
    clearInterval(relogio);
    const fazendo = mostrarPessoa(caixa, f, { abrir, fechar, buscar, agora, abrirCasa, comArvore: arvore?.() });
    // o que o boneco faz na tela neste instante; sem boneco, o que diz a simulacao
    if (fazendo) relogio = setInterval(() => { const t = maiuscula(agora?.(id) || f.atividade || ''); if (t && fazendo.textContent !== t) fazendo.textContent = t; }, 400);
    return pronta({ pessoa: id });
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  return { abrir, abrirCasa, abrirMercador, abrirVisitante, fechar };
}
