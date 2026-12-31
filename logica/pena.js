// A mão de quem escreve. Cada registro é montado em partes: um núcleo, que muda de forma,
// às vezes uma lembrança do passado das pessoas ou da vila, e às vezes um comentário no
// jeito de quem segura a pena. O que se usou há pouco fica de fora por um tempo.
import { chance, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { buscarPessoa, nomeCompleto } from './estado.js';
import { sentimento } from './mente.js';
import { fraseDaMorte } from './mortes.js';
import { textoDoSonho } from './sonhos.js';
import { NOMES_DE_MERCADOR } from './comercio.js';
import { TRACOS } from './tracos.js';

const DESCANSO = 0.7; // parte das formas que fica guardada até as outras serem usadas

/** Uma das formas, sem repetir as que saíram há pouco. */
export function variar(mundo, chave, formas) {
  const { usadas } = mundo.escriba;
  const recentes = (usadas[chave] ?? []).filter((i) => i < formas.length);
  const livres = formas.map((_, i) => i).filter((i) => !recentes.includes(i));
  const i = livres[Math.floor(sortear(mundo) * livres.length)];
  usadas[chave] = [...recentes, i].slice(-Math.floor(formas.length * DESCANSO) || formas.length);
  return formas[i];
}

const g = (p, masculino, feminino) => (p.sexo === 'F' ? feminino : masculino);
const CONTA = ['nenhum', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const ORDEM = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono', 'décimo'];
const conta = (n, feminino) => (feminino && n === 1 ? 'uma' : feminino && n === 2 ? 'duas' : CONTA[n] ?? String(n));
const anosDe = (p) => (p.idade === 1 ? '1 ano' : `${p.idade} anos`);
const minuscula = (t) => t[0].toLowerCase() + t.slice(1);
/** O primeiro nome, ou o nome inteiro se os dois se chamam igual. */
const distinto = (p, outro) => (p.nome === outro?.nome ? nomeCompleto(p) : p.nome);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);

// --- Núcleos: o mesmo fato, dito de muitos modos --------------------------

/** c: { d: dados do evento, p, q, r: pessoas, n: nome com o vínculo, base: texto simples, ano } */
const NUCLEOS = {
  namoro: [
    (c) => c.base,
    (c) => `${c.p.nome} disse a ${nomeCompleto(c.q)} o que guardava. Saíram os dois sorrindo.`,
    (c) => `Há namoro novo: ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)}.`,
    (c) => `${nomeCompleto(c.p)} gaguejou, mas disse. ${c.q.nome} não deixou nem terminar.`,
    (c) => `Vi ${c.n(c.p)} e ${c.q.nome} de mãos dadas. Já não é segredo.`,
    (c) => `O que todos desconfiavam: ${c.p.nome} gosta de ${c.q.nome}, e ${c.q.nome} gosta de ${c.p.nome}.`,
  ],
  recusa: [
    (c) => c.base,
    (c) => `${nomeCompleto(c.p)} abriu o peito a ${c.q.nome} e voltou só.`,
    (c) => `${c.q.nome} ouviu ${c.n(c.p)} até o fim, e disse que não.`,
    (c) => `Nem todo amor acha resposta. O de ${nomeCompleto(c.p)} por ${c.q.nome} não achou.`,
    (c) => `${c.p.nome} queria ${c.q.nome}. ${c.q.nome} não quer. Escrevo sem enfeite, por respeito.`,
  ],
  desabafo: [
    (c) => c.base,
    (c) => `${c.p.nome} falou muito, e ${c.q.nome} só escutou.`,
    (c) => `${nomeCompleto(c.p)} procurou ${c.q.nome}, porque há coisas que não se carregam sozinho.`,
    (c) => `Os dois ficaram até tarde: ${c.p.nome} contando, ${c.q.nome} ouvindo.`,
  ],
  consolo: [
    (c) => c.base,
    (c) => `${c.p.nome} notou o que ${c.q.nome} escondia e foi fazer companhia.`,
    (c) => `${nomeCompleto(c.p)} sentou ao lado de ${c.q.nome} sem dizer quase nada. Bastou.`,
    (c) => `Quando ${c.q.nome} mais precisava, ${c.n(c.p)} apareceu.`,
    (c) => `Levaram pão quente e uma conversa: ${c.p.nome} à porta de ${c.q.nome}.`,
  ],
  perdao: [
    (c) => c.base,
    (c) => `${c.p.nome} engoliu o orgulho e pediu desculpa a ${c.q.nome}, que aceitou.`,
    (c) => `Uma culpa a menos na vila: ${nomeCompleto(c.q)} perdoou ${c.p.nome}.`,
    (c) => `${nomeCompleto(c.p)} disse que errou. ${c.q.nome} estendeu a mão.`,
  ],
  sem_perdao: [
    (c) => c.base,
    (c) => `${c.p.nome} pediu desculpa, e ${c.q.nome} fechou a porta.`,
    (c) => `Há mágoas que não passam num dia. ${nomeCompleto(c.q)} ainda não perdoou ${c.p.nome}.`,
  ],
  nascimento: [
    (c) => `Nasceu ${c.n(c.p)}, ${g(c.p, 'filho', 'filha')} de ${c.q.nome} e ${nomeCompleto(c.r)}.`,
    (c) => `Na casa de ${c.q.nome} e ${nomeCompleto(c.r)} chegou ${g(c.p, 'um menino', 'uma menina')}: ${c.n(c.p)}.`,
    (c) => `${c.q.nome} deu à luz ${g(c.p, 'um filho', 'uma filha')} de ${nomeCompleto(c.r)}. Vai se chamar ${c.n(c.p)}.`,
    (c) => `Há um nome novo na vila: ${c.n(c.p)}, ${g(c.p, 'filho', 'filha')} de ${c.q.nome} e ${nomeCompleto(c.r)}.`,
    (c) => `Ouviu-se choro novo na casa da família ${c.p.familia}. É ${c.n(c.p)}, ${g(c.p, 'filho', 'filha')} de ${c.q.nome}.`,
    (c) => `${nomeCompleto(c.r)} saiu à porta e gritou o nome ${g(c.p, 'do filho', 'da filha')} para quem quisesse ouvir: ${c.p.nome}. A mãe, ${c.q.nome}, passa bem.`,
    (c) => `Escrevo pela primeira vez o nome de ${c.n(c.p)}. Os pais são ${c.q.nome} e ${nomeCompleto(c.r)}.`,
    (c) => `Depois de uma noite comprida, ${c.q.nome} tem nos braços ${c.n(c.p)}. O pai é ${nomeCompleto(c.r)}.`,
    (c) => `A família ${c.p.familia} cresceu: nasceu ${c.n(c.p)}, de ${c.q.nome} e ${c.r.nome}.`,
  ],
  morte: [
    (c) => `Morreu ${c.n(c.p)}, aos ${anosDe(c.p)}, ${fraseDaMorte(c.p)}.`,
    (c) => `Perdemos ${c.n(c.p)}, ${fraseDaMorte(c.p)}. Tinha ${anosDe(c.p)}.`,
    (c) => `${maiuscula(c.n(c.p))}${c.n(c.p).includes(',') ? ',' : ''} não está mais entre nós. Foi ${fraseDaMorte(c.p)}, aos ${anosDe(c.p)}.`,
    (c) => `Hoje enterramos ${c.n(c.p)}, que morreu ${fraseDaMorte(c.p)}, com ${anosDe(c.p)}.`,
    (c) => `Fecho com esta linha a vida de ${c.n(c.p)}: ${anosDe(c.p)}. Morreu ${fraseDaMorte(c.p)}.`,
    (c) => `A casa de ${c.n(c.p)} ficou em silêncio. Morreu ${fraseDaMorte(c.p)}, aos ${anosDe(c.p)}.`,
    (c) => `${fraseDaMorte(c.p).startsWith('de ') ? 'Foi-se' : 'Morreu'} ${c.n(c.p)}, ${fraseDaMorte(c.p)}, depois de ${anosDe(c.p)} de vida.`,
    (c) => `Escrevo devagar: ${c.n(c.p)} morreu ${fraseDaMorte(c.p)}. Contava ${anosDe(c.p)}.`,
  ],
  bebe: [
    (c) => `${maiuscula(c.n(c.p))} não chegou a completar um ano: morreu ${fraseDaMorte(c.p)}.`,
    (c) => `Durou pouco a vida de ${c.n(c.p)}, que morreu ${fraseDaMorte(c.p)} antes do primeiro ano.`,
    (c) => `Morreu ${c.n(c.p)}, ainda de colo, ${fraseDaMorte(c.p)}.`,
    (c) => `O berço da família ${c.p.familia} está vazio. ${c.p.nome} morreu ${fraseDaMorte(c.p)}.`,
    (c) => `Mal aprendi a escrever o nome de ${c.n(c.p)}, e já o escrevo pela última vez. Morreu ${fraseDaMorte(c.p)}.`,
  ],
  casamento: [
    (c) => `Casaram-se ${c.n(c.p)}${c.n(c.p).includes(',') ? ',' : ''} e ${c.n(c.q)}.`,
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} agora são marido e mulher.`,
    (c) => `Houve casamento: ${c.n(c.p)}${c.n(c.p).includes(',') ? ',' : ''} com ${c.n(c.q)}.`,
    (c) => `${c.q.nome} pediu, ${c.p.nome} disse sim, e a vila inteira foi ver. Escrevo os nomes por inteiro: ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)}.`,
    (c) => `As famílias ${c.d.familias?.[0] ?? c.p.familia} e ${c.d.familias?.[1] ?? c.q.familia} beberam da mesma caneca: ${c.p.nome} e ${c.q.nome} se casaram.`,
    (c) => `Uma mão segurou a outra diante de todos. ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} se casaram.`,
    (c) => `Desde hoje ${c.p.nome} e ${c.q.nome} dividem o mesmo teto. Foi um casamento ${c.inverno ? 'de inverno, com muita lenha no fogo' : 'com as portas abertas'}.`,
  ],
  festa_verao: [
    (c) => c.base,
    () => 'O sol quase não se pôs, e nós também não nos deitamos. Foi a festa do solstício de verão.',
    () => 'Festa do solstício. A fogueira ficou mais alta que os telhados.',
    () => 'Chegou o dia mais comprido do ano, e a vila o gastou inteiro dançando.',
    () => 'Fizemos a roda do solstício em volta do fogo. Os mais novos pularam as brasas, os mais velhos fingiram não ver.',
    () => 'Solstício de verão: flores nas portas, cerveja nas canecas e ninguém no campo.',
    () => 'Na festa do sol, até quem não dança bateu palmas.',
    () => 'Queimamos o que era velho na fogueira do solstício, e cada um pediu baixinho o que queria.',
    () => 'A noite do solstício foi clara. Dava para ler este livro sem vela.',
  ],
  festa_colheita: [
    (c) => c.base,
    () => 'O último campo foi colhido, e a mesa se armou na praça. Festa da colheita.',
    () => 'Com o grão guardado, a vila pôde enfim sentar. Comemos juntos até a lua subir.',
    () => 'Festa da colheita. Freyr teve a sua parte antes de nós, como deve ser.',
    () => 'As foices foram penduradas e as canecas desceram da prateleira. Assim se festeja a colheita.',
    () => 'Quem ceifou contou vantagem, quem carregou reclamou das costas, e todos comeram bem. Foi a festa da colheita.',
    () => 'Trançamos a coroa do último feixe e a penduramos na praça. A colheita acabou.',
    () => 'Festejamos a colheita com pouca luz e muita comida.',
  ],
  festa_jol: [
    (c) => c.base,
    () => 'Jól. A noite é a mais longa do ano, e por isso a passamos juntos.',
    () => 'Acendemos o tronco do Jól. Enquanto ele durar, ninguém fala de trabalho.',
    () => 'No Jól deixamos um prato na mesa para quem já não está.',
    () => 'O sol está no ponto mais baixo. A partir do Jól, cada dia ganha um pouco de luz.',
    () => 'Veio o Jól com neve na porta. Brindamos três vezes: aos deuses, aos mortos e ao ano que vem.',
    () => 'As crianças esperaram a noite inteira para ouvir Odin passar com os cavalos. Dormiram antes. É Jól.',
    () => 'A casa cheia, a neve lá fora e o tronco no fogo: é o Jól, como no tempo dos primeiros.',
    () => 'Festejamos o Jól. Por uma noite o frio não entrou.',
  ],
  mercador_chega: [
    (c) => `O mercador ${c.d.nome} chegou a pé pelo vale, com um cavalo carregado.`,
    (c) => `Ouvimos o sino do cavalo antes de ver ${c.d.nome}, o mercador, descer o vale.`,
    (c) => `As crianças correram a avisar: vem aí ${c.d.nome}, o mercador, com a carga coberta.`,
    (c) => `${c.d.nome}, que vive de caminho em caminho, parou na nossa praça e montou a banca.`,
    (c) => `Temos mercador na vila. É ${c.d.nome}, com lama até os joelhos.`,
    (c) => `Chegou ${c.d.nome} com o cavalo e as notícias dos outros vales. Mercador sabe de tudo.`,
    (c) => `O cachorro latiu, as portas se abriram: era ${c.d.nome}, o mercador.`,
    (c) => `Veio gente de fora: o mercador ${c.d.nome}, que pediu água para o cavalo antes de pedir para si.`,
  ],
  mercador_troca: [
    (c) => `Trocamos com o mercador ${c.d.nome} ${c.d.leva} por ${c.d.traz}.`,
    (c) => `Fechado o negócio com ${c.d.nome}: ${c.d.leva} por ${c.d.traz}.`,
    (c) => `${c.d.nome} levou ${c.d.leva} e nos deixou ${c.d.traz}. Regateamos a manhã inteira.`,
    (c) => `Demos ${c.d.leva} e recebemos ${c.d.traz}. ${c.d.nome} jurou que saiu perdendo, como sempre juram.`,
    (c) => `Agora temos ${c.d.traz}. Do nosso lado, ${c.d.leva}: já vai tudo no cavalo de ${c.d.nome}.`,
    (c) => `Contei e anotei. O que saiu: ${c.d.leva}. O que entrou: ${c.d.traz}. O mercador era ${c.d.nome}.`,
    (c) => `Precisávamos de ${c.d.traz}, e ${c.d.nome} tinha. Pagamos com ${c.d.leva}.`,
  ],
  mercador_nada: [
    (c) => `O mercador ${c.d.nome} mostrou o que trazia, mas não tínhamos o que trocar.`,
    (c) => `Olhamos a banca de ${c.d.nome} com as mãos nos bolsos. Não sobra nada para trocar.`,
    (c) => `${c.d.nome} abriu a carga e tornou a fechá-la. Este ano a vila não teve com que pagar.`,
    (c) => `Nenhum negócio com ${c.d.nome}. O que temos, precisamos.`,
  ],
  chegada_familia: [
    (c) => c.base,
    (c) => `Gente nova: a família ${c.p.familia} veio de um vale vizinho${c.d.comFilhos}. ${c.p.nome} e ${c.q.nome} pediram pouso e ficaram.`,
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} chegaram${c.d.comFilhos}, com tudo o que tinham às costas. São a família ${c.p.familia}.`,
    (c) => `Abrimos lugar para a família ${c.p.familia}, que deixou outro vale${c.d.comFilhos}.`,
    (c) => `Vieram a pé e cansados: ${c.p.nome}, ${c.q.nome}${c.d.comFilhos ? ` e ${c.d.comFilhos.replace(' com ', '')}` : ''}. A família ${c.p.familia} agora é daqui.`,
    (c) => `A vila ganhou um sobrenome: ${c.p.familia}. Chegaram de longe${c.d.comFilhos}.`,
  ],
  chegada_um: [
    (c) => `${nomeCompleto(c.p)} chegou de longe procurando vida nova.`,
    (c) => `Apareceu na praça ${nomeCompleto(c.p)}, sem ninguém, pedindo trabalho e pouso.`,
    (c) => `Recebemos ${nomeCompleto(c.p)}, que veio ${g(c.p, 'sozinho', 'sozinha')} de outro vale.`,
    (c) => `Mais um prato na mesa: ${nomeCompleto(c.p)} chegou de fora e quer ficar.`,
    (c) => `${nomeCompleto(c.p)} contou pouco de onde vem. Trouxe duas mãos boas, e basta.`,
  ],
  partida: [
    (c) => `${nomeCompleto(c.p)} partiu para tentar a vida em outro lugar.`,
    (c) => `${maiuscula(c.n(c.p))}${c.n(c.p).includes(',') ? ',' : ''} foi embora do vale. Levou um saco e um pão.`,
    (c) => `Não segurei ${c.n(c.p)}: queria outro lugar, e foi procurá-lo.`,
    (c) => `Ao amanhecer ${nomeCompleto(c.p)} já ia longe na trilha. Não volta tão cedo, se voltar.`,
    (c) => `A vila ficou pequena para ${nomeCompleto(c.p)}, que partiu.`,
  ],
  casa_nova: [
    (c) => `A família de ${nomeCompleto(c.p)} se mudou para uma casa nova.`,
    (c) => `${nomeCompleto(c.p)} já dorme debaixo do próprio telhado.`,
    (c) => `Acendeu-se uma lareira nova: a da casa de ${nomeCompleto(c.p)}.`,
    (c) => `Ficou pronta a casa de ${nomeCompleto(c.p)}. Ainda cheira a madeira cortada.`,
    (c) => `${c.p.nome} carregou as últimas panelas e fechou a porta por dentro. A casa nova é ${g(c.p, 'dele', 'dela')}.`,
  ],
  casa_reforma: [
    (c) => `A família de ${nomeCompleto(c.p)} reformou uma casa vazia.`,
    (c) => `Uma casa que estava fechada voltou a ter fumaça: ${nomeCompleto(c.p)} mora lá.`,
    (c) => `${nomeCompleto(c.p)} trocou as tábuas podres de uma casa abandonada e fez dela a sua.`,
    (c) => `Casa vazia chama rato. Melhor que ${nomeCompleto(c.p)} a tenha ocupado.`,
  ],
  lobos: [
    (c) => c.base,
    (c) => `Lobos no pasto durante a noite. Faltam ${c.d.quantas === 1 ? 'uma ovelha' : `${conta(c.d.quantas, true)} ovelhas`}.`,
    (c) => `De manhã havia sangue na neve e ${c.d.quantas === 1 ? 'uma ovelha a menos' : `${conta(c.d.quantas, true)} ovelhas a menos`}. Foram os lobos.`,
    (c) => `Ouvimos os uivos e chegamos tarde. Os lobos levaram ${c.d.quantas === 1 ? 'uma ovelha' : `${conta(c.d.quantas, true)} ovelhas`}.`,
    (c) => `A mata teve fome e veio cobrar de nós: ${c.d.quantas === 1 ? 'uma ovelha' : `${conta(c.d.quantas, true)} ovelhas`}.`,
    (c) => `Os lobos abriram caminho até o rebanho. ${c.d.quantas === 1 ? 'Uma ovelha se foi' : `${maiuscula(conta(c.d.quantas, true))} ovelhas se foram`}.`,
  ],
  inverno: [
    (c) => c.base,
    () => 'O inverno veio duro. A água dos baldes congela dentro de casa.',
    () => 'Será inverno dos rigorosos: o rio já tem gelo nas margens, e a lenha desce depressa.',
    () => 'A neve chegou cedo e com raiva. Cada casa conta os troncos que tem.',
    () => 'Frio de rachar pedra. Este inverno vai pedir muita lenha.',
    () => 'O vento do norte entrou no vale e não quer sair. Começou um inverno rigoroso.',
  ],
  tempestade: [
    (c) => c.base,
    () => 'O céu desabou sobre os campos. Parte da plantação está deitada na lama.',
    () => 'Thor passou por cima de nós, e com pressa. Perdemos parte do que estava plantado.',
    () => 'Choveu e ventou como poucas vezes vi. De manhã fomos levantar o que dava dos campos.',
    () => 'Tempestade. As casas aguentaram, as plantas nem todas.',
  ],
  colheita_farta: [
    (c) => c.base,
    () => 'Não há saco que chegue para tanto grão. Colheita farta.',
    () => 'A terra foi generosa este ano, e os depósitos estão cheios até a porta.',
    () => 'Há anos em que tudo dá certo. A colheita foi grande.',
    () => 'Colhemos tanto que os carregadores se queixam. Boa queixa.',
  ],
  colheita_fraca: [
    (c) => c.base,
    () => 'Pouco sol, pouco grão. O inverno vai ser de contas apertadas.',
    () => 'A colheita foi magra. Vi gente medindo a farinha com o olhar.',
    () => 'O verão não quis saber de nós. Colhemos pouco.',
    () => 'Os campos deram menos do que pedimos. É preciso guardar desde já.',
  ],
  briga: [
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} brigaram ${c.d.porque} e não se falam mais.`,
    (c) => `Romperam ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)}. Foi ${c.d.porque}.`,
    (c) => `Ouviu-se da praça a briga de ${c.a} e ${c.b}, ${c.d.porque}. Agora um atravessa a rua quando vê o outro.`,
    (c) => `Entre ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} acabou a conversa. Tudo ${c.d.porque}.`,
    (c) => `Disseram um ao outro o que não se desdiz: ${c.a} e ${c.b} brigaram ${c.d.porque}.`,
  ],
  briga_de_novo: [
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} voltaram a brigar. Começou ${c.d.porque} e não acaba.`,
    (c) => `Outra vez ${c.a} e ${c.b}. Já é a ${c.d.vezes <= 10 ? ORDEM[c.d.vezes].replace(/o$/, 'a') : `${c.d.vezes}ª`} briga, e tudo começou ${c.d.porque}.`,
    (c) => `Nem o tempo amansa ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)}, que tornaram a brigar.`,
    (c) => `${c.a} e ${c.b} se cruzaram, e bastou. Brigaram de novo.`,
  ],
  luta: [
    (c) => c.base,
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} passaram das palavras aos punhos, ${c.d.porque}. ${c.d.ferido ? `${c.d.ferido} levou a pior.` : 'Foi preciso separá-los.'}`,
    (c) => `Houve socos na vila: ${c.a} contra ${c.b}, ${c.d.porque}.${c.d.ferido ? ` ${c.d.ferido} foi para casa com a ajuda dos outros.` : ' Ninguém se feriu de verdade.'}`,
    (c) => `Rolaram no chão ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)}, ${c.d.porque}. ${c.d.ferido ? `Quem mais apanhou foi ${c.d.ferido}.` : 'Levantaram-se os dois, cada um para o seu lado.'}`,
  ],
  pazes: [
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} fizeram as pazes.`,
    (c) => `${c.a} estendeu a mão, e ${c.b} a apertou. Acabou a briga.`,
    (c) => `Já se falam de novo ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)}.`,
    (c) => `Vi ${c.a} e ${c.b} bebendo da mesma jarra. Estão em paz.`,
    (c) => `O que estava quebrado entre ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} foi remendado.`,
  ],
  negativa: [
    (c) => `${nomeCompleto(c.p)} pediu ${c.d.pediu} a ${nomeCompleto(c.q)}, e ouviu não: ${c.d.porque}.`,
    (c) => `${nomeCompleto(c.q)} negou ${c.d.pediu} a ${nomeCompleto(c.p)}. A razão, dizem: ${c.d.porque}.`,
    (c) => `Bateu à porta de ${c.b} e voltou de mãos vazias: foi ${nomeCompleto(c.p)}, que pedia ${c.d.pediu}. Motivo: ${c.d.porque}.`,
    (c) => `Entre vizinhos também se diz não. ${c.a} precisava de ${c.d.pediu}, e ${c.b} recusou: ${c.d.porque}.`,
  ],
  divida_perdoada: [
    (c) => `${nomeCompleto(c.p)} perdoou a dívida de ${nomeCompleto(c.q)}, que não tinha como pagar.`,
    (c) => `${c.b} devia e não podia pagar. ${nomeCompleto(c.p)} rasgou a conta.`,
    (c) => `Ouvi ${c.a} dizer a ${c.b}: "Entre nós não há mais dívida." Fica escrito.`,
    (c) => `${nomeCompleto(c.p)} esqueceu de propósito o que ${nomeCompleto(c.q)} lhe devia.`,
  ],
  divida_perdida: [
    (c) => `${nomeCompleto(c.p)} desistiu de cobrar ${nomeCompleto(c.q)}. A vila inteira sabe quem não pagou.`,
    (c) => `Três invernos esperou ${c.a} pelo que ${nomeCompleto(c.q)} devia. Não espera mais.`,
    (c) => `Risco aqui uma dívida que não se pagou: a de ${nomeCompleto(c.q)} com ${nomeCompleto(c.p)}.`,
    (c) => `${nomeCompleto(c.q)} nunca pagou a ${c.a}. Quem for vender a ${g(c.q, 'ele', 'ela')}, que saiba.`,
  ],
  pazes_chefe: [
    (c) => c.base,
    (c) => `${c.r?.nome ?? 'O chefe'} pôs ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} frente a frente, e a briga acabou ali.`,
    (c) => `Foi preciso ${c.r?.nome ?? 'o chefe'} se meter para que ${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} se acertassem.`,
    (c) => `${nomeCompleto(c.p)} e ${nomeCompleto(c.q)} apertaram as mãos diante de ${c.r?.nome ?? 'todos'}. Sem sorrir, mas apertaram.`,
  ],
  sonho_montanha: [
    (c) => c.base,
    (c) => `${nomeCompleto(c.p)} subiu as montanhas com neve até a cintura e voltou pelo outro lado.`,
    (c) => `Ninguém acreditava, mas ${nomeCompleto(c.p)} voltou das montanhas, em pleno inverno, com gelo na roupa e um sorriso.`,
    (c) => `Fica escrito que ${nomeCompleto(c.p)} atravessou as montanhas no inverno. Quem duvidar, que veja as botas.`,
    (c) => `Passou dias perdido na neve, e tornou a aparecer: ${nomeCompleto(c.p)} cruzou as montanhas.`.replace('perdido', g(c.p, 'perdido', 'perdida')),
  ],
  sonho_viagem: [
    (c) => c.base,
    (c) => `Já tínhamos saudade quando ${nomeCompleto(c.p)} voltou de além do vale. Fala de um lugar onde o rio não tem outra margem.`,
    (c) => `${nomeCompleto(c.p)} foi ver o que há depois do vale, e viu. Voltou com os pés gastos.`,
    (c) => `Há outro vale depois do nosso, e outro depois desse. Quem diz é ${nomeCompleto(c.p)}, que foi e voltou.`,
    (c) => `Chegou ${nomeCompleto(c.p)}, de volta da longa viagem. Trouxe uma concha, e a passa de mão em mão.`,
  ],
  sonho: [
    (c) => c.base,
    (c) => `${c.base} Eu sabia desse sonho.`,
    (c) => `Há sonhos que se cumprem. ${c.base}`,
    (c) => `Uma notícia boa, de um só, e que alegrou muitos. ${c.base}`,
  ],
  cura: [
    (c) => `${nomeCompleto(c.p)} curou ${nomeCompleto(c.q)}, que estava com ${c.d.doenca}.`,
    (c) => `${c.q.nome} já anda de pé. Estava com ${c.d.doenca}, e ${nomeCompleto(c.p)} não saiu do lado.`,
    (c) => `As ervas de ${c.p.nome} venceram: ${nomeCompleto(c.q)} já não tem ${c.d.doenca}.`,
    (c) => `Demos ${nomeCompleto(c.q)} por ${g(c.q, 'perdido', 'perdida')}, com ${c.d.doenca}. ${nomeCompleto(c.p)} não deu.`,
  ],
  memoria_jol: [
    (c) => `Na noite do Jól, em volta do fogo, ${nomeCompleto(c.p)} contou ${c.d.titulo}. ${c.d.como}`,
    (c) => `Pediram uma história no Jól, e ${nomeCompleto(c.p)} escolheu contar ${c.d.titulo}. ${c.d.como}`,
    (c) => `Quando o fogo baixou, ${nomeCompleto(c.p)} contou aos mais novos ${c.d.titulo}. ${c.d.como}`,
    (c) => `Este Jól teve silêncio: ${nomeCompleto(c.p)} contava ${c.d.titulo}. ${c.d.como}`,
    (c) => `A história da noite do Jól coube a ${nomeCompleto(c.p)}. Contou ${c.d.titulo}. ${c.d.como}`,
  ],
  convite_aceito: [
    (c) => `${nomeCompleto(c.p)} aceitou o convite da guilda e é ${g(c.p, 'mestre', 'mestra')} ${c.d.arte}.`,
    (c) => `A guilda bateu à porta de ${nomeCompleto(c.p)}, e a resposta foi sim. Temos ${g(c.p, 'mestre', 'mestra')} ${c.d.arte}.`,
    (c) => `Escrevo um título ao lado de um nome: ${nomeCompleto(c.p)}, ${g(c.p, 'mestre', 'mestra')} ${c.d.arte}.`,
    (c) => `Diante dos outros mestres, ${nomeCompleto(c.p)} prometeu ensinar a arte ${c.d.arte} a quem quiser aprender.`,
    (c) => `Quem quiser aprender a arte ${c.d.arte} já sabe a quem procurar: ${nomeCompleto(c.p)} disse sim à guilda.`,
    (c) => `${c.p.nome} ouviu o convite até o fim, limpou as mãos e aceitou. É ${g(c.p, 'mestre', 'mestra')} ${c.d.arte}.`,
    (c) => `A guilda ganhou mais um lugar à mesa. Senta-se nele ${nomeCompleto(c.p)}, ${g(c.p, 'mestre', 'mestra')} ${c.d.arte}.`,
  ],
  convite_recusado: [
    (c) => `A guilda convidou ${nomeCompleto(c.p)} para ser ${g(c.p, 'mestre', 'mestra')} ${c.d.arte}, e ouviu não: ${c.d.porque}.`,
    (c) => `${nomeCompleto(c.p)} disse não à guilda. O motivo que correu a vila: ${c.d.porque}.`,
    (c) => `Ficou vazio o lugar que a guilda guardava para ${nomeCompleto(c.p)}. Dizem que ${c.d.porque}.`,
    (c) => `Ninguém conhece melhor a arte ${c.d.arte} do que ${c.p.nome}, mas ensinar é outra coisa. Recusou: ${c.d.porque}.`,
    (c) => `Os mestres voltaram da casa de ${nomeCompleto(c.p)} calados. Não quis: ${c.d.porque}.`,
    (c) => `Convite feito, convite recusado: ${nomeCompleto(c.p)} não quis, e não haverá outro tão cedo. A razão: ${c.d.porque}.`,
  ],
  convite_justo: [
    (c) => `A guilda chamou ${nomeCompleto(c.p)}, mas não era hora: ${c.d.porque}. Ninguém levou a mal.`,
    (c) => `${nomeCompleto(c.p)} teve de recusar o convite da guilda: ${c.d.porque}. Os mestres entenderam.`,
    (c) => `Os mestres foram convidar ${nomeCompleto(c.p)} e voltaram sem insistir: ${c.d.porque}.`,
    (c) => `Há convites que chegam no ano errado. ${nomeCompleto(c.p)} disse não à guilda: ${c.d.porque}.`,
    (c) => `A cadeira ${c.d.arte} espera por ${nomeCompleto(c.p)}: ${c.d.porque}. A guilda disse que volta outro dia.`,
  ],
  aluno_superou: [
    (c) => `${nomeCompleto(c.p)} passou à frente de ${nomeCompleto(c.q)}, que lhe ensinou a arte ${c.d.arte}.`,
    (c) => `Hoje a vila viu: na arte ${c.d.arte}, ${c.p.nome} já faz melhor do que ${c.q.nome}, com quem aprendeu.`,
    (c) => `${nomeCompleto(c.q)} ${c.d.orgulho ? 'contou a toda a gente, com orgulho,' : 'não gosta de ouvir'} que ${c.p.nome}, ${g(c.p, 'seu aluno', 'sua aluna')}, já sabe mais.`,
    (c) => `Mão nova, mão melhor. ${nomeCompleto(c.p)} deixou para trás ${nomeCompleto(c.q)}, que lhe pôs a primeira ferramenta na mão.`,
  ],
  instrutor: [
    (c) => `Sem mestre ${c.d.arte}, ${nomeCompleto(c.p)} passou a ensinar o que sabe.`,
    (c) => `${nomeCompleto(c.p)} não tem o título, mas é quem ensina a arte ${c.d.arte} por agora.`,
    (c) => `Faltava quem ensinasse a arte ${c.d.arte}. ${nomeCompleto(c.p)} se ofereceu, até haver mestre.`,
    (c) => `Os mais novos pediram, e ${nomeCompleto(c.p)} começou a mostrar a arte ${c.d.arte}.`,
  ],
  aluno_largou: [
    (c) => `${nomeCompleto(c.p)} largou as aulas de ${nomeCompleto(c.q)}: ${c.d.porque}.`,
    (c) => `${c.q.nome} tem um lugar vago entre os alunos. ${nomeCompleto(c.p)} não volta: ${c.d.porque}.`,
    (c) => `Acabaram as aulas de ${nomeCompleto(c.p)} com ${c.q.nome}. A razão: ${c.d.porque}.`,
    (c) => `Nem todo aluno fica. ${nomeCompleto(c.p)} deixou ${nomeCompleto(c.q)}: ${c.d.porque}.`,
  ],
  aluno_formado: [
    (c) => `${nomeCompleto(c.p)} terminou de aprender a arte ${c.d.arte} com ${nomeCompleto(c.q)}.`,
    (c) => `${c.q.nome} deu por terminadas as aulas de ${nomeCompleto(c.p)}. Já pode errar sem ajuda.`,
    (c) => `Mais duas mãos que sabem a arte ${c.d.arte}: as de ${nomeCompleto(c.p)}, que aprendeu com ${c.q.nome}.`,
    (c) => `${nomeCompleto(c.p)} já não precisa de ${c.q.nome} ao lado. Aprendeu o que havia para aprender.`,
    (c) => `Foram anos de aulas, e acabaram bem: ${nomeCompleto(c.p)} sabe a arte ${c.d.arte}.`,
  ],
  horta: [
    (c) => `${nomeCompleto(c.p)} abriu uma horta ao lado de casa: ${c.d.porque}.`,
    (c) => `Há terra revirada junto à porta de ${nomeCompleto(c.p)}. Vai ser horta.`,
    (c) => `${nomeCompleto(c.p)} plantou couve e cebola ao pé de casa. Contou-me a razão: ${c.d.porque}.`,
    (c) => `Mais uma horta na vila, a de ${nomeCompleto(c.p)}.`,
    (c) => `${c.p.nome} cercou um pedaço de chão e semeou verduras: ${c.d.porque}.`,
    (c) => `Vi ${nomeCompleto(c.p)} de joelhos na terra, a fazer canteiros. Dizem que ${c.d.porque}.`,
  ],
  galinhas_compra: [
    (c) => `${nomeCompleto(c.p)} comprou três galinhas do mercador.`,
    (c) => `Três galinhas mudaram de dono: agora ciscam à porta de ${nomeCompleto(c.p)}.`,
    (c) => `${nomeCompleto(c.p)} trouxe da banca três galinhas debaixo do braço. Uma já fugiu e voltou.`,
    (c) => `Haverá ovos na casa de ${nomeCompleto(c.p)}, que comprou galinhas.`,
  ],
  galinhas_dadas: [
    (c) => `${nomeCompleto(c.p)} deu duas galinhas a ${nomeCompleto(c.q)}.`,
    (c) => `Eram galinhas demais para ${nomeCompleto(c.p)}, e de menos para ${nomeCompleto(c.q)}. Acertaram-se: duas atravessaram a rua.`,
    (c) => `${c.b} voltou da casa de ${c.a} com duas galinhas e um sorriso.`,
    (c) => `Quem tem reparte: ${nomeCompleto(c.p)} deu duas galinhas a ${c.q.nome}.`,
    (c) => `Duas galinhas de ${nomeCompleto(c.p)} agora dormem na casa de ${nomeCompleto(c.q)}. Foi presente.`,
  ],
  epidemia: [
    (c) => c.base,
    (c) => `Acabou a ${c.d.nome}. Contei ${c.d.casos} doentes. ${c.d.mortes}`,
    (c) => `A ${c.d.nome} entrou por uma porta e saiu por todas: ${c.d.casos} doentes. ${c.d.mortes}`,
    (c) => `Já se pode visitar os vizinhos. A ${c.d.nome} passou, depois de derrubar ${c.d.casos}. ${c.d.mortes}`,
  ],
  fome: [
    (c) => c.base,
    () => 'Raspamos o fundo dos potes. A vila passa fome.',
    () => 'Hoje a sopa era quase só água. Há fome em todas as casas.',
    () => 'Escrevo com o estômago vazio, como todos aqui. É fome.',
  ],
};

