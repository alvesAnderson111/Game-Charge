// O conteúdo da janela de uma pessoa e as peças que as outras janelas usam.
// A mesma janela aparece na vila (visual/ficha.js), na crônica e na árvore.
import { retrato } from '../visual/retrato.js';

export const el = (marca, classe, texto) => { const e = document.createElement(marca); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; };
export const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const anos = (n) => `${n} ${n === 1 ? 'ano' : 'anos'}`;

export function tela(pintar) {
  const t = el('canvas', 'retrato');
  t.setAttribute('aria-hidden', 'true');
  pintar(t);
  return t;
}
export const retratoDe = (p) => tela((t) => retrato(t, p));

/** Limpa a janela e põe o alto: desenho, nome e uma ou mais linhas embaixo dele. */
export function comecar(caixa, { desenho, nome, linhas, fechar }) {
  const topo = el('div', 'topo');
  const texto = el('div');
  const x = el('button', 'fechar');
  x.type = 'button';
  x.setAttribute('aria-label', 'Fechar');
  x.onclick = fechar;
  texto.append(el('h2', '', nome), ...linhas.filter(Boolean).map((l) => el('p', '', l)));
  topo.append(desenho, texto, x);
  caixa.classList.add('janela');
  caixa.replaceChildren(topo);
}

export function secao(corpo, titulo, texto) {
  const s = el('section');
  if (titulo) s.append(el('h3', '', titulo));
  if (texto) s.append(el('p', '', texto));
  corpo.append(s);
  return s;
}

/** De 0 a 100. `cor`: '' bom, 'meio' ou 'ruim'. */
export function medida(nome, valor, { detalhe, cor = '' } = {}) {
  const v = Math.round(Math.min(100, Math.max(0, valor)));
  const d = el('div', 'medida');
  const linha = el('div', 'linha');
  const trilho = el('div', `trilho ${cor}`);
  const barra = el('i');
  barra.style.width = `${v}%`;
  trilho.append(barra);
  linha.append(el('span', '', nome), el('span', 'fraco', `${v}%`));
  d.append(linha, trilho);
  if (detalhe) d.append(el('small', '', maiuscula(detalhe)));
  return d;
}

/** Linhas de { ano, texto, nota, quem }. */
export function memorias(corpo, titulo, lista, abrir) {
  if (!lista?.length) return;
  const l = el('ol', 'memorias');
  for (const m of lista) {
    const item = el('li');
    const texto = el('div');
    if (m.quem) {
      const b = el('button', 'nome', m.quem.nome);
      b.type = 'button';
      b.onclick = () => abrir(m.quem.id);
      texto.append(b);
    }
    if (m.texto) texto.append(el('div', '', maiuscula(m.texto)));
    if (m.nota) texto.append(el('small', m.alerta ? 'aviso' : '', maiuscula(m.nota)));
    item.append(el('span', '', m.ano == null ? '' : `Ano ${m.ano}`), texto);
    l.append(item);
  }
  secao(corpo, titulo).append(l);
}

/** Pessoas com retrato; cada uma abre a própria janela. `lista`: [{ p, nota }]. */
export function listaDeGente(lista, abrir) {
  const d = el('div', 'gente');
  for (const { p, nota } of lista) {
    const b = el('button', p.vivo === false ? 'partiu' : '');
    const texto = el('span');
    b.type = 'button';
    texto.append(el('b', '', p.nome), el('small', '', nota));
    b.append(retratoDe(p), texto);
    b.onclick = () => abrir(p.id);
    d.append(b);
  }
  return d;
}

function dados(corpo, titulo, pares) {
  const cheios = pares.filter(([, v]) => v);
  if (!cheios.length) return;
  const d = el('dl');
  for (const [nome, valor] of cheios) d.append(el('dt', '', nome), el('dd', '', maiuscula(valor)));
  secao(corpo, titulo).append(d);
}

let ultima = 'Agora'; // ao passar de uma pessoa para outra, a aba continua a mesma

