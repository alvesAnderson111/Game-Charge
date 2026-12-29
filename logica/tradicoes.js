// Festas, crenças nórdicas e a escolha do chefe na assembleia (o "ting").
import { escolher, sortear } from './aleatorio.js';
import { buscarPessoa, nomeCompleto, registrar } from './estado.js';
import { anotarFeito } from './favores.js';
import { abalar } from './mudanca.js';
import { lembrar, sentimento } from './mente.js';

const MORADORES_PARA_CHEFE = 30;
const IDADE_CHEFE = 35;
const DURACAO_FESTA = 6;

const FESTAS = {
  verao: {
    nome: 'Festa do Solstício de Verão',
    textos: ['Acendemos a fogueira do solstício e ninguém dormiu, porque o sol também não.', 'No dia mais longo do ano dançamos em volta do fogo, e as moças trançaram flores no cabelo.'],
  },
  colheita: {
    nome: 'Festa da Colheita',
    textos: ['Festa da colheita: a primeira caneca foi derramada na terra, para Freyr.', 'Com os campos colhidos, a vila comeu junta e deixou o último feixe para o cavalo de Odin.'],
  },
  jol: {
    nome: 'Jól',
    textos: ['Começou o Jól. O tronco arde na lareira e lembramos os que se foram.', 'É a noite mais longa. Brindamos a Odin, a Njord e a Freyr, e esperamos o sol voltar.'],
  },
};

const DIA_SOLSTICIO = 110; // 21 de junho
const DIA_JOL = 290; // 21 de dezembro

/** Dias até a próxima festa de data marcada. */
export const diasAteFesta = ({ dia }) => Math.min(...[DIA_SOLSTICIO, DIA_JOL].map((d) => (d - dia + 360) % 360));

function festaDeHoje(mundo) {
  if (mundo.dia === DIA_SOLSTICIO) return FESTAS.verao;
  if (mundo.dia === DIA_JOL) return FESTAS.jol;
  // A festa da colheita não tem dia certo: é quando o último campo fica pronto.
  const colheu = mundo.fimDaColheita !== null && mundo.diaTotal === mundo.fimDaColheita + 1;
  return colheu ? FESTAS.colheita : null;
}

export function festejar(mundo) {
  if (mundo.festa && mundo.diaTotal >= mundo.festa.ate) mundo.festa = null;
  const festa = festaDeHoje(mundo);
  // Com fome não há banquete.
  if (!festa || mundo.fome > 0.3) return;
  mundo.festa = { nome: festa.nome, ate: mundo.diaTotal + DURACAO_FESTA };
  registrar(mundo, 'festa', escolher(mundo, festa.textos), { dados: { festa: Object.keys(FESTAS).find((k) => FESTAS[k] === festa) } });
  if (mundo.chefe) oferecerPelaVila(mundo);
}

function oferecerPelaVila(mundo) {
  const chefe = buscarPessoa(mundo, mundo.chefe.id);
  if (chefe) chefe.humor = Math.min(100, chefe.humor + 4);
}

/** O voto pesa afeto, idade e jeito de ser: cada um escolhe do seu modo. */
function votar(mundo, eleitor, candidatos) {
  let escolhido = null;
  let maior = -Infinity;
  for (const c of candidatos) {
    if (c === eleitor) continue;
    const parente = [c.paiId, c.maeId].includes(eleitor.id) || [eleitor.paiId, eleitor.maeId].includes(c.id);
    const nota = sentimento(eleitor, c) + (parente ? 40 : 0) + Math.min(c.idade, 65) * 0.5 +
      c.tracos.coragem * 0.3 + c.tracos.diligente * 0.3 + c.tracos.sociavel * 0.3 -
      c.tracos.genioso * 0.2 + c.fama * 0.5 + sortear(mundo) * 25;
    if (nota > maior) [maior, escolhido] = [nota, c];
  }
  return escolhido;
}

function escolherChefe(mundo) {
  const candidatos = mundo.pessoas.filter((p) =>
    p.idade >= IDADE_CHEFE && p.idade <= 75 && p.id !== mundo.escriba.titularId && p.id !== mundo.chefe?.id);
  if (candidatos.length < 2) return;
  const votos = new Map();
  for (const eleitor of mundo.pessoas.filter((p) => p.idade >= 18)) {
    const voto = votar(mundo, eleitor, candidatos);
    if (voto) votos.set(voto, (votos.get(voto) ?? 0) + 1);
  }
  const [eleito, total] = [...votos].reduce((a, b) => (b[1] > a[1] ? b : a));
  const primeiro = !mundo.chefes.length;
  mundo.chefe = { id: eleito.id, nome: nomeCompleto(eleito), desde: mundo.ano, votos: total };
  mundo.chefes.push({ ...mundo.chefe, ate: null });
  lembrar(mundo, eleito, 'A assembleia me escolheu para chefiar a vila.', 20);
  abalar(mundo, eleito, 'diligente', 6, 'receber a chefia da vila');
  const titulo = eleito.sexo === 'F' ? 'a chefe' : 'o chefe';
  registrar(mundo, 'chefe', primeiro
    ? `A vila se reuniu pela primeira vez em assembleia e escolheu ${titulo}: ${mundo.chefe.nome}, com ${total} votos.`
    : `A assembleia se reuniu e ${mundo.chefe.nome} é ${titulo} da vila, com ${total} votos.`,
  { marco: true, pessoas: [eleito.id] });
}

function encerrarMandato(mundo) {
  mundo.chefes.at(-1).ate = mundo.ano;
}

/** Uma vez por mês: a vila tem quem a guie? Continua confiando? */
export function cuidarDaLideranca(mundo) {
  const chefe = buscarPessoa(mundo, mundo.chefe?.id);
  if (mundo.chefe && !chefe?.vivo) {
    encerrarMandato(mundo);
    mundo.chefe = null;
  }
  if (mundo.chefe && mundo.dia === 210 && mundo.ano - mundo.chefe.desde >= 3) {
    const adultos = mundo.pessoas.filter((p) => p.idade >= 18);
    const animo = adultos.reduce((s, p) => s + p.humor, 0) / adultos.length;
    if (mundo.fome > 0.35 || animo < 42) {
      registrar(mundo, 'chefe', `A vila perdeu a confiança em ${mundo.chefe.nome}.`, { pessoas: [mundo.chefe.id] });
      lembrar(mundo, chefe, 'A vila me tirou a chefia.', -20);
      anotarFeito(mundo, chefe, -10, 'perdeu a confiança da vila na chefia');
      abalar(mundo, chefe, 'ambicao', -8, 'perder a chefia');
      encerrarMandato(mundo);
      escolherChefe(mundo);
      return;
    }
  }
  if (!mundo.chefe && mundo.pessoas.length >= MORADORES_PARA_CHEFE) escolherChefe(mundo);
}

/** Um chefe diligente faz plantar mais; um chefe sociável acalma as brigas. */
export function influenciaDoChefe(mundo, traco) {
  const chefe = buscarPessoa(mundo, mundo.chefe?.id);
  return chefe?.vivo ? (chefe.tracos[traco] - 50) / 50 : 0;
}
