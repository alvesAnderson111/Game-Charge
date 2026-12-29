// Os bichos do vale, em bandos: andam, têm filhotes, passam pelo inverno,
// caçam uns aos outros e são caçados.
import { chance, escolher, sortear } from './aleatorio.js';
import { LIVRE, indice, novoId, registrar } from './estado.js';
import { licao } from './memoria.js';
import { peso } from './tracos.js';
import { podeAndar, pontoDe, regiaoDoCentro, regioes } from './passagem.js';

export const ESPECIES = {
  veado: { bandos: 4, porBando: 6, maximo: 12, crias: 0.55, inverno: 0.1, carne: 40, pele: 1, facilidade: 0.018 },
  javali: { bandos: 3, porBando: 5, maximo: 10, crias: 0.75, inverno: 0.15, carne: 35, pele: 1, facilidade: 0.016 },
  lebre: { bandos: 5, porBando: 8, maximo: 16, crias: 1.5, inverno: 0.35, carne: 3, pele: 0.2, facilidade: 0.16 },
  lobo: { bandos: 2, porBando: 4, maximo: 7, crias: 0.35, inverno: 0.15 },
  urso: { bandos: 2, porBando: 1, maximo: 3, crias: 0.25, inverno: 0.05 },
};
const RAIO_MINIMO = 20; // os bichos evitam a vila
const RAIO_MAXIMO = 75;
const DIA_CRIAS = 60;
const DIA_CRESCIDOS = 270;
const DIA_FIM_DO_INVERNO = 359;
const PASSO = 1.2; // células por dia
const ALCANCE_DO_CACADOR = 70;

/** Bando pequeno se deixa em paz, para haver caça amanhã. */
const podeCacar = (bando) => bando.quantidade - bando.filhotes >= ESPECIES[bando.especie].maximo * 0.45;

function lugarNaMata(mundo) {
  const { ocupacao, matasPorDistancia } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  for (let tentativa = 0; tentativa < 200; tentativa++) {
    const { celula, distancia } = escolher(mundo, matasPorDistancia);
    if (distancia >= RAIO_MINIMO && distancia <= RAIO_MAXIMO && mapa[celula] === aqui && ocupacao[celula] === LIVRE) {
      return pontoDe(mundo, celula);
    }
  }
  return null;
}

function novoBando(mundo, especie, quantidade) {
  const lugar = lugarNaMata(mundo);
  if (lugar) mundo.fauna.push({ id: novoId(mundo), especie, ...lugar, quantidade, filhotes: 0, destino: null });
}

export function povoarMata(mundo) {
  mundo.fauna = [];
  for (const [especie, { bandos, porBando }] of Object.entries(ESPECIES)) {
    for (let i = 0; i < bandos; i++) {
      novoBando(mundo, especie, Math.max(1, Math.round(porBando * (0.7 + sortear(mundo) * 0.6))));
    }
  }
}

function andar(mundo, bando) {
  if (!podeAndar(mundo, bando.x, bando.y)) { // construíram em cima
    Object.assign(bando, lugarNaMata(mundo), { destino: null });
    return;
  }
  if (!bando.destino && chance(mundo, 0.15)) bando.destino = lugarNaMata(mundo);
  if (!bando.destino) return;
  const [dx, dy] = [bando.destino.x - bando.x, bando.destino.y - bando.y];
  const distancia = Math.hypot(dx, dy);
  const parte = Math.min(1, PASSO / distancia);
  const x = bando.x + dx * parte;
  const y = bando.y + dy * parte;
  // Água, parede ou gente por perto: desiste e escolhe outro rumo depois.
  if (distancia < 1 || !podeAndar(mundo, x, y) ||
    Math.hypot(x - mundo.centro.x, y - mundo.centro.y) < RAIO_MINIMO * 0.8) bando.destino = null;
  else Object.assign(bando, { x, y });
}

/** n às vezes para baixo, às vezes para cima, para bandos pequenos também mudarem. */
const inteiro = (mundo, n) => Math.floor(n + sortear(mundo));

function perder(bando, quantos) {
  const perdidos = Math.min(bando.quantidade, quantos);
  bando.quantidade -= perdidos;
  bando.filhotes = Math.min(bando.filhotes, bando.quantidade);
  return perdidos;
}

