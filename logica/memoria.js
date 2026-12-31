// O que a vila lembra. Um fato é um acontecimento que vale a pena contar: quem estava lá
// o viveu; os outros ouvem de alguém ou leem no livro do escriba. A lembrança vai perdendo
// a nitidez, volta a ficar viva quando se conta, e some se ninguém contar. O que se lembra
// muda o que se faz: quem viu a fome capricha na lavoura, quem viu a peste evita visitas.
import { chance, escolher, inteiro, sortear } from './aleatorio.js';
import { lembrarDoTumulo } from './cemiterio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { buscarPessoa, nomeCompleto, registrar } from './estado.js';
import { lembrar, mudarLaco } from './mente.js';
import { sonharDepoisDe } from './sonhos.js';

const IDADE_DE_LEMBRAR = 6;
const MAXIMO_HISTORIAS = 16;
const MAXIMO_DO_ESCRIBA = 40;
const MAXIMO_FATOS = 240;
const ESQUECIDA = 0.15; // abaixo disso a lembrança some
const DE_OUVIR = 0.55; // quanto uma história ouvida ou lida pesa, perto de tê-la vivido
const ANOS_PARA_RECONTAR = 12;
const DIA_JOL = 290;

const dias = ({ ano, dia }) => (ano - 1) * DIAS_POR_ANO + dia;
const maiuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

// --- Os fatos ------------------------------------------------------------

const ACIDENTES = new Set(['arvore', 'queda', 'afogamento', 'caca', 'coice']);

/**
 * tipo do registro -> { tema, impacto 0..100, tom -1..1, titulo, deTodos }.
 * O título completa a frase "contou…". Sem `deTodos`, só soube na hora quem é chegado aos envolvidos.
 */
