// O que o corpo faz em cada atividade. Cada gesto recebe o tempo e devolve a pose:
//   d, e    braco direito e esquerdo para a frente, em radianos (0 caido, 1.6 na horizontal)
//   ad, ae  braco aberto para o lado
//   cx      tronco inclinado para a frente
//   perna   sentado (1.4), de joelhos (-1.3) ou de pe (0)
//   y, gira subida do corpo e giro extra
//   md, me  o que cada mao segura;  f  o que as duas seguram na frente;  chao  objeto parado a frente
//   vai     passo a frente (ou para tras) sem sair do lugar;  grito, poeira  riscos de raiva e po levantado
//   bate    nome do barulho, no quadro em que a ferramenta acerta (com `u`, a fase do golpe)
const passo = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const fase = (t, dura) => (t / dura) % 1;
/** Ergue devagar, desce de uma vez e descansa. */
const golpe = (u) => passo(0, 0.55, u) - passo(0.62, 0.72, u);
const onda = (t, v, a = 0) => Math.sin(t * v + a);

const bater = (md, som, dura, alto, baixo, cx, outra) => (t) => {
  const u = fase(t, dura), g = golpe(u);
  return { d: baixo + (alto - baixo) * g, e: outra ? baixo + (alto - baixo) * g : 0.5, ae: outra ? -0.35 : 0, ad: outra ? -0.15 : 0, cx: cx * (1 - g), md, u, bate: som };
};
const sentado = (r) => ({ perna: 1.4, y: -0.005, ...r });

