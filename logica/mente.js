// A vida interior de cada personagem. Ninguém é igual: cada um nasce com um
// temperamento (em parte herdado), um talento e um sonho; todo dia escolhe o
// que fazer, faz amigos e desafetos, e guarda as próprias lembranças.
import { influenciaDoChefe } from './tradicoes.js';
import { chance, escolher, normal, sortear } from './aleatorio.js';
import { podeAndar, porta } from './passagem.js';
import { bancaAberta } from './comercio.js';
import { contato } from './doencas.js';
import { efeitoDaFerramenta } from './ferramentas.js';
import { diaUtil, passoDoTempo } from './tempo.js';
import { buscarPessoa, nomeCompleto, prontas, registrar } from './estado.js';
import { turnoDeObra } from './turno.js';

export const TRACOS = ['coragem', 'sociavel', 'diligente', 'curioso', 'devoto', 'genioso'];
const TALENTOS = ['lavrador', 'lenhador', 'construtor', 'pescador', 'pastor', 'artesao', 'coletor'];
const MAXIMO_LEMBRANCAS = 14;
const MAXIMO_LACOS = 10;

const entre = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));

const SONHOS = {
  casa_propria: { texto: 'ter a própria casa', traco: 'diligente' },
  familia_grande: { texto: 'criar uma família grande', traco: 'sociavel' },
  mestre: { texto: 'ser mestre no ofício', traco: 'diligente' },
  ver_o_mundo: { texto: 'conhecer o que há além do vale', traco: 'curioso' },
  viver_em_paz: { texto: 'envelhecer em paz', traco: 'devoto' },
  ser_corajoso: { texto: 'fazer algo de que se fale por anos', traco: 'coragem' },
};
export const textoDoSonho = (sonho) => SONHOS[sonho.tipo].texto;

function oficioDeCasa(mundo, pai, mae) {
  const oficios = [pai, mae].filter(Boolean).map((p) => (TALENTOS.includes(p.profissao) ? p.profissao : p.talento));
  return oficios.length ? escolher(mundo, oficios) : null;
}

/** Campos que tornam uma pessoa única. Filhos puxam aos pais, mas não são cópias. */
export function criarMente(mundo, { pai, mae } = {}) {
  const tracos = {};
  for (const traco of TRACOS) {
    const base = pai && mae ? 25 + (pai.tracos[traco] + mae.tracos[traco]) / 4 : 50;
    tracos[traco] = Math.round(entre(normal(mundo, base, pai ? 17 : 22), 2, 98));
  }
  // A maioria segue o ofício de casa; alguns mudam de caminho.
  const herdado = chance(mundo, 0.75) ? oficioDeCasa(mundo, pai, mae) : null;
  const pesos = Object.entries(SONHOS).map(([tipo, { traco }]) => [tipo, tracos[traco] + sortear(mundo) * 60]);
  return {
    tracos,
    talento: herdado ?? escolher(mundo, TALENTOS),
    vigor: Math.round(entre(normal(mundo, 1, 0.18), 0.5, 1.5) * 100) / 100, // saúde de nascença
    sonho: { tipo: pesos.reduce((a, b) => (b[1] > a[1] ? b : a))[0], realizadoNoAno: null },
    humor: 65,
    cansaco: 20,
    solidao: 20,
    tedio: 20,
    fome: 0, // 0..1, conforme a despensa da casa
    frio: 0, // 0..1, conforme a lenha da casa
    sede: 0, // 0..1, conforme a água da casa
    recado: null, // o que vai buscar hoje para casa
    doenca: null, // { nome, ate }
    imune: {}, // doença -> dia até quando está imune
    habilidades: {}, // ofício -> 0 a 100
    lavoura: 0, // trabalho posto nos campos desde a primavera
    lacos: [], // { id, valor } de -100 (rixa) a 100 (amizade de vida)
    lembrancas: [], // { ano, texto }
    rotina: null,
    campoId: null, // onde o lavrador trabalha hoje
    obraId: null, // a obra em que trabalha
    naObra: 0, // dias seguidos construindo, sem sair do canteiro
    ferramenta: 100, // vida que resta: 0 = quebrada
    ritmo: 1, // quanto o tempo e a ferramenta deixam render hoje
    cacaId: null, // o bando que está caçando
    carga: null, // 'madeira' ou 'comida', de trabalhoX/Y até entregaX/Y
    entregaX: null,
    entregaY: null,
    isolado: false, // a casa ficou sem caminho até a vila
  };
}

