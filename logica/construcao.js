// Onde e como a vila cresce: escolha de lugar, obras, caminhos e ruínas.
import { sortear, chance } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { guardaVazia } from './armazem.js';
import { abrirTumulos } from './cemiterio.js';
import { cuidarDasEstatuas, estatuaPronta } from './estatuas.js';
import { faltaMaterial } from './carga.js';
import { lembrar, produtividade } from './mente.js';
import { VONTADE_DE_CONSTRUIR, faltasDaVila } from './necessidades.js';
import { pedraReservada } from './pedreira.js';
import {
  VIZINHOS, buscarCaminho, celulaDaPorta, celulaEm, ligadaAoCentro, regiaoDoCentro, regioes,
} from './passagem.js';
import {
  CAMINHO, CAMPO, CONSTRUCAO, LIVRE, buscarPessoa, casasProntas, celulasDe, idade, indice,
  moradores, nomeCompleto, novoId, primeiraVez, refazerOcupacao, registrar,
} from './estado.js';
import { olharCaminhos, voltaAte } from './travessias.js';
import { trabalhandoNaObra } from './turno.js';

const RAIO_NUCLEO = 13; // perto do centro o chão é reservado para casas
const RAIO_BUSCA = 60;
const LADO_CAMPO = 4;
export const CELULAS_POR_CAMPO = LADO_CAMPO * LADO_CAMPO; // a medida de um campo
const LADO_MAXIMO = 10;
const CAMPOS_ANTES_DE_AMPLIAR = 3; // com três já há rodízio; daí em diante a terra cresce no mesmo lugar
const CURRAL_MAXIMO = 14;
const COMPRIDO_DEMAIS = 2.2; // vezes a largura
const VAO_MAXIMO = 8; // células de água que uma ponte vence
const TERRA_QUE_VALE_PONTE = 300; // células boas do outro lado
const DIAS_MINIMOS_DE_OBRA = 24; // com gente no canteiro; são três turnos, uns 60 dias do calendário
const PESO_DA_VOLTA = 0.5; // cada passo de volta pesa na hora de escolher o lugar
const RENDE_NO_TURNO = 4.5; // o turno útil é um quarto do dia de luz: o que se faz nele vale pelo resto

/** madeira em m³; pedra em blocos, para o alicerce. */
export const PROJETOS = {
  casa: { madeira: 30, pedra: 6, trabalho: 120, nome: 'uma casa' },
  armazem: { madeira: 45, pedra: 18, trabalho: 200, nome: 'um armazém' },
  celeiro: { madeira: 40, pedra: 15, trabalho: 180, nome: 'um celeiro' },
  pier: { madeira: 20, trabalho: 90, nome: 'um píer' },
  oficina: { madeira: 40, pedra: 21, trabalho: 200, nome: 'uma oficina' },
  ponte: { madeira: 60, pedra: 24, trabalho: 260, nome: 'uma ponte' },
  igreja: { madeira: 120, pedra: 60, trabalho: 700, nome: 'um templo de madeira' },
  poco: { madeira: 8, pedra: 15, trabalho: 70, nome: 'um poço', lado: 1 },
  curral: { madeira: 24, trabalho: 80, nome: 'um curral', lado: 3 },
  cemiterio: { madeira: 10, pedra: 18, trabalho: 90, nome: 'um cemitério', lado: 4 },
  sauna: { madeira: 35, pedra: 15, trabalho: 160, nome: 'uma casa de banhos' },
  moinho: { madeira: 45, pedra: 24, trabalho: 220, nome: 'um moinho de água' },
  forno: { madeira: 25, pedra: 30, trabalho: 160, nome: 'um forno de pão' },
  tecelagem: { madeira: 40, pedra: 12, trabalho: 180, nome: 'uma tecelagem' },
  defumadouro: { madeira: 25, pedra: 9, trabalho: 110, nome: 'um defumadouro' },
  guilda: { madeira: 50, pedra: 18, trabalho: 220, nome: 'uma casa da guilda' },
  salao: { madeira: 80, pedra: 36, trabalho: 420, nome: 'um salão' },
  estatua: { madeira: 9, pedra: 24, trabalho: 180, nome: 'uma estátua', lado: 1 },
};

function areaServe(mundo, area, folga, dono = null) {
  const { terreno } = mundo;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  if (area.x < folga || area.y < folga) return false;
  if (area.x + area.largura + folga > terreno.largura) return false;
  if (area.y + area.altura + folga > terreno.altura) return false;
  let menor = Infinity;
  let maior = -Infinity;
  for (const celula of celulasDe(terreno.largura, area)) {
    if (!terreno.construivel[celula] || ocupacao[celula] !== LIVRE || mapa[celula] !== aqui) return false;
    menor = Math.min(menor, terreno.elevacao[celula]);
    maior = Math.max(maior, terreno.elevacao[celula]);
  }
  if (maior - menor > 2.5 * Math.max(area.largura, area.altura)) return false;
  // Em cima de uma jazida não se constrói nem se planta.
  if (mundo.jazidas.some((j) => j.x > area.x - 1 && j.y > area.y - 1 && j.x < area.x + area.largura + 1 && j.y < area.y + area.altura + 1)) return false;
  if (folga) {
    const entorno = {
      x: area.x - folga, y: area.y - folga,
      largura: area.largura + 2 * folga, altura: area.altura + 2 * folga,
    };
    for (const celula of celulasDe(terreno.largura, entorno)) {
      if (ocupacao[celula] === CONSTRUCAO && !(dono && contem(dono, celula, terreno.largura))) return false;
    }
  }
  return true;
}

