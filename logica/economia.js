// Trabalho, comida e madeira.
import { memoriaDaVila } from './memoria.js';
import { chance } from './aleatorio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { TERRA_NUA, aumentarTerra, encolherCampo, juntarCampos, tamanhoDoCampo, terraLavrada } from './construcao.js';
import { colheitaNecessaria, folga } from './fartura.js';
import { curandeirasNecessarias } from './ervas.js';
import { ferramentasQueFaltam } from './ferramentas.js';
import { bonusOficina, cultivados, escolherDescanso, recolherSobras } from './lavoura.js';
import { campoLigado, ligadaAoCentro, podeAndar, porta, regiaoDoCentro, regioes } from './passagem.js';
import { aquecer, guardarLenha } from './despensa.js';
import { procurarCaca } from './fauna.js';
import { habilidade, produtividade } from './mente.js';
import { moleirosNecessarios, padeirosNecessarios } from './padaria.js';
import { teceloesNecessarios } from './tecelagem.js';
import { pedraReservada, pedreirosNecessarios } from './pedreira.js';
import { pasto, pastoresNecessarios } from './rebanho.js';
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
  const mediaFertil = mundo.campos.length
    ? mundo.campos.reduce((s, c) => s + c.fertilidade * tamanhoDoCampo(c), 0) / terraLavrada(mundo)
    : 65;
  // Quanto a terra dá: pela experiência dos últimos anos ou, na primeira vez, no olho.
  const porCampo = mundo.rendePorCampo ?? comida.producaoPorCampo * (mediaFertil / 100) * bonusOficina(mundo) * PERDA_COM_O_TEMPO;
  const maximo = Math.floor(adultos * 0.6 * comida.camposPorLavrador * 1.5);
  const plantar = colheitaNecessaria(mundo, influenciaDoChefe(mundo, 'diligente')) / porCampo;
  const desejados = Math.max(2, Math.min(maximo, Math.ceil(plantar * 1.5))); // um terço descansa

  // Falta terra: os campos de sempre avançam sobre o mato; só os primeiros são abertos do nada.
  let folego = 1 + Math.floor(adultos / 4);
  let aumentos = 0;
  while (folego > 0 && desejados - terraLavrada(mundo) > 0.25) {
    const feito = aumentarTerra(mundo);
    if (!feito) break;
    folego -= feito.cresceu;
    if (!feito.novo) aumentos += feito.cresceu;
  }
  if (juntarCampos(mundo)) {
    registrar(mundo, 'lavoura', 'Aumentamos um dos campos e deixamos o menor voltar ao mato: menos caminhada e mais terra junta.');
  } else if (aumentos >= 1) registrar(mundo, 'lavoura', 'A comida pedia mais terra: na primavera aumentamos os campos que já tínhamos.');

  // Terra que sobra por muitos anos volta a ser mato aos poucos, a começar pela mais longe.
  mundo.anosDeSobra = terraLavrada(mundo) > desejados + 2 ? (mundo.anosDeSobra ?? 0) + 1 : 0;
  if (mundo.anosDeSobra >= 4) encolherCampo(mundo);

  // Um terço da terra descansa, ou menos, se a fome aperta.
  const descansam = escolherDescanso(mundo, plantar);
  for (const campo of mundo.campos) {
    const descansa = descansam.has(campo);
    // Com um ou dois campos não há como revezar: descansa-se um canto de cada, e a terra não se esgota.
    campo.semDescanso = descansa ? 0 : mundo.campos.length < 3 ? 1 : campo.semDescanso + 1;
    Object.assign(campo, TERRA_NUA, { estagio: descansa ? 'pousio' : 'preparo' });
  }
}

/** O temperamento também empurra para um ofício. */
const JEITO_PARA = {
  curandeira: ['empatia', 'curioso'], coletor: ['coragem', 'curioso'], pastor: ['empatia', 'devoto'], artesao: ['diligente', 'curioso'],
  moleiro: ['diligente', 'sociavel'], padeiro: ['sociavel', 'empatia'], tecelao: ['diligente', 'curioso'],
  construtor: ['diligente', 'ambicao'], pedreiro: ['diligente', 'coragem'], sacerdote: ['devoto', 'devoto'],
};
const inclinacao = (p, oficio) => (JEITO_PARA[oficio] ?? []).reduce((s, t) => s + (p.tracos[t] - 50) / 200, 0);