const FATOS = {
  fundacao: () => ({ tema: 'origem', impacto: 100, tom: 1, titulo: 'como tudo começou, com dois casais e nenhuma casa em volta', deTodos: true }),
  // O dia em que o último andaime sai é história que se conta.
  estatua: ({ ano, texto }) => texto.startsWith('Na hora das histórias') && ({ tema: 'origem', impacto: 45, tom: -1, titulo: `a pergunta sobre o rosto dos fundadores, no ano ${ano}`, deTodos: true }),
  visitante: ({ ano }) => ({ tema: 'origem', impacto: 80, tom: -1, titulo: `a chegada do estranho das estátuas, no ano ${ano}`, deTodos: true }),
  fundadores: ({ ano }) => ({ tema: 'origem', impacto: 70, tom: -1, titulo: `a despedida do último dos fundadores, no ano ${ano}`, deTodos: true }),
  primeiro_nascimento: ({ texto }) => ({ tema: 'origem', impacto: 60, tom: 1, titulo: `o nascimento de ${texto.split(' é ')[0]}, a primeira criança daqui`, deTodos: true }),
  primeiro_casamento: ({ texto }) => ({ tema: 'origem', impacto: 45, tom: 1, titulo: `o casamento de ${texto.split(':')[0]}, o primeiro entre filhos da vila`, deTodos: true }),
  fome: ({ ano }) => ({ tema: 'fome', impacto: 90, tom: -1, titulo: `a fome do ano ${ano}`, deTodos: true }),
  rebanho: ({ ano }) => ({ tema: 'fome', impacto: 60, tom: -1, titulo: `o ano ${ano}, em que foi preciso abater o próprio rebanho`, deTodos: true }),
  colheita: ({ ano, texto }) => (texto.startsWith('Colheita farta') ? { tema: 'fartura', impacto: 40, tom: 1, titulo: `a colheita farta do ano ${ano}`, deTodos: true }
    : { tema: 'fome', impacto: 50, tom: -1, titulo: `${texto.startsWith('A geada') ? 'a geada' : 'a colheita fraca'} do ano ${ano}`, deTodos: true }),
  tempestade: ({ ano }) => ({ tema: 'fome', impacto: 35, tom: -1, titulo: `a tempestade do ano ${ano}`, deTodos: true }),
  inverno: ({ ano }) => ({ tema: 'frio', impacto: 60, tom: -1, titulo: `o inverno rigoroso do ano ${ano}`, deTodos: true }),
  epidemia: ({ ano, texto }) => {
    const mortes = Number(texto.match(/(\d+) morreram/)?.[1] ?? (texto.includes('Uma pessoa morreu') ? 1 : 0));
    return { tema: 'doenca', impacto: Math.min(100, 50 + mortes * 6), tom: -1, titulo: `a ${texto.match(/^A (.+?) passou/)?.[1] ?? 'doença'} do ano ${ano}`, deTodos: true };
  },
  lobos: ({ ano }) => ({ tema: 'lobos', impacto: 45, tom: -1, titulo: `a noite dos lobos, no ano ${ano}`, deTodos: true }),
  incendio: ({ ano, texto }) => ({ tema: 'fogo', impacto: 60, tom: -1, titulo: `o incêndio da casa da família ${texto.match(/família (.+?)\. /)?.[1] ?? 'vizinha'}, no ano ${ano}`, deTodos: true }),
  chefe: ({ ano, texto }) => (texto.startsWith('A vila perdeu') ? { tema: 'chefia', impacto: 40, tom: -1, titulo: `como a vila perdeu a confiança em ${texto.match(/confiança em (.+)\.$/)?.[1]}`, deTodos: true }
    : { tema: 'chefia', impacto: texto.includes('primeira vez') ? 60 : 40, tom: 1, titulo: `a assembleia do ano ${ano}`, deTodos: true }),
  briga: ({ ano }, gente) => gente.length === 2 && { tema: 'briga', impacto: 30, tom: -1, titulo: `a briga de ${gente[0].nome} e ${gente[1].nome}, no ano ${ano}` },
  sonho: ({ ano, texto }, [p]) => {
    if (!p || !/longa viagem para além do vale|atravessou as montanhas/.test(texto)) return null;
    return { tema: 'facanha', impacto: 60, tom: 1, titulo: texto.includes('montanhas') ? `como ${p.nome} atravessou as montanhas no inverno do ano ${ano}` : `a viagem de ${p.nome} para além do vale, no ano ${ano}`, deTodos: true };
  },
  morte: ({ ano }, [p], mundo) => {
    if (!p) return null;
    const conhecido = p.fundador || mundo.chefes.some((c) => c.id === p.id) || mundo.escriba.lista.some((e) => e.id === p.id && !e.interino);
    if (!conhecido && !ACIDENTES.has(p.causa)) return null;
    const base = { tema: ACIDENTES.has(p.causa) ? 'perigo' : 'gente', causa: p.causa, impacto: conhecido ? 55 : 45, tom: -1, titulo: `a morte de ${p.nome}, no ano ${ano}` };
    return conhecido ? { ...base, deTodos: true } : base;
  },
};

function fatoDe(mundo, evento) {
  const gente = evento.pessoas.map((id) => buscarPessoa(mundo, id)).filter(Boolean);
  let dados = null;
  if (evento.tipo in FATOS) dados = FATOS[evento.tipo](evento, gente, mundo);
  else if (/^porte_/.test(evento.tipo)) dados = { tema: 'obra', impacto: 45, tom: 1, titulo: `o ano ${evento.ano}, em que o lugar virou ${evento.tipo.slice(6)}`, deTodos: true };
  else if (/^primeir[oa]_/.test(evento.tipo)) {
    const obra = evento.texto.match(/^A vila ganhou (uma?) (.+?), /);
    dados = { tema: 'obra', impacto: 35, tom: 1, deTodos: true,
      titulo: obra ? `como se fez ${obra[1] === 'uma' ? 'a primeira' : 'o primeiro'} ${obra[2]}, no ano ${evento.ano}`
        : { primeira_curandeira: 'como a vila teve curandeira', primeira_pedra: 'como se tiraram as primeiras pedras', primeira_minerio: 'como se achou ferro no brejo', primeira_guilda: 'como nasceu a Guilda de Mestres', primeira_horta: 'como se abriu a primeira horta', primeira_galinha: 'como vieram as primeiras galinhas' }[evento.tipo] ?? 'como a vila cresceu' };
  }
  if (!dados) return null;
  const { deTodos = false, ...resto } = dados;
  return [{ id: evento.id, ano: evento.ano, dia: evento.dia, texto: evento.texto, pessoas: evento.pessoas, contado: null, ...resto }, deTodos];
}