/** Qual forma serve a este evento. O que não tem formas próprias usa o texto simples. */
function chaveDe({ tipo, texto, dados: d }, [p, q]) {
  switch (tipo) {
    case 'morte': return p ? (p.idade < 1 ? 'bebe' : 'morte') : null;
    case 'festa': return d ? `festa_${d.festa}` : null;
    case 'mercador': return d ? (d.chega ? 'mercador_chega' : d.leva ? 'mercador_troca' : 'mercador_nada') : null;
    case 'chegada': return p && d?.familia ? (q ? 'chegada_familia' : null) : p ? 'chegada_um' : null;
    case 'casa': return p ? (texto.includes('reformou') ? 'casa_reforma' : 'casa_nova') : null;
    case 'colheita': return texto.startsWith('Colheita farta') ? 'colheita_farta' : texto.startsWith('O verão') ? 'colheita_fraca' : null;
    case 'briga': return p && q && d ? (d.luta ? 'luta' : d.vezes > 1 ? 'briga_de_novo' : 'briga') : null;
    case 'pazes': return q && d?.sozinhos ? 'pazes' : q && !/pagou/.test(texto) ? 'pazes_chefe' : null;
    case 'sonho': return !p ? null : texto.includes('atravessou as montanhas') ? 'sonho_montanha' : texto.includes('além do vale') ? 'sonho_viagem' : 'sonho';
    case 'negativa': return q && d ? 'negativa' : null;
    case 'divida': return q && d ? (d.perdoou ? 'divida_perdoada' : 'divida_perdida') : null;
    case 'cura': return q && d ? 'cura' : null;
    case 'memoria': return p && d ? 'memoria_jol' : null;
    case 'namoro': return q && d ? (d.sim ? 'namoro' : 'recusa') : null;
    case 'consolo': return q && d ? (d.desabafo ? 'desabafo' : 'consolo') : null;
    case 'perdao': return q && d ? (d.sim ? 'perdao' : 'sem_perdao') : null;
    case 'guilda': return !p || !d ? null : d.superou ? (q ? 'aluno_superou' : null) : d.aceitou ? 'convite_aceito' : d.justo ? 'convite_justo' : 'convite_recusado';
    case 'aprendizado': return !p || !d ? null : d.instrutor ? 'instrutor' : !q ? null : d.largou ? 'aluno_largou' : 'aluno_formado';
    case 'quintal': return !p || !d ? null : d.horta ? 'horta' : d.comprou ? 'galinhas_compra' : q ? 'galinhas_dadas' : null;
    case 'lobos': case 'epidemia': return d ? tipo : null;
    case 'nascimento': case 'casamento': case 'partida': return p ? tipo : null;
    case 'inverno': case 'tempestade': case 'fome': return tipo;
    default: return null;
  }
}

