// Janela com o relatorio de uma pessoa ou de uma construcao. Recebe o objeto de ficha(), da simulacao, e
// esconde o que vier vazio.
import { sorte } from './geometria.js';

const el = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; };
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Retrato de 24x24 pixels, desenhado com as mesmas cores do boneco. */
function retrato(tela, a, f) {
  const c = tela.getContext('2d'), P = (cor, x, y, l, h) => { c.fillStyle = cor; c.fillRect(x, y, l, h); };
  const hex = (k, m = 1) => `#${k.clone().multiplyScalar(m).getHexString()}`;
  const cab = f.idade > 58 ? ['#dcdcd4', '#b4b8b4'] : [hex(a.cabelo), hex(a.cabelo, 0.6)], pele = hex(a.pele), sombra = hex(a.pele, 0.72);
  P('#5d8f7a', 0, 0, 24, 24); P('#6fa386', 0, 0, 24, 9); P('#4c7a6b', 0, 20, 24, 4);
  if (a.mulher) { P(cab[1], 5, 8, 14, 12); P(cab[0], 5, 6, 3, 13); P(cab[0], 16, 6, 3, 13); }
  P(hex(a.roupa, 0.65), 4, 19, 16, 5); P(hex(a.roupa), 5, 18, 14, 5); P(sombra, 10, 16, 4, 3);
  P(pele, 7, 6, 10, 11); P(sombra, 7, 15, 10, 2); P(sombra, 11, 12, 2, 1);
  P(cab[0], 6, 3, 12, 4); P(cab[1], 6, 6, 12, 1); P(cab[0], sorte(f.id, 21) < 0.5 ? 7 : 12, 6, 5, 2);
  P('#2a1c1c', 9, 10, 1, 2); P('#2a1c1c', 14, 10, 1, 2);
  const h = f.humor ?? 60;
  P('#8a3f36', 10, 14, 4, 1); if (h > 65) { P('#8a3f36', 9, 13, 1, 1); P('#8a3f36', 14, 13, 1, 1); } else if (h < 35) { P('#8a3f36', 9, 15, 1, 1); P('#8a3f36', 14, 15, 1, 1); }
  if (!a.mulher && f.idade > 24 && sorte(f.id, 22) < 0.65) { P(cab[1], 7, 13, 2, 4); P(cab[1], 15, 13, 2, 4); P(cab[1], 8, 15, 8, 3); P('#8a3f36', 10, 15, 4, 1); }
}

/** Desenho de 24x24 da construcao, com a cor do telhado que ela tem na vila. */
function fachada(tela, cores, tipo, abandonada) {
  const c = tela.getContext('2d'), P = (cor, x, y, l, h) => { c.fillStyle = cor; c.fillRect(x, y, l, h); };
  P('#5d8f7a', 0, 0, 24, 24); P('#7fae5a', 0, 18, 24, 6);
  if (tipo === 'pier') { P('#2f8f96', 0, 10, 24, 14); for (const x of [5, 16]) P('#6b3820', x, 9, 3, 13); P('#b07a42', 3, 11, 18, 4); P('#8a4a26', 3, 15, 18, 1); return; }
  const pedra = (x, y, c) => { P(c, x + 1, y, 3, 1); P(c, x, y + 1, 5, 6); P('#a8412f', x + 2, y + 2, 1, 3); };
  if (tipo === 'cemiterio') { P('#7d8885', 0, 11, 24, 2); P('#9aa39a', 0, 12, 24, 2); pedra(2, 12, '#b4baa8'); pedra(10, 10, '#a4aba0'); pedra(17, 13, '#b9bdac'); P('#6d4a2e', 9, 18, 7, 3); P('#f6c945', 10, 17, 1, 1); P('#ffffff', 14, 17, 1, 1); return; }
  if (tipo === 'curral') { P('#b59a5c', 0, 15, 24, 9); P('#f2ead6', 8, 11, 8, 6); P('#3a3030', 6, 12, 3, 3); P('#3a3030', 9, 17, 1, 2); P('#3a3030', 14, 17, 1, 2); for (const y of [15, 19]) P('#b07a42', 0, y, 24, 1); for (const x of [2, 11, 20]) P('#8a4a26', x, 13, 2, 9); return; }
  const parede = { celeiro: '#b8472f', oficina: '#8f9a84', igreja: '#a5603a', armazem: '#b07a42', moinho: '#c98f4e', forno: '#dcbf8c', tecelagem: '#e4d8b4' }[tipo] || '#d9c9a0';
  P(parede, 5, 12, 14, 8); P('#75836f', 4, 19, 16, 2); P('#8a4a26', 5, 12, 1, 8); P('#8a4a26', 18, 12, 1, 8);
  for (let i = 0; i < 8; i++) { P(cores[i % 3 === 2 ? 1 : 0], 10 - i, 4 + i, 4 + i * 2, 1); P(cores[2], 10 - i + (i * 5) % (4 + i * 2), 4 + i, 1, 1); }
  if (tipo === 'igreja') { P(cores[1], 11, 0, 2, 5); P('#f6cf58', 11, 0, 2, 1); }
  if (tipo === 'moinho') { P('#6b3820', 17, 12, 6, 6); P('#c8692f', 18, 11, 4, 8); P('#c8692f', 16, 13, 8, 4); P('#6b3820', 19, 14, 2, 2); P('#5fb7c4', 15, 20, 9, 2); }
  if (tipo === 'forno') { P('#c77b4c', 13, 13, 9, 7); P('#a85f3a', 14, 12, 7, 1); P('#2b1a18', 15, 15, 5, 5); P('#ff8a3a', 16, 18, 3, 2); P('#4a2a1c', 7, 14, 4, 6); return; }
  if (tipo === 'tecelagem') { P('#6b3820', 13, 13, 5, 7); P('#c9453b', 14, 14, 3, 3); P('#f4eeda', 14, 17, 3, 2); P('#4a2a1c', 7, 14, 4, 6); return; }
  P('#4a2a1c', 7, 14, 4, 6); if (tipo !== 'celeiro') P(abandonada ? '#3c4a5c' : '#ffcf6b', 13, 14, 3, 3);
}

