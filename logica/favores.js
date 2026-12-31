// Pedir, dar, negar, dever. Cada resposta tem um motivo e deixa marca: em quem pediu, em
// quem respondeu, nos filhos dos dois e no que a vila passa a dizer de cada um.
import { chance, inteiro, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { consumoDaCasa } from './despensa.js';
import { buscarConstrucao, buscarPessoa, nomeCompleto, novoId, registrar } from './estado.js';
import { licao } from './memoria.js';
import { lembrar, mudarLaco, sentimento } from './mente.js';
import { abalar } from './mudanca.js';
import { peso } from './tracos.js';
import { naoPagou, ouviuNao, recebeuAjuda } from './afetos.js';
import { quanto } from './sentimentos.js';

const ANOS_NA_BOCA = 12; // depois disso ninguém mais comenta
const ESFRIA_POR_ANO = 0.82;
const PRAZO = DIAS_POR_ANO; // para pagar o que se levou fiado
const ANOS_ATE_CALOTE = 3;
const LENHA_VALE = 8; // rações por m³
const MAXIMO_DECISOES = 10;

const g = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);

// --- O porquê ------------------------------------------------------------

export function anotarDecisao(mundo, p, texto, porque) {
  p.decisoes.push({ ano: mundo.ano, dia: mundo.dia, texto, porque });
  if (p.decisoes.length > MAXIMO_DECISOES) p.decisoes.shift();
}

// --- Reputação -----------------------------------------------------------

/** Um feito que se comenta. `valor` bom ou mau; a notícia corre a vila aos poucos. */
export function anotarFeito(mundo, quem, valor, texto, paraId = null, ate = null) {
  if (!quem?.vivo || quem.idade < 10) return;
  mundo.feitos.push({ id: novoId(mundo), quemId: quem.id, paraId, ano: mundo.ano, valor, alcance: 0.15, texto, ...(ate ? { ate } : {}) });
}

/** Uma vez por mês: a notícia corre de boca em boca, e a fama de cada um se refaz. */
export function correrABoca(mundo) {
  const novoAno = mundo.dia === 0;
  mundo.feitos = mundo.feitos.filter((f) => !f.ate || mundo.diaTotal < f.ate); // o que só se comenta por um tempo
  for (const f of mundo.feitos) {
    f.alcance = Math.round((f.alcance + (1 - f.alcance) * 0.3) * 100) / 100;
    if (novoAno) f.valor = Math.round(f.valor * ESFRIA_POR_ANO * 10) / 10;
  }
  if (novoAno) {
    mundo.feitos = mundo.feitos.filter((f) => mundo.ano - f.ano <= ANOS_NA_BOCA && Math.abs(f.valor) >= 1 && buscarPessoa(mundo, f.quemId)?.vivo);
  }
  const fama = new Map();
  for (const f of mundo.feitos) fama.set(f.quemId, (fama.get(f.quemId) ?? 0) + f.valor * f.alcance);
  for (const p of mundo.pessoas) p.fama = Math.round(100 * Math.tanh((fama.get(p.id) ?? 0) / 70));
}

const NIVEIS = [[-25, ['malfalada', 'malfalado']], [-7, ['vista com desconfiança', 'visto com desconfiança']], [8, null], [26, ['bem-vista', 'bem-visto']], [101, ['muito respeitada', 'muito respeitado']]];

export function reputacao(mundo, p) {
  const nivel = NIVEIS.find(([ate]) => p.fama < ate)[1];
  return {
    valor: p.fama, texto: nivel ? g(p, ...nivel) : 'pouco se comenta',
    motivos: mundo.feitos.filter((f) => f.quemId === p.id).toSorted((a, b) => Math.abs(b.valor * b.alcance) - Math.abs(a.valor * a.alcance))
      .slice(0, 4).map((f) => ({ ano: f.ano, texto: f.texto, bom: f.valor > 0 })),
  };
}

// --- Dar ou negar --------------------------------------------------------

const ehParente = (a, b) => a.casaId === b.casaId || [a.paiId, a.maeId, a.conjugeId].includes(b.id) || [b.paiId, b.maeId].includes(a.id) || (a.maeId != null && a.maeId === b.maeId);

const PARENTE = [['conjugeId', (q) => g(q, 'a mulher', 'o marido')], ['paiId', () => 'o pai'], ['maeId', () => 'a mãe']];

