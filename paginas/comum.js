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