export const GESTOS = {
  arar: bater('enxada', 'terra', 1.7, 2.5, 0.75, 0.35, true),
  capinar: (t) => ({ cx: 0.95 + onda(t, 2.4) * 0.08, d: 1 + onda(t, 2.4) * 0.35, e: 1 - onda(t, 2.4) * 0.35 }),
  semear: (t) => { const u = fase(t, 1.5); return { me: 'cesto', e: 1, d: 0.5 + passo(0.2, 0.5, u) * 1.1 - passo(0.7, 1, u) * 1.1, ad: passo(0.3, 0.55, u) * 1.1 - passo(0.75, 1, u) * 1.1 }; },
  ceifar: (t) => { const u = fase(t, 1.4), v = Math.sin(u * 6.283); return { cx: 0.7, md: 'foice', d: 1, ad: 0.5 + v * 0.7, e: 0.9, ae: -0.2, gira: v * 0.35, u, bate: 'mato' }; },
  derrubar: (t) => { const u = fase(t, 1.5), g = golpe(u); return { md: 'machado', d: 1.2 + g * 0.9, e: 1.1 + g * 0.8, ae: -0.4, gira: -g * 0.75 + 0.15, cx: 0.18 * (1 - g), u, bate: 'machado' }; },
  minerar: bater('picareta', 'picareta', 1.6, 2.8, 0.85, 0.42, true),
  rachar: bater('machado', 'machado', 1.5, 2.9, 0.8, 0.4, true),
  serrar: (t) => { const v = onda(t, 5); return { chao: 'cavalete', cx: 0.35, md: 'serra', d: 0.85 + v * 0.3, e: 0.7 }; },
  pregar: bater('martelo', 'martelo', 1.1, 2.3, 1.45, 0.05),
  pregarNoChao: (t) => ({ ...bater('martelo', 'martelo', 1.1, 2, 0.8, 0.1)(t), perna: -1.3, y: -0.075, cx: 0.35 }),
  forjar: (t) => ({ ...bater('martelo', 'martelo', 1.25, 2.3, 1.05, 0.12)(t), chao: 'bigorna', me: 'ferro', e: 1.05 }),
  pescar: (t) => { const u = fase(t, 9), lanca = passo(0, 0.04, u) - passo(0.06, 0.09, u), puxa = passo(0.86, 0.9, u) - passo(0.97, 1, u); return { md: 'vara', d: 1.05 + lanca * 1.3 + puxa * 0.8 + onda(t, 1.3) * 0.03, e: 0.9 + puxa * 0.6, ae: -0.3, cx: -puxa * 0.15 }; },
  alimentar: (t) => { const u = fase(t, 1.8), g = passo(0.1, 0.4, u) - passo(0.55, 0.8, u); return { me: 'balde', e: 0.55, d: 0.5 + g * 0.9, ad: 0.1, cx: 0.15 + g * 0.2 }; },
  escovar: (t) => ({ md: 'escova', d: 1.25 + onda(t, 4) * 0.12, ad: onda(t, 4) * 0.45, e: 1.2, cx: 0.2 }),
  ordenhar: (t) => sentado({ banco: true, chao: 'balde', cx: 0.3, d: 1 + onda(t, 6) * 0.22, e: 1 - onda(t, 6) * 0.22 }),
  pastorear: (t) => { const u = fase(t, 11), g = passo(0.8, 0.84, u) - passo(0.93, 0.97, u); return { md: 'cajado', d: 0.75, e: g * 2.6, ae: g * 0.3 }; },
  colher: (t) => { const u = fase(t, 2.4), g = passo(0.05, 0.3, u) - passo(0.55, 0.8, u); return { me: 'cesto', e: 0.95, cx: g * 0.95, d: 0.3 + g * 0.9 + (passo(0.75, 0.85, u) - passo(0.92, 1, u)) * 0.8, ad: -passo(0.75, 0.85, u) * 0.5 }; },
  cacar: (t) => { const u = fase(t, 6), g = passo(0.3, 0.6, u) - passo(0.82, 0.84, u); return { me: 'arco', e: 0.5 + g * 1.05, d: 0.4 + g * 1.05, ad: g * 0.35, cx: 0.22 - g * 0.15, perna: 0, y: -0.02 }; },
  escrever: (t) => sentado({ banco: true, chao: 'mesa', cx: 0.22, md: 'pena', d: 1.12 + onda(t, 9) * 0.05, ad: onda(t, 1.1) * 0.22, e: 1.05 }),
  rezar: (t) => { const g = Math.max(0, onda(t, 0.7)) ** 2; return { perna: -1.3, y: -0.075, d: 1.45, e: 1.45, ad: -0.42, ae: -0.42, cx: 0.12 + g * 0.55 }; },
  conversar: (t, s) => { const u = fase(t + s * 9, 5), fala = u < 0.5 ? 1 : 0; return { d: fala * (0.9 + onda(t, 5) * 0.35), ad: fala * 0.3, e: fala * (0.6 + onda(t, 4, 2) * 0.3), cx: fala ? 0 : onda(t, 3) * 0.07 }; },
  // pilao: a mao sobe e desce, e de vez em quando mexe em roda
  macerar: (t) => { const u = fase(t, 7), mexe = passo(0.6, 0.66, u) - passo(0.94, 1, u), v = Math.abs(onda(t, 5)); return sentado({ banco: true, chao: 'remedios', md: 'pilao', cx: 0.24, d: 1.05 + (1 - mexe) * v * 0.3 + mexe * 0.12, ad: mexe * onda(t, 5) * 0.2, e: 0.95 }); },
  // apanha rente ao chao, de joelhos, cheira e guarda no cesto
  colherErvas: (t) => { const u = fase(t, 4), pega = passo(0.05, 0.25, u) - passo(0.4, 0.55, u), cheira = passo(0.5, 0.6, u) - passo(0.72, 0.8, u); return { perna: -1.3, y: -0.075, me: 'cesto', e: 0.8, cx: pega * 0.55 + cheira * 0.05, d: 0.7 + pega * 0.5 + cheira * 1.2, md: u > 0.3 && u < 0.82 ? 'ramo' : null }; },
  tratar: (t) => ({ md: 'ramo', me: 'caneca', e: 1.25, ae: -0.25, d: 1.35 + onda(t, 6) * 0.1, ad: -0.2 + onda(t, 6, 1.5) * 0.12, cx: 0.18 }),
  // cabeca baixa e maos juntas; quem visita se ajoelha de vez em quando para deixar flores
  luto: (t, s) => ({ d: 0.75, e: 0.75, ad: -0.42, ae: -0.42, cx: 0.24 + onda(t, 0.7, s * 6) * 0.04 }),
  visitarTumulo: (t, s) => { const u = fase(t + s * 5, 15), k = passo(0.55, 0.6, u) - passo(0.9, 0.95, u); return k > 0.5 ? { perna: -1.3, y: -0.075, cx: 0.35 + passo(0.65, 0.7, u) * 0.3 - passo(0.76, 0.82, u) * 0.3, d: 1.1, e: 0.7, ae: -0.4, md: u < 0.77 ? 'ramo' : null } : { ...GESTOS.luto(t, s), md: u < 0.6 ? 'ramo' : null }; },
  descansar: (t) => sentado({ banco: true, d: 0.55, e: 0.55, cx: 0.05 + onda(t, 0.8) * 0.03 }),
  aprender: (t) => sentado({ y: -0.075, d: 1, e: 1, me: 'livro', cx: 0.2 + onda(t, 0.9) * 0.05 }),
  ouvir: (t, s) => sentado({ y: -0.075, d: 0.6, e: 0.6, cx: 0.05 + onda(t, 1.2, s * 6) * 0.06 }),
  dancar: (t, s) => ({ d: 2.4 + onda(t, 6, s) * 0.4, e: 2.4 - onda(t, 6, s) * 0.4, ad: 0.4, ae: 0.4, y: Math.abs(onda(t, 6, s * 6)) * 0.06, gira: onda(t, 1.5, s * 6) * 0.9 }),
  brindar: (t, s) => { const u = fase(t + s * 7, 4), g = passo(0.2, 0.35, u) - passo(0.6, 0.75, u); return { md: 'caneca', d: 1 + g * 1.2, e: 0.2, cx: -g * 0.12 }; },
  varrer: (t) => ({ md: 'vassoura', d: 0.95, e: 0.8, ae: -0.3, ad: onda(t, 3) * 0.3, gira: onda(t, 3) * 0.25, cx: 0.18 }),
  negociar: (t, s) => ({ ...GESTOS.conversar(t, s), me: 'cesto', e: 0.95 }),
  puxarAgua: (t) => { const v = t * 4.5; return { d: 1.5 + Math.sin(v) * 0.55, e: 1.5 - Math.sin(v) * 0.55, cx: 0.15 }; },
  encher: (t) => { const u = fase(t, 3), g = passo(0.1, 0.4, u) - passo(0.6, 0.9, u); return { md: 'balde', d: 0.6 + g * 0.4, cx: g * 0.95, e: 0.2 }; },
  // nos dois abaixo `s` e o papel (0 ou 1) e o relogio e o mesmo para a dupla: um fala ou ataca, o outro responde
  discutir: (t, s) => {
    const u = fase(t + s * 1.7, 3.4), fala = passo(0, 0.06, u) - passo(0.5, 0.56, u), v = onda(t, 11);
    return { d: 0.25 + fala * (1.3 + v * 0.28), ad: 0.75 * (1 - fala), e: 0.25 + fala * (0.7 - v * 0.4), ae: 0.75 - fala * 0.2, cx: fala * 0.2 - (1 - fala) * 0.08, vai: fala * 0.04, y: fala * Math.max(0, v) * 0.02, gira: (1 - fala) * onda(t, 7) * 0.13, grito: fala > 0.5 };
  },
  brigar: (t, s) => {
    const c = fase(t, 6.4) * 2, ataca = (c < 1 ? 0 : 1) === s, u = c % 1, soco = (a) => passo(a, a + 0.05, u) - passo(a + 0.07, a + 0.14, u);
    const j1 = soco(0.14), j2 = soco(0.36), emp = passo(0.62, 0.7, u) - passo(0.78, 0.94, u), pulo = Math.abs(onda(t, 5, s * 2)) * 0.012;
    if (ataca) return { d: 1.05 + j1 * 0.6 + emp * 0.5, e: 1.15 + j2 * 0.55 + emp * 0.4, ad: -0.2, ae: -0.2, cx: 0.1 + (j1 + j2) * 0.08 + emp * 0.22, gira: (j1 - j2) * 0.3, vai: (j1 + j2) * 0.04 + emp * 0.1, y: pulo, u, bate: 'soco', grito: emp > 0.4 };
    return { d: 1.75 - emp * 0.5, e: 1.75 - emp * 0.7, ad: -0.3 + emp * 1.1, ae: -0.3 + emp * 1.1, cx: 0.06 - (j1 + j2) * 0.14 - emp * 0.42, vai: -(j1 + j2) * 0.02 - emp * 0.15, y: pulo * (1 - emp), poeira: u > 0.68 ? (u - 0.68) / 0.32 : 0 };
  },
  // aperto de mao: os dois se aproximam, estendem a mesma mao, sacodem e fazem uma reverencia
  fazer_as_pazes: (t, s) => {
    const u = fase(t, 7), g = passo(0.08, 0.2, u) - passo(0.62, 0.74, u), aperta = passo(0.2, 0.24, u) - passo(0.56, 0.6, u), r = passo(0.76, 0.84, u) - passo(0.9, 0.98, u);
    return { d: 0.15 + g * 1.3 + aperta * onda(t, 9) * 0.14, ad: g * 0.12, e: 0.15 + r * 0.3, ae: 0.1, cx: g * 0.08 + r * 0.45, vai: g * 0.02, gira: (1 - g) * onda(t, 1.4, s * 2) * 0.06 };
  },
  // moleiro: ergue o saco e despeja o grao na moega; depois passa a farinha na peneira
  moer: (t) => { const u = fase(t, 6), g = passo(0.05, 0.25, u) - passo(0.8, 0.95, u), vira = passo(0.3, 0.42, u) - passo(0.72, 0.82, u); return { f: 'sacoCheio', d: 0.8 + g * 0.95 + vira * 0.1, e: 0.8 + g * 0.95 + vira * 0.1, ad: -0.25, ae: -0.25, cx: 0.05 + vira * 0.28 }; },
  peneirar: (t) => ({ f: 'peneira', d: 1.2, e: 1.2, ad: onda(t, 8) * 0.16 - 0.1, ae: -onda(t, 8) * 0.16 - 0.1, cx: 0.1, gira: onda(t, 8) * 0.07 }),
  amassar: (t) => { const u = fase(t, 1.3), g = golpe(u); return { d: 0.85 + g * 0.45, e: 0.95 + (1 - g) * 0.3, ad: -0.22, ae: -0.22, cx: 0.42 - g * 0.24, u, bate: 'massa' }; },
  // a pa entra no forno, espera e sai com o pao
  assar: (t) => { const u = fase(t, 5), g = passo(0.1, 0.25, u) - passo(0.45, 0.62, u); return { md: u > 0.5 ? 'paComPao' : 'pa', d: 1.05 + g * 0.25, e: 0.95 + g * 0.3, ad: -0.1, ae: -0.4, cx: 0.06 + g * 0.2, vai: g * 0.12 - 0.04 }; },
  tecer: (t) => { const u = fase(t, 2.2), v = Math.sin(u * 6.283), b = passo(0.55, 0.64, u) - passo(0.72, 0.85, u); return { d: 1.45 + b * 0.6, e: 1.45 + b * 0.6, ad: v * 0.4, ae: -v * 0.4, cx: 0.08, md: 'lancadeira', u, bate: 'tear' }; },
  fiar: (t) => sentado({ banco: true, md: 'fuso', me: 'roca', d: 1.2 + onda(t, 1.4) * 0.22, e: 1.45, ae: 0.1, cx: 0.06 }),
  tosquiar: (t) => { const u = fase(t, 0.9); return { perna: -1.3, y: -0.075, md: 'tesoura', d: 1 + onda(t, 7) * 0.1, ad: onda(t, 0.9) * 0.4, e: 1.05, ae: -0.15, cx: 0.4, u, bate: 'tesoura' }; },
  // na porta do vizinho: mostra o que trouxe, aponta, acena que sim
  trocar: (t, s) => { const u = fase(t + s * 3, 4.5), g = passo(0.05, 0.2, u) - passo(0.45, 0.6, u), sim = passo(0.65, 0.7, u) - passo(0.9, 0.97, u); return { me: 'cesto', e: 0.85 + g * 0.45, d: 0.2 + sim * 0.9, cx: g * 0.12 + sim * Math.max(0, onda(t, 9)) * 0.16 }; },
  pedir_ajuda: (t) => { const g = Math.max(0, onda(t, 1.3)); return { d: 1 + g * 0.2, e: 1 + g * 0.2, ad: 0.12, ae: 0.12, cx: 0.14 + g * 0.2 }; },
  cuidar_de_vizinho: (t) => ({ me: 'caneca', e: 1.2, ae: -0.15, md: 'colher', d: 1.2 + onda(t, 5) * 0.08, ad: -0.25 + onda(t, 5, 1.5) * 0.1, cx: 0.15 }),
  // chora sentado, o rosto nas maos, os ombros sacudindo; de vez em quando enxuga e respira
  chorar: (t, s) => { const u = fase(t + s * 5, 9), enxuga = passo(0.7, 0.76, u) - passo(0.88, 0.95, u), soluco = Math.max(0, onda(t, 9)) * (onda(t, 1.3) > 0 ? 1 : 0.2); return sentado({ y: -0.075 + soluco * 0.006, d: 2.25 - enxuga * 0.5, e: 2.25 * (1 - enxuga) + 0.5 * enxuga, ad: -0.5, ae: -0.5 * (1 - enxuga), cx: 0.5 - enxuga * 0.25 + soluco * 0.04 }); },
  // nos pares, `s` e o papel e o relogio e o mesmo para os dois
  desabafar: (t) => { const v = onda(t, 4); return { d: 1 + v * 0.3, ad: 0.35 + v * 0.15, e: 0.7 - v * 0.2, ae: 0.25, cx: 0.14 + onda(t, 0.8) * 0.1 }; },
  escutar: (t) => ({ d: 0.55, e: 0.55, ad: -0.35, ae: -0.35, cx: 0.1 + Math.max(0, onda(t, 1.7)) ** 6 * 0.16 }),
  // chega o braco ao ombro de quem sofre e da duas palmadas
  consolar: (t) => { const u = fase(t, 6), g = passo(0.05, 0.2, u) - passo(0.8, 0.95, u); return { d: 0.2 + g * (1.45 + Math.max(0, onda(t, 7)) * 0.18), ad: g * 0.1, e: 0.25, cx: g * 0.16, vai: g * 0.05 }; },
  ser_consolado: (t) => { const u = fase(t, 6), g = passo(0.45, 0.6, u) - passo(0.85, 0.95, u); return { d: 0.9 * (1 - g) + 0.2, e: 0.9 * (1 - g) + 0.2, ad: -0.4, ae: -0.4, cx: 0.4 - g * 0.3 }; },
  // maos atras, toma coragem, da um passo e oferece uma flor
  declarar: (t) => { const u = fase(t, 8), g = passo(0.35, 0.5, u) - passo(0.85, 0.95, u); return { md: 'ramo', d: -0.3 + g * 1.7, e: -0.3 + g * 0.7, cx: g * 0.2, vai: g * 0.04, gira: (1 - g) * onda(t, 2.2) * 0.14 }; },
  ouvir_declaracao: (t) => { const u = fase(t, 8), g = passo(0.55, 0.68, u) - passo(0.88, 0.98, u); return { d: 0.2 + g * 1.5, e: 0.2 + g * 1.5, ad: -g * 0.45, ae: -g * 0.45, cx: g * 0.08, gira: (1 - g) * onda(t, 1.4) * 0.08 }; },
  pedir_perdao: (t) => { const u = fase(t, 7), g = passo(0.15, 0.35, u) - passo(0.75, 0.9, u); return { d: 0.6 + g * 0.6, e: 0.6 + g * 0.6, ad: -0.3, ae: -0.3, cx: 0.15 + g * 0.55 }; },
  ouvir_desculpas: (t) => { const u = fase(t, 7), g = passo(0.6, 0.72, u) - passo(0.9, 0.98, u); return { d: 0.45 + g * 0.8, e: 0.45, ad: -0.4 * (1 - g), ae: -0.4, cx: g * 0.1 }; },
  // de maos dadas, balancando juntos; um se encosta no outro de vez em quando
  namorar: (t, s) => { const v = onda(t, 1.6), k = passo(0.5, 0.65, fase(t, 8)) - passo(0.85, 0.98, fase(t, 8)); return { d: 0.7 + v * 0.22 + k * 0.5, e: 0.3 - v * 0.15 + k * 0.4, ad: 0.1, ae: 0.1, cx: k * 0.14, gira: v * 0.06 * (s ? -1 : 1), vai: k * 0.05, y: Math.max(0, onda(t, 3.2)) * 0.008 }; },
  regar: (t) => { const u = fase(t, 4), g = passo(0.1, 0.25, u) - passo(0.75, 0.9, u); return { md: 'regador', d: 0.7 + g * 0.6, ad: g * onda(t, 2) * 0.35, cx: 0.12 + g * 0.18, e: 0.2 }; },
  colherHorta: (t) => { const u = fase(t, 3), g = passo(0.05, 0.25, u) - passo(0.42, 0.52, u), k = passo(0.6, 0.72, u) - passo(0.85, 0.95, u); return { me: 'cesto', e: 0.95, md: u > 0.42 && u < 0.8 ? 'cenoura' : null, cx: g * 0.95, d: 0.4 + g * 0.9 + k * 0.7, ad: -k * 0.5 }; },
  // milho para as galinhas; de vez em quando se abaixa e junta os ovos
  darMilho: (t) => ({ ...GESTOS.semear(t), cx: 0.12 }),
  juntarOvos: (t) => { const u = fase(t, 3.2), g = passo(0.05, 0.25, u) - passo(0.5, 0.7, u); return { me: 'ovos', e: 1, cx: 0.15 + g * 0.45, d: 0.6 + g * 0.8, ad: -(1 - g) * 0.3 }; },
  pendurar: (t) => { const u = fase(t, 4.2), g = passo(0.2, 0.4, u) - passo(0.7, 0.85, u), b = passo(0, 0.08, u) - passo(0.12, 0.2, u); return { md: u < 0.68 ? 'peixe' : null, d: 0.9 + g * 1.4, e: 0.7 + g * 1.5, ae: -0.1, cx: b * 0.7 - g * 0.05 }; },
  abanar: (t) => ({ md: 'abano', d: 1.05 + onda(t, 8) * 0.28, e: 0.4, cx: 0.4 }),
  // mestre: mostra a peca, explica com a mao livre e aponta como se faz; o aluno olha, tenta e acena que entendeu
  ensinar: (t, s) => { const u = fase(t + s * 5, 7), mostra = passo(0.05, 0.15, u) - passo(0.42, 0.5, u), fala = passo(0.52, 0.6, u) - passo(0.92, 1, u); return { md: 'martelo', d: 0.5 + mostra * (1 + onda(t, 5) * 0.22), ad: -mostra * 0.15, e: 0.3 + mostra * 0.8 + fala * (0.9 + onda(t, 4) * 0.35), ae: fala * 0.35 - mostra * 0.2, cx: mostra * 0.16, gira: fala * onda(t, 1.2) * 0.22 }; },
  aprenderOficio: (t, s) => { const u = fase(t + s * 5, 8), tenta = passo(0.4, 0.48, u) - passo(0.82, 0.9, u), sim = passo(0.9, 0.93, u) - passo(0.98, 1, u); return { md: u > 0.4 && u < 0.88 ? 'martelo' : null, d: 0.35 + tenta * (0.95 + onda(t, 6) * 0.35), e: 0.35 + tenta * 0.7, ae: -tenta * 0.25, ad: -0.1 * (1 - tenta), cx: 0.06 + tenta * 0.2 + sim * 0.14 }; },
  esperarBriga: (t) => ({ d: 0.2, e: 0.2, ad: 0.8, ae: 0.8, cx: -0.04, gira: onda(t, 1.6) * 0.25 }),
  parado: (t, s) => ({ d: onda(t, 1.1, s * 6) * 0.05, e: -onda(t, 1.1, s * 6) * 0.05 }),
};
/** Abaixar para pegar ou largar: `k` de 0 (de pe) a 1 (no chao). */
export const agachar = (k) => ({ cx: k * 1.05, d: 0.9 + k * 0.4, e: 0.9 + k * 0.4, y: -k * 0.02 });