export function criarFicha(caixa, { buscar, agora, buscarCasa, arvore, aparencia, telhado, aoAbrir, aoFechar }) {
  let relogio = 0;
  const parente = (p) => {
    const b = el('button', !p.vivo ? 'morta' : '', !p.vivo ? `${p.nome} (†)` : p.nome); b.type = 'button';
    b.onclick = () => abrir(p.id); return b;
  };
  const grupo = (pai, titulo, lista) => {
    const l = (lista || []).filter(Boolean); if (!l.length) return;
    const d = el('div', 'grupo'); d.append(el('span', '', titulo)); const n = el('div'); n.append(...l.map(parente)); d.append(n); pai.append(d);
  };
  const secao = (titulo, texto) => { const s = el('section'); s.append(el('h3', '', titulo)); if (texto) s.append(el('p', '', texto)); caixa.append(s); return s; };

  function fechar() { if (caixa.hidden) return; caixa.hidden = true; aoFechar?.(); }
  function comecar() {
    caixa.replaceChildren();
    const topo = el('header'), tela = el('canvas'), t = el('div'), x = el('button', 'fechar', '×');
    tela.width = tela.height = 24; tela.setAttribute('aria-hidden', 'true');
    x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.onclick = fechar;
    topo.append(tela, t, x); caixa.append(topo);
    return { tela, t };
  }
  const memorias = (titulo, lista) => {
    const s = secao(titulo), l = el('ol');
    for (const m of lista) { const i = el('li'); i.append(el('span', '', `Ano ${m.ano}`), el('p', '', m.texto)); if (m.nota) { const n = el('small', '', m.nota); n.style.cssText = 'display:block;color:#635c4c'; i.lastChild.append(n); } l.append(i); }
    s.append(l);
  };
  function abrirCasa(id) {
    const d = buscarCasa(id); if (!d) return false;
    const { tela, t } = comecar(); fachada(tela, telhado(d), d.tipo, d.abandonada);
    t.append(el('h2', '', d.nome), el('p', '', d.estado));
    if (d.texto) caixa.append(el('p', 'resumo', d.texto));
    if (d.tituloGente) {
      const s = secao(d.tituloGente), l = el('div', 'gente');
      for (const f of d.gente.slice(0, 24).map(buscar).filter(Boolean)) {
        const b = el('button'), r = el('canvas'), n = el('span');
        b.type = 'button'; r.width = r.height = 24; r.setAttribute('aria-hidden', 'true'); retrato(r, aparencia(f), f);
        n.append(el('b', '', f.nome), el('small', '', [f.profissao, `${f.idade} ${f.idade === 1 ? 'ano' : 'anos'}`].filter(Boolean).join(', ')));
        b.append(r, n); b.onclick = () => abrir(f.id); l.append(b);
      }
      s.append(l);
    }
    if (d.despensa.length) { const s = secao(d.tipo === 'casa' ? 'Despensa' : d.tipo === 'curral' ? 'Rebanho' : 'Estoque'); for (const x of d.despensa) s.append(el('p', '', x)); }
    if (d.tumulos?.length) {
      const s = secao(`Aqui descansam (${d.tumulos.length})`), l = el('ol');
      for (const x of d.tumulos) { const i = el('li'), b = el('button', '', x.nome); b.type = 'button'; b.onclick = () => abrir(x.id); i.append(el('span', '', `Ano ${x.ano}`), b); l.append(i); }
      s.append(l);
    }
    if (d.historia.length) memorias('O que aconteceu aqui', d.historia);
    caixa.hidden = false; caixa.scrollTop = 0; aoAbrir?.({ casa: id }); return true;
  }
  /** O mercador nao mora na vila: a janela so diz quem e e o que negocia. */
  function abrirMercador(m) {
    const { tela, t } = comecar(), c = tela.getContext('2d'), P = (cor, x, y, l, h) => { c.fillStyle = cor; c.fillRect(x, y, l, h); };
    P('#5d8f7a', 0, 0, 24, 24); P('#6d3b7a', 4, 18, 16, 6); P('#e3a273', 7, 8, 10, 10); P('#8a4a22', 7, 14, 10, 4); P('#8a3f36', 10, 15, 4, 1); P('#2a1c1c', 9, 11, 1, 2); P('#2a1c1c', 14, 11, 1, 2); P('#3f6f5a', 2, 7, 20, 2); P('#3f6f5a', 7, 2, 10, 5); P('#f0c24c', 16, 2, 1, 4);
    t.append(el('h2', '', m.nome || 'Mercador'), el('p', '', 'Mercador de passagem'));
    caixa.append(el('p', 'resumo', m.partida ? 'Já desmontou a banca e segue viagem.' : 'Veio a pé, com o cavalo de carga, para trocar o que sobra na vila.'));
    if (m.traz?.length) secao('O que traz', maiuscula(m.traz.join(', ')));
    if (m.leva?.length) secao('O que leva', maiuscula(m.leva.join(', ')));
    caixa.hidden = false; caixa.scrollTop = 0; aoAbrir?.({}); return true;
  }
  function abrir(id) {
    const f = buscar(id); if (!f) return false;
    const { tela, t } = comecar(); retrato(tela, aparencia(f), f);
    t.append(el('h2', '', f.nome), el('p', '', [f.chefe && 'Chefe da vila', f.profissao && maiuscula(f.profissao), f.idade != null && `${f.idade} ${f.idade === 1 ? 'ano' : 'anos'}`].filter(Boolean).join(', ')));
    const vida = [f.partiu && 'Partiu do vale', f.morte && `Morreu${f.morte.frase ? ` ${f.morte.frase}` : ''} no ano ${f.morte.ano}${!f.morte.frase && f.morte.causa ? ` (${f.morte.causa})` : ''}`].filter(Boolean).join(', ');
    if (vida) t.append(el('p', 'vida', vida));
    if (f.resumo) caixa.append(el('p', 'resumo', f.resumo));
    if (f.vivo && (f.humor != null || f.atividade)) {
      // o que o boneco faz na tela neste instante; sem boneco, o que diz a simulacao
      const dizer = () => maiuscula(agora?.(id) || f.atividade || ''), s = secao('Agora', dizer() || null), linha = s.querySelector('p');
      if (linha) { clearInterval(relogio); relogio = setInterval(() => { if (caixa.hidden || !linha.isConnected) clearInterval(relogio); else if (linha.textContent !== dizer()) linha.textContent = dizer(); }, 400); }
      if (f.porque) s.append(el('p', 'motivo', `Motivo do dia: ${f.porque}`));
      if (f.humor != null) {
        const h = Math.round(f.humor), m = el('div', 'humor'), b = el('i'); b.style.width = `${h}%`;
        const trilho = el('div'); trilho.append(b); m.append(el('span', '', `Humor: ${h > 75 ? 'feliz' : h > 45 ? 'bem' : h > 25 ? 'abatido' : 'sofrendo'}`), trilho); s.append(m);
      }
    }
    if (f.decisoes?.length) memorias('O que decidiu, e por quê', f.decisoes.slice(0, 8).map((x) => ({ ano: x.ano, texto: maiuscula(x.texto), nota: x.porque && `Porque ${x.porque}` })));
    if (f.plano) {
      const s = secao('Plano de vida', `${maiuscula(f.plano.objetivo)}, desde o ano ${f.plano.desde}`), d = el('div', 'traco'), trilho = el('div', 'trilho'), b = el('i'), linha = el('div');
      b.style.width = `${f.plano.avanco}%`; trilho.append(b); linha.append(el('span', '', 'Quanto já andou'), el('b', '', `${f.plano.avanco}%`));
      d.append(linha, trilho, el('small', '', `O que faz: ${f.plano.como}`), el('small', '', `O que custa: ${f.plano.custo}`)); s.append(d);
    }
    if (f.reputacao) {
      const s = secao('O que a vila diz', maiuscula(f.reputacao.texto)), l = el('ol');
      for (const m of f.reputacao.motivos) { const i = el('li'); i.append(el('span', '', `Ano ${m.ano}`), el('p', '', maiuscula(m.texto))); l.append(i); }
      if (l.childElementCount) s.append(l);
    }
    if (f.dividas?.length) { const s = secao('Contas com os vizinhos'); for (const d of f.dividas) if (d.com) { const n = el('div', 'grupo'), q = el('div'); q.append(parente(d.com)); n.append(el('span', '', d.texto), q); s.append(n); } }
    if (f.vivo && f.roupa?.nome) secao('Roupa', maiuscula([f.roupa.nome, f.roupa.estado].filter(Boolean).join(', ')));
    if (f.vivo && f.ferramenta?.nome) secao('Ferramenta', `${maiuscula(f.ferramenta.nome)}${f.ferramenta.material && !/ de (pedra|ferro)/.test(f.ferramenta.nome) ? ` de ${f.ferramenta.material}` : ''}${f.ferramenta.estado ? `, ${f.ferramenta.estado}` : ''}`);
    if (f.temperamento?.length) {
      const s = secao('Temperamento');
      for (const x of f.temperamento) {
        const v = Math.round(Math.min(100, Math.max(0, x.valor))), d = el('div', 'traco'), linha = el('div'), trilho = el('div', 'trilho'), b = el('i');
        b.style.width = `${v}%`; trilho.append(b); linha.append(el('span', '', maiuscula(x.nome)), el('b', '', `${v}%`)); d.append(linha, trilho);
        if (x.efeito) d.append(el('small', '', maiuscula(x.efeito))); s.append(d);
      }
    } else if (f.jeito?.length) secao('Jeito de ser', maiuscula(f.jeito.join(', ')));
    if (f.mudancas?.length) memorias('Como a vida mudou esta pessoa', f.mudancas.slice(0, 8).map((m) => ({ ano: m.ano, texto: maiuscula(m.texto) })));
    if (f.vivo && f.desejo?.texto) secao('Vontade do momento', maiuscula(f.desejo.texto));
    if (f.sonho?.texto && !f.plano) secao('Sonho', maiuscula(f.sonho.texto) + (f.sonho.realizadoNoAno ? ` (realizado no ano ${f.sonho.realizadoNoAno})` : ''));
    if (f.sonhosRealizados?.length) memorias('Sonhos realizados', f.sonhosRealizados.map((x) => ({ ano: x.ano, texto: maiuscula(x.texto) })));
    if ([f.conjuge, ...(f.pais || []), ...(f.irmaos || []), ...(f.filhos || [])].some(Boolean)) {
      const s = secao('Família');
      if (arvore?.()) { const a = el('a', '', 'Ver na árvore'); a.href = `arvore.html#${f.id}`; s.append(a); }
      grupo(s, 'Pais', f.pais); grupo(s, 'Casamento', [f.conjuge]); grupo(s, 'Filhos', f.filhos); grupo(s, 'Irmãos', f.irmaos);
    }
    if (f.vivo && f.casa?.id != null) {
      const b = el('button', '', `Ver a casa${f.casa.familia ? ` da família ${f.casa.familia}` : ''}`); b.type = 'button'; b.onclick = () => abrirCasa(f.casa.id);
      secao('Onde mora').append(b);
    }
    if (f.amigos?.length || f.desafetos?.length || f.brigas?.length) {
      const s = secao('Convívio'); grupo(s, 'Amigos', f.amigos); grupo(s, 'Desafetos', f.desafetos);
      if (f.brigas?.length) {
        const d = el('div', 'grupo brigas'); d.append(el('span', '', 'Brigas'));
        for (const x of f.brigas.slice(0, 6)) {
          const quem = x.com?.id != null && (buscar(x.com.id) || { ...x.com, vivo: true }), i = el('div', 'briga'); if (quem) i.append(parente(quem));
          i.append(el('p', '', [x.motivo && maiuscula(x.motivo), typeof x.gravidade === 'string' && x.gravidade, x.ano != null && `ano ${x.ano}`].filter(Boolean).join(', ')), el('small', x.aberta ? 'aberta' : '', x.aberta ? 'Ainda sem acordo' : 'Já resolvida')); d.append(i);
        }
        s.append(d);
      }
    }
    if (f.recordacao) secao('No pensamento', `${f.recordacao.texto} (ano ${f.recordacao.ano})`);
    if (f.lembrancas?.length) memorias('O que viveu', f.lembrancas.slice(0, 12));
    if (f.historias?.length) memorias('O que lembra da vila', f.historias.slice(0, 16).map((h) => ({ ...h, nota: `${h.fonte}, lembrança ${h.estado}` })));
    if (f.licoes?.length) { const s = secao('O que essas lembranças mudam'); for (const l of f.licoes) s.append(el('p', '', maiuscula(l.texto))); }
    caixa.hidden = false; caixa.scrollTop = 0; aoAbrir?.({ pessoa: id }); return true;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  return { abrir, abrirCasa, abrirMercador, fechar };
}
