// O temperamento: oito traços de 0 a 100. 50 é a média; quanto mais longe dela,
// mais o traço pesa no que a pessoa faz. Tudo o que um traço muda passa por aqui.
import { normal } from './aleatorio.js';

/** nome na ficha; palavras para baixo e alto (feminino, masculino); o que muda e quanto, no extremo. */
export const TEMPERAMENTO = {
  coragem: { nome: 'Coragem', baixo: ['cautelosa', 'cauteloso'], alto: ['corajosa', 'corajoso'], forca: 0.35, muda: 'sucesso na caça' },
  sociavel: { nome: 'Sociabilidade', baixo: ['reservada', 'reservado'], alto: ['sociável', 'sociável'], forca: 0.5, muda: 'facilidade para fazer amigos' },
  diligente: { nome: 'Disciplina', baixo: ['despreocupada', 'despreocupado'], alto: ['disciplinada', 'disciplinado'], forca: 0.35, muda: 'rendimento no trabalho' },
  curioso: { nome: 'Curiosidade', baixo: ['prática', 'prático'], alto: ['curiosa', 'curioso'], forca: 0.5, muda: 'rapidez para aprender com os outros' },
  devoto: { nome: 'Espiritualidade', baixo: ['cética', 'cético'], alto: ['devota', 'devoto'], forca: 0.4, muda: 'consolo nas perdas' },
  genioso: { nome: 'Impulsividade', baixo: ['calma', 'calmo'], alto: ['impulsiva', 'impulsivo'], forca: 0.8, muda: 'chance de se envolver em brigas' },
  empatia: { nome: 'Empatia', baixo: ['objetiva', 'objetivo'], alto: ['empática', 'empático'], forca: 0.7, muda: 'chance de fazer as pazes' },
  ambicao: { nome: 'Ambição', baixo: ['modesta', 'modesto'], alto: ['ambiciosa', 'ambicioso'], forca: 0.4, muda: 'progresso no próprio ofício' },
};

export const TRACOS = Object.keys(TEMPERAMENTO);

const MINIMO = 3;
const MAXIMO = 97;
const DESVIO = 23; // sem pais conhecidos
const DESVIO_FILHO = 20;
const HERANCA = 0.6; // quanto do que os pais têm de diferente da média passa adiante
const MARCANTE = 22; // distância da média que se nota numa pessoa
const NOTA_SE = 15;

const dentro = (valor) => Math.round(Math.max(MINIMO, Math.min(MAXIMO, valor)));
const longe = (valor) => Math.abs(valor - 50);

/** Os filhos puxam aos pais, sem ser cópia. Todo mundo tem ao menos dois traços marcantes. */
export function nascerTracos(mundo, pai, mae) {
  const tracos = {};
  for (const traco of TRACOS) {
    // O filho puxa ao que os pais nasceram, não ao que a vida fez deles.
    const base = pai && mae ? 50 + (((pai.nascenca ?? pai.tracos)[traco] + (mae.nascenca ?? mae.tracos)[traco]) / 2 - 50) * HERANCA : 50;
    tracos[traco] = dentro(normal(mundo, base, pai && mae ? DESVIO_FILHO : DESVIO));
  }
  return marcar(tracos);
}

function marcar(tracos) {
  for (const traco of TRACOS.toSorted((a, b) => longe(tracos[b]) - longe(tracos[a])).slice(0, 2)) {
    if (longe(tracos[traco]) < MARCANTE) tracos[traco] = 50 + (tracos[traco] < 50 ? -MARCANTE : MARCANTE);
  }
  return tracos;
}

/** Quem já vivia antes da versão 9 continua do mesmo jeito, só que mais nítido, e ganha os traços novos. */
export function realcarTracos(mundo, pessoa) {
  const antigos = pessoa.tracos;
  pessoa.tracos = Object.fromEntries(TRACOS.map((traco) => [traco,
    dentro(traco in antigos ? 50 + (antigos[traco] - 50) * 1.35 : normal(mundo, 50, DESVIO))]));
  marcar(pessoa.tracos);
}

/** Multiplicador do traço: 1 na média; no extremo, soma ou tira a `forca` dele. */
export const peso = (pessoa, traco, forca = TEMPERAMENTO[traco].forca) => 1 + ((pessoa.tracos[traco] - 50) / 50) * forca;

const NIVEIS = [[20, 'muito baixa'], [40, 'baixa'], [60, 'média'], [80, 'alta'], [101, 'muito alta']];

/** Como a ficha mostra cada traço: porcentagem, nível e o efeito dele em número. */
export function temperamento(pessoa) {
  return TRACOS.map((chave) => {
    const { nome, muda } = TEMPERAMENTO[chave];
    const valor = pessoa.tracos[chave];
    const efeito = Math.round((peso(pessoa, chave) - 1) * 100);
    return {
      chave, nome, valor, nivel: NIVEIS.find(([ate]) => valor < ate)[1],
      efeito: efeito === 0 ? `${muda}: na média` : `${muda}: ${efeito > 0 ? '+' : '−'}${Math.abs(efeito)}%`,
    };
  });
}

/** Até três palavras, do traço mais forte ao menos. */
export const jeito = (pessoa) => TRACOS.filter((traco) => longe(pessoa.tracos[traco]) >= NOTA_SE)
  .toSorted((a, b) => longe(pessoa.tracos[b]) - longe(pessoa.tracos[a])).slice(0, 3)
  .map((traco) => TEMPERAMENTO[traco][pessoa.tracos[traco] > 50 ? 'alto' : 'baixo'][pessoa.sexo === 'F' ? 0 : 1]);

/** 0 = iguais; 100 = opostos. */
export const diferenca = (a, b) => TRACOS.reduce((soma, t) => soma + Math.abs(a.tracos[t] - b.tracos[t]), 0) / TRACOS.length;
