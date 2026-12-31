// O que cada um quer. O sonho é de vida e, quando se realiza, dá lugar a outro;
// o desejo é a vontade destes dias. Os dois empurram as escolhas de cada manhã.
import { chance, escolher, inteiro, sortear } from './aleatorio.js';
import { bancaAberta } from './comercio.js';
import { buscarConstrucao, buscarPessoa, nomeCompleto, prontas, registrar } from './estado.js';
import { anotarDecisao, anotarFeito } from './favores.js';
import { abalar } from './mudanca.js';
import { habilidade, lembrar, sentimento } from './mente.js';
import { rixaAberta } from './brigas.js';
import { diasAteFesta } from './tradicoes.js';
import { peso } from './tracos.js';
import { desistiuDoSonho, realizouSonho } from './afetos.js';

const ANOS_ATE_OUTRO_SONHO = 2;

const filhosVivos = (mundo, p) => mundo.pessoas.filter((f) => f.paiId === p.id || f.maeId === p.id);
const jaTeveFilhos = (mundo, p) => [...mundo.pessoas, ...mundo.mortos].filter((f) => f.paiId === p.id || f.maeId === p.id);
const amigosDeVerdade = (p) => p.lacos.filter((l) => l.valor >= 70).length;
const g = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);

/**
 * traco: quem costuma sonhar com isso. puxa: a escolha do dia que o sonho favorece.
 * feito: já se realizou? cabe: ainda faz sentido para esta pessoa?
 */
