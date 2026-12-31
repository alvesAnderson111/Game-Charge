// As conversas da vila. Ninguém fala no vazio: o assunto sai do que a pessoa está
// vivendo (o tempo, a fome, a doença, o serviço, os seus, o que lembra, o que ouviu)
// e a resposta sai do jeito de quem escuta e do que um sente pelo outro. O sorteio
// é próprio das conversas, então falar não muda o resto dos dados da vila.
import { dataDoDia, DIAS_POR_ANO } from './configuracao.js';
import { buscarPessoa } from './estado.js';
import { mudarLaco, sentimento } from './mente.js';
import { aparece, oMaisForte, percebe, quanto } from './sentimentos.js';

const A_CADA = 2; // dias da vila (uns 16 s) entre uma conversa e outra
export const CONVERSAS_GUARDADAS = 160;
const FRASES_NA_MEMORIA = 420; // uma frase dita fica de fora por um bom tempo

export const semConversas = (semente = 1) => ({ rng: Math.imul(semente + 77, 2246822519) >>> 0, total: 0, ultimas: [], usadas: [] });

function sorte(c) {
  c.rng = (c.rng + 0x6d2b79f5) >>> 0;
  let t = c.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const um = (c, lista) => lista[Math.floor(sorte(c) * lista.length)];
function pesado(c, lista, peso) {
  let n = sorte(c) * lista.reduce((s, x) => s + peso(x), 0);
  return lista.find((x) => (n -= peso(x)) < 0) ?? lista.at(-1);
}
const resumo = (texto) => {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
};
/** Entre as frases que servem, a que não se ouve há mais tempo. */
function frase(c, opcoes) {
  const usadas = new Map(c.usadas.map((h, i) => [h, i]));
  const novas = opcoes.filter((t) => !usadas.has(resumo(t)));
  const escolhida = novas.length ? um(c, novas) : opcoes.reduce((a, b) => (usadas.get(resumo(b)) < usadas.get(resumo(a)) ? b : a));
  c.usadas.push(resumo(escolhida));
  if (c.usadas.length > FRASES_NA_MEMORIA) c.usadas.shift();
  return escolhida;
}

// --- Como se diz ---------------------------------------------------------

/** [ele|ela] concorda com quem fala; <ele|ela> com quem ouve; ^ele|ela^ com o terceiro. */
function concordar(texto, eu, ouvinte, terceiro) {
  const lado = (p) => (_, m, f) => (p?.sexo === 'F' ? f : m);
  return texto.replace(/\[([^\]|]*)\|([^\]]*)\]/g, lado(eu)).replace(/<([^>|]*)\|([^>]*)>/g, lado(ouvinte)).replace(/\^([^^|]*)\|([^^]*)\^/g, lado(terceiro));
}
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
const minuscula = (t) => t[0].toLowerCase() + t.slice(1);
/** "a morte de..." vira "da morte de...". */
const de = (titulo) => titulo.replace(/^(as|os|a|o) /, 'd$1 ').replace(/^como /, 'de como ').replace(/^(?!d[ao]s? |de )/, 'de ');

function tratamento(c, eu, outro) {
  if (outro.id === eu.paiId) return um(c, ['Pai', 'Paizinho']);
  if (outro.id === eu.maeId) return um(c, ['Mãe', 'Mãezinha']);
  if (eu.id === outro.paiId || eu.id === outro.maeId) return um(c, [outro.sexo === 'F' ? 'Filha' : 'Filho', outro.nome]);
  if (outro.id === eu.conjugeId) return um(c, [outro.nome, 'Meu bem', 'Amor', outro.nome]);
  if (eu.maeId != null && eu.maeId === outro.maeId) return um(c, [outro.sexo === 'F' ? 'Mana' : 'Mano', outro.nome]);
  return outro.nome;
}

/** Às vezes a frase começa chamando, ou com um jeito de falar que é de cada um. */
function temperar(c, texto, eu, outro) {
  const r = sorte(c);
  if (r < 0.22) return `${tratamento(c, eu, outro)}, ${minuscula(texto)}`;
  if (r > 0.4) return texto;
  const jeitos = ['Olha, ', 'Sabe, ', 'Escuta: '];
  if (eu.tracos.devoto >= 68) jeitos.push('Que Freya nos ouça: ', 'Pelos deuses, ', 'Odin que me perdoe, mas ');
  if (eu.tracos.genioso >= 68) jeitos.push('Vou ser [franco|franca]: ', 'Não me venha com conversa: ');
  if (eu.tracos.curioso >= 68) jeitos.push('Me diga uma coisa. ', 'Andei reparando: ');
  if (eu.tracos.sociavel >= 68) jeitos.push('Ah, que bom te ver! ', 'Senta aqui um pouco. ');
  if (eu.tracos.sociavel <= 30) jeitos.push('Hum. ', '... ');
  const jeito = um(c, jeitos);
  return /[,:] $/.test(jeito) ? jeito + minuscula(texto) : jeito + texto;
}
// --- O que cada um escuta e responde -------------------------------------

/** carinho, seco ou leve: do afeto e do gênio de quem responde. */
function postura(c, quem, outro) {
  const nota = sentimento(quem, outro) * 0.6 + (quem.tracos.empatia - 50) - (quem.tracos.genioso - 50) * 0.8 - (quem.humor < 35 ? 18 : 0)
    + quanto(quem, 'amor', outro.id) * 0.3 - quanto(quem, 'raiva', outro.id) * 0.6 + (sorte(c) - 0.5) * 40;
  return nota > 14 ? 'carinho' : nota < -22 ? 'seco' : 'leve';
}

const ambosAdultos = (x) => x.a.idade >= 15 && x.b.idade >= 15;
const obraEmAndamento = (mundo) => mundo.construcoes.find((o) => o.estado === 'obra');
const NOME_DA_OBRA = { casa: 'a casa nova', armazem: 'o armazém', celeiro: 'o celeiro', ponte: 'a ponte', pier: 'o píer', igreja: 'o templo', oficina: 'a oficina', poco: 'o poço', moinho: 'o moinho', forno: 'o forno', tecelagem: 'a tecelagem', salao: 'o salão', sauna: 'a casa de banhos', curral: 'o curral', cemiterio: 'o cemitério', defumadouro: 'o defumadouro', guilda: 'a casa da guilda', estatua: 'a estátua' };
const SERVICO = {
  lavrador: ['a terra', 'o grão', 'as leiras'], lenhador: ['o machado', 'a mata', 'as toras'], construtor: ['as vigas', 'o martelo', 'o telhado'],
  pescador: ['o rio', 'as redes', 'o peixe'], pastor: ['as ovelhas', 'as vacas', 'o pasto'], artesao: ['a bancada', 'as ferramentas', 'a madeira fina'],
  coletor: ['as trilhas', 'os frutos', 'a caça'], escriba: ['a tinta', 'o livro', 'os nomes'], sacerdote: ['as oferendas', 'os deuses', 'os sinais'],
  moleiro: ['a mó', 'a farinha', 'a roda-d’água'], padeiro: ['a massa', 'o forno', 'o pão'], tecelao: ['o tear', 'a lã', 'os fios'],
  curandeira: ['as ervas', 'os remédios', 'os doentes'], pedreiro: ['a pedra', 'a pedreira', 'a picareta'],
};