const buscarFato = (mundo, id) => mundo.fatos.find((f) => f.id === id);
const limite = (mundo, p) => (p.id === mundo.escriba.titularId ? MAXIMO_DO_ESCRIBA : MAXIMO_HISTORIAS);
const duas = (n) => Math.round(n * 100) / 100;

/** Junta um fato aos outros. Uma briga que recomeça é a mesma história, que só fica maior. */
function juntarFato(mundo, fato) {
  const antes = fato.tema === 'briga' && mundo.fatos.find((f) => f.tema === 'briga' && f.pessoas.every((id) => fato.pessoas.includes(id)));
  if (!antes) {
    mundo.fatos.push(fato);
    return fato;
  }
  antes.desde ??= antes.ano;
  const [a, b] = antes.pessoas.map((id) => buscarPessoa(mundo, id)?.nome);
  return Object.assign(antes, { ano: fato.ano, dia: fato.dia, texto: fato.texto, impacto: Math.min(50, antes.impacto + 5),
    titulo: antes.desde === fato.ano ? `as brigas de ${a} e ${b}, no ano ${fato.ano}` : `as brigas de ${a} e ${b}, do ano ${antes.desde} ao ${fato.ano}` });
}

/** Guarda a história, ou a deixa mais viva se a pessoa já a sabia. Devolve se era nova. */
function saber(mundo, p, fato, como, nitidez, deId = null) {
  if (p.idade < IDADE_DE_LEMBRAR) return false;
  const antiga = p.historias.find((h) => h.id === fato.id);
  if (antiga) antiga.nitidez = duas(Math.max(antiga.nitidez, Math.min(1, antiga.nitidez + nitidez * 0.2)));
  else {
    p.historias.push({ id: fato.id, como, deId, ano: mundo.ano, nitidez: duas(nitidez) });
    if (p.historias.length > limite(mundo, p)) {
      const valor = (h) => (buscarFato(mundo, h.id)?.impacto ?? 0) * h.nitidez * (h.como === 'viveu' ? 1 : DE_OUVIR);
      const fraca = p.historias.reduce((a, b) => (valor(b) < valor(a) ? b : a));
      p.historias = p.historias.filter((h) => h !== fraca);
    }
  }
  aprenderComElas(mundo, p);
  return !antiga && p.historias.some((h) => h.id === fato.id);
}

const parentes = (a, b) => [a.paiId, a.maeId, a.conjugeId].includes(b.id) || [b.paiId, b.maeId].includes(a.id) || (a.maeId != null && a.maeId === b.maeId);

/** No fim do dia: o que aconteceu de notável fica com quem estava lá. */
export function guardarOAcontecido(mundo) {
  const novos = [];
  for (let i = mundo.eventos.length - 1; i >= 0 && mundo.eventos[i].id > mundo.ultimoFato; i--) novos.unshift(mundo.eventos[i]);
  if (!novos.length) return;
  mundo.ultimoFato = novos.at(-1).id;
  for (const evento of novos) {
    const achado = fatoDe(mundo, evento);
    if (!achado) continue;
    const [novo, deTodos] = achado;
    const fato = juntarFato(mundo, novo);
    const envolvidos = fato.pessoas.map((id) => buscarPessoa(mundo, id)).filter(Boolean);
    for (const p of mundo.pessoas) {
      const perto = deTodos || envolvidos.some((q) => q === p || parentes(p, q) || p.lacos.some((l) => l.id === q.id && l.valor >= 30));
      if (perto) saber(mundo, p, fato, 'viveu', 1);
    }
  }
}

// --- Contar, ouvir e ler -------------------------------------------------

