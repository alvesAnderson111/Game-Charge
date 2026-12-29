// De que se morre. Cada causa tem o seu risco, e quem morre leva a causa que de fato
// o alcançou: doença que já o tinha derrubado, fome, frio, parto, acidente ou velhice.
import { sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { idadeEmDias } from './estado.js';
import { riscoDaDoenca } from './doencas.js';
import { licao } from './memoria.js';
import { peso } from './tracos.js';

const DIAS_DE_PARTO = 20;

/** Como se diz a causa depois de "Morreu". O que não está aqui é doença: "de febre". */
const FRASES = {
  velhice: 'de velhice', fome: 'de fome', frio: 'de frio', parto: 'de complicações do parto', 'complicações do parto': 'de complicações do parto',
  fraqueza: 'por ter nascido fraco demais',
  doença: 'de uma doença que ninguém soube nomear', acidente: 'em um acidente',
  arvore: 'atingido por uma árvore que caiu', queda: 'numa queda durante a obra', afogamento: 'afogado enquanto pescava',
  caca: 'atacado por um animal na caça', coice: 'com o coice de um animal', tombo: 'depois de um tombo',
};
const FEMININO = { fraqueza: 'por ter nascido fraca demais', arvore: 'atingida por uma árvore que caiu', afogamento: 'afogada enquanto pescava', caca: 'atacada por um animal na caça' };

export const fraseDaMorte = (p) => (p.sexo === 'F' && FEMININO[p.causa]) || (FRASES[p.causa] ?? `de ${p.causa}`);

/** Para as estatísticas: o grupo de cada causa. */
const GRUPOS = {
  velhice: 'Velhice', fome: 'Fome e frio', frio: 'Fome e frio', parto: 'Parto e nascimento', 'complicações do parto': 'Parto e nascimento', fraqueza: 'Parto e nascimento',
  acidente: 'Acidentes', arvore: 'Acidentes', queda: 'Acidentes', afogamento: 'Acidentes', caca: 'Acidentes', coice: 'Acidentes', tombo: 'Acidentes',
  febre: 'Epidemias', 'tosse de inverno': 'Epidemias', varíola: 'Epidemias', doença: 'Causa desconhecida',
};
export const grupoDaMorte = (p) => GRUPOS[p.causa] ?? 'Outras doenças';

// Risco por ano para quem passa o ano todo nisso.
const PERIGOS = { cortar_lenha: ['arvore', 0.006], construir: ['queda', 0.007], pescar: ['afogamento', 0.005], cacar: ['caca', 0.01], pastorear: ['coice', 0.003], cuidar_animais: ['coice', 0.003] };

/** Dobra a cada seis anos e pouco: quase nada aos 55, muito aos 80. */
const daIdade = (anos) => (anos < 55 ? 0 : 0.01 * Math.exp((anos - 60) * 0.11));

/** Os riscos de hoje, por causa. */
function riscos(mundo, p, protegido) {
  const { mortalidade } = mundo.configuracao.populacao;
  const crianca = p.idade < 5;
  const fragil = crianca || p.idade > 60 ? 3 : 1;
  const porAno = [
    ['velhice', Math.min(1.5, daIdade(p.idade)) / p.vigor],
    ['fome', 0.04 * p.fome * fragil],
    ['frio', 0.025 * p.frio * fragil],
  ];
  if (p.idade < 1) porAno.push(['fraqueza', 0.04 / p.vigor]);
  if (p.idade > 65) porAno.push(['tombo', 0.004]);
  const perigo = PERIGOS[p.atividade];
  if (perigo && !p.doenca) porAno.push([perigo[0], perigo[1] * peso(p, 'coragem', 0.5) * (1 - licao(p, perigo[0]))]);
  if (p.ultimoParto != null && mundo.diaTotal - p.ultimoParto < DIAS_DE_PARTO && idadeEmDias(mundo, p) > 0) {
    porAno.push(['parto', (0.008 * DIAS_POR_ANO) / DIAS_DE_PARTO / p.vigor]);
  }
  const abrigo = (protegido ? 0.05 : 1) * mortalidade;
  return [
    ...porAno.map(([causa, risco]) => [causa, (risco * abrigo) / DIAS_POR_ANO]),
    ...(p.doenca ? [[p.doenca.nome, riscoDaDoenca(p) * (protegido ? 0.3 : 1)]] : []),
  ];
}

/** A causa, se for hoje; null se a pessoa vive mais um dia. */
export function morreHoje(mundo, p, protegido) {
  let sorte = sortear(mundo);
  for (const [causa, risco] of riscos(mundo, p, protegido)) if ((sorte -= risco) < 0) return causa;
  return null;
}
