// Brigas com motivo, tamanho e consequência. Uma rixa começa numa discussão, pode
// crescer até virar luta, arrasta as famílias e só acaba quando alguém cede, quando
// o chefe intervém ou quando um dos dois se vai.
import { chance, inteiro, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { adoecer } from './doencas.js';
import { buscarConstrucao, buscarPessoa, nomeCompleto, novoId, registrar } from './estado.js';
import { lembrar, mudarLaco, sentimento } from './mente.js';
import { podeAndar, porta } from './passagem.js';
import { brigou, reconciliou } from './afetos.js';
import { quanto } from './sentimentos.js';
import { anotarFeito } from './favores.js';
import { abalar } from './mudanca.js';
import { influenciaDoChefe } from './tradicoes.js';
import { diferenca, peso } from './tracos.js';
import { horaDaVila } from './turno.js';

const DIAS_DE_CENA = 6; // quanto a cena dura à vista de todos, em dias do calendário
const DESGASTE = 0.02; // chance de um encontro comum virar discussão, entre duas pessoas medianas
const REENCONTRO = 1 / 220; // por dia: dois inimigos se cruzam na vila
const ESFRIA = 75; // dias até uma simples discussão ser esquecida
const ANOS_NA_MEMORIA = 10;
const ANOS_PARA_LUTAR = 14;
const COMPENSACAO = 60; // rações que o chefe manda entregar depois de uma luta

/** motivo -> como se diz, e quando pode ser esse. */
const MOTIVOS = {
  comida: { texto: 'por causa de comida', cabe: (m, a, b) => (a.fome + b.fome > 0.2 ? 4 : 0) },
  cerveja: { texto: 'depois de cerveja demais na festa', cabe: (m, a, b) => (m.festa && a.idade >= 15 && b.idade >= 15 ? 5 : 0) },
  trabalho: { texto: 'por causa do serviço', cabe: (m, a, b) => (a.profissao && a.profissao === b.profissao ? 2.5 : 0) },
  preguica: { texto: 'porque um achava que o outro não trabalhava', cabe: (m, a, b) => (a.profissao && b.profissao && Math.abs(a.tracos.diligente - b.tracos.diligente) > 40 ? 2.5 : 0) },
  crenca: { texto: 'por causa dos deuses', cabe: (m, a, b) => (Math.abs(a.tracos.devoto - b.tracos.devoto) > 45 && a.idade >= 13 && b.idade >= 13 ? 2 : 0) },
  ciume: { texto: 'por ciúme', cabe: (m, a, b) => (a.sexo === b.sexo && a.idade >= 15 && b.idade >= 15 && queridoDosDois(m, a, b) ? 2.5 : 0) },
  heranca: { texto: 'por causa da herança dos pais', cabe: (m, a, b) => (a.maeId != null && a.maeId === b.maeId && a.idade >= 15 && b.idade >= 15 && !buscarPessoa(m, a.paiId)?.vivo ? 4 : 0) },
  animais: { texto: 'por causa de uma ovelha perdida', cabe: (m, a, b) => ([a, b].some((p) => p.profissao === 'pastor') ? 2 : 0) },
  brinquedo: { texto: 'por causa de uma brincadeira', cabe: (m, a, b) => (a.idade < 13 && b.idade < 13 ? 20 : 0) },
  palavras: { texto: 'por palavras atravessadas', cabe: () => 1.5 },
  boato: { texto: 'por causa de um boato', cabe: (m, a, b) => (a.idade >= 13 && b.idade >= 13 ? 1 : 0) },
  familia: { texto: 'em defesa da família', cabe: () => 0 },
  magoa: { texto: 'por uma mágoa antiga', cabe: () => 0 },
};
export const textoDoMotivo = (motivo) => MOTIVOS[motivo].texto;
export const GRAVIDADES = { 1: 'discussão', 2: 'briga feia', 3: 'luta' };

const queridoDosDois = (mundo, a, b) => a.lacos.some((l) => l.valor >= 30 &&
  buscarPessoa(mundo, l.id)?.sexo !== a.sexo && b.lacos.some((o) => o.id === l.id && o.valor >= 30));

function motivoDe(mundo, a, b) {
  const pesos = Object.entries(MOTIVOS).map(([motivo, { cabe }]) => [motivo, cabe(mundo, a, b)]);
  let sorte = sortear(mundo) * pesos.reduce((s, [, n]) => s + n, 0);
  return pesos.find(([, n]) => (sorte -= n) < 0)?.[0] ?? 'palavras';
}

const rixaEntre = (mundo, a, b) => mundo.rixas.find((r) => r.estado === 'aberta' &&
  ((r.a === a.id && r.b === b.id) || (r.a === b.id && r.b === a.id)));

/** A pior rixa aberta de alguém: { rixa, com }, ou null. */
export function rixaAberta(mundo, id) {
  let pior = null;
  for (const rixa of mundo.rixas) {
    if (rixa.estado !== 'aberta' || (rixa.a !== id && rixa.b !== id)) continue;
    if (!pior || rixa.grau > pior.grau) pior = rixa;
  }
  return pior && { rixa: pior, com: buscarPessoa(mundo, pior.a === id ? pior.b : pior.a) };
}

/** As brigas de uma pessoa, da mais recente à mais antiga, para a ficha. */
export const brigasDe = (mundo, id) => mundo.rixas.filter((r) => r.a === id || r.b === id)
  .toSorted((x, y) => y.ultima - x.ultima)
  .map((r) => ({
    comId: r.a === id ? r.b : r.a, motivo: textoDoMotivo(r.motivo), gravidade: GRAVIDADES[r.grau],
    ano: Math.floor(r.desde / DIAS_POR_ANO) + 1, vezes: r.vezes, aberta: r.estado === 'aberta',
  }));

const luzDoDia = (mundo) => { const hora = horaDaVila(mundo); return hora >= 8 && hora < 18; };
const disponivel = (p) => p?.vivo && !p.doenca && !p.isolado && !p.briga;

/** Dois se encontram. Gênio forte, temperamentos opostos, fome e mágoa velha acendem o pavio. */
export function talvezBriguem(mundo, a, b) {
  if (a.idade < 6 || b.idade < 6 || !disponivel(a) || !disponivel(b)) return false;
  if (!mundo.festa && !luzDoDia(mundo)) return false;
  const laco = (sentimento(a, b) + sentimento(b, a)) / 2;
  const casados = a.conjugeId === b.id ? 0.5 : 1;
  const risco = DESGASTE * peso(a, 'genioso') * peso(b, 'genioso') * (0.35 + (diferenca(a, b) / 27) ** 2) *
    (laco < 0 ? 1 - laco / 30 : 1 - laco / 150) * (1 + (a.fome + b.fome) * 2) * (mundo.festa ? 1.6 : 1) *
    casados * (1 - influenciaDoChefe(mundo, 'sociavel') * 0.4) * Math.max(0.6, 1 - (a.fama + b.fama) / 200) *
    (1 + (quanto(a, 'raiva', b.id) + quanto(b, 'raiva', a.id)) / 90 + (quanto(a, 'ciume', b.id) + quanto(b, 'ciume', a.id)) / 120);
  if (!chance(mundo, risco)) return false;
  brigar(mundo, a, b);
  return true;
}

function grauDaBriga(mundo, a, b, rixa) {
  if (a.idade < ANOS_PARA_LUTAR || b.idade < ANOS_PARA_LUTAR) return 1;
  const laco = Math.min(sentimento(a, b), sentimento(b, a));
  const calor = Math.max(peso(a, 'genioso'), peso(b, 'genioso')) * (laco < -20 ? 1.6 : 1) * (rixa ? 1.5 : 1) * (mundo.festa ? 1.2 : 1);
  if (laco <= -25 && a.idade <= 60 && b.idade <= 60 && chance(mundo, 0.28 * calor)) return 3;
  return chance(mundo, 0.2 * calor) ? 2 : 1;
}

/** O lugar da cena: em frente à casa de um deles, cada um de um lado. */
function encenar(mundo, a, b, atividade, extras = {}) {
  const casa = buscarConstrucao(mundo, b.casaId);
  const onde = casa ? porta(mundo, casa) : { x: mundo.centro.x + 0.5, y: mundo.centro.y + 0.5 };
  const ate = mundo.diaTotal + DIAS_DE_CENA;
  [[a, b, -0.35], [b, a, 0.35]].forEach(([p, outro, lado]) => {
    const x = podeAndar(mundo, onde.x + lado, onde.y) ? onde.x + lado : onde.x;
    p.briga = { ate, comId: outro.id, atividade, x, y: onde.y, ferido: extras.ferido === p };
  });
}

const parentesDe = (mundo, p) => mundo.pessoas.filter((q) => q !== p && q.idade >= 14 &&
  (q.id === p.conjugeId || q.id === p.paiId || q.id === p.maeId || q.paiId === p.id || q.maeId === p.id || (q.maeId != null && q.maeId === p.maeId)));

export function brigar(mundo, a, b, { motivo, grau } = {}) {
  let rixa = rixaEntre(mundo, a, b);
  const tamanho = grau ?? grauDaBriga(mundo, a, b, rixa);
  if (rixa) {
    rixa.grau = Math.max(rixa.grau, tamanho);
    rixa.vezes++;
  } else {
    rixa = { id: novoId(mundo), a: a.id, b: b.id, motivo: motivo ?? motivoDe(mundo, a, b), grau: tamanho, desde: mundo.diaTotal, vezes: 1, estado: 'aberta', fim: null };
    mundo.rixas.push(rixa);
  }
  rixa.ultima = mundo.diaTotal;
  const estrago = [0, inteiro(mundo, 8, 15), inteiro(mundo, 20, 35), inteiro(mundo, 35, 50)][tamanho];
  mudarLaco(a, b, -estrago);
  mudarLaco(b, a, -estrago);
  const porque = textoDoMotivo(rixa.motivo);
  const pessoas = [a.id, b.id];
  let ferido = null;
  let venceu = null;
  if (tamanho === 1) {
    for (const [p, q] of [[a, b], [b, a]]) lembrar(mundo, p, `Discuti com ${q.nome} ${porque}.`, -4, { comId: q.id });
  } else if (tamanho === 2) {
    for (const [p, q] of [[a, b], [b, a]]) lembrar(mundo, p, `Briguei feio com ${q.nome} ${porque}. Não nos falamos mais.`, -10, { comId: q.id });
    for (const [p, q] of [[a, b], [b, a]]) anotarFeito(mundo, p, -2 * peso(p, 'genioso', 0.6), `brigou com ${q.nome} ${porque}`);
    registrar(mundo, 'briga', rixa.vezes > 1
      ? `${nomeCompleto(a)} e ${nomeCompleto(b)} voltaram a brigar. Começou ${porque} e não acaba.`
      : `${nomeCompleto(a)} e ${nomeCompleto(b)} brigaram ${porque} e não se falam mais.`, { pessoas, dados: { porque, vezes: rixa.vezes } });
  } else {
    // Quem tem mais vigor e coragem leva vantagem, mas ninguém tem certeza.
    const forca = (p) => p.vigor * peso(p, 'coragem', 0.4) * (0.6 + sortear(mundo) * 0.8);
    const [ganhou, perdeu] = forca(a) >= forca(b) ? [a, b] : [b, a];
    venceu = ganhou;
    ferido = chance(mundo, 0.75) ? perdeu : null;
    lembrar(mundo, venceu, `Lutei com ${perdeu.nome} ${porque} e levei a melhor.`, -6, { comId: perdeu.id });
    lembrar(mundo, perdeu, `Lutei com ${venceu.nome} ${porque} e fui ao chão.`, -14, { comId: venceu.id });
    registrar(mundo, 'briga', `${nomeCompleto(a)} e ${nomeCompleto(b)} se pegaram a socos ${porque}. ${ferido ? `${perdeu.nome} saiu ${perdeu.sexo === 'F' ? 'machucada' : 'machucado'}.` : 'Os vizinhos separaram os dois.'}`, { pessoas, dados: { luta: true, porque, vezes: rixa.vezes, ferido: ferido?.nome ?? null } });
    anotarFeito(mundo, venceu, -6, `bateu em ${perdeu.nome} ${porque}`, perdeu.id);
    anotarFeito(mundo, perdeu, -3, `foi às vias de fato com ${venceu.nome} ${porque}`);
    if (chance(mundo, 0.5)) abalar(mundo, perdeu, perdeu.tracos.genioso > 60 ? 'genioso' : 'coragem', perdeu.tracos.genioso > 60 ? 5 : -6, `apanhar de ${venceu.nome}`);
    // As famílias tomam partido.
    for (const [p, q] of [[a, b], [b, a]]) {
      const daFamilia = new Set(parentesDe(mundo, q).map((x) => x.id));
      for (const parente of parentesDe(mundo, p)) {
        if (parente.id === q.id || daFamilia.has(parente.id)) continue;
        mudarLaco(parente, q, -Math.round(12 * (2 - peso(parente, 'empatia', 0.5))));
        if (parente.tracos.genioso >= 70 && disponivel(parente) && !rixaEntre(mundo, parente, q) && chance(mundo, 0.15)) {
          mundo.rixas.push({ id: novoId(mundo), a: parente.id, b: q.id, motivo: 'familia', grau: 1, desde: mundo.diaTotal, ultima: mundo.diaTotal, vezes: 1, estado: 'aberta', fim: null });
        }
      }
    }
  }
  brigou(mundo, a, b, tamanho, { ciume: rixa.motivo === 'ciume', venceu });
  encenar(mundo, a, b, tamanho === 3 ? 'brigar' : 'discutir', { ferido });
  return rixa;
}

function fechar(mundo, rixa) {
  rixa.estado = 'resolvida';
  rixa.fim = mundo.diaTotal;
}

export function fazerAsPazes(mundo, rixa, a, b, chefe = null) {
  fechar(mundo, rixa);
  const ganho = inteiro(mundo, 25, 40);
  for (const [p, q] of [[a, b], [b, a]]) {
    // Perdoar tira o pior da mágoa; não faz dos dois melhores amigos.
    mudarLaco(p, q, Math.max(ganho, -10 - sentimento(p, q)));
    if (rixa.grau > 1 || chefe) lembrar(mundo, p, `Fiz as pazes com ${q.nome}.`, 8, { comId: q.id });
    if (p.desejo?.tipo === 'fazer_pazes') p.desejo = null;
    if (rixa.grau > 1) {
      anotarFeito(mundo, p, 4, `fez as pazes com ${q.nome}`);
      if (chance(mundo, 0.35)) abalar(mundo, p, 'genioso', -4, `fazer as pazes com ${q.nome}`);
    }
  }
  reconciliou(mundo, a, b);
  encenar(mundo, a, b, 'fazer_as_pazes');
  if (rixa.grau === 1) return;
  const pessoas = [a.id, b.id];
  if (!chefe) {
    registrar(mundo, 'pazes', `${nomeCompleto(a)} e ${nomeCompleto(b)} fizeram as pazes.`, { pessoas, dados: { sozinhos: true } });
    return;
  }
  const [da, recebe] = a.tracos.genioso >= b.tracos.genioso ? [a, b] : [b, a];
  const [deCasa, paraCasa] = [da, recebe].map((p) => buscarConstrucao(mundo, p.casaId));
  const paga = rixa.grau === 3 && deCasa && paraCasa && deCasa !== paraCasa ? Math.round(Math.min(COMPENSACAO, deCasa.despensa * 0.2)) : 0;
  if (paga >= 10) {
    deCasa.despensa -= paga;
    paraCasa.despensa += paga;
  }
  registrar(mundo, 'pazes', `${chefe.nome} chamou ${nomeCompleto(a)} e ${nomeCompleto(b)} e pôs fim à briga.${paga >= 10 ? ` ${da.nome} pagou ${paga} rações a ${recebe.nome}.` : ''}`, { pessoas: [...pessoas, chefe.id] });
}

/** Todo dia: inimigos que se cruzam, discussões que esfriam e gente que cede. */
export function cuidarDasRixas(mundo) {
  const chefe = buscarPessoa(mundo, mundo.chefe?.id);
  for (const rixa of [...mundo.rixas]) {
    if (rixa.estado !== 'aberta') continue;
    const [a, b] = [rixa.a, rixa.b].map((id) => buscarPessoa(mundo, id));
    if (!a?.vivo || !b?.vivo) {
      fechar(mundo, rixa);
      continue;
    }
    const parado = mundo.diaTotal - rixa.ultima;
    if (rixa.grau === 1 && parado > ESFRIA) {
      fechar(mundo, rixa);
      continue;
    }
    if (!luzDoDia(mundo) || !disponivel(a) || !disponivel(b) || parado < 20) continue;
    const querem = [a, b].some((p) => p.desejo?.tipo === 'fazer_pazes');
    const brandura = peso(a, 'empatia') * peso(b, 'empatia') / (rixa.grau || 1);
    if (parado > 40 && chance(mundo, (querem ? 0.06 : 0.0022) * brandura)) {
      if (chance(mundo, 0.4 + 0.25 * brandura)) fazerAsPazes(mundo, rixa, a, b);
      else {
        rixa.ultima = mundo.diaTotal; // tentou e não foi ouvido
        for (const [p, q] of [[a, b], [b, a]]) if (p.desejo?.tipo === 'fazer_pazes') { lembrar(mundo, p, `Procurei ${q.nome} para fazer as pazes e não me quis ouvir.`, -4, { comId: q.id }); p.desejo = null; }
      }
    } else if (rixa.grau >= 2 && parado > 60 && chefe?.vivo && chefe !== a && chefe !== b &&
      chance(mundo, 0.002 * peso(chefe, 'empatia'))) {
      fazerAsPazes(mundo, rixa, a, b, chefe);
    } else if (rixa.grau >= 2 && a.casaId !== b.casaId && chance(mundo, REENCONTRO * peso(a, 'genioso') * peso(b, 'genioso') / 2)) {
      brigar(mundo, a, b);
    }
  }
  if (mundo.dia === 0) {
    const limite = mundo.diaTotal - ANOS_NA_MEMORIA * DIAS_POR_ANO;
    mundo.rixas = mundo.rixas.filter((r) => r.estado === 'aberta' || r.fim > limite);
  }
}

/** A cena de hoje de quem está brigando ou fazendo as pazes, ou null. */
export function cenaDeHoje(mundo, p) {
  if (!p.briga) return null;
  const outro = buscarPessoa(mundo, p.briga.comId);
  if (mundo.diaTotal < p.briga.ate && outro?.vivo && !p.doenca && !p.isolado) {
    p.brigaCom = p.briga.comId;
    return { atividade: p.briga.atividade, x: p.briga.x, y: p.briga.y };
  }
  if (p.briga.ferido) adoecer(mundo, p, 'machucados de briga');
  p.briga = null;
  return null;
}

/** Mundos de antes da versão 9: quem já se detestava passa a ter uma rixa com nome. */
export function reconhecerRixas(mundo) {
  mundo.rixas = [];
  for (const a of mundo.pessoas) {
    for (const { id, valor } of a.lacos) {
      const b = buscarPessoa(mundo, id);
      if (valor > -45 || !b?.vivo || rixaEntre(mundo, a, b)) continue;
      mundo.rixas.push({ id: novoId(mundo), a: a.id, b: b.id, motivo: 'magoa', grau: 2, desde: mundo.diaTotal, ultima: mundo.diaTotal, vezes: 1, estado: 'aberta', fim: null });
    }
  }
}