/** O efeito de ouvir uma história pela primeira vez. */
function impressionar(mundo, p, fato, quem) {
  if (fato.tema === 'briga') {
    // A mágoa dos pais passa um pouco para os filhos.
    const [a, b] = fato.pessoas;
    for (const [meu, outro] of [[a, b], [b, a]]) {
      const rival = buscarPessoa(mundo, outro);
      if ([p.paiId, p.maeId].includes(meu) && rival?.vivo && rival.id !== p.id && !parentes(p, rival)) mudarLaco(p, rival, -8);
    }
  }
  if (fato.tema === 'facanha' && p.idade < 18 && !fato.pessoas.includes(p.id) && chance(mundo, 0.15 + p.tracos.coragem / 400)) {
    if (sonharDepoisDe(mundo, p, fato.titulo.includes('montanhas') ? 'ser_corajoso' : 'ver_o_mundo')) {
      lembrar(mundo, p, `${quem.nome} me contou ${fato.titulo}. Quero viver algo assim.`, 8, { comId: quem.id });
    }
  }
}

function contar(mundo, quem, ouvinte, fato) {
  const minha = quem.historias.find((h) => h.id === fato.id);
  if (!minha) return false;
  const nova = saber(mundo, ouvinte, fato, 'ouviu', Math.max(0.3, minha.nitidez * 0.85), quem.id);
  // Quem conta também refresca a própria memória.
  minha.nitidez = duas(Math.min(1, minha.nitidez + 0.02));
  if (nova) impressionar(mundo, ouvinte, fato, quem);
  return nova;
}

/** Uma história que um sabe e o outro não, de preferência a mais marcante. */
function escolherHistoria(mundo, quem, ouvinte) {
  const sabidas = new Set(ouvinte.historias.map((h) => h.id));
  let melhor = null;
  let maior = 0;
  for (const h of quem.historias) {
    if (sabidas.has(h.id)) continue;
    const fato = buscarFato(mundo, h.id);
    const nota = fato.impacto * h.nitidez * (0.4 + sortear(mundo));
    if (nota > maior) [maior, melhor] = [nota, fato];
  }
  return melhor;
}

/** Numa conversa, às vezes um conta ao outro algo que o outro não sabia. */
export function trocarHistorias(mundo, a, b) {
  if (!chance(mundo, 0.12)) return;
  const [quem, ouvinte] = a.historias.length >= b.historias.length ? [a, b] : [b, a];
  if (ouvinte.idade < IDADE_DE_LEMBRAR) return;
  const fato = escolherHistoria(mundo, quem, ouvinte);
  if (fato) contar(mundo, quem, ouvinte, fato);
}

/** No salão, quem mais sabe conta para os que foram ouvir. */
export function contarNoSalao(mundo) {
  const roda = mundo.pessoas.filter((p) => p.atividade === 'ouvir_historias');
  if (roda.length < 2) return;
  const quem = roda.reduce((a, b) => (b.historias.length > a.historias.length ? b : a));
  for (const p of roda) {
    if (p === quem || !chance(mundo, 0.15)) continue;
    const fato = escolherHistoria(mundo, quem, p);
    if (fato) contar(mundo, quem, p, fato);
  }
}

/** Uma vez por mês: em casa os velhos contam às crianças, e quem sabe ler abre o livro. */
export function contarEmCasa(mundo) {
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  for (const p of mundo.pessoas) {
    if (p.idade < IDADE_DE_LEMBRAR) continue;
    if (p.idade < 18 && chance(mundo, 0.2)) {
      const mais = porCasa.get(p.casaId).filter((q) => q.idade >= 25 && q.historias.length);
      const quem = mais.length ? mais.reduce((a, b) => (b.idade > a.idade ? b : a)) : null;
      const fato = quem && escolherHistoria(mundo, quem, p);
      if (fato) contar(mundo, quem, p, fato);
    }
    if ((p.id === mundo.escriba.titularId || p.aprendiz) && mundo.fatos.length && chance(mundo, 0.6)) {
      // Uma página ao acaso: é assim que volta o que ninguém mais contava.
      saber(mundo, p, escolher(mundo, mundo.fatos), 'leu', 0.7);
    }
  }
}