// --- O passado que volta -------------------------------------------------

/** Frases que só valem para estas pessoas e esta vila. Devolve as que cabem hoje. */
function passado(mundo, autor, evento, [p, q, r], chave) {
  const frases = [];
  const anteriores = (tema, filtro = () => true) => mundo.fatos.filter((f) => f.tema === tema && f.id !== evento.id && f.ano < evento.ano && filtro(f)).at(-1);
  const desde = (antes, coisa) => {
    if (!antes) return;
    const ha = evento.ano - antes.ano;
    if (ha >= 6) frases.push(`Não se via ${coisa} desde o ano ${antes.ano}.`, `Os mais velhos lembraram o ano ${antes.ano}.`);
    else frases.push(ha === 1 ? `No ano passado já tinha sido assim.` : `É a segunda vez em ${conta(ha)} anos.`);
  };
  if (chave === 'morte') {
    const feitos = mundo.feitos.filter((f) => f.quemId === p.id).toSorted((a, b) => Math.abs(b.valor) - Math.abs(a.valor));
    if (feitos[0]) frases.push(feitos[0].valor > 0 ? `No ano ${feitos[0].ano}, ${feitos[0].texto}, e é assim que a vila vai lembrar.` : `Ainda se falava disto: no ano ${feitos[0].ano}, ${feitos[0].texto}. Agora já não importa.`);
    if (p.filhos) frases.push(`Teve ${p.filhos === 1 ? g(p, 'um só filho', 'um só filho') : `${conta(p.filhos)} filhos`}.`);
    if (p.idade >= 14 && p.sonho.realizadoNoAno == null) frases.push(`Queria ${textoDoSonho(p.sonho)}, e não deu tempo.`);
    else if (p.sonhosRealizados.length) frases.push(`Ao menos conseguiu ${textoDoSonho(p.sonhosRealizados.at(-1))}.`);
    if (p.idade >= 78) frases.push('Poucos aqui viram tantos invernos.');
    if (p.anosNoOficio >= 15) frases.push(`Foram ${p.anosNoOficio} anos no mesmo ofício.`);
    const divida = mundo.dividas.find((d) => d.paraId === p.id || d.deId === p.id);
    if (divida) frases.push(divida.deId === p.id ? `Deixa uma dívida com ${buscarPessoa(mundo, divida.paraId)?.nome}.` : `${buscarPessoa(mundo, divida.deId)?.nome} ainda lhe devia.`);
  }
  if (chave === 'nascimento' && q) {
    const irmaos = [...mundo.pessoas, ...mundo.mortos].filter((x) => x.maeId === q.id && x !== p);
    if (!irmaos.length) frases.push('É a primeira criança dos dois.');
    else if (irmaos.length < 10) frases.push(`É ${g(p, 'o', 'a')} ${g(p, ORDEM[irmaos.length + 1], ORDEM[irmaos.length + 1].replace(/o$/, 'a'))} de ${q.nome}.`);
    if (irmaos.length && irmaos.every((x) => x.sexo !== p.sexo) && irmaos.length > 1) frases.push(`Até aqui só tinham ${g(p, 'meninas', 'meninos')}.`);
    if (irmaos.some((x) => !x.vivo && x.idade < 5)) frases.push(`${q.nome} já perdeu uma criança antes. Desta vez não tira os olhos do berço.`);
    const avos = [q.paiId, q.maeId, r?.paiId, r?.maeId].map((id) => buscarPessoa(mundo, id)).filter((x) => x?.vivo);
    if (avos[0]) frases.push(`${avos[0].nome}, ${g(avos[0], 'o avô', 'a avó')}, foi ${g(avos[0], 'o primeiro', 'a primeira')} a chegar.`);
  }
  if (chave === 'casamento' && q) {
    const rixa = mundo.rixas.find((x) => [x.a, x.b].includes(p.id) && [x.a, x.b].includes(q.id));
    if (rixa) frases.push(`E pensar que no ano ${Math.floor(rixa.desde / DIAS_POR_ANO) + 1} os dois brigavam.`);
    for (const x of [p, q]) if (x.viuvezDia != null) frases.push(`${x.nome} tinha enviuvado no ano ${Math.floor(x.viuvezDia / DIAS_POR_ANO) + 1}.`);
    if (Math.abs(p.idade - q.idade) >= 8) frases.push(`${conta(Math.abs(p.idade - q.idade))[0].toUpperCase()}${conta(Math.abs(p.idade - q.idade)).slice(1)} anos separam um do outro.`);
    if (p.idade < 18 && q.idade < 18) frases.push('São muito novos os dois.');
    if (sentimento(p, q) >= 60) frases.push('Eram amigos muito antes disso.');
  }
  if (['briga', 'briga_de_novo', 'luta'].includes(chave)) {
    const deP = mundo.rixas.filter((x) => [x.a, x.b].includes(p.id)).length;
    if (deP >= 3) frases.push(`${distinto(p, q)} já soma ${conta(deP, true)} brigas nestes anos.`);
    if (p.maeId != null && p.maeId === q.maeId) frases.push(p.sexo === 'F' && q.sexo === 'F' ? 'E são irmãs.' : 'E são irmãos.');
    if (p.conjugeId === q.id) frases.push('E dormem na mesma casa.');
  }
  if (chave === 'inverno') desde(anteriores('frio'), 'um inverno assim');
  if (chave === 'lobos') desde(anteriores('lobos'), 'lobo tão perto');
  if (chave === 'tempestade') desde(anteriores('fome', (f) => f.titulo.startsWith('a tempestade')), 'céu assim');
  if (chave === 'epidemia') desde(anteriores('doenca'), 'tanta gente de cama');
  if (chave === 'colheita_farta') desde(anteriores('fartura'), 'tanto grão');
  if (chave === 'colheita_fraca') desde(anteriores('fome'), 'mesa tão curta');
  if (chave === 'fome') desde(anteriores('fome', (f) => f.titulo.startsWith('a fome')), 'fome');
  if (chave?.startsWith('festa')) {
    const falta = mundo.mortos.filter((x) => !x.partiu && x.idade >= 15 && mundo.diaTotal - x.morte < DIAS_POR_ANO).at(-1);
    if (falta) frases.push(`Faltou ${falta.nome} na roda.`, `Alguém disse o nome de ${falta.nome}, e a música parou um instante.`);
    const casados = mundo.pessoas.find((x) => x.conjugeId != null && x.idade < 25 && x.filhos === 0);
    if (casados) frases.push(`${casados.nome} e ${buscarPessoa(mundo, casados.conjugeId).nome} foram os últimos a sair.`);
    const brigados = mundo.rixas.findLast((x) => x.estado === 'aberta' && x.grau > 1);
    const [um, outro] = [brigados?.a, brigados?.b].map((id) => buscarPessoa(mundo, id));
    if (um?.vivo && outro?.vivo) frases.push(`${distinto(um, outro)} e ${distinto(outro, um)} ficaram cada um de um lado do fogo.`);
    const velho = mundo.pessoas.reduce((a, b) => (b.idade > a.idade ? b : a));
    if (velho.idade >= 70) frases.push(`${velho.nome}, com ${velho.idade} anos, ainda deu a sua volta.`);
    frases.push(`Éramos ${mundo.pessoas.length}.`);
  }
  if (chave === 'mercador_chega') {
    const vezes = mundo.eventos.filter((e) => e.tipo === 'mercador' && e.id < evento.id && e.dados?.chega && e.dados.nome === evento.dados.nome).length;
    if (vezes) frases.push(`É a ${vezes + 1 <= 10 ? ORDEM[vezes + 1].replace(/o$/, 'a') : `${vezes + 1}ª`} vez que o recebemos.`);
    const criancas = mundo.pessoas.filter((x) => x.idade >= 6 && x.idade < 15);
    const crianca = criancas[Math.floor(sortear(mundo) * criancas.length)];
    if (crianca) frases.push(`${crianca.nome} não saiu de perto da banca.`, `${crianca.nome} quis saber quanto custava o cavalo.`, `Vi ${crianca.nome} a imitar o andar dele.`);
  }
  if (chave === 'partida' && autor && sentimento(autor, p) >= 30) frases.push('Vou sentir a falta.');
  // O laço de quem escreve com a pessoa muda a página.
  const laco = p && p !== autor && autor ? sentimento(autor, p) : 0;
  if (chave === 'morte' && laco <= -25) frases.push(`Eu e ${p.nome} não nos dávamos. Mesmo assim, tirei o gorro.`, 'Não vou fingir uma tristeza que não tenho, mas escrevo direito.');
  if (chave === 'morte' && laco >= 45) frases.push(`Tenho ainda uma coisa que ${p.nome} me emprestou.`, `Vou continuar a procurar ${p.nome} com os olhos na praça.`);
  if (chave === 'casamento' && laco >= 45) frases.push(`Conheço ${p.nome} como poucos, e nunca vi aquele sorriso.`);
  if (['negativa', 'divida_perdida', 'briga', 'luta'].includes(chave) && q) {
    const outro = sentimento(autor, q);
    if (laco - outro >= 35) frases.push(`Fico do lado de ${distinto(p, q)}, e não escondo.`);
    else if (outro - laco >= 35) frases.push(`${distinto(q, p)} teve os seus motivos, e eu os entendo.`);
  }
  if (chave === 'cura' && q && sentimento(autor, q) >= 45) frases.push('Respirei fundo pela primeira vez em dias.');
  return frases;
}

