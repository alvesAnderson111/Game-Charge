// A física do chão: onde um corpo passa e onde não passa. Água, paredes e
// penhascos barram; portas, pontes e píeres deixam passar.
import { CAMINHO, CAMPO, CONSTRUCAO, PASSAGEM, indice } from './estado.js';

const DEGRAU_MAXIMO = 8; // metros entre duas células vizinhas; mais do que isso é penhasco
export const VIZINHOS = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // na ordem de rotacao: sul, oeste, norte, leste

export function celulaEm(mundo, x, y) {
  const { largura, altura } = mundo.terreno;
  if (!(x >= 0 && y >= 0 && x < largura && y < altura)) return -1;
  return Math.floor(y) * largura + Math.floor(x);
}

export const pontoDe = (mundo, celula) => ({
  x: (celula % mundo.terreno.largura) + 0.5, y: Math.floor(celula / mundo.terreno.largura) + 0.5,
});

export function pisavel(mundo, celula) {
  const { agua, ocupacao } = indice(mundo);
  if (celula < 0) return false;
  if (ocupacao[celula] === PASSAGEM) return true;
  return !agua[celula] && ocupacao[celula] !== CONSTRUCAO;
}

/** Uma pessoa pode estar neste ponto? Aceita frações de célula. */
export const podeAndar = (mundo, x, y) => pisavel(mundo, celulaEm(mundo, x, y));

function vizinhas(mundo, celula) {
  const { largura, altura, elevacao } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const x = celula % largura;
  const y = Math.floor(celula / largura);
  const lista = [];
  for (const [dx, dy] of VIZINHOS) {
    if (x + dx < 0 || y + dy < 0 || x + dx >= largura || y + dy >= altura) continue;
    const outra = (y + dy) * largura + x + dx;
    if (!pisavel(mundo, outra)) continue;
    const naPonte = ocupacao[celula] === PASSAGEM || ocupacao[outra] === PASSAGEM;
    if (!naPonte && Math.abs(elevacao[outra] - elevacao[celula]) > DEGRAU_MAXIMO) continue;
    lista.push(outra);
  }
  return lista;
}

/** Número da região a pé de cada célula: mesmo número, dá para ir andando. 0 = não se pisa. */
export function regioes(mundo) {
  const dados = indice(mundo);
  if (dados.regioes) return dados.regioes;
  const mapa = new Uint16Array(mundo.terreno.tipo.length);
  let numero = 0;
  for (let inicio = 0; inicio < mapa.length; inicio++) {
    if (mapa[inicio] || !pisavel(mundo, inicio)) continue;
    mapa[inicio] = ++numero;
    const pilha = [inicio];
    while (pilha.length) {
      for (const outra of vizinhas(mundo, pilha.pop())) {
        if (mapa[outra]) continue;
        mapa[outra] = numero;
        pilha.push(outra);
      }
    }
  }
  dados.regioes = mapa;
  return mapa;
}

/** Os pontos, do lado da vila, em que se enche um balde no rio. */
export function margens(mundo) {
  const dados = indice(mundo);
  if (dados.margens) return dados.margens;
  const { agua, ocupacao } = dados;
  const { largura } = mundo.terreno;
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  dados.margens = [];
  for (let c = 0; c < mapa.length; c++) {
    if (mapa[c] !== aqui || agua[c] || ocupacao[c] === CAMPO) continue;
    const x = c % largura;
    const y = Math.floor(c / largura);
    if (VIZINHOS.some(([dx, dy]) => agua[celulaEm(mundo, x + dx, y + dy)])) dados.margens.push(pontoDe(mundo, c));
  }
  return dados.margens;
}

export const regiaoDoCentro = (mundo) => regioes(mundo)[celulaEm(mundo, mundo.centro.x, mundo.centro.y)];

export function celulaDaPorta(mundo, construcao, rotacao = construcao.rotacao) {
  const { x, y, largura, altura, entrada } = construcao;
  if (entrada) return celulaEm(mundo, entrada.x, entrada.y);
  // No meio da parede; com número par de células, a da esquerda.
  const mx = x + ((largura - 1) >> 1);
  const my = y + ((altura - 1) >> 1);
  const [i, j] = [[mx, y + altura], [x - 1, my], [mx, y - 1], [x + largura, my]][rotacao];
  return celulaEm(mundo, i, j);
}

