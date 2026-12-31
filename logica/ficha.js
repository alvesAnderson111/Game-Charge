// O relatório de uma pessoa, viva ou morta: é o que o pop-up mostra.
import { DIAS_POR_ANO } from './configuracao.js';
import { vinculo } from './escriba.js';
import { buscarConstrucao, buscarPessoa, idade, nomeCompleto } from './estado.js';
import { fichaDaFerramenta } from './ferramentas.js';
import { brigasDe } from './brigas.js';
import { guildaDe } from './guilda.js';
import { historiasDe, licoesDe } from './memoria.js';
import { fraseDaMorte } from './mortes.js';
import { planoDe, textoDoDesejo, textoDoSonho } from './sonhos.js';
import { dividasDe, reputacao } from './favores.js';
import { mudancasDe } from './mudanca.js';
import { jeito, temperamento } from './tracos.js';
import { coracao, sentimentosNaFicha } from './coracao.js';

export const NOMES_OFICIO = {
  lavrador: ['lavradora', 'lavrador'], lenhador: ['lenhadora', 'lenhador'],
  construtor: ['construtora', 'construtor'], pescador: ['pescadora', 'pescador'], pastor: ['pastora', 'pastor'],
  artesao: ['artesã', 'artesão'], coletor: ['caçadora e coletora', 'caçador e coletor'],
  escriba: ['escriba', 'escriba'], sacerdote: ['gydja (sacerdotisa)', 'gode (sacerdote)'],
  moleiro: ['moleira', 'moleiro'], padeiro: ['padeira', 'padeiro'], tecelao: ['tecelã', 'tecelão'],
  curandeira: ['curandeira', 'curandeiro'], pedreiro: ['pedreira', 'pedreiro'],
};

export const ATIVIDADES = {
  em_casa: 'em casa', de_cama: 'de cama', descansar: 'descansando', visitar: 'visitando alguém', rezar: 'em oração',
  passear: 'passeando', brincar: 'brincando', aprender: 'aprendendo', festejar: 'na festa',
  lavrar: 'na lavoura', cuidar_animais: 'cuidando dos animais', cortar_lenha: 'cortando lenha',
  pastorear: 'pastoreando', construir: 'construindo', pescar: 'pescando', fabricar: 'na oficina', coletar: 'coletando na mata',
  cacar: 'caçando', carregar: 'levando madeira para a obra', guardar: 'guardando no armazém', recolher: 'recolhendo os feixes',
  buscar_agua: 'buscando água', buscar_lenha: 'buscando lenha', buscar_comida: 'buscando comida',
  banho: 'na casa de banhos', ouvir_historias: 'ouvindo histórias no salão', comerciar: 'na banca do mercador', escrever: 'escrevendo a crônica',
  discutir: 'discutindo', brigar: 'brigando', fazer_as_pazes: 'fazendo as pazes',
  colher_ervas: 'colhendo ervas', preparar_remedios: 'preparando remédios', tratar: 'cuidando de um doente',
  cuidar_da_horta: 'cuidando da horta', cuidar_das_galinhas: 'tratando das galinhas', defumar: 'no defumadouro',
  ensinar: 'ensinando o ofício', aprender_oficio: 'aprendendo um ofício',
  chorar: 'chorando a sós', desabafar: 'desabafando', escutar: 'escutando um desabafo', consolar: 'consolando alguém',
  ser_consolado: 'sendo consolado', declarar: 'declarando o seu amor', ouvir_declaracao: 'ouvindo uma declaração',
  pedir_perdao: 'pedindo perdão', ouvir_desculpas: 'ouvindo um pedido de desculpa', namorar: 'namorando',
  moer: 'moendo o grão', assar: 'assando pão', tecer: 'no tear', tosquiar: 'tosquiando as ovelhas', buscar_pao: 'buscando pão',
  trocar: 'negociando com um vizinho', pedir_ajuda: 'pedindo ajuda a um vizinho', cuidar_de_vizinho: 'cuidando de um vizinho doente',
  quebrar_pedra: 'tirando pedra', enterrar: 'num enterro', visitar_tumulo: 'junto de um túmulo',
};

const g = (p, [feminino, masculino]) => (p.sexo === 'F' ? feminino : masculino);
const juntar = (lista) => (lista.length < 2 ? lista.join('') : `${lista.slice(0, -1).join(', ')} e ${lista.at(-1)}`);

const resumido = (mundo, p) => p && {
  id: p.id, nome: nomeCompleto(p), sexo: p.sexo, vivo: p.vivo, partiu: Boolean(p.partiu),
  idade: p.vivo ? idade(mundo, p) : p.idade,
  anoNascimento: Math.floor(p.nascimento / DIAS_POR_ANO) + 1,
  anoMorte: p.vivo ? null : Math.floor(p.morte / DIAS_POR_ANO) + 1,
};

