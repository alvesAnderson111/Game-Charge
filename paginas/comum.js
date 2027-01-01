// O que as páginas de leitura (crônica, árvore e gráficos) têm em comum:
// abrir o mundo, acompanhar o presente e mostrar a ficha de uma pessoa.
import { abrirMundo, criarRelogio, diasAtrasados, ficha } from '../logica/index.js';
import { mostrarPessoa } from './janela.js';

// Dentro do painel da vila, a barra já mostra o título e os menus.
if (parent !== window) document.documentElement.classList.add('no-painel');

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

/** No painel da vila, o presente já está pronto atrás da página. */
function vilaDeTras() {
  try { return parent === window ? null : parent.vilaAberta?.(); } catch { return null; }
}

/** Sozinha, em outra aba, a página busca o último retrato. */
async function ultimoRetrato() {
  const [terreno, estado] = await Promise.all([buscar('mundo/terreno.json'), buscar('estado/mundo.json')]);
  if (!terreno) throw new Error('Terreno não encontrado');
  return { terreno: await terreno.json(), estado: estado && await estado.text() };
}

/** Abre o mundo e vive os dias que faltam até agora. */
export async function viverAteAgora(aoAvancar) {
  mundo = abrirMundo(vilaDeTras() ?? await ultimoRetrato());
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
  let novidade = false;
  setInterval(() => {
    if (relogio.atualizar()) novidade = true;
    // guardada atrás da vila, a página só se redesenha quando voltar a aparecer
    if (!novidade || frameElement?.hidden || frameElement?.closest('[hidden]')) return;
    novidade = false; mostrar();
  }, 1000);
}

export const botaoPessoa = (id, texto) => {
  const botao = criar('button', { className: 'nome', type: 'button', textContent: texto });
  botao.addEventListener('click', () => abrirFicha(id));
  return botao;
};

/** A janela da pessoa, a mesma que abre na vila. */
export function abrirFicha(id) {
  const f = ficha(mundo, id);
  if (!f) return;
  const caixa = $('ficha');
  mostrarPessoa(caixa, f, { abrir: abrirFicha, fechar: () => caixa.close(), buscar: (x) => ficha(mundo, x), comArvore: true });
  caixa.setAttribute('aria-label', f.nome);
  if (!caixa.open) caixa.showModal();
  caixa.scrollTop = 0;
}

$('ficha')?.addEventListener('click', (e) => { if (e.target === $('ficha') || e.target.closest('a')) $('ficha').close(); });