// --- O comentário de quem escreve -----------------------------------------

const COMENTARIOS = {
  nascimento: {
    devoto: ['Que Freya proteja a criança.', 'Pedimos às Nornas um fio comprido.', 'Aspergimos a água e dissemos o nome três vezes.', 'Deixei uma vela acesa a noite toda.'],
    curioso: ['Quem será, daqui a vinte anos?', 'Anotei a hora e o vento que soprava.', 'Tem os olhos abertos, como quem já faz perguntas.', 'Tentei descobrir com quem se parece. Ainda não sei.'],
    sociavel: ['Houve festa e cerveja na casa.', 'Meio povoado foi ver o bebê.', 'Fiquei para a segunda caneca, e para a terceira.', 'A casa não teve sossego de tanta visita.'],
    diligente: ['Mais duas mãos para o trabalho, um dia.', 'Já há berço pronto.', 'O pai voltou ao serviço antes do meio-dia.', 'Levei panos limpos e voltei a escrever.'],
    coragem: ['Chorou alto. Bom sinal.', 'Nasceu forte.', 'Agarrou o meu dedo e não largou.', 'Veio ao mundo de punhos fechados.'],
    genioso: ['Chorou a noite toda e ninguém dormiu.', 'Mais uma boca para alimentar.', 'Dizem que é linda. Todas são iguais nessa idade.', 'Espero que puxe à mãe.'],
    empatia: ['A mãe chorou de alívio, e eu com ela.', 'Levei um caldo quente à casa.', 'O pai não sabia onde pôr as mãos.', 'Nunca me acostumo com a beleza disso.'],
    ambicao: ['Que faça mais do que nós fizemos.', 'A vila cresce, e isso é bom.', 'Um dia talvez chefie este lugar.', 'Cada nome novo deixa este livro mais pesado.'],
  },
  morte: {
    devoto: ['Que os antepassados abram a porta.', 'O fogo ficou aceso até a manhã.', 'Pusemos uma moeda na mão, para a travessia.', 'Os deuses sabem o que fazem. Eu é que não sei.'],
    curioso: ['Levou consigo histórias que não escrevi a tempo.', 'Pergunto-me o que viu no fim.', 'Devia ter feito mais perguntas enquanto podia.', 'Procurei o seu nome nas páginas antigas. Aparece mais do que eu lembrava.'],
    sociavel: ['A mesa ficou grande demais.', 'Choramos todos juntos.', 'Cada um contou uma lembrança, e rimos no meio do choro.', 'Hoje ninguém quis comer sozinho.'],
    diligente: ['O trabalho que deixou, outros terminarão.', 'Cavamos a terra ao amanhecer.', 'As ferramentas já têm novo dono.', 'Lavei as mãos e vim escrever.'],
    coragem: ['Partiu sem medo.', 'Não se queixou nenhuma vez.', 'Assim quero ir também, de olhos abertos.', 'Olhou a morte de frente, dizem.'],
    genioso: ['A vida aqui é injusta, e escrevo isto com raiva.', 'Tínhamos contas a acertar, e ficaram.', 'Não me venham dizer que era a hora.', 'Quase parti a pena.'],
    empatia: ['Fiquei com a família até o fogo apagar.', 'Dói ver os que ficam.', 'Não havia o que dizer, então não disse nada.', 'Segurei a escada, a cesta, o que me deram para segurar.'],
    ambicao: ['O que fez continua de pé.', 'Que o nome fique neste livro.', 'Uma vida cabe em duas linhas. É pouco.', 'Cabe a nós fazer com que valha.'],
  },
  bebe: {
    devoto: ['Que descanse em paz.', 'Freya cuida dos pequenos que partem cedo.'], curioso: ['Nem deu tempo de conhecer a sua voz.', 'Pergunto-me quem teria sido.'],
    sociavel: ['As vizinhas não deixaram a mãe sozinha.', 'Choramos todos juntos.'], diligente: ['O berço voltou para o canto da casa.', 'Ninguém trabalhou naquele dia.'],
    coragem: ['Lutou até onde pôde.', 'Os pais estão de pé, não sei como.'], genioso: ['A vida aqui é injusta, e escrevo isto com raiva.', 'Não há palavra que sirva.'],
    empatia: ['Segurei a mão da mãe. Não havia mais o que fazer.', 'A casa ficou muito quieta.'], ambicao: ['Podia ter sido tanta coisa.', 'Ao menos o nome fica escrito.'],
  },
  casamento: {
    devoto: ['O martelo de Thor abençoou a noiva, como manda o costume.', 'Que Frigg lhes dê paz em casa.', 'Juraram sobre o anel, e os deuses ouviram.'],
    curioso: ['Eu já desconfiava havia meses.', 'Observei os dois: vai dar certo.', 'Queria saber quem falou primeiro. Nenhum dos dois conta.'],
    sociavel: ['Dançamos até o sol nascer.', 'Nunca vi tanta gente cantando.', 'Acabei cantando também, e peço desculpa a quem ouviu.'],
    diligente: ['No dia seguinte já estavam trabalhando.', 'Vão precisar de casa.', 'Ajudei a carregar as mesas de volta.'],
    coragem: ['É preciso coragem, e os dois têm.', 'Não hesitaram no sim.', 'Prometer uma vida inteira é mais do que matar um urso.'],
    genioso: ['Veremos quanto dura a paciência.', 'A cerveja acabou cedo demais.', 'O discurso do tio foi comprido como o inverno.'],
    empatia: ['Olhavam-se como se não houvesse mais ninguém.', 'Alegrei-me por eles.', 'A mãe da noiva sorriu e chorou ao mesmo tempo.'],
    ambicao: ['Duas boas famílias ficam mais fortes.', 'Falaram logo em aumentar a casa.', 'É assim que uma vila vira cidade.'],
  },
  ruim: {
    devoto: ['Peço aos deuses que baste.', 'Alguma coisa fizemos para merecer isto, ou nada, o que é pior.', 'Fui acender uma vela.'], curioso: ['Hei de procurar nos livros velhos se já foi assim.', 'Anoto o dia, para comparar com os próximos.', 'Queria entender por que agora.'],
    sociavel: ['Juntamo-nos na praça só para não ficar cada um na sua casa.', 'Falou-se disso a noite toda.', 'Rimos um pouco, de nervoso.'], diligente: ['Amanhã se conserta o que der.', 'Não adianta lamentar: há o que fazer.', 'Já dividimos as tarefas.'],
    coragem: ['Já passamos por pior.', 'Ninguém fugiu.', 'Que venha o próximo.'], genioso: ['Era só o que faltava.', 'Eu bem que avisei.', 'Escrevo pouco para não escrever o que penso.'],
    empatia: ['Passei pelas casas para ver quem precisava de algo.', 'Vi medo nos olhos das crianças.', 'Dividimos o que havia.'], ambicao: ['Da próxima vez estaremos preparados.', 'Uma vila se faz também disto.', 'Havemos de rir disso, quando formos muitos.'],
  },
  festa: {
    devoto: ['Agradecemos antes de comer.', 'Derramei um gole na terra.', 'Os deuses também gostam de música.', 'Ninguém se esqueceu da parte deles.'],
    curioso: ['Reparei em cada detalhe, para contar direito.', 'Contei as canecas, e perdi a conta.', 'Aprendi uma canção que não conhecia.', 'Fiquei a olhar quem dançava com quem.'],
    sociavel: ['Quem não foi, perdeu.', 'Conversei com todo mundo, e com alguns duas vezes.', 'Cantei até ficar sem voz.', 'Acordei quem quis dormir cedo.'],
    diligente: ['No dia seguinte o trabalho continuou.', 'Cada um trouxe o que pôde.', 'Tudo ficou limpo antes de escurecer.', 'Armei as mesas, e desarmei também.'],
    coragem: ['Dias assim valem os outros.', 'Brindei aos que não têm medo.', 'Fiquei até só haver brasa.', 'Houve quem saltasse a fogueira duas vezes.'],
    genioso: ['Até eu gostei, e não sou de gostar.', 'Não me peçam para dançar outra vez.', 'Havia barulho demais, mas passa.', 'A música estava desafinada, e ninguém quis ouvir isso de mim.'],
    empatia: ['Foi bom ver tanta gente sorrindo.', 'Guardei um pedaço para quem não pôde vir.', 'Há dias em que gosto muito desta gente.', 'Levei um prato a quem ficou de cama.'],
    ambicao: ['Ainda faremos maior.', 'Que os outros vales saibam disto.', 'Uma vila que festeja assim vai longe.', 'Da próxima vez a mesa terá de ser maior.'],
  },
  visita: {
    devoto: ['Quem vem de longe é mandado por alguém.', 'Demos pão e sal, como manda o costume.', 'Que os deuses lhe guardem o caminho.'],
    curioso: ['Fiz mais perguntas do que devia.', 'Quis saber de cada vale por onde passou.', 'Aprendi três palavras novas.'],
    sociavel: ['À noite já nos tratávamos pelo nome.', 'Não faltou quem oferecesse cama.', 'Conversa de fora vale mais que mercadoria.'],
    diligente: ['Anotei tudo, até o que não me pediram.', 'As contas ficaram certas.', 'E voltamos ao serviço.'],
    coragem: ['Deu vontade de sair pelo mundo.', 'É preciso ter pernas e peito para aquela estrada.', 'Um dia sou eu que vou.'],
    genioso: ['Fala muito, para o meu gosto.', 'Desconfio de quem sorri tanto.', 'Podia ter vindo em dia de menos lama.'],
    empatia: ['Vi cansaço naquele rosto, e puxei um banco.', 'Dei água antes de fazer perguntas.', 'Gente de fora também sente saudade.'],
    ambicao: ['Já sabem de nós nos outros vales.', 'A vila está no caminho certo.', 'Quanto mais gente passar por aqui, melhor.'],
  },
  alivio: {
    devoto: ['Agradeci em voz baixa.', 'Os deuses andam de bom humor.', 'Fui levar uma oferenda.'], curioso: ['Quis saber como foi, do começo ao fim.', 'Guardo isto para comparar um dia.'],
    sociavel: ['A notícia correu mais que eu.', 'Boa nova se conta de porta em porta.'], diligente: ['Menos uma preocupação.', 'Uma coisa resolvida. Faltam as outras.'],
    coragem: ['Foi preciso coragem, e houve.', 'É assim que se faz.'], genioso: ['Já era hora.', 'Não digo que gostei, mas gostei.'],
    empatia: ['Dormi melhor nessa noite.', 'Vale a pena escrever dias assim.'], ambicao: ['É disto que uma vila é feita.', 'Mais um passo.'],
  },
  gente: {
    devoto: ['Os deuses veem tudo, até isto.', 'Rezei pelos dois.'], curioso: ['Ouvi três versões, e escrevo a que me pareceu verdadeira.', 'Gostaria de saber o que cada um diz em casa.'],
    sociavel: ['Não se fala de outra coisa no poço.', 'Tentei conversar com os dois.'], diligente: ['Se trabalhassem mais, sobrava menos tempo para isso.', 'Cada um sabe de si.'],
    coragem: ['Disseram na cara, ao menos.', 'Prefiro assim a falar pelas costas.'], genioso: ['Eu teria feito pior.', 'Tenho a minha opinião, e não é bonita.'],
    empatia: ['Cada um tem a sua razão, e isso é o mais triste.', 'Fico a pensar nos filhos.'], ambicao: ['Vila unida cresce mais.', 'Uma vila grande tem destas coisas.'],
  },
};
const HUMOR = { ruim: ['inverno', 'tempestade', 'lobos', 'colheita_fraca', 'fome', 'epidemia', 'partida', 'mercador_nada'], festa: ['festa_verao', 'festa_colheita', 'festa_jol'], visita: ['mercador_chega', 'mercador_troca', 'chegada_familia', 'chegada_um'], alivio: ['namoro', 'perdao', 'consolo', 'colheita_farta', 'casa_nova', 'casa_reforma', 'cura', 'convite_aceito', 'aluno_formado', 'galinhas_dadas', 'pazes', 'pazes_chefe', 'divida_perdoada', 'sonho'], gente: ['recusa', 'desabafo', 'sem_perdao', 'briga', 'convite_recusado', 'aluno_largou', 'aluno_superou', 'briga_de_novo', 'luta', 'negativa', 'divida_perdida'] };
const tomDe = (chave) => (chave in COMENTARIOS ? chave : Object.keys(HUMOR).find((tom) => HUMOR[tom].includes(chave)));