const filhosDe = (mundo, id) => [...mundo.mortos, ...mundo.pessoas]
  .filter((p) => p.paiId === id || p.maeId === id)
  .toSorted((a, b) => a.nascimento - b.nascimento);

function ancestrais(mundo, p, geracoes) {
  const no = resumido(mundo, p);
  if (!no || geracoes === 0) return no;
  return {
    ...no,
    pai: ancestrais(mundo, buscarPessoa(mundo, p.paiId), geracoes - 1) ?? null,
    mae: ancestrais(mundo, buscarPessoa(mundo, p.maeId), geracoes - 1) ?? null,
  };
}

const descendentes = (mundo, p, geracoes) => ({
  ...resumido(mundo, p),
  filhos: geracoes === 0 ? [] : filhosDe(mundo, p.id).map((f) => descendentes(mundo, f, geracoes - 1)),
});

function resumo(mundo, p, filhos) {
  const frases = [];
  const { anoNascimento, anoMorte } = resumido(mundo, p);
  const qualidades = p.idade >= 3 ? jeito(p) : [];
  const daqui = p.maeId != null;
  const origem = p.fundador ? `É ${g(p, ['uma das fundadoras', 'um dos fundadores'])} do lugar.`
    : daqui ? `Nasceu no ano ${anoNascimento}, da ${p.geracao}ª geração.` : 'Veio de longe para viver aqui.';
  frases.push(p.vivo ? origem : origem.replace(/^É/, 'Foi'));
  if (qualidades.length) frases.push(`${p.vivo ? 'É' : 'Era'} ${juntar(qualidades)}.`);
  if (p.profissao && p.idade >= 15) {
    frases.push(`${p.vivo ? 'Trabalha' : 'Trabalhava'} como ${g(p, NOMES_OFICIO[p.profissao])}${p.anosNoOficio > 1 ? ` há ${p.anosNoOficio} anos` : ''}.`
      .replace('Trabalhava como', 'Foi').replace(/^(Foi .*) há (\d+) anos/, '$1 por $2 anos'));
  }
  if (filhos.length) frases.push(`Teve ${filhos.length} filho${filhos.length > 1 ? 's' : ''}.`);
  if (p.idade >= 12) {
    const { sonho } = p;
    frases.push(sonho.realizadoNoAno != null
      ? `Realizou o sonho de ${textoDoSonho(sonho)} no ano ${sonho.realizadoNoAno}.`
      : `${p.vivo ? 'Sonha em' : 'Sonhava em'} ${textoDoSonho(sonho)}.`);
  }
  if (!p.vivo) {
    frases.push(p.partiu ? `Partiu do vale no ano ${anoMorte}, aos ${p.idade} anos.`
      : p.idade < 1 ? `Morreu ainda bebê, no ano ${anoMorte}, ${fraseDaMorte(p)}.` : `Morreu no ano ${anoMorte}, aos ${p.idade} ano${p.idade > 1 ? 's' : ''}, ${fraseDaMorte(p)}.`);
  }
  return frases.join(' ');
}

function guildaNaFicha(mundo, p) {
  const dados = guildaDe(mundo, p);
  if (!dados) return null;
  const nome = (quem, oficio) => oficio && g(quem, NOMES_OFICIO[oficio]);
  return { ...dados, oficio: nome(p, dados.oficio), aprendendo: nome(p, dados.aprendendo), mestre: resumido(mundo, dados.mestre) ?? null, alunos: dados.alunos.map((a) => resumido(mundo, a)) };
}

