// A Guilda de Mestres. Nasce quando a vila tem quem saiba muito e jovens sem ninguém que
// lhes ensine. Ela convida; a pessoa aceita ou recusa, conforme quem é e o que vive naquele
// ano. O ofício sem mestre é ensinado por quem sabe mais, sem o título.
import { chance, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { buscarPessoa, nomeCompleto, prontas, registrar } from './estado.js';
import { anotarDecisao, anotarFeito } from './favores.js';
import { habilidade, lembrar, mudarLaco, sentimento } from './mente.js';
import { talvezBriguem } from './brigas.js';
import { abalar } from './mudanca.js';
import { porta } from './passagem.js';
import { diferenca, peso } from './tracos.js';

const SABE_MUITO = 85; // de 100, no ofício que exerce: a guilda chama
const POSSIVEIS_MESTRES = 3; // para a guilda nascer
const JOVENS_SEM_MESTRE = 2;
const SABE_ENSINAR = 45; // o mínimo de um instrutor
const ANOS_ENTRE_CONVITES = 5;
const DIAS_DE_CASTIGO = DIAS_POR_ANO; // a má fama de quem recusou sem motivo
const IDADE_DE_ALUNO = [12, 19]; // para começar
const FORMADO_AOS = 18;
const DIA_DE_AULA = 5; // uma a cada tantos dias
const APRENDE_POR_AULA = 0.004; // da distância até o que o mestre sabe
const LUTO_RECENTE = DIAS_POR_ANO;

const g = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);

/** "mestre da pesca", "ensina a arte da pesca". */
export const ARTE = {
  lavrador: 'da lavoura', lenhador: 'da lenha', construtor: 'da construção', pescador: 'da pesca', pastor: 'dos rebanhos', artesao: 'das ferramentas',
  coletor: 'da caça', moleiro: 'do moinho', padeiro: 'do pão', tecelao: 'do tear', curandeira: 'das ervas', pedreiro: 'da pedra',
};
const TITULO = { mestre: ['mestra', 'mestre'], instrutor: ['instrutora', 'instrutor'] };
const tituloDe = (p, titulo, oficio) => `${g(p, ...TITULO[titulo])} ${ARTE[oficio]}`;

const mestreDe = (mundo, p) => (p.aprendendo ? buscarPessoa(mundo, p.aprendendo.mestreId) : null);
export const alunosDe = (mundo, p) => mundo.pessoas.filter((q) => q.aprendendo?.mestreId === p.id);
const ensina = (p) => Boolean(p.guilda);
const podeSerMestre = (p) => p.profissao in ARTE && p.guilda?.titulo !== 'mestre' && habilidade(p, p.profissao) >= SABE_MUITO && p.idade >= 25;
const vagasDe = (p) => (p.guilda.titulo === 'mestre' && p.idade < 62 ? 3 : 2);

/** Jovens cujo talento ninguém em casa sabe ensinar. */
const semQuemEnsine = (mundo) => mundo.pessoas.filter((p) => p.idade >= IDADE_DE_ALUNO[0] && p.idade <= IDADE_DE_ALUNO[1] && !p.aprendiz && !p.aprendendo && !p.formado &&
  ![p.paiId, p.maeId].map((id) => buscarPessoa(mundo, id)).some((x) => x?.vivo && x.profissao === p.talento && habilidade(x, p.talento) >= SABE_ENSINAR));

// --- O convite ------------------------------------------------------------

/** O que ninguém condena: doença, luto e fome em casa. */
function motivoJusto(mundo, p) {
  if (p.doenca) return `está com ${p.doenca.nome}`;
  const morto = mundo.mortos.findLast((m) => !m.partiu && mundo.diaTotal - m.morte < LUTO_RECENTE &&
    (m.conjugeId === p.id || m.paiId === p.id || m.maeId === p.id || p.paiId === m.id || p.maeId === m.id));
  if (morto) return `ainda chora por ${morto.nome}`;
  if (p.fome > 0.1 || p.porcao < 0.85) return 'falta comida em casa, e a família vem primeiro';
  return null;
}