/** Como cada carga e levada. */
export const LEVAR = {
  madeira: { d: 2.75, ad: 0.12, e: 0.2, malha: 'cMadeira' },
  comida: { d: 1.05, e: 1.05, malha: 'cComida' },
  ferro: { d: 1.05, e: 1.05, malha: 'cFerro' },
  pedra: { d: 1.1, e: 1.1, malha: 'cPedra' },
  minerio: { d: 1.05, e: 1.05, malha: 'cMinerio' },
  agua: { d: 0.25, e: 0.25, ad: 1.1, ae: 1.1, malha: 'cAgua' },
  farinha: { d: 1.05, e: 1.05, malha: 'cFarinha' },
  pao: { d: 1.05, e: 1.05, malha: 'cPao' },
  la: { d: 1.1, e: 1.1, malha: 'cLa' },
  peixe: { d: 0.95, ad: 0.18, e: 0.2, malha: 'cPeixe' },
  defumado: { d: 1.05, e: 1.05, malha: 'cDefumado' },
  roupa: { d: 1.05, e: 1.05, malha: 'cRoupa' },
};

// ferramenta que se leva na mao ao ir para o trabalho
export const FERRAMENTA = { lavrar: 'enxada', cortar_lenha: 'machado', pastorear: 'cajado', construir: 'martelo', fabricar: null, pescar: 'vara', coletar: 'cesto', cacar: 'arco', cuidar_animais: 'balde', buscar_agua: 'balde', colher_ervas: 'cesto', tratar: 'cesto', quebrar_pedra: 'picareta', tosquiar: 'tesoura', trocar: 'cesto', cuidar_de_vizinho: 'cesto', buscar_pao: 'cesto', cuidar_da_horta: 'enxada', cuidar_das_galinhas: 'cesto' };

