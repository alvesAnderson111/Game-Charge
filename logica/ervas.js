// Ervas medicinais pelo vale e a curandeira, que as colhe, prepara e leva aos doentes.
import { anotarFeito } from './favores.js';
import { chance, escolher, sortear } from './aleatorio.js';
import { doencaGrave } from './doencas.js';
import { LIVRE, buscarConstrucao, buscarPessoa, celulasDe, indice, nomeCompleto, novoId, primeiraVez, registrar } from './estado.js';
import { habilidade, lembrar, produtividade } from './mente.js';
import { margens, porta, regiaoDoCentro, regioes } from './passagem.js';

/** onde: em que chão a planta gosta de crescer. */
export const ERVAS = {
  'mil-folhas': { nome: 'mil-folhas', onde: 'campo', serve: ['ferida infeccionada', 'machucados de briga', 'febre'] },
  angelica: { nome: 'angélica', onde: 'margem', serve: ['tosse de inverno', 'pneumonia'] },
  tanchagem: { nome: 'tanchagem', onde: 'campo', serve: ['ferida infeccionada', 'infecção intestinal'] },
  camomila: { nome: 'camomila', onde: 'campo', serve: ['infecção intestinal', 'febre'] },
  hiperico: { nome: 'hipérico', onde: 'mata', serve: ['mal do coração', 'machucados de briga'] },
};
const CANTEIROS = 40;
const RAIO = [7, 45];
const DISTANCIA_ENTRE = 4;
const CRESCE = { primavera: 1 / 45, verao: 1 / 60, outono: 0, inverno: 0 };
const DOSES_POR_COLHEITA = 3; // de um canteiro cheio
const DIAS_NO_CANTEIRO = 5; // para a cena ser vista na tela
const DIAS_COM_O_DOENTE = 6;
const DOSES_POR_PESSOA = 0.6; // quanto a vila quer guardado para o inverno
const VALE_POR_DIA = 1 / 500; // as ervas secas perdem a força

/** Espalha canteiros até haver o bastante: pelas margens, pela mata e pelo descampado. */
export function semearErvas(mundo) {
  mundo.ervas ??= [];
  const { ocupacao } = indice(mundo);
  const { largura, altura, construivel } = mundo.terreno;
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  const beira = margens(mundo);
  const tipos = Object.keys(ERVAS);
  for (let tentativa = 0; tentativa < 4000 && mundo.ervas.length < CANTEIROS; tentativa++) {
    const especie = tipos[mundo.ervas.length % tipos.length];
    const { onde } = ERVAS[especie];
    const angulo = sortear(mundo) * 2 * Math.PI;
    const raio = RAIO[0] + sortear(mundo) * (RAIO[1] - RAIO[0]);
    const ponto = onde === 'margem' && beira.length ? escolher(mundo, beira)
      : { x: mundo.centro.x + Math.cos(angulo) * raio, y: mundo.centro.y + Math.sin(angulo) * raio };
    const [x, y] = [Math.floor(ponto.x), Math.floor(ponto.y)];
    if (x < 1 || y < 1 || x >= largura - 1 || y >= altura - 1) continue;
    if (Math.hypot(x - mundo.centro.x, y - mundo.centro.y) > RAIO[1]) continue;
    const c = y * largura + x;
    if (mapa[c] !== aqui || ocupacao[c] !== LIVRE || (onde !== 'margem' && !construivel[c])) continue;
    if (onde === 'campo' ? mundo.madeira[c] > 15 : onde === 'mata' && mundo.madeira[c] < 20) continue;
    if (mundo.ervas.some((e) => Math.hypot(e.x - x - 0.5, e.y - y - 0.5) < DISTANCIA_ENTRE)) continue;
    mundo.ervas.push({ id: novoId(mundo), x: x + 0.5, y: y + 0.5, especie, quantidade: mundo.estacao === 'inverno' ? 0 : 1 });
  }
}

/** Quem levanta casa ou abre roça em cima de um canteiro acaba com ele; um dia brota outro. */
function conferirCanteiros(mundo) {
  const tomadas = new Set();
  for (const area of [...mundo.construcoes, ...mundo.campos]) for (const c of celulasDe(mundo.terreno.largura, area)) tomadas.add(c);
  mundo.ervas = mundo.ervas.filter((e) => !tomadas.has(Math.floor(e.y) * mundo.terreno.largura + Math.floor(e.x)));
}

export const metaDeErvas = (mundo) => 6 + mundo.pessoas.length * DOSES_POR_PESSOA;

/** Quantas curandeiras a vila pede: uma desde cedo, mais quando cresce. */
export const curandeirasNecessarias = (mundo) =>
  (mundo.pessoas.length < 12 ? 0 : 1 + Math.floor(mundo.pessoas.length / 90));

const doentesPorCuidar = (mundo) => mundo.pessoas.filter((p) => p.doenca && !p.doenca.tratado && !p.isolado);

