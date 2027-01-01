// Quanto a vila anda. Quando um rio obriga muita gente a dar uma volta grande
// todo dia, nasce a vontade de fazer uma ponte bem ali, mesmo que já se chegue a pé.
import { buscarPessoa, casasProntas, indice, moradores, nomeCompleto, prontas, CAMINHO, LIVRE } from './estado.js';
import { VIZINHOS, celulaDaPorta, celulaEm, passosDe, regiaoDoCentro, regioes } from './passagem.js';

const VAO_MAXIMO = 8; // células de água que uma ponte vence
const ECONOMIA_MINIMA = 30; // passos a menos, de uma margem à outra, para valer a conta
const CANDIDATAS = 12;
/** Passos poupados, somados por toda a gente que faz o caminho, que já pedem uma ponte. */
export const GANHO_QUE_PEDE_PONTE = 1500;

/** Passos da praça até cada célula, pelo caminho que existe hoje. -1 onde não se chega. */
export function passosDaPraca(mundo) {
  const dados = indice(mundo);
  dados.daPraca ??= passosDe(mundo, celulaEm(mundo, mundo.centro.x, mundo.centro.y));
  return dados.daPraca;
}

/** Quanto se anda a mais, até um lugar, por causa de rio e barranco. */
export function voltaAte(mundo, area) {
  const passos = passosDaPraca(mundo)[celulaEm(mundo, area.x + area.largura / 2, area.y + area.altura / 2)];
  if (passos < 0) return 0;
  const reto = Math.abs(area.x + area.largura / 2 - mundo.centro.x) + Math.abs(area.y + area.altura / 2 - mundo.centro.y);
  return Math.max(0, passos - reto * 1.2);
}

/** Os lugares aonde se vai todo dia: { celula, gente, quem, nome }. */
function idas(mundo) {
  const lista = [];
  for (const casa of casasProntas(mundo)) {
    const gente = moradores(mundo, casa);
    if (!gente.length) continue;
    const adulto = gente.find((p) => p.idade >= 15) ?? gente[0];
    lista.push({ celula: celulaDaPorta(mundo, casa), gente: gente.length, quem: adulto.id, nome: 'de casa até a praça' });
  }
  const trabalhador = (profissao) => mundo.pessoas.filter((p) => p.profissao === profissao);
  const pastores = trabalhador('pastor');
  for (const curral of prontas(mundo, 'curral')) {
    lista.push({ celula: celulaDaPorta(mundo, curral), gente: Math.max(8, pastores.length * 3), quem: pastores[0]?.id, nome: 'até o curral' });
  }
  const lavradores = trabalhador('lavrador');
  mundo.campos.forEach((campo, i) => {
    lista.push({
      celula: celulaEm(mundo, campo.x + campo.largura / 2, campo.y + campo.altura / 2),
      gente: Math.max(2, lavradores.length / mundo.campos.length), quem: lavradores[i % Math.max(1, lavradores.length)]?.id, nome: 'até a roça',
    });
  });
  for (const c of mundo.construcoes) {
    if (c.estado === 'pronta' && ['armazem', 'celeiro', 'oficina', 'moinho', 'forno', 'tecelagem', 'defumadouro'].includes(c.tipo)) {
      lista.push({ celula: celulaDaPorta(mundo, c), gente: 4, nome: 'até o trabalho' });
    }
  }
  return lista;
}

