// Trabalho, comida e madeira.
import { chance } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { TERRA_NUA, abrirCampo } from './construcao.js';
import { bonusOficina, cultivados, recolherSobras } from './lavoura.js';
import { campoLigado, ligadaAoCentro, podeAndar, porta, regiaoDoCentro, regioes } from './passagem.js';
import { aquecer, comidaTotal, consumoDiario, guardarLenha } from './despensa.js';
import { procurarCaca } from './fauna.js';
import { habilidade, produtividade } from './mente.js';
import { leiteDoAno, pasto, pastoresNecessarios } from './rebanho.js';
import { influenciaDoChefe } from './tradicoes.js';
import {
  LIVRE, buscarConstrucao, casasProntas, idade, indice, prontas, refazerOcupacao, registrar,
} from './estado.js';
import { turnoDeObra } from './turno.js';

const PESCADORES_POR_PIER = 4;
const MATA_MINIMA = 40; // só corta onde há árvores de verdade
const MATA_RESTANTE = 8;
const PERDA_COM_O_TEMPO = 0.92; // seca e tempestade sempre levam um pouco
const RENDIMENTO_MEDIO = 0.75; // ninguém trabalha todos os dias

const adultoAtivo = (mundo, pessoa) => {
  const anos = idade(mundo, pessoa);
  return anos >= 15 && anos <= 65;
};

/** Campo do outro lado do rio, sem ponte, volta a ser mato. */
export function abandonarIlhados(mundo) {
  const ligados = mundo.campos.filter((c) => campoLigado(mundo, c));
  const perdidos = mundo.campos.length - ligados.length;
  if (!perdidos) return 0;
  mundo.campos = ligados;
  refazerOcupacao(mundo);
  return perdidos;
}

/** Primeiro dia da primavera: quantos campos plantar este ano. */
export function planejarCampos(mundo) {
  recolherSobras(mundo);
  abandonarIlhados(mundo);
  const { comida } = mundo.configuracao;
  const adultos = mundo.pessoas.filter((p) => adultoAtivo(mundo, p)).length;
  const pesca = Math.min(prontas(mundo, 'pier').length * PESCADORES_POR_PIER, adultos * 0.2) *
    comida.racoesPorPescador * 0.8 * DIAS_POR_ANO;
  const reservaExtra = Math.max(0, comidaTotal(mundo) - consumoDiario(mundo) * 180);
  const margem = comida.margemDePlantio + influenciaDoChefe(mundo, 'diligente') * 0.08;
  const necessario = consumoDiario(mundo) * DIAS_POR_ANO * margem - pesca - leiteDoAno(mundo) - reservaExtra * 0.7;
  const mediaFertil = mundo.campos.length
    ? mundo.campos.reduce((s, c) => s + c.fertilidade, 0) / mundo.campos.length
    : 65;
  const porCampo = comida.producaoPorCampo * (mediaFertil / 100) * bonusOficina(mundo) * (2 / 3) * PERDA_COM_O_TEMPO;
  const maximo = Math.floor(adultos * 0.6 * comida.camposPorLavrador * 1.5);
  const desejados = Math.max(2, Math.min(maximo, Math.ceil(necessario / porCampo)));

  let novos = Math.min(desejados - mundo.campos.length, 1 + Math.floor(adultos / 4));
  while (novos-- > 0 && abrirCampo(mundo));

  // Campos que sobram por muitos anos voltam a ser mato, dos mais longes para os mais perto.
  const distancia = (c) => Math.hypot(c.x - mundo.centro.x, c.y - mundo.centro.y);
  const sobrando = new Set(
    mundo.campos.toSorted((a, b) => distancia(a) - distancia(b)).slice(desejados + 2));
  for (const campo of mundo.campos) campo.anosSobrando = sobrando.has(campo) ? campo.anosSobrando + 1 : 0;
  const antes = mundo.campos.length;
  mundo.campos = mundo.campos.filter((c) => c.anosSobrando < 8);
  if (mundo.campos.length !== antes) refazerOcupacao(mundo);

  // Rodízio de três anos: dois plantando, um descansando.
  for (const campo of mundo.campos) {
    campo.rodizio = (campo.rodizio + 1) % 3;
    Object.assign(campo, TERRA_NUA, {
      estagio: campo.rodizio === 0 && mundo.campos.length >= 3 ? 'pousio' : 'preparo',
    });
  }
}

