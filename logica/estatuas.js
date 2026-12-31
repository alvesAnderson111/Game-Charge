// As estátuas dos quatro fundadores e quem veio depois delas.
// Nasce de dentro da vila: quem ainda se lembra de ter visto o primeiro deles pede
// que o rosto não se perca. Se já não há ninguém, é uma criança que pergunta como
// ele era. Em qualquer caso, a assembleia manda talhar os quatro em pedra.
// Cada estátua é uma obra como as outras, uma de cada vez. Quando a quarta fica
// de pé, chega o visitante: ele não é morador, não envelhece e não fala.
import { escolher } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { PROJETOS, iniciarObra } from './construcao.js';
import { buscarPessoa, idade, nomeCompleto, registrar } from './estado.js';
import { folga } from './fartura.js';
import { pedraReservada } from './pedreira.js';
import { fixarSentimentos } from './sentimentos.js';

const COM_FOME = 0.5; // abaixo disto de folga na despensa, pedra para estátua espera
export const NOME_DO_VISITANTE = 'Andersson';

export const fundadores = (mundo) => [...mundo.pessoas, ...mundo.mortos]
  .filter((p) => p.fundador).sort((a, b) => a.id - b.id);

export const estatuas = (mundo) => mundo.construcoes.filter((c) => c.tipo === 'estatua');

const PRONTA = {
  M: [
    (n) => `Tiraram o último andaime: ${n} está de pé outra vez, em pedra, olhando a praça.`,
    (n) => `A estátua de ${n} ficou pronta. Os mais novos ficaram muito tempo olhando para o rosto dele.`,
  ],
  F: [
    (n) => `Tiraram o último andaime: ${n} está de pé outra vez, em pedra, olhando a praça.`,
    (n) => `A estátua de ${n} ficou pronta. Alguém deixou flores aos pés dela antes de anoitecer.`,
  ],
};

const IDADE_DE_GUARDAR_UM_ROSTO = 4;

/** Os vivos que já tinham idade de guardar um rosto quando ele morreu, do mais velho ao mais novo. */
export const testemunhas = (mundo, morto) => mundo.pessoas
  .filter((p) => !p.fundador && p.nascimento <= morto.morte - IDADE_DE_GUARDAR_UM_ROSTO * DIAS_POR_ANO)
  .sort((a, b) => a.nascimento - b.nascimento || a.id - b.id);

/** A criança que pergunta: a mais velha entre as que ainda ouvem histórias. */
function quemPergunta(mundo) {
  return mundo.pessoas.filter((p) => idade(mundo, p) >= 5 && idade(mundo, p) <= 12)
    .sort((a, b) => a.nascimento - b.nascimento || a.id - b.id)[0] ?? mundo.pessoas[0];
}

/**
 * Uma vez por mês, junto com o plano das obras: a história avança um passo.
 * Devolve true se abriu uma obra hoje.
 */
