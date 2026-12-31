// A vida interior de cada personagem. Ninguém é igual: cada um nasce com um
// temperamento (em parte herdado), um talento e um sonho; todo dia escolhe o
// que fazer, faz amigos e desafetos, e guarda as próprias lembranças.
import { chance, escolher, normal, sortear } from './aleatorio.js';
import { cenaDeHoje, talvezBriguem } from './brigas.js';
import { podeAndar, porta } from './passagem.js';
import { bancaAberta } from './comercio.js';
import { dorDeHoje } from './cemiterio.js';
import { contato } from './doencas.js';
import { efeitoDaFerramenta } from './ferramentas.js';
import { ajudaDosAlunos } from './guilda.js';
import { folga } from './fartura.js';
import { abalar } from './mudanca.js';
import { pesoDaMemoria, recordar, trocarHistorias } from './memoria.js';
import { diaUtil, passoDoTempo } from './tempo.js';
import { buscarPessoa, prontas } from './estado.js';
import { desejar, preparar, satisfazer, sonhar, textoDoDesejo, textoDoSonho, vontade } from './sonhos.js';
import { TRACOS, diferenca, nascerTracos, peso } from './tracos.js';
import { turnoDeObra } from './turno.js';
import { atoDeHoje, foiSe, perdeu, pesoDosSentimentos } from './afetos.js';
import { climaDeDentro, quanto, sentimentosNovos } from './sentimentos.js';

const TALENTOS = ['lavrador', 'lenhador', 'construtor', 'pescador', 'pastor', 'artesao', 'coletor', 'curandeira', 'pedreiro', 'tecelao', 'padeiro'];
const MAXIMO_LEMBRANCAS = 20;
const MAXIMO_LACOS = 10;

const entre = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));

function oficioDeCasa(mundo, pai, mae) {
  const oficios = [pai, mae].filter(Boolean).map((p) => (TALENTOS.includes(p.profissao) ? p.profissao : p.talento));
  return oficios.length ? escolher(mundo, oficios) : null;
}

/** Campos que tornam uma pessoa única. Filhos puxam aos pais, mas não são cópias. */
export function criarMente(mundo, { pai, mae } = {}) {
  const tracos = nascerTracos(mundo, pai, mae);
  // A maioria segue o ofício de casa; alguns mudam de caminho.
  const herdado = chance(mundo, 0.75) ? oficioDeCasa(mundo, pai, mae) : null;
  return {
    tracos,
    nascenca: { ...tracos }, // como era antes de a vida mexer: é o que os filhos herdam
    mudando: [], // { traco, resta, de, motivo }: ver mudanca.js
    mudancas: [],
    decisoes: [], // { ano, dia, texto, porque }
    porque: null, // o motivo do que faz hoje
    fama: 0, // -100..100, o que a vila diz: ver favores.js
    missao: null, // o que foi fazer na casa de outro: ver trocas.js
    preparo: 0, // 0..100, para os planos que pedem anos
    roupa: 0, // vida da roupa de lã; 0 = só peles
    comPao: false,
    guilda: null, // { titulo: 'mestre' | 'instrutor', oficio, desde, alunos }: ver guilda.js
    aprendendo: null, // { mestreId, oficio, desde, aulas }
    formado: false, // já terminou de aprender com um mestre
    convite: null, // o último da guilda: { ano, resposta, porque }
    aula: null, // a de hoje
    comQuem: null, // com quem está hoje
    porcao: 1, // 0,7..1: quanto do prato normal se serve em casa
    talento: herdado ?? escolher(mundo, TALENTOS),
    vigor: Math.round(entre(normal(mundo, 1, 0.18), 0.5, 1.5) * 100) / 100, // saúde de nascença
    sonho: sonhar(mundo, tracos, (tipo) => tipo !== 'sem_inimigos'),
    sonhosRealizados: [], // { tipo, ano }
    desejo: null, // { tipo, alvoId, ate }: a vontade destes dias
    briga: null, // a cena em curso: { ate, comId, atividade, x, y, ferido }
    luto: null, // { tumuloDe, enterroAte, visitaAte, ate, lugar }
    brigaCom: null, // com quem discute, luta ou faz as pazes hoje
    ...sentimentosNovos(), // o que sente, as datas que doem e o gesto em curso: ver sentimentos.js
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
    lembrancas: [], // { ano, idade, texto, peso, tom, comId }: o que viveu na própria pele
    historias: [], // { id do fato, como: 'viveu' | 'ouviu' | 'leu', deId, ano, nitidez }: ver memoria.js
    licoes: {}, // tema -> 0..1, o que essas histórias ensinaram
    recordacao: null, // o que está na cabeça nestes dias: { texto, ano, tom, ate }
    rotina: null,
    campoId: null, // onde o lavrador trabalha hoje
    obraId: null, // a obra em que trabalha
    naObra: 0, // dias seguidos construindo, sem sair do canteiro
    ferramenta: 0, // vida que resta: 0 = quebrada ou nenhuma
    material: 'pedra', // de que é a ferramenta: 'pedra' ou 'ferro'
    jazidaId: null, // onde o pedreiro trabalha
    cuidado: null, // o que a curandeira faz nestes dias: { doenteId, ervaId, ate, rotina }
    ritmo: 1, // quanto o tempo e a ferramenta deixam render hoje
    cacaId: null, // o bando que está caçando
    carga: null, // 'madeira' ou 'comida', de trabalhoX/Y até entregaX/Y
    entregaX: null,
    entregaY: null,
    isolado: false, // a casa ficou sem caminho até a vila
  };
}