/** Uma vez por mês: reparte as pessoas entre os ofícios, mexendo o mínimo possível. */
export function distribuirTrabalho(mundo) {
  const { comida, madeira } = mundo.configuracao;
  const adultos = mundo.pessoas.filter((p) => adultoAtivo(mundo, p));
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra');
  const casas = casasProntas(mundo).length;
  const lenhaAno = casas * 90 * (madeira.lenhaInverno + 3 * madeira.lenhaResto);
  // Quer sempre lenha para um ano e meio e material para as obras; com o depósito cheio, corta menos.
  const metaMadeira = lenhaAno * 1.5 + 60 + obras.length * 40;
  const cortarNoAno = Math.max(0, lenhaAno + metaMadeira - mundo.recursos.madeira);

  const vagas = [
    ['escriba', mundo.escriba.titularId == null ? 0 : 1],
    ['lavrador', Math.ceil(cultivados(mundo).length / comida.camposPorLavrador)],
    ['lenhador', Math.ceil(cortarNoAno / (madeira.cortePorLenhador * DIAS_POR_ANO * RENDIMENTO_MEDIO))],
    ['pastor', pastoresNecessarios(mundo)],
    ['construtor', obras.length ? Math.min(6, 1 + Math.floor(adultos.length / 8)) : 0],
    ['pescador', prontas(mundo, 'pier').length * PESCADORES_POR_PIER],
    ['sacerdote', prontas(mundo, 'igreja').length],
    ['artesao', prontas(mundo, 'oficina').length * 6],
    ['coletor', Infinity],
  ];
  // Numa vila minúscula ninguém pode fazer só uma coisa: a lavoura não toma todo mundo.
  vagas[1][1] = Math.min(vagas[1][1], Math.max(1, Math.floor(adultos.length * 0.5)));

  const livres = new Set(adultos);
  for (const pessoa of mundo.pessoas) if (!livres.has(pessoa)) pessoa.profissao = null;
  const novos = new Map();
  for (const [oficio, quantas] of vagas) {
    let restam = quantas;
    const preferencia = (p) => (p.profissao === oficio ? 2 : 0) + (p.talento === oficio ? 0.5 : 0) + habilidade(p, oficio) / 100;
    const candidatos = oficio === 'escriba'
      ? [...livres].filter((p) => p.id === mundo.escriba.titularId)
      : [...livres].toSorted((a, b) => preferencia(b) - preferencia(a) || a.id - b.id);
    for (const pessoa of candidatos) {
      if (restam-- <= 0) break;
      novos.set(pessoa, oficio);
      livres.delete(pessoa);
    }
  }
  for (const [pessoa, oficio] of novos) {
    if (pessoa.profissao !== oficio) pessoa.anosNoOficio = 0;
    pessoa.profissao = oficio;
  }
  posicionar(mundo);
}

