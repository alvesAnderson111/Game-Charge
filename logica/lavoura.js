// A plantação, campo a campo: preparar a terra, semear, ver crescer em três
// fases (broto, verde, maduro) e colher. Cada campo tem o seu próprio ritmo,
// conforme o clima do ano, a terra e o cuidado de quem trabalha nele.
import { normal } from './aleatorio.js';
import { TERRA_NUA, tamanhoDoCampo } from './construcao.js';
import { repartirColheita } from './despensa.js';
import { prontas, registrar } from './estado.js';
import { produtividade } from './mente.js';
import { ajudaDaTerra } from './tempo.js';

export const SEMENTE_POR_CAMPO = 0.25; // sacos
const DIA_SEMEAR = 25; // antes disso a terra está gelada
const ULTIMO_DIA_SEMEAR = 105;
const DIA_GEADA = 260;
const TRABALHO_SEMEAR = 6; // dias de trabalho por campo de 4 por 4
const TRABALHO_COLHER = 6;
const FEIXES_POR_DIA = 220; // rações que uma pessoa leva do campo por dia
const DIAS_PARA_CRESCER = 145;
const CALOR = { primavera: 0.8, verao: 1.1, outono: 0.6, inverno: 0 };
const RENDIMENTO_MEDIO = 0.75;

export const bonusOficina = (mundo) => (prontas(mundo, 'oficina').length ? 1.12 : 1);
/** Terra em cultivo, em campos de 4 por 4. */
export const cultivados = (mundo) => mundo.campos.reduce((s, c) => s + (c.estagio === 'pousio' ? 0 : tamanhoDoCampo(c)), 0);

const URGENCIA = { maduro: 3, preparo: 2, broto: 1, verde: 1 };
const urgencia = (mundo, campo) =>
  (campo.feixes > 0 ? 2.5 : campo.estagio === 'preparo' && mundo.dia > ULTIMO_DIA_SEMEAR ? 0 : URGENCIA[campo.estagio] ?? 0);

/** De manhã, cada lavrador sabe para qual campo vai: o mais urgente com menos gente. */
export function escalarLavradores(mundo) {
  const gente = new Map(mundo.campos.map((c) => [c.id, 0]));
  const porId = new Map(mundo.campos.map((c) => [c.id, c]));
  const maior = Math.max(0, ...mundo.campos.map((c) => urgencia(mundo, c)));
  const lavradores = mundo.pessoas.filter((p) => p.profissao === 'lavrador');
  const soltos = [];
  for (const p of lavradores) {
    const campo = porId.get(p.campoId);
    const cheio = campo && gente.get(campo.id) >= Math.round(2 * tamanhoDoCampo(campo));
    if (campo && !cheio && urgencia(mundo, campo) > 0 && (maior === 1 || urgencia(mundo, campo) > 1)) {
      gente.set(campo.id, gente.get(campo.id) + 1);
    } else soltos.push(p);
  }
  for (const p of soltos) {
    let melhor = null;
    let nota = 0;
    for (const campo of mundo.campos) {
      const urgente = urgencia(mundo, campo);
      const valor = urgente / (1 + gente.get(campo.id)) * tamanhoDoCampo(campo);
      if (valor > nota) [nota, melhor] = [valor, campo];
    }
    p.campoId = melhor?.id ?? null;
    if (melhor) gente.set(melhor.id, gente.get(melhor.id) + 1);
  }
  for (const p of lavradores) {
    if (p.isolado || !p.rotina) continue;
    const campo = porId.get(p.campoId);
    p.rotina = campo
      ? { atividade: campo.feixes > 0 ? 'recolher' : 'lavrar', x: campo.x + campo.largura / 2, y: campo.y + campo.altura / 2 }
      : { ...p.descanso, atividade: 'cuidar_animais' };
  }
}

function sortearClima(mundo) {
  // Anos ruins costumam vir em sequência.
  const media = mundo.clima < 0.75 ? 0.85 : 1;
  mundo.clima = Math.max(0.4, Math.min(1.35, normal(mundo, media, 0.19)));
}

export function cuidarDosCampos(mundo) {
  if (mundo.dia === 0) {
    sortearClima(mundo);
    mundo.colheitaDoAno = 0;
    for (const p of mundo.pessoas) p.lavoura = 0;
  }
  const porId = new Map(mundo.campos.map((c) => [c.id, c]));
  for (const p of mundo.pessoas) {
    if (p.profissao !== 'lavrador' || !['lavrar', 'recolher'].includes(p.atividade)) continue;
    const campo = porId.get(p.campoId);
    if (!campo) continue;
    const feito = produtividade(p);
    if (p.atividade === 'recolher') {
      guardarFeixes(mundo, campo, feito * FEIXES_POR_DIA);
      continue;
    }
    p.lavoura += feito;
    if (campo.estagio === 'broto' || campo.estagio === 'verde') campo.cuidado += feito;
    else campo.trabalho += feito;
  }

  let colhidos = 0;
  for (const campo of mundo.campos) {
    if (campo.estagio === 'preparo') semear(mundo, campo);
    else if (campo.estagio === 'broto' || campo.estagio === 'verde') crescer(mundo, campo);
    else if (campo.estagio === 'maduro' && campo.trabalho >= TRABALHO_COLHER * tamanhoDoCampo(campo)) {
      colher(mundo, campo);
      colhidos++;
    }
  }
  if (mundo.dia === DIA_GEADA) colhidos += perderParaGeada(mundo);
  const falta = mundo.campos.some((c) => ['broto', 'verde', 'maduro'].includes(c.estagio));
  if (colhidos && !falta) terminarColheita(mundo);
}