const SONHOS = {
  casa_propria: {
    texto: 'ter a própria casa', tracos: ['diligente'], puxa: 'oficio',
    feito: (m, p) => m.construcoes.some((c) => c.tipo === 'casa' && c.donos.includes(p.id)),
    frase: (nome) => `${nome} realizou o sonho de ter a própria casa.`,
  },
  familia_grande: {
    texto: 'criar uma família grande', tracos: ['sociavel', 'empatia'], cabe: (m, p) => p.idade < (p.sexo === 'F' ? 32 : 40),
    feito: (m, p) => p.filhos >= 5,
    frase: (nome, p) => `${nome} sonhava com uma família grande e já tem ${p.filhos} filhos.`,
  },
  mestre: {
    texto: 'ser mestre no ofício', tracos: ['diligente', 'ambicao'], puxa: 'oficio', cabe: (m, p) => p.idade < 60,
    feito: (m, p) => p.profissao != null && habilidade(p, p.profissao) >= 75,
    frase: (nome, p) => `${p.anosNoOficio > 1 ? `Depois de ${p.anosNoOficio} anos, todos` : 'Todos'} reconhecem ${nome} como mestre no ofício de ${OFICIOS[p.profissao]}.`,
  },
  ver_o_mundo: {
    texto: 'conhecer o que há além do vale', tracos: ['curioso'], puxa: 'passear', cabe: (m, p) => p.idade < 50,
    feito: (m, p) => p.idade >= 18 && p.idade < 50 && p.preparo >= 100 && chance(m, 0.5),
    frase: (nome) => `${nome} voltou de uma longa viagem para além do vale, com muitas histórias.`,
  },
  viver_em_paz: {
    texto: 'envelhecer em paz', tracos: ['devoto', 'empatia'], puxa: 'descansar', cabe: (m, p) => p.idade >= 35,
    feito: (m, p) => p.idade >= 62 && p.humor > 55 && !rixaAberta(m, p.id),
    frase: (nome, p) => `${nome} chegou aos ${p.idade} anos em paz, como sempre quis.`,
  },
  ser_corajoso: {
    texto: 'fazer algo de que se fale por anos', tracos: ['coragem', 'ambicao'], cabe: (m, p) => p.idade < 50,
    feito: (m, p) => p.idade >= 18 && p.idade < 50 && p.preparo >= 100 && chance(m, 0.4),
    frase: (nome) => `${nome} atravessou as montanhas em pleno inverno, e só se fala nisso.`,
  },
  chefiar: {
    texto: 'chefiar a vila', tracos: ['ambicao', 'ambicao', 'sociavel'], puxa: 'visitar', cabe: (m, p) => p.idade < 70 && p.id !== m.escriba?.titularId,
    feito: (m, p) => m.chefes.some((c) => c.id === p.id),
    frase: (nome, p) => `${nome} sonhava em chefiar a vila, e ${g(p, 'foi escolhida', 'foi escolhido')}.`,
  },
  passar_oficio: {
    texto: 'ver um filho seguir o seu ofício', tracos: ['diligente', 'devoto'], puxa: 'oficio', cabe: (m, p) => p.idade >= 22 && p.idade < 65,
    feito: (m, p) => p.profissao != null && filhosVivos(m, p).some((f) => f.idade >= 15 && f.profissao === p.profissao),
    frase: (nome, p) => `${nome} viu a própria cria tomar o mesmo ofício: ${OFICIOS[p.profissao]}.`,
  },
  ter_netos: {
    texto: 'conhecer os netos', tracos: ['empatia', 'devoto'], cabe: (m, p) => p.idade >= 30 && p.filhos > 0,
    feito: (m, p) => { const ids = new Set(jaTeveFilhos(m, p).map((f) => f.id)); return m.pessoas.some((n) => ids.has(n.paiId) || ids.has(n.maeId)); },
    frase: (nome) => `${nome} pegou no colo o primeiro neto, como sonhava.`,
  },
  amigos_de_verdade: {
    texto: 'ter três amigos para a vida toda', tracos: ['sociavel', 'sociavel'], puxa: 'visitar',
    feito: (m, p) => amigosDeVerdade(p) >= 3,
    frase: (nome) => `${nome} queria três amigos para a vida toda, e já os tem.`,
  },
  grande_amor: {
    texto: 'viver um grande amor', tracos: ['empatia', 'genioso'], puxa: 'visitar', cabe: (m, p) => p.idade < 50,
    feito: (m, p) => { const par = buscarPessoa(m, p.conjugeId); return Boolean(par) && sentimento(p, par) >= 60; },
    frase: (nome, p) => `${nome} encontrou ${g(p, 'no marido', 'na mulher')} o grande amor com que sonhava.`,
  },
  sem_inimigos: {
    texto: 'não ter nenhum inimigo', tracos: ['empatia', 'empatia'], puxa: 'visitar', cabe: (m, p) => p.lacos.some((l) => l.valor <= -20) || rixaAberta(m, p.id),
    feito: (m, p) => p.idade >= 25 && !rixaAberta(m, p.id) && !p.lacos.some((l) => l.valor <= -20),
    frase: (nome) => `${nome} fez as pazes com todos e não tem mais nenhum inimigo.`,
  },
  despensa_farta: {
    texto: 'ter a despensa sempre cheia', tracos: ['diligente', 'ambicao'], puxa: 'oficio', cabe: (m, p) => p.idade < 70,
    feito: (m, p) => p.idade >= 20 && p.fome === 0 && (buscarConstrucao(m, p.casaId)?.despensa ?? 0) >= 420,
    frase: (nome) => `${nome} olhou a despensa cheia até o teto: era o que mais queria.`,
  },
  vida_longa: {
    texto: 'passar dos 75 anos', tracos: ['devoto', 'curioso'], puxa: 'descansar', cabe: (m, p) => p.idade >= 40,
    feito: (m, p) => p.idade >= 76,
    frase: (nome, p) => `${nome} fez ${p.idade} anos, mais do que esperava viver.`,
  },
  varios_oficios: {
    texto: 'saber fazer de tudo um pouco', tracos: ['curioso', 'curioso'], puxa: 'historias', cabe: (m, p) => p.idade < 60,
    feito: (m, p) => Object.values(p.habilidades).filter((n) => n >= 35).length >= 3,
    frase: (nome) => `${nome} já domina três ofícios, e ainda quer aprender outros.`,
  },
  ser_lembrado: {
    texto: 'ter o nome muitas vezes no livro do escriba', tracos: ['ambicao', 'curioso'],
    feito: (m, p) => p.idade >= 20 && m.livro.registros.filter((r) => r.pessoas.includes(p.id)).length >= 9,
    frase: (nome) => `${nome} contou no livro nove vezes o próprio nome, e sorriu.`,
  },
  honrar_os_pais: {
    texto: 'honrar o ofício dos pais', tracos: ['devoto', 'diligente'], puxa: 'oficio', cabe: (m, p) => p.maeId != null && p.idade < 45,
    feito: (m, p) => p.idade >= 18 && p.profissao != null && habilidade(p, p.profissao) >= 55 &&
      [p.paiId, p.maeId].some((id) => { const q = buscarPessoa(m, id); return q && (q.profissao === p.profissao || q.talento === p.profissao); }),
    frase: (nome) => `${nome} trabalha tão bem quanto os pais, e a vila comenta.`,
  },
  filhos_casados: {
    texto: 'ver os filhos bem casados', tracos: ['sociavel', 'empatia'], cabe: (m, p) => p.idade >= 30 && p.filhos >= 2,
    feito: (m, p) => { const f = filhosVivos(m, p); return f.length >= 2 && f.every((x) => x.idade >= 15 && x.conjugeId != null); },
    frase: (nome) => `${nome} viu todos os filhos casados, como sonhava.`,
  },
  templo: {
    texto: 'ver um templo de pé na vila', tracos: ['devoto', 'devoto'], puxa: 'rezar', cabe: (m) => !prontas(m, 'igreja').length,
    feito: (m) => prontas(m, 'igreja').length > 0,
    frase: (nome) => `${nome} rezou no templo da vila, como sempre sonhou.`,
  },
  dancar_velho: {
    texto: 'festejar cinquenta invernos com a vila', tracos: ['sociavel', 'devoto'], puxa: 'visitar', cabe: (m, p) => p.idade < 50,
    feito: (m, p) => p.idade >= 50 && p.humor > 50,
    frase: (nome) => `${nome} festejou cinquenta invernos entre a sua gente.`,
  },
};