/** Como cada um diz o que sente. */
const SINTO = {
  alegria: ['Hoje nada me tira o sorriso.', 'Estou leve por dentro, faz tempo que não era assim.', 'Que dia bom. Queria guardar num pote.', 'Me peguei cantando no serviço.'],
  tristeza: ['Tem um peso aqui que não sai.', 'Ando triste, e nem sempre consigo disfarçar.', 'Acordei com vontade de não acordar tão cedo.', 'As coisas perderam um pouco o gosto.'],
  raiva: ['Estou com uma raiva que me queima por dentro.', 'Se eu não contar até dez, quebro alguma coisa.', 'Não me conformo, e não vou fingir que me conformo.'],
  medo: ['Estou com medo, pronto, falei.', 'Qualquer barulho à noite me põe de pé.', 'Fico imaginando o pior e não consigo parar.'],
  amor: ['Meu coração anda ocupado.', 'Tem um nome que não me sai da cabeça.', 'Gosto tanto que chega a dar medo.'],
  ciume: ['Vejo coisa onde talvez não tenha, e isso me rói.', 'Não gostei do jeito que vi. Sou [ciumento|ciumenta], eu sei.'],
  culpa: ['Fiz uma coisa que não me deixa dormir.', 'Se eu pudesse voltar um dia atrás, voltava.', 'A culpa é minha, e ninguém precisa me dizer.'],
  orgulho: ['Hoje ando de queixo erguido, e com razão.', 'Consegui. Ainda nem acredito.'],
  saudade: ['A saudade hoje veio forte.', 'Tem cheiro que me leva para quem já não está.', 'Sinto falta de um jeito que não sei explicar.'],
  gratidao: ['Tem gente que foi boa comigo, e eu não esqueço.', 'Hoje só tenho a agradecer.'],
  vergonha: ['Queria sumir um tempo.', 'Parece que todo mundo está olhando para mim.'],
  esperanca: ['Acho que coisa boa vem vindo.', 'Desta vez eu sinto que vai dar certo.'],
  alivio: ['Tirei uma pedra das costas.', 'Passou. Já posso respirar.'],
  inveja: ['Não é bonito dizer, mas eu queria o que o outro tem.', 'Por que para alguns tudo vem fácil?'],
};
const NOME_DO_SENTIR = { alegria: 'alegria', tristeza: 'tristeza', raiva: 'raiva', medo: 'medo', amor: 'paixão', ciume: 'ciúme', culpa: 'culpa', orgulho: 'orgulho', saudade: 'saudade', gratidao: 'gratidão', vergonha: 'vergonha', esperanca: 'esperança', alivio: 'alívio', inveja: 'inveja' };
const BONS = new Set(['alegria', 'amor', 'orgulho', 'gratidao', 'esperanca', 'alivio']);
const sentindo = (x, gesto) => x.atividade === gesto;

const OUVIR = {
  carinho: ['Estou aqui. Fale o quanto quiser.', 'Você não precisa carregar isso [sozinho|sozinha].', 'Obrigado por confiar em mim.', 'Respire. Vamos um passo de cada vez.', 'Se fosse comigo, eu sentiria igual.'],
  leve: ['Dá para ver no seu rosto.', 'Isso passa, como o degelo.', 'Durma sobre isso e amanhã me conte.', 'Todo mundo tem seus dias.'],
  seco: ['E o que quer que eu faça?', 'Guarde isso para você.', 'Tem gente pior.'],
};

/**
 * cabe(x) devolve o peso do assunto (0 = não se fala disso). dados(x) enche a frase.
 * dizer: o que puxa a conversa. carinho/leve/seco: as respostas. volta: às vezes, o que se devolve.
 */