function responderConvite(mundo, p) {
  const justo = motivoJusto(mundo, p);
  if (justo && chance(mundo, 0.85)) return { sim: false, justo: true, porque: justo };
  const razoes = [];
  const pesar = (n, bom, mau) => { if (n) razoes.push([n, n > 0 ? bom : mau]); };
  pesar((p.tracos.ambicao - 50) * 0.5, 'quer ver o nome entre os mestres', 'não liga para títulos');
  pesar((p.tracos.sociavel - 50) * 0.45, 'gosta de ter gente à volta', 'prefere trabalhar sem ninguém por perto');
  pesar((p.tracos.empatia - 50) * 0.4, 'tem paciência com os mais novos', 'não tem paciência com aprendiz');
  pesar(-(p.tracos.genioso - 55) * 0.3, null, 'perde a calma com quem erra');
  if (p.idade >= 60) pesar(-(p.idade - 58) * 2.2, null, 'já se cansa com o próprio serviço');
  const pequenos = mundo.pessoas.filter((q) => q.idade < 6 && [q.paiId, q.maeId].includes(p.id)).length;
  pesar(-pequenos * 9, null, 'tem crianças pequenas em casa');
  if (p.sonho.tipo === 'mestre') pesar(25, 'sempre sonhou em ser mestre no ofício');
  const mestres = mundo.pessoas.filter((q) => q !== p && q.guilda?.titulo === 'mestre').toSorted((a, b) => sentimento(p, b) - sentimento(p, a) || a.id - b.id);
  const [amigo, rival] = [mestres[0], mestres.at(-1)];
  if (rival && sentimento(p, rival) <= -20) pesar(sentimento(p, rival) * 0.4, null, `não quer sentar à mesma mesa que ${rival.nome}`);
  if (amigo && sentimento(p, amigo) >= 40) pesar(10, `${amigo.nome}, ${g(amigo, 'mestra e amiga', 'mestre e amigo')}, pediu que aceitasse`);
  if (p.convite?.resposta === 'recusou') pesar(8, 'da outra vez se arrependeu de recusar');
  const total = 2 + razoes.reduce((s, [n]) => s + n, 0) + (sortear(mundo) - 0.5) * 24;
  const sim = total >= 0;
  const forte = razoes.filter(([n, texto]) => texto && (sim ? n > 0 : n < 0)).toSorted((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0];
  return { sim, justo: false, porque: forte?.[1] ?? (sim ? 'achou que era a sua vez de ensinar' : 'não quis largar o serviço') };
}

/** O ofício pode desaparecer: ninguém ensina e quase ninguém mais sabe. */
const emPerigo = (mundo, oficio) => !mundo.pessoas.some((p) => p.guilda?.oficio === oficio && p.guilda.titulo === 'mestre') &&
  mundo.pessoas.filter((p) => habilidade(p, oficio) >= SABE_ENSINAR && p.idade < 65).length <= 1;

/** Um ofício precisa de mestre se não tem nenhum, se os que tem estão cheios ou velhos, ou se cresceu muito. */
function precisaDeMestre(mundo, oficio) {
  const mestres = mundo.pessoas.filter((p) => p.guilda?.titulo === 'mestre' && p.guilda.oficio === oficio);
  const comLugar = mestres.some((p) => p.idade < 60 && alunosDe(mundo, p).length < vagasDe(p));
  const praticam = mundo.pessoas.filter((p) => p.profissao === oficio).length;
  return !mestres.length || (!comLugar && mestres.length < 1 + Math.ceil(praticam / 7));
}

function convidar(mundo) {
  // Primeiro os ofícios que ainda não têm mestre.
  const temMestre = ({ profissao }) => mundo.pessoas.filter((q) => q.guilda?.titulo === 'mestre' && q.guilda.oficio === profissao).length;
  const quem = mundo.pessoas.filter((p) => podeSerMestre(p) && !p.isolado && precisaDeMestre(mundo, p.profissao) &&
    (!p.convite || mundo.ano - p.convite.ano >= ANOS_ENTRE_CONVITES || (mundo.ano - p.convite.ano >= 1 && emPerigo(mundo, p.profissao))))
    .toSorted((a, b) => temMestre(a) - temMestre(b) || habilidade(b, b.profissao) - habilidade(a, a.profissao) || a.id - b.id)[0];
  if (!quem) return;
  const oficio = quem.profissao;
  const denovo = quem.convite != null;
  const { sim, justo, porque } = responderConvite(mundo, quem);
  quem.convite = { ano: mundo.ano, resposta: sim ? 'aceitou' : 'recusou', porque };
  const dados = { arte: ARTE[oficio], aceitou: sim, justo, denovo, porque };
  if (sim) {
    tornarMestre(mundo, quem, oficio);
    anotarDecisao(mundo, quem, 'Aceitou o convite da guilda', porque);
    registrar(mundo, 'guilda', `${nomeCompleto(quem)} aceitou o convite da guilda e é ${tituloDe(quem, 'mestre', oficio)}.`, { pessoas: [quem.id], dados });
    return;
  }
  anotarDecisao(mundo, quem, 'Recusou o convite da guilda', porque);
  lembrar(mundo, quem, 'A guilda me chamou para ser mestre, e eu disse não.', justo ? -1 : -3);
  // Quem tinha razão para recusar não fica malfalado.
  if (!justo) anotarFeito(mundo, quem, -7, 'recusou ensinar o ofício quando a guilda chamou', null, mundo.diaTotal + DIAS_DE_CASTIGO);
  registrar(mundo, 'guilda', `A guilda convidou ${nomeCompleto(quem)} para ser ${tituloDe(quem, 'mestre', oficio)}, e ouviu não: ${porque}.`, { pessoas: [quem.id], dados });
}

function tornarMestre(mundo, p, oficio) {
  p.guilda = { titulo: 'mestre', oficio, desde: mundo.ano };
  p.aprendendo = null;
  lembrar(mundo, p, `A guilda me fez ${tituloDe(p, 'mestre', oficio)}.`, 16);
  anotarFeito(mundo, p, 12, `aceitou ser ${tituloDe(p, 'mestre', oficio)} e ensinar os mais novos`);
  abalar(mundo, p, 'empatia', 4, 'ensinar o ofício aos mais novos');
  // O título agora tem dono: quem ensinava no lugar do mestre passa os alunos.
  for (const outro of mundo.pessoas) {
    if (outro === p || outro.guilda?.oficio !== oficio || outro.guilda.titulo !== 'instrutor') continue;
    outro.guilda = null;
    for (const aluno of alunosDe(mundo, outro)) Object.assign(aluno.aprendendo, { mestreId: p.id });
  }
}

// --- Mestres e alunos -----------------------------------------------------

/** Quem ensina, e ainda tem lugar. */
const professores = (mundo) => mundo.pessoas.filter((p) => ensina(p) && !p.isolado && p.idade <= 76);

/** O ofício de que alguém precisa e que não tem mestre fica com quem sabe mais. */
function acharInstrutores(mundo) {
  const pedidos = Map.groupBy(semQuemEnsine(mundo).filter((p) => p.talento in ARTE), (p) => p.talento);
  for (const oficio of pedidos.keys()) {
    if (mundo.pessoas.some((p) => p.guilda?.oficio === oficio)) continue;
    const quem = mundo.pessoas.filter((p) => p.profissao === oficio && habilidade(p, oficio) >= SABE_ENSINAR && !p.isolado && !p.doenca && p.idade >= 20 && p.idade <= 70 && p.convite?.ano !== mundo.ano)
      .toSorted((a, b) => habilidade(b, oficio) - habilidade(a, oficio) || a.id - b.id)[0];
    if (!quem) continue;
    quem.guilda = { titulo: 'instrutor', oficio, desde: mundo.ano };
    quem.aprendendo = null;
    anotarDecisao(mundo, quem, 'Passou a ensinar o ofício', 'ninguém na vila sabia mais, e não havia mestre');
    registrar(mundo, 'aprendizado', `Sem mestre ${ARTE[oficio]}, ${nomeCompleto(quem)} passou a ensinar o que sabe.`, { pessoas: [quem.id], dados: { instrutor: true, arte: ARTE[oficio] } });
  }
}

/** Cada jovem procura o mestre do seu talento, e entre dois, aquele com quem se dá melhor. */
function procurarMestre(mundo) {
  const lugares = new Map(professores(mundo).map((p) => [p, vagasDe(p) - alunosDe(mundo, p).length]));
  if (!lugares.size) return;
  for (const jovem of semQuemEnsine(mundo)) {
    if (jovem.isolado || jovem.guilda || (jovem.desistiu ?? -9) > mundo.ano - 2) continue;
    let melhor = null;
    let maior = 18; // abaixo disto, melhor aprender sozinho
    for (const [mestre, vagas] of lugares) {
      const { oficio, titulo } = mestre.guilda;
      if (vagas <= 0 || mestre === jovem || habilidade(jovem, oficio) > habilidade(mestre, oficio) * 0.7 || sentimento(jovem, mestre) < -15 || sentimento(mestre, jovem) < -25) continue;
      const gosto = jovem.talento === oficio ? 40 : jovem.profissao === oficio ? 25 : 0;
      const nota = gosto + sentimento(jovem, mestre) * 0.4 + (28 - diferenca(jovem, mestre)) * 0.8 + (titulo === 'mestre' ? 6 : 0) + mestre.fama * 0.1;
      if (nota > maior) [maior, melhor] = [nota, mestre];
    }
    if (!melhor) continue;
    const { oficio } = melhor.guilda;
    lugares.set(melhor, lugares.get(melhor) - 1);
    jovem.aprendendo = { mestreId: melhor.id, oficio, desde: mundo.ano, aulas: 0 };
    mudarLaco(jovem, melhor, 8);
    mudarLaco(melhor, jovem, 5);
    anotarDecisao(mundo, jovem, `Pediu a ${melhor.nome} que lhe ensinasse o ofício`,
      jovem.talento === oficio ? 'tem jeito para isso' : sentimento(jovem, melhor) >= 30 ? `gosta de ${melhor.nome}` : 'queria aprender com quem sabe');
    lembrar(mundo, jovem, `Comecei a aprender a arte ${ARTE[oficio]} com ${melhor.nome}.`, 6, { comId: melhor.id });
  }
}

function largar(mundo, aluno, mestre, porque) {
  const { oficio } = aluno.aprendendo;
  aluno.aprendendo = null;
  aluno.desistiu = mundo.ano;
  mudarLaco(aluno, mestre, -10);
  mudarLaco(mestre, aluno, -10);
  anotarDecisao(mundo, aluno, `Largou as aulas de ${mestre.nome}`, porque);
  lembrar(mundo, mestre, `${aluno.nome} largou as minhas aulas.`, -5, { comId: aluno.id });
  registrar(mundo, 'aprendizado', `${nomeCompleto(aluno)} largou as aulas de ${nomeCompleto(mestre)}: ${porque}.`, { pessoas: [aluno.id, mestre.id], dados: { largou: true, arte: ARTE[oficio], porque } });
}

/** As aulas do mês dão fruto: alguém larga, alguém se forma, alguém passa à frente de quem o ensinou. */
function acompanharAlunos(mundo) {
  for (const aluno of mundo.pessoas) {
    if (!aluno.aprendendo) continue;
    const mestre = mestreDe(mundo, aluno);
    const { oficio, desde } = aluno.aprendendo;
    if (!mestre?.vivo || mestre.guilda?.oficio !== oficio || aluno.aprendiz) { // o mestre morreu, partiu ou deixou de ensinar
      aluno.aprendendo = null;
      continue;
    }
    const brigados = mundo.rixas.some((r) => r.estado === 'aberta' && [r.a, r.b].includes(aluno.id) && [r.a, r.b].includes(mestre.id));
    if (brigados && chance(mundo, 0.4)) {
      largar(mundo, aluno, mestre, 'os dois brigaram e já não se entendem');
      continue;
    }
    if (chance(mundo, 0.004 * (2 - peso(aluno, 'diligente')) * (aluno.talento === oficio ? 0.5 : 2))) {
      largar(mundo, aluno, mestre, aluno.talento === oficio ? 'achou o serviço pesado demais' : 'descobriu que não tem jeito para isso');
      continue;
    }
    const sabe = habilidade(aluno, oficio);
    const doMestre = habilidade(mestre, oficio);
    if (sabe > doMestre && sabe >= 60) {
      aluno.aprendendo = null;
      aluno.formado = true;
      lembrar(mundo, aluno, `Hoje faço melhor do que ${mestre.nome}, que me ensinou.`, 14, { comId: mestre.id });
      const orgulho = mestre.tracos.genioso < 60;
      mudarLaco(mestre, aluno, orgulho ? 12 : -14);
      lembrar(mundo, mestre, orgulho ? `${aluno.nome} já faz melhor do que eu, e fui eu que ensinei.` : `${aluno.nome} acha que já sabe mais do que eu.`, orgulho ? 10 : -7, { comId: aluno.id });
      registrar(mundo, 'guilda', `${nomeCompleto(aluno)} passou à frente de ${nomeCompleto(mestre)}, que lhe ensinou a arte ${ARTE[oficio]}.`, { pessoas: [aluno.id, mestre.id], dados: { superou: true, arte: ARTE[oficio], orgulho } });
    } else if (aluno.idade >= FORMADO_AOS && mundo.ano - desde >= 4 && (sabe >= doMestre * 0.72 || aluno.idade >= 24)) {
      aluno.aprendendo = null;
      aluno.formado = true;
      mudarLaco(aluno, mestre, 12);
      lembrar(mundo, aluno, `${mestre.nome} me ensinou tudo o que sei do ofício.`, 10, { comId: mestre.id });
      anotarFeito(mundo, mestre, 5, `ensinou o ofício a ${aluno.nome}`, aluno.id);
      registrar(mundo, 'aprendizado', `${nomeCompleto(aluno)} terminou de aprender a arte ${ARTE[oficio]} com ${nomeCompleto(mestre)}.`, { pessoas: [aluno.id, mestre.id], dados: { formou: true, arte: ARTE[oficio] } });
    }
  }
}

/** Uma vez por mês. */
export function cuidarDaGuilda(mundo) {
  if (!mundo.guilda) {
    const possiveis = mundo.pessoas.filter(podeSerMestre);
    const jovens = semQuemEnsine(mundo);
    if (possiveis.length < POSSIVEIS_MESTRES || jovens.length < JOVENS_SEM_MESTRE) return;
    mundo.guilda = { desde: mundo.ano };
    registrar(mundo, 'primeira_guilda', `${possiveis.length} pessoas daqui já sabem tudo do seu ofício, e há jovens sem ninguém que lhes ensine. Nasceu a Guilda de Mestres.`,
      { marco: true, pessoas: possiveis.slice(0, 4).map((p) => p.id) });
    return;
  }
  // Quem troca de ofício deixa de ensinar o antigo.
  for (const p of mundo.pessoas) if (p.guilda?.titulo === 'instrutor' && (p.profissao !== p.guilda.oficio || (!alunosDe(mundo, p).length && mundo.ano - p.guilda.desde >= 2))) p.guilda = null;
  acompanharAlunos(mundo);
  if (chance(mundo, 0.5)) convidar(mundo);
  acharInstrutores(mundo);
  procurarMestre(mundo);
}

// --- O dia de aula --------------------------------------------------------

const livre = (p) => p.rotina && !p.isolado && !p.doenca && !p.recado && !p.missao && !p.briga && !(p.luto && !p.luto.contou && p.luto.enterroAte) &&
  !['construir', 'carregar', 'guardar', 'defumar'].includes(p.rotina.atividade);

/** De manhã: o mestre para o próprio serviço e junta os alunos, na sede ou onde ele trabalha. */
export function escalarAulas(mundo) {
  for (const p of mundo.pessoas) p.aula = null;
  if (!mundo.guilda || mundo.festa) return;
  const [sede] = prontas(mundo, 'guilda');
  for (const mestre of mundo.pessoas) {
    if (!mestre.guilda || (mundo.diaTotal + mestre.id) % DIA_DE_AULA !== 0 || !livre(mestre)) continue;
    const alunos = alunosDe(mundo, mestre).filter(livre);
    if (!alunos.length) continue;
    const onde = sede ? porta(mundo, sede) : { x: mestre.rotina.x, y: mestre.rotina.y };
    const porque = alunos.length > 1 ? `é dia de ensinar ${alunos.length} alunos` : `é dia de ensinar ${alunos[0].nome}`;
    mestre.aula = { atividade: 'ensinar', ...onde, comQuem: alunos[0].id, porque };
    for (const aluno of alunos) aluno.aula = { atividade: 'aprender_oficio', ...onde, comQuem: mestre.id, porque: `é dia de aula com ${mestre.nome}` };
  }
}

/** No fim do dia: o que se aprendeu, e o que a convivência fez aos dois. */
export function darAulas(mundo) {
  if (!mundo.guilda) return;
  for (const aluno of mundo.pessoas) {
    if (aluno.atividade !== 'aprender_oficio' || !aluno.aprendendo) continue;
    const mestre = mestreDe(mundo, aluno);
    if (mestre?.atividade !== 'ensinar') continue;
    const { oficio } = aluno.aprendendo;
    const atual = habilidade(aluno, oficio);
    const sabe = habilidade(mestre, oficio);
    const jeito = (aluno.talento === oficio ? 1.5 : 1) * peso(aluno, 'curioso') * (1 + sentimento(aluno, mestre) / 250);
    // Quem tem o dom vai um pouco além do que lhe ensinam.
    const ate = Math.min(100, sabe + (aluno.talento === oficio ? 8 : 0));
    if (ate > atual) aluno.habilidades[oficio] = atual + (ate - atual) * APRENDE_POR_AULA * jeito;
    aluno.aprendendo.aulas++;
    if (chance(mundo, 0.25) && talvezBriguem(mundo, aluno, mestre)) continue;
    const combina = (30 - diferenca(aluno, mestre)) * 0.06 + (sortear(mundo) - 0.4) * 1.5;
    mudarLaco(aluno, mestre, combina);
    mudarLaco(mestre, aluno, combina);
  }
}

/** A ajuda dos alunos no serviço do mestre: não paga o dia de aula inteiro, mas quase. */
export const ajudaDosAlunos = (p) => (p.guilda?.alunos ? 1 + Math.min(3, p.guilda.alunos) * 0.04 : 1);
export function contarAlunos(mundo) {
  const quantos = new Map();
  for (const p of mundo.pessoas) if (p.aprendendo) quantos.set(p.aprendendo.mestreId, (quantos.get(p.aprendendo.mestreId) ?? 0) + 1);
  for (const p of mundo.pessoas) if (p.guilda) p.guilda.alunos = quantos.get(p.id) ?? 0;
}

/** Quanto a vila sente falta de uma casa para as aulas. */
export function vontadeDeSede(mundo) {
  if (!mundo.guilda) return 0;
  const alunos = mundo.pessoas.filter((p) => p.aprendendo).length;
  const mestres = mundo.pessoas.filter((p) => p.guilda?.titulo === 'mestre').length;
  if (mestres < 2 || alunos < 3) return 0;
  return 26 + alunos * 3 + mestres * 3 + Math.min(12, (mundo.ano - mundo.guilda.desde) * 2) + (mundo.estacao === 'inverno' ? 4 : 0);
}

/** Para a ficha: ids em lugar de pessoas; quem monta a tela os troca por nomes. */
export function guildaDe(mundo, p) {
  if (!p.guilda && !p.aprendendo && !p.convite) return null;
  const mestre = mestreDe(mundo, p);
  return {
    titulo: p.guilda?.titulo ?? null, oficio: p.guilda?.oficio ?? null, desde: p.guilda?.desde ?? null,
    alunos: p.vivo && p.guilda ? alunosDe(mundo, p) : [], mestre: p.vivo ? mestre : null,
    aprendendo: p.vivo ? p.aprendendo?.oficio ?? null : null,
    progresso: mestre && p.vivo ? Math.min(100, Math.round((habilidade(p, p.aprendendo.oficio) / Math.max(1, habilidade(mestre, p.aprendendo.oficio))) * 100)) : null,
    convite: p.convite ? { ...p.convite } : null,
  };
}
