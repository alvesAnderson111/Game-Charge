// Os sentimentos postos em palavras: a lista da ficha e o pensamento de cada um.
// Nada aqui sorteia: abrir uma janela nunca muda o mundo.
import { buscarPessoa, nomeCompleto } from './estado.js';
import { aparece, percebe, SENTIMENTOS } from './sentimentos.js';

const g = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);

export function sentimentosNaFicha(mundo, p) {
  return p.sentimentos.toSorted((a, b) => b.forca - a.forca).map((s) => {
    const alvo = buscarPessoa(mundo, s.alvoId);
    const sabem = mundo.pessoas.filter((q) => percebe(q, p, s));
    const todos = aparece(p, s);
    return {
      tipo: s.tipo, nome: SENTIMENTOS[s.tipo].nome, bom: SENTIMENTOS[s.tipo].tom > 0, forca: Math.round(s.forca), causa: s.causa,
      alvo: alvo ? { id: alvo.id, nome: nomeCompleto(alvo) } : null,
      visivel: todos ? 'a vila percebe' : sabem.length ? `só ${sabem.slice(0, 3).map((q) => q.nome).join(', ')}${sabem.length > 3 ? ' e outros' : ''} percebe${sabem.length > 1 ? 'm' : ''}` : 'guarda para si',
    };
  });
}

// O pensamento, na voz da pessoa: três jeitos de dizer com alguém em mente e um sem.
const FRASES = {
  alegria: [['Hoje nada me tira o sorriso, por causa de {a}.', 'Fico bem só de pensar em {a}.', '{a} me fez ganhar o dia.'], ['Hoje nada me tira o sorriso.', 'Um bom dia, enfim.', 'Dá vontade de cantar.']],
  tristeza: [['Dói quando penso em {a}.', 'Desde aquilo com {a}, tudo anda cinzento.', 'Não digo nada, mas {a} não me sai do peito.'], ['Anda tudo cinzento por dentro.', 'Hoje qualquer coisa me faz chorar.', 'Ninguém precisa saber como estou.']],
  raiva: [['Só de ouvir o nome de {a}, me ferve o sangue.', '{a} vai ter de me ouvir.', 'Engulo calad{o}, mas não esqueço o que houve com {a}.'], ['Que ninguém me peça calma.', 'Ando com o sangue quente.', 'Melhor não falarem comigo hoje.']],
  medo: [['Temo por {a}.', 'Perto de {a} não me sinto segur{o}.', 'Durmo mal pensando em {a}.'], ['Durmo mal. E se piorar?', 'Faço cara firme, mas tenho medo.', 'Qualquer barulho me acorda.']],
  amor: [['Penso em {a} e o peito fica quente.', 'Guardo {a} comigo o dia inteiro.', 'Quem diria que eu ia gostar tanto de {a}?'], ['O peito anda quente.', 'Tenho tanto carinho para dar.', 'Há algo bom crescendo aqui dentro.']],
  ciume: [['Não queria sentir isto por causa de {a}.', 'Finjo que não ligo para {a}.', '{a} não me sai da cabeça, e não é por bem.'], ['Não queria sentir este aperto.', 'Finjo que não ligo.', 'Aquilo não me sai da cabeça.']],
  culpa: [['Devia ter feito diferente com {a}.', 'Se pudesse voltar atrás, por {a}...', 'Carrego sozinh{o} o que fiz a {a}.'], ['Devia ter feito diferente.', 'Se pudesse voltar atrás...', 'Há um peso que é só meu.']],
  orgulho: [['Olho para {a} e me encho de orgulho.', 'Quero que todos vejam {a}.', '{a} valeu cada dia.'], ['Por dentro estou enorme.', 'Consegui, e quero que saibam.', 'Valeu cada dia.']],
  saudade: [['Falta-me {a}.', 'Ainda guardo o lugar de {a} à mesa.', 'Às vezes juro que ouço a voz de {a}.'], ['Falta um pedaço de mim.', 'Os dias de antes não voltam.', 'Sinto falta de como era.']],
  gratidao: [['Não vou esquecer o que {a} fez.', 'Devo um bom dia a {a}.', 'Ainda há gente como {a}.'], ['Há muito a agradecer.', 'Ainda há gente boa.', 'Os deuses foram bons comigo.']],
  vergonha: [['Não consigo olhar {a} nos olhos.', 'Tomara que {a} não comente.', 'Quando vejo {a}, quero sumir.'], ['Que vontade de sumir.', 'Não levanto os olhos hoje.', 'Tomara que ninguém comente.']],
  esperanca: [['Quem sabe {a} repare em mim?', 'Sinto que vem coisa boa com {a}.', 'Não digo a ninguém, mas espero por {a}.'], ['Sinto que vem coisa boa.', 'Quem sabe desta vez?', 'Amanhã pode ser melhor.']],
  alivio: [['Respirei, enfim, quanto a {a}.', 'Um peso a menos com {a}.', 'Passou o que me apertava por {a}.'], ['Respirei, enfim.', 'Um peso a menos.', 'Passou.']],
  inveja: [['Por que {a} e não eu?', 'É feio, mas queria o que {a} tem.', 'Não confesso nem sob o martelo de Thor o que sinto de {a}.'], ['Por que não eu?', 'É feio, eu sei, querer o dos outros.', 'Queria a sorte que os outros têm.']],
};

const E_AINDA = { alegria: 'alegria', tristeza: 'tristeza', raiva: 'raiva', medo: 'medo', amor: 'carinho', ciume: 'ciúme', culpa: 'culpa', orgulho: 'orgulho', saudade: 'saudade', gratidao: 'gratidão', vergonha: 'vergonha', esperanca: 'esperança', alivio: 'alívio', inveja: 'inveja' };

/** O pensamento de agora, em primeira pessoa, ou null. */
export function coracao(mundo, p) {
  if (p.idade < 5) return null;
  const [um, dois] = p.sentimentos.toSorted((a, b) => b.forca - a.forca);
  if (!um) return null;
  const alvo = buscarPessoa(mundo, um.alvoId);
  const formas = FRASES[um.tipo][alvo ? 0 : 1];
  let texto = formas[(p.id * 7 + um.desde) % formas.length].replaceAll('{a}', alvo?.nome).replaceAll('{o}', g(p, 'a', 'o'));
  texto = texto[0].toUpperCase() + texto.slice(1);
  if (dois && dois.forca >= 30 && dois.tipo !== um.tipo) {
    const contrario = SENTIMENTOS[dois.tipo].tom !== SENTIMENTOS[um.tipo].tom;
    texto += contrario ? ` E no meio disso há ${E_AINDA[dois.tipo]}.` : ` Há também ${E_AINDA[dois.tipo]}.`;
  }
  return texto;
}
