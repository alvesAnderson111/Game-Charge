// A linhagem dos escribas. O ofício passa de pai ou mãe para filho desde o
// primeiro dia, e tudo o que importa na vila é escrito com a voz de quem segura a pena.
import { buscarPessoa, nomeCompleto, registrar } from './estado.js';
import { textoDoMotivo } from './brigas.js';
import { lembrar, sentimento } from './mente.js';
import { fraseDaMorte } from './mortes.js';
import { balanco, juntarMes, redigir, variar } from './pena.js';

const IDADE_TITULAR = 14;
const IDADE_APRENDIZ = 8;

export function fundarLinhagem(mundo) {
  const primeiro = mundo.pessoas.reduce((a, b) => (b.tracos.curioso > a.tracos.curioso ? b : a));
  mundo.escriba = {
    titularId: null, // quem escreve hoje
    linhagemId: null, // último escriba de direito: os herdeiros são os dele
    interino: false,
    lista: [], // todos os que já escreveram, em ordem
    ultimoEvento: 0,
    usadas: {}, // forma da frase -> as que saíram há pouco: ver pena.js
    rascunho: [], // o que vai na página do mês
  };
  mundo.livro = novoVolume(mundo, 1);
  mundo.estante = [];
  empossar(mundo, primeiro);
}

const novoVolume = (mundo, volume) => ({ volume, deAno: mundo.ano, ateAno: mundo.ano, registros: [] });

function empossar(mundo, pessoa, { interino = false } = {}) {
  const { escriba } = mundo;
  const anterior = escriba.lista.at(-1);
  if (anterior && anterior.ate == null) anterior.ate = mundo.ano;
  escriba.titularId = pessoa.id;
  escriba.interino = interino;
  if (!interino) escriba.linhagemId = pessoa.id;
  escriba.lista.push({ id: pessoa.id, nome: nomeCompleto(pessoa), sexo: pessoa.sexo, de: mundo.ano, ate: null, interino });
  pessoa.profissao = 'escriba';
  pessoa.anosNoOficio = 0;
  pessoa.aprendiz = false;
  lembrar(mundo, pessoa, interino ? 'Guardei a pena do escriba até o herdeiro crescer.' : 'Recebi a pena do escriba.', 10);
}

const vivos = (mundo, filtro) => mundo.pessoas.filter(filtro)
  .toSorted((a, b) => b.tracos.curioso - a.tracos.curioso || a.id - b.id);

const filhosDe = (mundo, id) => vivos(mundo, (p) => p.paiId === id || p.maeId === id);

/** Filhos, depois netos, depois irmãos e sobrinhos do último escriba de direito. */
function herdeiros(mundo) {
  const antigo = buscarPessoa(mundo, mundo.escriba.linhagemId);
  if (!antigo) return [];
  const filhos = filhosDe(mundo, antigo.id);
  if (filhos.length) return filhos;
  const familia = [...mundo.pessoas, ...mundo.mortos];
  const netos = familia
    .filter((p) => p.paiId === antigo.id || p.maeId === antigo.id)
    .flatMap((filho) => filhosDe(mundo, filho.id));
  if (netos.length) return netos;
  if (antigo.paiId == null) return [];
  const irmaos = vivos(mundo, (p) => p.id !== antigo.id && p.paiId === antigo.paiId);
  if (irmaos.length) return irmaos;
  return familia
    .filter((p) => p.id !== antigo.id && p.paiId === antigo.paiId)
    .flatMap((irmao) => filhosDe(mundo, irmao.id));
}

