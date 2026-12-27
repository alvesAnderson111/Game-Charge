// Trabalho, comida e madeira.
import { chance, normal, sortear } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { abrirCampo, capacidadeDeComida } from './construcao.js';
import { produtividade } from './mente.js';
import { influenciaDoChefe } from './tradicoes.js';
import {
  LIVRE, buscarConstrucao, casasProntas, idade, indice, prontas, refazerOcupacao, registrar,
} from './estado.js';

const PESCADORES_POR_PIER = 4;
const MATA_MINIMA = 40; // só corta onde há árvores de verdade
const MATA_RESTANTE = 8;
const RENDIMENTO_MEDIO = 0.75; // ninguém trabalha todos os dias

export const racao = (anos) => (anos < 3 ? 0.3 : anos < 14 ? 0.6 : anos > 65 ? 0.8 : 1);

const adultoAtivo = (mundo, pessoa) => {
  const anos = idade(mundo, pessoa);
  return anos >= 15 && anos <= 65;
};

const consumoDiario = (mundo) =>
  mundo.pessoas.reduce((soma, p) => soma + racao(idade(mundo, p)), 0);

const bonusOficina = (mundo) => (prontas(mundo, 'oficina').length ? 1.12 : 1);

/** Primeiro dia da primavera: quantos campos plantar este ano. */
export function planejarCampos(mundo) {
  const { comida } = mundo.configuracao;
  const adultos = mundo.pessoas.filter((p) => adultoAtivo(mundo, p)).length;
  const pesca = Math.min(prontas(mundo, 'pier').length * PESCADORES_POR_PIER, adultos * 0.2) *
    comida.racoesPorPescador * 0.8 * DIAS_POR_ANO;
  const reservaExtra = Math.max(0, mundo.recursos.comida - consumoDiario(mundo) * 180);
  const margem = comida.margemDePlantio + influenciaDoChefe(mundo, 'diligente') * 0.08;
  const necessario = consumoDiario(mundo) * DIAS_POR_ANO * margem - pesca - reservaExtra * 0.7;
  const mediaFertil = mundo.campos.length
    ? mundo.campos.reduce((s, c) => s + c.fertilidade, 0) / mundo.campos.length
    : 65;
  const porCampo = comida.producaoPorCampo * (mediaFertil / 100) * bonusOficina(mundo) * (2 / 3);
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
    campo.estagio = campo.rodizio === 0 && mundo.campos.length >= 3 ? 'pousio' : 'preparo';
  }
}