/** Segundos de trabalho antes de levar o que se fez ao deposito. */
export const DURA = { recolher: 2.6, carregar: 2.6, guardar: 2.6, buscar_lenha: 2.6, buscar_comida: 2.6, buscar_agua: 7, cortar_lenha: 26, quebrar_pedra: 26, pescar: 34, cacar: 34, lavrar: 28, coletar: 30, buscar_pao: 2.6, trocar: 8, pedir_ajuda: 8, tosquiar: 20, moer: 30, assar: 30, tecer: 34, defumar: 30, cuidar_da_horta: 24, cuidar_das_galinhas: 24 };

/** Qual gesto combina com a atividade; `x` traz o que ha em volta de quem trabalha. */
export function gestoDe(atividade, x) {
  switch (atividade) {
    case 'lavrar': return x.campo === 'maduro' ? 'ceifar' : x.campo === 'preparo' ? (x.vez % 2 ? 'semear' : 'arar') : x.campo === 'broto' || x.campo === 'verde' ? 'capinar' : 'arar';
    case 'cortar_lenha': return x.caida ? 'rachar' : 'derrubar';
    case 'construir': return x.faseDaObra === 1 ? (x.vez % 2 ? 'serrar' : 'pregarNoChao') : x.vez % 3 === 2 ? 'serrar' : 'pregar';
    case 'cuidar_animais': return x.bicho === 'vacas' ? (x.vez % 2 ? 'escovar' : 'ordenhar') : x.bicho ? (x.vez % 2 ? 'escovar' : 'alimentar') : 'alimentar';
    case 'visitar': return 'conversar';
    case 'festejar': return x.vez % 3 === 2 ? 'brindar' : 'dancar';
    case 'comerciar': return 'negociar';
    case 'em_casa': return x.crianca ? 'parado' : 'varrer';
    case 'fabricar': return x.vez % 3 === 2 ? 'serrar' : 'forjar';
    case 'coletar': return 'colher';
    case 'cuidar_da_horta': return x.horta === 3 ? 'colherHorta' : x.horta === 2 ? (x.vez % 2 ? 'regar' : 'capinar') : x.horta === 1 ? 'regar' : 'arar';
    case 'cuidar_das_galinhas': return x.lado ? 'juntarOvos' : 'darMilho';
    case 'defumar': return x.lado ? 'abanar' : 'pendurar';
    case 'moer': return x.lado ? 'peneirar' : 'moer';
    case 'assar': return x.lado ? 'amassar' : 'assar';
    case 'tecer': return x.lado ? 'fiar' : 'tecer';
    case 'aprender_oficio': return 'aprenderOficio';
    case 'enterrar': return 'luto';
    case 'visitar_tumulo': return 'visitarTumulo';
    case 'quebrar_pedra': return 'minerar';
    case 'colher_ervas': return 'colherErvas';
    case 'preparar_remedios': return 'macerar';
    case 'ouvir_historias': return 'ouvir';
    case 'buscar_agua': return x.poco ? 'puxarAgua' : 'encher';
    default: return GESTOS[atividade] ? atividade : 'parado';
  }
}