export const OFICIOS = {
  lavrador: 'lavrar', lenhador: 'cortar lenha', construtor: 'construir', pescador: 'pescar', pastor: 'criar animais',
  moleiro: 'moer', padeiro: 'fazer pão', tecelao: 'tecer', artesao: 'fabricar ferramentas', coletor: 'caçar e coletar', escriba: 'escrever', sacerdote: 'cuidar do templo', curandeira: 'curar', pedreiro: 'tirar pedra',
};

export const textoDoSonho = (sonho) => SONHOS[sonho.tipo].texto;

/** O sonho nasce do temperamento, com bastante acaso. */
export function sonhar(mundo, tracos, serve = () => true) {
  let melhor = null;
  let maior = -Infinity;
  for (const [tipo, sonho] of Object.entries(SONHOS)) {
    if (!serve(tipo, sonho)) continue;
    const nota = sonho.tracos.reduce((s, t) => s + tracos[t], 0) / sonho.tracos.length + sortear(mundo) * 70;
    if (nota > maior) [maior, melhor] = [nota, tipo];
  }
  return melhor && { tipo: melhor, desde: mundo.ano, realizadoNoAno: null };
}

// --- Planos de vida ------------------------------------------------------

/**
 * O sonho que depende da pessoa vira um plano: anos fazendo mais de uma coisa e menos de
 * outra. avanco: 0..100. faz e deixa: a escolha do dia que ganha e a que perde.
 * adiaCasar: por causa dele, o casamento fica para depois.
 */