const cultivados = (mundo) => mundo.campos.filter((c) => c.estagio !== 'pousio');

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
    ['construtor', obras.length ? Math.min(6, 1 + Math.floor(adultos.length / 8)) : 0],
    ['pescador', prontas(mundo, 'pier').length * PESCADORES_POR_PIER],
    ['sacerdote', prontas(mundo, 'igreja').length],
    ['artesao', prontas(mundo, 'oficina').length * 3],
    ['coletor', Infinity],
  ];
  // Numa vila minúscula ninguém pode fazer só uma coisa: a lavoura não toma todo mundo.
  vagas[1][1] = Math.min(vagas[1][1], Math.max(1, Math.floor(adultos.length * 0.6)));

  const livres = new Set(adultos);
  for (const pessoa of mundo.pessoas) if (!livres.has(pessoa)) pessoa.profissao = null;
  const novos = new Map();
  for (const [oficio, quantas] of vagas) {
    let restam = quantas;
    const preferencia = (p) => (p.profissao === oficio ? 2 : 0) + (p.talento === oficio ? 1 : 0);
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
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra');
  const plantados = cultivados(mundo);
  const inverno = mundo.estacao === 'inverno';
  const celeiros = prontas(mundo, 'celeiro');
  const escola = prontas(mundo, 'igreja')[0];

  for (const p of mundo.pessoas) {
    p.idade = idade(mundo, p);
    const casa = buscarConstrucao(mundo, p.casaId);
    const lar = meio(casa) ?? mundo.centro;
    let atividade = 'em_casa';
    let local = lar;
    switch (p.profissao) {
      case 'lavrador':
        atividade = inverno ? 'cuidar_animais' : 'lavrar';
        local = inverno ? meio(proximo('animais', celeiros)) : meio(proximo('lavrar', plantados));
        break;
      case 'lenhador': {
        atividade = 'cortar_lenha';
        const alvo = p.alvoCorte;
        const { largura } = mundo.terreno;
        if (alvo != null) local = { x: (alvo % largura) + 0.5, y: Math.floor(alvo / largura) + 0.5 };
        break;
      }
      case 'construtor':
        atividade = obras.length ? 'construir' : 'em_casa';
        local = meio(obras[0]);
        break;
      case 'pescador':
        atividade = 'pescar';
        local = meio(proximo('pescar', prontas(mundo, 'pier')));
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
        atividade = inverno ? 'cacar' : 'coletar';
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
    Object.assign(p, { x: lar.x, y: lar.y, rotina: { atividade, x: local.x, y: local.y } });
  }
}

/** Recua em direção ao centro até sair da água. */
function terraFirme(mundo, x, y) {
  const { largura, altura } = mundo.terreno;
  const { agua } = indice(mundo);
  const { centro } = mundo;
  for (let parte = 1; parte > 0; parte -= 0.1) {
    const px = centro.x + (x - centro.x) * parte;
    const py = centro.y + (y - centro.y) * parte;
    if (px < 0 || py < 0 || px >= largura || py >= altura) continue;
    if (!agua[Math.floor(py) * largura + Math.floor(px)]) return { x: px, y: py };
  }
  return centro;
}

const DIA_COLHEITA = 195;

/** Estágios do plantio e a colheita, que é o grande dia do ano. */
export function cuidarDosCampos(mundo) {
  if (mundo.dia === 0) mundo.lavoura = 0;
  if (mundo.dia < DIA_COLHEITA) {
    for (const p of mundo.pessoas) if (p.profissao === 'lavrador') mundo.lavoura += produtividade(p);
  }
  const estagio = { 30: 'broto', 65: 'verde', 150: 'maduro' }[mundo.dia];
  if (estagio) for (const campo of cultivados(mundo)) campo.estagio = estagio;
  if (mundo.dia !== DIA_COLHEITA) return;

  const { producaoPorCampo, camposPorLavrador } = mundo.configuracao.comida;
  const campos = cultivados(mundo);
  const esperado = (campos.length / camposPorLavrador) * DIA_COLHEITA * RENDIMENTO_MEDIO;
  const cuidado = campos.length ? Math.min(1.1, mundo.lavoura / esperado) : 0;
  const clima = Math.max(0.4, Math.min(1.35, normal(mundo, mundo.climaAnterior < 0.75 ? 0.85 : 1, 0.19)));
  mundo.climaAnterior = clima; // anos ruins costumam vir em sequência
  let colhido = 0;
  for (const campo of campos) {
    colhido += producaoPorCampo * (campo.fertilidade / 100) * cuidado * clima * bonusOficina(mundo);
    campo.estagio = 'colhido';
  }
  mundo.recursos.comida = Math.min(
    Math.max(mundo.recursos.comida, capacidadeDeComida(mundo)), mundo.recursos.comida + colhido);
  mundo.ultimaColheita = Math.round(colhido);
  if (clima < 0.72) registrar(mundo, 'colheita', 'O verão foi frio e a colheita foi fraca. O inverno preocupa.');
  else if (clima > 1.25) registrar(mundo, 'colheita', 'Colheita farta! Os depósitos estão cheios.');
}

const PESCA = { primavera: 1, verao: 1.1, outono: 0.9, inverno: 0.5 };
const COLETA = { primavera: 0.7, verao: 1.2, outono: 1.3, inverno: 0.4 };

export function comer(mundo) {
  const { recursos, configuracao: { comida } } = mundo;
  let pescadores = 0;
  let coletores = 0;
  let necessario = 0;
  for (const p of mundo.pessoas) {
    if (p.profissao === 'pescador') pescadores += produtividade(p) / RENDIMENTO_MEDIO;
    else if (p.profissao === 'coletor') coletores += produtividade(p) / RENDIMENTO_MEDIO;
    necessario += racao(p.idade);
  }
  recursos.comida += pescadores * comida.racoesPorPescador * PESCA[mundo.estacao];
  // A mata alimenta pouca gente: cada coletor a mais rende menos.
  recursos.comida += (coletores / (1 + coletores / 20)) * comida.racoesPorColetor * COLETA[mundo.estacao];
  recursos.comida *= 1 - comida.estragoPorDia;
  if (!necessario) return;
  const servido = Math.min(necessario, recursos.comida);
  recursos.comida -= servido;
  const falta = 1 - servido / necessario;
  mundo.fome = falta > 0
    ? Math.min(1, mundo.fome + falta * 0.02)
    : Math.max(0, mundo.fome - 0.015);
  if (mundo.fome > 0.3 && mundo.diaTotal - mundo.ultimoAvisoFome > 2 * DIAS_POR_ANO) {
    mundo.ultimoAvisoFome = mundo.diaTotal;
    registrar(mundo, 'fome', 'A comida acabou e a vila passa fome.');
  }
}

export function cuidarDaMadeira(mundo) {
  const { recursos, configuracao: { madeira } } = mundo;
  for (const p of mundo.pessoas) {
    if (p.profissao !== 'lenhador') {
      p.alvoCorte = null;
      continue;
    }
    if (p.alvoCorte == null || mundo.madeira[p.alvoCorte] <= MATA_RESTANTE) {
      p.alvoCorte = procurarArvores(mundo);
      if (p.alvoCorte == null) continue;
      const { largura } = mundo.terreno;
      p.rotina.x = (p.alvoCorte % largura) + 0.5;
      p.rotina.y = Math.floor(p.alvoCorte / largura) + 0.5;
    }
    const volume = madeira.cortePorLenhador * bonusOficina(mundo) * produtividade(p);
    if (!volume) continue;
    recursos.madeira += volume;
    // A mata é contada em pontos inteiros; a fração que sobra vira sorteio.
    const pontos = volume / madeira.porPonto;
    const cortados = Math.floor(pontos) + (sortear(mundo) < pontos % 1 ? 1 : 0);
    mundo.madeira[p.alvoCorte] = Math.max(0, mundo.madeira[p.alvoCorte] - cortados);
  }
  const casas = casasProntas(mundo).length;
  const rigor = mundo.invernoRigoroso ? 1.5 : 1;
  const lenha = casas * (mundo.estacao === 'inverno' ? madeira.lenhaInverno * rigor : madeira.lenhaResto);
  mundo.frio = mundo.estacao === 'inverno' && recursos.madeira < lenha;
  recursos.madeira = Math.max(0, recursos.madeira - lenha);
}

function procurarArvores(mundo) {
  const { ocupacao, matasPorDistancia } = indice(mundo);
  let melhor = null;
  let menor = Infinity;
  for (const { celula, distancia } of matasPorDistancia) {
    if (distancia - 5 >= menor) break; // mata cheia vale no máximo 5 células de caminhada
    if (mundo.madeira[celula] < MATA_MINIMA || ocupacao[celula] !== LIVRE) continue;
    const custo = distancia - mundo.madeira[celula] * 0.05;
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