const contem = (area, celula, larguraMapa) => {
  const [x, y] = [celula % larguraMapa, Math.floor(celula / larguraMapa)];
  return x >= area.x && y >= area.y && x < area.x + area.largura && y < area.y + area.altura;
};

/** A melhor faixa de chão encostada em `area` para ela crescer: { faixa, uniao }, ou null. */
function faixaParaCrescer(mundo, area, { passo, maximo, folga, custo }) {
  let melhor = null;
  let menor = Infinity;
  const { x, y, largura, altura } = area;
  for (let fundo = passo; fundo >= 2; fundo--) {
    for (const [faixa, l, a] of [
      [{ x, y: y - fundo, largura, altura: fundo }, largura, altura + fundo],
      [{ x, y: y + altura, largura, altura: fundo }, largura, altura + fundo],
      [{ x: x - fundo, y, largura: fundo, altura }, largura + fundo, altura],
      [{ x: x + largura, y, largura: fundo, altura }, largura + fundo, altura],
    ]) {
      if (Math.max(l, a) > maximo || Math.max(l, a) / Math.min(l, a) > COMPRIDO_DEMAIS) continue;
      if (!areaServe(mundo, faixa, folga, area)) continue;
      const uniao = { x: Math.min(x, faixa.x), y: Math.min(y, faixa.y), largura: l, altura: a };
      const valor = custo(faixa, uniao);
      if (valor < menor) [menor, melhor] = [valor, { faixa, uniao }];
    }
    if (melhor) return melhor;
  }
  return null;
}

function melhorLugar(mundo, largura, altura, folga, custo) {
  const { x: cx, y: cy } = mundo.centro;
  let melhor = null;
  let menorCusto = Infinity;
  for (let y = cy - RAIO_BUSCA; y <= cy + RAIO_BUSCA; y++) {
    for (let x = cx - RAIO_BUSCA; x <= cx + RAIO_BUSCA; x++) {
      const distancia = Math.hypot(x + largura / 2 - cx, y + altura / 2 - cy);
      if (distancia > RAIO_BUSCA || distancia >= menorCusto) continue;
      const area = { x, y, largura, altura };
      if (!areaServe(mundo, area, folga)) continue;
      const valor = custo(area, distancia);
      if (valor < menorCusto) {
        menorCusto = valor;
        melhor = area;
      }
    }
  }
  return melhor;
}

function mediaNaArea(mundo, area, valores) {
  let soma = 0;
  for (const celula of celulasDe(mundo.terreno.largura, area)) soma += valores[celula];
  return soma / (area.largura * area.altura);
}

function lugarParaConstrucao(mundo, tipo, tamanho) {
  // Edifícios públicos disputam o centro; casas aceitam ficar um pouco mais longe.
  const irregular = tipo === 'casa' ? 5 : 1;
  const minimo = tipo === 'casa' ? 3.5 : 2.5;
  const lado = tamanho ?? PROJETOS[tipo].lado ?? 2;
  const iguais = mundo.construcoes.filter((c) => c.tipo === tipo && tipo !== 'casa');
  // Cheiro de bicho e descanso dos mortos, só na beira da vila.
  const longe = tipo === 'curral' ? 10 : tipo === 'cemiterio' ? 14 : 0;
  return melhorLugar(mundo, lado, lado, 2, (area, distancia) =>
    distancia + voltaAte(mundo, area) * PESO_DA_VOLTA +
    (distancia < longe ? 40 : 0) +
    (iguais.some((c) => Math.hypot(c.x - area.x, c.y - area.y) < 14) ? 20 : 0) +
    (distancia < minimo ? 50 : 0) +
    mediaNaArea(mundo, area, mundo.madeira) / 25 +
    sortear(mundo) * irregular);
}

