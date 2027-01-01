// Tudo o que define o "temperamento" do mundo fica aqui.
// criarMundo({ configuracao }) aceita só as partes que você quer mudar.

export const DIAS_POR_ANO = 360;
export const ESTACOES = ['primavera', 'verao', 'outono', 'inverno'];

// Doze meses de 30 dias. O ano da vila começa com a primavera, em 1º de março.
export const MESES = ['março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro', 'janeiro', 'fevereiro'];

export function dataDoDia(dia) {
  const mes = MESES[Math.floor(dia / 30)];
  const diaDoMes = (dia % 30) + 1;
  return { mes, diaDoMes, texto: `${diaDoMes === 1 ? '1º' : diaDoMes} de ${mes}` };
}

export const CONFIGURACAO_PADRAO = {
  tempo: {
    minutosPorAno: 48, // minutos reais: um dia da cidade dura 8 segundos
  },
  populacao: {
    casaisIniciais: 2,
    alvo: 300, // o mundo é pequeno: perto disso nascem menos e alguns partem
    fertilidade: 1, // multiplicador
    mortalidade: 1, // multiplicador
    anosProtegidos: 15, // nestes primeiros anos os fundadores quase não morrem
    idadeCasamento: 15,
    diferencaMaxima: 13, // anos entre os dois
    diferencaMaximaJovem: 3, // quando um deles tem menos de 18
    primeiroFilho: 18,
    ultimoFilho: 38,
    filhoTardio: 42, // entre 38 e 42 é raro
    chanceTardia: 0.03, // por ano
    // Parentes podem casar, mas a partir deste parentesco o casal não tem filhos.
    // 1/16 = primos de primeiro grau; primos de segundo grau (1/64) têm filhos.
    parentescoSemFilhos: 1 / 16,
  },
  chegadas: {
    ativas: true,
    intervaloMedioAnos: 12, // famílias novas
    forasteiros: true, // solteiros que vêm quando alguém não acha par na vila
  },
  comida: {
    producaoPorCampo: 1400, // rações por colheita, com fertilidade 100 e tempo normal
    camposPorLavrador: 1.4,
    margemDePlantio: 1.2, // quanto planta além do que precisa num ano normal
    racoesPorPescador: 4, // por dia
    racoesPorColetor: 1.4, // por dia
    estragoPorDia: 0.0008,
  },
  rebanho: {
    // Poucos animais, bem tratados: cada um dá o que antes davam três ou quatro.
    leitePorVaca: 1.5, // rações por dia no verão
    leitePorOvelha: 0.25,
    carneVaca: 360, // rações no abate
    carneOvelha: 100,
    vacasPorCasa: 0.4, // quantas a vila mantém
    vacasMaximo: 60, // o que um curral grande abriga, com as ovelhas e as crias
    ovelhasPorVaca: 2,
    cabecasPorPastor: 14, // uma vaca vale 1, uma ovelha 0,25
  },
  madeira: {
    porPonto: 0.2, // m³ em cada ponto (0-100) de mata numa célula
    cortePorLenhador: 0.35, // m³ por dia
    lenhaInverno: 0.1, // m³ por casa por dia
    lenhaResto: 0.02,
    rebrotaPorAno: 3, // pontos por célula
  },
  cronica: {
    anosPorVolume: 25, // o escriba fecha um livro e abre outro
  },
  desastres: {
    ativos: true,
    surtoPorAno: 0.18, // doença trazida de fora; se vai se espalhar depende dos contatos
    invernoRigorosoPorAno: 0.12,
    incendioPorCasaAno: 0.0015,
  },
};

export function combinar(padrao, extra = {}) {
  const resultado = { ...padrao };
  for (const [chave, valor] of Object.entries(extra)) {
    if (!(chave in padrao)) throw new Error(`Configuração desconhecida: ${chave}`);
    const ehGrupo = padrao[chave] !== null && typeof padrao[chave] === 'object';
    resultado[chave] = ehGrupo ? combinar(padrao[chave], valor) : valor;
  }
  return resultado;
}
