// O que a vida faz com o temperamento. Um luto, uma traição ou uma conquista mexe num
// traço aos poucos, um ponto por mês, e nunca faz de alguém o oposto do que nasceu.
import { chance } from './aleatorio.js';
import { nomeCompleto, registrar } from './estado.js';
import { TEMPERAMENTO } from './tracos.js';

const MAXIMO = 25; // pontos, para cada lado, a partir do que a pessoa era ao nascer
const MAXIMO_GUARDADAS = 12;

/** Algo marcou a pessoa. O traço vai mudar nos próximos meses. `motivo` completa "depois de…". */
export function abalar(mundo, p, traco, quanto, motivo) {
  if (!p?.vivo || p.idade < 8 || p.mudando.length >= 4) return;
  const jaVai = p.mudando.filter((m) => m.traco === traco).reduce((s, m) => s + m.resta, 0);
  const alvo = Math.max(3, Math.min(97, Math.max(p.nascenca[traco] - MAXIMO, Math.min(p.nascenca[traco] + MAXIMO, p.tracos[traco] + jaVai + quanto))));
  const resta = Math.round(alvo - p.tracos[traco] - jaVai);
  if (Math.sign(resta) !== Math.sign(quanto) || !resta) return;
  p.mudando.push({ traco, resta, de: p.tracos[traco], motivo });
}

const FRASE = {
  coragem: ['perdeu a coragem que tinha', 'já não tem medo de quase nada'], sociavel: ['fechou-se em si', 'abriu a porta de casa para todos'],
  diligente: ['deixou de se importar com o serviço', 'não para mais de trabalhar'], curioso: ['já não pergunta nada', 'passou a querer saber de tudo'],
  devoto: ['deixou de rezar', 'não passa um dia sem rezar'], genioso: ['acalmou-se', 'irrita-se por qualquer coisa'],
  empatia: ['endureceu', 'passou a cuidar mais dos outros'], ambicao: ['já não quer muito da vida', 'agora quer mais do que tinha'],
};

/** Uma vez por mês. */
export function amadurecer(mundo) {
  for (const p of mundo.pessoas) {
    if (!p.mudando.length) continue;
    for (const m of p.mudando) {
      const passo = Math.sign(m.resta);
      p.tracos[m.traco] += passo;
      m.resta -= passo;
      if (m.resta) continue;
      const para = p.tracos[m.traco];
      p.mudancas.push({ ano: mundo.ano, traco: m.traco, pontos: para - m.de, motivo: m.motivo });
      if (p.mudancas.length > MAXIMO_GUARDADAS) p.mudancas.shift();
      if (Math.abs(para - m.de) >= 6 && p.idade >= 15 && chance(mundo, 0.35)) {
        registrar(mundo, 'mudanca', `Depois de ${m.motivo}, ${nomeCompleto(p)} ${FRASE[m.traco][para > m.de ? 1 : 0]}.`, { pessoas: [p.id] });
      }
    }
    p.mudando = p.mudando.filter((m) => m.resta);
  }
}

export const mudancasDe = (p) => p.mudancas.toReversed().map(({ ano, traco, pontos, motivo }) => ({
  ano, traco, pontos, texto: `${TEMPERAMENTO[traco].nome} ${pontos > 0 ? 'subiu' : 'caiu'} ${Math.abs(pontos)} ponto${Math.abs(pontos) === 1 ? '' : 's'} depois de ${motivo}`,
}));
