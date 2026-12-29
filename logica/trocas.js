// Vizinho que bate na porta de vizinho. Quando falta algo em casa, alguém vai procurar
// quem tem de sobra: troca por comida ou lenha, leva fiado, ou volta de mãos vazias.
import { chance } from './aleatorio.js';
import { consumoDaCasa } from './despensa.js';
import { contato, doencaGrave } from './doencas.js';
import { buscarConstrucao, buscarPessoa, casasProntas } from './estado.js';
import { anotarDecisao, decidir, endividar, pedirFiado, responder } from './favores.js';
import { mudarLaco, sentimento } from './mente.js';
import { porta } from './passagem.js';
import { ROUPA_GASTA } from './tecelagem.js';

const DIAS_DE_VISITA = 5;
const DIAS_CUIDANDO = 6;
const PRECO_DA_LENHA = 8; // rações por m³
const PRECO_DA_ROUPA = 24;
const POUCA_COMIDA = 25; // dias; com isto já se propõe uma troca
const COMIDA_NO_FIM = 6; // dias; abaixo do socorro do depósito, sinal de que ele também está vazio
const POUCA_LENHA = 3.5; // m³, com o inverno perto
const LENHA_POR_VEZ = 4;

const adulto = (p) => p.idade >= 15 && p.idade <= 78 && !p.doenca && !p.isolado && !p.missao && !p.briga;

/** O que falta nesta casa, se der para achar com um vizinho: { coisa, quanto, vale, quem }. */
function falta(mundo, casa, gente) {
  const consumo = consumoDaCasa(gente);
  const frio = mundo.dia >= 210;
  const fome = casa.despensa < consumo * COMIDA_NO_FIM;
  const trocaLenha = casa.despensa < consumo * POUCA_COMIDA && casa.lenha > 7 + (consumo * 12) / PRECO_DA_LENHA;
  if (fome || trocaLenha) return { coisa: 'comida', quanto: consumo * 12, vale: consumo * 12, grave: fome };
  if (frio && casa.lenha < POUCA_LENHA) return { coisa: 'lenha', quanto: LENHA_POR_VEZ, vale: LENHA_POR_VEZ * PRECO_DA_LENHA, grave: mundo.estacao === 'inverno' };
  if (mundo.recursos.roupas >= 1) {
    const nu = gente.filter((p) => p.idade >= 2 && p.roupa <= ROUPA_GASTA).toSorted((a, b) => a.roupa - b.roupa || a.id - b.id)[0];
    if (nu) return { coisa: 'roupa', quanto: 1, vale: PRECO_DA_ROUPA, paraId: nu.id };
  }
  return null;
}

/** De quem se pode conseguir: { dono, aperto }, do vizinho em quem mais se confia ao menos. */
function quemTem(mundo, porCasa, casa, p, { coisa, quanto }) {
  if (coisa === 'roupa') {
    const dono = mundo.pessoas.find((q) => q.profissao === 'tecelao');
    return dono && !dono.isolado ? { dono, aperto: 0 } : null;
  }
  let melhor = null;
  let maior = -Infinity;
  for (const outra of casasProntas(mundo)) {
    const gente = porCasa.get(outra.id);
    if (outra === casa || !gente) continue;
    const consumo = consumoDaCasa(gente);
    const sobra = coisa === 'comida' ? outra.despensa - quanto - consumo * 60 : outra.lenha - quanto - 3;
    if (sobra < 0) continue;
    const dono = gente.filter((q) => q.idade >= 18 && !q.isolado).toSorted((a, b) => sentimento(p, b) - sentimento(p, a) || a.id - b.id)[0];
    if (!dono) continue;
    const nota = sentimento(p, dono) + dono.fama * 0.2 - Math.hypot(outra.x - casa.x, outra.y - casa.y);
    if (nota > maior) [maior, melhor] = [nota, { dono, aperto: Math.max(0, 1 - sobra / (coisa === 'comida' ? consumo * 80 : 8)) }];
  }
  return melhor;
}

const NOMES = { comida: 'comida', lenha: 'lenha', roupa: 'uma roupa de lã' };
const casaDe = (mundo, p) => buscarConstrucao(mundo, p?.casaId);

