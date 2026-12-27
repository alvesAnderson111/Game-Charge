// Janela com o relatorio de uma pessoa. Recebe o objeto de fichaDaPessoa() e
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

export function criarFicha(caixa, { buscar, aparencia, aoAbrir, aoFechar }) {
  const parente = (p) => {
    const b = el('button', p.viva === false ? 'morta' : '', p.viva === false ? `${p.nome} (†)` : p.nome); b.type = 'button';
    b.onclick = () => abrir(p.id); return b;
  };
  const grupo = (pai, titulo, lista) => {
    const l = (lista || []).filter(Boolean); if (!l.length) return;
    const d = el('div', 'grupo'); d.append(el('span', '', titulo)); const n = el('div'); n.append(...l.map(parente)); d.append(n); pai.append(d);
  };
  const secao = (titulo, texto) => { const s = el('section'); s.append(el('h3', '', titulo)); if (texto) s.append(el('p', '', texto)); caixa.append(s); return s; };

  function fechar() { if (caixa.hidden) return; caixa.hidden = true; aoFechar?.(); }
  function abrir(id) {
    const f = buscar(id); if (!f) return false;
    caixa.replaceChildren();
    const topo = el('header'), tela = el('canvas'), t = el('div'), x = el('button', 'fechar', '×');
    tela.width = tela.height = 24; tela.setAttribute('aria-hidden', 'true'); retrato(tela, aparencia(f), f);
    x.type = 'button'; x.setAttribute('aria-label', 'Fechar'); x.onclick = fechar;
    const sobrenome = f.familia && !String(f.nome).includes(f.familia) ? ` ${f.familia}` : '';
    t.append(el('h2', '', f.nome + sobrenome), el('p', '', [f.profissao && maiuscula(f.profissao), f.idade != null && `${f.idade} ${f.idade === 1 ? 'ano' : 'anos'}`].filter(Boolean).join(', ')));
    const vida = [f.nascimento && `Nasceu no ano ${f.nascimento.ano}`, f.morte && `morreu no ano ${f.morte.ano}${f.morte.causa ? ` (${f.morte.causa})` : ''}`].filter(Boolean).join(', ');
    if (vida) t.append(el('p', 'vida', vida));
    topo.append(tela, t, x); caixa.append(topo);
    if (f.resumo) caixa.append(el('p', 'resumo', f.resumo));
    if (f.viva !== false && (f.humor != null || f.atividade)) {
      const s = secao('Agora', f.atividade && maiuscula(f.atividade));
      if (f.humor != null) {
        const h = Math.round(f.humor), m = el('div', 'humor'), b = el('i'); b.style.width = `${h}%`;
        const trilho = el('div'); trilho.append(b); m.append(el('span', '', `Humor: ${h > 75 ? 'feliz' : h > 45 ? 'bem' : h > 25 ? 'abatido' : 'sofrendo'}`), trilho); s.append(m);
      }
    }
    if (f.personalidade?.length) secao('Jeito de ser', maiuscula(f.personalidade.join(', ')));
    if (f.sonho) secao('Sonho', maiuscula(f.sonho));
    if ([f.pai, f.mae, f.conjuge, ...(f.irmaos || []), ...(f.filhos || [])].some(Boolean)) {
      const s = secao('Família');
      grupo(s, 'Pais', [f.pai, f.mae]); grupo(s, 'Casamento', [f.conjuge]); grupo(s, 'Filhos', f.filhos); grupo(s, 'Irmãos', f.irmaos);
    }
    if (f.amigos?.length || f.rivais?.length) { const s = secao('Convívio'); grupo(s, 'Amigos', f.amigos); grupo(s, 'Rivais', f.rivais); }
    if (f.memorias?.length) {
      const s = secao('Memórias'), l = el('ol');
      for (const m of f.memorias.slice(0, 12)) { const i = el('li'); i.append(el('span', '', `Ano ${m.ano}`), el('p', '', m.texto)); l.append(i); }
      s.append(l);
    }
    caixa.hidden = false; caixa.scrollTop = 0; aoAbrir?.(id); return true;
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  return { abrir, fechar };
}