export function lembrar(mundo, pessoa, texto, emocao = 0) {
  if (!pessoa?.vivo) return;
  pessoa.lembrancas.push({ ano: mundo.ano, idade: pessoa.idade, texto, peso: Math.abs(emocao) });
  if (pessoa.lembrancas.length > MAXIMO_LEMBRANCAS) {
    // As lembranças mais fracas somem primeiro.
    const fraca = pessoa.lembrancas.reduce((a, b) => (b.peso < a.peso ? b : a));
    pessoa.lembrancas = pessoa.lembrancas.filter((l) => l !== fraca);
  }
  pessoa.humor = entre(pessoa.humor + emocao, 0, 100);
}

export const sentimento = (de, por) => de.lacos.find((l) => l.id === por.id)?.valor ?? 0;

function mudarLaco(de, por, quanto) {
  let laco = de.lacos.find((l) => l.id === por.id);
  if (!laco) {
    laco = { id: por.id, valor: 0 };
    de.lacos.push(laco);
    if (de.lacos.length > MAXIMO_LACOS) {
      const fraco = de.lacos.slice(0, -1).reduce((a, b) => (Math.abs(b.valor) < Math.abs(a.valor) ? b : a));
      de.lacos = de.lacos.filter((l) => l !== fraco);
    }
  }
  const antes = laco.valor;
  laco.valor = Math.round(entre(antes + quanto, -100, 100));
  return [antes, laco.valor];
}

function encontrar(mundo, a, b) {
  contato(mundo, a, b);
  const diferenca = TRACOS.reduce((soma, t) => soma + Math.abs(a.tracos[t] - b.tracos[t]), 0) / TRACOS.length;
  const pavio = (a.tracos.genioso + b.tracos.genioso) / 200;
  const briga = chance(mundo, (0.008 + pavio * pavio * 0.1 * (diferenca / 25)) * (1 - influenciaDoChefe(mundo, 'sociavel') * 0.4));
  const efeito = briga ? -(15 + sortear(mundo) * 25) : 4 - diferenca / 6 + sortear(mundo) * 3;
  const [antes, depois] = mudarLaco(a, b, efeito);
  mudarLaco(b, a, efeito);
  a.humor = entre(a.humor + (briga ? -6 : 3), 0, 100);
  b.humor = entre(b.humor + (briga ? -6 : 2), 0, 100);
  if (antes < 70 && depois >= 70) {
    lembrar(mundo, a, `Descobri em ${b.nome} uma amizade para a vida.`, 8);
    lembrar(mundo, b, `Descobri em ${a.nome} uma amizade para a vida.`, 8);
  } else if (antes > -45 && depois <= -45) {
    lembrar(mundo, a, `Rompi com ${b.nome}. Não nos falamos mais.`, -10);
    lembrar(mundo, b, `Rompi com ${a.nome}. Não nos falamos mais.`, -10);
    if (a.idade >= 15 && b.idade >= 15) {
      registrar(mundo, 'rixa', `${nomeCompleto(a)} e ${nomeCompleto(b)} romperam depois de muitas brigas.`, { pessoas: [a.id, b.id] });
    }
  }
}

function companhia(mundo, pessoa) {
  const amigos = pessoa.lacos.filter((l) => l.valor > 0);
  if (amigos.length && chance(mundo, 0.65)) {
    const amigo = buscarPessoa(mundo, escolher(mundo, amigos).id);
    if (amigo?.vivo && !amigo.isolado) return amigo;
  }
  // Alguém de idade parecida que não seja um desafeto nem more junto.
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const outro = escolher(mundo, mundo.pessoas);
    if (outro === pessoa || outro.idade < 5 || outro.isolado || outro.casaId === pessoa.casaId) continue;
    if (Math.abs(outro.idade - pessoa.idade) > (pessoa.idade < 15 ? 5 : 15)) continue;
    if (sentimento(pessoa, outro) > -20) return outro;
  }
  return null;
}