/** O ponto em frente à porta. */
export const porta = (mundo, construcao) => pontoDe(mundo, celulaDaPorta(mundo, construcao));

/** Dá para ir a pé do centro da vila até a porta? */
export const ligadaAoCentro = (mundo, construcao) =>
  regioes(mundo)[celulaDaPorta(mundo, construcao)] === regiaoDoCentro(mundo);

/** Todo o campo fica na mesma margem que a vila? */
export const campoLigado = (mundo, campo) =>
  regioes(mundo)[celulaEm(mundo, campo.x, campo.y)] === regiaoDoCentro(mundo);

/** Células do caminho mais barato, da origem ao destino, ou null. */
export function buscarCaminho(mundo, origem, destino, { porCampos = true } = {}) {
  const { largura, elevacao } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  if (origem < 0 || destino < 0 || !mapa[origem] || mapa[origem] !== mapa[destino]) return null;
  if (!porCampos && ocupacao[origem] === CAMPO) return null;
  const [dx, dy] = [destino % largura, Math.floor(destino / largura)];
  const estimativa = (c) => 0.35 * (Math.abs((c % largura) - dx) + Math.abs(Math.floor(c / largura) - dy));
  const custo = new Map([[origem, 0]]);
  const veioDe = new Map();
  const fechados = new Set();
  const fila = new Monte();
  fila.por(origem, estimativa(origem));
  while (fila.tamanho) {
    const atual = fila.tirar();
    if (atual === destino) {
      const volta = [atual];
      while (veioDe.has(volta.at(-1))) volta.push(veioDe.get(volta.at(-1)));
      return volta.reverse();
    }
    if (fechados.has(atual)) continue;
    fechados.add(atual);
    for (const outra of vizinhas(mundo, atual)) {
      const uso = ocupacao[outra];
      if (uso === CAMPO && !porCampos) continue;
      const passo = (uso === CAMINHO || uso === PASSAGEM ? 0.35 : uso === CAMPO ? 1.6 : 1) +
        Math.abs(elevacao[outra] - elevacao[atual]) * 0.5;
      const total = custo.get(atual) + passo;
      if (total < (custo.get(outra) ?? Infinity)) {
        custo.set(outra, total);
        veioDe.set(outra, atual);
        fila.por(outra, total + estimativa(outra));
      }
    }
  }
  return null;
}

/** Passos de uma célula até todas as outras que se alcançam a pé; -1 nas demais. */
export function passosDe(mundo, origem) {
  const passos = new Int32Array(mundo.terreno.tipo.length).fill(-1);
  if (origem < 0 || !pisavel(mundo, origem)) return passos;
  passos[origem] = 0;
  const fila = [origem];
  for (let i = 0; i < fila.length; i++) {
    for (const outra of vizinhas(mundo, fila[i])) {
      if (passos[outra] >= 0) continue;
      passos[outra] = passos[fila[i]] + 1;
      fila.push(outra);
    }
  }
  return passos;
}

class Monte {
  itens = [];
  get tamanho() { return this.itens.length; }
  por(valor, peso) {
    const { itens } = this;
    let i = itens.push({ valor, peso }) - 1;
    while (i > 0) {
      const pai = (i - 1) >> 1;
      if (itens[pai].peso <= itens[i].peso) break;
      [itens[pai], itens[i]] = [itens[i], itens[pai]];
      i = pai;
    }
  }
  tirar() {
    const { itens } = this;
    const topo = itens[0].valor;
    const ultimo = itens.pop();
    if (itens.length) {
      itens[0] = ultimo;
      let i = 0;
      for (;;) {
        let menor = i;
        for (const filho of [2 * i + 1, 2 * i + 2]) {
          if (filho < itens.length && itens[filho].peso < itens[menor].peso) menor = filho;
        }
        if (menor === i) break;
        [itens[menor], itens[i]] = [itens[i], itens[menor]];
        i = menor;
      }
    }
    return topo;
  }
}