/** Tudo o que o pop-up de uma pessoa precisa. Devolve null se o id não existir mais. */
export function ficha(mundo, id) {
  const p = buscarPessoa(mundo, id);
  if (!p) return null;
  const filhos = filhosDe(mundo, id);
  const casa = buscarConstrucao(mundo, p.casaId);
  const escriba = buscarPessoa(mundo, mundo.escriba.titularId);
  const lacos = p.lacos
    .map((l) => ({ ...resumido(mundo, buscarPessoa(mundo, l.id)), valor: l.valor }))
    .filter((l) => l.id != null);
  return {
    ...resumido(mundo, p),
    patronimico: p.patronimico,
    familia: p.familia,
    jeito: jeito(p),
    geracao: p.geracao,
    fundador: p.fundador,
    chefe: mundo.chefe?.id === id,
    aprendizDeEscriba: p.vivo && p.aprendiz,
    resumo: resumo(mundo, p, filhos),
    profissao: p.profissao && g(p, NOMES_OFICIO[p.profissao]),
    atividade: p.vivo ? ATIVIDADES[p.atividade] : null,
    doenca: p.doenca?.nome ?? null,
    necessidades: p.vivo ? { // 0 bem, 100 urgente
      fome: Math.round(p.fome * 100), sede: Math.round(p.sede * 100), sono: Math.round(p.cansaco), frio: Math.round(p.frio * 100), companhia: Math.round(p.solidao),
    } : null,
    habilidades: Object.entries(p.habilidades).filter(([, nivel]) => nivel >= 10)
      .toSorted((a, b) => b[1] - a[1])
      .map(([oficio, nivel]) => ({ oficio: g(p, NOMES_OFICIO[oficio]), nivel: Math.round(nivel) })),
    despensa: p.vivo && casa?.despensa != null ? { comida: Math.round(casa.despensa), lenha: Math.round(casa.lenha), agua: Math.round(casa.agua), pao: Math.round(casa.pao) } : null,
    humor: p.vivo ? Math.round(p.humor) : null,
    tracos: { ...p.tracos },
    temperamento: temperamento(p),
    desejo: p.vivo ? textoDoDesejo(mundo, p) && { texto: textoDoDesejo(mundo, p) } : null,
    sonhosRealizados: p.sonhosRealizados.map((s) => ({ texto: textoDoSonho(s), ano: s.ano })),
    brigas: brigasDe(mundo, id).map(({ comId, ...b }) => ({ com: resumido(mundo, buscarPessoa(mundo, comId)), ...b })).filter((b) => b.com),
    ferramenta: fichaDaFerramenta(p),
    talento: p.idade >= 12 ? g(p, NOMES_OFICIO[p.talento]) : null,
    sonho: { texto: textoDoSonho(p.sonho), realizadoNoAno: p.sonho.realizadoNoAno },
    morte: p.vivo ? null : { ano: Math.floor(p.morte / DIAS_POR_ANO) + 1, dia: p.morte % DIAS_POR_ANO, causa: p.partiu ? null : p.causa, frase: p.partiu ? null : fraseDaMorte(p) },
    casa: p.vivo && casa ? { id: casa.id, x: casa.x, y: casa.y, familia: casa.familia } : null,
    conjuge: resumido(mundo, buscarPessoa(mundo, p.conjugeId)) ?? null,
    pais: [p.paiId, p.maeId].map((x) => buscarPessoa(mundo, x)).filter(Boolean).map((x) => resumido(mundo, x)),
    irmaos: p.maeId == null ? [] : filhosDe(mundo, p.maeId).filter((x) => x.id !== id).map((x) => resumido(mundo, x)),
    filhos: filhos.map((x) => resumido(mundo, x)),
    amigos: lacos.filter((l) => l.valor >= 30).toSorted((a, b) => b.valor - a.valor),
    desafetos: lacos.filter((l) => l.valor <= -20).toSorted((a, b) => a.valor - b.valor),
    vinculoComEscriba: escriba ? vinculo(mundo, escriba, p) : null,
    lembrancas: p.lembrancas.toReversed(), // mais recentes primeiro
    porque: p.vivo ? p.porque : null, // o motivo do que faz hoje
    sentimentos: p.vivo ? sentimentosNaFicha(mundo, p) : [], // o mais forte primeiro
    coracao: p.vivo ? coracao(mundo, p) : null, // o que pensa, nas próprias palavras
    decisoes: p.decisoes.toReversed().filter((d, i, l) => l.findIndex((x) => x.texto === d.texto) === i), // { ano, dia, texto, porque }, sem repetir
    plano: p.vivo ? planoDe(mundo, p) : null,
    reputacao: p.vivo && p.idade >= 10 ? reputacao(mundo, p) : null,
    mudancas: mudancasDe(p),
    dividas: dividasDe(mundo, id).map(({ comId, ...d }) => ({ com: resumido(mundo, buscarPessoa(mundo, comId)), ...d })),
    racao: p.vivo && p.porcao < 0.98 ? { parte: p.porcao, texto: p.porcao < 0.8 ? 'em casa se come bem menos do que se queria' : 'a porção diminuiu para a comida durar' } : null,
    guilda: guildaNaFicha(mundo, p),
    roupa: p.vivo ? { nome: p.roupa > 0 ? 'roupa de lã' : 'peles', estado: p.roupa > 60 ? 'nova' : p.roupa > 20 ? 'boa' : p.roupa > 0 ? 'gasta' : null } : null,
    recordacao: p.vivo && p.recordacao ? { ano: p.recordacao.ano, texto: p.recordacao.texto, tom: p.recordacao.tom } : null,
    historias: historiasDe(mundo, p), // da mais recente à mais antiga
    licoes: p.vivo ? licoesDe(p) : [],
    arvore: { ancestrais: ancestrais(mundo, p, 3), descendentes: descendentes(mundo, p, 2) },
  };
}