/** Na noite do Jól a vila se junta e alguém de idade conta uma história antiga. */
export function noiteDeHistorias(mundo) {
  if (mundo.dia !== DIA_JOL || !mundo.festa) return;
  const passou = (f) => mundo.ano - f.ano >= 5 && (f.contado == null || mundo.ano - f.contado >= ANOS_PARA_RECONTAR);
  let melhor = null;
  let maior = 0;
  for (const p of mundo.pessoas) {
    if (p.idade < 40 || p.doenca || p.isolado) continue;
    for (const h of p.historias) {
      const fato = buscarFato(mundo, h.id);
      if (!passou(fato) || fato.tema === 'briga') continue;
      const nota = fato.impacto * h.nitidez * (h.como === 'viveu' ? 1.3 : 1) * (0.5 + p.idade / 100) * (0.6 + sortear(mundo) * 0.8) * (p.id === mundo.ultimoContador ? 0.4 : 1);
      if (nota > maior) [maior, melhor] = [nota, { p, h, fato }];
    }
  }
  if (!melhor) return;
  const { p: quem, h, fato } = melhor;
  fato.contado = mundo.ano;
  mundo.ultimoContador = quem.id;
  for (const p of mundo.pessoas) {
    if (p !== quem && !p.doenca && !p.isolado && chance(mundo, 0.7)) contar(mundo, quem, p, fato);
  }
  const fonte = buscarPessoa(mundo, h.deId);
  const como = h.como === 'viveu' ? escolher(mundo, ['Falou como quem esteve lá.', 'Viu com os próprios olhos, e a voz tremia.', 'As crianças não piscavam.', 'Quem também viveu aquilo ficou calado.', 'Os mais velhos corrigiam um detalhe e outro.', 'Ninguém se levantou até o fim.', 'Parou no meio, e só continuou depois de um gole.', 'Lembrava até do vento que fazia.'])
    : h.como === 'leu' ? escolher(mundo, ['Tinha lido neste livro.', 'Foi nestas páginas que aprendeu.']) : fonte ? escolher(mundo, [`Tinha ouvido de ${fonte.nome}.`, `Contou como ${fonte.nome} contava.`]) : 'Tinha ouvido dos mais velhos.';
  registrar(mundo, 'memoria', `Na noite do Jól, em volta do fogo, ${nomeCompleto(quem)} contou ${fato.titulo}. ${como}`, { pessoas: [quem.id], dados: { titulo: fato.titulo, como } });
}

/** Chamado na morte: às vezes se vai a última pessoa que viu algo importante. */
export function perderTestemunha(mundo, morto) {
  let maior = null;
  for (const h of morto.historias) {
    const fato = h.como === 'viveu' && buscarFato(mundo, h.id);
    if (!fato || fato.impacto < 60 || mundo.ano - fato.ano < 15) continue;
    if (mundo.pessoas.some((p) => p.historias.some((x) => x.id === h.id && x.como === 'viveu'))) continue;
    if (!maior || fato.impacto > maior.impacto) maior = fato;
  }
  morto.historias = [];
  morto.recordacao = null;
  if (!maior) return;
  const sabem = mundo.pessoas.filter((p) => p.historias.some((h) => h.id === maior.id)).length;
  registrar(mundo, 'memoria', `Com ${nomeCompleto(morto)} se foi a última testemunha: ninguém mais viu ${maior.titulo}. ` +
    (sabem ? `${sabem === 1 ? 'Uma pessoa ainda conta' : `${sabem} pessoas ainda contam`} a história.` : 'Agora só este livro se lembra.'), { pessoas: [morto.id] });
}