/** Os traços altos falam mais; quanto mais longe da média, mais. */
function tracoDaVez(mundo, autor) {
  const pesos = TRACOS.map((t) => [t, Math.max(4, autor.tracos[t] - 35) ** 1.7]);
  let sorte = sortear(mundo) * pesos.reduce((s, [, n]) => s + n, 0);
  return pesos.find(([, n]) => (sorte -= n) < 0)?.[0] ?? TRACOS[0];
}

/** Como o próprio escriba está quando escreve. */
function deSi(autor) {
  const frases = [];
  if (autor.doenca) frases.push('Escrevo da cama.', 'A febre faz tremer a letra.');
  if (autor.idade >= 66) frases.push('A vista já me falha, e escrevo com letra grande.', 'Peço aos novos que leiam para mim o que escrevi.');
  if (autor.idade <= 17) frases.push('Ainda erro algumas letras.', 'Tenho pouca idade para escrever estas coisas.');
  if (autor.humor < 35) frases.push('Hoje a pena pesa.', 'Não me peçam alegria nesta página.');
  if (autor.humor > 85) frases.push('Escrevo assobiando.');
  if (autor.fome > 0.2) frases.push('Escrevo com fome.');
  if (autor.luto) frases.push('Ainda não me acostumei com a cadeira vazia em casa.');
  return frases;
}