/** Uma vez por mês: reparte as pessoas entre os ofícios, mexendo o mínimo possível. */
export function distribuirTrabalho(mundo) {
  const { comida, madeira } = mundo.configuracao;
  const adultos = mundo.pessoas.filter((p) => adultoAtivo(mundo, p));
  const obras = mundo.construcoes.filter((c) => c.estado === 'obra');
  const casas = casasProntas(mundo).length;
  const lenhaAno = casas * 90 * (madeira.lenhaInverno + 3 * madeira.lenhaResto);
  // Quer sempre lenha para um ano e meio e material para as obras; com o depósito cheio, corta menos.
  // Quem passou inverno rigoroso junta mais.
  const metaMadeira = lenhaAno * (1.5 + memoriaDaVila(mundo, 'frio') * 0.5) + 60 + obras.length * 40 + (mundo.plano?.madeira ?? 0) * 0.5;
  const cortarNoAno = Math.max(0, lenhaAno + metaMadeira - mundo.recursos.madeira);

  // Com oficina há sempre artesãos; sem ela, alguém lasca pedra quando faltam ferramentas.
  const fazerDePedra = adultos.length >= 4 && ferramentasQueFaltam(mundo) > 0 && mundo.recursos.pedra - pedraReservada(mundo) >= 1;
  const artesaos = Math.min(prontas(mundo, 'oficina').length * 6, 1 + Math.ceil(ferramentasQueFaltam(mundo) / 2) + Math.floor(adultos.length / 25)) * (prontas(mundo, 'oficina').length ? 1 : 0) || (fazerDePedra ? 1 : 0);

  // Quando a reserva está abaixo do que devia, mais gente vai para o rio e para a terra, e antes de outros ofícios.
  const falta = Math.max(0, 1 - folga(mundo));
  const naLavoura = Math.ceil((cultivados(mundo) / comida.camposPorLavrador) * (1 + falta * 0.2));
  const farta = folga(mundo) > 1.3; // com sobra, parte da gente do rio procura outro serviço
  const noRio = prontas(mundo, 'pier').length * (PESCADORES_POR_PIER - (farta ? 1 : 0) + (falta > 0.25 ? 1 : 0) + (falta > 0.5 ? 1 : 0));
  const pesca = ['pescador', noRio];

  const vagas = [
    ['escriba', mundo.escriba.titularId == null ? 0 : 1],
    ['lavrador', naLavoura],
    ...(falta > 0.25 ? [pesca] : []),
    ['lenhador', Math.ceil(cortarNoAno / (madeira.cortePorLenhador * DIAS_POR_ANO * RENDIMENTO_MEDIO))],
    ['curandeira', curandeirasNecessarias(mundo)],
    ['pastor', pastoresNecessarios(mundo)],
    ['moleiro', moleirosNecessarios(mundo)],
    ['padeiro', padeirosNecessarios(mundo)],
    ['tecelao', teceloesNecessarios(mundo)],
    ['construtor', obras.length ? Math.min(6, 1 + Math.floor(adultos.length / 8)) : 0],
    ['pedreiro', adultos.length >= 4 ? pedreirosNecessarios(mundo) : 0],
    ['artesao', artesaos],
    ...(falta > 0.25 ? [] : [pesca]),
    ['sacerdote', prontas(mundo, 'igreja').length],
    ['coletor', Infinity],
  ];
  // Numa vila minúscula ninguém pode fazer só uma coisa: a lavoura não toma todo mundo.
  vagas[1][1] = Math.min(vagas[1][1], Math.max(1, Math.floor(adultos.length * (falta > 0.4 ? 0.58 : 0.5))));

  const livres = new Set(adultos);
  for (const pessoa of mundo.pessoas) if (!livres.has(pessoa)) pessoa.profissao = null;
  const novos = new Map();
  for (const [oficio, quantas] of vagas) {
    let restam = quantas;
    const preferencia = (p) => (p.profissao === oficio ? 2 : 0) + (p.talento === oficio ? 0.5 : 0) + inclinacao(p, oficio) + habilidade(p, oficio) / 100;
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
        local = meio(proximo('fabricar', prontas(mundo, 'oficina'))); // sem oficina, na porta de casa
        break;
      case 'moleiro':
      case 'padeiro':
      case 'tecelao':
      case 'pedreiro':
      case 'curandeira':
        // O destino de cada dia é escolhido em pedreira.js e em ervas.js.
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
 * De manhã: no inverno, ou com a comida curta, todo coletor caça; no resto do ano, um em cada três.
 * Os lavradores mais corajosos também vão, quando a terra está gelada.
 */
export function escalarCacadores(mundo) {
  const inverno = mundo.estacao === 'inverno';
  const aperto = folga(mundo) < 0.55; // com a reserva curta, quem entra na mata vai atrás de carne
  for (const p of mundo.pessoas) {
    if (p.isolado || !p.rotina) continue;
    const coletor = p.profissao === 'coletor';
    const lavrador = p.profissao === 'lavrador' && inverno && p.campoId == null && p.tracos.coragem >= 45;
    p.cacaId = null;
    if (!coletor && !lavrador) continue;
    const bando = lavrador || inverno || aperto || p.id % 3 === 0 ? procurarCaca(mundo, p) : null;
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
