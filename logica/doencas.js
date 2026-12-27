// Doença que passa de pessoa para pessoa: dentro de casa, nas visitas e nas festas.
import { chance, escolher, inteiro, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { prontas, registrar } from './estado.js';

const TIPOS = [
  // contagio: chance por dia de contato; risco: chance de morrer ao longo da doença
  { nome: 'febre', contagio: 0.045, dias: [10, 18], risco: 0.09 },
  { nome: 'tosse de inverno', contagio: 0.06, dias: [8, 14], risco: 0.03 },
  { nome: 'varíola', contagio: 0.06, dias: [14, 22], risco: 0.2 },
];
const PESOS = [5, 8, 1];
const ANOS_IMUNE = 12;
const VIZINHANCA = 16; // células

const tipoDe = (nome) => TIPOS.find((t) => t.nome === nome);
const suscetivel = (mundo, p, nome) => !p.doenca && (p.imune[nome] ?? 0) <= mundo.diaTotal;

/** Quem toma banho de vapor adoece menos. */
const asseio = (mundo) => (prontas(mundo, 'sauna').length ? 0.8 : 1);

export function adoecer(mundo, p, nome) {
  if (!suscetivel(mundo, p, nome)) return false;
  p.doenca = { nome, ate: mundo.diaTotal + inteiro(mundo, ...tipoDe(nome).dias) };
  if (mundo.surto?.nome === nome) mundo.surto.casos++;
  return true;
}

/** Contato entre duas pessoas: quem está doente pode passar. */
export function contato(mundo, a, b) {
  for (const [de, para] of [[a, b], [b, a]]) {
    if (!de.doenca) continue;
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
        doente.doenca = null;
        doente.imune[nome] = mundo.diaTotal + ANOS_IMUNE * DIAS_POR_ANO;
        continue;
      }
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
    return;
  }
  const { surto } = mundo;
  if (!surto) return;
  mundo.surto = null;
  if (surto.casos < 6) return;
  const mortes = surto.mortes === 0 ? 'Ninguém morreu' : surto.mortes === 1 ? 'Uma pessoa morreu' : `${surto.mortes} morreram`;
  registrar(mundo, 'epidemia', `A ${surto.nome} passou de casa em casa e deixou ${surto.casos} doentes. ${mortes}.`,
    { marco: surto.mortes >= 5 });
}

/** Quanto a doença soma à chance de morrer hoje. */
export function riscoDaDoenca(p) {
  if (!p.doenca) return 0;
  const { risco, dias } = tipoDe(p.doenca.nome);
  const idade = p.idade < 5 || p.idade > 60 ? 2 : 0.7;
  return (risco * idade * (1 + p.fome + p.frio)) / (p.vigor * ((dias[0] + dias[1]) / 2));
}