/** O registro completo, na voz do autor. `comVinculo` diz o nome com o parentesco. */
export function redigir(mundo, autor, evento, gente, comVinculo) {
  const [p, q, r] = gente;
  const chave = chaveDe(evento, gente);
  if (!chave) return evento.texto;
  const partes = [variar(mundo, chave, NUCLEOS[chave])({ d: evento.dados ?? {}, p, q, r, a: p && distinto(p, q), b: q && distinto(q, p), n: comVinculo, base: evento.texto, ano: evento.ano, inverno: mundo.estacao === 'inverno' })];
  // Quem gosta de gente e de detalhe escreve mais; quem é seco, menos.
  const prosa = 0.35 + (autor.tracos.curioso + autor.tracos.sociavel) / 400;
  const antes = passado(mundo, autor, evento, gente, chave);
  if (antes.length && chance(mundo, prosa)) partes.push(variar(mundo, `passado_${chave}_${antes.length}`, antes));
  const tom = chave === 'morte' && p.idade < 8 ? 'bebe' : tomDe(chave);
  if (tom && chance(mundo, prosa * (partes.length > 1 ? 0.5 : 0.9))) {
    const traco = tracoDaVez(mundo, autor);
    partes.push(variar(mundo, `${tom}_${traco}`, COMENTARIOS[tom][traco]));
  } else if (chance(mundo, 0.06)) {
    const meu = deSi(autor);
    if (meu.length) partes.push(variar(mundo, `si_${meu.length}`, meu));
  }
  return partes.join(' ');
}