/** Garante que sempre haja alguém escrevendo. Chamado todo dia. */
export function cuidarDaSucessao(mundo) {
  const { escriba } = mundo;
  const atual = buscarPessoa(mundo, escriba.titularId);
  if (atual?.vivo && !escriba.interino) return;

  const candidatos = herdeiros(mundo);
  const herdeiro = candidatos.find((p) => p.idade >= IDADE_TITULAR);
  if (herdeiro) {
    const interino = escriba.interino && atual?.vivo ? atual : null;
    if (interino === herdeiro) {
      escriba.interino = false;
      escriba.linhagemId = herdeiro.id;
      return;
    }
    if (interino) interino.profissao = null;
    empossar(mundo, herdeiro);
    registrar(mundo, 'escriba', interino
      ? `${nomeCompleto(herdeiro)} cresceu e recebeu de ${interino.nome} a pena da família.`
      : `${nomeCompleto(herdeiro)} herdou o ofício de escriba.`, { marco: true, pessoas: [herdeiro.id] });
    return;
  }
  if (atual?.vivo) {
    if (!candidatos.length) { // a linhagem acabou de vez: o interino funda outra
      escriba.interino = false;
      escriba.linhagemId = atual.id;
    }
    return;
  }

  const viuvo = mundo.pessoas.find((p) => p.id === atual?.conjugeId && p.idade >= IDADE_TITULAR);
  const substituto = viuvo ?? vivos(mundo, (p) => p.idade >= IDADE_TITULAR)[0];
  if (!substituto) {
    escriba.titularId = null;
    return;
  }
  const interino = candidatos.length > 0;
  empossar(mundo, substituto, { interino });
  registrar(mundo, 'escriba', interino
    ? `${nomeCompleto(substituto)} guarda a pena até ${candidatos[0].nome} ter idade para escrever.`
    : `A linhagem dos escribas se apagou. ${nomeCompleto(substituto)} tomou a pena e começou outra.`,
  { marco: true, pessoas: [substituto.id] });
}

/** Os filhos do escriba aprendem as letras desde cedo. */
export function ensinarHerdeiros(mundo) {
  const aprendizes = new Set(herdeiros(mundo).filter((p) => p.idade >= IDADE_APRENDIZ).slice(0, 2));
  for (const p of mundo.pessoas) p.aprendiz = aprendizes.has(p);
}

// --- A voz do escriba ---------------------------------------------------

const g = (pessoa, masculino, feminino) => (pessoa.sexo === 'F' ? feminino : masculino);

/** O que a pessoa é para o escriba, em primeira pessoa, ou null. */
export function vinculo(mundo, escriba, p) {
  if (p.id === escriba.id) return 'eu';
  if (p.id === escriba.conjugeId || p.conjugeId === escriba.id) return g(p, 'meu marido', 'minha mulher');
  if (p.id === escriba.paiId) return 'meu pai';
  if (p.id === escriba.maeId) return 'minha mãe';
  if (p.paiId === escriba.id || p.maeId === escriba.id) return g(p, 'meu filho', 'minha filha');
  if (p.paiId != null && p.paiId === escriba.paiId) return g(p, 'meu irmão', 'minha irmã');
  const pais = [p.paiId, p.maeId].map((id) => buscarPessoa(mundo, id));
  if (pais.some((q) => q && (q.paiId === escriba.id || q.maeId === escriba.id))) return g(p, 'meu neto', 'minha neta');
  if (escriba.paiId != null && pais.some((q) => q?.paiId === escriba.paiId)) return g(p, 'meu sobrinho', 'minha sobrinha');
  const laco = sentimento(escriba, p);
  if (laco >= 60) return g(p, 'meu amigo', 'minha amiga');
  if (laco <= -40) return g(p, 'com quem não falo', 'com quem não falo');
  return null;
}

/** Coisas pequenas, que o escriba junta numa página só no fim do mês. */
const MIUDAS = new Set(['mercador', 'casa', 'obra', 'lavoura', 'cura', 'necessidade', 'pedra', 'divida', 'negativa', 'mudanca', 'pazes', 'quintal', 'aprendizado', 'consolo', 'perdao']);

