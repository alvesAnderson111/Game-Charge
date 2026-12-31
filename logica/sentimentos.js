// O que cada um sente. Um sentimento tem nome, força, motivo e, quase sempre, alguém
// para quem vai. Vários convivem na mesma pessoa; cada um dura o seu tempo, pesa
// conforme o jeito de quem sente, muda o que se faz, e uns mostram o que outros escondem.
//
//   p.sentimentos = [{ tipo, forca 0..100, alvoId, causa, desde (diaTotal), sabem [ids], pego }]
//
// Este arquivo só sabe sentir. O que se faz com o que se sente está em afetos.js.
import { DIAS_POR_ANO } from './configuracao.js';

/**
 * meia: dias até cair pela metade. tom: 1 bom, -1 ruim. pesa: traço -> quanto ele aumenta
 * (positivo) ou abranda (negativo) o que se sente, no extremo.
 */
export const SENTIMENTOS = {
  alegria: { nome: 'Alegria', tom: 1, meia: 45, pesa: { sociavel: 0.25, genioso: 0.1 } },
  tristeza: { nome: 'Tristeza', tom: -1, meia: 200, pesa: { empatia: 0.3, devoto: -0.25 } },
  raiva: { nome: 'Raiva', tom: -1, meia: 120, pesa: { genioso: 0.5, empatia: -0.25 } },
  medo: { nome: 'Medo', tom: -1, meia: 60, pesa: { coragem: -0.5 } },
  amor: { nome: 'Amor', tom: 1, meia: 360, pesa: { empatia: 0.25, sociavel: 0.1 } },
  ciume: { nome: 'Ciúme', tom: -1, meia: 90, pesa: { genioso: 0.3, ambicao: 0.2 } },
  culpa: { nome: 'Culpa', tom: -1, meia: 220, pesa: { empatia: 0.45, devoto: 0.15 } },
  orgulho: { nome: 'Orgulho', tom: 1, meia: 180, pesa: { ambicao: 0.35 } },
  saudade: { nome: 'Saudade', tom: -1, meia: 420, pesa: { empatia: 0.3, sociavel: 0.15 } },
  gratidao: { nome: 'Gratidão', tom: 1, meia: 150, pesa: { empatia: 0.35, devoto: 0.15 } },
  vergonha: { nome: 'Vergonha', tom: -1, meia: 90, pesa: { sociavel: -0.25, ambicao: 0.2 } },
  esperanca: { nome: 'Esperança', tom: 1, meia: 120, pesa: { devoto: 0.3, ambicao: 0.2 } },
  alivio: { nome: 'Alívio', tom: 1, meia: 30, pesa: {} },
  inveja: { nome: 'Inveja', tom: -1, meia: 90, pesa: { ambicao: 0.4, empatia: -0.3 } },
};

const MAXIMO = 9;
const MINIMO = 7; // abaixo disso já passou
const IDADE_DE_SENTIR = 3;

const duas = (n) => Math.round(n * 100) / 100;
const fator = (p, pesa) => Object.entries(pesa).reduce((f, [traco, forca]) => f * (1 + (((p.tracos?.[traco] ?? 50) - 50) / 50) * forca), 1);

/**
 * Algo mexeu com a pessoa. `causa` é uma frase curta em terceira pessoa, sem ponto
 * ("perdeu a mãe, Runa"). O mesmo sentimento pela mesma pessoa não se repete: cresce.
 * `pego` marca o que veio por contágio. Devolve o sentimento, ou null.
 */
export function sentir(mundo, p, tipo, forca, { alvoId = null, causa, pego = false } = {}) {
  const dados = SENTIMENTOS[tipo];
  if (!dados) throw new Error(`Sentimento desconhecido: ${tipo}`);
  if (!p?.sentimentos || p.vivo === false || p.idade < IDADE_DE_SENTIR) return null;
  if (p.soSente && !p.soSente.includes(tipo)) return null;
  const nova = Math.min(100, forca * fator(p, dados.pesa));
  let s = p.sentimentos.find((x) => x.tipo === tipo && x.alvoId === alvoId);
  if (s) {
    // Um motivo mais forte toma o lugar do antigo; o que se soma pesa cada vez menos.
    if (nova >= s.forca * 0.6) Object.assign(s, { causa, desde: mundo.diaTotal, pego: pego && s.pego });
    s.forca = duas(Math.min(100, s.forca + nova * (1 - s.forca / 100)));
    return s;
  }
  if (nova < MINIMO) return null;
  s = { tipo, forca: duas(nova), alvoId, causa, desde: mundo.diaTotal, sabem: [], pego };
  p.sentimentos.push(s);
  if (p.sentimentos.length > MAXIMO) {
    const fraco = p.sentimentos.reduce((a, b) => (b.forca < a.forca ? b : a));
    p.sentimentos.splice(p.sentimentos.indexOf(fraco), 1);
  }
  return s;
}