/** Cada pessoa pesa vontade e necessidade e escolhe o dia dela. */
function decidirDia(mundo, p, { igreja, sauna, salao }) {
  const casa = { atividade: 'em_casa', x: p.x, y: p.y };
  if (p.idade < 5 || p.isolado) return casa;
  if (mundo.festa && !p.doenca && chance(mundo, 0.75 + p.tracos.sociavel / 500)) {
    if (chance(mundo, 0.25)) {
      const outro = companhia(mundo, p);
      if (outro) encontrar(mundo, p, outro);
    }
    const angulo = sortear(mundo) * 2 * Math.PI;
    const raio = 1 + sortear(mundo) * 2.5;
    const meio = { x: mundo.centro.x + 0.5, y: mundo.centro.y + 0.5 };
    const roda = { x: meio.x + Math.cos(angulo) * raio, y: meio.y + Math.sin(angulo) * raio };
    return { atividade: 'festejar', ...(podeAndar(mundo, roda.x, roda.y) ? roda : meio) };
  }
  if (p.doenca) return { ...casa, atividade: 'de_cama' };
  if (p.recado) return p.recado;
  // Quem pegou no serviço da obra fica até o fim do turno.
  const daObra = ['construir', 'carregar'];
  if (turnoDeObra(mundo) && daObra.includes(p.atividade) && daObra.includes(p.rotina.atividade)) return p.rotina;
  if (bancaAberta(mundo) && p.idade >= 8 && chance(mundo, 0.12 + p.tracos.curioso / 600)) {
    return { atividade: 'comerciar', x: mundo.mercador.x, y: mundo.mercador.y };
  }
  const mauTempo = (1 - passoDoTempo(mundo)) * 60;
  const { tracos } = p;
  const acaso = () => sortear(mundo) * 30;
  const temOficio = p.rotina.atividade !== 'em_casa' && p.rotina.atividade !== 'descansar';
  const opcoes = [
    ['oficio', temOficio ? 62 + tracos.diligente * 0.35 - p.cansaco * 0.45 + p.fome * 40 + p.frio * 20 - mauTempo * (1 - tracos.coragem / 200) + acaso() : -1],
    ['visitar', p.solidao * 0.7 + tracos.sociavel * 0.35 + acaso()],
    ['rezar', tracos.devoto * 0.5 + (60 - p.humor) * 0.4 + acaso()],
    ['passear', p.tedio * 0.6 + tracos.curioso * 0.35 - (mundo.estacao === 'inverno' ? 25 : 0) - p.frio * 40 - p.fome * 30 - mauTempo * 1.5 + acaso()],
    ['descansar', p.cansaco * 0.9 + (p.idade > 60 ? 25 : 0) + p.frio * 30 + acaso()],
    ['banho', sauna ? p.cansaco * 0.55 + (mundo.estacao === 'inverno' ? 10 : 0) + acaso() : -1],
    ['historias', salao ? p.solidao * 0.4 + p.tedio * 0.4 + (mundo.estacao === 'inverno' ? 15 : 0) + acaso() : -1],
  ];
  const [escolha] = opcoes.reduce((a, b) => (b[1] > a[1] ? b : a));
  switch (escolha) {
    case 'oficio':
      return p.rotina;
    case 'visitar': {
      const outro = companhia(mundo, p);
      if (!outro) return casa;
      encontrar(mundo, p, outro);
      return { atividade: 'visitar', x: outro.x, y: outro.y };
    }
    case 'rezar':
      return igreja
        ? { atividade: 'rezar', x: igreja.x + 1, y: igreja.y + 1 }
        : { atividade: 'rezar', x: mundo.centro.x, y: mundo.centro.y };
    case 'banho':
      return { atividade: 'banho', ...porta(mundo, sauna) };
    case 'historias':
      return { atividade: 'ouvir_historias', ...porta(mundo, salao) };
    case 'passear':
      return { atividade: 'passear', ...passeio(mundo, p) };
    default:
      return { ...casa, atividade: 'descansar' };
  }
}

function passeio(mundo, p) {
  if (!mundo.caminhos.length) return { x: p.x, y: p.y };
  const { x, y } = escolher(mundo, mundo.caminhos);
  return { x: x + 0.5, y: y + 0.5 };
}

const EFEITOS = {
  // cansaço, solidão, tédio
  descansar: [-30, 4, 5],
  em_casa: [-20, 3, 5],
  de_cama: [-15, 4, 6],
  visitar: [-8, -45, -8],
  rezar: [-12, -5, 2],
  passear: [-6, 1, -45],
  festejar: [-5, -25, -25],
  comerciar: [-4, -20, -40],
  brincar: [-4, -20, -15],
  banho: [-35, -10, -10],
  ouvir_historias: [-10, -40, -35],
  aprender: [2, -4, -8],
};