/** Uma vez por ano: o que não se conta vai se apagando. */
export function esquecerAosPoucos(mundo) {
  const fatos = new Map(mundo.fatos.map((f) => [f.id, f]));
  for (const p of mundo.pessoas) {
    for (const h of p.historias) h.nitidez = duas(h.nitidez * desgaste(fatos.get(h.id), h.como));
    p.historias = p.historias.filter((h) => h.nitidez >= ESQUECIDA);
    aprenderComElas(mundo, p);
  }
  if (mundo.fatos.length <= MAXIMO_FATOS) return;
  // O livro guarda tudo; aqui saem os menores, dos que ninguém mais sabe.
  const sabidos = new Set(mundo.pessoas.flatMap((p) => p.historias.map((h) => h.id)));
  const sobram = mundo.fatos.filter((f) => !sabidos.has(f.id)).toSorted((a, b) => a.impacto - b.impacto || a.id - b.id);
  const saem = new Set(sobram.slice(0, mundo.fatos.length - MAXIMO_FATOS));
  mundo.fatos = mundo.fatos.filter((f) => !saem.has(f));
}

const desgaste = (fato, como) => (como === 'viveu' ? 0.92 : 0.89) + 0.07 * (fato.impacto / 100);

// --- O que a lembrança muda ----------------------------------------------

/** A lição de cada tema, de 0 a 1: a lembrança mais forte que a pessoa tem dele. */
function aprenderComElas(mundo, p) {
  const licoes = {};
  for (const h of p.historias) {
    const fato = buscarFato(mundo, h.id);
    const tema = fato.tema === 'perigo' ? fato.causa : fato.tema;
    if (!(tema in LICOES)) continue;
    const forca = duas((fato.impacto / 100) * h.nitidez * (h.como === 'viveu' ? 1 : DE_OUVIR));
    if (forca > (licoes[tema] ?? 0)) licoes[tema] = forca;
  }
  p.licoes = licoes;
}

/** Quanto cada tema chega a mudar, e como se diz na ficha. */
const cuidado = (onde) => ({ forca: 0.4, texto: (n) => `cuidado redobrado ${onde}: −${n}% de risco de acidente` });
const LICOES = {
  fome: { forca: 18, texto: (n) => `medo da fome: +${n} de vontade de trabalhar na comida`, quem: (p) => DA_COMIDA.has(p.profissao) },
  frio: { forca: 18, texto: (n) => `medo do frio: +${n} de vontade de cortar lenha`, quem: (p) => p.profissao === 'lenhador' },
  doenca: { forca: 45, texto: (n) => `medo de contágio: −${n} de vontade de visitar quando há doença na vila` },
  lobos: { forca: 0.6, texto: (n) => `rebanho vigiado: −${n}% de risco de ataque dos lobos`, quem: (p) => p.profissao === 'pastor' },
  arvore: { ...cuidado('na derrubada'), quem: (p) => p.profissao === 'lenhador' },
  queda: { ...cuidado('na obra'), quem: (p) => p.profissao === 'construtor' },
  afogamento: { ...cuidado('na água'), quem: (p) => p.profissao === 'pescador' },
  caca: { ...cuidado('na caça'), quem: (p) => p.profissao === 'coletor' },
  coice: { ...cuidado('com os animais'), quem: (p) => p.profissao === 'pastor' },
};
const DA_COMIDA = new Set(['lavrador', 'pescador', 'coletor', 'pastor']);

/** O efeito de um tema nesta pessoa, já na medida da lembrança dela. */
export const licao = (p, tema) => (p.licoes[tema] ?? 0) * LICOES[tema].forca;

/** Quanto a memória soma a cada escolha do dia. */
export function pesoDaMemoria(mundo, p, escolha) {
  if (escolha === 'oficio') return DA_COMIDA.has(p.profissao) ? licao(p, 'fome') : p.profissao === 'lenhador' ? licao(p, 'frio') : 0;
  if (escolha === 'visitar') return mundo.surto ? -licao(p, 'doenca') : 0;
  return 0;
}

/** De 0 a 1: quanto os adultos, juntos, guardam de um tema. Pesa no que a vila decide construir. */
export function memoriaDaVila(mundo, tema) {
  const adultos = mundo.pessoas.filter((p) => p.idade >= 15);
  return adultos.reduce((s, p) => s + (p.licoes[tema] ?? 0), 0) / Math.max(1, adultos.length);
}