/** De poucos em poucos dias, cada casa olha o que falta e manda alguém. */
export function baterNaPorta(mundo) {
  if (mundo.dia % 5 !== 3 || mundo.pessoas.length < 6) return;
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  for (const casa of casasProntas(mundo)) {
    const gente = porCasa.get(casa.id);
    if (!gente || gente.some((p) => p.missao) || mundo.diaTotal < (casa.voltaAPedir ?? 0)) continue;
    const quem = gente.filter(adulto).toSorted((a, b) => b.tracos.sociavel - a.tracos.sociavel || a.id - b.id)[0];
    const pedido = quem && falta(mundo, casa, gente);
    if (!pedido) continue;
    const achado = quemTem(mundo, porCasa, casa, quem, pedido);
    if (!achado) continue;
    const { dono, aperto } = achado;
    casa.voltaAPedir = mundo.diaTotal + 60;
    const { coisa, quanto, vale, grave, paraId } = pedido;
    const trato = { coisa, quanto, vale, paraId, donoId: dono.id };
    let aceito;
    if (dono.casaId === casa.id) [aceito, trato.paga] = [true, 'em casa'];
    else {
      const consumo = consumoDaCasa(gente);
      if (coisa !== 'comida' && casa.despensa > vale + consumo * 12) trato.paga = 'comida';
      else if (coisa !== 'lenha' && casa.lenha > 6 + vale / PRECO_DA_LENHA) trato.paga = 'lenha';
      if (!trato.paga && !(coisa === 'comida' ? grave : true)) continue;
      if (trato.paga) {
        const { sim, porque } = decidir(mundo, dono, quem, { aperto, paga: true });
        aceito = sim;
        if (!sim) anotarDecisao(mundo, dono, `Não quis trocar com ${quem.nome}`, porque);
        mudarLaco(quem, dono, sim ? 3 : -6);
        if (sim) mudarLaco(dono, quem, 2);
      } else if (coisa === 'comida' && grave && chance(mundo, 0.5)) {
        // Com fome em casa não se fala em pagar.
        trato.paga = 'favor';
        aceito = responder(mundo, quem, dono, { pediu: { nome: 'comida', fez: 'me deu comida quando faltou', feito: `deu comida a ${quem.nome}` }, deu: `Deu comida a ${quem.nome}`, aperto, grave, valor: 10 });
      } else {
        trato.paga = 'fiado';
        aceito = pedirFiado(mundo, quem, dono, { coisa: NOMES[coisa], aperto, grave });
      }
    }
    if (!aceito) casa.voltaAPedir += 60; // depois de um não, leva tempo até pedir de novo
    const la = casaDe(mundo, dono);
    quem.missao = {
      atividade: trato.paga && trato.paga !== 'favor' && trato.paga !== 'fiado' && aceito ? 'trocar' : 'pedir_ajuda',
      ...porta(mundo, la), comQuem: dono.id, ate: mundo.diaTotal + DIAS_DE_VISITA, trato: aceito ? trato : null,
      ...(aceito ? { carga: coisa === 'lenha' ? 'madeira' : coisa, entrega: porta(mundo, casa) } : {}),
      porque: { comida: 'a despensa está baixa', lenha: 'a lenha de casa está no fim', roupa: 'alguém em casa só tem peles para vestir' }[coisa],
    };
  }
}

/** Doença grave em casa sem quem cuide: chama-se alguém de fora. Quem vai arrisca a própria saúde. */
export function chamarParaCuidar(mundo) {
  for (const doente of mundo.pessoas) {
    if (!doente.doenca || doente.doenca.chamou || doente.doenca.tratado || doente.idade < 6 || !doencaGrave(doente)) continue;
    doente.doenca.chamou = true;
    const emCasa = mundo.pessoas.some((p) => p !== doente && p.casaId === doente.casaId && p.idade >= 14 && !p.doenca);
    const casa = casaDe(mundo, doente);
    if (!casa || (emCasa && !chance(mundo, 0.35))) continue;
    const vizinho = mundo.pessoas.filter((p) => adulto(p) && p.casaId !== doente.casaId)
      .toSorted((a, b) => sentimento(doente, b) + b.fama * 0.3 - sentimento(doente, a) - a.fama * 0.3 || a.id - b.id)[0];
    if (!vizinho) continue;
    const vai = responder(mundo, doente, vizinho, {
      pediu: { nome: 'ajuda na doença', fez: 'cuidou de mim quando adoeci', feito: `cuidou de ${doente.nome} na doença` }, deu: `Foi cuidar de ${doente.nome}, com ${doente.doenca.nome}`, risco: 0.6, grave: true, valor: 9,
    });
    if (vai) {
      vizinho.missao = { atividade: 'cuidar_de_vizinho', ...porta(mundo, casa), comQuem: doente.id, ate: mundo.diaTotal + DIAS_CUIDANDO, cuidaDe: doente.id, porque: `${doente.nome} adoeceu e pediu ajuda` };
    }
  }
}

/** O que cada um foi fazer na casa do outro se completa quando volta. */
export function cumprirMissoes(mundo) {
  for (const p of mundo.pessoas) {
    const { missao } = p;
    if (!missao) continue;
    const outro = buscarPessoa(mundo, missao.comQuem);
    if (missao.cuidaDe != null && outro?.vivo && p.atividade === 'cuidar_de_vizinho') {
      contato(mundo, outro, p);
      if (outro.doenca) outro.doenca.amparo = 0.15; // caldo, água e companhia já ajudam; as ervas ainda podem vir
    }
    if (mundo.diaTotal < missao.ate && outro?.vivo) continue;
    if (missao.trato) entregar(mundo, p, missao.trato);
    p.missao = null;
  }
}

export function entregar(mundo, p, { coisa, quanto, vale, paraId, paga, donoId }) {
  const casa = casaDe(mundo, p);
  const la = casaDe(mundo, buscarPessoa(mundo, donoId));
  if (!casa || !la) return;
  let veio = 1; // do que se combinou, quanto de fato havia
  if (coisa === 'roupa') {
    const quemVeste = buscarPessoa(mundo, paraId);
    if (mundo.recursos.roupas < 1 || !quemVeste?.vivo) veio = 0;
    else {
      mundo.recursos.roupas--;
      quemVeste.roupa = 100;
    }
  } else {
    const cofre = coisa === 'comida' ? 'despensa' : 'lenha';
    const leva = Math.min(quanto, la[cofre]);
    la[cofre] -= leva;
    casa[cofre] += leva;
    veio = leva / quanto;
  }
  if (paga === 'fiado') endividar(mundo, p, buscarPessoa(mundo, donoId), { coisa: NOMES[coisa], valor: vale * veio });
  if (paga === 'comida' || paga === 'lenha') {
    const cofre = paga === 'comida' ? 'despensa' : 'lenha';
    const pago = Math.min(casa[cofre], (vale * veio) / (paga === 'lenha' ? PRECO_DA_LENHA : 1));
    casa[cofre] -= pago;
    la[cofre] += pago;
  }
}
