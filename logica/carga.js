// Quem carrega o quê, de onde para onde. Nada aparece pronto no destino:
// a madeira sai do depósito nas costas de alguém e chega à obra viagem a viagem.
import { buscarConstrucao, prontas } from './estado.js';
import { PROJETOS } from './construcao.js';
import { reservaDeLenha } from './despensa.js';
import { porta, celulaEm, pontoDe } from './passagem.js';
import { produtividade } from './mente.js';

const CARGA_POR_DIA = 4; // m³ por carregador

/** Onde a vila guarda as coisas: o armazém ou, antes dele, a praça. */
export function deposito(mundo) {
  const armazem = prontas(mundo, 'armazem')[0];
  return armazem ? porta(mundo, armazem) : pontoDe(mundo, celulaEm(mundo, mundo.centro.x, mundo.centro.y));
}

const porFase = (obra) => PROJETOS[obra.tipo].madeira / 3;
export const faltaMaterial = (obra) => obra.fasesPagas < obra.fase;

/** De manhã: rotina de quem vai carregar alguma coisa hoje. */
export function escalarCarregadores(mundo) {
  const guarda = deposito(mundo);
  for (const p of mundo.pessoas) {
    if (!p.rotina || p.isolado || !p.profissao) continue;
    const { rotina } = p;
    delete rotina.carga;
    if (p.profissao === 'construtor') {
      const obra = buscarConstrucao(mundo, p.obraId);
      if (obra?.estado !== 'obra') continue;
      const canteiro = porta(mundo, obra);
      p.rotina = faltaMaterial(obra)
        ? { atividade: 'carregar', ...guarda, carga: 'madeira', entrega: canteiro }
        : { atividade: 'construir', ...canteiro };
      continue;
    }
    const casa = buscarConstrucao(mundo, p.casaId);
    const lar = casa ? porta(mundo, casa) : guarda;
    if (rotina.atividade === 'cortar_lenha' && p.alvoCorte != null) {
      Object.assign(rotina, { carga: 'madeira', entrega: casa && casa.lenha < 10 ? lar : guarda });
    } else if (rotina.atividade === 'pescar' || rotina.atividade === 'cacar' ||
      (rotina.atividade === 'lavrar' && mundo.campos.find((c) => c.id === p.campoId)?.estagio === 'maduro')) {
      Object.assign(rotina, { carga: 'comida', entrega: lar });
    }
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