const LEVA = { madeira: 'madeira', comida: 'comida', ferro: 'ferro', agua: 'água', pedra: 'pedra', minerio: 'minério de ferro', farinha: 'farinha', pao: 'pão', la: 'lã', roupa: 'roupas de lã', peixe: 'peixe', defumado: 'comida defumada' };
const BICHO = { vacas: 'das vacas', ovelhas: 'das ovelhas' };
/** A mesma coisa em palavras, para a janela da pessoa. */
export const DIZER = {
  arar: 'preparando a terra', semear: 'semeando', capinar: 'limpando a plantação', ceifar: 'colhendo', derrubar: 'derrubando uma árvore', rachar: 'cortando o tronco em toras',
  pregar: 'pregando as tábuas da obra', pregarNoChao: 'montando a base da obra', serrar: 'serrando tábuas', forjar: 'forjando na bigorna', ordenhar: 'ordenhando uma vaca', escovar: (x) => `escovando o pelo ${BICHO[x.bicho] || 'dos animais'}`,
  alimentar: (x) => `dando de comer ${x.bicho === 'vacas' ? 'às vacas' : x.bicho === 'ovelhas' ? 'às ovelhas' : 'aos animais'}`, puxarAgua: 'puxando água do poço', encher: 'enchendo os baldes no rio', varrer: 'varrendo a frente de casa',
  escrever: 'escrevendo a crônica', colher: 'colhendo frutos e raízes na mata', dancar: 'dançando na festa', brindar: 'brindando na festa', negociar: 'negociando com o mercador', aprender: 'estudando', ensinar: 'ensinando o ofício', aprenderOficio: 'aprendendo o ofício', ouvir: 'ouvindo histórias', conversar: 'conversando',
  minerar: (x) => (x.jazida === 'ferro' ? 'tirando minério de ferro do brejo' : 'quebrando pedra na pedreira'), macerar: 'preparando remédios no pilão', colherErvas: (x) => `colhendo ${x.erva || 'ervas'}`,
  regar: 'regando a horta', colherHorta: 'colhendo verduras da horta', darMilho: 'dando milho às galinhas', juntarOvos: 'juntando os ovos', pendurar: 'pendurando peixe para defumar', abanar: 'cuidando do fogo do defumadouro',
  moer: 'despejando o grão na moega', peneirar: 'peneirando a farinha', amassar: 'amassando o pão', assar: 'assando pão no forno', tecer: 'tecendo no tear', fiar: 'fiando a lã no fuso', tosquiar: 'tosquiando uma ovelha',
};
export const nomeDaCarga = (c) => LEVA[c] || c;