function contar(mundo, escriba, evento) {
  const gente = evento.pessoas.map((id) => buscarPessoa(mundo, id));
  const [p, q] = gente;
  const comVinculo = (pessoa) => {
    const laco = vinculo(mundo, escriba, pessoa);
    return laco && laco !== 'eu' ? `${pessoa.nome}, ${laco}` : nomeCompleto(pessoa);
  };
  if (evento.tipo === 'nascimento' && p) {
    const [bebe, mae, pai] = gente;
    if (mae.id === escriba.id || pai.id === escriba.id) {
      const par = mae.id === escriba.id ? pai : mae;
      const filho = g(bebe, 'meu filho', 'minha filha');
      return variar(mundo, 'meu_filho', [
        `Hoje escrevo com a mão trêmula: nasceu ${bebe.nome}, ${filho} com ${par.nome}.`,
        `Este registro é meu: ${bebe.nome}, ${filho}, nasceu hoje. ${par.nome} dorme, e eu escrevo.`,
        `Larguei a pena três vezes antes de conseguir escrever: ${bebe.nome}. É ${filho}, com ${par.nome}.`,
        `${par.nome} e eu temos mais alguém em casa. Chama-se ${bebe.nome}.`,
      ]);
    }
  }
  if (evento.tipo === 'morte' && p) {
    const anos = p.idade === 1 ? '1 ano' : `${p.idade} anos`;
    const antigo = mundo.escriba.lista.find((e) => e.id === p.id && !e.interino);
    if (antigo) return `Morreu ${nomeCompleto(p)}, aos ${anos}, ${fraseDaMorte(p)}. Era escriba desde o ano ${antigo.de}. Escrevo agora no mesmo livro, com a mesma pena.`;
  }
  if (evento.tipo === 'casamento' && p && q) {
    if (p.id === escriba.id || q.id === escriba.id) {
      const par = p.id === escriba.id ? q : p;
      return variar(mundo, 'meu_casamento', [`Hoje o registro é meu: casei-me com ${nomeCompleto(par)}.`, `Escrevo de mim mesmo, uma vez na vida: ${nomeCompleto(par)} e eu nos casamos.`.replace('de mim mesmo', g(escriba, 'de mim mesmo', 'de mim mesma')), `Ainda há música lá fora, e eu fugi um instante para anotar: casei-me com ${nomeCompleto(par)}.`]);
    }
  }
  if (evento.tipo === 'rixa' && p && q && (p.id === escriba.id || q.id === escriba.id)) {
    return `Rompi com ${nomeCompleto(p.id === escriba.id ? q : p)}. Escrevo só isto, para ser justo.`;
  }
  if (['briga', 'pazes'].includes(evento.tipo) && p && q && (p.id === escriba.id || q.id === escriba.id)) {
    const outro = p.id === escriba.id ? q : p;
    if (evento.tipo === 'pazes') return `Fiz as pazes com ${nomeCompleto(outro)}. Escrevo isto com a mão mais leve.`;
    const rixa = mundo.rixas.find((r) => [r.a, r.b].includes(p.id) && [r.a, r.b].includes(q.id));
    return `Briguei com ${nomeCompleto(outro)}${rixa ? ` ${textoDoMotivo(rixa.motivo)}` : ''}. Escrevo só isto, para ser justo.`;
  }
  return redigir(mundo, escriba, evento, gente, comVinculo);
}

/** No fim do dia, o escriba passa a limpo o que aconteceu. */
export function escreverODia(mundo) {
  const { escriba } = mundo;
  const novos = [];
  for (let i = mundo.eventos.length - 1; i >= 0 && mundo.eventos[i].id > escriba.ultimoEvento; i--) {
    novos.unshift(mundo.eventos[i]);
  }
  if (!novos.length) return;
  escriba.ultimoEvento = novos.at(-1).id;
  const autor = buscarPessoa(mundo, escriba.titularId);
  if (!autor?.vivo) return; // sem ninguém que escreva, a página fica em branco
  for (const evento of novos) {
    const texto = contar(mundo, autor, evento);
    const marco = mundo.marcos.includes(evento);
    if (!marco && MIUDAS.has(evento.tipo)) escriba.rascunho.push({ dia: evento.dia, tipo: evento.tipo, texto, pessoas: evento.pessoas });
    else anotar(mundo, autor, evento.tipo, texto, { marco, pessoas: evento.pessoas });
  }
}