const PLANOS = {
  casa_propria: { avanco: (m, p) => (m.construcoes.some((c) => c.tipo === 'casa' && c.donos.includes(p.id)) ? 100 : p.conjugeId != null ? 50 : 10), faz: 'oficio', deixa: 'passear', como: 'trabalha mais', custo: 'quase não passeia' },
  mestre: { avanco: (m, p) => (p.profissao ? (habilidade(p, p.profissao) / 75) * 100 : 0), faz: 'oficio', deixa: 'visitar', como: 'pratica o ofício todos os dias que pode', custo: 'vê menos os amigos', adiaCasar: true },
  ver_o_mundo: { avanco: (m, p) => p.preparo, faz: 'passear', deixa: 'oficio', como: 'anda pelo vale para conhecer os caminhos', custo: 'trabalha menos', adiaCasar: true },
  ser_corajoso: { avanco: (m, p) => p.preparo, faz: 'passear', deixa: 'descansar', como: 'testa a própria força no mato e no frio', custo: 'descansa pouco', adiaCasar: true },
  chefiar: { avanco: (m, p) => Math.min(100, p.idade * 1.2 + p.fama), faz: 'visitar', deixa: 'oficio', como: 'conversa com cada casa da vila', custo: 'deixa o serviço esperando' },
  amigos_de_verdade: { avanco: (m, p) => (amigosDeVerdade(p) / 3) * 100, faz: 'visitar', deixa: 'oficio', como: 'visita quem gosta', custo: 'deixa o serviço esperando' },
  grande_amor: { avanco: (m, p) => { const par = buscarPessoa(m, p.conjugeId); return par ? Math.max(20, (sentimento(p, par) / 60) * 100) : 0; }, faz: 'visitar', deixa: 'historias', como: 'procura companhia', custo: 'vai pouco ao salão' },
  despensa_farta: { avanco: (m, p) => ((buscarConstrucao(m, p.casaId)?.despensa ?? 0) / 420) * 100, faz: 'oficio', deixa: 'visitar', como: 'guarda tudo o que pode', custo: 'ajuda menos os vizinhos' },
  varios_oficios: { avanco: (m, p) => (Object.values(p.habilidades).filter((n) => n >= 35).length / 3) * 100, faz: 'historias', deixa: 'descansar', como: 'aprende com quem sabe', custo: 'descansa pouco' },
  honrar_os_pais: { avanco: (m, p) => (p.profissao ? (habilidade(p, p.profissao) / 55) * 100 : 0), faz: 'oficio', deixa: 'passear', como: 'trabalha como os pais ensinaram', custo: 'quase não passeia' },
  sem_inimigos: { avanco: (m, p) => 100 - 25 * p.lacos.filter((l) => l.valor <= -20).length, faz: 'visitar', deixa: 'oficio', como: 'procura quem se zangou', custo: 'deixa o serviço esperando' },
  ser_lembrado: { avanco: (m, p) => (m.livro.registros.filter((r) => r.pessoas.includes(p.id)).length / 9) * 100, faz: 'visitar', deixa: 'descansar', como: 'aparece em tudo o que acontece', custo: 'descansa pouco' },
};
const ANOS_ATE_DESISTIR = 12;
const IDADE_DE_PLANEJAR = 15;

const avancoDoPlano = (mundo, p) => Math.round(Math.max(0, Math.min(100, PLANOS[p.sonho.tipo].avanco(mundo, p))));
const temPlano = (p) => p.idade >= IDADE_DE_PLANEJAR && p.sonho.realizadoNoAno == null && p.sonho.tipo in PLANOS;

function adotar(p, sonho) {
  if (sonho === p.sonho) return;
  p.sonho = sonho;
  p.preparo = 0;
}

/** Quanto o plano puxa, de 8 a 26: os ambiciosos e disciplinados não largam. */
const firmeza = (p) => 8 + (p.tracos.ambicao * 0.6 + p.tracos.diligente * 0.4) * 0.18;

export const adiaCasamento = (p) => temPlano(p) && p.idade < 27 && Boolean(PLANOS[p.sonho.tipo].adiaCasar);