function lugarParaPier(mundo) {
  const { largura, altura } = mundo.terreno;
  const { agua, ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const { x: cx, y: cy } = mundo.centro;
  let melhor = null;
  let menor = RAIO_BUSCA;
  for (let y = 2; y < altura - 2; y++) {
    for (let x = 2; x < largura - 2; x++) {
      const distancia = Math.hypot(x - cx, y - cy);
      if (distancia >= menor || !agua[y * largura + x] || ocupacao[y * largura + x]) continue;
      for (let rotacao = 0; rotacao < 4; rotacao++) {
        const [dx, dy] = VIZINHOS[rotacao];
        const terra = (y + dy) * largura + x + dx;
        const fundo = (y - dy) * largura + x - dx;
        if (mapa[terra] !== aqui || ocupacao[terra] === CAMPO || !agua[fundo] || ocupacao[fundo]) continue;
        const pertoDeOutro = mundo.construcoes.some(
          (c) => c.tipo === 'pier' && Math.hypot(c.x - x, c.y - y) < 6);
        if (pertoDeOutro) continue;
        melhor = {
          x: Math.min(x, x - dx), y: Math.min(y, y - dy),
          largura: dx ? 2 : 1, altura: dy ? 2 : 1, rotacao,
          entrada: { x: x + dx, y: y + dy },
        };
        menor = distancia;
        break;
      }
    }
  }
  return melhor;
}

/** O moinho fica o mais perto da água que der: { ...área, roda }, com o lado do rio. */
function lugarParaMoinho(mundo) {
  const { agua } = indice(mundo);
  const { largura, altura } = mundo.terreno;
  const ateAgua = ({ x, y }) => {
    let melhor = { passos: 9, roda: null };
    VIZINHOS.forEach(([dx, dy], roda) => {
      for (let passos = 1; passos < melhor.passos; passos++) {
        const [i, j] = [dx > 0 ? x + 1 + passos : dx < 0 ? x - passos : x, dy > 0 ? y + 1 + passos : dy < 0 ? y - passos : y];
        if (i < 0 || j < 0 || i >= largura || j >= altura) return;
        if (agua[j * largura + i]) melhor = { passos, roda };
      }
    });
    return melhor;
  };
  const lugar = melhorLugar(mundo, 2, 2, 1, (area, distancia) => {
    const { passos } = ateAgua(area);
    return distancia + (passos - 1) * 9 + mediaNaArea(mundo, area, mundo.madeira) / 25;
  });
  return lugar && { ...lugar, roda: ateAgua(lugar).roda ?? 0 };
}

/** As estátuas ficam em volta da praça, uma para cada lado, longe o bastante para se andar entre elas. */
function lugarParaEstatua(mundo, figura) {
  const rumo = -Math.PI / 4 + figura * (Math.PI / 2);
  const outras = mundo.construcoes.filter((c) => c.tipo === 'estatua');
  const lugar = melhorLugar(mundo, 1, 1, 1, (area, distancia) => {
    const angulo = Math.atan2(area.y + 0.5 - mundo.centro.y, area.x + 0.5 - mundo.centro.x);
    const desvio = Math.abs(Math.atan2(Math.sin(angulo - rumo), Math.cos(angulo - rumo)));
    return Math.abs(distancia - 9) + desvio * 8 +
      (outras.some((c) => Math.hypot(c.x - area.x, c.y - area.y) < 7) ? 30 : 0) +
      mediaNaArea(mundo, area, mundo.madeira) / 25;
  });
  if (!lugar) return null;
  // O rosto fica para o sul ou para o leste, os lados de onde se olha a vila.
  const { ocupacao } = indice(mundo);
  const livre = (r) => { const c = celulaDaPorta(mundo, lugar, r); return regioes(mundo)[c] === regiaoDoCentro(mundo) && (ocupacao[c] === LIVRE || ocupacao[c] === CAMINHO); };
  const preferidas = lugar.x < mundo.centro.x ? [3, 0, 2, 1] : [0, 3, 1, 2];
  return { ...lugar, rotacao: preferidas.find(livre) ?? 0 };
}

/** A porta olha para o centro, a não ser que ali haja uma lavoura ou outra casa. */
function escolherRotacao(mundo, area) {
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const preferida = virarParaCentro(mundo, area);
  const livre = [0, 1, 3, 2].map((giro) => (preferida + giro) % 4).find((rotacao) => {
    if (rotacao === area.roda) return false; // do lado do rio fica a roda do moinho
    const porta = celulaDaPorta(mundo, area, rotacao);
    return mapa[porta] === aqui && (ocupacao[porta] === LIVRE || ocupacao[porta] === CAMINHO);
  });
  return livre ?? preferida;
}

/**
 * A melhor travessia em linha reta: sai da margem da vila e chega a uma terra
 * que ainda não se alcança a pé. Com casas ilhadas, vai até elas.
 */
function lugarParaPonte(mundo) {
  const { largura, altura, construivel } = mundo.terreno;
  const { agua, ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const terraBoa = new Map();
  for (let i = 0; i < mapa.length; i++) {
    if (construivel[i] && mapa[i]) terraBoa.set(mapa[i], (terraBoa.get(mapa[i]) ?? 0) + 1);
  }
  const ilhadas = new Set(casasIlhadas(mundo).map((c) => mapa[celulaDaPorta(mundo, c)]));
  let melhor = null;
  let menor = RAIO_BUSCA + 40;
  for (let inicio = 0; inicio < mapa.length; inicio++) {
    if (mapa[inicio] !== aqui || (ocupacao[inicio] !== LIVRE && ocupacao[inicio] !== CAMINHO)) continue;
    const x = inicio % largura;
    const y = Math.floor(inicio / largura);
    const distancia = Math.hypot(x - mundo.centro.x, y - mundo.centro.y);
    if (distancia >= menor) continue;
    for (const [dx, dy] of VIZINHOS) {
      let vao = 0;
      let celula = celulaEm(mundo, x + dx, y + dy);
      while (celula >= 0 && agua[celula] && ocupacao[celula] === LIVRE && vao <= VAO_MAXIMO) {
        vao++;
        celula = celulaEm(mundo, x + dx * (vao + 1), y + dy * (vao + 1));
      }
      if (!vao || vao > VAO_MAXIMO || celula < 0) continue;
      const la = mapa[celula];
      if (!la || la === aqui || ocupacao[celula] !== LIVRE) continue;
      if (ilhadas.size ? !ilhadas.has(la) : terraBoa.get(la) < TERRA_QUE_VALE_PONTE || !terraBoa.has(la)) continue;
      const custo = distancia + vao * 4;
      if (custo >= menor) continue;
      menor = custo;
      const [fx, fy] = [x + dx * (vao + 1), y + dy * (vao + 1)];
      melhor = {
        x: Math.min(x, fx), y: Math.min(y, fy),
        largura: Math.abs(fx - x) + 1, altura: Math.abs(fy - y) + 1,
        // Como nas casas, a rotação aponta para o lado de quem vem da vila.
        rotacao: VIZINHOS.findIndex(([i, j]) => i === -dx && j === -dy),
        entrada: { x, y },
      };
    }
  }
  return melhor;
}

const casasIlhadas = (mundo) => mundo.construcoes.filter((c) =>
  c.tipo !== 'ponte' && c.tipo !== 'pier' && c.estado !== 'abandonada' && !ligadaAoCentro(mundo, c));

function virarParaCentro(mundo, area) {
  const dx = mundo.centro.x - (area.x + 0.5);
  const dy = mundo.centro.y - (area.y + 0.5);
  if (Math.abs(dy) >= Math.abs(dx)) return dy >= 0 ? 0 : 2;
  return dx < 0 ? 1 : 3;
}

/** Trilha da porta até a praça, desviando das lavouras. */
function tracarTrilha(mundo, origem) {
  const praca = mundo.centro.y * mundo.terreno.largura + mundo.centro.x;
  return buscarCaminho(mundo, origem, praca, { porCampos: false }) ?? [];
}

/** Com a ponte nova, quem tinha trilha comprida passa a ir pelo atalho. */
function refazerTrilhas(mundo) {
  mundo.travessia = null;
  for (const c of mundo.construcoes) {
    if (!c.rota.length) continue;
    const nova = tracarTrilha(mundo, celulaDaPorta(mundo, c));
    if (nova.length && nova.length < c.rota.length * 0.8) c.rota = nova;
  }
  refazerOcupacao(mundo);
}

function limparMata(mundo, area) {
  const { porPonto } = mundo.configuracao.madeira;
  for (const celula of celulasDe(mundo.terreno.largura, area)) {
    mundo.recursos.madeira += mundo.madeira[celula] * porPonto * 0.5;
    mundo.madeira[celula] = 0;
    delete mundo.cortes[celula];
  }
}

/** Abre uma obra. Devolve null se não houver lugar. */
export function iniciarObra(mundo, tipo, { donos = [], pronta = false, amplia = null, lado = null, fundador = null, onde = null } = {}) {
  const escolher = { pier: lugarParaPier, ponte: lugarParaPonte, moinho: lugarParaMoinho }[tipo];
  const lugar = onde ? { ...onde } : amplia ? faixaDaCerca(mundo, amplia) : escolher ? escolher(mundo) : fundador ? lugarParaEstatua(mundo, fundador.figura) : lugarParaConstrucao(mundo, tipo, lado);
  if (!lugar) return null;
  const rotacao = lugar.rotacao ?? escolherRotacao(mundo, lugar);
  const obra = {
    id: novoId(mundo), tipo, ...lugar, rotacao,
    estado: pronta ? 'pronta' : 'obra',
    progresso: pronta ? 1 : 0,
    fase: pronta ? 3 : 1, // 1 tábuas no chão, 2 vigas e portas, 3 em pé
    fasesPagas: pronta ? 3 : 0, // a madeira de cada fase chega antes de ela começar
    material: 0, // m³ já trazidos para a próxima fase
    pedraFalta: pronta ? 0 : PROJETOS[tipo].pedra ?? 0, // blocos do alicerce que ainda não chegaram
    pedra: 0, // blocos já no canteiro e ainda não assentados
    ...(tipo === 'cemiterio' ? { tumulos: [] } : {}),
    ...(amplia ? { ampliaId: amplia.id } : {}),
    ...(fundador ? { fundadorId: fundador.id, fundadorNome: fundador.nome, figura: fundador.figura } : {}),
    ...(tipo === 'curral' && lado ? { muda: true } : {}), // o rebanho todo vem para cá, e as cercas velhas são desfeitas
    anoConstrucao: mundo.ano,
    diaVazia: null,
    familia: buscarPessoa(mundo, donos[0])?.familia ?? null,
    donos: [...donos],
    ...(tipo === 'casa' ? { despensa: 0, lenha: 0, agua: 5, pao: 0, ajuda: false } : {}),
    ...(tipo === 'armazem' || tipo === 'celeiro' ? { guarda: guardaVazia() } : {}),
    rota: [],
  };
  limparMata(mundo, lugar);
  mundo.construcoes.push(obra);
  refazerOcupacao(mundo);
  obra.rota = tracarTrilha(mundo, celulaDaPorta(mundo, obra));
  refazerOcupacao(mundo);
  return obra;
}

/** Curral e cemitério crescem por um lado de cada vez, quase dobrando. */
function faixaDaCerca(mundo, curral) {
  return faixaParaCrescer(mundo, curral, {
    passo: Math.min(7, Math.max(3, Math.min(curral.largura, curral.altura))), maximo: CURRAL_MAXIMO, folga: 1,
    custo: (faixa, uniao) => (Math.max(uniao.largura, uniao.altura) / Math.min(uniao.largura, uniao.altura)) * 10 +
      mediaNaArea(mundo, faixa, mundo.madeira) / 10 -
      Math.hypot(faixa.x + faixa.largura / 2 - mundo.centro.x, faixa.y + faixa.altura / 2 - mundo.centro.y) * 0.2,
  })?.faixa ?? null;
}
export const podeAmpliar = (mundo, cercado) => faixaDaCerca(mundo, cercado) !== null;

/** A cerca nova ficou pronta: as duas viram uma só, e a porteira se ajeita. */
function juntarCerca(mundo, obra) {
  const curral = mundo.construcoes.find((c) => c.id === obra.ampliaId);
  if (!curral) return false;
  mundo.construcoes = mundo.construcoes.filter((c) => c !== obra);
  const [x, y] = [Math.min(curral.x, obra.x), Math.min(curral.y, obra.y)];
  Object.assign(curral, {
    largura: Math.max(curral.x + curral.largura, obra.x + obra.largura) - x,
    altura: Math.max(curral.y + curral.altura, obra.y + obra.altura) - y, x, y, rota: [],
  });
  for (const p of mundo.pessoas) if (p.obraId === obra.id) p.obraId = null;
  refazerOcupacao(mundo);
  curral.rotacao = escolherRotacao(mundo, curral);
  curral.rota = tracarTrilha(mundo, celulaDaPorta(mundo, curral));
  refazerOcupacao(mundo);
  registrar(mundo, 'obra', curral.tipo === 'curral' ? 'O curral ficou maior, e o rebanho tem mais chão.' : 'O cemitério ficou maior.', { lugar: { x, y } });
  if (curral.tipo === 'cemiterio') abrirTumulos(mundo);
  return true;
}

/** O chão perto da praça onde a vila empilha o que ainda não tem telhado. */
export function abrirPatio(mundo) {
  const lugar = melhorLugar(mundo, 2, 2, 1, (area, distancia) =>
    distancia + (distancia < 4.5 ? 50 : 0) + mediaNaArea(mundo, area, mundo.madeira) / 25);
  if (!lugar) throw new Error('Não há lugar para o pátio perto do início');
  limparMata(mundo, lugar);
  mundo.patio = { ...lugar, guarda: guardaVazia() };
  refazerOcupacao(mundo);
}

/** O que um campo tem antes de ser semeado. */
export const TERRA_NUA = { fase: 0, crescimento: 0, trabalho: 0, cuidado: 0, diasPlantado: 0, saude: 1, semente: false, colheita: 0, feixes: 0 };

export function abrirCampo(mundo) {
  const { fertilidade } = mundo.terreno;
  const area = melhorLugar(mundo, LADO_CAMPO, LADO_CAMPO, 0, (lugar, distancia) =>
    distancia + voltaAte(mundo, lugar) * PESO_DA_VOLTA +
    (distancia < RAIO_NUCLEO ? 60 : 0) +
    (100 - mediaNaArea(mundo, lugar, fertilidade)) * 0.5 +
    mediaNaArea(mundo, lugar, mundo.madeira) * 0.15);
  if (!area) return null;
  limparMata(mundo, area);
  const campo = {
    id: novoId(mundo), ...area, ...TERRA_NUA, estagio: 'preparo',
    fertilidade: Math.round(mediaNaArea(mundo, area, fertilidade)),
    semDescanso: mundo.campos.length % 3, // anos seguidos plantando
  };
  mundo.campos.push(campo);
  refazerOcupacao(mundo);
  return campo;
}

const tamanhoDe = (area) => (area.largura * area.altura) / CELULAS_POR_CAMPO;
/** Quanta terra a vila tem, em campos de 4 por 4. */
export const terraLavrada = (mundo) => mundo.campos.reduce((soma, c) => soma + tamanhoDe(c), 0);
export { tamanhoDe as tamanhoDoCampo };

/** Faz crescer um campo que já existe, o menor primeiro. Devolve o quanto cresceu, ou 0. */
export function ampliarCampo(mundo) {
  const { fertilidade } = mundo.terreno;
  let melhor = null;
  let menor = Infinity;
  for (const campo of mundo.campos) {
    const lado = faixaParaCrescer(mundo, campo, {
      passo: 2, maximo: LADO_MAXIMO, folga: 0,
      custo: (faixa, uniao) => (100 - mediaNaArea(mundo, faixa, fertilidade)) * 0.5 + mediaNaArea(mundo, faixa, mundo.madeira) * 0.15 +
        (Math.max(uniao.largura, uniao.altura) / Math.min(uniao.largura, uniao.altura)) * 4 +
        (Math.hypot(faixa.x + faixa.largura / 2 - mundo.centro.x, faixa.y + faixa.altura / 2 - mundo.centro.y) < RAIO_NUCLEO ? 25 : 0),
    });
    if (!lado) continue;
    const nota = tamanhoDe(campo) * 6 + (100 - mediaNaArea(mundo, lado.faixa, fertilidade)) * 0.5;
    if (nota < menor) [menor, melhor] = [nota, { campo, ...lado }];
  }
  if (!melhor) return 0;
  const { campo, faixa, uniao } = melhor;
  limparMata(mundo, faixa);
  Object.assign(campo, uniao, { fertilidade: Math.round(mediaNaArea(mundo, uniao, fertilidade)) });
  refazerOcupacao(mundo);
  return tamanhoDe(faixa);
}

/** Muitos campos miúdos dão mais caminhada: aumenta um e deixa o mais longe voltar ao mato. */
export function juntarCampos(mundo) {
  if (mundo.campos.length <= CAMPOS_ANTES_DE_AMPLIAR + 1) return false;
  const longe = (c) => Math.hypot(c.x + c.largura / 2 - mundo.centro.x, c.y + c.altura / 2 - mundo.centro.y);
  const menor = Math.min(...mundo.campos.map(tamanhoDe));
  const sai = mundo.campos.filter((c) => tamanhoDe(c) === menor).toSorted((a, b) => longe(b) - longe(a))[0];
  mundo.campos = mundo.campos.filter((c) => c !== sai);
  let cresceu = 0;
  while (cresceu < menor) {
    const mais = ampliarCampo(mundo);
    if (!mais) break;
    cresceu += mais;
  }
  if (!cresceu) mundo.campos.push(sai);
  refazerOcupacao(mundo);
  return cresceu > 0;
}

/** Perde duas fileiras do lado de fora; o que fica pequeno demais some. */
export function encolherCampo(mundo) {
  const longe = (c) => Math.hypot(c.x + c.largura / 2 - mundo.centro.x, c.y + c.altura / 2 - mundo.centro.y);
  const campo = mundo.campos.toSorted((a, b) => longe(b) - longe(a))[0];
  if (!campo) return;
  const lado = campo.largura >= campo.altura ? 'largura' : 'altura';
  if (campo[lado] - 2 < LADO_CAMPO && mundo.campos.length > CAMPOS_ANTES_DE_AMPLIAR) mundo.campos = mundo.campos.filter((c) => c !== campo);
  else if (campo[lado] - 2 >= LADO_CAMPO) {
    const eixo = lado === 'largura' ? 'x' : 'y';
    if (campo[eixo] + campo[lado] / 2 < mundo.centro[eixo]) campo[eixo] += 2;
    campo[lado] -= 2;
  }
  refazerOcupacao(mundo);
}

/** Mais terra: abre os primeiros campos e, depois, aumenta os que já tem. */
export function aumentarTerra(mundo) {
  if (mundo.campos.length >= CAMPOS_ANTES_DE_AMPLIAR) {
    const cresceu = ampliarCampo(mundo);
    if (cresceu) return { cresceu, novo: false };
  }
  return abrirCampo(mundo) ? { cresceu: 1, novo: true } : null;
}

/** Todo casal quer a própria casa; até ela ficar pronta, mora de favor. */
export function casaisSemCasa(mundo) {
  const donos = new Set(mundo.construcoes.flatMap((c) => (c.tipo === 'casa' ? c.donos : [])));
  return mundo.pessoas.filter((p) =>
    p.sexo === 'F' && p.conjugeId != null && !donos.has(p.id) && !donos.has(p.conjugeId));
}

/** Uma vez por mês: decide o que construir. */
export function planejarObras(mundo) {
  const populacao = mundo.pessoas.length;
  // A estátua não toma o lugar de nenhuma obra de que a vila precisa.
  const emObra = mundo.construcoes.filter((c) => c.estado === 'obra' && c.tipo !== 'estatua');
  const limite = 1 + Math.floor(populacao / 40);
  const tem = (tipo) => mundo.construcoes.filter((c) => c.tipo === tipo).length;

  for (const esposa of casaisSemCasa(mundo)) {
    const vazia = mundo.construcoes.find((c) => c.tipo === 'casa' && c.estado === 'abandonada');
    if (vazia) ocuparCasa(mundo, vazia, esposa);
  }
  const pontes = tem('ponte');
  const ilhadas = casasIlhadas(mundo).length > 0;
  if (!emObra.some((c) => c.tipo === 'ponte') && (ilhadas || (populacao >= 25 && pontes < 1) || (populacao >= 140 && pontes < 2)) &&
    (ilhadas || mundo.recursos.madeira >= PROJETOS.ponte.madeira) && iniciarObra(mundo, 'ponte')) return;

  // Um teto para cada casal vem primeiro; depois, o que a vila mais sente falta.
  const [esposa] = casaisSemCasa(mundo);
  const pedraLivre = mundo.recursos.pedra - pedraReservada(mundo);
  const podeCasa = esposa && mundo.recursos.madeira >= PROJETOS.casa.madeira * 0.5 && pedraLivre >= PROJETOS.casa.pedra;
  const erguerCasa = () => podeCasa && iniciarObra(mundo, 'casa', { donos: [esposa.id, esposa.conjugeId] });
  mundo.plano = null;
  if (mundo.dia % 90 === 0) olharCaminhos(mundo);
  // As estátuas vêm por último: só levam a pedra que nenhuma obra da vila está esperando.
  if (emObra.length >= limite) return cuidarDasEstatuas(mundo);
  if (!emObra.some((c) => c.tipo === 'casa') && erguerCasa()) return;
  if (esposa && !podeCasa) {
    const { madeira, pedra, nome } = PROJETOS.casa;
    mundo.plano = {
      tipo: 'casa', nome, motivo: `${esposa.nome} e ${buscarPessoa(mundo, esposa.conjugeId).nome} ainda moram de favor.`, vontade: 90, madeira, pedra,
      falta: { madeira: Math.ceil(Math.max(0, madeira * 0.5 - mundo.recursos.madeira)), pedra: Math.ceil(Math.max(0, pedra - pedraLivre)) },
    };
  }
  // A vila escolhe a próxima obra pela vontade maior e só começa quando o material está junto.
  for (const { tipo, motivo, vontade, ampliaId, lado, lugar: onde } of faltasDaVila(mundo)) {
    if (vontade < VONTADE_DE_CONSTRUIR) break;
    if (emObra.some((c) => c.tipo === tipo)) continue;
    const { madeira, pedra = 0, nome } = PROJETOS[tipo];
    const falta = {
      madeira: Math.ceil(Math.max(0, madeira * 0.6 - mundo.recursos.madeira)),
      pedra: Math.ceil(Math.max(0, pedra - (mundo.recursos.pedra - pedraReservada(mundo)))),
    };
    if (falta.madeira || falta.pedra) {
      mundo.plano ??= { tipo, nome: ampliaId ? `mais espaço no ${tipo === 'curral' ? 'curral' : 'cemitério'}` : nome, motivo, vontade, madeira, pedra, falta };
      continue;
    }
    // Se falta juntar pedra para algo mais urgente, só passa na frente o que não gasta dela.
    if (mundo.plano && pedra) continue;
    const obra = iniciarObra(mundo, tipo, { amplia: ampliaId ? mundo.construcoes.find((c) => c.id === ampliaId) : null, lado, onde });
    if (!obra) continue;
    registrar(mundo, 'necessidade', motivo, { lugar: { x: obra.x, y: obra.y } });
    return;
  }
  if (!erguerCasa()) cuidarDasEstatuas(mundo);
}

export const faseDaObra = (progresso) => (progresso < 1 / 3 ? 1 : progresso < 2 / 3 ? 2 : 3);

export function trabalharNasObras(mundo) {
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra');
  if (!obras.length) return;
  const esforco = new Map(obras.map((obra) => [obra.id, 0]));
  for (const p of mundo.pessoas) {
    if (trabalhandoNaObra(p) && esforco.has(p.obraId)) {
      esforco.set(p.obraId, esforco.get(p.obraId) + produtividade(p) * RENDE_NO_TURNO);
    }
  }
  for (const obra of obras) {
    const trabalho = esforco.get(obra.id);
    if (!trabalho) continue;
    const projeto = PROJETOS[obra.tipo];
    if (faltaMaterial(obra)) continue;
    obra.progresso = Math.min(1, obra.progresso + Math.min(trabalho / projeto.trabalho, 1 / DIAS_MINIMOS_DE_OBRA));
    obra.fase = faseDaObra(obra.progresso);
    obra.pedra = Math.max(0, (projeto.pedra ?? 0) * (1 - obra.progresso * 3)); // vira alicerce na primeira fase
    if (obra.progresso < 0.9999 || obra.fasesPagas < 3) continue;
    obra.progresso = 1;
    obra.estado = 'pronta';
    obra.anoConstrucao = mundo.ano;
    // Ponte e píer passam a dar passagem: o mapa de onde se anda muda.
    if (obra.tipo === 'ponte' || obra.tipo === 'pier') refazerOcupacao(mundo);
    if (obra.tipo === 'ponte') refazerTrilhas(mundo);
    concluir(mundo, obra);
  }
}

/** O rebanho muda de cerca: a madeira das velhas volta para a vila. */
function desfazerCurraisVelhos(mundo, novo) {
  const velhos = mundo.construcoes.filter((c) => c.tipo === 'curral' && c !== novo && c.estado === 'pronta');
  if (!velhos.length) return;
  mundo.recursos.madeira += velhos.length * PROJETOS.curral.madeira * 0.4;
  mundo.construcoes = mundo.construcoes.filter((c) => !velhos.includes(c));
  refazerOcupacao(mundo);
}

function concluir(mundo, obra) {
  if (obra.muda) {
    desfazerCurraisVelhos(mundo, obra);
    registrar(mundo, 'obra', 'O curral novo ficou pronto, e levamos para lá o rebanho inteiro.', { lugar: { x: obra.x, y: obra.y } });
    return;
  }
  if (obra.tipo === 'cemiterio' && !obra.ampliaId) abrirTumulos(mundo);
  if (obra.tipo === 'estatua') return estatuaPronta(mundo, obra);
  if (obra.ampliaId && juntarCerca(mundo, obra)) return;
  const lugar = { x: obra.x, y: obra.y };
  if (obra.tipo !== 'casa') {
    const marco = `primeiro_${obra.tipo}`;
    if (mundo.marcos.some((m) => m.tipo === marco)) {
      registrar(mundo, 'obra', `A vila terminou mais ${PROJETOS[obra.tipo].nome}.`, { lugar });
      return;
    }
    primeiraVez(mundo, marco, `A vila ganhou ${PROJETOS[obra.tipo].nome}, a primeira de sua história.`.replace(/ um ([^,]+), a primeira/, ' um $1, o primeiro'), { lugar });
    return;
  }
  const dono = obra.donos.map((id) => buscarPessoa(mundo, id)).find((p) => p?.vivo);
  if (dono) {
    mudarFamilia(mundo, dono, obra);
    registrar(mundo, 'casa', `A família de ${nomeCompleto(dono)} se mudou para uma casa nova.`,
      { pessoas: obra.donos, lugar });
  } else {
    esvaziar(mundo, obra);
  }
}

/** Leva a pessoa, o cônjuge e os filhos solteiros deles para a casa. */
export function mudarFamilia(mundo, pessoa, casa) {
  const pais = new Set([pessoa.id, pessoa.conjugeId].filter((id) => id != null));
  const casaAntiga = pessoa.casaId;
  for (const p of mundo.pessoas) {
    const filho = p.conjugeId == null && (pais.has(p.paiId) || pais.has(p.maeId));
    if (pais.has(p.id) || (filho && (idade(mundo, p) < 15 || p.casaId === casaAntiga))) {
      p.casaId = casa.id;
    }
  }
  casa.donos = [...pais];
  for (const id of pais) lembrar(mundo, buscarPessoa(mundo, id), 'Passei a ter a minha própria casa.', 12);
  casa.familia = pessoa.familia;
  casa.estado = 'pronta';
  casa.diaVazia = null;
}

export function ocuparCasa(mundo, casa, pessoa) {
  mudarFamilia(mundo, pessoa, casa);
  registrar(mundo, 'casa', `A família de ${nomeCompleto(pessoa)} reformou uma casa vazia.`,
    { pessoas: casa.donos, lugar: { x: casa.x, y: casa.y } });
}

function esvaziar(mundo, casa) {
  casa.estado = 'abandonada';
  casa.donos = [];
  mundo.recursos.comida += casa.despensa;
  mundo.recursos.madeira += casa.lenha;
  mundo.recursos.pao += casa.pao;
  casa.despensa = casa.lenha = casa.agua = casa.pao = 0;
  casa.diaVazia = mundo.diaTotal;
}

/** Uma vez por mês: herança, órfãos, casas vazias, ruínas e incêndios. */
export function cuidarDasCasas(mundo) {
  const ruinas = [];
  for (const casa of mundo.construcoes.filter((c) => c.tipo === 'casa' && c.estado !== 'obra')) {
    const gente = moradores(mundo, casa);
    if (!gente.length) {
      if (casa.estado === 'pronta') esvaziar(mundo, casa);
      else if (mundo.diaTotal - casa.diaVazia > 20 * DIAS_POR_ANO) ruinas.push(casa);
      continue;
    }
    if (casa.donos.some((id) => buscarPessoa(mundo, id)?.vivo)) continue;
    const herdeiro = gente.find((p) => p.conjugeId != null) ??
      gente.toSorted((a, b) => a.nascimento - b.nascimento)[0];
    if (idade(mundo, herdeiro) >= 15) {
      casa.donos = [herdeiro.id, herdeiro.conjugeId].filter((id) => id != null);
      casa.familia = herdeiro.familia;
    } else {
      const acolhida = casaComEspaco(mundo, [casa]);
      if (acolhida) for (const orfao of gente) orfao.casaId = acolhida.id;
    }
  }
  const { ativos, incendioPorCasaAno } = mundo.configuracao.desastres;
  if (ativos && casasProntas(mundo).length > 4) {
    for (const casa of casasProntas(mundo)) {
      if (!chance(mundo, incendioPorCasaAno / 12)) continue;
      const refugio = casaComEspaco(mundo, [...ruinas, casa]);
      if (!refugio) continue;
      for (const p of moradores(mundo, casa)) {
        p.casaId = refugio.id;
        if (p.idade >= 5) lembrar(mundo, p, 'A minha casa pegou fogo e ficamos sem nada.', -15);
      }
      ruinas.push(casa);
      registrar(mundo, 'incendio', `Um incêndio destruiu a casa da família ${casa.familia}. Todos escaparam.`,
        { lugar: { x: casa.x, y: casa.y } });
    }
  }
  if (ruinas.length) {
    mundo.construcoes = mundo.construcoes.filter((c) => !ruinas.includes(c));
    refazerOcupacao(mundo);
  }
}

export function casaComEspaco(mundo, exceto = []) {
  const ocupantes = new Map();
  for (const p of mundo.pessoas) ocupantes.set(p.casaId, (ocupantes.get(p.casaId) ?? 0) + 1);
  return casasProntas(mundo)
    .filter((c) => !exceto.includes(c))
    .toSorted((a, b) => (ocupantes.get(a.id) ?? 0) - (ocupantes.get(b.id) ?? 0) || a.id - b.id)[0] ?? null;
}