const ASSUNTOS = [
  { id: 'desabafar', cabe: (x) => (sentindo(x, 'desabafar') ? 1000 : 0),
    dizer: ['Preciso contar uma coisa e não sei por onde começar.', 'Você tem um tempo? É coisa que não digo a qualquer um.', 'Se eu não falar com alguém, arrebento.', 'Senta comigo. Hoje não estou bem.', 'Só com você eu consigo falar disso.'],
    ...OUVIR },
  { id: 'consolar', cabe: (x) => (sentindo(x, 'consolar') ? 1000 : 0),
    dizer: ['Vim ficar um pouco com você.', 'Não precisa dizer nada. Só não queria te deixar [sozinho|sozinha].', 'Reparei que você não está bem.', 'Trouxe algo quente. Coma um pouco.', 'Chore, se quiser. Daqui não saio.', 'Vim sem pressa. Sente comigo.', 'Sei que dói. Não vou fingir que não.', 'Hoje o seu serviço pode esperar.'],
    carinho: ['Obrigado por vir. Eu precisava.', 'Não sei o que seria de mim sem você.', 'Fique mais um pouco.'],
    leve: ['Estou melhor do que pareço.', 'Está bem, sente aí.', 'Não precisava se incomodar.'],
    seco: ['Quero ficar em paz.', 'Não preciso de pena.'] },
  { id: 'declarar', cabe: (x) => (sentindo(x, 'declarar') ? 1000 : 0),
    dizer: ['Faz tempo que quero dizer: eu gosto de você. De verdade.', 'Penso em você quando acordo e quando deito. Precisava que soubesse.', 'Não sei falar bonito. Só queria passar a vida perto de você.', 'Se for não, eu entendo. Mas eu amo você.'],
    carinho: ['Eu também. Achei que você nunca ia falar.', 'Meu coração disse sim antes de mim.', 'Então fique. Fique perto.'],
    leve: ['Você me pegou de surpresa.', 'Me deixe pensar com calma.'],
    seco: ['Gosto de você, mas não desse jeito.', 'Não posso te dar o que procura.'] },
  { id: 'perdoar', cabe: (x) => (sentindo(x, 'pedir_perdao') ? 1000 : 0),
    dizer: ['Vim pedir perdão. Errei com você.', 'Não consigo dormir desde aquilo. Me desculpe.', 'Fui [injusto|injusta] e sei disso.', 'Você não me deve nada, mas eu precisava pedir.'],
    carinho: ['Já perdoei faz tempo.', 'Venha. Vamos deixar isso para trás.'],
    leve: ['Vou tentar esquecer.', 'Palavra bonita. Quero ver o jeito daqui para frente.'],
    seco: ['Ainda não consigo.', 'Tarde demais para isso.'] },
  { id: 'namorar', cabe: (x) => (sentindo(x, 'namorar') ? 1000 : 0),
    dizer: ['Me dê a mão.', 'Hoje eu só queria andar do seu lado.', 'Guardei esta tarde para nós.', 'Conte uma coisa que ninguém sabe sobre você.', 'Quando estou com você o serviço parece longe.', 'Ainda fico sem jeito perto de você.', 'Vamos pelo caminho mais comprido.', 'Se o tempo parasse agora, eu não reclamava.', 'Olha o céu. Lembrei dos seus olhos, veja só.', 'Fica comigo até escurecer?', 'Você fica <bonito|bonita> quando ri assim.'],
    carinho: ['Fico o tempo que quiser.', 'Ande devagar, então.', 'Eu também guardei este dia.', 'Aperta mais a minha mão.', 'Também não queria estar em outro lugar.'],
    leve: ['Você anda muito poeta.', 'Só se não reclamar do frio depois.'],
    seco: ['Hoje não estou para isso.'] },
  { id: 'sinto', cabe: (x) => (x.sente ? 8 + x.sente.forca * 0.3 : 0), dados: (x) => ({ sinto: um(x.c, SINTO[x.sente.tipo]) }),
    dizer: ['{sinto}'], ...OUVIR,
    seco: ['Cada um com o que sente.', 'Não é hora para isso.'] },
  { id: 'noto', cabe: (x) => (x.visto ? 6 + x.visto.forca * 0.25 : 0),
    dados: (x) => ({ sentir: NOME_DO_SENTIR[x.visto.tipo], causa: x.visto.causa }),
    dizer: ['Vejo {sentir} nos seus olhos. É porque {causa}?', 'Você não me engana: isso é {sentir}.', 'Que cara é essa? Parece {sentir}.', 'Soube que anda assim porque {causa}.', 'Está escrito na sua testa: {sentir}.'],
    carinho: ['Você me conhece mesmo.', 'É, sim. Bom poder falar.', 'Não consigo esconder nada de você.'],
    leve: ['Talvez. Talvez não.', 'É o que é.', 'Vai passar, ou não vai.'],
    seco: ['Não se meta.', 'Você vê demais.'] },
  { id: 'briga', cabe: (x) => (['discutir', 'brigar'].includes(x.atividade) ? 1000 : 0),
    dizer: ['Você sempre faz do seu jeito e os outros que se arrumem!', 'Repete o que disse de mim, se tiver coragem.', 'Cansei de engolir as suas.', 'Desta vez você passou da conta.', 'Não finja que não sabe o que fez.', 'Acha que pode falar comigo desse jeito?', 'Todo mundo vê, só você que não.', 'Eu fiquei [calado|calada] tempo demais.', 'Fique com o que é seu e deixe o que é meu.', 'Sua palavra para mim não vale um punhado de grão.'],
    carinho: ['Calma. Não quero brigar com você.', 'Se eu magoei, não foi por querer.', 'Vamos falar disso sem gritaria.', 'Está bem, me diga o que foi que eu fiz.'],
    leve: ['Lá vem você de novo com isso.', 'Você ouviu a história pela metade.', 'Grite menos, que eu escuto bem.', 'Não foi assim que aconteceu.'],
    seco: ['Saia da minha frente.', 'Quem começou foi você!', 'Então venha resolver.', 'Não tenho medo de você.', 'Vá cuidar da sua vida.'] },
  { id: 'pazes', cabe: (x) => (x.atividade === 'fazer_as_pazes' ? 1000 : 0),
    dizer: ['Não quero levar essa mágoa para o túmulo.', 'Falei coisa que não devia. Me perdoe.', 'A vila é pequena demais para a gente se virar o rosto.', 'Trouxe minha mão estendida. Aceita?', 'Fui [teimoso|teimosa], eu sei.', 'Nem lembro direito por que começou.'],
    carinho: ['Eu também errei. Está esquecido.', 'Esperei muito por isso.', 'Venha cá. Passou.', 'Que os deuses guardem esta paz.'],
    leve: ['Demorou, hein? Mas aceito.', 'Está bem. Começamos de novo.', 'Aceito, se não se repetir.'],
    seco: ['Aceito, mas não esqueço.', 'Vamos ver quanto tempo dura.'] },
  { id: 'tumulo', cabe: (x) => (x.morto ? 1000 : 0),
    dados: (x) => ({ t: x.morto, ha: Math.max(1, x.mundo.ano - Math.floor(x.morto.morte / DIAS_POR_ANO) - 1) }),
    dizer: ['{t}, vim sentar um pouco com você.', 'A vila está diferente, {t}. Você ia estranhar.', 'Ainda guardo o seu lugar, {t}.', 'Hoje ouvi uma risada igual à sua e olhei para trás.', 'Faz {ha} anos e eu ainda conto as coisas para você, {t}.', 'Trouxe notícias, {t}: seguimos aqui, um dia de cada vez.', 'Sinto a sua falta nas horas mais bobas.', 'Não esqueci o que você me ensinou, {t}.'] },
  { id: 'aula', cabe: (x) => (x.atividade === 'aprender_oficio' ? 1000 : 0),
    dados: (x) => ({ coisa: um(x.c, SERVICO[x.b.profissao] ?? ['o serviço']) }),
    dizer: ['Me mostra outra vez como se faz com {coisa}?', 'Errei de novo com {coisa}, não foi?', 'Como você sabe quando está no ponto?', 'Um dia eu vou me entender com {coisa} tão bem quanto você?', 'Posso tentar [sozinho|sozinha] desta vez?'],
    carinho: ['Você está indo melhor do que eu fui.', 'Devagar. A mão aprende antes da cabeça.', 'Pode. Estou bem aqui.', 'Errar faz parte. Faça de novo.'],
    leve: ['Olhe primeiro, pergunte depois.', 'Quando parar de perguntar, está pronto.', 'Mais uma vez, e sem pressa.'],
    seco: ['Já expliquei isso três vezes.', 'Preste atenção, que não sou de repetir.'] },
  { id: 'brincadeira', cabe: (x) => (x.a.idade < 12 && x.b.idade < 12 ? 40 : 0),
    dizer: ['Você é o lobo e eu fujo!', 'Achei uma pedra que parece um peixe. Olha!', 'Quem chegar por último na praça é um bode velho.', 'Eu vi um bicho enorme na beira da mata. Juro!', 'Quando crescer eu vou ser chefe da vila.', 'Minha mãe disse que os trolls moram no alto do fiorde.', 'Vamos espiar o que o ferreiro está fazendo?', 'Fiz um barco de casca. Vamos soltar no rio?', 'Você sabe assobiar com dois dedos?', 'Hoje eu sou Thor e esse graveto é o martelo.'],
    carinho: ['Vamos juntos!', 'Me ensina?', 'Você é [meu melhor amigo|minha melhor amiga].', 'Eu vou com você, mas não solta a minha mão.'],
    leve: ['Aposto que você está inventando.', 'Só se eu for primeiro.', 'Ha! Essa eu quero ver.', 'Espera eu pegar meu graveto.'],
    seco: ['Isso é brincadeira de bebê.', 'Não quero. Você trapaceia.'] },
  { id: 'crianca', cabe: (x) => (x.a.idade >= 18 && x.b.idade < 12 ? 40 : 0),
    dizer: ['Não chegue perto do rio sem ninguém por perto.', 'Você comeu direito hoje?', 'Como você cresceu! Daqui a pouco passa de mim.', 'Quer ouvir uma história antes de dormir?', 'O que você anda aprontando?', 'Me ajude a carregar isto, vá.', 'Quando o sino do salão tocar, é para voltar.'],
    carinho: ['Só se você ficar comigo.', 'Conta a do lobo outra vez!', 'Comi tudinho.', 'Eu ajudo! Sou forte.'],
    leve: ['Não aprontei nada. Quase nada.', 'Já vou, já vou.', 'Por que sempre eu?'],
    seco: ['Não quero.', 'Você não manda em mim.'] },
  { id: 'fome', cabe: (x) => (x.a.fome > 0.15 || x.a.porcao < 0.95 ? 30 + x.a.fome * 60 : 0),
    dizer: ['Lá em casa o prato anda cada vez mais raso.', 'Dei a minha parte aos pequenos e fui dormir com o estômago roncando.', 'Se o inverno apertar, não sei o que vamos comer.', 'Sonhei com pão quente. Acordei mastigando o nada.', 'Precisamos plantar mais, ou vamos encolher de magreza.', 'Contei o que resta na despensa. Contei duas vezes para ver se crescia.', 'Hoje foi só caldo. Ontem também.'],
    carinho: ['Passe lá em casa. Onde comem dois, comem três.', 'Aguente. Eu não deixo os seus passarem fome.', 'Separo um pouco para os seus, não diga que não.'],
    leve: ['Aqui também estamos contando os grãos.', 'A colheita há de melhorar as coisas.', 'O rio ainda dá peixe. Vamos lá amanhã.'],
    seco: ['E eu com isso? Também aperto o cinto.', 'Quem guardou no verão come no inverno.'] },
  { id: 'inverno', cabe: (x) => (x.mundo.estacao === 'inverno' ? 14 + x.a.frio * 40 : 0),
    dizer: ['Meus dedos nem obedecem mais.', 'A lenha está indo embora depressa demais.', 'Este inverno entra pelas frestas e não sai.', 'Quebrei o gelo do balde hoje cedo.', 'Os velhos dizem que os lobos descem quando o frio é assim.', 'Faz tempo que não sinto os pés.', 'Só queria um banho quente até a primavera.', 'A noite anda comprida que não acaba.'],
    carinho: ['Venha se esquentar junto do nosso fogo.', 'Pegue este pano e enrole no pescoço.', 'Aguente, a primavera sempre volta.'],
    leve: ['Frio de verdade era o da minha infância.', 'Mexa-se que passa.', 'Pelo menos a neve deixa a vila bonita.'],
    seco: ['Reclamar não esquenta.', 'Então corte mais lenha.'] },
  { id: 'primavera', cabe: (x) => (x.mundo.estacao === 'primavera' ? 9 : 0),
    dizer: ['Sentiu o cheiro da terra molhada?', 'Os primeiros brotos apareceram. Fiquei olhando feito [bobo|boba].', 'Os dias estão voltando a ser compridos.', 'Vi passarinho fazendo ninho no beiral.', 'O degelo encheu o rio até a beira.', 'Dá vontade de abrir a porta e não fechar mais.'],
    carinho: ['Vamos andar até o rio para ver?', 'É bom te ver sorrindo assim.', 'Também senti. Parece que a gente acorda junto.'],
    leve: ['Primavera é sinal de muito serviço.', 'Já era tempo.', 'Cuidado que ainda pode gear.'],
    seco: ['É lama por todo lado, isso sim.'] },
  { id: 'verao', cabe: (x) => (x.mundo.estacao === 'verao' ? 9 : 0),
    dizer: ['O sol hoje não quis ir embora.', 'Que calor bom. Dá até preguiça.', 'Os campos estão bonitos de ver.', 'Queria mergulhar no fiorde de roupa e tudo.', 'Noite clara assim dá vontade de ficar na rua conversando.', 'As abelhas estão doidas nas flores.'],
    carinho: ['Então fique. Eu faço companhia.', 'Vamos molhar os pés depois do serviço.', 'Guarde este dia para lembrar no inverno.'],
    leve: ['Aproveite, que dura pouco.', 'Calor bom é o dos outros. Eu suo.', 'Preguiça você tem o ano inteiro.'],
    seco: ['Menos conversa, que o mato não espera.'] },
  { id: 'outono', cabe: (x) => (x.mundo.estacao === 'outono' ? 9 : 0),
    dizer: ['As folhas já estão virando cobre.', 'É agora que se vê quem se preparou para o frio.', 'Cheiro de fumaça e fruta madura: chegou o outono.', 'Estou guardando tudo o que posso.', 'O vento mudou. Sentiu?'],
    carinho: ['Te ajudo a empilhar a lenha.', 'Juntos a gente atravessa o frio.', 'Senti. Venha para dentro um pouco.'],
    leve: ['Todo ano é a mesma correria.', 'Que o inverno venha manso.', 'Ainda dá tempo, se não enrolar.'],
    seco: ['Eu me preparei. E você?'] },
  { id: 'chuva', cabe: (x) => (['chuva', 'tempestade'].includes(x.mundo.tempo?.tipo) ? (x.mundo.tempo.tipo === 'tempestade' ? 30 : 16) : 0),
    dizer: ['Essa água não passa nunca.', 'Tem goteira bem em cima de onde eu durmo.', 'Ouviu os trovões? Thor está de mau humor.', 'Estou [encharcado|encharcada] até os ossos.', 'A terra agradece, mas as minhas botas não.', 'Se continuar, o rio sobe.'],
    carinho: ['Venha para baixo do beiral, você vai adoecer.', 'Depois eu ajudo a tapar essa goteira.', 'Troque essa roupa antes que dê febre.'],
    leve: ['Chuva no campo é pão na mesa.', 'Pelo menos lavou a lama velha.', 'Thor não se cansa, mas a gente sim.'],
    seco: ['É água. Não mata ninguém.'] },
  { id: 'neve', cabe: (x) => (x.mundo.tempo?.tipo === 'neve' ? 22 : 0),
    dizer: ['Olha a neve caindo. Tão quieta.', 'Amanhã vai ter que cavar a porta.', 'Os pequenos estão felizes com a neve. Eu penso na lenha.', 'O vale inteiro ficou branco.'],
    carinho: ['Fique mais um pouco para ver comigo.', 'Eu cavo com você.'],
    leve: ['Bonita de ver de dentro de casa.', 'Todo ano ela me pega sem meias secas.'],
    seco: ['Bonita até molhar os pés.'] },
  { id: 'doente', cabe: (x) => (x.a.doenca ? 90 : 0), dados: (x) => ({ mal: x.a.doenca.nome }),
    dizer: ['Essa {mal} está me derrubando.', 'Não chegue muito perto, estou com {mal}.', 'A noite inteira com {mal}. Não preguei o olho.', 'Se esta {mal} me levar, cuide dos meus.', 'Meu corpo pesa como pedra molhada.'],
    carinho: ['Deite. Eu levo água e caldo.', 'Ninguém vai te levar, eu não deixo.', 'Vou chamar quem entende de ervas.', 'Cuido dos seus o tempo que for preciso.'],
    leve: ['Chá de casca e cama. Amanhã melhora.', 'Já vi gente pior levantar.', 'Descanse e pare de falar bobagem.'],
    seco: ['Então fique em casa e não passe para os outros.'] },
  { id: 'surto', cabe: (x) => (x.mundo.surto && !x.a.doenca ? 26 : 0), dados: (x) => ({ mal: x.mundo.surto.nome }),
    dizer: ['Tem {mal} em mais de uma casa. Fico olhando os meus.', 'Essa {mal} anda de porta em porta.', 'Ouvi tosse a noite toda na vizinhança.', 'Tenho medo dessa {mal}, não vou negar.'],
    carinho: ['Vamos cuidar uns dos outros.', 'Se precisar de mim, bata na porta, a qualquer hora.'],
    leve: ['Lave as mãos no rio e não beba da caneca alheia.', 'Passa. Sempre passou.'],
    seco: ['Cada um que se tranque na sua casa.'] },
  { id: 'cansaco', cabe: (x) => (x.a.cansaco > 60 ? x.a.cansaco / 4 : 0),
    dizer: ['Minhas costas estão pedindo socorro.', 'Se eu sentar, não levanto mais.', 'Faz dias que não descanso de verdade.', 'Trabalhei até a vista embaralhar.', 'Hoje até a colher pesou.'],
    carinho: ['Vá deitar. Eu termino por você.', 'Você carrega coisa demais [sozinho|sozinha].', 'Senta. O mundo espera um pouco.'],
    leve: ['Junte-se ao clube.', 'Um banho quente resolve metade.', 'Amanhã o serviço ainda está lá, pode confiar.'],
    seco: ['Todo mundo está cansado.'] },
  { id: 'servico', cabe: (x) => (x.a.profissao && x.a.idade >= 15 ? 16 : 0), dados: (x) => ({ coisa: um(x.c, SERVICO[x.a.profissao] ?? ['o serviço']), anos: x.a.anosNoOficio }),
    dizer: ['Hoje {coisa} me deu trabalho.', 'Passei o dia às voltas com {coisa}.', 'Você precisava me ver hoje com {coisa}! Fiquei [orgulhoso|orgulhosa].', 'Às vezes acho que entendo {coisa} melhor do que entendo gente.', 'Queria alguém para aprender a lidar com {coisa} depois de mim.', 'Depois de {anos} anos, ainda aprendo com {coisa}.', 'Sonhei com {coisa}. Nem dormindo eu paro.', 'O que seria de mim sem {coisa}?'],
    carinho: ['A vila não anda sem você, sabia?', 'Dá para ver no seu rosto o quanto gosta disso.', 'Se precisar de mais dois braços, chame.'],
    leve: ['Amanhã rende mais.', 'Cada um com a sua lida.', 'Fale isso para as minhas costas.'],
    seco: ['Lá vem você falar de serviço.', 'Eu faço o meu sem alarde.'] },
  { id: 'obra', cabe: (x) => (obraEmAndamento(x.mundo) ? (x.atividade === 'construir' ? 40 : 7) : 0),
    dados: (x) => { const o = obraEmAndamento(x.mundo); return { obra: NOME_DA_OBRA[o.tipo] ?? 'a obra', quanto: Math.floor(o.progresso > 1 ? o.progresso : o.progresso * 100) }; },
    dizer: ['Viu como vai {obra}?', 'Já levantaram {quanto} de cada cem partes d{obra}.', 'Quando {obra} ficar de pé, a vila vai ser outra.', 'Carreguei madeira para {obra} até doer o ombro.', 'No ritmo que vai, {obra} sai antes do frio?'],
    carinho: ['Tem um pedaço seu ali, pode se orgulhar.', 'Amanhã vou ajudar também.'],
    leve: ['Se não chover, anda depressa.', 'Vi. Está ficando direito.', 'Meu avô fazia mais rápido, dizia ele.'],
    seco: ['Muito martelo e pouca pressa.', 'Só acredito quando tiver telhado.'] },
  { id: 'filhos', cabe: (x) => (x.cria ? 22 : 0), dados: (x) => ({ t: x.cria, anos: x.cria.idade }),
    dizer: ['{t} já tem {anos} anos. O tempo corre.', '{t} anda cheio de perguntas que não sei responder.', 'Fiquei olhando {t} dormir. A gente fez uma coisa boa nesta vida.', 'Me preocupo com {t} mais do que demonstro.', '{t} tem o gênio de alguém que eu conheço.', 'Outro dia {t} me imitou falando. Era igualzinho.'],
    carinho: ['{t} tem a quem puxar, e puxou o melhor.', 'Você cuida bem. Dá para ver.', 'Se um dia precisar, eu olho ^ele|ela^ para você.'],
    leve: ['Espere chegar na idade de responder atravessado.', 'Criança é assim, um dia cada coisa.', 'Deixe crescer, ^ele|ela^ se acha.'],
    seco: ['No meu tempo criança falava menos.'] },
  { id: 'casal', cabe: (x) => (x.a.conjugeId === x.b.id ? 45 : 0),
    dizer: ['Ainda bem que é com você que eu envelheço.', 'Você lembra do dia em que casamos?', 'Ando sentindo sua falta mesmo com você do meu lado.', 'Deixe o serviço um pouco e fique comigo.', 'Você ronca, mas eu não trocaria.', 'Pensei em nós dois hoje, do nada.', 'Precisamos conversar sobre a despensa. E depois sobre nós.', 'Se eu for primeiro, quero que você siga sorrindo.'],
    carinho: ['Eu escolheria você de novo.', 'Vem cá.', 'Também pensei em você o dia todo.', 'Não fale em ir. Fique.', 'Como se eu fosse esquecer.'],
    leve: ['Quem ronca é você.', 'Está querendo alguma coisa, não está?', 'Primeiro a sopa, depois o romance.'],
    seco: ['Agora não. Estou sem cabeça.', 'Você só lembra de mim quando convém.'] },
  { id: 'paquera', cabe: (x) => (x.a.conjugeId == null && x.b.conjugeId == null && ambosAdultos(x) && x.a.sexo !== x.b.sexo && x.a.idade < 45 && Math.abs(x.a.idade - x.b.idade) < 14 && sentimento(x.a, x.b) >= 25 && !x.parentes ? 50 : 0),
    dizer: ['Guardei o melhor pedaço de pão para você.', 'Você passa sempre por aqui ou hoje eu tive sorte?', 'Gosto do jeito que você ri.', 'Na próxima festa, dança comigo?', 'Fico [bobo|boba] quando você olha assim.', 'Fiz uma coisa para você. Não é grande coisa.'],
    carinho: ['Danço, se você não pisar no meu pé.', 'Eu também reparo em você.', 'Guardei esse sorriso só para hoje.', 'Sorte a minha.'],
    leve: ['Você diz isso para todo mundo?', 'Vamos ver, vamos ver.', 'Primeiro me mostre que sabe rachar lenha.'],
    seco: ['Melhor procurar outra pessoa.', 'Não tenho tempo para isso.'] },
  { id: 'pais', cabe: (x) => (x.b.id === x.a.paiId || x.b.id === x.a.maeId ? (x.a.idade >= 12 ? 25 : 0) : 0),
    dizer: ['Como você aguentava tudo isso quando eu era pequeno?', 'Quando eu tiver a minha casa, quero que venha sempre.', 'Me conta de quando você tinha a minha idade?', 'Ando fazendo as coisas do seu jeito sem perceber.', 'Você está se cuidando? Me responda direito.', 'Nunca disse, mas aprendi muito com você.'],
    carinho: ['Você é o que fiz de melhor.', 'Sente aqui que eu conto.', 'Minha porta nunca vai fechar para você.'],
    leve: ['Aguentava porque não tinha outro jeito.', 'Agora você repara, hein?', 'Na sua idade eu já carregava o dobro.'],
    seco: ['Cuide da sua vida que eu cuido da minha.'] },
  { id: 'lembranca', cabe: (x) => (x.lembranca ? 17 : 0), dados: (x) => ({ lembra: x.lembranca.texto, quando: x.lembranca.ano === x.mundo.ano ? 'deste ano mesmo' : `do ano ${x.lembranca.ano}` }),
    dizer: ['Me voltou uma coisa {quando}: “{lembra}”', 'Tem dia que só penso nisto: “{lembra}” Coisa {quando}.', 'Se me perguntassem o que ficou em mim, eu diria: “{lembra}”', 'Ontem, antes de dormir, lembrei: “{lembra}”', 'Nunca te contei direito. {lembra}'],
    carinho: ['Obrigado por dividir isso comigo.', 'Entendo. Essas coisas ficam na gente.', 'Estou aqui, pode falar o quanto quiser.'],
    leve: ['A memória prega dessas peças.', 'Faz tempo, hein?', 'Cada um carrega as suas.'],
    seco: ['Deixe o passado onde está.', 'Você já falou demais disso.'] },
  { id: 'historia', cabe: (x) => (x.fato ? (x.atividade === 'ouvir_historias' ? 70 : 14) : 0),
    dados: (x) => ({ hist: de(x.fato.titulo) }),
    dizer: ['Você já ouviu falar {hist}?', 'Me contaram {hist}. Você sabia?', 'Andei me lembrando {hist}.', 'Os mais velhos ainda falam {hist}.', 'Nunca deixe esquecerem {hist}.', 'Dá um aperto lembrar {hist}.'],
    carinho: ['Conte tudo, quero guardar.', 'Enquanto a gente falar, não se perde.', 'Sente aqui e conte do começo.'],
    leve: ['Já ouvi umas três versões diferentes.', 'O escriba deve ter isso no livro.', 'Faz tanto tempo que parece lenda.'],
    seco: ['História velha não enche barriga.', 'De novo isso?'] },
  { id: 'fofoca', cabe: (x) => (x.falado ? 9 : 0), dados: (x) => ({ t: x.falado.p, feito: x.falado.texto }),
    dizer: ['Soube de {t}? Dizem que {feito}.', 'Andam falando que {t} {feito}.', 'Não quero fazer fuxico, mas {t} {feito}.', 'Quem diria: {t} {feito}.'],
    carinho: ['Cada um sabe o que passa dentro de casa.', 'Não julgue sem ouvir ^ele|ela^.'],
    leve: ['Jura? Conte mais.', 'Na vila nada fica escondido.', 'Ouvi por alto na beira do rio.'],
    seco: ['Cuide da sua língua.', 'E o que eu tenho com isso?'] },
  { id: 'rixa', cabe: (x) => (x.rival ? 20 : 0), dados: (x) => ({ t: x.rival }),
    dizer: ['Não consigo nem olhar para {t}.', '{t} passou por mim e fingiu que não me viu.', 'Ainda me ferve o sangue quando ouço o nome de {t}.', 'Será que {t} e eu ainda temos conserto?'],
    carinho: ['Guardar isso faz mais mal a você do que a ^ele|ela^.', 'Se quiser, vou junto falar com ^ele|ela^.'],
    leve: ['Dê tempo ao tempo.', 'Todo mundo tem alguém atravessado.'],
    seco: ['Vocês dois são iguais.', 'Não me meta nisso.'] },
  { id: 'saudade', cabe: (x) => (x.perdido ? 14 : 0), dados: (x) => ({ t: x.perdido }),
    dizer: ['Hoje a falta de {t} apertou.', 'Faço a comida e ainda conto {t}.', 'Se {t} visse a vila agora...', 'Às vezes esqueço a voz de {t} e isso me assusta.', 'Queria mais um dia com {t}. Um só.'],
    carinho: ['{t} vive no que você faz.', 'Chore o que precisar. Eu fico.', 'Vamos juntos ao túmulo um dia destes.'],
    leve: ['O tempo vai amaciando.', '{t} era gente boa. Lembro bem.'],
    seco: ['Os mortos estão em paz. Cuide dos vivos.'] },
  { id: 'sonho', cabe: (x) => (x.a.idade >= 12 && x.a.sonho?.realizadoNoAno == null && x.sonho ? 12 : 0), dados: (x) => ({ sonho: x.sonho }),
    dizer: ['Sabe o que eu queria mesmo? {Sonho}.', 'Não ria, mas meu sonho é {sonho}.', 'Deito pensando em {sonho}.', 'Um dia eu ainda vou {sonho}.', 'Será que ainda dá tempo de {sonho}?'],
    carinho: ['Vai conseguir. Eu acredito.', 'Não rio. É um sonho bonito.', 'No que eu puder ajudar, conte comigo.'],
    leve: ['Sonhar não custa lenha.', 'Cada um com o seu.', 'E o que está esperando?'],
    seco: ['Ponha os pés no chão.', 'Sonho não põe comida na mesa.'] },
  { id: 'festa', cabe: (x) => (x.mundo.festa ? 45 : 0),
    dizer: ['Que festa! Faz tempo que não me sentia assim.', 'Vem dançar, que o serviço fica para amanhã.', 'A cerveja este ano está forte.', 'Olhe essa praça cheia. Os fundadores iam gostar.', 'Hoje ninguém vai para a cama cedo.', 'Um brinde a quem não está mais aqui.'],
    carinho: ['Um brinde a nós!', 'Fique perto de mim hoje.', 'Saúde e vida longa!'],
    leve: ['Só mais uma caneca.', 'Meus pés não dançam, tropeçam.', 'Amanhã a cabeça cobra.'],
    seco: ['Barulho demais para o meu gosto.'] },
  { id: 'mercador', cabe: (x) => (x.mundo.mercador ? 20 : 0), dados: (x) => ({ t: x.mundo.mercador.nome, traz: um(x.c, x.mundo.mercador.traz?.length ? x.mundo.mercador.traz : ['coisas de longe']) }),
    dizer: ['Viu o que {t} trouxe? Falam em {traz}.', '{t} chegou pela trilha com {traz}.', 'Queria saber o que há nos lugares por onde {t} passa.', 'Se eu tivesse com que trocar, levava {traz}.'],
    carinho: ['Vamos lá olhar juntos.', 'Se couber, a gente dá um jeito de trocar.'],
    leve: ['Esse aí cobra o olho da cara.', 'Mais histórias que mercadoria, aposto.'],
    seco: ['Guarde o que tem.'] },
  { id: 'chefe', cabe: (x) => (x.chefe && x.chefe !== x.a && x.chefe !== x.b && ambosAdultos(x) ? 7 : 0), dados: (x) => ({ t: x.chefe }),
    dizer: ['O que você acha de {t} na chefia?', '{t} tem andado com a testa franzida.', 'Se eu fosse {t}, olhava mais para a despensa.', 'Até que {t} sabe escutar.'],
    carinho: ['Está fazendo o que pode.', 'Não é fácil carregar a vila nas costas.'],
    leve: ['Chefe bom é chefe que some em dia de festa.', 'Pergunte na próxima assembleia.'],
    seco: ['Já tivemos melhores.', 'Qualquer um faria melhor.'] },
  { id: 'deuses', cabe: (x) => (x.a.tracos.devoto >= 55 || x.atividade === 'rezar' ? (x.atividade === 'rezar' ? 40 : 8) : 0),
    dizer: ['Deixei um punhado de grão na pedra para Freya.', 'Pedi a Odin um ano manso.', 'Vi dois corvos juntos hoje. É bom sinal.', 'Você ainda acredita que eles nos ouvem?', 'Os antigos diziam que o fiorde tem um espírito que guarda a vila.', 'Rezei pelos que ainda vão nascer.'],
    carinho: ['Que ouçam você.', 'Acredito. Senão, como estaríamos aqui?'],
    leve: ['Na dúvida, não custa agradecer.', 'Os corvos queriam era o seu pão.'],
    seco: ['Deuses não carregam lenha.'] },
  { id: 'velhice', cabe: (x) => (x.a.idade >= 55 ? 14 : 0), dados: (x) => ({ anos: x.a.idade }),
    dizer: ['{anos} anos nas costas. Quem diria.', 'Lembro quando ali só havia mato.', 'Meus joelhos sabem quando vem chuva.', 'Já enterrei gente demais.', 'Tudo o que eu queria era ver os pequenos crescidos.', 'A vida passa feito água no degelo.'],
    carinho: ['E que venham muitos mais.', 'Conte como era. Gosto de ouvir.', 'Apoie no meu braço.'],
    leve: ['Você ainda enterra a gente todos.', 'Velho é o fiorde.'],
    seco: ['Lá vem a conversa do antigamente.'] },
  { id: 'amizade', cabe: (x) => (sentimento(x.a, x.b) >= 55 && x.a.conjugeId !== x.b.id ? 20 : 0),
    dizer: ['Com você eu falo o que não falo com ninguém.', 'Faz quanto tempo que a gente se conhece?', 'Se um dia precisar de mim, nem precisa pedir.', 'Guardei uma piada o dia todo só para te contar.', 'Vamos sentar na beira do rio sem fazer nada?', 'Você anda com uma cara. Desembucha.'],
    carinho: ['Digo o mesmo de você.', 'Desde sempre, parece.', 'Vamos. O mundo que espere.', 'Com você não preciso fingir.'],
    leve: ['Conte logo a piada.', 'Está ficando sentimental com a idade.', 'Se a piada for a do bode, eu vou embora.'],
    seco: ['Hoje não estou para conversa.'] },
  { id: 'implicancia', cabe: (x) => (sentimento(x.a, x.b) <= -15 ? 40 : 0),
    dizer: ['Ainda por aqui?', 'Bom dia. Se é que dá para chamar de bom.', 'Ouvi dizer que você anda falando de mim.', 'Não atrapalhe que hoje estou sem paciência.', 'Cuidado para não se cansar de tanto olhar os outros trabalharem.'],
    carinho: ['Não quero confusão. Desejo um bom dia mesmo assim.', 'Se ouviu isso, ouviu errado.'],
    leve: ['Também é um prazer.', 'O caminho é largo, passe.'],
    seco: ['Fale menos.', 'Vá amolar outro.', 'O mesmo para você, em dobro.'] },
  { id: 'estatua', cabe: (x) => (x.estatua ? (x.estatua.estado === 'obra' ? 22 : 9) : 0),
    dados: (x) => ({ t: x.estatua.fundadorNome }),
    dizer: ['Já viu a estátua de {t}?', 'Não quero que esqueçam o rosto de {t}.', 'Passo pela pedra de {t} e abaixo a cabeça.', 'Sem {t} a gente nem estaria aqui.', 'Dizem que {t} tinha as mãos grandes e a fala mansa. Será?', 'As crianças perguntam quem foi {t}. Agora dá para mostrar.'],
    carinho: ['Também me aperta o peito quando passo lá.', 'Vamos levar umas flores para ^ele|ela^.', 'Que a pedra guarde o que a gente esquecer.'],
    leve: ['Ficou parecida, pelo que contam os velhos.', 'Deu um trabalho danado, aquela pedra.', 'Os fundadores mereciam.'],
    seco: ['Pedra não come nem trabalha.'] },
  { id: 'visitante', cabe: (x) => (x.mundo.visitante ? 9 : 0),
    dizer: ['Viu aquela pessoa de fora, sentada junto das estátuas?', 'Quem será que chora daquele jeito ao pé dos fundadores?', 'Deixei pão perto de quem visita as estátuas. Nem olhou.', 'Tem saudade que não envelhece. Pensei nisso vendo quem anda de estátua em estátua.', 'Não fala com ninguém, só anda de uma estátua à outra.'],
    carinho: ['Deixe estar. Tem dor que pede silêncio.', 'Se um dia quiser companhia, eu me sento junto.'],
    leve: ['Dizem que já estava assim quando chegou.', 'Nunca vi dormir nem comer.'],
    seco: ['Não é da nossa conta.'] },
  { id: 'trivial', cabe: () => 5,
    dizer: ['Como vai a vida?', 'Alguma novidade lá em casa?', 'Você dormiu bem? Está com cara de quem não.', 'Passei por aqui e lembrei de perguntar de você.', 'O que me conta de bom?', 'Hoje acordei cantarolando sem saber por quê.', 'Perdi uma meia. Uma só. Para onde vão?', 'Você reparou que o galo anda cantando fora de hora?', 'Fiquei olhando as nuvens e esqueci o que ia fazer.', 'Tem uma pedra no caminho que me faz tropeçar todo santo dia.'],
    carinho: ['Melhor agora, com você perguntando.', 'Senta que eu te conto.', 'Vai-se indo. E você, está bem?'],
    leve: ['Nada de novo, ainda bem.', 'Vivendo, um dia depois do outro.', 'Se eu contar, você não acredita.', 'Isso acontece comigo também.'],
    seco: ['Vai-se.', 'Sem tempo.', 'Por que quer saber?'] },
];