export function pensarODia(mundo) {
  const lugares = Object.fromEntries(['igreja', 'sauna', 'salao'].map((tipo) => [tipo, prontas(mundo, tipo)[0]]));
  for (const p of mundo.pessoas) {
    p.rotina ??= { atividade: 'em_casa', x: p.x, y: p.y };
    const dia = decidirDia(mundo, p, lugares);
    p.atividade = dia.atividade;
    p.naObra = dia.atividade === 'construir' ? p.naObra + 1 : 0;
    p.trabalhoX = dia.x;
    p.trabalhoY = dia.y;
    p.carga = dia.carga ?? null;
    p.entregaX = dia.entrega?.x ?? null;
    p.entregaY = dia.entrega?.y ?? null;
    p.ritmo = (AO_AR_LIVRE.has(dia.atividade) ? diaUtil(mundo, p) : 1) * efeitoDaFerramenta(p);
    if (p.profissao) praticar(p);
    const [cansaco, solidao, tedio] = EFEITOS[dia.atividade] ?? [7, 3, 4];
    p.cansaco = entre(p.cansaco + cansaco, 0, 100);
    p.solidao = entre(p.solidao + solidao, 0, 100);
    p.tedio = entre(p.tedio + tedio, 0, 100);
    // O humor volta devagar ao normal da pessoa; fome e frio puxam para baixo.
    const natural = 62 + (p.tracos.sociavel - p.tracos.genioso) * 0.15 - p.fome * 45 - p.frio * 20 - p.sede * 15 - (p.doenca ? 15 : 0);
    if (dia.atividade === 'festejar') p.humor += 1.5;
    p.humor = Math.round(entre(p.humor + (natural - p.humor) * 0.03, 0, 100) * 10) / 10;
  }
}

const TRABALHO = new Set(['lavrar', 'cuidar_animais', 'pastorear', 'cortar_lenha', 'construir', 'pescar', 'fabricar', 'coletar', 'cacar', 'escrever', 'carregar', 'guardar', 'recolher']);
const AO_AR_LIVRE = new Set(['lavrar', 'pastorear', 'cortar_lenha', 'construir', 'pescar', 'coletar', 'cacar', 'carregar', 'guardar', 'recolher']);

export const habilidade = (p, oficio) => p.habilidades[oficio] ?? 5;

/** Um dia de prática: aprende-se depressa no começo e devagar depois. */
function praticar(p) {
  if (!TRABALHO.has(p.atividade)) return;
  const atual = habilidade(p, p.profissao);
  const jeito = p.talento === p.profissao ? 1.6 : 1;
  p.habilidades[p.profissao] = atual + (100 - atual) * 0.00025 * jeito;
}

/** Uma vez por mês: os filhos em idade de aprender puxam a habilidade dos pais. */
export function ensinarFilhos(mundo) {
  for (const p of mundo.pessoas) {
    if (p.idade < 8 || p.idade > 17) continue;
    for (const mestre of [buscarPessoa(mundo, p.paiId), buscarPessoa(mundo, p.maeId)]) {
      if (!mestre?.vivo || !mestre.profissao) continue;
      const sabe = habilidade(mestre, mestre.profissao);
      const atual = habilidade(p, mestre.profissao);
      if (sabe > atual) p.habilidades[mestre.profissao] = atual + (sabe - atual) * (0.005 + p.tracos.curioso / 10000);
    }
  }
}

/** Quanto rendeu o dia desta pessoa: 0 se não foi trabalhar. */
export function produtividade(p) {
  if (!TRABALHO.has(p.atividade)) return 0;
  return (0.7 + p.tracos.diligente / 200) * (0.7 + habilidade(p, p.profissao) / 150) * (1 - p.fome * 0.4) * (1 - p.sede * 0.3) *
    (0.7 + p.humor / 200) * p.ritmo;
}