const PREPARA = { ver_o_mundo: { passear: 1.2, comerciar: 1.5, ouvir_historias: 0.8 }, ser_corajoso: { passear: 0.8, cacar: 0.35, cortar_lenha: 0.12, pescar: 0.12, quebrar_pedra: 0.12 } };

/** O que se fez hoje aproxima do plano? */
export function preparar(p, atividade) {
  if (!temPlano(p) || p.preparo >= 100) return;
  const passo = PREPARA[p.sonho.tipo]?.[atividade];
  if (passo) p.preparo = Math.min(100, Math.round((p.preparo + passo * peso(p, 'coragem', 0.6)) * 100) / 100);
}

export function planoDe(mundo, p) {
  if (!temPlano(p)) return null;
  const { como, custo, adiaCasar } = PLANOS[p.sonho.tipo];
  return { objetivo: textoDoSonho(p.sonho), desde: p.sonho.desde, avanco: avancoDoPlano(mundo, p), como, custo: custo + (adiaCasar && p.conjugeId == null && p.idade < 27 ? ' e deixa o casamento para depois' : '') };
}

/** Uma história ouvida na infância pode virar sonho. Devolve se mudou. */
export function sonharDepoisDe(mundo, p, tipo) {
  if (p.sonho.tipo === tipo || p.sonho.realizadoNoAno != null) return false;
  p.sonho = { tipo, desde: mundo.ano, realizadoNoAno: null };
  p.preparo = 0;
  return true;
}

// Os que dependem de sorte no ano não podem ser testados à toa.
const DE_SORTE = new Set(['ver_o_mundo', 'ser_corajoso']);

const sonhoNovo = (mundo, p) => sonhar(mundo, p.tracos, (tipo, sonho) =>
  tipo !== p.sonho.tipo && !p.sonhosRealizados.some((s) => s.tipo === tipo) &&
  (sonho.cabe?.(mundo, p) ?? true) && (DE_SORTE.has(tipo) || !sonho.feito(mundo, p)));

/** Uma vez por ano: sonhos que se realizam, que se abandonam e que nascem. */
export function cuidarDosSonhos(mundo) {
  for (const p of mundo.pessoas) {
    if (p.idade < 15) continue;
    const { sonho } = p;
    if (sonho.realizadoNoAno != null) {
      if (mundo.ano - sonho.realizadoNoAno >= ANOS_ATE_OUTRO_SONHO) adotar(p, sonhoNovo(mundo, p) ?? sonho);
      continue;
    }
    if (SONHOS[sonho.tipo].feito(mundo, p)) {
      sonho.realizadoNoAno = mundo.ano;
      p.sonhosRealizados.push({ tipo: sonho.tipo, ano: mundo.ano });
      lembrar(mundo, p, `Realizei meu sonho: ${textoDoSonho(sonho)}.`, 20);
      realizouSonho(mundo, p, textoDoSonho(sonho));
      if (sonho.tipo in PLANOS) abalar(mundo, p, 'ambicao', 5, `conseguir ${textoDoSonho(sonho)}`);
      const valor = { ver_o_mundo: 14, ser_corajoso: 18, mestre: 9, varios_oficios: 6 }[sonho.tipo];
      if (valor) anotarFeito(mundo, p, valor, { ver_o_mundo: 'viajou para além do vale e voltou', ser_corajoso: 'atravessou as montanhas no inverno', mestre: 'é mestre no ofício', varios_oficios: 'domina três ofícios' }[sonho.tipo]);
      registrar(mundo, 'sonho', SONHOS[sonho.tipo].frase(nomeCompleto(p), p), { pessoas: [p.id] });
    } else if (p.idade > 25 && !(SONHOS[sonho.tipo].cabe?.(mundo, p) ?? true) && !['viver_em_paz', 'vida_longa', 'ter_netos', 'filhos_casados', 'passar_oficio', 'dancar_velho'].includes(sonho.tipo)) {
      // O tempo desse sonho passou: a pessoa aprende a querer outra coisa.
      const outro = sonhoNovo(mundo, p);
      if (!outro) continue;
      lembrar(mundo, p, `Deixei para trás o sonho de ${textoDoSonho(sonho)}.`, -4);
      adotar(p, outro);
    } else if (p.sonho.tipo in PLANOS && mundo.ano - sonho.desde >= ANOS_ATE_DESISTIR && avancoDoPlano(mundo, p) < 60 && chance(mundo, 0.15)) {
      const outro = sonhoNovo(mundo, p);
      if (!outro) continue;
      lembrar(mundo, p, `Lutei anos para ${textoDoSonho(sonho)}, e desisti.`, -8);
      desistiuDoSonho(mundo, p, textoDoSonho(sonho));
      anotarDecisao(mundo, p, `Desistiu de ${textoDoSonho(sonho)}`, `${mundo.ano - sonho.desde} anos se passaram e faltava muito`);
      abalar(mundo, p, 'ambicao', -6, `desistir de ${textoDoSonho(sonho)}`);
      adotar(p, outro);
    }
  }
}

