// Pedra e minério de ferro: onde estão, quem tira e quanto a vila precisa. A pedra vira
// alicerce e ferramenta; o minério do brejo vira ferro na oficina.
import { sortear } from './aleatorio.js';
import { LIVRE, celulasDe, indice, novoId, primeiraVez, prontas, registrar } from './estado.js';
import { ferramentasQueFaltam } from './ferramentas.js';
import { produtividade } from './mente.js';
import { regiaoDoCentro, regioes } from './passagem.js';

export const JAZIDAS = {
  pedra: { quantas: 6, total: [120, 220], raio: [9, 42], carga: 'pedra', porDia: 0.22 }, // blocos
  ferro: { quantas: 3, total: [50, 90], raio: [14, 70], carga: 'minerio', porDia: 0.3 }, // cestos
};
export const MINERIO_POR_FERRO = 3; // cestos por barra
const PEDRA_DE_RESERVA = 6;
const FUNDURA = 0.02; // jazida quase vazia já não se vê

/** Procura afloramentos até haver o bastante de cada tipo. O ferro do norte se tira do brejo. */
export function acharJazidas(mundo) {
  mundo.jazidas ??= [];
  const { tipo, tipos, largura, construivel } = mundo.terreno;
  const { ocupacao } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const novas = [];
  for (const [nome, { quantas, total, raio }] of Object.entries(JAZIDAS)) {
    let faltam = quantas - mundo.jazidas.filter((j) => j.tipo === nome).length;
    if (faltam <= 0) continue;
    const candidatas = [];
    for (let c = 0; c < mapa.length; c++) {
      if (mapa[c] !== aqui || ocupacao[c] !== LIVRE) continue;
      const [x, y] = [c % largura, Math.floor(c / largura)];
      const distancia = Math.hypot(x - mundo.centro.x, y - mundo.centro.y);
      if (distancia < raio[0] || distancia > raio[1] || !construivel[c] && tipos[tipo[c]] !== 'pantano') continue;
      if (mundo.madeira[c] > 15) continue; // na mata fechada ninguém vê
      const chao = tipos[tipo[c]];
      const bom = nome === 'pedra' ? (chao === 'rocha' ? -30 : 0) : (chao === 'pantano' ? -45 : 0);
      candidatas.push({ x, y, nota: distancia * 0.5 + bom + sortear(mundo) * 25 });
    }
    candidatas.sort((a, b) => a.nota - b.nota);
    for (const { x, y } of candidatas) {
      if (faltam <= 0) break;
      if (mundo.jazidas.some((j) => Math.hypot(j.x - x - 0.5, j.y - y - 0.5) < 7)) continue;
      const tamanho = Math.round(total[0] + sortear(mundo) * (total[1] - total[0]));
      const jazida = { id: novoId(mundo), x: x + 0.5, y: y + 0.5, tipo: nome, resta: tamanho, total: tamanho };
      mundo.jazidas.push(jazida);
      novas.push(jazida);
      faltam--;
    }
  }
  return novas;
}

/** Blocos de pedra que a vila quer ter agora: obras, próxima obra, ferramentas e uma reserva. */
export const pedraReservada = (mundo) => mundo.construcoes.reduce((s, c) => s + (c.pedraFalta ?? 0), 0);
export const metaDePedra = (mundo) =>
  PEDRA_DE_RESERVA + pedraReservada(mundo) + (mundo.plano?.pedra ?? 0) + ferramentasQueFaltam(mundo) + mundo.pessoas.length * 0.2;

const metaDeMinerio = (mundo) => (prontas(mundo, 'oficina').length
  ? Math.max(0, 6 + ferramentasQueFaltam(mundo) - mundo.recursos.ferro * 4) : 0);

export function pedreirosNecessarios(mundo) {
  const falta = Math.max(0, metaDePedra(mundo) - mundo.recursos.pedra) / JAZIDAS.pedra.porDia +
    Math.max(0, metaDeMinerio(mundo) - mundo.recursos.minerio) / JAZIDAS.ferro.porDia;
  return falta <= 1 ? 0 : Math.min(1 + Math.floor(mundo.pessoas.length / 30), Math.ceil(falta / 40));
}

