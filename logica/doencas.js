// Doença que passa de pessoa para pessoa: dentro de casa, nas visitas e nas festas.
import { chance, escolher, inteiro, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { prontas, registrar } from './estado.js';
import { agradecerCura } from './ervas.js';
import { lembrar } from './mente.js';
import { abalar } from './mudanca.js';
import { peso } from './tracos.js';

const TIPOS = [
  // contagio: chance por dia de contato; risco: chance de morrer ao longo da doença
  { nome: 'febre', contagio: 0.045, dias: [10, 18], risco: 0.05 },
  { nome: 'tosse de inverno', contagio: 0.06, dias: [8, 14], risco: 0.03 },
  { nome: 'varíola', contagio: 0.06, dias: [14, 22], risco: 0.1 },
];

// Os males que cada um pega sozinho. `porAno`: quantos casos por pessoa e por ano.
const MALES = [
  { nome: 'pneumonia', dias: [12, 24], risco: 0.06,
    porAno: (p, mundo) => 0.022 * (p.roupa > 0 ? 0.7 : 1) * (mundo.estacao === 'inverno' ? 2.2 : 0.6) * (p.idade < 5 ? 2.2 : p.idade > 60 ? 2.5 : 1) * (1 + p.frio * 3) },
  { nome: 'infecção intestinal', dias: [6, 14], risco: 0.035,
    porAno: (p, mundo) => 0.03 * (mundo.estacao === 'verao' ? 1.8 : 0.7) * (p.idade < 5 ? 2.5 : 1) * (1 + p.sede * 2 + p.fome) },
  { nome: 'mal do coração', dias: [10, 30], risco: 0.3, porAno: (p) => (p.idade < 45 ? 0 : 0.004 + (p.idade - 45) * 0.0006) },
  { nome: 'ferida infeccionada', dias: [10, 20], risco: 0.06, porAno: (p) => (AR_LIVRE.has(p.atividade) ? 0.03 * peso(p, 'coragem', 0.5) : 0) },
  // De briga: dói, mas não mata.
  { nome: 'machucados de briga', dias: [4, 9], risco: 0, porAno: () => 0 },
];
const AR_LIVRE = new Set(['cortar_lenha', 'construir', 'carregar', 'cacar', 'lavrar', 'pescar']);
const PESOS = [5, 8, 1];
const ANOS_IMUNE = 12;
const VIZINHANCA = 16; // células

const tipoDe = (nome) => [...TIPOS, ...MALES].find((t) => t.nome === nome);
const risco = (nome) => tipoDe(nome).risco;
const suscetivel = (mundo, p, nome) => !p.doenca && (p.imune[nome] ?? 0) <= mundo.diaTotal;

/** Quem toma banho de vapor adoece menos. */
const asseio = (mundo) => (prontas(mundo, 'sauna').length ? 0.8 : 1);

export function adoecer(mundo, p, nome) {
  if (!suscetivel(mundo, p, nome)) return false;
  p.doenca = { nome, ate: mundo.diaTotal + inteiro(mundo, ...tipoDe(nome).dias) };
  if (mundo.surto?.nome === nome) mundo.surto.casos++;
  return true;
}

/** Ninguém está livre de um mal que não veio de fora: frio, água ruim, idade e ferimentos. */
export function adoecerSozinho(mundo, protegido) {
  for (const p of mundo.pessoas) {
    if (p.doenca || protegido(p)) continue;
    // A tristeza também adoece.
    const fragil = (p.humor < 30 ? 1.3 : 1) * asseio(mundo) * (p.comPao ? 0.92 : 1) / p.vigor;
    let sorte = sortear(mundo) * DIAS_POR_ANO;
    const mal = MALES.find((m) => (sorte -= m.porAno(p, mundo) * fragil) < 0);
    if (mal) p.doenca = { nome: mal.nome, ate: mundo.diaTotal + inteiro(mundo, ...mal.dias) };
  }
}

/** Contato entre duas pessoas: quem está doente pode passar. */
export function contato(mundo, a, b) {
  for (const [de, para] of [[a, b], [b, a]]) {
    if (!tipoDe(de.doenca?.nome)?.contagio) continue;
    const { nome } = de.doenca;
    const fragil = (1 + para.fome + para.frio + para.sede * 0.5) * asseio(mundo);
    if (chance(mundo, (tipoDe(nome).contagio * 3 * fragil) / para.vigor)) adoecer(mundo, para, nome);
  }
}

/** Alguém traz a doença de fora: uma vez a cada tantos anos. */
export function talvezComeceSurto(mundo) {
  const { ativos, surtoPorAno } = mundo.configuracao.desastres;
  if (!ativos || mundo.surto || mundo.pessoas.length < 12 || !chance(mundo, surtoPorAno)) return;
  let sorte = sortear(mundo) * PESOS.reduce((a, b) => a + b);
  const tipo = TIPOS.find((_, i) => (sorte -= PESOS[i]) < 0);
  const primeiro = escolher(mundo, mundo.pessoas);
  mundo.surto = { nome: tipo.nome, desde: mundo.diaTotal, casos: 0, mortes: 0 };
  if (!adoecer(mundo, primeiro, tipo.nome)) mundo.surto = null;
}

export function passarDoencas(mundo) {
  const doentes = mundo.pessoas.filter((p) => p.doenca);
  if (doentes.length) {
    const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
    const casas = new Map(mundo.construcoes.map((c) => [c.id, c]));
    for (const doente of doentes) {
      const { nome, ate } = doente.doenca;
      if (mundo.diaTotal >= ate) {
        const { tratado, por } = doente.doenca;
        const grave = doencaGrave(doente);
        doente.doenca = null;
        if (tratado && grave) agradecerCura(mundo, doente, { nome, por });
        if (risco(nome) >= 0.06) lembrar(mundo, doente, `Tive ${nome} e escapei.`, -5);
        if (risco(nome) >= 0.06 && chance(mundo, 0.3)) abalar(mundo, doente, doente.tracos.devoto >= 50 ? 'devoto' : 'coragem', 5, `escapar de ${nome}`);
        if (!tipoDe(nome).contagio) continue;
        doente.imune[nome] = mundo.diaTotal + ANOS_IMUNE * DIAS_POR_ANO;
        continue;
      }
      if (!tipoDe(nome).contagio) continue;
      for (const p of porCasa.get(doente.casaId)) {
        if (p !== doente && chance(mundo, (tipoDe(nome).contagio * asseio(mundo)) / p.vigor)) adoecer(mundo, p, nome);
      }
      // E um encontro por dia com alguém da vizinhança.
      const outro = escolher(mundo, mundo.pessoas);
      const [aqui, ali] = [casas.get(doente.casaId), casas.get(outro.casaId)];
      if (outro.casaId !== doente.casaId && aqui && ali && Math.hypot(aqui.x - ali.x, aqui.y - ali.y) < VIZINHANCA) {
        contato(mundo, doente, outro);
      }
    }
  }
  const { surto } = mundo;
  if (!surto || doentes.some((p) => p.doenca?.nome === surto.nome)) return;
  mundo.surto = null;
  if (surto.casos < 6) return;
  const mortes = surto.mortes === 0 ? 'Ninguém morreu' : surto.mortes === 1 ? 'Uma pessoa morreu' : `${surto.mortes} morreram`;
  registrar(mundo, 'epidemia', `A ${surto.nome} passou de casa em casa e deixou ${surto.casos} doentes. ${mortes}.`,
    { marco: surto.mortes >= 5, dados: { nome: surto.nome, casos: surto.casos, mortes: `${mortes}.` } });
}

export const doencaGrave = (p) => tipoDe(p.doenca.nome).risco >= 0.04;

/** Quanto a doença soma à chance de morrer hoje. */
export function riscoDaDoenca(p) {
  if (!p.doenca) return 0;
  const { risco, dias } = tipoDe(p.doenca.nome);
  const idade = p.idade < 5 || p.idade > 60 ? 2 : 0.7;
  const remedio = 1 - Math.max(p.doenca.tratado ?? 0, p.doenca.amparo ?? 0); // ervas da curandeira ou cuidado de vizinho
  return (risco * remedio * idade * (1 + p.fome + p.frio)) / (p.vigor * ((dias[0] + dias[1]) / 2));
}