/** A briga de quem pede com alguém da família de quem ouve: o parente, ou null. */
function brigaComOsMeus(mundo, dono, quem) {
  for (const rixa of mundo.rixas) {
    if (rixa.estado !== 'aberta' || ![rixa.a, rixa.b].includes(quem.id)) continue;
    const outro = buscarPessoa(mundo, rixa.a === quem.id ? rixa.b : rixa.a);
    if (!outro || outro === dono) continue;
    const ligacao = PARENTE.find(([campo]) => dono[campo] === outro.id);
    if (ligacao) return `${ligacao[1](outro)} ${g(dono, 'dela', 'dele')}`;
    if ([outro.paiId, outro.maeId].includes(dono.id)) return `${g(outro, 'a filha', 'o filho')} ${g(dono, 'dela', 'dele')}`;
  }
  return null;
}

/**
 * dono responde a quem pediu. aperto: 0..1, o quanto o que se pede faz falta a quem dá.
 * Devolve { sim, porque }: o motivo que mais pesou na resposta.
 */
export function decidir(mundo, dono, quem, { aperto = 0, risco = 0, paga = false, jaDeve = false } = {}) {
  const razoes = [];
  const pesar = (valor, bom, mau) => { if (valor) razoes.push([valor, valor > 0 ? bom : mau]); };
  const nomeado = quem.nome;
  if (ehParente(dono, quem)) pesar(35, 'são da mesma família');
  pesar(sentimento(dono, quem) * 0.45, `gosta de ${nomeado}`, `não se dá com ${nomeado}`);
  if (mundo.rixas.some((r) => r.estado === 'aberta' && [r.a, r.b].includes(dono.id) && [r.a, r.b].includes(quem.id))) pesar(-40, '', `os dois estão brigados`);
  const ferido = brigaComOsMeus(mundo, dono, quem);
  if (ferido) pesar(-30, '', `${nomeado} brigou com ${ferido}`);
  // O que um fez ao outro, ou à família do outro, não se esquece.
  for (const f of mundo.feitos) {
    if (f.quemId !== quem.id || f.paraId == null) continue;
    const alvo = buscarPessoa(mundo, f.paraId);
    if (!alvo || !(alvo === dono || ehParente(alvo, dono))) continue;
    const aQuem = alvo === dono ? g(dono, 'a', 'o') : null;
    pesar(f.valor * 3, aQuem ? `${nomeado} já ${aQuem} ajudou, no ano ${f.ano}` : `${nomeado} ajudou ${alvo.nome}, no ano ${f.ano}`,
      aQuem ? `${nomeado} já lhe faltou uma vez, no ano ${f.ano}` : `${nomeado} faltou com ${alvo.nome}, no ano ${f.ano}`);
  }
  pesar(quanto(dono, 'gratidao', quem.id) * 0.35, `ainda é grat${g(dono, 'a', 'o')} a ${nomeado}`);
  pesar(quanto(dono, 'culpa', quem.id) * 0.3, `sente que deve algo a ${nomeado}`);
  pesar(-quanto(dono, 'raiva', quem.id) * 0.4, '', `ainda está com raiva de ${nomeado}`);
  pesar(-Math.max(quanto(dono, 'inveja', quem.id), quanto(dono, 'ciume', quem.id)) * 0.3, '', `não engole o que ${nomeado} tem`);
  pesar(quanto(dono, 'alegria') * 0.1, 'estava de coração leve');
  pesar(quem.fama * 0.35, `falam bem de ${nomeado} na vila`, `falam mal de ${nomeado} na vila`);
  const deve = mundo.dividas.find((d) => d.deId === quem.id && mundo.diaTotal > d.vence);
  if (jaDeve) pesar(-18, '', `${nomeado} já lhe devia`);
  if (deve && !paga) pesar(-35, '', `${nomeado} ainda deve a ${buscarPessoa(mundo, deve.paraId)?.nome ?? 'um vizinho'}`);
  pesar((dono.tracos.empatia - 50) * 0.55, 'não consegue ver alguém precisar', 'pensa primeiro em si');
  pesar(-aperto * 42, '', 'também tinha pouco em casa');
  pesar(-risco * 30 - risco * licao(dono, 'doenca') * 0.6, '', 'teve medo de pegar a doença');
  if (dono.sonho.tipo === 'despensa_farta' && dono.sonho.realizadoNoAno == null && !risco) pesar(-14, '', 'está juntando para encher a despensa');
  if (paga) pesar(45, 'a troca era boa para os dois');
  const total = 14 + razoes.reduce((s, [v]) => s + v, 0) + (sortear(mundo) - 0.5) * 20;
  const sim = total >= 0;
  const forte = razoes.filter(([v, texto]) => (sim ? v > 0 : v < 0) && texto).toSorted((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0];
  return { sim, porque: forte?.[1] ?? (sim ? 'é o que se faz entre vizinhos' : 'não estava num bom dia') };
}

/** Quem ouviu um sim lembra; a vila também. */
export function agradecer(mundo, quem, dono, { fez, feito, valor = 6 }) {
  mudarLaco(quem, dono, 12);
  mudarLaco(dono, quem, 4);
  dono.humor = Math.min(100, dono.humor + 2);
  lembrar(mundo, quem, `${dono.nome} ${fez}.`, 7, { comId: dono.id });
  recebeuAjuda(mundo, quem, dono);
  anotarFeito(mundo, dono, valor, feito, quem.id);
  if (chance(mundo, 0.3)) abalar(mundo, quem, 'empatia', 3, `receber ajuda de ${dono.nome}`);
}

/** Quem ouviu um não guarda mágoa, conta em casa, e às vezes perde um amigo. */
export function magoar(mundo, quem, dono, { pediu, porque, grave = false }) {
  const antes = sentimento(quem, dono);
  mudarLaco(quem, dono, -inteiro(mundo, 8, 14) * (grave ? 1.6 : 1) * (2 - peso(quem, 'empatia', 0.4)));
  lembrar(mundo, quem, `Pedi ${pediu} a ${dono.nome} e ouvi não.`, grave ? -9 : -5, { comId: dono.id });
  ouviuNao(mundo, quem, dono, grave);
  anotarFeito(mundo, dono, grave ? -8 : -4, `negou ${pediu} a ${quem.nome}`, quem.id);
  for (const filho of mundo.pessoas) {
    if (filho.idade >= 7 && filho.casaId === quem.casaId && [filho.paiId, filho.maeId].includes(quem.id) && !ehParente(filho, dono)) mudarLaco(filho, dono, -5);
  }
  if (antes < 30 || (sentimento(quem, dono) >= 30 && !grave)) return;
  // De um amigo, dói mais, e muda a pessoa.
  if (chance(mundo, 0.4)) abalar(mundo, quem, 'sociavel', -4, `ouvir um não de ${dono.nome}`);
  registrar(mundo, 'negativa', `${nomeCompleto(quem)} pediu ${pediu} a ${nomeCompleto(dono)}, e ouviu não: ${porque}.${sentimento(quem, dono) < 30 ? ' Já não são amigos como antes.' : ''}`, { pessoas: [quem.id, dono.id], dados: { pediu, porque } });
}

/** O dono responde ao pedido, e tudo o que vem disso acontece. Devolve se foi sim. */
export function responder(mundo, quem, dono, { pediu, deu, aperto, risco, paga, grave, valor }) {
  const { sim, porque } = decidir(mundo, dono, quem, { aperto, risco, paga });
  if (sim) {
    if (!paga) {
      anotarDecisao(mundo, dono, deu, porque);
      agradecer(mundo, quem, dono, { fez: pediu.fez, feito: pediu.feito, valor });
    }
  } else {
    anotarDecisao(mundo, dono, `Negou ${pediu.nome} a ${quem.nome}`, porque);
    magoar(mundo, quem, dono, { pediu: pediu.nome, porque, grave });
  }
  return sim;
}

// --- Dívida --------------------------------------------------------------

const dividaEntre = (mundo, quem, dono) => mundo.dividas.find((d) => d.deId === quem.id && d.paraId === dono.id);

/** Pedir para levar hoje e pagar depois. Devolve se o dono aceitou; a dívida só nasce na entrega. */
export function pedirFiado(mundo, quem, dono, { coisa, aperto = 0, grave = false }) {
  const jaDeve = dividaEntre(mundo, quem, dono);
  const { sim, porque } = decidir(mundo, dono, quem, { aperto, jaDeve: Boolean(jaDeve) });
  if (!sim) {
    anotarDecisao(mundo, dono, `Não quis fiar ${coisa} a ${quem.nome}`, porque);
    magoar(mundo, quem, dono, { pediu: `${coisa} ${coisa === 'pão' ? 'fiado' : 'fiada'}`, porque, grave });
    return false;
  }
  anotarDecisao(mundo, dono, `Fiou ${coisa} a ${quem.nome}`, porque);
  mudarLaco(quem, dono, 5);
  return true;
}

/** Deve-se o que de fato se levou. */
export function endividar(mundo, quem, dono, { coisa, valor }) {
  if (valor <= 0) return;
  const jaDeve = dividaEntre(mundo, quem, dono);
  if (jaDeve) {
    jaDeve.valor += valor;
    if (!jaDeve.coisas.includes(coisa)) jaDeve.coisas.push(coisa);
  } else {
    mundo.dividas.push({ id: novoId(mundo), deId: quem.id, paraId: dono.id, valor, coisas: [coisa], desde: mundo.diaTotal, vence: mundo.diaTotal + PRAZO, cobrou: false });
  }
}

const casaDe = (mundo, p) => buscarConstrucao(mundo, p?.casaId);

/** O herdeiro de uma dívida: o par, ou o filho mais velho que ainda vive na vila. */
function quemFica(mundo, id) {
  const p = buscarPessoa(mundo, id);
  if (p?.vivo) return p;
  return mundo.pessoas.find((q) => q.id === p?.conjugeId) ??
    mundo.pessoas.filter((q) => q.idade >= 15 && [q.paiId, q.maeId].includes(id)).toSorted((a, b) => a.nascimento - b.nascimento)[0] ?? null;
}

/** Uma vez por mês: quem deve paga, enrola ou é perdoado. */
export function acertarDividas(mundo) {
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  mundo.dividas = mundo.dividas.filter((d) => {
    const [deve, credor] = [quemFica(mundo, d.deId), quemFica(mundo, d.paraId)];
    if (!deve || !credor || deve.casaId === credor.casaId) return false;
    [d.deId, d.paraId] = [deve.id, credor.id];
    const [de, para] = [casaDe(mundo, deve), casaDe(mundo, credor)];
    if (!de || !para) return true;
    const consumo = consumoDaCasa(porCasa.get(deve.casaId));
    const atraso = mundo.diaTotal - d.vence;
    const emComida = de.despensa > d.valor + consumo * 8;
    const emLenha = !emComida && de.lenha > 5 + d.valor / LENHA_VALE;
    const pode = emComida || emLenha;
    const correto = peso(deve, 'diligente', 0.5) * peso(deve, 'empatia', 0.4);
    if (pode && chance(mundo, (atraso > 0 ? 0.12 : 0.3) * correto * correto)) {
      const [cofre, quanto] = emComida ? ['despensa', d.valor] : ['lenha', d.valor / LENHA_VALE];
      de[cofre] -= quanto;
      para[cofre] += quanto;
      mudarLaco(credor, deve, atraso > 0 ? 3 : 8);
      if (atraso <= 0) anotarFeito(mundo, deve, 3, `pagou em dia o que devia a ${credor.nome}`, credor.id);
      anotarDecisao(mundo, deve, `Pagou o que devia a ${credor.nome}`, atraso > 0 ? 'a cobrança já pesava' : 'palavra dada se cumpre');
      return false;
    }
    if (atraso > 0 && !d.cobrou) {
      if (!pode && chance(mundo, 0.35 * peso(credor, 'empatia'))) {
        anotarDecisao(mundo, credor, `Perdoou a dívida de ${deve.nome}`, 'viu que a casa não tinha como pagar');
        agradecer(mundo, deve, credor, { fez: 'me perdoou uma dívida', feito: `perdoou a dívida de ${deve.nome}`, valor: 9 });
        registrar(mundo, 'divida', `${nomeCompleto(credor)} perdoou a dívida de ${nomeCompleto(deve)}, que não tinha como pagar.`, { pessoas: [credor.id, deve.id], dados: { perdoou: true } });
        return false;
      }
      d.cobrou = true;
      mudarLaco(credor, deve, -14);
      mudarLaco(deve, credor, -5);
      lembrar(mundo, credor, `${deve.nome} me deve e não paga.`, -5, { comId: deve.id });
      anotarFeito(mundo, deve, -7, `não pagou no prazo o que devia a ${credor.nome}`, credor.id);
      naoPagou(mundo, deve, credor);
      anotarDecisao(mundo, deve, `Não pagou a ${credor.nome}`, pode ? 'achou que dava para esperar' : 'a despensa não deixou');
    }
    if (atraso <= ANOS_ATE_CALOTE * DIAS_POR_ANO) return true;
    anotarFeito(mundo, deve, -12, `nunca pagou o que devia a ${credor.nome}`, credor.id);
    mudarLaco(credor, deve, -20);
    registrar(mundo, 'divida', `${nomeCompleto(credor)} desistiu de cobrar ${nomeCompleto(deve)}. A vila inteira sabe quem não pagou.`, { pessoas: [credor.id, deve.id], dados: { perdoou: false } });
    return false;
  });
}

export const dividasDe = (mundo, id) => mundo.dividas.filter((d) => d.deId === id || d.paraId === id).map((d) => ({
  comId: d.deId === id ? d.paraId : d.deId, texto: d.deId === id ? `Deve ${d.coisas.join(' e ')} a` : `Tem a receber ${d.coisas.join(' e ')} de`, deve: d.deId === id, coisas: d.coisas.join(' e '), valor: Math.round(d.valor),
  desdeAno: Math.floor(d.desde / DIAS_POR_ANO) + 1, atrasada: mundo.diaTotal > d.vence,
}));