const VOLTAS = {
  carinho: ['Você sempre sabe o que dizer.', 'Obrigado. Eu precisava ouvir isso.', 'Sorte a minha ter você por perto.', 'Fico mais leve.', 'Não esqueço disso.'],
  seco: ['Podia ao menos fingir que se importa.', 'Está bem. Não falo mais.', 'Que bicho te mordeu?', 'Depois não reclame quando precisar de mim.'],
  leve: ['Pois é.', 'Vamos ver no que dá.', 'Até que você tem razão.', 'Assim é a vida.', 'Depois a gente continua.'],
};
/** Antes de responder, às vezes vem um suspiro, um muxoxo, um chamado. */
const REACOES = {
  carinho: ['Ah, {o}. ', 'Ô, {o}. ', 'Venha cá. ', 'Escute. ', 'Ei. '],
  leve: ['Ah. ', 'Pois é. ', 'É... ', 'Ora! ', 'Ha! ', 'Bom... '],
  seco: ['Ora. ', 'Ah, não. ', 'Hum. ', 'Francamente. '],
};
function reagir(c, texto, humor, outro) {
  if (sorte(c) > 0.4) return texto;
  return um(c, REACOES[humor]).replace('{o}', outro.nome) + texto;
}
/** Só estes assuntos deixam marca: acolher aproxima, desdenhar afasta. */
const SENSIVEIS = new Set(['sinto', 'noto', 'fome', 'doente', 'saudade', 'sonho', 'lembranca', 'cansaco', 'filhos', 'paquera', 'casal']);
const SEM_VOLTA = new Set(['briga', 'pazes', 'tumulo']);
const SEM_TEMPERO = new Set(['tumulo', 'trivial', 'briga']);
const GESTOS = new Set(['desabafar', 'consolar', 'declarar', 'perdoar', 'namorar']);