const LEMBRA_DE = {
  frio: (m) => m.estacao === 'inverno', fome: (m) => m.fome > 0.05 || m.estacao === 'outono', doenca: (m) => Boolean(m.surto),
  lobos: (m) => m.estacao === 'inverno', fartura: (m) => m.estacao === 'outono', origem: (m) => Boolean(m.festa),
};
const DIAS_LEMBRANDO = [6, 14];

/** De vez em quando algo volta à cabeça, e mexe com o humor, com um laço ou com o passo até um túmulo. */
export function recordar(mundo, p) {
  if (p.recordacao) {
    if (mundo.diaTotal < p.recordacao.ate) return;
    p.recordacao = null;
  }
  if (p.idade < 8 || !chance(mundo, 1 / 45)) return;
  const nota = (peso) => peso * (0.3 + sortear(mundo));
  let maior = 0;
  let achada = null;
  for (const l of p.lembrancas) {
    if (l.ano === mundo.ano) continue; // ainda é o presente
    const n = nota(l.peso * 2);
    if (n > maior) [maior, achada] = [n, { texto: l.texto, ano: l.ano, tom: l.tom * Math.min(1, l.peso / 25), comId: l.comId ?? null }];
  }
  for (const h of p.historias) {
    const fato = buscarFato(mundo, h.id);
    if (fato.ano === mundo.ano) continue;
    const n = nota(fato.impacto * h.nitidez * (h.como === 'viveu' ? 0.7 : 0.35) * (LEMBRA_DE[fato.tema]?.(mundo) ? 2 : 1));
    if (n > maior) [maior, achada] = [n, { texto: `${maiuscula(fato.titulo)}.`, ano: fato.ano, tom: fato.tom * (fato.impacto / 100) * (h.como === 'viveu' ? 1 : 0.4), comId: null }];
  }
  if (!achada) return;
  const { tom, comId, ...resto } = achada;
  p.recordacao = { ...resto, tom: Math.sign(tom), ate: mundo.diaTotal + inteiro(mundo, ...DIAS_LEMBRANDO) };
  p.humor = Math.max(0, Math.min(100, p.humor + tom * 4));
  const outro = buscarPessoa(mundo, comId);
  if (outro?.vivo) mudarLaco(p, outro, tom > 0 ? 3 : -3);
  else if (outro && !outro.partiu && chance(mundo, 0.5)) lembrarDoTumulo(mundo, p, outro);
}

// --- Para a ficha e os gráficos ------------------------------------------

const NITIDEZ = [[0.35, 'quase esquecida'], [0.6, 'já meio apagada'], [2, 'bem viva']];

export function historiasDe(mundo, p) {
  return p.historias.map((h) => ({ h, fato: buscarFato(mundo, h.id) }))
    .toSorted((a, b) => dias(b.fato) - dias(a.fato))
    .map(({ h, fato }) => {
      const quem = buscarPessoa(mundo, h.deId);
      const anos = Math.max(0, Math.floor((dias(fato) - p.nascimento) / DIAS_POR_ANO));
      return {
        ano: fato.ano, texto: fato.texto, titulo: fato.titulo, como: h.como, nitidez: Math.round(h.nitidez * 100),
        estado: NITIDEZ.find(([ate]) => h.nitidez < ate)[1], de: quem ? { id: quem.id, nome: nomeCompleto(quem) } : null,
        fonte: h.como === 'viveu' ? `Viveu isso aos ${anos} anos` : h.como === 'leu' ? 'Leu no livro do escriba' : quem ? `Ouviu de ${quem.nome}` : 'Ouviu dos mais velhos',
      };
    });
}

/** O que as histórias mudam nesta pessoa, em número. */
export const licoesDe = (p) => Object.keys(p.licoes)
  .filter((tema) => LICOES[tema].quem?.(p) ?? true)
  .map((tema) => { const n = licao(p, tema); return [tema, Math.round(LICOES[tema].forca < 1 ? n * 100 : n)]; })
  .filter(([, n]) => n > 0).toSorted((a, b) => b[1] - a[1])
  .map(([tema, n]) => ({ tema, texto: LICOES[tema].texto(n) }));