// --- O mês e o ano --------------------------------------------------------

const ABRE_MES = {
  primavera: ['A neve foi embora, e a vila se mexeu.', 'Com os dias mais longos houve muito que fazer.', 'Mês de lama e de recomeço.'],
  verao: ['Mês de portas abertas.', 'O calor soltou as línguas e os braços.', 'Dias claros, e pouco tempo para escrever.'],
  outono: ['Mês de guardar.', 'As folhas caíram, e as contas se fizeram.', 'Escurece mais cedo, e sobra tempo para o livro.'],
  inverno: ['Mês de neve e de lareira.', 'Pouco se andou lá fora, mas nem por isso faltou assunto.', 'Escrevo junto do fogo.'],
};
const LIGA = ['Também', 'No mesmo mês,', 'E ainda:', 'Dias depois,', 'Pela mesma altura,', 'Antes de o mês acabar,', 'Além disso,'];

/** Várias coisas pequenas viram uma página só. */
export function juntarMes(mundo, textos) {
  const nomes = new Set([...mundo.pessoas, ...mundo.mortos, ...NOMES_DE_MERCADOR.map((nome) => ({ nome }))].map((p) => p.nome));
  const partes = chance(mundo, 0.6) ? [variar(mundo, `mes_${mundo.estacao}`, ABRE_MES[mundo.estacao])] : [];
  textos.forEach((texto, i) => {
    const ligar = i > 0 && chance(mundo, 0.55);
    if (!ligar) return partes.push(texto);
    const liga = variar(mundo, 'liga', LIGA);
    return partes.push(`${liga} ${nomes.has(texto.split(/[ ,.:]/)[0]) ? texto : minuscula(texto)}`);
  });
  return partes.join(' ');
}

