// Quem carrega o quê, de onde para onde. Nada aparece pronto no destino:
// a madeira sai do depósito nas costas de alguém e chega à obra viagem a viagem.
import { acesso, destino, madeiraSobrando, origem, passarParaDentro, porGuardar } from './armazem.js';
import { buscarConstrucao } from './estado.js';
import { PROJETOS } from './construcao.js';
import { LENHA_POR_CASA, consumoDaCasa, despensaCheia, reservaDeLenha } from './despensa.js';
import { ligadaAoCentro, pontoDe, porta } from './passagem.js';
import { produtividade } from './mente.js';

const CARGA_POR_DIA = 4; // m³ por carregador
const GUARDADORES = 2;
const GENTE_POR_OBRA = 3;

const porFase = (obra) => PROJETOS[obra.tipo].madeira / 3;
export const faltaMaterial = (obra) => obra.fasesPagas < obra.fase;

/** Madeira no chão do canteiro, em m³: cresce com cada carga e baixa conforme a obra sobe. */
export const pilhaDaObra = (obra) => (obra.estado !== 'obra' ? 0
  : obra.material + Math.max(0, porFase(obra) * (obra.fasesPagas - obra.progresso * 3)));

/**
 * Mutirão: a obra sem gente recebe quem está sem serviço, como o lavrador depois da
 * colheita e o lenhador com a pilha cheia. Numa vila pequena é assim que se constrói.
 */
function chamarMutirao(mundo) {
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra' && ligadaAoCentro(mundo, c));
  const gente = new Map(obras.map((o) => [o.id, 0]));
  const sobraMadeira = madeiraSobrando(mundo);
  const livres = [];
  for (const p of mundo.pessoas) {
    if (p.profissao === 'construtor') {
      if (gente.has(p.obraId)) gente.set(p.obraId, gente.get(p.obraId) + 1);
      continue;
    }
    p.obraId = null;
    if (!p.rotina || p.isolado) continue;
    if (p.profissao === 'lenhador') p.rotina = { ...(p.alvoCorte == null ? p.descanso : pontoDe(mundo, p.alvoCorte)), atividade: 'cortar_lenha' };
    const semCampo = p.profissao === 'lavrador' && p.rotina.atividade === 'cuidar_animais';
    if (semCampo || (p.profissao === 'lenhador' && sobraMadeira)) livres.push(p);
  }
  for (const obra of obras) {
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
  chamarMutirao(mundo);
  for (const p of mundo.pessoas) {
    if (!p.rotina || p.isolado || !p.profissao) continue;
    const { rotina } = p;
    delete rotina.carga;
    if (p.obraId != null) {
      const obra = buscarConstrucao(mundo, p.obraId);
      if (obra?.estado !== 'obra') continue;
      const canteiro = porta(mundo, obra);
      p.rotina = faltaMaterial(obra)
        ? { atividade: 'carregar', ...lugar(origem, 'madeira'), carga: 'madeira', entrega: canteiro }
        : { atividade: 'construir', ...canteiro };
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
      const emCasa = casa && !despensaCheia(casa, consumoDaCasa(porCasa.get(casa.id)));
      Object.assign(rotina, { carga: 'comida', entrega: emCasa ? porta(mundo, casa) : lugar(destino, 'comida') });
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
