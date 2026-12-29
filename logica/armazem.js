// Onde cada coisa está guardada. A soma dos lugares é sempre igual a mundo.recursos:
// o que chega vai para um lugar, o que sai deixa de estar lá, e nada some no caminho.
import { casasProntas, prontas } from './estado.js';
import { porta } from './passagem.js';

export const MADEIRA_NO_PATIO = 120; // m³; acima disso a pilha transborda e a vila quer um armazém
const CABE = { armazem: { madeira: 400, comida: 9000 }, celeiro: { madeira: 0, comida: 6000 } };
const COISAS = ['madeira', 'comida'];

export const guardaVazia = () => ({ madeira: 0, comida: 0, pedra: 0 });
export const comidaNoPatio = (mundo) => 1800 + casasProntas(mundo).length * 150;

/** Armazéns e celeiros prontos. */
export const cobertos = (mundo) => [...prontas(mundo, 'armazem'), ...prontas(mundo, 'celeiro')];

export const capacidadeComum = (mundo) =>
  cobertos(mundo).reduce((soma, c) => soma + CABE[c.tipo].comida, comidaNoPatio(mundo));

const espaco = (lugar, coisa) => CABE[lugar.tipo][coisa] - lugar.guarda[coisa];

/** Onde se guarda o que chega hoje: debaixo de telhado, se couber; senão, no pátio. */
export const destino = (mundo, coisa) => cobertos(mundo).find((c) => espaco(c, coisa) >= 1) ?? mundo.patio;

/** De onde se tira: primeiro o que está ao relento. */
export function origem(mundo, coisa) {
  const lugares = [mundo.patio, ...cobertos(mundo)];
  return lugares.find((l) => l.guarda[coisa] >= 4) ?? lugares.reduce((a, b) => (b.guarda[coisa] > a.guarda[coisa] ? b : a));
}

/** Há madeira para o inverno de todas as casas e para a próxima obra: o machado pode esperar. */
export const madeiraSobrando = (mundo) => mundo.recursos.madeira >= 60 + casasProntas(mundo).length * 12;

/** O ponto aonde se chega para guardar ou buscar. */
export const acesso = (mundo, lugar) =>
  (lugar === mundo.patio ? { x: lugar.x + 0.5, y: lugar.y + 1.5 } : porta(mundo, lugar));

/** No fim do dia, cada lugar fica com o que de fato entrou e saiu dele. */
export function acertarGuarda(mundo) {
  mundo.patio.guarda.pedra = mundo.recursos.pedra; // chuva não estraga pedra: fica sempre ao relento
  for (const coisa of COISAS) {
    const lugares = [mundo.patio, ...cobertos(mundo)];
    let falta = mundo.recursos[coisa] - lugares.reduce((soma, l) => soma + l.guarda[coisa], 0);
    for (const lugar of cobertos(mundo)) {
      if (falta <= 0) break;
      const entra = Math.min(falta, Math.max(0, espaco(lugar, coisa)));
      lugar.guarda[coisa] += entra;
      falta -= entra;
    }
    if (falta > 0) mundo.patio.guarda[coisa] += falta;
    for (const lugar of lugares) {
      if (falta >= 0) break;
      const sai = Math.min(-falta, lugar.guarda[coisa]);
      lugar.guarda[coisa] -= sai;
      falta += sai;
    }
  }
}

const LEVA = { madeira: 4, comida: 200 }; // por pessoa, por dia
const FICA_NO_PATIO = { madeira: 30, comida: 0 }; // sempre um pouco à mão

/** O que ainda está ao relento e já cabe debaixo de telhado: { coisa, para } ou null. */
export function porGuardar(mundo) {
  for (const coisa of ['comida', 'madeira']) {
    if (mundo.patio.guarda[coisa] - FICA_NO_PATIO[coisa] < LEVA[coisa]) continue;
    const para = cobertos(mundo).find((c) => espaco(c, coisa) >= LEVA[coisa]);
    if (para) return { coisa, para };
  }
  return null;
}

export function passarParaDentro(mundo, para, coisa, esforco) {
  const { patio } = mundo;
  const leva = Math.max(0, Math.min(LEVA[coisa] * esforco, patio.guarda[coisa], espaco(para, coisa)));
  patio.guarda[coisa] -= leva;
  para.guarda[coisa] += leva;
}