// --- Quem fala com quem --------------------------------------------------

const COMECA = new Set(['desabafar', 'consolar', 'declarar', 'pedir_perdao', 'namorar']);
const BRIGANDO = new Set(['discutir', 'brigar', 'fazer_as_pazes']);
const parentesDe = (a, b) => [a.paiId, a.maeId].includes(b.id) || [b.paiId, b.maeId].includes(a.id) || (a.maeId != null && a.maeId === b.maeId);

/** As duplas que estão juntas hoje, cada uma com o seu peso. */
function duplas(mundo) {
  const lista = [];
  const juntar = (a, b, peso, atividade = a.atividade) => { if (a && b && a !== b && a.vivo && b.vivo && a.idade >= 4 && b.idade >= 4) lista.push({ a, b, peso, atividade }); };
  const porId = new Map(mundo.pessoas.map((p) => [p.id, p]));
  const porCasa = new Map();
  const porLugar = new Map();
  for (const p of mundo.pessoas) {
    if (p.idade < 4 || p.isolado) continue;
    const gesto = p.ato?.comId != null && COMECA.has(p.ato.atividade);
    if (gesto) juntar(p, porId.get(p.ato.comId), p.ato.atividade === 'namorar' ? 5 : 16, p.ato.atividade);
    else if (p.comQuem != null && !p.ato) juntar(p, porId.get(p.comQuem), 3);
    if (p.brigaCom != null && BRIGANDO.has(p.atividade)) juntar(p, porId.get(p.brigaCom), 14);
    if (p.aprendendo && p.atividade === 'aprender_oficio') juntar(p, porId.get(p.aprendendo.mestreId), 3);
    if (p.atividade === 'visitar_tumulo' && p.luto) {
      const morto = buscarPessoa(mundo, p.luto.tumuloDe);
      if (morto) lista.push({ a: p, b: morto, peso: 2, atividade: 'visitar_tumulo', morto });
    }
    if (['em_casa', 'descansar', 'de_cama'].includes(p.atividade)) (porCasa.get(p.casaId) ?? porCasa.set(p.casaId, []).get(p.casaId)).push(p);
    else {
      const onde = `${p.atividade}:${p.campoId ?? p.obraId ?? ''}`;
      (porLugar.get(onde) ?? porLugar.set(onde, []).get(onde)).push(p);
    }
  }
  // De cada casa e de cada canto sai no máximo uma dupla, escolhida pelo lugar na fila.
  for (const [grupos, peso] of [[porCasa, 0.5], [porLugar, 0.8]]) {
    for (const gente of grupos.values()) {
      if (gente.length < 2) continue;
      const i = (mundo.diaTotal * 7 + gente[0].id) % gente.length;
      const j = (i + 1 + (mundo.diaTotal % (gente.length - 1))) % gente.length;
      juntar(gente[i], gente[j], peso * Math.min(6, gente.length));
    }
  }
  return lista;
}