/** O balanço do último dia do ano. */
export function balanco(mundo, autor, { nasceram, morreram, antes }) {
  const n = mundo.pessoas.length;
  const mudou = antes == null ? 0 : n - antes;
  const vidas = [
    `${nasceram === 0 ? 'Nenhuma criança nasceu' : nasceram === 1 ? 'Nasceu uma criança' : `Nasceram ${conta(nasceram, true)} crianças`} e ${morreram === 0 ? 'ninguém morreu' : morreram === 1 ? 'perdemos uma pessoa' : `${conta(morreram, true)} pessoas se foram`}.`,
    nasceram + morreram === 0 ? 'Não houve berço novo nem enterro.' : `${nasceram === 0 ? 'Não houve berço novo' : nasceram === 1 ? 'Houve um berço novo' : `Houve ${conta(nasceram)} berços novos`} e ${morreram === 0 ? 'nenhum enterro' : morreram === 1 ? 'um enterro' : `${conta(morreram)} enterros`}.`,
    nasceram + morreram === 0 ? 'Não escrevi nascimento nem morte.' : `Escrevi ${nasceram === 0 ? 'nenhum nascimento' : nasceram === 1 ? 'um nascimento' : `${conta(nasceram)} nascimentos`} e ${morreram === 0 ? 'nenhuma morte' : morreram === 1 ? 'uma morte' : `${conta(morreram, true)} mortes`}.`,
  ];
  const abre = [
    `Fim do ano ${mundo.ano}. Somos ${n}.`, `Acaba o ano ${mundo.ano}, e somos ${n} no vale.`, `Contei todos antes de fechar o ano ${mundo.ano}: ${n}.`, `Assim termina o ano ${mundo.ano}, com ${n} pessoas à volta das lareiras.`,
    `Viro a página do ano ${mundo.ano}. A vila tem ${n} almas.`, `Último dia do ano ${mundo.ano}. ${n} de nós chegaram até aqui.`,
    mudou > 0 ? `O ano ${mundo.ano} nos deixa mais numerosos: ${n}.` : mudou < 0 ? `O ano ${mundo.ano} nos deixa em menor número: ${n}.` : `O ano ${mundo.ano} acaba como começou: ${n} pessoas.`,
  ];
  // O que marcou o ano, para quem ler daqui a muito tempo.
  const marcante = mundo.fatos.filter((f) => f.ano === mundo.ano).toSorted((a, b) => b.impacto - a.impacto)[0];
  const lembra = marcante && marcante.impacto >= 45 ? [variar(mundo, 'marcou', ['Quem viveu este ano vai lembrar', 'Dele há de se contar', 'De tudo, fica', 'Daqui a vinte anos ainda se vai falar disto:', 'Se só pudesse guardar uma página, seria a que conta'])].map((abertura) => `${abertura} ${marcante.titulo.replace(/,? (no|do) ano \d+$/, '').replace(/^o ano \d+, em que/, 'o dia em que')}.`) : [];
  const animo = mundo.fome > 0.2 ? ['A fome ainda ronda as casas.', 'Vamos dormir com pouco no estômago.']
    : autor.humor < 40 ? ['Foi um ano pesado para mim.', 'Não terei saudade dele.', 'Que o próximo seja mais leve.']
      : autor.humor > 70 ? ['Fecho o ano de coração leve.', 'Foi um bom ano, e escrevo sem medo de azarar.', 'Se todos fossem assim, este livro seria só de festas.']
        : ['Amanhã começa a primavera.', 'Afio a pena para o próximo.', 'A neve já amolece no telhado.', 'O resto está nas páginas de trás.'];
  return [variar(mundo, 'balanco', abre), variar(mundo, 'vidas', vidas), ...(chance(mundo, 0.6) ? lembra : []), variar(mundo, `animo_${animo.length}_${animo[0].length}`, animo)].join(' ');
}