export function cuidarDasEstatuas(mundo) {
  const primeiros = fundadores(mundo);
  if (!primeiros.length || mundo.visitante) return false;
  // Só quando nenhum deles respira: enquanto vivos, ninguém precisa de pedra para lembrar.
  if (primeiros.some((p) => p.vivo)) return false;
  if (!mundo.estatuas) {
    const [primeiro] = primeiros;
    const lembram = testemunhas(mundo, primeiro);
    const quem = lembram[0] ?? quemPergunta(mundo);
    if (!quem) return false;
    const texto = lembram.length
      ? `${nomeCompleto(quem)}, que tinha ${Math.floor((primeiro.morte - quem.nascimento) / DIAS_POR_ANO)} anos quando ${nomeCompleto(primeiro)} morreu, pediu à vila estátuas dos quatro primeiros. É ${lembram.length === 1 ? (quem.sexo === 'F' ? 'a última' : 'o último') : (quem.sexo === 'F' ? 'uma das últimas' : 'um dos últimos')} que ainda se lembra daquele rosto, e não quer que ele se perca.`
      : `Na hora das histórias, ${nomeCompleto(quem)} perguntou como era o rosto de ${nomeCompleto(primeiro)}. A sala ficou quieta. Não há mais ninguém vivo que o tenha visto de perto e saiba dizer.`;
    mundo.estatuas = { passo: 'pergunta' };
    registrar(mundo, 'estatua', texto, { marco: true, pessoas: [quem.id], dados: { pedido: true } });
    return false;
  }
  if (mundo.estatuas.passo === 'pergunta') {
    mundo.estatuas.passo = 'obra';
    const chefe = buscarPessoa(mundo, mundo.chefe?.id);
    const nomes = primeiros.map((p) => p.nome);
    registrar(mundo, 'estatua', `${chefe?.vivo ? `${nomeCompleto(chefe)} chamou a assembleia, e a` : 'A'} vila decidiu: vamos talhar em pedra ${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}, os quatro primeiros, para que o rosto deles não se perca.`,
      { marco: true, pessoas: chefe?.vivo ? [chefe.id] : [] });
  }

  const feitas = estatuas(mundo);
  if (feitas.some((e) => e.estado === 'obra')) return false;
  const falta = primeiros.find((p) => !feitas.some((e) => e.fundadorId === p.id));
  if (!falta || folga(mundo) < COM_FOME || mundo.plano?.pedra) return false; // há obra da vila juntando pedra
  const projeto = PROJETOS.estatua;
  const semPedra = Math.ceil(Math.max(0, projeto.pedra - (mundo.recursos.pedra - pedraReservada(mundo))));
  const semMadeira = Math.ceil(Math.max(0, projeto.madeira - mundo.recursos.madeira));
  if (semPedra || semMadeira) {
    mundo.plano ??= {
      tipo: 'estatua', nome: `a estátua de ${falta.nome}`, motivo: `A vila quer ver de novo o rosto de ${falta.nome}.`,
      vontade: 70, madeira: projeto.madeira, pedra: projeto.pedra, falta: { madeira: semMadeira, pedra: semPedra },
    };
    return false;
  }
  const obra = iniciarObra(mundo, 'estatua', { fundador: { id: falta.id, nome: nomeCompleto(falta), figura: primeiros.indexOf(falta) % 4 } });
  if (!obra) return false;
  registrar(mundo, 'estatua', `Começamos a talhar a estátua de ${nomeCompleto(falta)}.`, { pessoas: [falta.id], lugar: { x: obra.x, y: obra.y } });
  return true;
}

/** Uma estátua ficou de pé. Na quarta, o visitante chega. */
export function estatuaPronta(mundo, obra) {
  const p = buscarPessoa(mundo, obra.fundadorId);
  const lugar = { x: obra.x, y: obra.y };
  registrar(mundo, 'estatua', escolher(mundo, PRONTA[p?.sexo] ?? PRONTA.M)(obra.fundadorNome), { marco: true, pessoas: p ? [p.id] : [], lugar });
  const prontas = estatuas(mundo).filter((e) => e.estado === 'pronta');
  if (mundo.visitante || prontas.length < fundadores(mundo).length) return;
  mundo.estatuas.passo = 'prontas';
  mundo.visitante = { nome: NOME_DO_VISITANTE, desde: mundo.ano };
  // Só duas coisas cabem nele, e elas não passam.
  fixarSentimentos(mundo, mundo.visitante, { saudade: 'dos quatro que as estátuas lembram', tristeza: 'porque nenhum deles vai voltar' }, 100);
  registrar(mundo, 'visitante', `No dia em que a quarta estátua ficou de pé, apareceu alguém que ninguém conhecia. Disse só que se chamava ${NOME_DO_VISITANTE}. Não pede comida nem teto: vai de uma estátua a outra, senta-se ao lado e fica ali, com uma saudade que dá pena de olhar.`,
    { marco: true, lugar });
}
