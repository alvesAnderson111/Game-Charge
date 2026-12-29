// O cemitério: quem morre é enterrado, a família se despede e volta de vez em quando.
import { chance } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { buscarPessoa, nomeCompleto, prontas } from './estado.js';
import { lembrar } from './mente.js';
import { peso } from './tracos.js';

const ENTRE = [0.75, 1]; // distância entre túmulos, em células: lado a lado e de uma fila à outra
const MARGEM = 0.45; // até o muro
const DIAS_DE_ENTERRO = 6;
const LUTO = 2 * DIAS_POR_ANO;

/** Os lugares possíveis. A grade é a do mapa, então não muda quando o cemitério cresce. */
function vagas({ x, y, largura, altura, tumulos }) {
  const usados = new Set(tumulos.map((t) => `${t.x},${t.y}`));
  const lista = [];
  for (let j = Math.ceil((y + MARGEM) / ENTRE[1]); j * ENTRE[1] <= y + altura - MARGEM; j++) {
    for (let i = Math.ceil((x + MARGEM) / ENTRE[0]); i * ENTRE[0] <= x + largura - MARGEM; i++) {
      const vaga = { x: i * ENTRE[0], y: j * ENTRE[1] };
      if (!usados.has(`${vaga.x},${vaga.y}`)) lista.push(vaga);
    }
  }
  return lista;
}

export const lugaresLivres = (mundo) => prontas(mundo, 'cemiterio').reduce((s, c) => s + vagas(c).length, 0);
export const semTumulo = (mundo) => {
  const comTumulo = new Set(mundo.construcoes.flatMap((c) => (c.tumulos ?? []).map((t) => t.id)));
  return mundo.mortos.filter((p) => !p.partiu && !comTumulo.has(p.id));
};

/** Dá um túmulo a quem ainda não tem, do mais antigo ao mais novo. */
export function abrirTumulos(mundo) {
  const cemiterios = prontas(mundo, 'cemiterio');
  if (!cemiterios.length) return;
  for (const p of semTumulo(mundo)) {
    for (const cemiterio of cemiterios) {
      const [vaga] = vagas(cemiterio);
      if (!vaga) continue;
      cemiterio.tumulos.push({ id: p.id, nome: nomeCompleto(p), ano: Math.floor(p.morte / DIAS_POR_ANO) + 1, ...vaga });
      break;
    }
  }
}

function tumuloDe(mundo, id) {
  for (const { tipo, tumulos } of mundo.construcoes) {
    const tumulo = tipo === 'cemiterio' && tumulos.find((t) => t.id === id);
    if (tumulo) return tumulo;
  }
  return null;
}

const chegado = (p, morto) => p.id === morto.conjugeId || p.paiId === morto.id || p.maeId === morto.id ||
  p.id === morto.paiId || p.id === morto.maeId || (p.maeId != null && p.maeId === morto.maeId);

/** Chamado na morte, antes de os laços se desfazerem: a família e os amigos vão ao enterro. */
export function velar(mundo, morto, amigos) {
  abrirTumulos(mundo);
  const tumulo = tumuloDe(mundo, morto.id);
  if (!tumulo) return;
  let lugar = 0;
  for (const p of mundo.pessoas) {
    if (p.idade < 6 || !(chegado(p, morto) || amigos.has(p.id)) || lugar >= 12) continue;
    p.luto = { tumuloDe: morto.id, enterroAte: mundo.diaTotal + DIAS_DE_ENTERRO, ate: mundo.diaTotal + LUTO, lugar: lugar++ };
  }
}

/** A saudade leva até o túmulo, mesmo muitos anos depois. */
export function lembrarDoTumulo(mundo, p, morto) {
  if (p.luto || !tumuloDe(mundo, morto.id)) return;
  p.luto = { tumuloDe: morto.id, enterroAte: 0, visitaAte: mundo.diaTotal + 5, ate: mundo.diaTotal + 6, lugar: 0, contou: true };
}

const aoLado = (tumulo, lugar) => {
  const angulo = lugar * 1.05 + 0.5;
  return { x: tumulo.x + Math.cos(angulo) * 0.4, y: tumulo.y + Math.sin(angulo) * 0.4 };
};

/** O que o luto pede hoje: o enterro, uma visita ao túmulo, ou nada. */
export function dorDeHoje(mundo, p) {
  const { luto } = p;
  if (!luto) return null;
  const tumulo = tumuloDe(mundo, luto.tumuloDe);
  if (!tumulo || (mundo.diaTotal >= luto.ate && !luto.visitaAte)) {
    p.luto = null;
    return null;
  }
  if (p.doenca || p.isolado) return null;
  if (mundo.diaTotal <= luto.enterroAte) return { atividade: 'enterrar', ...aoLado(tumulo, luto.lugar) };
  if (luto.visitaAte && mundo.diaTotal > luto.visitaAte) luto.visitaAte = null;
  if (!luto.visitaAte && !mundo.festa && chance(mundo, 0.006 * peso(p, 'devoto') * peso(p, 'empatia', 0.4))) {
    luto.visitaAte = mundo.diaTotal + 5;
    const morto = buscarPessoa(mundo, luto.tumuloDe);
    if (morto && !luto.contou) {
      luto.contou = true;
      lembrar(mundo, p, `Fui sentar um pouco ao lado do túmulo de ${morto.nome}.`, 3, { comId: morto.id });
    }
  }
  return luto.visitaAte ? { atividade: 'visitar_tumulo', ...aoLado(tumulo, 0) } : null;
}
