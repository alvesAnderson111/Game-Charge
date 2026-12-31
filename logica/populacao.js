// Nascer, casar, envelhecer, chegar, partir e morrer.
import { linhaDe } from './linhagem.js';
import { chance, embaralhar, inteiro, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { velar } from './cemiterio.js';
import { casaComEspaco, ocuparCasa } from './construcao.js';
import {
  buscarPessoa, idade, idadeEmDias, indice, lotacao, nomeCompleto, novoId, primeiraVez, registrar,
} from './estado.js';
import { anotarDecisao } from './favores.js';
import { casaisQueEsperam, folga, vontadeDeFilhos } from './fartura.js';
import { adoecerSozinho } from './doencas.js';
import { fraseDaMorte, morreHoje } from './mortes.js';
import { perderTestemunha } from './memoria.js';
import { criarMente, lembrar, sentimento, sentirPerda } from './mente.js';
import { patronimico, sortearFamilia, sortearNome, sortearPai } from './nomes.js';
import { parentesco } from './parentesco.js';
import { adiaCasamento } from './sonhos.js';
import { diferenca } from './tracos.js';
import { casouCom, nasceuFilho } from './afetos.js';
import { quanto } from './sentimentos.js';

const DIAS_ENTRE_PARTOS = 540;
const ANOS_LEMBRANCA = 130; // depois disso um morto sai da árvore genealógica

export function criarPessoa(mundo, dados) {
  const pessoa = {
    id: novoId(mundo),
    nome: dados.nome ?? sortearNome(mundo, dados.sexo, dados.evitar),
    patronimico: dados.patronimico ?? patronimico(sortearPai(mundo), dados.sexo),
    familia: dados.familia,
    sexo: dados.sexo,
    nascimento: dados.nascimento,
    idade: Math.floor((mundo.diaTotal - dados.nascimento) / DIAS_POR_ANO),
    vivo: true,
    morte: null, // dia (contado desde a fundação) em que morreu ou partiu
    causa: null,
    partiu: false,
    paiId: dados.paiId ?? null,
    maeId: dados.maeId ?? null,
    conjugeId: null,
    casalSemFilhos: false, // casou com parente próximo
    viuvezDia: null,
    ultimoParto: null,
    filhos: 0,
    geracao: dados.geracao ?? 1,
    fundador: dados.fundador ?? false,
    casaId: dados.casaId ?? null,
    profissao: null,
    anosNoOficio: 0,
    aprendiz: false,
    alvoCorte: null,
    ...criarMente(mundo, {
      pai: buscarPessoa(mundo, dados.paiId),
      mae: buscarPessoa(mundo, dados.maeId),
    }),
    atividade: 'em_casa',
    x: mundo.centro.x, y: mundo.centro.y,
    trabalhoX: mundo.centro.x, trabalhoY: mundo.centro.y,
  };
  if (pessoa.idade >= 15) {
    // Quem já chega adulto traz o que sabe e a ferramenta que usa.
    pessoa.habilidades[pessoa.talento] = inteiro(mundo, 30, 65);
    pessoa.ferramenta = inteiro(mundo, 45, 90);
  }
  mundo.pessoas.push(pessoa);
  indice(mundo).porId.set(pessoa.id, pessoa);
  return pessoa;
}

const nascidoHa = (mundo, anos) =>
  mundo.diaTotal - Math.floor((anos + sortear(mundo)) * DIAS_POR_ANO);

export function criarCasal(mundo, { idadeMinima = 19, idadeMaxima = 24, ...extras } = {}) {
  const familia = sortearFamilia(mundo);
  const marido = criarPessoa(mundo, {
    ...extras, sexo: 'M', familia, nascimento: nascidoHa(mundo, inteiro(mundo, idadeMinima, idadeMaxima)),
    evitar: mundo.pessoas.map((p) => p.nome),
  });
  const esposa = criarPessoa(mundo, {
    ...extras, sexo: 'F', familia, nascimento: nascidoHa(mundo, inteiro(mundo, idadeMinima, idadeMaxima)),
    evitar: mundo.pessoas.map((p) => p.nome),
  });
  marido.conjugeId = esposa.id;
  esposa.conjugeId = marido.id;
  return { marido, esposa };
}

function nascer(mundo, mae) {
  const pai = buscarPessoa(mundo, mae.conjugeId);
  const sexo = chance(mundo, 0.512) ? 'M' : 'F';
  const irmaos = mundo.pessoas.filter((p) => p.maeId === mae.id).map((p) => p.nome);
  const bebe = criarPessoa(mundo, {
    sexo, familia: pai.familia, patronimico: patronimico(pai.nome, sexo),
    nascimento: mundo.diaTotal, paiId: pai.id, maeId: mae.id,
    geracao: Math.max(pai.geracao, mae.geracao) + 1,
    casaId: mae.casaId, evitar: [...irmaos, pai.nome, mae.nome],
  });
  mae.ultimoParto = mundo.diaTotal;
  mae.filhos++;
  pai.filhos++;
  mundo.estatisticas.nascimentos++;
  const filho = sexo === 'M' ? 'filho' : 'filha';
  const pessoas = [bebe.id, mae.id, pai.id];
  const meu = sexo === 'M' ? 'meu filho' : 'minha filha';
  lembrar(mundo, mae, `Nasceu ${bebe.nome}, ${meu}.`, 20, { comId: bebe.id });
  lembrar(mundo, pai, `Nasceu ${bebe.nome}, ${meu}.`, 18, { comId: bebe.id });
  nasceuFilho(mundo, bebe, mae, pai);
  registrar(mundo, 'nascimento', `Nasceu ${bebe.nome}, ${filho} de ${mae.nome} e ${nomeCompleto(pai)}.`, { pessoas });
  primeiraVez(mundo, 'primeiro_nascimento', `${bebe.nome} é a primeira criança nascida aqui.`, { pessoas });
  if (bebe.geracao > mundo.estatisticas.maiorGeracao) {
    mundo.estatisticas.maiorGeracao = bebe.geracao;
    if (bebe.geracao > 2) {
      registrar(mundo, 'geracao', `Com ${nomeCompleto(bebe)}, começa a ${bebe.geracao}ª geração.`, { pessoas, marco: true });
    }
  }
}

function chanceDeParto(mundo, mulher, vontade) {
  if (mulher.sexo !== 'F' || mulher.conjugeId == null || mulher.casalSemFilhos) return 0;
  const anos = mulher.idade;
  const { primeiroFilho, ultimoFilho, filhoTardio, chanceTardia, fertilidade } = mundo.configuracao.populacao;
  if (anos < primeiroFilho || anos > filhoTardio) return 0;
  if (mulher.ultimoParto != null && mundo.diaTotal - mulher.ultimoParto < DIAS_ENTRE_PARTOS) return 0;
  const porIdade = anos > ultimoFilho ? chanceTardia : anos < 30 ? 0.36 : 0.36 - (anos - 30) * 0.028;
  const aperto = Math.max(0.15, 1 - lotacao(mundo) ** 3 * 0.75);
  return (porIdade * mulher.vigor * aperto * vontade * (1 - mulher.fome * 0.8) * fertilidade) / DIAS_POR_ANO;
}

/** Nos primeiros anos da vila, a sorte guarda os fundadores. */
const protegido = (mundo) => (p) => p.fundador && mundo.ano <= mundo.configuracao.populacao.anosProtegidos;

export function viverODia(mundo) {
  const falecidos = [];
  const partos = [];
  const guardado = protegido(mundo);
  const vontade = vontadeDeFilhos(mundo);
  adoecerSozinho(mundo, guardado);
  for (const pessoa of mundo.pessoas) {
    if (idadeEmDias(mundo, pessoa) % DIAS_POR_ANO === 0) pessoa.idade = idade(mundo, pessoa);
    const causa = morreHoje(mundo, pessoa, guardado(pessoa));
    if (causa) falecidos.push([pessoa, causa]);
    else {
      const parto = chanceDeParto(mundo, pessoa, vontade);
      if (parto > 0 && chance(mundo, parto)) partos.push(pessoa);
    }
  }
  for (const mae of partos) nascer(mundo, mae);
  for (const [pessoa, causa] of falecidos) morrer(mundo, pessoa, causa);
}

export function morrer(mundo, pessoa, causa) {
  const amigos = new Set(mundo.pessoas.filter((p) => sentimento(p, pessoa) >= 40).map((p) => p.id));
  pessoa.causa = causa;
  if (mundo.surto && causa === mundo.surto.nome) mundo.surto.mortes++;
  sair(mundo, pessoa);
  mundo.estatisticas.mortes++;
  sentirPerda(mundo, pessoa);
  velar(mundo, pessoa, amigos);
  const { idade: anos } = pessoa;
  const texto = anos < 1
    ? `${pessoa.nome}, bebê da família ${pessoa.familia}, morreu ${fraseDaMorte(pessoa)}.`
    : `Morreu ${nomeCompleto(pessoa)}, aos ${anos} ano${anos === 1 ? '' : 's'}, ${fraseDaMorte(pessoa)}.`;
  registrar(mundo, 'morte', texto, { pessoas: [pessoa.id] });
  if (pessoa.fundador && !mundo.pessoas.some((p) => p.fundador)) {
    registrar(mundo, 'fundadores', `Com ${nomeCompleto(pessoa)} se foi o último dos fundadores.`, { marco: true, pessoas: [pessoa.id] });
  }
  perderTestemunha(mundo, pessoa);
}

/** Tira a pessoa da vila (morte ou partida) e a guarda para a genealogia. */
function sair(mundo, pessoa) {
  pessoa.vivo = false;
  pessoa.morte = mundo.diaTotal;
  const conjuge = buscarPessoa(mundo, pessoa.conjugeId);
  if (conjuge) {
    conjuge.conjugeId = null;
    conjuge.viuvezDia = mundo.diaTotal;
  }
  // Dos mortos ficam o nome, a família, o temperamento e as lembranças.
  pessoa.doenca = null;
  pessoa.imune = {};
  pessoa.lacos = [];
  pessoa.licoes = {};
  Object.assign(pessoa, { sentimentos: [], datas: [], ato: null, brigaCom: null });
  Object.assign(pessoa, { mudando: [], missao: null, porque: null, aprendendo: null, aula: null, comQuem: null });
  pessoa.rotina = null;
  mundo.pessoas = mundo.pessoas.filter((p) => p !== pessoa);
  mundo.mortos.push(pessoa);
}

const solteiro = (mundo, p) =>
  p.conjugeId == null &&
  p.idade >= mundo.configuracao.populacao.idadeCasamento &&
  p.idade <= (p.sexo === 'F' ? 50 : 60) &&
  (p.viuvezDia == null || mundo.diaTotal - p.viuvezDia > DIAS_POR_ANO);

export const parentesProximos = (mundo, a, b) =>
  parentesco(a, b, (id) => buscarPessoa(mundo, id)) >= mundo.configuracao.populacao.parentescoSemFilhos;

/**
 * Pontos de afinidade: convivência, idade e temperamento parecidos.
 * Nada proíbe parentes, mas quem cresceu na mesma casa quase nunca se vê como par.
 */
export function afinidade(mundo, a, b) {
  const convivencia = (sentimento(a, b) + sentimento(b, a)) / 2;
  const idadeProxima = 20 - Math.abs(a.idade - b.idade) * 2;
  const temperamento = (28 - diferenca(a, b)) * 1.6; // os parecidos se procuram
  const criadosJuntos = a.maeId != null && a.maeId === b.maeId ? 150 : 0;
  // A família dos dois ouve o que a vila diz de cada um, e quem tem um plano maior espera.
  const nome = Math.min(a.fama, b.fama) * 0.5 + Math.max(a.fama, b.fama) * 0.15;
  const espera = (adiaCasamento(a) ? 9 : 0) + (adiaCasamento(b) ? 9 : 0);
  const paixao = (quanto(a, 'amor', b.id) + quanto(b, 'amor', a.id)) * 0.14;
  return paixao + convivencia * 0.6 + idadeProxima + temperamento + nome - espera - criadosJuntos;
}

const AFINIDADE_PARA_CASAR = 5;

export function podemCasar(mundo, mulher, homem) {
  if (mulher.sexo === homem.sexo) return false;
  if (!solteiro(mundo, mulher) || !solteiro(mundo, homem)) return false;
  const { diferencaMaxima, diferencaMaximaJovem } = mundo.configuracao.populacao;
  const limite = Math.min(mulher.idade, homem.idade) < 18 ? diferencaMaximaJovem : diferencaMaxima;
  if (Math.abs(mulher.idade - homem.idade) > limite) return false;
  if (sentimento(mulher, homem) < -20 || sentimento(homem, mulher) < -20) return false;
  // Antes dos 18, só entre famílias diferentes.
  return limite !== diferencaMaximaJovem || !parentesProximos(mundo, mulher, homem);
}

function casar(mundo, mulher, homem) {
  mulher.conjugeId = homem.id;
  homem.conjugeId = mulher.id;
  mulher.casalSemFilhos = homem.casalSemFilhos = parentesProximos(mundo, mulher, homem);
  mundo.estatisticas.casamentos++;
  const pessoas = [mulher.id, homem.id];
  lembrar(mundo, mulher, `Casei com ${homem.nome}.`, 25, { comId: homem.id });
  lembrar(mundo, homem, `Casei com ${mulher.nome}.`, 25, { comId: mulher.id });
  casouCom(mundo, mulher, homem);
  // A vila para e festeja, se há o que comer.
  if (!mundo.festa && mundo.fome < 0.3) {
    mundo.festa = { nome: `Casamento de ${mulher.nome} e ${homem.nome}`, ate: mundo.diaTotal + 2 };
  }
  registrar(mundo, 'casamento', `${nomeCompleto(mulher)} e ${nomeCompleto(homem)} se casaram.`, { pessoas });
  if (mulher.maeId != null && homem.maeId != null) {
    primeiraVez(mundo, 'primeiro_casamento', `${mulher.nome} e ${homem.nome}: o primeiro casamento entre filhos da vila.`, { pessoas });
  }
  // Quem já é dono de casa recebe o par; senão moram com os pais dele até a casa própria.
  const casas = mundo.construcoes.filter((c) => c.tipo === 'casa' && c.estado !== 'obra');
  const casaDela = casas.find((c) => c.donos.includes(mulher.id));
  const casaDele = casas.find((c) => c.donos.includes(homem.id));
  const propria = casaDele ?? casaDela;
  const vazia = casas.find((c) => c.estado === 'abandonada');
  if (!propria && vazia) {
    ocuparCasa(mundo, vazia, homem);
    return;
  }
  const destino = propria ?? casas.find((c) => c.id === homem.casaId);
  if (!destino) return;
  const quemMuda = destino === casaDela && destino !== casaDele ? homem : mulher;
  for (const p of mundo.pessoas) {
    const filho = p.conjugeId == null && p.idade < 15 && (p.maeId === quemMuda.id || p.paiId === quemMuda.id);
    if (p === quemMuda || filho) p.casaId = destino.id;
  }
  if (propria) propria.donos = pessoas;
}

/** Todo dia algum namoro pode virar casamento. */
export function formarCasais(mundo) {
  const mulheres = embaralhar(mundo, mundo.pessoas.filter((p) => p.sexo === 'F' && solteiro(mundo, p)));
  for (const mulher of mulheres) {
    if (!chance(mundo, 0.004)) continue;
    let escolhido = null;
    let maior = AFINIDADE_PARA_CASAR;
    for (const homem of mundo.pessoas) {
      if (!podemCasar(mundo, mulher, homem)) continue;
      const pontos = afinidade(mundo, mulher, homem) + sortear(mundo) * 15;
      if (pontos > maior) [maior, escolhido] = [pontos, homem];
    }
    if (escolhido) casar(mundo, mulher, escolhido);
  }
}

/** No começo do inverno cada casal olha a despensa e decide se é ano de ter filho. */
export function pensarEmFilhos(mundo) {
  for (const mae of casaisQueEsperam(mundo)) {
    if (!chance(mundo, 0.4)) continue;
    const pai = buscarPessoa(mundo, mae.conjugeId);
    for (const p of [mae, pai]) anotarDecisao(mundo, p, 'Preferiu esperar para ter mais um filho', 'a comida guardada não dava para mais uma boca');
  }
}

/** Uma vez por ano: famílias e forasteiros que chegam. */
export function receberChegadas(mundo) {
  const { ativas, intervaloMedioAnos, forasteiros } = mundo.configuracao.chegadas;
  if (!ativas) return;
  const populacao = mundo.pessoas.length;
  const vazio = populacao < 8 && mundo.ano > 3;
  // De fora se vê que a mesa está curta: quem procura lugar passa adiante.
  if (!vazio && (mundo.fome > 0.2 || folga(mundo) < 0.45 || lotacao(mundo) >= 1)) return;
  if (chance(mundo, vazio ? 0.5 : 1 / intervaloMedioAnos)) chegarFamilia(mundo);

  if (!forasteiros) return;
  const semPar = mundo.pessoas.filter((p) =>
    solteiro(mundo, p) && p.idade >= 20 && p.idade <= 40 &&
    !mundo.pessoas.some((q) => podemCasar(mundo, p, q) && !parentesProximos(mundo, p, q)));
  for (const pessoa of semPar) if (chance(mundo, 0.25)) chegarPar(mundo, pessoa);
}

function chegarFamilia(mundo) {
  const abrigo = casaComEspaco(mundo) ?? mundo.construcoes.find((c) => c.tipo === 'casa' && c.estado === 'abandonada');
  if (!abrigo) return;
  const { marido, esposa } = criarCasal(mundo, { idadeMinima: 20, idadeMaxima: 32, casaId: abrigo.id });
  const filhos = inteiro(mundo, 0, Math.min(3, Math.floor((esposa.idade - 18) / 2)));
  for (let i = 0; i < filhos; i++) {
    const sexo = chance(mundo, 0.5) ? 'M' : 'F';
    criarPessoa(mundo, {
      sexo, familia: marido.familia, patronimico: patronimico(marido.nome, sexo),
      nascimento: mundo.diaTotal - (i * 2 + 1) * DIAS_POR_ANO - inteiro(mundo, 0, 300),
      paiId: marido.id, maeId: esposa.id, geracao: 2, casaId: abrigo.id,
      evitar: mundo.pessoas.filter((p) => p.maeId === esposa.id).map((p) => p.nome),
    });
  }
  esposa.filhos = marido.filhos = filhos;
  if (filhos) esposa.ultimoParto = mundo.diaTotal - DIAS_POR_ANO;
  mundo.estatisticas.chegadas += 2 + filhos;
  if (abrigo.estado === 'abandonada') ocuparCasa(mundo, abrigo, marido);
  const comFilhos = filhos ? ` com ${filhos} filho${filhos > 1 ? 's' : ''}` : '';
  registrar(mundo, 'chegada', `A família ${marido.familia} chegou de um vale vizinho${comFilhos}.`,
    { pessoas: [marido.id, esposa.id], dados: { familia: true, comFilhos } });
}

function chegarPar(mundo, pessoa) {
  const sexo = pessoa.sexo === 'F' ? 'M' : 'F';
  const anos = Math.max(18, pessoa.idade + inteiro(mundo, -4, 4));
  const par = criarPessoa(mundo, {
    sexo, familia: sortearFamilia(mundo), nascimento: nascidoHa(mundo, anos),
    casaId: (casaComEspaco(mundo) ?? {}).id,
  });
  mundo.estatisticas.chegadas++;
  registrar(mundo, 'chegada', `${nomeCompleto(par)} chegou de longe procurando vida nova.`, { pessoas: [par.id] });
}

/** Uma vez por ano: com fome ou vila cheia, parte dos jovens vai embora. */
export function partirDaVila(mundo) {
  const pressao = Math.max(mundo.fome, (lotacao(mundo) - 0.95) * 1.5);
  if (pressao <= 0 || mundo.pessoas.length < 20) return;
  for (const jovem of mundo.pessoas.filter((p) => p.conjugeId == null && p.idade >= 17 && p.idade <= 35 &&
    p.id !== mundo.escriba.titularId)) {
    const vontade = (0.4 + (jovem.tracos.coragem + jovem.tracos.ambicao) / 160) *
      (1 + (quanto(jovem, 'tristeza') + quanto(jovem, 'vergonha')) / 220) * (1 - quanto(jovem, 'amor') / 200);
    if (!chance(mundo, Math.min(0.5, pressao * 0.5 * vontade))) continue;
    sair(mundo, jovem);
    jovem.partiu = true;
    Object.assign(jovem, { historias: [], recordacao: null });
    sentirPerda(mundo, jovem, true);
    mundo.estatisticas.partidas++;
    registrar(mundo, 'partida', `${nomeCompleto(jovem)} partiu para tentar a vida em outro lugar.`, { pessoas: [jovem.id] });
  }
}

export function esquecerAntigos(mundo) {
  const limite = mundo.diaTotal - ANOS_LEMBRANCA * DIAS_POR_ANO;
  mundo.mortos = mundo.mortos.filter((p) => {
    if (p.fundador || p.morte > limite) return true;
    mundo.esquecidos.push(linhaDe(p));
    indice(mundo).porId.delete(p.id);
    return false;
  });
}
