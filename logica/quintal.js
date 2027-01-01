// O que cada família faz pela própria mesa: a horta, as galinhas; e o defumadouro, que é
// de todos. Nada disto existe até alguém sentir falta: despensa curta, porção menor,
// a lembrança de uma fome, muita boca em casa.
import { chance, sortear } from './aleatorio.js';
import { consumoDaCasa, consumoDiario } from './despensa.js';
import { casasProntas, nomeCompleto, primeiraVez, prontas, registrar } from './estado.js';
import { agradecer, anotarDecisao } from './favores.js';
import { anotarFonte, folga } from './fartura.js';
import { licao } from './memoria.js';
import { produtividade, sentimento } from './mente.js';
import { porta } from './passagem.js';

const HORTA = { abre: 20, fecha: 265, brota: 30, cresce: 75, da: 120, acaba: 268 };
const RACOES_DA_HORTA = 0.9; // por dia, bem cuidada, enquanto dá
const OVOS = { primavera: 0.3, verao: 0.3, outono: 0.2, inverno: 0.07 }; // rações por galinha, já sem o milho que ela come
const CARNE_DE_GALINHA = 3;
const MAXIMO_GALINHAS = 3; // poucas e bem tratadas
const PRECO_DAS_GALINHAS = 30; // rações por três
const LENHA_POR_GALINHAS = 4; // m³, quando não há comida para dar em troca
const DEFUMA_POR_DIA = 70; // rações
const LENHA_POR_DEFUMADO = 0.002; // m³ por ração
const DIAS_DE_DEFUMADO = 50; // o que a vila quer ter pendurado
const DIAS_PARA_ABRIR = 25; // com menos do que isto no depósito, os defumados descem do gancho

const donoDe = (gente) => gente.filter((p) => p.idade >= 16 && p.idade <= 75).toSorted((a, b) => b.tracos.diligente + b.tracos.curioso - a.tracos.diligente - a.tracos.curioso || a.id - b.id)[0];

/** Quanto esta casa sente falta de tirar comida do próprio quintal, e por quê. */
function falta(mundo, casa, gente) {
  const dono = donoDe(gente);
  if (!dono) return null;
  const dias = casa.despensa / consumoDaCasa(gente);
  const razoes = [
    [dias < 90 ? (90 - dias) * 0.45 : 0, 'a despensa andava baixa'],
    [(1 - dono.porcao) * 120, 'a porção na mesa tinha diminuído'],
    [licao(dono, 'fome') * 1.8, 'não esquece a fome que a vila passou'],
    [Math.max(0, gente.length - 4) * 6, 'eram muitas bocas em casa'],
    [(dono.tracos.diligente - 50) * 0.25, 'não gosta de ver terra parada'],
  ];
  const [, porque] = razoes.reduce((a, b) => (b[0] > a[0] ? b : a));
  return { dono, porque, vontade: 12 + razoes.reduce((s, [n]) => s + n, 0) };
}

/** Uma vez por mês, cada casa pensa no quintal. */
export function cuidarDosQuintais(mundo) {
  const casas = casasProntas(mundo);
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  // Quem vê a horta do vizinho dar aprende que dá.
  const exemplo = casas.length ? casas.filter((c) => c.horta).length / casas.length : 0;
  for (const casa of casas) {
    const gente = porCasa.get(casa.id);
    if (!gente) continue;
    if (!casa.horta && mundo.dia <= 90 && mundo.pessoas.length >= 6) {
      const quer = falta(mundo, casa, gente);
      if (quer && quer.vontade + exemplo * 18 + sortear(mundo) * 20 > 50) {
        casa.horta = { desde: mundo.ano, fase: 0, cuidado: 0.5 };
        anotarDecisao(mundo, quer.dono, 'Abriu uma horta ao lado de casa', quer.porque);
        const extras = { pessoas: [quer.dono.id], lugar: { x: casa.x, y: casa.y }, dados: { horta: true, porque: quer.porque } };
        if (!mundo.marcos.some((m) => m.tipo === 'primeira_horta')) primeiraVez(mundo, 'primeira_horta', `${nomeCompleto(quer.dono)} abriu a primeira horta da vila, ao lado de casa: ${quer.porque}.`, extras);
        else registrar(mundo, 'quintal', `${nomeCompleto(quer.dono)} abriu uma horta ao lado de casa: ${quer.porque}.`, extras);
      }
    }
    // Quem tem mais do que o quintal sustenta leva uma à panela por mês.
    if (casa.galinhas > MAXIMO_GALINHAS) {
      casa.galinhas--;
      casa.despensa += CARNE_DE_GALINHA;
      anotarFonte(mundo, 'carne', CARNE_DE_GALINHA);
    }
    if (casa.galinhas && casa.galinhas < MAXIMO_GALINHAS && mundo.dia === 60) {
      casa.galinhas = Math.min(MAXIMO_GALINHAS, casa.galinhas + Math.floor(casa.galinhas * 0.6 * (casa.trato ?? 0) + sortear(mundo)));
    }
    if (casa.galinhas >= MAXIMO_GALINHAS && mundo.dia >= 60 && mundo.dia < 240 && chance(mundo, 0.25)) darGalinhas(mundo, casa, gente, porCasa);
    if (casa.galinhas && mundo.dia === 330 && mundo.invernoRigoroso) casa.galinhas -= Math.ceil(casa.galinhas * 0.3);
  }
}