/** De manhã: cada pedreiro vai à jazida do que mais falta, e fica nela enquanto render. */
export function escalarPedreiros(mundo) {
  const faltaFerro = metaDeMinerio(mundo) > mundo.recursos.minerio && mundo.recursos.pedra >= metaDePedra(mundo) * 0.6;
  for (const p of mundo.pessoas) {
    if (p.profissao !== 'pedreiro') { p.jazidaId = null; continue; }
    if (p.isolado || !p.rotina) continue;
    const tipo = faltaFerro ? 'ferro' : 'pedra';
    let jazida = mundo.jazidas.find((j) => j.id === p.jazidaId && j.resta > 0);
    if (!jazida || (jazida.tipo !== tipo && mundo.diaTotal % 10 === 0)) {
      jazida = mundo.jazidas.filter((j) => j.tipo === tipo && j.resta > 0)
        .toSorted((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    }
    p.jazidaId = jazida?.id ?? null;
    p.rotina = jazida ? { atividade: 'quebrar_pedra', x: jazida.x, y: jazida.y } : { atividade: 'em_casa', x: p.x, y: p.y };
  }
  quebraGalho(mundo);
}

/** Num punhado de gente pode não haver pedreiro: com obra parada por pedra, alguém larga o seu ofício e vai tirar. */
function quebraGalho(mundo) {
  if (mundo.pessoas.length >= 40 || pedraReservada(mundo) <= mundo.recursos.pedra || mundo.pessoas.some((p) => p.profissao === 'pedreiro')) return;
  const gente = mundo.pessoas.filter((q) => q.idade >= 15 && q.obraId == null && q.rotina && !q.isolado && !q.doenca && ['lavrador', 'lenhador', 'pastor'].includes(q.profissao));
  for (const p of gente.slice(0, 2)) {
    const jazida = mundo.jazidas.filter((j) => j.tipo === 'pedra' && j.resta > 0)
      .toSorted((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!jazida) return;
    p.jazidaId = jazida.id;
    p.rotina = { atividade: 'quebrar_pedra', x: jazida.x, y: jazida.y };
  }
}

/** null quando a jazida se esgotou ontem: hoje ele ainda não sabe para onde ir. */
export const cargaDaJazida = (mundo, p) => JAZIDAS[mundo.jazidas.find((j) => j.id === p.jazidaId)?.tipo]?.carga ?? null;

export function extrair(mundo) {
  for (const p of mundo.pessoas) {
    if (p.atividade !== 'quebrar_pedra') continue;
    const jazida = mundo.jazidas.find((j) => j.id === p.jazidaId);
    if (!jazida) continue;
    const { carga, porDia } = JAZIDAS[jazida.tipo];
    const tira = Math.min(jazida.resta, porDia * produtividade(p));
    jazida.resta -= tira;
    mundo.recursos[carga] += tira;
    if (tira) {
      primeiraVez(mundo, `primeira_${carga}`, carga === 'pedra'
        ? `${p.nome} tirou do vale as primeiras pedras de alicerce e de ferramenta.`
        : `${p.nome} achou ferro no brejo e trouxe o primeiro cesto de minério.`, { pessoas: [p.id] });
    }
  }
  if (mundo.dia % 30) return;
  const tomadas = new Set();
  for (const area of [...mundo.construcoes, ...mundo.campos]) for (const c of celulasDe(mundo.terreno.largura, area)) tomadas.add(c);
  const antes = mundo.jazidas.length;
  mundo.jazidas = mundo.jazidas.filter((j) => j.resta > j.total * FUNDURA &&
    !tomadas.has(Math.floor(j.y) * mundo.terreno.largura + Math.floor(j.x)));
  if (mundo.jazidas.length < antes && acharJazidas(mundo).length) registrar(mundo, 'pedra', 'Uma jazida se esgotou, e achamos outra mais adiante.');
}