/** Travessias retas entre duas margens por onde já se chega, só que dando a volta. */
function atalhos(mundo) {
  const { agua, ocupacao } = indice(mundo);
  const { largura } = mundo.terreno;
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const passos = passosDaPraca(mundo);
  const chao = (c) => mapa[c] === aqui && !agua[c] && (ocupacao[c] === LIVRE || ocupacao[c] === CAMINHO);
  const achados = [];
  for (let a = 0; a < mapa.length; a++) {
    if (!chao(a)) continue;
    const x = a % largura;
    const y = Math.floor(a / largura);
    VIZINHOS.forEach(([dx, dy], sentido) => {
      let vao = 0;
      let b = celulaEm(mundo, x + dx, y + dy);
      while (b >= 0 && agua[b] && ocupacao[b] === LIVRE && vao <= VAO_MAXIMO) {
        vao++;
        b = celulaEm(mundo, x + dx * (vao + 1), y + dy * (vao + 1));
      }
      if (!vao || vao > VAO_MAXIMO || b < 0 || !chao(b)) return;
      // A ponte começa sempre na margem mais perto da praça.
      const economia = passos[b] - passos[a] - (vao + 1);
      if (economia < ECONOMIA_MINIMA) return;
      const [fx, fy] = [x + dx * (vao + 1), y + dy * (vao + 1)];
      achados.push({
        a, b, vao, economia,
        lugar: {
          x: Math.min(x, fx), y: Math.min(y, fy),
          largura: Math.abs(fx - x) + 1, altura: Math.abs(fy - y) + 1,
          rotacao: (sentido + 2) % 4, entrada: { x, y },
        },
      });
    });
  }
  // Uma de cada trecho do rio.
  const escolhidas = [];
  for (const t of achados.sort((p, q) => q.economia - p.economia || p.vao - q.vao || p.a - q.a)) {
    if (escolhidas.some((e) => Math.hypot(e.lugar.x - t.lugar.x, e.lugar.y - t.lugar.y) < 10)) continue;
    escolhidas.push(t);
    if (escolhidas.length >= CANDIDATAS) break;
  }
  return escolhidas;
}

/** A ponte que mais poupa caminho hoje: { lugar, ganho, quem, nome }, ou null. */
export function melhorAtalho(mundo) {
  const passos = passosDaPraca(mundo);
  const destinos = idas(mundo).filter((d) => passos[d.celula] >= 0);
  let melhor = null;
  for (const { b, a, vao, lugar } of atalhos(mundo)) {
    const depois = passosDe(mundo, b);
    let ganho = 0;
    let maior = null;
    let mais = 0;
    for (const d of destinos) {
      if (depois[d.celula] < 0) continue;
      const poupa = passos[d.celula] - (passos[a] + vao + 1 + depois[d.celula]);
      if (poupa <= 0) continue;
      ganho += poupa * d.gente;
      if (poupa * d.gente > mais && d.quem != null) [mais, maior] = [poupa * d.gente, d];
    }
    if (maior && ganho > (melhor?.ganho ?? 0)) melhor = { lugar, ganho: Math.round(ganho), quem: maior.quem, nome: maior.nome };
  }
  return melhor;
}

/** A cada estação a vila repara por onde anda. */
export function olharCaminhos(mundo) {
  if (mundo.pessoas.length < 25 || mundo.construcoes.some((c) => c.tipo === 'ponte' && c.estado === 'obra')) {
    mundo.travessia = null;
    return;
  }
  const atalho = melhorAtalho(mundo);
  mundo.travessia = atalho && atalho.ganho >= GANHO_QUE_PEDE_PONTE ? atalho : null;
}

/** O incômodo, pronto para entrar na lista do que falta, se a margem ainda está livre. */
export function faltaDePonte(mundo) {
  const t = mundo.travessia;
  if (!t) return null;
  const quem = buscarPessoa(mundo, t.quem);
  const { ocupacao, agua } = indice(mundo);
  const { largura } = mundo.terreno;
  for (let j = t.lugar.y; j < t.lugar.y + t.lugar.altura; j++) {
    for (let i = t.lugar.x; i < t.lugar.x + t.lugar.largura; i++) {
      const c = j * largura + i;
      if (ocupacao[c] !== LIVRE && (agua[c] || ocupacao[c] !== CAMINHO)) return null;
    }
  }
  return {
    tipo: 'ponte', lugar: t.lugar,
    vontade: (50 * t.ganho) / GANHO_QUE_PEDE_PONTE,
    motivo: quem?.vivo
      ? `${nomeCompleto(quem)} cansou de dar a volta no rio para ir ${t.nome}, e não é só ${quem.sexo === 'F' ? 'ela' : 'ele'}. Decidimos fazer outra ponte para encurtar o caminho.`
      : 'Muita gente perde o dia dando a volta no rio. Decidimos fazer outra ponte para encurtar o caminho.',
  };
}