/** Quem tem muitas reparte com o amigo que não tem nenhuma. */
function darGalinhas(mundo, casa, gente, porCasa) {
  const dono = donoDe(gente);
  if (!dono) return;
  for (const outra of casasProntas(mundo)) {
    const la = porCasa.get(outra.id);
    if (outra === casa || outra.galinhas || !la) continue;
    const amigo = la.find((q) => q.idade >= 16 && sentimento(dono, q) >= 30);
    const quer = amigo && falta(mundo, outra, la);
    if (!quer || quer.vontade < 35) continue;
    casa.galinhas -= 2;
    Object.assign(outra, { galinhas: 2, trato: 0.7 });
    agradecer(mundo, amigo, dono, { fez: 'me deu duas galinhas', feito: `deu duas galinhas a ${amigo.nome}`, valor: 5 });
    anotarDecisao(mundo, dono, `Deu duas galinhas a ${amigo.nome}`, `${quer.porque.replace(/^a /, 'na casa de lá, a ')}`);
    registrar(mundo, 'quintal', `${nomeCompleto(dono)} deu duas galinhas a ${nomeCompleto(amigo)}.`, { pessoas: [dono.id, amigo.id], dados: { deu: true } });
    return;
  }
}

/** O mercador traz galinhas; compra quem mais sente falta e tem com que pagar. */
export function comprarGalinhas(mundo) {
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  const querem = casasProntas(mundo).filter((c) => !c.galinhas && porCasa.has(c.id))
    .map((casa) => ({ casa, gente: porCasa.get(casa.id), ...falta(mundo, casa, porCasa.get(casa.id)) }))
    .filter((q) => q.dono && q.vontade > 38).toSorted((a, b) => b.vontade - a.vontade || a.casa.id - b.casa.id);
  let restam = 3;
  for (const { casa, gente, dono, porque } of querem) {
    if (!restam) break;
    if (casa.despensa > PRECO_DAS_GALINHAS + consumoDaCasa(gente) * 20) casa.despensa -= PRECO_DAS_GALINHAS;
    else if (casa.lenha > LENHA_POR_GALINHAS + 5) casa.lenha -= LENHA_POR_GALINHAS;
    else continue;
    restam--;
    Object.assign(casa, { galinhas: 3, trato: 0.7 });
    anotarDecisao(mundo, dono, 'Comprou três galinhas do mercador', porque);
    const extras = { pessoas: [dono.id], lugar: { x: casa.x, y: casa.y }, dados: { comprou: true, porque } };
    if (!mundo.marcos.some((m) => m.tipo === 'primeira_galinha')) primeiraVez(mundo, 'primeira_galinha', `${nomeCompleto(dono)} comprou do mercador as primeiras galinhas da vila.`, extras);
    else registrar(mundo, 'quintal', `${nomeCompleto(dono)} comprou três galinhas do mercador.`, extras);
  }
}

/** O serviço que o quintal pede hoje nesta casa, ou null. */
export function servicoDoQuintal(mundo, casa) {
  const vez = (mundo.diaTotal + casa.id) % 6;
  if (casa.horta && vez === 0 && mundo.dia >= HORTA.abre && mundo.dia <= HORTA.fecha) return 'cuidar_da_horta';
  if (casa.galinhas && vez === 3) return 'cuidar_das_galinhas';
  return null;
}

export function servirNoQuintal(casa, atividade) {
  if (atividade === 'cuidar_da_horta' && casa.horta) casa.horta.cuidado = Math.min(1, casa.horta.cuidado + 0.3);
  if (atividade === 'cuidar_das_galinhas') casa.trato = Math.min(1, (casa.trato ?? 0) + 0.35);
}