/** Uma vez por ano: experiência no ofício e sonhos que se realizam. */
export function envelhecerMentes(mundo) {
  for (const p of mundo.pessoas) {
    if (p.profissao) p.anosNoOficio++;
    // Amizade e mágoa esfriam quando ninguém as alimenta.
    p.lacos = p.lacos.map((l) => ({ ...l, valor: Math.round(l.valor * 0.88) })).filter((l) => l.valor !== 0);
    if (p.idade < 15 || p.sonho.realizadoNoAno != null || !realizou(mundo, p)) continue;
    p.sonho.realizadoNoAno = mundo.ano;
    lembrar(mundo, p, `Realizei meu sonho: ${textoDoSonho(p.sonho)}.`, 20);
    registrar(mundo, 'sonho', FRASES_SONHO[p.sonho.tipo](nomeCompleto(p), p), { pessoas: [p.id] });
  }
}

const FRASES_SONHO = {
  casa_propria: (nome) => `${nome} realizou o sonho de ter a própria casa.`,
  familia_grande: (nome, p) => `${nome} sonhava com uma família grande e já tem ${p.filhos} filhos.`,
  mestre: (nome, p) => `${p.anosNoOficio > 1 ? `Depois de ${p.anosNoOficio} anos, todos` : 'Todos'} reconhecem ${nome} como mestre no ofício de ${OFICIOS[p.profissao]}.`,
  ver_o_mundo: (nome) => `${nome} voltou de uma longa viagem para além do vale, com muitas histórias.`,
  viver_em_paz: (nome, p) => `${nome} chegou aos ${p.idade} anos em paz, como sempre quis.`,
  ser_corajoso: (nome) => `${nome} atravessou as montanhas em pleno inverno, e só se fala nisso.`,
};

export const OFICIOS = {
  lavrador: 'lavrar', lenhador: 'cortar lenha', construtor: 'construir', pescador: 'pescar', pastor: 'criar animais',
  artesao: 'fabricar ferramentas', coletor: 'caçar e coletar', escriba: 'escrever', sacerdote: 'cuidar do templo',
};

function realizou(mundo, p) {
  switch (p.sonho.tipo) {
    case 'casa_propria':
      return mundo.construcoes.some((c) => c.tipo === 'casa' && c.donos.includes(p.id));
    case 'familia_grande': return p.filhos >= 5;
    case 'mestre': return p.profissao != null && habilidade(p, p.profissao) >= 75;
    case 'ver_o_mundo': return p.idade >= 18 && p.idade < 50 && chance(mundo, 0.03 + p.tracos.coragem / 2000);
    case 'viver_em_paz': return p.idade >= 62 && p.humor > 55;
    case 'ser_corajoso': return p.idade >= 18 && p.idade < 50 && chance(mundo, p.tracos.coragem / 2500);
    default: return false;
  }
}

/** Família e amigos sentem a perda, cada um na medida do laço. */
export function sentirPerda(mundo, falecido, partiu = false) {
  const verbo = partiu ? 'partiu do vale' : 'morreu';
  for (const p of mundo.pessoas) {
    let texto = null;
    let dor = 0;
    if (p.id === falecido.paiId || p.id === falecido.maeId) [texto, dor] = [`${falecido.nome}, ${falecido.sexo === 'F' ? 'minha filha' : 'meu filho'}, ${verbo}.`, 35];
    else if (falecido.conjugeId === p.id) [texto, dor] = [`${falecido.nome}, ${falecido.sexo === 'F' ? 'minha mulher' : 'meu marido'}, ${verbo}.`, 35];
    else if (p.paiId === falecido.id) [texto, dor] = [`Meu pai, ${falecido.nome}, ${verbo}.`, 25];
    else if (p.maeId === falecido.id) [texto, dor] = [`Minha mãe, ${falecido.nome}, ${verbo}.`, 25];
    else if (p.paiId != null && p.paiId === falecido.paiId) [texto, dor] = [`${falecido.nome}, ${falecido.sexo === 'F' ? 'minha irmã' : 'meu irmão'}, ${verbo}.`, 15];
    else if (sentimento(p, falecido) >= 60) [texto, dor] = [`Perdi ${falecido.nome}, ${falecido.sexo === 'F' ? 'grande amiga' : 'grande amigo'}: ${verbo}.`, 15];
    if (texto && p.idade >= 4) lembrar(mundo, p, texto, partiu ? -dor / 2 : -dor);
    if (p.lacos.some((l) => l.id === falecido.id)) p.lacos = p.lacos.filter((l) => l.id !== falecido.id);
  }
}