/** Alivia (parte 0..1) um sentimento, por qualquer alvo ou por um só. */
export function abrandar(p, tipo, parte, alvoId) {
  for (const s of p.sentimentos ?? []) {
    if (s.tipo === tipo && (alvoId === undefined || s.alvoId === alvoId)) s.forca = duas(s.forca * (1 - parte));
  }
  p.sentimentos = p.sentimentos.filter((s) => s.forca >= MINIMO || p.soSente);
}

/** 0..100: o quanto sente isso hoje, por alguém ou, sem `alvoId`, pelo motivo mais forte. */
export function quanto(p, tipo, alvoId) {
  let maior = 0;
  for (const s of p.sentimentos ?? []) {
    if (s.tipo === tipo && (alvoId === undefined || s.alvoId === alvoId) && s.forca > maior) maior = s.forca;
  }
  return maior;
}

/** O mais forte, ou null. */
export const oMaisForte = (p, filtro = () => true) => (p.sentimentos ?? []).filter(filtro)
  .reduce((a, b) => (!a || b.forca > a.forca ? b : a), null);

/**
 * Para quem só sente certas coisas, e elas não passam: `causas` é
 * { tipo: frase }. Os outros sentimentos deixam de entrar.
 */
export function fixarSentimentos(mundo, p, causas, forca = 85) {
  p.soSente = Object.keys(causas);
  p.sentimentos = Object.entries(causas).map(([tipo, causa]) => ({ tipo, forca, alvoId: null, causa, desde: mundo.diaTotal, sabem: [], pego: false }));
}

/** Uma vez por dia: o tempo passa por dentro também. */
export function passarSentimentos(p) {
  if (!p.sentimentos.length || p.soSente) return;
  // Quem reza e quem descansa a cabeça esquece um pouco mais depressa.
  const consolo = p.atividade === 'rezar' && p.tracos.devoto > 50 ? 3 : 1;
  let algum = false;
  for (const s of p.sentimentos) {
    const { meia, tom } = SENTIMENTOS[s.tipo];
    s.forca = duas(s.forca * 0.5 ** ((tom < 0 ? consolo : 1) / meia));
    if (s.forca < MINIMO) algum = true;
  }
  if (algum) p.sentimentos = p.sentimentos.filter((s) => s.forca >= MINIMO);
}

/** Quanto tudo o que sente puxa o humor, de -22 a 22. */
export function climaDeDentro(p) {
  let soma = 0;
  for (const s of p.sentimentos) soma += SENTIMENTOS[s.tipo].tom * s.forca * (s.tipo === 'amor' ? 0.04 : 0.13);
  return Math.max(-22, Math.min(22, soma));
}

// --- Mostrar e esconder --------------------------------------------------

/** 0..100: uns trazem tudo na cara, outros não deixam escapar nada. */
export const expressividade = (p) => Math.max(5, Math.min(95,
  50 + (p.tracos.sociavel - 50) * 0.6 + (p.tracos.genioso - 50) * 0.45 + (p.tracos.empatia - 50) * 0.1 - (p.idade > 55 ? 8 : 0) + (p.idade < 12 ? 30 : 0)));

/** A vila inteira percebe? Quanto mais forte, mais difícil esconder. */
export const aparece = (p, s) => s.forca >= Math.max(20, 100 - expressividade(p));

const chegado = (quem, p) => quem.conjugeId === p.id || quem.paiId === p.id || quem.maeId === p.id || p.paiId === quem.id || p.maeId === quem.id ||
  (p.lacos?.some((l) => l.id === quem.id && l.valor >= 45) ?? false);

/** `quem` percebe o que `p` sente? Os de perto notam o que os outros não veem. */
export const percebe = (quem, p, s) => quem.id !== p.id && (aparece(p, s) || s.sabem.includes(quem.id) ||
  (chegado(quem, p) && s.forca >= Math.max(15, (100 - expressividade(p)) * (quem.tracos.empatia > 60 ? 0.35 : 0.6))));

/** Mundos de antes da versão 12, e gente nova. */
export const sentimentosNovos = () => ({ sentimentos: [], datas: [], ato: null, soSente: null });

export const anosDesde = (mundo, s) => Math.floor((mundo.diaTotal - s.desde) / DIAS_POR_ANO);