/** Atualiza a casa e o que cada ofício pede; se a pessoa vai mesmo, quem decide é a mente dela. */
export function posicionar(mundo) {
  const vez = {};
  const proximo = (oficio, lista) => {
    vez[oficio] = (vez[oficio] ?? -1) + 1;
    return lista.length ? lista[vez[oficio] % lista.length] : null;
  };
  const meio = (area) => area && { x: area.x + area.largura / 2, y: area.y + area.altura / 2 };
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra' && ligadaAoCentro(mundo, c));
  const inverno = mundo.estacao === 'inverno';
  const escola = prontas(mundo, 'igreja')[0];

  for (const p of mundo.pessoas) {
    p.idade = idade(mundo, p);
    const casa = buscarConstrucao(mundo, p.casaId);
    const lar = meio(casa) ?? mundo.centro;
    let atividade = 'em_casa';
    let local = lar;
    switch (p.profissao) {
      case 'lavrador':
        // O campo de cada dia é escolhido em escalarLavradores.
        atividade = 'cuidar_animais';
        local = pasto(mundo);
        break;
      case 'lenhador': {
        atividade = 'cortar_lenha';
        const alvo = p.alvoCorte;
        const { largura } = mundo.terreno;
        if (alvo != null) local = { x: (alvo % largura) + 0.5, y: Math.floor(alvo / largura) + 0.5 };
        break;
      }
      case 'construtor': {
        // No meio do turno ninguém troca de obra.
        const obra = (turnoDeObra(mundo) && obras.find((o) => o.id === p.obraId)) || proximo('construir', obras);
        p.obraId = obra?.id ?? null;
        atividade = obra ? 'construir' : 'em_casa';
        local = obra && porta(mundo, obra);
        break;
      }
      case 'pescador':
        atividade = 'pescar';
        local = meio(proximo('pescar', prontas(mundo, 'pier')));
        break;
      case 'pastor':
        atividade = inverno ? 'cuidar_animais' : 'pastorear';
        local = pasto(mundo);
        break;
      case 'escriba':
        atividade = 'escrever';
        break;
      case 'sacerdote':
        atividade = 'rezar';
        local = meio(escola);
        break;
      case 'artesao':
        atividade = 'fabricar';
        local = meio(proximo('fabricar', prontas(mundo, 'oficina')));
        break;
      case 'coletor': {
        atividade = 'coletar'; // se há caça, escalarCacadores muda
        const angulo = (p.id * 2.399) % (2 * Math.PI);
        const raio = 14 + (p.id % 9);
        local = terraFirme(mundo, mundo.centro.x + Math.cos(angulo) * raio, mundo.centro.y + Math.sin(angulo) * raio);
        break;
      }
      default:
        if (p.idade >= 5 && p.idade < 15) {
          atividade = (escola || p.aprendiz) && p.idade >= 8 ? 'aprender' : 'brincar';
          local = atividade === 'aprender' ? (p.aprendiz ? lar : meio(escola)) : mundo.centro;
        } else if (p.idade > 65) {
          atividade = 'descansar';
        }
    }
    local ??= lar;
    // Quem ficou do outro lado do rio, sem ponte, não vai trabalhar.
    p.isolado = Boolean(casa) && !ligadaAoCentro(mundo, casa);
    if (p.isolado) [atividade, local] = ['em_casa', lar];
    p.descanso = { x: local.x, y: local.y };
    p.cacaId = null;
    Object.assign(p, { x: lar.x, y: lar.y, rotina: { atividade, x: local.x, y: local.y } });
  }
}

/**
 * De manhã: no inverno todo coletor caça; no resto do ano, um em cada três.
 * Os lavradores mais corajosos também vão, quando a terra está gelada.
 */
export function escalarCacadores(mundo) {
  const inverno = mundo.estacao === 'inverno';
  for (const p of mundo.pessoas) {
    if (p.isolado || !p.rotina) continue;
    const coletor = p.profissao === 'coletor';
    const lavrador = p.profissao === 'lavrador' && inverno && p.campoId == null && p.tracos.coragem >= 45;
    p.cacaId = null;
    if (!coletor && !lavrador) continue;
    const bando = lavrador || inverno || p.id % 3 === 0 ? procurarCaca(mundo, p) : null;
    if (!bando && lavrador) continue;
    p.cacaId = bando?.id ?? null;
    p.rotina = bando ? { atividade: 'cacar', x: bando.x, y: bando.y } : { atividade: 'coletar', ...p.descanso };
  }
}