/** De manhã: a curandeira vai ao doente mais fraco; sem doente, colhe ou prepara remédios. */
export function escalarCurandeiras(mundo) {
  const curandeiras = mundo.pessoas.filter((p) => p.profissao === 'curandeira');
  const comAlguem = new Set(curandeiras.map((p) => p.cuidado?.doenteId));
  for (const p of curandeiras) {
    if (p.isolado || !p.rotina || p.doenca) { p.cuidado = null; continue; }
    const { cuidado } = p;
    const doente = buscarPessoa(mundo, cuidado?.doenteId);
    if (cuidado && mundo.diaTotal < cuidado.ate && (cuidado.doenteId == null || doente?.vivo)) {
      p.rotina = { ...cuidado.rotina };
      continue;
    }
    p.cuidado = novoCuidado(mundo, p, comAlguem);
    p.rotina = { ...p.cuidado.rotina };
  }
}

function novoCuidado(mundo, p, comAlguem) {
  const fila = doentesPorCuidar(mundo).filter((d) => d !== p && !comAlguem.has(d.id))
    .toSorted((a, b) => a.vigor - (a.idade < 5 || a.idade > 60 ? 1 : 0) - (b.vigor - (b.idade < 5 || b.idade > 60 ? 1 : 0)) || a.id - b.id);
  for (const doente of fila) {
    const casa = buscarConstrucao(mundo, doente.casaId);
    if (!casa || mundo.recursos.ervas < 1) break;
    comAlguem.add(doente.id);
    return { doenteId: doente.id, ervaId: null, ate: mundo.diaTotal + DIAS_COM_O_DOENTE, rotina: { atividade: 'tratar', ...porta(mundo, casa) } };
  }
  if (mundo.recursos.ervas < metaDeErvas(mundo)) {
    const mapa = regioes(mundo);
    const { largura } = mundo.terreno;
    const usadas = new Set(mundo.pessoas.map((q) => q.cuidado?.ervaId));
    const boa = mundo.ervas.filter((e) => e.quantidade >= 0.5 && !usadas.has(e.id) &&
      mapa[Math.floor(e.y) * largura + Math.floor(e.x)] === regiaoDoCentro(mundo))
      .toSorted((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (boa) return { doenteId: null, ervaId: boa.id, ate: mundo.diaTotal + DIAS_NO_CANTEIRO, rotina: { atividade: 'colher_ervas', x: boa.x, y: boa.y } };
  }
  return { doenteId: null, ervaId: null, ate: mundo.diaTotal + DIAS_NO_CANTEIRO, rotina: { atividade: 'preparar_remedios', x: p.x, y: p.y } };
}

/** No fim do dia: as ervas crescem, o que foi colhido é guardado e quem foi tratado melhora. */
export function cuidarDasErvas(mundo) {
  const { recursos } = mundo;
  if (mundo.dia === 0) {
    conferirCanteiros(mundo);
    semearErvas(mundo);
  }
  for (const erva of mundo.ervas) {
    if (mundo.estacao === 'inverno') erva.quantidade = 0;
    else erva.quantidade = Math.min(1, erva.quantidade + CRESCE[mundo.estacao]);
  }
  recursos.ervas = Math.max(0, recursos.ervas * (1 - VALE_POR_DIA));
  for (const p of mundo.pessoas) {
    if (p.profissao !== 'curandeira' || !p.cuidado) continue;
    if (p.atividade === 'colher_ervas') {
      const erva = mundo.ervas.find((e) => e.id === p.cuidado.ervaId);
      const colhe = Math.min(erva?.quantidade ?? 0, produtividade(p) / (DIAS_NO_CANTEIRO - 1));
      if (erva) erva.quantidade -= colhe;
      recursos.ervas += colhe * DOSES_POR_COLHEITA;
    } else if (p.atividade === 'tratar') tratar(mundo, p, buscarPessoa(mundo, p.cuidado.doenteId));
  }
}

/** Quanto do perigo a curandeira tira: de uns 30% a quase 65%, conforme o que sabe. */
export const alivio = (p) => 0.28 + habilidade(p, 'curandeira') * 0.0036;

function tratar(mundo, p, doente) {
  if (!doente?.vivo || !doente.doenca || doente.doenca.tratado || mundo.recursos.ervas < 1) return;
  mundo.recursos.ervas--;
  doente.doenca.tratado = alivio(p);
  doente.doenca.por = p.id;
  const falta = doente.doenca.ate - mundo.diaTotal;
  doente.doenca.ate = mundo.diaTotal + Math.max(3, Math.round(falta * 0.75));
  const pessoas = [p.id, doente.id];
  primeiraVez(mundo, 'primeira_curandeira', `${nomeCompleto(p)} é ${p.sexo === 'F' ? 'a primeira curandeira' : 'o primeiro curandeiro'} da vila: tratou ${doente.nome} com ervas do vale.`, { pessoas });
  if (doencaGrave(doente)) lembrar(mundo, doente, `${p.nome} veio me tratar com ervas.`, 4, { comId: p.id });
}

/** Quem saiu de uma doença grave nas mãos da curandeira não esquece. */
export function agradecerCura(mundo, doente, { nome, por }) {
  const p = buscarPessoa(mundo, por);
  if (!p?.vivo) return;
  lembrar(mundo, p, `Tratei ${doente.nome}, que sarou.`, 3, { comId: doente.id });
  anotarFeito(mundo, p, 5, `curou ${doente.nome}`, doente.id);
  if (chance(mundo, 0.35)) {
    registrar(mundo, 'cura', `${nomeCompleto(p)} curou ${nomeCompleto(doente)}, que estava com ${nome}.`, { pessoas: [p.id, doente.id], dados: { doenca: nome } });
  }
}