/** Tudo o que pode virar assunto entre os dois. */
function contexto(mundo, c, a, b, atividade, morto, sonhoDe) {
  const x = { mundo, c, a, b, atividade, morto, parentes: parentesDe(a, b) };
  const gente = (id) => (id == null ? null : buscarPessoa(mundo, id));
  if (morto) return x;
  const estatuas = mundo.construcoes.filter((o) => o.tipo === 'estatua');
  if (estatuas.length) x.estatua = um(c, estatuas);
  // O que um sente e mostra, e o que o outro percebe nele.
  x.sente = oMaisForte(a, (v) => v.forca >= 25 && v.alvoId !== b.id && (aparece(a, v) || percebe(b, a, v)));
  x.visto = oMaisForte(b, (v) => v.forca >= 30 && v.alvoId !== a.id && !BONS.has(v.tipo) && percebe(a, b, v));
  const filhos = mundo.pessoas.filter((p) => (p.paiId === a.id || p.maeId === a.id) && p.idade < 15 && p !== b);
  if (filhos.length) x.cria = um(c, filhos);
  const marcantes = a.lembrancas.filter((l) => l.peso >= 8 && l.comId !== b.id);
  if (marcantes.length) x.lembranca = um(c, marcantes);
  const sabidas = a.historias.map((h) => mundo.fatos.find((f) => f.id === h.id)).filter(Boolean);
  if (sabidas.length) x.fato = um(c, sabidas);
  const feitos = mundo.feitos.filter((f) => f.quemId !== a.id && f.quemId !== b.id && f.alcance > 0.4);
  if (feitos.length) {
    const f = um(c, feitos);
    const p = gente(f.quemId);
    if (p?.vivo) x.falado = { p, texto: f.texto };
  }
  const inimigo = gente(a.lacos.find((l) => l.valor <= -30 && l.id !== b.id)?.id);
  if (inimigo?.vivo) x.rival = inimigo;
  const perdas = a.lembrancas.filter((l) => l.tom < 0 && l.peso >= 15 && l.comId != null).map((l) => gente(l.comId)).filter((p) => p && !p.vivo && !p.partiu);
  if (perdas.length) x.perdido = um(c, perdas);
  x.chefe = gente(mundo.chefe?.id);
  x.sonho = sonhoDe?.(a.sonho) ?? null;
  return x;
}

