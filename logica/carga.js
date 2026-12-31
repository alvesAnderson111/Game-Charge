// Quem carrega o quê, de onde para onde. Nada aparece pronto no destino:
// a madeira sai do depósito nas costas de alguém e chega à obra viagem a viagem.
import { acesso, destino, madeiraSobrando, origem, passarParaDentro, porGuardar } from './armazem.js';
import { buscarConstrucao, prontas } from './estado.js';
import { PROJETOS } from './construcao.js';
import { LENHA_POR_CASA, consumoDaCasa, despensaCheia, reservaDeLenha } from './despensa.js';
import { ligadaAoCentro, pontoDe, porta } from './passagem.js';
import { produtividade } from './mente.js';
import { cargaDaJazida } from './pedreira.js';
import { turnoDeObra } from './turno.js';

const CARGA_POR_DIA = 4; // m³ por carregador
const PEDRAS_POR_DIA = 3;
const GUARDADORES = 2;
const GENTE_POR_OBRA = 3;

const porFase = (obra) => PROJETOS[obra.tipo].madeira / 3;
export const faltaMaterial = (obra) => obra.pedraFalta > 0 || obra.fasesPagas < obra.fase;

/** Madeira no chão do canteiro, em m³: cresce com cada carga e baixa conforme a obra sobe. */
export const pilhaDaObra = (obra) => (obra.estado !== 'obra' ? 0
  : obra.material + Math.max(0, porFase(obra) * (obra.fasesPagas - obra.progresso * 3)));

/**
 * Mutirão: a obra sem gente recebe quem está sem serviço, como o lavrador depois da
 * colheita e o lenhador com a pilha cheia. Numa vila pequena é assim que se constrói.
 * Quem começou o turno numa obra fica nela até a tarde.
 */
function chamarMutirao(mundo, turno) {
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra' && ligadaAoCentro(mundo, c));
  const gente = new Map(obras.map((o) => [o.id, 0]));
  const sobraMadeira = madeiraSobrando(mundo);
  const livres = [];
  for (const p of mundo.pessoas) {
    const ocupado = p.profissao === 'construtor' || (turno && ['construir', 'carregar'].includes(p.atividade) && !p.isolado && !p.doenca);
    if (ocupado && gente.has(p.obraId)) {
      gente.set(p.obraId, gente.get(p.obraId) + 1);
      continue;
    }
    p.obraId = null;
    p.naObra = 0;
    if (!p.rotina || p.isolado) continue;
    if (p.profissao === 'lenhador') p.rotina = { ...(p.alvoCorte == null ? p.descanso : pontoDe(mundo, p.alvoCorte)), atividade: 'cortar_lenha' };
    const semCampo = p.profissao === 'lavrador' && p.rotina.atividade === 'cuidar_animais';
    if (p.profissao === 'construtor' || semCampo || (p.profissao === 'lenhador' && sobraMadeira)) livres.push(p);
  }
  if (!turno) return;
  // Obra sem ninguém e sem quem esteja livre: o lenhador deixa o machado, se a lenha das casas está garantida.
  if (!livres.length && mundo.recursos.madeira > reservaDeLenha(mundo)) {
    const lenhador = mundo.pessoas.find((p) => p.profissao === 'lenhador' && p.obraId == null && p.rotina && !p.isolado && !p.doenca);
    if (lenhador && [...gente.values()].some((n) => !n)) livres.push(lenhador);
  }
  // Num punhado de gente pode não haver construtor nem lenhador: aí quem puder larga o seu ofício.
  if (livres.length < 2 && obras.length && mundo.pessoas.filter((p) => p.idade >= 15).length <= 16) {
    const outros = mundo.pessoas.filter((p) => p.idade >= 15 && p.obraId == null && p.rotina && !p.isolado && !p.doenca && p.profissao && !livres.includes(p) && !['escriba', 'curandeira', 'sacerdote', 'lenhador'].includes(p.profissao) && p.rotina.atividade !== 'quebrar_pedra');
    livres.push(...outros.slice(0, 2 - livres.length));
  }
  for (const obra of obras.toSorted((a, b) => gente.get(a.id) - gente.get(b.id) || a.id - b.id)) {
    while (gente.get(obra.id) < GENTE_POR_OBRA && livres.length) {
      livres.shift().obraId = obra.id;
      gente.set(obra.id, gente.get(obra.id) + 1);
    }
  }
}