function semear(mundo, campo) {
  if (campo.trabalho < TRABALHO_SEMEAR * tamanhoDoCampo(campo) || mundo.dia < DIA_SEMEAR || mundo.dia > ULTIMO_DIA_SEMEAR) return;
  // Semente boa, trazida pelo mercador, rende mais.
  const sacos = SEMENTE_POR_CAMPO * tamanhoDoCampo(campo);
  const semente = mundo.recursos.sementes >= sacos;
  if (semente) mundo.recursos.sementes -= sacos;
  Object.assign(campo, TERRA_NUA, { estagio: 'broto', fase: 1, semente });
}

const cuidadoRelativo = (mundo, campo) => {
  const esperado = (tamanhoDoCampo(campo) * RENDIMENTO_MEDIO) / mundo.configuracao.comida.camposPorLavrador;
  return campo.diasPlantado ? campo.cuidado / campo.diasPlantado / esperado : 1;
};

function crescer(mundo, campo) {
  campo.diasPlantado++;
  const terra = 0.85 + campo.fertilidade / 500;
  const zelo = 0.8 + Math.min(1, cuidadoRelativo(mundo, campo)) * 0.2;
  const tempo = (0.8 + mundo.clima * 0.2) * ajudaDaTerra(mundo);
  campo.crescimento = Math.min(1,
    campo.crescimento + (CALOR[mundo.estacao] * terra * zelo * tempo) / DIAS_PARA_CRESCER);
  if (campo.crescimento >= 1) Object.assign(campo, { estagio: 'maduro', fase: 3, trabalho: 0 });
  else if (campo.crescimento >= 1 / 3) Object.assign(campo, { estagio: 'verde', fase: 2 });
}

function colher(mundo, campo, parte = 1) {
  const colhido = mundo.configuracao.comida.producaoPorCampo * tamanhoDoCampo(campo) * (campo.fertilidade / 100) * parte *
    Math.min(1.15, cuidadoRelativo(mundo, campo)) * mundo.clima * bonusOficina(mundo) *
    campo.saude * (campo.semente ? 1.1 : 1);
  // Os feixes ficam no chão até alguém levar.
  Object.assign(campo, TERRA_NUA, { estagio: 'colhido', colheita: colhido, feixes: colhido });
  mundo.colheitaDoAno += colhido;
}

/** Sai do campo e vai para as casas: cada um recebe conforme o que trabalhou na terra. */
function guardarFeixes(mundo, campo, quanto) {
  const leva = campo.feixes - quanto < 1 ? campo.feixes : quanto;
  campo.feixes -= leva;
  const total = mundo.pessoas.reduce((soma, p) => soma + p.lavoura, 0);
  if (total > 0) {
    repartirColheita(mundo, new Map(mundo.pessoas.map((p) => [p, (leva * p.lavoura) / total])));
  } else mundo.recursos.comida += leva;
}

/** Antes de mexer na terra de novo, o que ainda estiver nos campos é guardado. */
export function recolherSobras(mundo) {
  for (const campo of mundo.campos) if (campo.feixes > 0) guardarFeixes(mundo, campo, campo.feixes);
}

function perderParaGeada(mundo) {
  const perdidos = mundo.campos.filter((c) => ['broto', 'verde', 'maduro'].includes(c.estagio));
  for (const campo of perdidos) colher(mundo, campo, campo.estagio === 'maduro' ? 0.5 : 0);
  if (perdidos.length) {
    registrar(mundo, 'colheita', `A geada chegou antes da foice e queimou ${perdidos.length === 1 ? 'um campo' : `${perdidos.length} campos`}.`);
  }
  return perdidos.length;
}

function terminarColheita(mundo) {
  mundo.fimDaColheita = mundo.diaTotal;
  mundo.ultimaColheita = Math.round(mundo.colheitaDoAno);
  if (mundo.clima < 0.72) registrar(mundo, 'colheita', 'O verão foi frio e a colheita foi fraca. O inverno preocupa.');
  else if (mundo.clima > 1.25) registrar(mundo, 'colheita', 'Colheita farta! Os depósitos estão cheios.');
}