/** O que os quintais deram hoje, direto para a despensa da casa. */
export function colherQuintais(mundo) {
  const { dia, estacao } = mundo;
  const fase = dia < HORTA.brota || dia >= HORTA.acaba ? 0 : dia < HORTA.cresce ? 1 : dia < HORTA.da ? 2 : 3;
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  for (const casa of mundo.construcoes) {
    if (casa.tipo !== 'casa' || (!casa.horta && !casa.galinhas)) continue;
    const gente = casa.estado === 'pronta' ? porCasa.get(casa.id) : null;
    if (!gente) { // sem ninguém, o mato toma a horta e os vizinhos levam as galinhas
      delete casa.horta;
      casa.galinhas = 0;
      continue;
    }
    if (casa.horta) {
      casa.horta.fase = fase;
      casa.horta.cuidado = Math.max(0.1, casa.horta.cuidado - (fase ? 0.04 : 0));
      if (fase === 3) {
        const deu = RACOES_DA_HORTA * casa.horta.cuidado * (0.6 + mundo.clima * 0.4);
        casa.despensa += deu;
        anotarFonte(mundo, 'horta', deu);
      }
    }
    if (casa.galinhas) {
      casa.trato = Math.max(0.15, (casa.trato ?? 0) - 0.05);
      const deu = Math.min(casa.galinhas, MAXIMO_GALINHAS) * OVOS[estacao] * casa.trato;
      casa.despensa += deu;
      anotarFonte(mundo, 'ovos', deu);
      // Com o pote vazio, a galinha vai para a panela.
      if (casa.despensa < consumoDaCasa(gente) && mundo.recursos.comida < mundo.pessoas.length) {
        casa.galinhas--;
        casa.despensa += CARNE_DE_GALINHA;
        anotarFonte(mundo, 'carne', CARNE_DE_GALINHA);
      }
    }
  }
}

// --- O defumadouro --------------------------------------------------------

const frescos = ({ mantimentos }) => mantimentos.peixe + mantimentos.carne;

/** Vale a pena acender o fogo? Só com peixe ou carne de sobra e gancho livre. */
const temOQueDefumar = (mundo) => mundo.recursos.comida > consumoDiario(mundo) * DIAS_PARA_ABRIR && frescos(mundo) > 60 &&
  mundo.recursos.defumado < consumoDiario(mundo) * DIAS_DE_DEFUMADO && mundo.recursos.madeira > 10;

/** De manhã: quem pesca e quem caça se revezam no fogo. */
export function escalarDefumadouro(mundo) {
  const [casa] = prontas(mundo, 'defumadouro');
  if (!casa || !temOQueDefumar(mundo)) return;
  const quem = mundo.pessoas.filter((p) => p.rotina && !p.isolado && ['pescar', 'cacar'].includes(p.rotina.atividade)).toSorted((a, b) => a.id - b.id);
  if (!quem.length) return;
  const quantos = Math.min(quem.length, 1 + Math.floor(mundo.pessoas.length / 100));
  const vez = Math.floor(mundo.diaTotal / 4) * quantos;
  for (let i = 0; i < quantos; i++) quem[(vez + i) % quem.length].rotina = { atividade: 'defumar', ...porta(mundo, casa) };
}

export function defumar(mundo) {
  const { recursos, mantimentos } = mundo;
  for (const p of mundo.pessoas) {
    if (p.atividade !== 'defumar') continue;
    const feito = Math.max(0, Math.min(DEFUMA_POR_DIA * produtividade(p), frescos(mundo), recursos.comida, recursos.madeira / LENHA_POR_DEFUMADO));
    const doPeixe = Math.min(mantimentos.peixe, feito);
    mantimentos.peixe -= doPeixe;
    mantimentos.carne = Math.max(0, mantimentos.carne - (feito - doPeixe));
    mantimentos.defumado += feito;
    recursos.comida -= feito;
    recursos.defumado += feito;
    recursos.madeira -= feito * LENHA_POR_DEFUMADO;
  }
  // O depósito está no fim: é para isso que se guardou.
  const consumo = consumoDiario(mundo);
  if (recursos.defumado > 0 && recursos.comida < consumo * DIAS_PARA_ABRIR) {
    const desce = Math.min(recursos.defumado, consumo * 4);
    recursos.defumado -= desce;
    recursos.comida += desce;
  }
}

/** Quanto a vila sente falta de um defumadouro, de 0 a 100. */
export function vontadeDeDefumar(mundo) {
  const antes = mundo.fontesPassadas;
  if (!antes || mundo.pessoas.length < 20) return 0;
  const fresco = (antes.pesca + antes.caca + antes.carne) / Math.max(1, consumoDiario(mundo) * 360);
  return Math.min(1, fresco * 2) * (38 + Math.max(0, 1 - folga(mundo)) * 25 + (mundo.recursos.sal > 0 ? 0 : 10));
}