export function lembrar(mundo, pessoa, texto, emocao = 0, { comId = null } = {}) {
  if (!pessoa?.vivo) return;
  // O que se repete não ocupa dois lugares: fica a vez mais recente.
  pessoa.lembrancas = pessoa.lembrancas.filter((l) => l.texto !== texto);
  pessoa.lembrancas.push({ ano: mundo.ano, idade: pessoa.idade, texto, peso: Math.abs(emocao), tom: Math.sign(emocao), comId });
  if (pessoa.lembrancas.length > MAXIMO_LEMBRANCAS) {
    // As lembranças mais fracas somem primeiro.
    const fraca = pessoa.lembrancas.reduce((a, b) => (b.peso < a.peso ? b : a));
    pessoa.lembrancas = pessoa.lembrancas.filter((l) => l !== fraca);
  }
  pessoa.humor = entre(pessoa.humor + emocao, 0, 100);
}

export const sentimento = (de, por) => de.lacos.find((l) => l.id === por.id)?.valor ?? 0;

export function mudarLaco(de, por, quanto) {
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

/** Os parecidos se dão bem; os opostos se cansam um do outro a cada conversa. */
const DIFERENCA_COMUM = 28; // entre duas pessoas quaisquer

function encontrar(mundo, a, b) {
  contato(mundo, a, b);
  if (talvezBriguem(mundo, a, b)) return;
  const simpatia = (DIFERENCA_COMUM - diferenca(a, b)) * 0.4 + (a.fama + b.fama) * 0.012;
  const conversa = 1.5 + simpatia + (sortear(mundo) - 0.5) * 4;
  // Quem é sociável faz amigos mais depressa; quem tem empatia se irrita menos.
  const efeito = (p) => conversa * (conversa > 0 ? peso(p, 'sociavel') : 2 - peso(p, 'empatia'));
  const [antes, depois] = mudarLaco(a, b, efeito(a));
  mudarLaco(b, a, efeito(b));
  a.humor = entre(a.humor + (conversa > 0 ? 3 : -1), 0, 100);
  b.humor = entre(b.humor + (conversa > 0 ? 2 : -1), 0, 100);
  if (antes < 70 && depois >= 70) {
    lembrar(mundo, a, `Descobri em ${b.nome} uma amizade para a vida.`, 8, { comId: b.id });
    lembrar(mundo, b, `Descobri em ${a.nome} uma amizade para a vida.`, 8, { comId: a.id });
  } else if (antes > -20 && depois <= -20) {
    lembrar(mundo, a, `Não suporto o jeito de ${b.nome}.`, -4, { comId: b.id });
  }
  if (conversa > 0) trocarHistorias(mundo, a, b);
}

function companhia(mundo, pessoa) {
  const querido = buscarPessoa(mundo, pessoa.desejo?.alvoId);
  if (querido?.vivo && !querido.isolado && sentimento(pessoa, querido) > -20 && chance(mundo, 0.7)) return querido;
  const amado = pessoa.sentimentos.find((s) => s.tipo === 'amor' && s.forca >= 40 && s.alvoId != null);
  const longe = amado && buscarPessoa(mundo, amado.alvoId);
  if (longe?.vivo && !longe.isolado && longe.casaId !== pessoa.casaId && chance(mundo, amado.forca / 180)) return longe;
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
function decidirDia(mundo, p, { igreja, sauna, salao }, aperto) {
  const casa = { atividade: 'em_casa', x: p.x, y: p.y };
  const por = (dia, porque) => { p.porque = porque; return dia; };
  p.porque = null;
  p.brigaCom = null;
  if (p.idade < 5 || p.isolado) return casa;
  const cena = cenaDeHoje(mundo, p);
  if (cena) return por(cena, cena.atividade === 'fazer_as_pazes' ? 'cansou de guardar mágoa' : 'a conversa azedou');
  const dor = dorDeHoje(mundo, p);
  if (dor && !(p.aula && dor.atividade === 'visitar_tumulo')) return por(dor, 'a saudade pesou'); // quem tem aula marcada visita depois
  if (mundo.festa && !p.doenca && chance(mundo, 0.72 + p.tracos.sociavel / 400)) {
    if (chance(mundo, 0.25)) {
      const outro = companhia(mundo, p);
      if (outro) encontrar(mundo, p, outro);
    }
    p.porque = `é dia de ${mundo.festa.nome.replace(/^Festa/, 'festa').replace(/^Casamento/, 'casamento')}`;
    const angulo = sortear(mundo) * 2 * Math.PI;
    const raio = 1 + sortear(mundo) * 2.5;
    const meio = { x: mundo.centro.x + 0.5, y: mundo.centro.y + 0.5 };
    const roda = { x: meio.x + Math.cos(angulo) * raio, y: meio.y + Math.sin(angulo) * raio };
    return { atividade: 'festejar', ...(podeAndar(mundo, roda.x, roda.y) ? roda : meio) };
  }
  if (p.doenca) return por({ ...casa, atividade: 'de_cama' }, `está com ${p.doenca.nome}`);
  if (p.recado) return por(p.recado, FALTA_EM_CASA[p.recado.atividade]);
  if (p.missao) return por(p.missao, p.missao.porque);
  if (p.aula) return por(p.aula, p.aula.porque);
  // Quem pegou no serviço da obra fica até o fim do turno.
  const daObra = ['construir', 'carregar'];
  if (turnoDeObra(mundo) && daObra.includes(p.atividade) && daObra.includes(p.rotina.atividade)) return por(p.rotina, 'a obra não pode parar no meio');
  // Obra é necessidade da vila: quem está nela deixa o coração para depois.
  const gesto = daObra.includes(p.rotina.atividade) ? null : atoDeHoje(mundo, p);
  if (gesto) return por(gesto, gesto.porque);
  if (bancaAberta(mundo) && p.idade >= 8 && chance(mundo, 0.05 + p.tracos.curioso / 350 + (p.desejo?.tipo === 'mercador' ? 0.5 : 0))) {
    p.porque = 'quis ver o que o mercador trouxe';
    return { atividade: 'comerciar', x: mundo.mercador.x, y: mundo.mercador.y };
  }
  const mauTempo = (1 - passoDoTempo(mundo)) * 60;
  const { tracos } = p;
  const acaso = () => sortear(mundo) * 30;
  const daComida = DA_COMIDA.has(p.profissao);
  const temOficio = p.rotina.atividade !== 'em_casa' && p.rotina.atividade !== 'descansar';
  // O temperamento entra pelo que tem de diferente da média: por isso ninguém vive igual.
  const de = (traco, forca) => (tracos[traco] - 50) * forca;
  // Cada parcela é [quanto, por quê]; a que mais pesou é o motivo que a ficha mostra.
  const opcoes = [
    ['oficio', temOficio, [[80], [de('diligente', 0.6), 'gosta de ver o serviço feito'], [de('ambicao', 0.2), 'quer ir mais longe no ofício'], [-p.cansaco * 0.45], [p.fome * 40, 'falta comida em casa'], [daComida ? aperto * 35 : 0, 'a comida guardada na vila está curta'], [p.frio * 20, 'a casa está fria'], [-mauTempo * (1 - tracos.coragem / 160)]]],
    ['visitar', true, [[17], [p.solidao * 0.7, 'andava só'], [de('sociavel', 0.6), 'gosta de companhia']]],
    ['rezar', true, [[25], [de('devoto', 0.8), 'a fé é grande'], [(60 - p.humor) * 0.4, 'anda de coração pesado']]],
    ['passear', true, [[17], [p.tedio * 0.6, 'cansou da mesma rotina'], [de('curioso', 0.6), 'gosta de descobrir coisas'], [mundo.estacao === 'inverno' ? -25 : 0], [-p.frio * 40 - p.fome * 30 - mauTempo * 1.5]]],
    ['descansar', true, [[p.cansaco * 0.9, 'o corpo pediu descanso'], [-de('diligente', 0.2), 'não tem pressa de trabalhar'], [p.idade > 60 ? 25 : 0, 'a idade já pesa'], [p.frio * 30, 'fazia frio demais lá fora']]],
    ['banho', sauna, [[p.cansaco * 0.55, 'o corpo estava cansado'], [mundo.estacao === 'inverno' ? 10 : 0, 'queria se aquecer']]],
    ['historias', salao, [[p.solidao * 0.4, 'andava só'], [p.tedio * 0.4, 'queria se distrair'], [de('curioso', 0.3), 'gosta de uma boa história'], [mundo.estacao === 'inverno' ? 15 : 0, 'as noites de inverno são longas']]],
  ].filter(([, pode]) => pode).map(([escolha, , parcelas]) => {
    const { doDesejo, doSonho } = vontade(p, escolha);
    if (doDesejo) parcelas.push([doDesejo, `queria ${textoDoDesejo(mundo, p) ?? 'isso'}`]);
    if (doSonho) parcelas.push([doSonho, `sonha em ${textoDoSonho(p.sonho)}`]);
    const memoria = pesoDaMemoria(mundo, p, escolha);
    if (memoria) parcelas.push([memoria, 'não esquece o que já passou']);
    parcelas.push(...pesoDosSentimentos(mundo, p, escolha));
    return [escolha, acaso() + parcelas.reduce((s, [n]) => s + n, 0), parcelas];
  });
  const [escolha, , parcelas] = opcoes.reduce((a, b) => (b[1] > a[1] ? b : a));
  const motivo = parcelas.filter(([n, texto]) => texto && n > 4).toSorted((a, b) => b[0] - a[0])[0];
  p.porque = motivo?.[1] ?? { oficio: 'era dia de trabalho', visitar: 'deu vontade de conversar', rezar: 'é o costume' }[escolha] ?? 'deu vontade';
  switch (escolha) {
    case 'oficio':
      return p.rotina;
    case 'visitar': {
      const outro = companhia(mundo, p);
      if (!outro) return casa;
      encontrar(mundo, p, outro);
      return { atividade: 'visitar', x: outro.x, y: outro.y, comQuem: outro.id };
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

const FALTA_EM_CASA = { buscar_agua: 'a água de casa está no fim', buscar_comida: 'a despensa está baixa', buscar_lenha: 'a lenha de casa está no fim', buscar_pao: 'acabou o pão em casa', cuidar_da_horta: 'a horta pede mão', cuidar_das_galinhas: 'era a sua vez de tratar das galinhas' };

function passeio(mundo, p) {
  if (!mundo.caminhos.length) return { x: p.x, y: p.y };
  const { x, y } = escolher(mundo, mundo.caminhos);
  return { x: x + 0.5, y: y + 0.5 };
}

const DA_COMIDA = new Set(['lavrador', 'pescador', 'coletor', 'pastor']);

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
  aprender_oficio: [4, -10, -10],
  ensinar: [5, -12, -6],
  discutir: [4, -5, -10],
  brigar: [12, -5, -10],
  enterrar: [2, -10, 0],
  visitar_tumulo: [-4, -8, 0],
  fazer_as_pazes: [-4, -25, -10],
  chorar: [-10, 4, 3],
  desabafar: [-6, -35, -8],
  escutar: [2, -20, -5],
  consolar: [2, -20, -6],
  ser_consolado: [-8, -35, -5],
  declarar: [3, -15, -30],
  ouvir_declaracao: [0, -15, -25],
  pedir_perdao: [2, -10, -10],
  ouvir_desculpas: [0, -10, -8],
  namorar: [-10, -45, -30],
  cuidar_da_horta: [4, 1, -10],
  cuidar_das_galinhas: [2, 0, -10],
  trocar: [2, -12, -12],
  pedir_ajuda: [2, -5, -5],
  cuidar_de_vizinho: [8, -20, -5],
};

export function pensarODia(mundo) {
  const lugares = Object.fromEntries(['igreja', 'sauna', 'salao'].map((tipo) => [tipo, prontas(mundo, tipo)[0]]));
  const aperto = Math.max(0, Math.min(1, 1 - folga(mundo)));
  for (const p of mundo.pessoas) {
    p.rotina ??= { atividade: 'em_casa', x: p.x, y: p.y };
    desejar(mundo, p);
    recordar(mundo, p);
    const dia = decidirDia(mundo, p, lugares, aperto);
    preparar(p, dia.atividade);
    satisfazer(p, dia.atividade, { trabalhou: TRABALHO.has(dia.atividade), comQuem: dia.comQuem });
    p.atividade = dia.atividade;
    p.comQuem = dia.comQuem ?? null;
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
    const natural = 62 + (p.tracos.sociavel - p.tracos.genioso) * 0.18 - p.fome * 45 - p.frio * 20 - p.sede * 15 - (p.doenca ? 15 : 0) + (p.comPao ? 2 : 0) + p.fama * 0.04 + climaDeDentro(p);
    if (dia.atividade === 'festejar') p.humor += 1.5;
    p.humor = Math.round(entre(p.humor + (natural - p.humor) * 0.03, 0, 100) * 10) / 10;
  }
}

const TRABALHO = new Set(['lavrar', 'cuidar_animais', 'pastorear', 'cortar_lenha', 'construir', 'pescar', 'fabricar', 'coletar', 'cacar', 'escrever', 'carregar', 'guardar', 'recolher', 'colher_ervas', 'preparar_remedios', 'tratar', 'quebrar_pedra', 'moer', 'assar', 'tecer', 'tosquiar', 'defumar']);
const AO_AR_LIVRE = new Set(['lavrar', 'pastorear', 'cortar_lenha', 'construir', 'pescar', 'coletar', 'cacar', 'carregar', 'guardar', 'recolher', 'colher_ervas', 'quebrar_pedra', 'tosquiar']);

export const habilidade = (p, oficio) => p.habilidades[oficio] ?? 5;

/** Um dia de prática: aprende-se depressa no começo e devagar depois. */
function praticar(p) {
  if (!TRABALHO.has(p.atividade)) return;
  const atual = habilidade(p, p.profissao);
  const jeito = p.talento === p.profissao ? 1.6 : 1;
  p.habilidades[p.profissao] = atual + (100 - atual) * 0.00025 * jeito * peso(p, 'ambicao');
}

/** Uma vez por mês: os filhos em idade de aprender puxam a habilidade dos pais. */
export function ensinarFilhos(mundo) {
  for (const p of mundo.pessoas) {
    if (p.idade < 8 || p.idade > 17) continue;
    for (const mestre of [buscarPessoa(mundo, p.paiId), buscarPessoa(mundo, p.maeId)]) {
      if (!mestre?.vivo || !mestre.profissao) continue;
      const sabe = habilidade(mestre, mestre.profissao);
      const atual = habilidade(p, mestre.profissao);
      if (sabe > atual) p.habilidades[mestre.profissao] = atual + (sabe - atual) * 0.01 * peso(p, 'curioso');
    }
  }
}

/** Quanto rendeu o dia desta pessoa: 0 se não foi trabalhar. */
export function produtividade(p) {
  if (!TRABALHO.has(p.atividade)) return 0;
  return 0.95 * peso(p, 'diligente') * (0.7 + habilidade(p, p.profissao) / 150) * (p.comPao ? 1.03 : 1) * ajudaDosAlunos(p) * (1 - p.fome * 0.4) * (1 - p.sede * 0.3) *
    (0.7 + p.humor / 200) * p.ritmo;
}

/** Uma vez por ano: experiência no ofício e afetos que esfriam. */
export function envelhecerMentes(mundo) {
  for (const p of mundo.pessoas) {
    if (p.profissao) p.anosNoOficio++;
    // Amizade e mágoa esfriam quando ninguém as alimenta.
    p.lacos = p.lacos.map((l) => ({ ...l, valor: Math.round(l.valor * 0.88) })).filter((l) => l.valor !== 0);
  }
}

/** Perder um filho ou o par muda a pessoa, cada uma para o seu lado. */
function marcarLuto(mundo, p, falecido) {
  if (!chance(mundo, 0.6)) return;
  const [traco, quanto] = escolher(mundo, [['devoto', p.tracos.devoto >= 45 ? 9 : -9], ['sociavel', -9], ['empatia', 8], ['genioso', p.tracos.empatia >= 50 ? -7 : 8], ['coragem', p.tracos.coragem >= 50 ? 7 : -7]]);
  abalar(mundo, p, traco, quanto, `perder ${falecido.nome}`);
}

/** Família e amigos sentem a perda, cada um na medida do laço. */
export function sentirPerda(mundo, falecido, partiu = false) {
  foiSe(mundo, falecido);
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
    if (texto && p.idade >= 4) {
      lembrar(mundo, p, texto, -(partiu ? dor / 2 : dor) / peso(p, 'devoto'), { comId: falecido.id });
      const lado = p.id === falecido.paiId || p.id === falecido.maeId ? 'filho' : falecido.conjugeId === p.id || p.viuvezDia === mundo.diaTotal ? 'par'
        : p.paiId === falecido.id || p.maeId === falecido.id ? 'pai' : p.paiId != null && p.paiId === falecido.paiId ? 'irmao' : 'amigo';
      perdeu(mundo, p, falecido, lado, partiu);
    }
    if (dor >= 35 && !partiu) marcarLuto(mundo, p, falecido);
    if (p.lacos.some((l) => l.id === falecido.id)) p.lacos = p.lacos.filter((l) => l.id !== falecido.id);
  }
}
