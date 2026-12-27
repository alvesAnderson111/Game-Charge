// A árvore genealógica. O mundo esquece quem morreu há muito tempo; antes disso,
// guarda uma linha sobre a pessoa, para as famílias se ligarem sempre aos fundadores.
import { DIAS_POR_ANO } from './configuracao.js';
import { nomeCompleto } from './estado.js';

const ano = (dia) => Math.floor(dia / DIAS_POR_ANO) + 1;

/** O que nunca se perde de alguém. */
export const linhaDe = (p) => ({
  id: p.id, nome: nomeCompleto(p), sexo: p.sexo, familia: p.familia, geracao: p.geracao,
  nasceu: ano(p.nascimento), saiu: p.vivo ? null : ano(p.morte), idade: p.idade, partiu: Boolean(p.partiu),
  paiId: p.paiId, maeId: p.maeId, conjugeId: p.conjugeId,
});

/**
 * Todas as pessoas que já existiram, ligadas entre si.
 * antigos: conteúdo de linhagem.json, com os que o mundo já esqueceu.
 */
export function arvoreGenealogica(mundo, antigos = []) {
  const gente = new Map();
  for (const linha of [...antigos, ...mundo.esquecidos]) gente.set(linha.id, { ...linha, vivo: false, fundador: false });
  for (const p of [...mundo.mortos, ...mundo.pessoas]) gente.set(p.id, { ...linhaDe(p), vivo: p.vivo, fundador: p.fundador });
  for (const p of gente.values()) Object.assign(p, { filhos: [], pares: new Set() });
  for (const p of gente.values()) {
    const [pai, mae, par] = [p.paiId, p.maeId, p.conjugeId].map((id) => gente.get(id));
    pai?.filhos.push(p.id);
    mae?.filhos.push(p.id);
    if (pai && mae) {
      pai.pares.add(mae.id);
      mae.pares.add(pai.id);
    }
    // Quem ficou viúvo não aponta mais para o par, mas o par ainda aponta para ele.
    if (par) {
      p.pares.add(par.id);
      par.pares.add(p.id);
    }
  }
  for (const p of gente.values()) {
    p.filhos.sort((a, b) => gente.get(a).nasceu - gente.get(b).nasceu || a - b);
    p.pares = [...p.pares];
  }
  return gente;
}

/** Ids de todos os que descendem destas pessoas. */
export function descendentesDe(gente, ids) {
  const vistos = new Set();
  const fila = [...ids];
  while (fila.length) {
    for (const filho of gente.get(fila.pop())?.filhos ?? []) {
      if (vistos.has(filho)) continue;
      vistos.add(filho);
      fila.push(filho);
    }
  }
  return vistos;
}

/** O caminho mais curto até um fundador ou, para quem não tem, até quem chegou de fora. Do mais antigo ao mais novo. */
export function caminhoDeOrigem(gente, id) {
  const veioDe = new Map([[id, null]]);
  const fila = [id];
  let origem = null;
  for (const atual of fila) {
    const p = gente.get(atual);
    if (p.fundador) {
      origem = atual;
      break;
    }
    const pais = [p.maeId, p.paiId].filter((x) => gente.has(x));
    for (const x of pais) {
      if (veioDe.has(x)) continue;
      veioDe.set(x, atual);
      fila.push(x);
    }
    if (!pais.length) origem ??= atual;
  }
  const caminho = [];
  for (let atual = origem; atual != null; atual = veioDe.get(atual)) caminho.push(atual);
  return caminho;
}