function abas(caixa, partes) {
  const cheias = partes.filter(([, corpo]) => corpo.childElementCount);
  const lista = el('div', 'abas');
  lista.setAttribute('role', 'tablist');
  const botoes = cheias.map(([nome, corpo], i) => {
    const b = el('button', '', nome);
    b.type = 'button';
    b.id = `aba-${i}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', `corpo-${i}`);
    corpo.id = `corpo-${i}`;
    corpo.setAttribute('role', 'tabpanel');
    corpo.setAttribute('aria-labelledby', b.id);
    b.onclick = () => { ultima = nome; mostrar(i); caixa.scrollTop = 0; };
    b.onkeydown = (e) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!passo) return;
      const outra = botoes[(i + passo + botoes.length) % botoes.length];
      outra.click();
      outra.focus();
    };
    return b;
  });
  const mostrar = (qual) => cheias.forEach(([, corpo], i) => {
    corpo.hidden = i !== qual;
    botoes[i].setAttribute('aria-selected', String(i === qual));
    botoes[i].tabIndex = i === qual ? 0 : -1;
  });
  lista.append(...botoes);
  caixa.append(lista, ...cheias.map(([, corpo]) => corpo));
  mostrar(Math.max(0, cheias.findIndex(([nome]) => nome === ultima)));
}

const doSexo = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);

/**
 * A janela inteira de uma pessoa, a partir de ficha(). `buscar(id)` devolve a ficha de outra pessoa, `agora(id)`
 * diz o que ela faz na tela neste instante. Devolve o parágrafo do que ela está fazendo, se houver.
 */
export function mostrarPessoa(caixa, f, { abrir, fechar, buscar, agora, abrirCasa, comArvore }) {
  const vida = f.partiu ? 'Partiu do vale' : f.morte && `Morreu no ano ${f.morte.ano}${f.morte.frase ? `, ${f.morte.frase}` : ''}`;
  comecar(caixa, { desenho: retratoDe(f), nome: f.nome, fechar, linhas: [
    [f.chefe && 'Chefe da vila', f.profissao && maiuscula(f.profissao), f.vivo && anos(f.idade), f.vivo && f.doenca && `com ${f.doenca}`].filter(Boolean).join(', '), vida] });
  caixa.classList.toggle('partiu', !f.vivo);
  if (f.resumo) caixa.append(el('p', 'resumo', f.resumo));
  const [hoje, jeito, lacos, passado] = Array.from({ length: 4 }, () => el('div', 'corpo'));
  const completa = (p) => ({ ...p, familia: f.familia, ...buscar?.(p.id), idade: p.idade });
  const gente = (corpo, titulo, lista) => { if (lista.length) secao(corpo, titulo).append(listaDeGente(lista.map(({ p, nota }) => ({ p: completa(p), nota })), abrir)); };
  const idade = (p) => (p.vivo ? anos(p.idade) : p.partiu ? 'foi embora' : p.idade ? `morreu aos ${p.idade}` : 'morreu bebê');

  let fazendo = null;
  if (f.vivo) {
    const texto = agora?.(f.id) || f.atividade;
    if (texto) {
      const s = secao(hoje);
      fazendo = el('p', 'agora-faz', maiuscula(texto));
      s.append(fazendo);
      if (f.porque) s.append(el('p', 'fraco', `Motivo do dia: ${f.porque}`));
    }
    if (f.coracao || f.sentimentos?.length) {
      const s = secao(hoje, 'No coração');
      if (f.coracao) s.append(el('p', 'pensamento', `“${f.coracao}”`));
      s.append(...(f.sentimentos ?? []).slice(0, 6).map((x) => {
        const d = medida(x.nome, x.forca, { detalhe: x.causa, cor: x.bom ? '' : x.forca >= 55 ? 'ruim' : 'meio' });
        d.append(el('small', 'fraco', maiuscula(x.visivel)));
        return d;
      }));
    }
    const n = f.necessidades;
    const estado = [['Humor', f.humor], ...(n ? [['Comida', 100 - n.fome], ['Água', 100 - n.sede], ['Descanso', 100 - n.sono], ['Calor', 100 - n.frio], ['Companhia', 100 - n.companhia]] : [])].filter(([, v]) => v != null);
    if (estado.length) {
      const m = el('div', 'medidas');
      m.append(...estado.map(([nome, v]) => medida(nome, v, { cor: v < 30 ? 'ruim' : v < 60 ? 'meio' : '' })));
      const s = secao(hoje, 'Como está');
      s.append(m);
      if (f.racao) s.append(el('p', 'aviso', maiuscula(f.racao.texto || `Come ${Math.round(f.racao.parte * 100)}% da ração, para poupar`)));
    }
    if (f.plano) secao(hoje, 'Plano de vida', `${maiuscula(f.plano.objetivo)}, desde o ano ${f.plano.desde}`)
      .append(medida('Quanto já andou', f.plano.avanco), el('small', '', `O que faz: ${f.plano.como}`), el('small', '', `O que custa: ${f.plano.custo}`));
    const g = f.guilda;
    if (g) {
      const s = secao(hoje, 'Guilda de Mestres');
      if (g.titulo) s.append(el('p', '', `${maiuscula(g.titulo)}${g.oficio ? `, ${g.oficio}` : ''}${g.desde != null ? `, desde o ano ${g.desde}` : ''}`));
      if (g.aprendendo) s.append(medida(`Aprendendo: ${g.aprendendo}`, g.progresso ?? 0));
      if (g.convite) s.append(el('small', '', `Convite no ano ${g.convite.ano}: ${g.convite.resposta}${g.convite.porque ? `, porque ${g.convite.porque}` : ''}`));
      const turma = [...(g.mestre ? [{ p: g.mestre, nota: 'quem ensina' }] : []), ...(g.alunos ?? []).map((p) => ({ p, nota: 'aprende aqui' }))];
      if (turma.length) s.append(listaDeGente(turma.map(({ p, nota }) => ({ p: completa(p), nota })), abrir));
    }
    const material = f.ferramenta?.material && !/ de (pedra|ferro)/.test(f.ferramenta.nome) ? ` de ${f.ferramenta.material}` : '';
    dados(hoje, 'Consigo', [['Quer agora', f.desejo?.texto], ['No pensamento', f.recordacao && `${f.recordacao.texto} (ano ${f.recordacao.ano})`],
      ['Roupa', f.roupa?.nome && [f.roupa.nome, f.roupa.estado].filter(Boolean).join(', ')], ['Ferramenta', f.ferramenta?.nome && `${f.ferramenta.nome}${material}${f.ferramenta.estado ? `, ${f.ferramenta.estado}` : ''}`]]);
    if (abrirCasa && f.casa?.id != null) {
      const b = el('button', 'botao', `Ver a casa${f.casa.familia ? ` da família ${f.casa.familia}` : ''}`);
      b.type = 'button';
      b.onclick = () => abrirCasa(f.casa.id);
      secao(hoje).append(b);
    }
  }

  if (f.habilidades?.length) {
    const m = el('div', 'medidas');
    m.append(...f.habilidades.map((h) => medida(maiuscula(h.oficio), h.nivel)));
    secao(jeito, 'O que sabe fazer').append(m);
  }
  if (f.temperamento?.length) secao(jeito, 'Temperamento').append(...f.temperamento.map((t) => medida(t.nome, t.valor, { detalhe: t.efeito })));
  if (f.reputacao) {
    memorias(jeito, 'O que a vila diz', f.reputacao.motivos.length ? f.reputacao.motivos : [{ texto: f.reputacao.texto }], abrir);
    if (f.reputacao.motivos.length) jeito.lastChild.firstChild.after(el('p', '', maiuscula(f.reputacao.texto)));
  }
  memorias(jeito, 'Como a vida mudou esta pessoa', f.mudancas?.slice(0, 8), abrir);
  if (f.sonho?.texto && f.sonho.realizadoNoAno == null) secao(jeito, 'Sonho', maiuscula(f.sonho.texto));
  memorias(jeito, 'Sonhos realizados', f.sonhosRealizados, abrir);
  if (f.licoes?.length) secao(jeito, 'O que as lembranças mudam').append(...f.licoes.map((l) => el('p', '', maiuscula(l.texto))));

  const familia = [
    ...f.pais.map((p) => ({ p, nota: `${doSexo(p, 'Mãe', 'Pai')}, ${idade(p)}` })),
    ...[f.conjuge].filter(Boolean).map((p) => ({ p, nota: `${doSexo(p, 'Esposa', 'Marido')}, ${idade(p)}` })),
    ...f.filhos.map((p) => ({ p, nota: `${doSexo(p, 'Filha', 'Filho')}, ${idade(p)}` })),
    ...f.irmaos.map((p) => ({ p, nota: `${doSexo(p, 'Irmã', 'Irmão')}, ${idade(p)}` }))];
  gente(lacos, 'Família', familia);
  if (comArvore) {
    const a = el('a', 'botao', 'Ver na árvore das famílias');
    a.href = `arvore.html#${f.id}`;
    if (!familia.length) secao(lacos, 'Família');
    lacos.lastChild.append(a);
  }
  gente(lacos, 'Amizades', f.amigos.map((p) => ({ p, nota: idade(p) })));
  gente(lacos, 'Desafetos', f.desafetos.map((p) => ({ p, nota: idade(p) })));
  memorias(lacos, 'Brigas', f.brigas.slice(0, 8).map((b) => ({ ano: b.ano, quem: b.com, texto: [b.gravidade, b.motivo].filter(Boolean).join(' '), nota: b.aberta ? 'ainda sem acordo' : 'já resolvida', alerta: b.aberta })), abrir);
  memorias(lacos, 'Contas com os vizinhos', f.dividas.filter((d) => d.com).map((d) => ({ ano: d.ano, quem: d.com, texto: d.texto })), abrir);

  memorias(passado, 'O que decidiu, e por quê', f.decisoes?.slice(0, 8).map((d) => ({ ...d, nota: d.porque && `porque ${d.porque}` })), abrir);
  memorias(passado, 'O que viveu', f.lembrancas?.slice(0, 16), abrir);
  memorias(passado, 'O que lembra da vila', f.historias?.slice(0, 16).map((h) => ({ ano: h.ano, texto: h.texto, nota: `${h.fonte}, lembrança ${h.estado}` })), abrir);

  abas(caixa, [['Agora', hoje], ['Jeito', jeito], ['Laços', lacos], ['Memórias', passado]]);
  return fazendo;
}
