// O que as páginas de leitura (crônica, árvore e gráficos) têm em comum:
// abrir o mundo, acompanhar o presente e mostrar a ficha de uma pessoa.
import { abrirMundo, criarRelogio, diasAtrasados, ficha } from '../logica/index.js';

export const $ = (id) => document.getElementById(id);

export async function buscar(caminho) {
  const resposta = await fetch(caminho, { cache: 'no-cache' });
  if (resposta.ok) return resposta;
  if (resposta.status === 404) return null;
  throw new Error(`${caminho}: ${resposta.status}`);
}

export function criar(marca, dados = {}, ...filhos) {
  const el = Object.assign(document.createElement(marca), dados);
  el.append(...filhos);
  return el;
}

let mundo;
let relogio;

/** Abre o mundo e vive os dias que faltam até agora. */
export async function viverAteAgora(aoAvancar) {
  const [terreno, estado] = await Promise.all([buscar('mundo/terreno.json'), buscar('estado/mundo.json')]);
  if (!terreno) throw new Error('Terreno não encontrado');
  mundo = abrirMundo({ terreno: await terreno.json(), estado: estado && await estado.text() });
  relogio = criarRelogio(mundo);
  while (diasAtrasados(mundo) > 0) {
    relogio.atualizar();
    aoAvancar(mundo.ano);
    await new Promise((seguir) => setTimeout(seguir));
  }
  return mundo;
}

/** Chama de novo a cada dia que a vila vive. */
export function manterVivo(mostrar) {
  setInterval(() => { if (relogio.atualizar()) mostrar(); }, 1000);
}

export const botaoPessoa = (id, texto) => {
  const botao = criar('button', { className: 'nome', type: 'button', textContent: texto });
  botao.addEventListener('click', () => abrirFicha(id));
  return botao;
};

function lista(titulo, pessoas) {
  if (!pessoas.length) return [];
  const nomes = pessoas.flatMap((p, i) => [i ? ', ' : '', botaoPessoa(p.id, p.nome), p.vivo ? '' : p.partiu ? ' (partiu)' : ' (†)']);
  return [criar('h3', { textContent: titulo }), criar('p', {}, ...nomes)];
}

const medida = (nome, valor, detalhe = '') => {
  const barra = criar('b');
  barra.style.width = `${valor}%`;
  return criar('div', { className: 'medida', title: detalhe || `${valor}%` }, nome, criar('i', {}, barra), criar('span', { textContent: `${valor}%` }),
    ...(detalhe ? [criar('small', { className: 'fraco', textContent: detalhe })] : []));
};

export function abrirFicha(id) {
  const f = ficha(mundo, id);
  if (!f) return;
  const fechar = criar('button', { type: 'button', textContent: 'Fechar' });
  fechar.addEventListener('click', () => $('ficha').close());
  $('ficha').replaceChildren(
    criar('div', { className: 'topo' }, criar('h2', { textContent: f.nome }), fechar),
    criar('p', { className: 'fraco', textContent: [`Família ${f.familia}`, f.vivo ? `${f.idade} ano${f.idade === 1 ? '' : 's'}` : null, f.atividade, f.doenca && `com ${f.doenca}`, f.chefe && 'chefia a vila'].filter(Boolean).join(', ') }),
    criar('p', { textContent: f.resumo }),
    criar('p', {}, criar('a', { href: `arvore.html#${id}`, textContent: 'Ver na árvore das famílias', onclick: () => $('ficha').close() })),
    criar('h3', { textContent: 'Temperamento' }),
    ...f.temperamento.map((t) => medida(t.nome, t.valor, t.efeito)),
    ...(f.desejo ? [criar('h3', { textContent: 'O que quer agora' }), criar('p', { textContent: `${f.desejo.texto[0].toUpperCase()}${f.desejo.texto.slice(1)}.` })] : []),
    ...(f.sonhosRealizados.length ? [criar('h3', { textContent: 'Sonhos realizados' }), ...f.sonhosRealizados.map((s) => criar('p', { textContent: `Ano ${s.ano}: ${s.texto}` }))] : []),
    ...(f.habilidades.length ? [criar('h3', { textContent: 'O que sabe fazer' }), ...f.habilidades.map((h) => medida(h.oficio, h.nivel))] : []),
    ...lista('Par', [f.conjuge].filter(Boolean)), ...lista('Pais', f.pais), ...lista('Irmãos', f.irmaos),
    ...lista('Filhos', f.filhos), ...lista('Amizades', f.amigos), ...lista('Desafetos', f.desafetos),
    ...(f.brigas.length ? [criar('h3', { textContent: 'Brigas' }), ...f.brigas.slice(0, 8).map((b) => criar('p', {}, `Ano ${b.ano}: ${b.gravidade} com `, botaoPessoa(b.com.id, b.com.nome), ` ${b.motivo}${b.aberta ? '' : ' (já passou)'}`))] : []),
    ...(f.lembrancas.length ? [criar('h3', { textContent: 'Lembranças' }), ...f.lembrancas.map((l) => criar('p', { textContent: `Ano ${l.ano}: ${l.texto}` }))] : []));
  if (!$('ficha').open) $('ficha').showModal();
  $('ficha').scrollTop = 0;
}

$('ficha')?.addEventListener('click', (e) => { if (e.target === $('ficha')) $('ficha').close(); });