function encher(texto, dados, eu, ouvinte) {
  const terceiro = dados.t;
  const cheio = texto.replace(/\{(\w+)\}/g, (_, chave) => {
    if (chave === 't') return terceiro.nome ?? terceiro;
    if (chave === 'Sonho') return maiuscula(dados.sonho);
    return dados[chave] ?? '';
  });
  // "d{obra}" com "a ponte" vira "da ponte"
  return maiuscula(concordar(cheio, eu, ouvinte, typeof terceiro === 'object' ? terceiro : null));
}

/** Monta a conversa de uma dupla. Devolve o registro, sem guardar. */
function conversar(mundo, c, { a, b, atividade, morto }, sonhoDe) {
  const x = contexto(mundo, c, a, b, atividade, morto, sonhoDe);
  // Cada dupla fala de uma coisa de cada vez, e um assunto recém-falado cede a vez.
  const recentes = c.ultimas.slice(-8).map((v) => v.tema);
  const cabiveis = ASSUNTOS.map((s) => ({ s, peso: s.cabe(x) })).filter((o) => o.peso > 0)
    .map((o) => ({ ...o, peso: o.peso < 100 ? o.peso / (1 + 2 * recentes.filter((t) => t === o.s.id).length) : o.peso }));
  const { s } = pesado(c, cabiveis, (o) => o.peso);
  const dados = s.dados?.(x) ?? {};
  let abertura = s.id === 'sinto' ? dados.sinto : frase(c, s.dizer);
  if (!SEM_TEMPERO.has(s.id) && !/^[“{]/.test(abertura) && !GESTOS.has(s.id)) abertura = temperar(c, abertura, a, b);
  const falas = [[0, encher(abertura, dados, a, b)]];
  let humor = null;
  if (!morto && s.carinho) {
    humor = s.id === 'brincadeira' && sorte(c) < 0.7 ? 'leve' : postura(c, b, a);
    // O sim ou o não de quem ouve uma declaração já foi decidido na vida.
    if (s.id === 'declarar') humor = quanto(b, 'amor', a.id) >= 30 ? 'carinho' : 'seco';
    if (s.id === 'namorar') humor = 'carinho';
    falas.push([1, reagir(c, encher(frase(c, s[humor]), dados, b, a), humor, a)]);
    if (!SEM_VOLTA.has(s.id) && sorte(c) < 0.3) falas.push([0, encher(frase(c, VOLTAS[humor]), dados, a, b)]);
    if (SENSIVEIS.has(s.id) && humor !== 'leve') {
      mudarLaco(a, b, humor === 'carinho' ? 2 : -2);
      a.humor = Math.max(0, Math.min(100, a.humor + (humor === 'carinho' ? 2 : -2)));
    }
  }
  return { n: ++c.total, ano: mundo.ano, dia: mundo.dia, tema: s.id, tom: humor, ids: [a.id, b.id], nomes: [a.nome, b.nome], falas };
}

/** Uma vez por dia da vila; a cada dois, alguém puxa assunto. */
export function conversarHoje(mundo, sonhoDe) {
  if (mundo.diaTotal % A_CADA) return;
  const c = (mundo.conversas ??= semConversas(mundo.semente));
  const juntos = duplas(mundo);
  if (!juntos.length) return;
  // Quem acabou de falar espera um pouco.
  const calados = new Set(c.ultimas.slice(-12).flatMap((v) => v.ids));
  // Cada gesto rende uma conversa, não uma a cada passada enquanto dura.
  const ditos = new Set(c.ultimas.slice(-14).map((v) => [...v.ids].sort((i, j) => i - j).join()));
  const novos = juntos.filter((d) => !COMECA.has(d.atividade) || !ditos.has([d.a.id, d.b.id].sort((i, j) => i - j).join()));
  if (!novos.length) return;
  const escolhida = pesado(c, novos, (d) => d.peso * (calados.has(d.a.id) ? 0.1 : 1) * (calados.has(d.b.id) && !d.morto ? 0.4 : 1));
  c.ultimas.push(conversar(mundo, c, escolhida, sonhoDe));
  if (c.ultimas.length > CONVERSAS_GUARDADAS) c.ultimas.shift();
}

export const dataDaConversa = (v) => `${dataDoDia(v.dia).texto}, ano ${v.ano}`;