/** No último dia do mês, o que ficou no rascunho vai para o livro numa página só. */
export function fecharOMes(mundo) {
  const { escriba } = mundo;
  if (mundo.dia % 30 !== 29 || !escriba.rascunho.length) return;
  const autor = buscarPessoa(mundo, escriba.titularId);
  if (!autor?.vivo) return;
  const itens = escriba.rascunho;
  escriba.rascunho = [];
  // O livro guarda o dia certo de cada coisa, mesmo quando a página é uma só.
  const inclui = itens.map(({ dia, tipo }) => ({ dia, tipo }));
  const pessoas = [...new Set(itens.flatMap((r) => r.pessoas))];
  if (itens.length === 1) anotar(mundo, autor, itens[0].tipo, itens[0].texto, { pessoas, inclui });
  else anotar(mundo, autor, 'mes', juntarMes(mundo, itens.map((r) => r.texto)), { pessoas, inclui });
}

function anotar(mundo, autor, tipo, texto, { marco = false, pessoas = [], inclui = null } = {}) {
  mundo.livro.ateAno = mundo.ano;
  mundo.livro.registros.push({
    ano: mundo.ano, dia: mundo.dia, tipo, texto, marco, pessoas, escriba: nomeCompleto(autor), ...(inclui ? { inclui } : {}),
  });
}

/** Até a versão 2 o escriba pulava festas e mudanças de casa. Escreve as que a vila ainda lembra. */
export function completarLivro(mundo) {
  const { livro, escriba } = mundo;
  const escritos = new Set(livro.registros.flatMap((r) => (r.inclui ?? [r]).map((x) => `${r.ano}/${x.dia}/${x.tipo}`)));
  for (const e of mundo.eventos) {
    if (!['festa', 'casa'].includes(e.tipo) || e.ano < livro.deAno || e.id > escriba.ultimoEvento) continue;
    if (escritos.has(`${e.ano}/${e.dia}/${e.tipo}`)) continue;
    const autor = escriba.lista.findLast((a) => a.de <= e.ano);
    const depois = livro.registros.findIndex((r) => r.ano > e.ano || (r.ano === e.ano && r.dia > e.dia));
    livro.registros.splice(depois < 0 ? livro.registros.length : depois, 0, {
      ano: e.ano, dia: e.dia, tipo: e.tipo, texto: e.texto, marco: false, pessoas: e.pessoas, escriba: autor.nome,
    });
    livro.ateAno = Math.max(livro.ateAno, e.ano);
  }
}

/** Último dia do inverno: o balanço do ano, e às vezes um livro que se fecha. */
export function fecharLivroDoAno(mundo, anterior) {
  const autor = buscarPessoa(mundo, mundo.escriba.titularId);
  if (autor?.vivo) {
    const { estatisticas: agora } = mundo;
    const nasceram = agora.nascimentos - (anterior?.nascimentos ?? 0);
    const morreram = agora.mortes - (anterior?.mortes ?? 0);
    anotar(mundo, autor, 'balanco', balanco(mundo, autor, { nasceram, morreram, antes: mundo.historico.at(-1)?.populacao }));
  }
  if (mundo.ano % mundo.configuracao.cronica.anosPorVolume === 0) {
    mundo.estante.push(mundo.livro);
    mundo.livro = novoVolume(mundo, mundo.livro.volume + 1);
    mundo.livro.deAno = mundo.livro.ateAno = mundo.ano + 1;
  }
}
