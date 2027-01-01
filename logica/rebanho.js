// Vacas e ovelhas: leite o ano todo, carne no abate de outono.
import { sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { LIVRE, casasProntas, indice, prontas, registrar } from './estado.js';
import { VIZINHOS, buscarCaminho, celulaDaPorta, celulaEm, pisavel, porta, regiaoDoCentro, regioes } from './passagem.js';
import { anotarFonte } from './fartura.js';
import { produtividade } from './mente.js';

const DIA_CRIAS = 40;
const DIA_ABATE = 255; // antes do inverno, só fica o que cabe abrigado
const CRIAS = { vacas: 0.35, ovelhas: 0.6 };
const LEITE = { primavera: 1.1, verao: 1.2, outono: 0.8, inverno: 0.3 };
// O que dá um animal dos que sobram, magro de tanto dividir o pasto.
const CARNE_MAGRA = { vacas: 120, ovelhas: 25 };
const LEVA_O_MERCADOR = { vacas: 8, ovelhas: 30 };

// Chão de curral que cada animal pede, em células.
const CHAO = { vacas: 1.3, ovelhas: 0.5 };
export const chaoDoRebanho = ({ rebanho }) => rebanho.vacas * CHAO.vacas + rebanho.ovelhas * CHAO.ovelhas;

/** Quem dorme e come dentro da cerca hoje. O resto fica por perto até a cerca crescer. */
export function recolherAoCurral(mundo) {
  const { rebanho } = mundo;
  let chao = prontas(mundo, 'curral').reduce((s, c) => s + c.largura * c.altura, 0) * 1.05;
  rebanho.noCurral = { vacas: 0, ovelhas: 0 };
  for (const especie of ['vacas', 'ovelhas']) {
    rebanho.noCurral[especie] = Math.min(rebanho[especie], Math.floor(chao / CHAO[especie]));
    chao -= rebanho.noCurral[especie] * CHAO[especie];
  }
}

const cabecas = ({ vacas, ovelhas }) => vacas + ovelhas * 0.25;

export const pastoresNecessarios = (mundo) =>
  Math.ceil(cabecas(mundo.rebanho) / mundo.configuracao.rebanho.cabecasPorPastor);

/** Quantas cabeças a vila consegue manter: pelas casas, até o que um curral abriga. */
export function limiteDoRebanho(mundo) {
  const { vacasPorCasa, vacasMaximo, ovelhasPorVaca } = mundo.configuracao.rebanho;
  const vacas = Math.min(vacasMaximo, 2 + Math.floor(casasProntas(mundo).length * vacasPorCasa));
  return { vacas, ovelhas: Math.floor(vacas * ovelhasPorVaca) };
}

// Só dá leite de verdade o animal que tem pasto e quem cuide dele.
const leitePorDia = (mundo) => {
  const { leitePorVaca, leitePorOvelha } = mundo.configuracao.rebanho;
  const limite = limiteDoRebanho(mundo);
  return Math.min(mundo.rebanho.vacas, limite.vacas) * leitePorVaca + Math.min(mundo.rebanho.ovelhas, limite.ovelhas) * leitePorOvelha;
};

export const leiteDoAno = (mundo) => leitePorDia(mundo) * 0.8 * DIAS_POR_ANO;

/** Devolve o leite de hoje, em rações, para as famílias repartirem. */
export function cuidarDoRebanho(mundo) {
  const { rebanho, recursos, configuracao } = mundo;
  const necessarios = pastoresNecessarios(mundo);
  let leite = 0;
  if (necessarios) {
    const trabalho = mundo.pessoas.reduce(
      (soma, p) => soma + (p.profissao === 'pastor' ? produtividade(p) : 0), 0);
    // Sem pastor, as famílias ainda ordenham alguma coisa.
    const cuidado = Math.max(0.35, Math.min(1, trabalho / (necessarios * 0.75)));
    leite = leitePorDia(mundo) * LEITE[mundo.estacao] * cuidado;
  }
  // Sem curral o capim acaba: de tempos em tempos o rebanho muda de pasto.
  const curral = curralMaior(mundo);
  if (mundo.dia === 0 && !curral) mundo.pasto = null;
  if (!curral && [60, 120, 180].includes(mundo.dia)) {
    const usado = mundo.pasto;
    mundo.pasto = null;
    pasto(mundo, usado);
  }
  if (mundo.dia === DIA_CRIAS) {
    const limite = limiteDoRebanho(mundo);
    for (const [especie, taxa] of Object.entries(CRIAS)) {
      // O que passa do limite não tem pasto para criar.
      const maes = Math.min(rebanho[especie], limite[especie]);
      rebanho.filhotes[especie] = maes >= 2 ? Math.floor(maes * taxa + sortear(mundo)) : 0;
      rebanho[especie] += rebanho.filhotes[especie];
    }
  }
  if (mundo.dia === DIA_ABATE) abateDeOutono(mundo);
  // Na fome, os animais são a última reserva.
  if (mundo.fome > 0.05 && recursos.comida < mundo.pessoas.length && cabecas(rebanho) > 0) {
    if (rebanho.ovelhas > 0) abater(mundo, 'ovelhas', Math.ceil(rebanho.ovelhas * 0.1));
    else abater(mundo, 'vacas', 1);
    if (mundo.diaTotal - (mundo.ultimoAbateDeFome ?? -Infinity) >= DIAS_POR_ANO) {
      mundo.ultimoAbateDeFome = mundo.diaTotal;
      registrar(mundo, 'rebanho', 'Sem grão nos depósitos, a vila começou a abater os próprios animais.');
    }
  }
  recolherAoCurral(mundo);
  return leite;
}

const curralMaior = (mundo) => prontas(mundo, 'curral').toSorted((a, b) => b.largura * b.altura - a.largura * a.altura || a.id - b.id)[0];

/** De manhã: quem cuida dos animais vai aonde eles estão. */
export function escalarPastores(mundo) {
  // Com curral, o que não couber espera ali ao lado, em frente à porteira.
  const curral = curralMaior(mundo);
  if (curral) mundo.pasto = porta(mundo, curral);
  // Fora do inverno as ovelhas passam o dia num campo longe das casas, com o pastor.
  const campo = curral && mundo.estacao !== 'inverno' ? pastagem(mundo, curral) : null;
  if (!campo) mundo.pastagem = null;
  for (const { id, isolado, rotina } of mundo.pessoas) {
    if (isolado || !['cuidar_animais', 'pastorear'].includes(rotina?.atividade)) continue;
    if (campo && rotina.atividade === 'pastorear') Object.assign(rotina, { x: campo.x + (id % 7 - 3) / 2, y: campo.y + (id % 5 - 2) / 2 });
    else Object.assign(rotina, curral ? { x: curral.x + 0.5 + (id % (curral.largura * 2 - 1)) / 2, y: curral.y + curral.altura / 2 } : pasto(mundo));
  }
}

const RAIO_DA_PASTAGEM = 2;
const LONGE_DAS_CASAS = 4;
const CAMINHADA = 35; // passos até o campo

/** O campo aberto mais perto do curral, sem casa nem obra à volta, a que se chega a pé. */
export function pastagem(mundo, curral) {
  const { largura, altura, construivel } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const borda = RAIO_DA_PASTAGEM + 1;
  const serve = (x, y) => {
    for (const c of mundo.construcoes) {
      if (c.tipo === 'curral') continue;
      if (x > c.x - LONGE_DAS_CASAS && x < c.x + c.largura + LONGE_DAS_CASAS &&
        y > c.y - LONGE_DAS_CASAS && y < c.y + c.altura + LONGE_DAS_CASAS) return false;
    }
    for (let j = -RAIO_DA_PASTAGEM; j <= RAIO_DA_PASTAGEM; j++) {
      for (let i = -RAIO_DA_PASTAGEM; i <= RAIO_DA_PASTAGEM; i++) {
        const c = (y + j) * largura + x + i;
        if (construivel[c] !== 1 || mapa[c] !== aqui || ocupacao[c] !== LIVRE || mundo.madeira[c] >= 30) return false;
      }
    }
    return true;
  };
  // Enquanto o curral é o mesmo e o campo de ontem serve, fica. Curral mudado, mede-se a caminhada de novo.
  const cerca = [curral.x, curral.y, curral.largura, curral.altura].join();
  const ontem = mundo.pastagem;
  if (ontem?.cerca === cerca && serve(Math.floor(ontem.x), Math.floor(ontem.y))) return ontem;
  // Perto a pé, e não só em linha reta: do outro lado do riacho pode haver uma volta enorme até a
  // ponte. Por isso procura-se andando, a partir da porteira.
  const porteira = celulaDaPorta(mundo, curral);
  const passos = new Map([[porteira, 0]]);
  mundo.pastagem = null;
  for (const celula of passos.keys()) { // um Map aceita crescer enquanto é percorrido
    const x = celula % largura, y = Math.floor(celula / largura);
    const foraDaCerca = x < curral.x - RAIO_DA_PASTAGEM || x >= curral.x + curral.largura + RAIO_DA_PASTAGEM ||
      y < curral.y - RAIO_DA_PASTAGEM || y >= curral.y + curral.altura + RAIO_DA_PASTAGEM;
    if (foraDaCerca && x >= borda && y >= borda && x < largura - borda && y < altura - borda && serve(x, y) &&
      buscarCaminho(mundo, porteira, celula)?.length <= CAMINHADA + 10) {
      mundo.pastagem = { x: x + 0.5, y: y + 0.5, cerca };
      break;
    }
    if (passos.get(celula) >= CAMINHADA) continue;
    for (const [dx, dy] of VIZINHOS) {
      const outra = celulaEm(mundo, x + dx, y + dy);
      if (!passos.has(outra) && pisavel(mundo, outra)) passos.set(outra, passos.get(celula) + 1);
    }
  }
  return mundo.pastagem;
}

/**
 * Antes do inverno fica só o que a vila consegue manter. As crias do ano vão inteiras para a
 * mesa; um rebanho que cresceu demais diminui pela metade do que sobra a cada outono.
 */
function abateDeOutono(mundo) {
  const { rebanho } = mundo;
  const limite = limiteDoRebanho(mundo);
  const aMais = { vacas: 0, ovelhas: 0 };
  for (const especie of ['vacas', 'ovelhas']) {
    const sobra = Math.max(0, rebanho[especie] - limite[especie]);
    const doAno = Math.min(sobra, rebanho.filhotes[especie], Math.ceil(limite[especie] * CRIAS[especie]));
    abater(mundo, especie, doAno);
    const velhos = sobra - doAno;
    aMais[especie] = velhos > limite[especie] * 0.25 ? Math.ceil(velhos / 2) : velhos;
    abater(mundo, especie, aMais[especie], CARNE_MAGRA[especie]);
  }
  rebanho.filhotes = { vacas: 0, ovelhas: 0 }; // já cresceram
  // Só vira notícia quando o rebanho estava grande de verdade.
  if (aMais.vacas > limite.vacas * 0.2 || aMais.ovelhas > limite.ovelhas * 0.2) {
    registrar(mundo, 'rebanho_menor', `Havia bicho demais para o pasto que temos. No outono abatemos, além das crias, ${cabecasPorExtenso(aMais)}.`, { dados: { ...aMais } });
  }
  if (rebanho.vacas < 2 && mundo.fome < 0.1) rebanho.vacas = 2; // trocadas com os vales vizinhos
  if (rebanho.ovelhas < 2 && mundo.fome < 0.1) rebanho.ovelhas = 4;
}

const cabecasPorExtenso = ({ vacas, ovelhas }) => [vacas && `${vacas} ${vacas === 1 ? 'vaca' : 'vacas'}`, ovelhas && `${ovelhas} ${ovelhas === 1 ? 'ovelha' : 'ovelhas'}`].filter(Boolean).join(' e ');

/** Enquanto houver animais demais, o mercador leva alguns embora em troca de sal e ferro. */
export function venderAoMercador(mundo) {
  const { rebanho, recursos, mercador } = mundo;
  const limite = limiteDoRebanho(mundo);
  const vai = {};
  for (const especie of ['vacas', 'ovelhas']) {
    // Uma folga para as crias do ano, que ainda não são sobra.
    const teto = Math.ceil(limite[especie] * (1 + CRIAS[especie]));
    vai[especie] = Math.max(0, Math.min(LEVA_O_MERCADOR[especie], rebanho[especie] - teto));
    rebanho[especie] -= vai[especie];
    rebanho.filhotes[especie] = Math.min(rebanho.filhotes[especie], rebanho[especie]);
  }
  if (!vai.vacas && !vai.ovelhas) return;
  const sal = Math.ceil((vai.vacas * 4 + vai.ovelhas) / 10);
  const ferro = Math.ceil(vai.vacas / 4);
  recursos.sal += sal;
  recursos.ferro += ferro;
  recolherAoCurral(mundo);
  registrar(mundo, 'rebanho_menor', `O mercador ${mercador.nome} levou do nosso rebanho ${cabecasPorExtenso(vai)}, e deixou sal e ferro.`, { dados: { ...vai } });
}

function abater(mundo, especie, quantos, porCabeca = null) {
  if (quantos <= 0) return;
  const { carneVaca, carneOvelha } = mundo.configuracao.rebanho;
  const { rebanho } = mundo;
  rebanho[especie] -= quantos;
  rebanho.filhotes[especie] = Math.min(rebanho.filhotes[especie], rebanho[especie]);
  const carne = quantos * (porCabeca ?? (especie === 'vacas' ? carneVaca : carneOvelha));
  mundo.recursos.comida += carne;
  anotarFonte(mundo, 'carne', carne);
}

/** Um descampado livre perto da vila, longe do que acabou de ser usado. */
export function pasto(mundo, usado = null) {
  if (mundo.pasto) return mundo.pasto;
  const { largura, altura, construivel } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const { x: cx, y: cy } = mundo.centro;
  let menor = Infinity;
  mundo.pasto = usado ?? { x: cx + 0.5, y: cy + 0.5 };
  for (let y = Math.max(2, cy - 50); y < Math.min(altura - 2, cy + 50); y++) {
    for (let x = Math.max(2, cx - 50); x < Math.min(largura - 2, cx + 50); x++) {
      const distancia = Math.hypot(x - cx, y - cy);
      if (distancia < 10 || distancia >= menor) continue;
      if (usado && Math.hypot(x - usado.x, y - usado.y) < 9) continue;
      let aberto = true;
      for (let j = -2; j <= 2 && aberto; j++) {
        for (let i = -2; i <= 2 && aberto; i++) {
          const c = (y + j) * largura + x + i;
          aberto = construivel[c] === 1 && mapa[c] === aqui && ocupacao[c] === LIVRE && mundo.madeira[c] < 30;
        }
      }
      if (!aberto) continue;
      menor = distancia;
      mundo.pasto = { x: x + 0.5, y: y + 0.5 };
    }
  }
  return mundo.pasto;
}