// --- Desejos ------------------------------------------------------------

const amigo = (mundo, p) => {
  const amigos = p.lacos.filter((l) => l.valor >= 30).map((l) => buscarPessoa(mundo, l.id)).filter((q) => q?.vivo && !q.isolado && q.casaId !== p.casaId);
  return amigos.length ? escolher(mundo, amigos) : null;
};

/** nota: quanto a pessoa quer isso hoje, ou nada. serve: que atividade mata a vontade. */
const DESEJOS = {
  ver_amigo: { serve: 'visitar', puxa: 'visitar', alvo: amigo, nota: (m, p) => 20 + p.solidao * 0.5 + p.tracos.sociavel * 0.5, texto: (p, q) => `passar um tempo com ${q.nome}` },
  fazer_amigos: { serve: 'visitar', puxa: 'visitar', nota: (m, p) => (p.lacos.some((l) => l.valor >= 30) ? 0 : 50 + p.tracos.sociavel * 0.6), texto: () => 'fazer um amigo novo' },
  fazer_pazes: { serve: 'fazer_as_pazes', puxa: 'visitar', alvo: (m, p) => rixaAberta(m, p.id)?.com, nota: (m, p) => p.tracos.empatia * 1.2 - p.tracos.genioso * 0.3, texto: (p, q) => `fazer as pazes com ${q.nome}` },
  descansar: { serve: 'descansar', puxa: 'descansar', nota: (m, p) => p.cansaco * 1.1 + (100 - p.tracos.diligente) * 0.35, texto: () => 'uns dias de descanso' },
  caminhar: { serve: 'passear', puxa: 'passear', nota: (m, p) => (m.estacao === 'inverno' ? 0 : p.tedio * 0.6 + p.tracos.curioso * 0.5), texto: () => 'andar sem rumo pelo vale' },
  silencio: { serve: 'passear', puxa: 'passear', nota: (m, p) => (100 - p.tracos.sociavel) * 0.6 - p.solidao * 0.3, texto: (p) => `ficar um pouco ${g(p, 'sozinha', 'sozinho')}` },
  agradecer: { serve: 'rezar', puxa: 'rezar', nota: (m, p) => p.tracos.devoto * 0.9 - 10, texto: () => 'agradecer aos deuses' },
  consolo: { serve: 'rezar', puxa: 'rezar', nota: (m, p) => (p.humor < 45 ? 50 + p.tracos.devoto * 0.6 : 0), texto: () => 'um pouco de consolo' },
  mercador: { serve: 'comerciar', nota: (m, p) => (bancaAberta(m) ? 60 + p.tracos.curioso * 0.6 : 0), texto: () => 'ver o que o mercador trouxe' },
  banho: { serve: 'banho', puxa: 'banho', nota: (m, p) => (prontas(m, 'sauna').length ? 30 + p.cansaco * 0.6 : 0), texto: () => 'um banho quente' },
  historias: { serve: 'ouvir_historias', puxa: 'historias', nota: (m, p) => (prontas(m, 'salao').length ? 25 + p.tracos.curioso * 0.6 : 0), texto: () => 'ouvir uma boa história' },
  festa: { serve: 'festejar', nota: (m, p) => (diasAteFesta(m) < 25 ? 30 + p.tracos.sociavel * 0.7 : 0), texto: () => 'dançar numa festa' },
  render_mais: { serve: 'oficio', puxa: 'oficio', nota: (m, p) => (p.profissao ? p.tracos.ambicao * 0.6 + p.tracos.diligente * 0.4 : 0), texto: () => 'caprichar no trabalho' },
  comida_quente: { serve: 'descansar', puxa: 'descansar', nota: (m, p) => (p.fome > 0.1 ? 120 : m.estacao === 'inverno' ? 45 : 0), texto: () => 'uma panela cheia no fogo' },
};