function terCrias(mundo) {
  for (const bando of mundo.fauna) {
    const { crias, maximo } = ESPECIES[bando.especie];
    const espaco = Math.max(0, 1 - bando.quantidade / maximo);
    bando.filhotes = bando.quantidade > 1 || bando.especie === 'urso'
      ? Math.min(maximo - bando.quantidade, inteiro(mundo, bando.quantidade * crias * (0.4 + espaco))) : 0;
    bando.filhotes = Math.max(0, bando.filhotes);
    bando.quantidade += bando.filhotes;
  }
  for (const [especie, { bandos, porBando }] of Object.entries(ESPECIES)) {
    // Quando um bando some, um dia outro atravessa as montanhas.
    if (mundo.fauna.filter((b) => b.especie === especie).length < bandos && chance(mundo, 0.4)) {
      novoBando(mundo, especie, Math.max(1, Math.round(porBando * 0.6)));
    }
  }
}

function passarInverno(mundo) {
  const duro = mundo.invernoRigoroso ? 1.6 : 1;
  for (const bando of mundo.fauna) perder(bando, inteiro(mundo, bando.quantidade * ESPECIES[bando.especie].inverno * duro));
  for (const lobos of mundo.fauna.filter((b) => b.especie === 'lobo')) {
    const presas = mundo.fauna.filter((b) => ['veado', 'lebre', 'javali'].includes(b.especie) && b.quantidade > 4);
    if (presas.length) perder(escolher(mundo, presas), Math.ceil(lobos.quantidade / 2));
    else perder(lobos, 1);
  }
}

/** No inverno a fome traz os lobos até as ovelhas. */
function atacarRebanho(mundo) {
  const { rebanho } = mundo;
  const alcateia = mundo.fauna.find((b) => b.especie === 'lobo' && b.quantidade >= 3);
  if (!alcateia || rebanho.ovelhas < 8 || !chance(mundo, mundo.invernoRigoroso ? 0.35 : 0.12)) return;
  // De um curral que abriga todos eles quase nunca levam nada.
  if (rebanho.noCurral?.ovelhas >= rebanho.ovelhas && !chance(mundo, 0.3)) return;
  // Pastor que se lembra dos lobos dorme com um olho aberto.
  if (chance(mundo, Math.max(0, ...mundo.pessoas.filter((p) => p.profissao === 'pastor').map((p) => licao(p, 'lobos'))))) return;
  const levadas = 1 + Math.floor(sortear(mundo) * 2);
  rebanho.ovelhas -= levadas;
  rebanho.filhotes.ovelhas = Math.min(rebanho.filhotes.ovelhas, rebanho.ovelhas);
  registrar(mundo, 'lobos', levadas === 1
    ? 'Os lobos desceram da mata à noite e levaram uma ovelha.'
    : `Os lobos desceram da mata à noite e levaram ${levadas} ovelhas.`, { dados: { quantas: levadas } });
}

export function cuidarDaFauna(mundo) {
  for (const bando of mundo.fauna) andar(mundo, bando);
  if (mundo.dia === DIA_CRIAS) terCrias(mundo);
  if (mundo.dia === DIA_CRESCIDOS) for (const bando of mundo.fauna) bando.filhotes = 0;
  if (mundo.dia === 320) atacarRebanho(mundo);
  if (mundo.dia === DIA_FIM_DO_INVERNO) passarInverno(mundo);
  mundo.fauna = mundo.fauna.filter((b) => b.quantidade > 0);
}

/** O bando que vale a caminhada. */
export function procurarCaca(mundo, p) {
  const mapa = regioes(mundo);
  const { largura } = mundo.terreno;
  let melhor = null;
  let nota = 0;
  for (const bando of mundo.fauna) {
    const { carne, facilidade } = ESPECIES[bando.especie];
    if (!carne || !podeCacar(bando)) continue;
    if (mapa[Math.floor(bando.y) * largura + Math.floor(bando.x)] !== regiaoDoCentro(mundo)) continue;
    const distancia = Math.hypot(bando.x - p.x, bando.y - p.y);
    const valor = (carne * facilidade) / (1 + distancia / 40);
    if (distancia <= ALCANCE_DO_CACADOR && valor > nota) [nota, melhor] = [valor, bando];
  }
  return melhor;
}

/** Um dia de caça. Devolve as rações trazidas; as peles vão para a vila. */
export function cacar(mundo, p, rendimento) {
  const bando = mundo.fauna.find((b) => b.id === p.cacaId);
  if (!bando || !podeCacar(bando)) return 0;
  const { carne, pele, facilidade } = ESPECIES[bando.especie];
  if (!chance(mundo, facilidade * rendimento * peso(p, 'coragem'))) return 0;
  perder(bando, 1);
  mundo.recursos.peles += pele;
  return carne;
}