/** Recua em direção ao centro até um lugar aonde se chega a pé. */
function terraFirme(mundo, x, y) {
  const { largura } = mundo.terreno;
  const { centro } = mundo;
  const mapa = regioes(mundo);
  for (let parte = 1; parte > 0; parte -= 0.1) {
    const px = centro.x + (x - centro.x) * parte;
    const py = centro.y + (y - centro.y) * parte;
    if (podeAndar(mundo, px, py) && mapa[Math.floor(py) * largura + Math.floor(px)] === regiaoDoCentro(mundo)) {
      return { x: px, y: py };
    }
  }
  return centro;
}

export function cuidarDaMadeira(mundo) {
  const { madeira } = mundo.configuracao;
  for (const p of mundo.pessoas) {
    if (p.profissao !== 'lenhador') {
      p.alvoCorte = null;
      continue;
    }
    if (p.alvoCorte == null || mundo.madeira[p.alvoCorte] <= MATA_RESTANTE ||
      regioes(mundo)[p.alvoCorte] !== regiaoDoCentro(mundo)) {
      p.alvoCorte = procurarArvores(mundo);
      if (p.alvoCorte == null) continue;
      const { largura } = mundo.terreno;
      p.rotina.x = (p.alvoCorte % largura) + 0.5;
      p.rotina.y = Math.floor(p.alvoCorte / largura) + 0.5;
    }
    if (p.atividade !== 'cortar_lenha') continue;
    const volume = madeira.cortePorLenhador * bonusOficina(mundo) * produtividade(p);
    if (!volume) continue;
    guardarLenha(mundo, buscarConstrucao(mundo, p.casaId), volume);
    // O machado trabalha por dias no mesmo lugar, até a árvore cair de uma vez.
    const { cortes } = mundo;
    cortes[p.alvoCorte] = (cortes[p.alvoCorte] ?? 0) + volume;
    if (cortes[p.alvoCorte] >= mundo.madeira[p.alvoCorte] * madeira.porPonto) {
      mundo.madeira[p.alvoCorte] = 0;
      delete cortes[p.alvoCorte];
    }
  }
  aquecer(mundo);
}

function procurarArvores(mundo) {
  const { ocupacao, matasPorDistancia } = indice(mundo);
  const mapa = regioes(mundo);
  const aqui = regiaoDoCentro(mundo);
  let melhor = null;
  let menor = Infinity;
  for (const { celula, distancia } of matasPorDistancia) {
    if (distancia - 8 >= menor) break; // mata cheia e já começada vale no máximo 8 células de caminhada
    if (mundo.madeira[celula] < MATA_MINIMA || mapa[celula] !== aqui || ocupacao[celula] !== LIVRE) continue;
    const custo = distancia - mundo.madeira[celula] * 0.05 - (celula in mundo.cortes ? 3 : 0); // termina a que começou
    if (custo < menor) {
      menor = custo;
      melhor = celula;
    }
  }
  return melhor;
}

/** Uma vez por ano a mata rebrota onde o chão está livre. */
export function rebrotar(mundo) {
  const original = mundo.terreno.madeira;
  const { ocupacao } = indice(mundo);
  const { rebrotaPorAno } = mundo.configuracao.madeira;
  for (let i = 0; i < original.length; i++) {
    if (mundo.madeira[i] < original[i] && ocupacao[i] === LIVRE) {
      mundo.madeira[i] = Math.min(original[i], mundo.madeira[i] + rebrotaPorAno);
    }
  }
}

export function sortearInverno(mundo) {
  const { ativos, invernoRigorosoPorAno } = mundo.configuracao.desastres;
  mundo.invernoRigoroso = ativos && chance(mundo, invernoRigorosoPorAno);
  if (mundo.invernoRigoroso) registrar(mundo, 'inverno', 'Começou um inverno rigoroso. As casas gastam mais lenha.');
}