const CHANCE_DE_QUERER = 1 / 18; // por dia, para quem não quer nada
const FORCA_DO_DESEJO = 24;
const FORCA_DO_SONHO = 7;

export function textoDoDesejo(mundo, p) {
  if (!p.desejo) return null;
  const alvo = buscarPessoa(mundo, p.desejo.alvoId);
  return p.desejo.alvoId != null && !alvo?.vivo ? null : DESEJOS[p.desejo.tipo].texto(p, alvo);
}

/** De manhã: vontades que aparecem e que passam. */
export function desejar(mundo, p) {
  if (p.idade < 6) return;
  if (p.desejo) {
    const alvo = buscarPessoa(mundo, p.desejo.alvoId);
    const perdeuSentido = (p.desejo.alvoId != null && !alvo?.vivo) || (p.desejo.tipo === 'fazer_pazes' && !rixaAberta(mundo, p.id));
    if (!perdeuSentido && mundo.diaTotal < p.desejo.ate) return;
    if (!perdeuSentido) p.humor = Math.max(0, p.humor - 2);
    p.desejo = null;
    return;
  }
  if (!chance(mundo, CHANCE_DE_QUERER)) return;
  let maior = 40;
  for (const [tipo, desejo] of Object.entries(DESEJOS)) {
    const nota = desejo.nota(mundo, p);
    if (nota <= 0) continue;
    const total = nota + sortear(mundo) * 70;
    if (total <= maior) continue;
    const alvo = desejo.alvo?.(mundo, p);
    if (desejo.alvo && !alvo) continue;
    maior = total;
    p.desejo = { tipo, alvoId: alvo?.id ?? null, ate: mundo.diaTotal + inteiro(mundo, 25, 70) };
  }
}

/** Quanto o sonho e o desejo somam a cada escolha do dia. */
export function vontade(p, escolha) {
  const doDesejo = p.desejo && DESEJOS[p.desejo.tipo].puxa === escolha ? FORCA_DO_DESEJO : 0;
  let doSonho = p.sonho.realizadoNoAno == null && p.idade >= 12 && SONHOS[p.sonho.tipo].puxa === escolha ? FORCA_DO_SONHO : 0;
  if (temPlano(p)) {
    const { faz, deixa } = PLANOS[p.sonho.tipo];
    doSonho = faz === escolha ? firmeza(p) : deixa === escolha ? -firmeza(p) * 0.6 : 0;
  }
  return { doDesejo, doSonho };
}

/** O dia matou a vontade? */
export function satisfazer(p, atividade, { trabalhou = false, comQuem = null } = {}) {
  if (!p.desejo) return;
  const { tipo, alvoId } = p.desejo;
  const { serve } = DESEJOS[tipo];
  if (serve !== atividade && !(serve === 'oficio' && trabalhou)) return;
  if (alvoId != null && comQuem !== alvoId) return;
  p.desejo = null;
  p.humor = Math.min(100, p.humor + 5);
}