/** Os fatos mais lembrados hoje: quantos viveram, ouviram ou leram. */
export function oQueAVilaLembra(mundo) {
  const conta = new Map(mundo.fatos.map((f) => [f.id, { titulo: f.titulo, ano: f.ano, viveu: 0, ouviu: 0, leu: 0, total: 0 }]));
  for (const p of mundo.pessoas) {
    for (const h of p.historias) {
      const c = conta.get(h.id);
      c[h.como]++;
      c.total++;
    }
  }
  return [...conta.values()].filter((c) => c.total).toSorted((a, b) => b.total - a.total || a.ano - b.ano);
}

// --- Mundos de antes da versão 10 ----------------------------------------

const TRISTE = /morreu\.|partiu|Briguei|Discuti|Lutei|Não suporto|me tirou|Deixei para trás|não me quis/;

/** Cada um ganha as lembranças que teria: viveu o que aconteceu em seu tempo, e ouviu parte do resto. */
export function reconstruirMemoria(mundo) {
  const eventos = new Map([...mundo.marcos, ...mundo.eventos].map((e) => [e.id, e]));
  const lista = [...eventos.values()].toSorted((a, b) => a.id - b.id);
  mundo.fatos = [];
  const tudo = new Map(); // fato -> se todos souberam na hora
  for (const [fato, deTodos] of lista.map((e) => fatoDe(mundo, e)).filter(Boolean)) tudo.set(juntarFato(mundo, fato), deTodos);
  mundo.ultimoFato = lista.at(-1)?.id ?? 0;
  const gente = [...mundo.mortos, ...mundo.pessoas];

  // Quem veio de fora só viu o que aconteceu depois de chegar.
  const chegadas = new Map();
  for (const e of lista) if (e.tipo === 'chegada') for (const id of e.pessoas) chegadas.set(id, dias(e));
  const desde = (p) => {
    if (p.fundador) return 0;
    if (chegadas.has(p.id)) return chegadas.get(p.id);
    const mae = buscarPessoa(mundo, p.maeId);
    return mae ? Math.max(p.nascimento, desde(mae)) : Infinity; // não se sabe quando chegou
  };
  const viu = (p, fato, deTodos) => {
    const quando = dias(fato);
    if (quando < desde(p) || quando - p.nascimento < IDADE_DE_LEMBRAR * DIAS_POR_ANO || (p.morte != null && p.morte < quando)) return false;
    return deTodos || fato.pessoas.some((id) => { const q = buscarPessoa(mundo, id); return q && (q === p || parentes(p, q)); });
  };
  for (const p of mundo.pessoas) {
    for (const l of p.lembrancas) {
      l.tom = TRISTE.test(l.texto) ? -1 : 1;
      const citados = gente.filter((q) => q !== p && new RegExp(`(^|[^\\p{L}])${q.nome}([^\\p{L}]|$)`, 'u').test(l.texto));
      l.comId = citados.length === 1 ? citados[0].id : null; // com dois do mesmo nome, melhor não adivinhar
    }
    for (const [fato, deTodos] of tudo) {
      const anos = mundo.ano - fato.ano;
      if (viu(p, fato, deTodos)) {
        const nitidez = desgaste(fato, 'viveu') ** anos;
        if (nitidez >= ESQUECIDA) saber(mundo, p, fato, 'viveu', nitidez);
        continue;
      }
      const pais = [p.paiId, p.maeId].map((id) => buscarPessoa(mundo, id)).filter(Boolean);
      const avos = pais.flatMap((q) => [q.paiId, q.maeId]).map((id) => buscarPessoa(mundo, id)).filter(Boolean);
      const quem = [...pais, ...avos].find((q) => viu(q, fato, deTodos) && (q.morte ?? Infinity) > p.nascimento + 8 * DIAS_POR_ANO);
      if (quem && chance(mundo, fato.impacto / 130)) saber(mundo, p, fato, 'ouviu', 0.6, quem.id);
      else if (p.id === mundo.escriba.titularId || p.aprendiz) saber(mundo, p, fato, 'leu', 0.7);
    }
  }
}