/** De manhã: rotina de quem vai carregar alguma coisa hoje. */
export function escalarCarregadores(mundo) {
  const lugar = (de, coisa) => acesso(mundo, de(mundo, coisa));
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  const guardar = porGuardar(mundo);
  let guardadores = guardar ? GUARDADORES : 0;
  const turno = turnoDeObra(mundo);
  chamarMutirao(mundo, turno);
  for (const p of mundo.pessoas) {
    if (!p.rotina || p.isolado || !p.profissao) continue;
    const { rotina } = p;
    delete rotina.carga;
    // Fora do turno, o construtor descansa; os outros voltam ao próprio ofício.
    if (p.profissao === 'construtor' && (!turno || p.obraId == null)) {
      p.rotina = { atividade: 'em_casa', x: p.x, y: p.y };
      continue;
    }
    if (turno && p.obraId != null) {
      const obra = buscarConstrucao(mundo, p.obraId);
      const canteiro = porta(mundo, obra);
      p.rotina = faltaMaterial(obra)
        ? { atividade: 'carregar', ...(obra.pedraFalta > 0 ? { ...acesso(mundo, mundo.patio), carga: 'pedra' } : { ...lugar(origem, 'madeira'), carga: 'madeira' }), entrega: canteiro }
        : { atividade: 'construir', ...canteiro };
      continue;
    }
    if (rotina.atividade === 'quebrar_pedra') {
      const carga = cargaDaJazida(mundo, p);
      if (carga) Object.assign(rotina, { carga, entrega: acesso(mundo, mundo.patio) });
      continue;
    }
    const casa = buscarConstrucao(mundo, p.casaId);
    if (guardadores && ['coletar', 'cuidar_animais'].includes(rotina.atividade) && p.profissao !== 'pastor') {
      guardadores--;
      p.rotina = {
        atividade: 'guardar', ...acesso(mundo, mundo.patio), carga: guardar.coisa,
        entrega: porta(mundo, guardar.para), paraId: guardar.para.id,
      };
      continue;
    }
    if (rotina.atividade === 'cortar_lenha' && p.alvoCorte != null) {
      Object.assign(rotina, { carga: 'madeira', entrega: casa?.lenha < LENHA_POR_CASA ? porta(mundo, casa) : lugar(destino, 'madeira') });
    } else if (['pescar', 'cacar', 'recolher'].includes(rotina.atividade)) {
      const [fumeiro] = prontas(mundo, 'defumadouro');
      const emCasa = casa && !despensaCheia(casa, consumoDaCasa(porCasa.get(casa.id)));
      Object.assign(rotina, { carga: rotina.atividade === 'pescar' ? 'peixe' : 'comida',
        entrega: emCasa ? porta(mundo, casa) : fumeiro && rotina.atividade !== 'recolher' ? porta(mundo, fumeiro) : lugar(destino, 'comida') });
    }
  }
}

/** O que foi hoje do pátio para debaixo de telhado. */
export function guardarNoArmazem(mundo) {
  for (const p of mundo.pessoas) {
    if (p.atividade !== 'guardar') continue;
    const para = buscarConstrucao(mundo, p.rotina.paraId);
    if (para) passarParaDentro(mundo, para, p.carga, produtividade(p));
  }
}

/** A madeira que chegou hoje a cada obra. */
export function levarMaterial(mundo) {
  const { recursos } = mundo;
  for (const p of mundo.pessoas) {
    if (p.atividade !== 'carregar') continue;
    const obra = buscarConstrucao(mundo, p.obraId);
    if (obra?.estado !== 'obra' || !faltaMaterial(obra)) continue;
    if (obra.pedraFalta > 0) {
      const pedras = Math.min(PEDRAS_POR_DIA * produtividade(p), obra.pedraFalta, recursos.pedra);
      recursos.pedra -= pedras;
      obra.pedra += pedras;
      obra.pedraFalta = obra.pedraFalta - pedras < 1e-6 ? 0 : obra.pedraFalta - pedras;
      continue;
    }
    // No frio a lenha das casas vem antes da obra.
    const disponivel = Math.max(0, recursos.madeira - reservaDeLenha(mundo));
    const leva = Math.min(CARGA_POR_DIA * produtividade(p), porFase(obra) - obra.material, disponivel);
    recursos.madeira -= leva;
    obra.material += leva;
    if (obra.material < porFase(obra) - 1e-6) continue;
    obra.material = 0;
    obra.fasesPagas++;
  }
}
