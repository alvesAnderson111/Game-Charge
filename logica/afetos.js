// O que se faz com o que se sente. Os fatos da vida viram sentimentos; cada manhã eles
// pesam nas escolhas; e alguns viram gestos: chorar sozinho, desabafar com quem se
// confia, consolar quem sofre, declarar um amor, pedir perdão, passear de mãos dadas.
import { chance, escolher, inteiro, sortear } from './aleatorio.js';
import { fazerAsPazes, rixaAberta } from './brigas.js';
import { lembrarDoTumulo } from './cemiterio.js';
import { DIAS_POR_ANO } from './configuracao.js';
import { buscarConstrucao, buscarPessoa, nomeCompleto, registrar } from './estado.js';
import { lembrar, mudarLaco, sentimento } from './mente.js';
import { podeAndar, porta } from './passagem.js';
import { parentesco } from './parentesco.js';
import { abrandar, oMaisForte, passarSentimentos, percebe, quanto, sentir, SENTIMENTOS } from './sentimentos.js';
import { diferenca, peso } from './tracos.js';

const DIAS_DO_ATO = 6; // quanto a cena fica à vista
const DIAS_ATE_OUTRO = 30;
const ANOS_DE_ANIVERSARIO = 15;
const MAXIMO_DATAS = 6;

const g = (p, feminino, masculino) => (p.sexo === 'F' ? feminino : masculino);
const vivo = (mundo, id) => { const p = buscarPessoa(mundo, id); return p?.vivo ? p : null; };
const solteiro = (p) => p.conjugeId == null && p.idade >= 15 && p.idade <= 50;
const proximos = (mundo, a, b) => parentesco(a, b, (id) => buscarPessoa(mundo, id)) >= mundo.configuracao.populacao.parentescoSemFilhos;

// --- Os fatos da vida ----------------------------------------------------

/** Alguém morreu ou partiu. `lado`: o que era de `p` ('filho', 'par', 'pai', 'irmao', 'amigo'). */
export function perdeu(mundo, p, falecido, lado, partiu) {
  const rancor = sentimento(p, falecido);
  const rixa = mundo.rixas.some((r) => r.estado === 'aberta' && [r.a, r.b].includes(p.id) && [r.a, r.b].includes(falecido.id));
  const [dor, saudade] = { filho: [80, 70], par: [75, 70], pai: [50, 50], irmao: [40, 40], amigo: [35, 40] }[lado];
  const fez = partiu ? `viu ${falecido.nome} ir embora` : `perdeu ${falecido.nome}`;
  const corte = partiu ? 0.5 : 1;
  sentir(mundo, p, 'tristeza', dor * corte * (rancor < -20 ? 0.4 : 1), { alvoId: falecido.id, causa: fez });
  sentir(mundo, p, 'saudade', saudade * (partiu ? 0.8 : 1), { alvoId: falecido.id, causa: fez });
  if (!partiu && (rixa || rancor <= -20)) {
    sentir(mundo, p, 'culpa', 55, { alvoId: falecido.id, causa: `não fez as pazes com ${falecido.nome} a tempo` });
    sentir(mundo, p, 'alivio', 25, { alvoId: falecido.id, causa: `já não precisa cruzar com ${falecido.nome}` });
  }
  if (!partiu && lado !== 'amigo') {
    p.datas.push({ dia: mundo.dia, ano: mundo.ano, alvoId: falecido.id, nome: falecido.nome });
    if (p.datas.length > MAXIMO_DATAS) p.datas.shift();
  }
}

/** Para quem não era da casa: o que se sentia por quem se foi não tem mais para onde ir. */
export function foiSe(mundo, falecido) {
  for (const p of mundo.pessoas) {
    if (p.ato?.comId === falecido.id) p.ato = null;
    if (!p.sentimentos.some((s) => s.alvoId === falecido.id)) continue;
    const amava = quanto(p, 'amor', falecido.id);
    p.sentimentos = p.sentimentos.filter((s) => s.alvoId !== falecido.id || !['amor', 'raiva', 'ciume', 'inveja', 'medo', 'esperanca'].includes(s.tipo));
    if (amava >= 25 && !quanto(p, 'saudade', falecido.id)) sentir(mundo, p, 'tristeza', amava * 0.8, { alvoId: falecido.id, causa: `perdeu ${falecido.nome} sem ter dito o que sentia` });
  }
}

/** Uma briga, do tamanho 1 (discussão) a 3 (luta). */
export function brigou(mundo, a, b, grau, { ciume = false, venceu = null } = {}) {
  for (const [p, q] of [[a, b], [b, a]]) {
    sentir(mundo, p, 'raiva', 18 * grau, { alvoId: q.id, causa: `brigou com ${q.nome}` });
    if (ciume) sentir(mundo, p, 'ciume', 45, { alvoId: q.id, causa: `disputa com ${q.nome} a mesma pessoa` });
    if (venceu && p !== venceu) {
      sentir(mundo, p, 'vergonha', 45, { alvoId: q.id, causa: `apanhou de ${q.nome} diante dos vizinhos` });
      sentir(mundo, p, 'medo', 25, { alvoId: q.id, causa: `foi ao chão na luta com ${q.nome}` });
    } else if (grau >= 2 && p.tracos.empatia > 60) {
      sentir(mundo, p, 'culpa', 28, { alvoId: q.id, causa: `disse a ${q.nome} o que não devia` });
    }
  }
}

export function reconciliou(mundo, a, b) {
  for (const [p, q] of [[a, b], [b, a]]) {
    abrandar(p, 'raiva', 0.8, q.id);
    abrandar(p, 'ciume', 0.7, q.id);
    abrandar(p, 'culpa', 0.85, q.id);
    sentir(mundo, p, 'alivio', 40, { alvoId: q.id, causa: `fez as pazes com ${q.nome}` });
  }
}

export function nasceuFilho(mundo, bebe, mae, pai) {
  for (const p of [mae, pai]) {
    sentir(mundo, p, 'alegria', 70, { alvoId: bebe.id, causa: `viu nascer ${bebe.nome}` });
    sentir(mundo, p, 'amor', 55, { alvoId: bebe.id, causa: `${bebe.nome} é ${g(bebe, 'sua filha', 'seu filho')}` });
    abrandar(p, 'tristeza', 0.3);
  }
}

export function casouCom(mundo, mulher, homem) {
  for (const [p, q] of [[mulher, homem], [homem, mulher]]) {
    sentir(mundo, p, 'alegria', 65, { alvoId: q.id, causa: `casou-se com ${q.nome}` });
    sentir(mundo, p, 'amor', 45, { alvoId: q.id, causa: `casou-se com ${q.nome}` });
    p.sentimentos = p.sentimentos.filter((s) => s.tipo !== 'amor' || s.alvoId === q.id || !solteiroOuFoi(mundo, p, s.alvoId));
  }
  // Quem gostava em silêncio de um dos dois sente agora.
  for (const p of mundo.pessoas) {
    if (p === mulher || p === homem) continue;
    for (const [q, outro] of [[mulher, homem], [homem, mulher]]) {
      if (p.conjugeId != null || quanto(p, 'amor', q.id) < 25 || parentesDiretos(p, q)) continue;
      abrandar(p, 'amor', 0.5, q.id);
      sentir(mundo, p, 'tristeza', 45, { alvoId: q.id, causa: `viu ${q.nome} casar com outra pessoa` });
      sentir(mundo, p, 'ciume', 35, { alvoId: outro.id, causa: `${outro.nome} casou com quem queria para si` });
    }
  }
}

const parentesDiretos = (a, b) => [a.paiId, a.maeId].includes(b.id) || [b.paiId, b.maeId].includes(a.id) || (a.maeId != null && a.maeId === b.maeId);
const solteiroOuFoi = (mundo, p, id) => { const q = buscarPessoa(mundo, id); return Boolean(q) && !parentesDiretos(p, q) && q.sexo !== p.sexo; };

export function recebeuAjuda(mundo, quem, dono) {
  sentir(mundo, quem, 'gratidao', 45, { alvoId: dono.id, causa: `${dono.nome} ajudou quando precisou` });
  sentir(mundo, dono, 'alegria', 14, { alvoId: quem.id, causa: `pôde ajudar ${quem.nome}` });
}

export function ouviuNao(mundo, quem, dono, grave) {
  sentir(mundo, quem, 'raiva', grave ? 45 : 24, { alvoId: dono.id, causa: `pediu ajuda a ${dono.nome} e ouviu não` });
  if (grave) sentir(mundo, quem, 'vergonha', 25, { alvoId: dono.id, causa: `teve de pedir a ${dono.nome}, e foi à toa` });
}

export function naoPagou(mundo, deve, credor) {
  sentir(mundo, deve, 'vergonha', 30, { alvoId: credor.id, causa: `não pagou o que deve a ${credor.nome}` });
  sentir(mundo, credor, 'raiva', 28, { alvoId: deve.id, causa: `${deve.nome} não paga o que deve` });
}

export function realizouSonho(mundo, p, texto) {
  sentir(mundo, p, 'orgulho', 75, { causa: `conseguiu ${texto}` });
  sentir(mundo, p, 'alegria', 55, { causa: `conseguiu ${texto}` });
  for (const q of mundo.pessoas) {
    if (q.paiId === p.id || q.maeId === p.id) sentir(mundo, q, 'orgulho', 25, { alvoId: p.id, causa: `viu ${p.nome} conseguir ${texto}` });
    if (p.paiId === q.id || p.maeId === q.id) sentir(mundo, q, 'orgulho', 45, { alvoId: p.id, causa: `viu ${p.nome} conseguir ${texto}` });
    else if (q !== p && q.tracos.ambicao > 75 && sentimento(q, p) < 10 && sentimento(q, p) !== 0) sentir(mundo, q, 'inveja', 25, { alvoId: p.id, causa: `viu ${p.nome} conseguir o que quis` });
  }
}

export function desistiuDoSonho(mundo, p, texto) {
  sentir(mundo, p, 'tristeza', 40, { causa: `desistiu de ${texto}` });
}

/** O que aconteceu hoje com a vila inteira, ou com quem o registro cita. */
function sentirOAcontecido(mundo) {
  const novos = [];
  for (let i = mundo.eventos.length - 1; i >= 0 && mundo.eventos[i].id > mundo.ultimoSentido; i--) novos.push(mundo.eventos[i]);
  if (!novos.length) return;
  mundo.ultimoSentido = mundo.eventos.at(-1).id;
  const todos = (tipo, forca, causa, filtro = () => true) => {
    for (const p of mundo.pessoas) if (filtro(p)) sentir(mundo, p, tipo, forca * (0.7 + ((p.id * 13 + mundo.ano) % 7) / 10), { causa });
  };
  for (const e of novos.reverse()) {
    const [p, q] = e.pessoas.map((id) => vivo(mundo, id));
    switch (e.tipo) {
      case 'lobos': todos('medo', 22, 'os lobos entraram no rebanho'); todos('medo', 30, 'os lobos atacaram os animais que guarda', (x) => x.profissao === 'pastor'); break;
      case 'tempestade': todos('medo', 16, 'uma tempestade deitou as plantações'); break;
      case 'inverno': todos('medo', 20, 'chegou um inverno rigoroso'); break;
      case 'fome': todos('medo', 45, 'as despensas esvaziaram'); break;
      case 'epidemia': todos('medo', 26, 'há doença na vila'); break;
      case 'incendio': todos('medo', 30, 'uma casa pegou fogo'); break;
      case 'colheita':
        if (e.texto.startsWith('Colheita farta')) { todos('alegria', 30, 'a colheita foi farta'); todos('esperanca', 22, 'há comida para o inverno'); }
        else todos('medo', 22, 'a colheita foi fraca');
        break;
      case 'chegada': for (const x of [p, q]) if (x) sentir(mundo, x, 'esperanca', 65, { causa: 'chegou a um lugar novo para recomeçar' }); break;
      case 'cura':
        if (p && q) {
          sentir(mundo, q, 'alivio', 55, { causa: 'sarou' });
          sentir(mundo, q, 'gratidao', 45, { alvoId: p.id, causa: `${p.nome} curou sua doença` });
          sentir(mundo, p, 'orgulho', 16, { causa: `curou ${q.nome}` });
        }
        break;
      case 'aprendizado':
        if (e.dados?.formou && p && q) {
          sentir(mundo, p, 'orgulho', 60, { causa: 'terminou de aprender o ofício' });
          sentir(mundo, p, 'gratidao', 40, { alvoId: q.id, causa: `aprendeu o ofício com ${q.nome}` });
          sentir(mundo, q, 'orgulho', 45, { alvoId: p.id, causa: `formou ${p.nome}` });
        }
        break;
      case 'guilda':
        if (e.dados?.superou && p && q) {
          sentir(mundo, p, 'orgulho', 55, { causa: `já sabe mais do que ${q.nome}` });
          sentir(mundo, q, q.tracos.ambicao > 65 ? 'inveja' : 'orgulho', 35, { alvoId: p.id, causa: `${p.nome}, que aprendeu consigo, passou à frente` });
        }
        break;
    }
  }
}

// --- O dia a dia ---------------------------------------------------------

/** Aniversários de perdas, aflições de casa e a festa. */
function doDia(mundo, p) {
  if (p.ato && mundo.diaTotal >= p.ato.ate) p.ato = null;
  for (const d of p.datas) {
    const anos = mundo.ano - d.ano;
    if (d.dia !== mundo.dia || anos < 1 || anos > ANOS_DE_ANIVERSARIO) continue;
    sentir(mundo, p, 'saudade', 48 / (1 + (anos - 1) * 0.3), { alvoId: d.alvoId, causa: `faz ${anos} ano${anos > 1 ? 's' : ''} que perdeu ${d.nome}` });
    const morto = buscarPessoa(mundo, d.alvoId);
    if (morto && !morto.partiu && chance(mundo, 0.6)) lembrarDoTumulo(mundo, p, morto);
  }
  if (p.atividade === 'festejar' && quanto(p, 'alegria') < 30) sentir(mundo, p, 'alegria', 18, { causa: 'passou a festa entre os seus' });
  if ((mundo.diaTotal + p.id) % 10) return;
  if (p.fome > 0.25 && quanto(p, 'medo') < 40) sentir(mundo, p, 'medo', 22, { causa: 'falta comida em casa' });
  if (p.doenca && quanto(p, 'medo') < 35) sentir(mundo, p, 'medo', 18, { causa: `está com ${p.doenca.nome}` });
}

/** Uma vez por mês: o amor de casa, as paixões novas, a inveja e o que passa de um para outro. */
function doMes(mundo) {
  const porCasa = Map.groupBy(mundo.pessoas, (p) => p.casaId);
  const solteiros = mundo.pessoas.filter((p) => solteiro(p) && !p.isolado);
  for (const p of mundo.pessoas) {
    const par = vivo(mundo, p.conjugeId);
    if (par && sentimento(p, par) >= 0 && chance(mundo, 0.45)) sentir(mundo, p, 'amor', 8 + sentimento(p, par) * 0.12, { alvoId: par.id, causa: `divide a vida com ${par.nome}` });
    if (p.idade >= 18 && chance(mundo, 0.25)) {
      const filhos = porCasa.get(p.casaId).filter((q) => q.idade < 14 && [q.paiId, q.maeId].includes(p.id));
      if (filhos.length) {
        const f = escolher(mundo, filhos);
        sentir(mundo, p, 'amor', 12, { alvoId: f.id, causa: `vê ${f.nome} crescer` });
        const doente = filhos.find((q) => q.doenca);
        if (doente) sentir(mundo, p, 'medo', 40, { alvoId: doente.id, causa: `${doente.nome} está doente` });
      }
    }
    if (solteiro(p) && !p.isolado) apaixonar(mundo, p, solteiros);
    // Quem tem pouco olha a despensa do vizinho.
    if (p.idade >= 16 && p.tracos.ambicao > 70 && chance(mundo, 0.02)) {
      const rico = vivo(mundo, p.lacos.find((l) => l.valor < 0)?.id);
      if (rico && rico.fama > 10) sentir(mundo, p, 'inveja', 30, { alvoId: rico.id, causa: `ouve a vila falar bem de ${rico.nome}` });
    }
    if (p.idade >= 15 && p.humor > 70 && p.sonho.realizadoNoAno == null && chance(mundo, 0.04)) sentir(mundo, p, 'esperanca', 28, { causa: 'acha que este pode ser o ano' });
  }
  contagiar(mundo, porCasa);
}

function apaixonar(mundo, p, solteiros) {
  const atual = p.sentimentos.find((s) => s.tipo === 'amor' && solteiroOuFoi(mundo, p, s.alvoId));
  if (atual) {
    const q = vivo(mundo, atual.alvoId);
    if (q && q.conjugeId == null && chance(mundo, 0.5)) sentir(mundo, p, 'amor', 7, { alvoId: atual.alvoId, causa: `não tira ${q.nome} da cabeça` });
    return;
  }
  if (!chance(mundo, 0.12 * peso(p, 'sociavel', 0.3))) return;
  const limite = p.idade < 18 ? 3 : 12;
  let melhor = null;
  let maior = 20;
  for (const q of solteiros) {
    if (q.sexo === p.sexo || Math.abs(q.idade - p.idade) > limite || parentesDiretos(p, q) || proximos(mundo, p, q)) continue;
    const nota = sentimento(p, q) * 0.4 + (28 - diferenca(p, q)) * 0.6 + q.fama * 0.15 + sortear(mundo) * 36;
    if (nota > maior) [maior, melhor] = [nota, q];
  }
  if (!melhor) return;
  sentir(mundo, p, 'amor', 42, { alvoId: melhor.id, causa: `o coração dispara quando vê ${melhor.nome}` });
  sentir(mundo, p, 'esperanca', 25, { alvoId: melhor.id, causa: `quer ser notad${g(p, 'a', 'o')} por ${melhor.nome}` });
}

/** A alegria, a tristeza e o medo de quem está perto passam um pouco para quem convive. */
function contagiar(mundo, porCasa) {
  const passam = ['alegria', 'tristeza', 'medo'];
  for (const p of mundo.pessoas) {
    if (p.idade < 4) continue;
    const perto = [...porCasa.get(p.casaId), ...p.lacos.filter((l) => l.valor >= 45).map((l) => vivo(mundo, l.id)).filter(Boolean)];
    for (const q of perto) {
      if (q === p) continue;
      const s = oMaisForte(q, (x) => passam.includes(x.tipo) && !x.pego && x.forca >= 50 && x.alvoId !== p.id);
      if (!s || !percebe(p, q, s) || !chance(mundo, 0.25 * peso(p, 'empatia'))) continue;
      sentir(mundo, p, s.tipo, s.forca * 0.28, { alvoId: q.id, causa: `ver ${q.nome} assim mexe consigo`, pego: true });
      break;
    }
  }
}

/** No fim de cada dia da vila. */
export function cuidarDosAfetos(mundo) {
  sentirOAcontecido(mundo);
  for (const p of mundo.pessoas) {
    passarSentimentos(p);
    doDia(mundo, p);
  }
  if (mundo.dia % 30 === 15) doMes(mundo);
}

// --- O que se sente muda o que se escolhe ----------------------------------

/** Parcelas [quanto, por quê] que os sentimentos somam a uma escolha do dia. */
export function pesoDosSentimentos(mundo, p, escolha) {
  if (!p.sentimentos.length) return [];
  const q = (tipo) => quanto(p, tipo);
  const alvo = (tipo) => vivo(mundo, oMaisForte(p, (s) => s.tipo === tipo)?.alvoId)?.nome;
  const parcelas = {
    oficio: [[q('orgulho') * 0.1, 'o orgulho dá força ao braço'], [q('esperanca') * 0.12, 'trabalha com esperança'], [-q('tristeza') * 0.14, 'a tristeza tira a vontade'], [-q('saudade') * 0.04]],
    visitar: [[quanto(p, 'amor') > 30 && !p.conjugeId ? q('amor') * 0.2 : 0, `queria ver ${alvo('amor') ?? 'quem ama'}`], [q('alegria') * 0.12, 'queria repartir a alegria'], [-q('vergonha') * 0.3, 'a vergonha faz evitar os outros'], [q('tristeza') * (p.tracos.sociavel - 50) / 250, p.tracos.sociavel > 50 ? 'não queria ficar só com a tristeza' : 'a tristeza pede distância']],
    passear: [[-q('medo') * 0.28, 'o medo prende perto de casa'], [q('alegria') * 0.1, 'anda leve de alegria'], [q('raiva') * 0.12, 'precisa esfriar a cabeça']],
    rezar: [[q('culpa') * 0.28, 'pede perdão aos deuses'], [q('saudade') * 0.15, 'reza por quem faz falta'], [q('medo') * 0.16, 'pede proteção'], [q('gratidao') * 0.1, 'quer agradecer']],
    descansar: [[q('tristeza') * 0.2, 'a tristeza pesa no corpo']],
    historias: [[q('saudade') * 0.08, 'quer ouvir falar de outros tempos']],
  }[escolha];
  return parcelas?.filter(([n]) => n) ?? [];
}

// --- Os gestos ------------------------------------------------------------

const livre = (mundo, q) => q?.vivo && !q.isolado && !q.doenca && !q.briga && !q.ato && !q.soSente && q.idade >= 5 &&
  !['construir', 'carregar'].includes(q.rotina?.atividade) &&
  !(q.luto && mundo.diaTotal <= q.luto.enterroAte);

/** Põe os dois frente a frente (ou lado a lado) pelos próximos dias. */
function encenar(mundo, p, q, atividade, outra, porque, razao) {
  const casa = buscarConstrucao(mundo, q.casaId);
  let onde = casa ? porta(mundo, casa) : { x: mundo.centro.x + 0.5, y: mundo.centro.y + 0.5 };
  if (atividade === 'namorar' && mundo.caminhos.length) {
    const c = escolher(mundo, mundo.caminhos);
    onde = { x: c.x + 0.5, y: c.y + 0.5 };
  }
  const ate = mundo.diaTotal + DIAS_DO_ATO;
  [[p, q, -0.3, atividade, porque], [q, p, 0.3, outra, razao]].forEach(([a, b, lado, faz, motivo]) => {
    const x = podeAndar(mundo, onde.x + lado, onde.y) ? onde.x + lado : onde.x;
    a.ato = { atividade: faz, comId: b.id, ate, x, y: onde.y, porque: motivo };
  });
}

/** Contar o que se sente: alivia, aproxima, e quem ouve passa a saber. */
function desabafar(mundo, p, q) {
  const s = oMaisForte(p, (x) => SENTIMENTOS[x.tipo].tom < 0 && x.alvoId !== q.id);
  if (!s) return false;
  s.sabem = [...new Set([...s.sabem, q.id])].slice(-6);
  s.forca *= 0.7;
  mudarLaco(p, q, 6);
  mudarLaco(q, p, 4);
  sentir(mundo, p, 'gratidao', 20, { alvoId: q.id, causa: `${q.nome} ouviu o que precisava dizer` });
  encenar(mundo, p, q, 'desabafar', 'escutar', `precisava contar a alguém que ${s.causa}`, `${p.nome} precisava falar`);
  if (s.forca > 45 && chance(mundo, 0.025)) {
    registrar(mundo, 'consolo', `${nomeCompleto(p)} abriu o coração a ${nomeCompleto(q)}.`, { pessoas: [p.id, q.id], dados: { desabafo: true } });
  }
  return true;
}

function consolar(mundo, p, q) {
  const s = oMaisForte(q, (x) => ['tristeza', 'saudade', 'medo', 'vergonha'].includes(x.tipo) && x.forca >= 40 && x.alvoId !== p.id && percebe(p, q, x));
  if (!s) return false;
  const jeito = 0.2 + p.tracos.empatia / 250;
  s.forca *= 1 - jeito;
  s.sabem = [...new Set([...s.sabem, p.id])].slice(-6);
  mudarLaco(q, p, 8);
  mudarLaco(p, q, 4);
  sentir(mundo, q, 'gratidao', 35, { alvoId: p.id, causa: `${p.nome} veio consolar quando precisava` });
  encenar(mundo, p, q, 'consolar', 'ser_consolado', `viu que ${q.nome} não estava bem`, `${p.nome} veio fazer companhia`);
  if (s.forca > 45 && chance(mundo, 0.035)) {
    registrar(mundo, 'consolo', `${nomeCompleto(p)} foi consolar ${nomeCompleto(q)}.`, { pessoas: [p.id, q.id], dados: {} });
  }
  return true;
}

function declarar(mundo, p, q) {
  const volta = quanto(q, 'amor', p.id);
  const gosto = sentimento(q, p) * 0.5 + (28 - diferenca(p, q)) + volta * 0.8 + p.fama * 0.2 + (sortear(mundo) - 0.5) * 30;
  const sim = gosto > 18;
  encenar(mundo, p, q, 'declarar', 'ouvir_declaracao', `juntou coragem para falar com ${q.nome}`, `${p.nome} tinha algo a dizer`);
  abrandar(p, 'esperanca', 1, q.id);
  if (sim) {
    for (const [a, b] of [[p, q], [q, p]]) {
      sentir(mundo, a, 'amor', 40, { alvoId: b.id, causa: `está de namoro com ${b.nome}` });
      sentir(mundo, a, 'alegria', 55, { alvoId: b.id, causa: `descobriu que ${b.nome} sente o mesmo` });
      mudarLaco(a, b, 22);
      lembrar(mundo, a, `Começou um namoro com ${b.nome}.`, 14, { comId: b.id });
    }
  } else {
    abrandar(p, 'amor', 0.4, q.id);
    sentir(mundo, p, 'tristeza', 50, { alvoId: q.id, causa: `ouviu que ${q.nome} não sente o mesmo` });
    sentir(mundo, p, 'vergonha', 28, { alvoId: q.id, causa: `declarou-se a ${q.nome}, e ouviu não` });
    lembrar(mundo, p, `Falei do que sentia a ${q.nome}, e não era correspondido.`.replace('correspondido', g(p, 'correspondida', 'correspondido')), -10, { comId: q.id });
  }
  registrar(mundo, 'namoro', sim
    ? `${nomeCompleto(p)} se declarou a ${nomeCompleto(q)}, e ouviu que era o que ${g(q, 'ela', 'ele')} esperava.`
    : `${nomeCompleto(p)} se declarou a ${nomeCompleto(q)}, que não sente o mesmo.`, { pessoas: [p.id, q.id], dados: { sim } });
}

function pedirPerdao(mundo, p, q) {
  const s = p.sentimentos.find((x) => x.tipo === 'culpa' && x.alvoId === q.id);
  const rixa = rixaAberta(mundo, p.id);
  const comEle = rixa?.com === q ? rixa.rixa : mundo.rixas.find((r) => r.estado === 'aberta' && [r.a, r.b].includes(p.id) && [r.a, r.b].includes(q.id));
  const aceita = chance(mundo, Math.max(0.1, Math.min(0.95, 0.75 * peso(q, 'empatia') - quanto(q, 'raiva', p.id) / 200)));
  if (aceita) {
    if (comEle) fazerAsPazes(mundo, comEle, p, q);
    else { mudarLaco(q, p, 14); reconciliou(mundo, p, q); }
    registrar(mundo, 'perdao', `${nomeCompleto(p)} pediu perdão a ${nomeCompleto(q)}, e foi ${g(p, 'perdoada', 'perdoado')}.`, { pessoas: [p.id, q.id], dados: { sim: true } });
  } else {
    if (s) s.forca *= 0.75;
    sentir(mundo, p, 'tristeza', 25, { alvoId: q.id, causa: `${q.nome} não quis perdoar` });
    registrar(mundo, 'perdao', `${nomeCompleto(p)} pediu perdão a ${nomeCompleto(q)}, que ainda não consegue perdoar.`, { pessoas: [p.id, q.id], dados: { sim: false } });
  }
  p.briga = q.briga = null; // a cena de agora é a do pedido
  encenar(mundo, p, q, 'pedir_perdao', 'ouvir_desculpas', `a culpa não passava`, `${p.nome} veio pedir desculpa`);
}

/** Vale a pena tentar um gesto hoje? Devolve true se começou um. */
function tentarGesto(mundo, p) {
  if (p.idade < 8 || p.soSente || mundo.diaTotal < (p.atoDepois ?? 0) || !p.sentimentos.length) return false;
  const feito = () => { p.atoDepois = mundo.diaTotal + DIAS_ATE_OUTRO; return true; };
  const forte = oMaisForte(p);

  const culpa = oMaisForte(p, (s) => s.tipo === 'culpa' && s.forca >= 22);
  const ofendido = culpa && vivo(mundo, culpa.alvoId);
  if (ofendido && livre(mundo, ofendido) && chance(mundo, 0.035 * peso(p, 'empatia') * peso(p, 'coragem', 0.5))) {
    pedirPerdao(mundo, p, ofendido);
    return feito();
  }

  const paixao = oMaisForte(p, (s) => s.tipo === 'amor' && s.forca >= 36);
  const amado = paixao && vivo(mundo, paixao.alvoId);
  if (amado && solteiro(p) && solteiro(amado) && amado.sexo !== p.sexo && !parentesDiretos(p, amado) && livre(mundo, amado)) {
    if (quanto(amado, 'amor', p.id) >= 36 && sentimento(p, amado) >= 20) {
      if (chance(mundo, 0.04)) { encenar(mundo, p, amado, 'namorar', 'namorar', `quer estar perto de ${amado.nome}`, `quer estar perto de ${p.nome}`); return feito(); }
    } else if (chance(mundo, 0.025 * peso(p, 'coragem', 0.8) * peso(p, 'sociavel'))) {
      declarar(mundo, p, amado);
      return feito();
    }
  }
  if (amado && amado.id === p.conjugeId && livre(mundo, amado) && chance(mundo, 0.005)) {
    encenar(mundo, p, amado, 'namorar', 'namorar', `quis um tempo só com ${amado.nome}`, `quis um tempo só com ${p.nome}`);
    return feito();
  }

  // Ver alguém chegado sofrendo.
  if (p.tracos.empatia >= 45 && quanto(p, 'tristeza') < 50 && chance(mundo, 0.07 * peso(p, 'empatia', 0.9))) {
    const perto = p.lacos.filter((l) => l.valor >= 25).map((l) => vivo(mundo, l.id)).filter((q) => q && livre(mundo, q));
    if (p.conjugeId && livre(mundo, vivo(mundo, p.conjugeId))) perto.push(vivo(mundo, p.conjugeId));
    if (perto.some((q) => consolar(mundo, p, q))) return feito();
  }

  if (!forte || SENTIMENTOS[forte.tipo].tom > 0 || forte.forca < 34) return false;
  if (chance(mundo, 0.045 * peso(p, 'sociavel', 0.8))) {
    const confidentes = [vivo(mundo, p.conjugeId), ...p.lacos.filter((l) => l.valor >= 30).toSorted((a, b) => b.valor - a.valor).map((l) => vivo(mundo, l.id))];
    const q = confidentes.find((x) => x && livre(mundo, x) && x.idade >= 10);
    if (q && desabafar(mundo, p, q)) return feito();
  }
  if (['tristeza', 'saudade', 'vergonha'].includes(forte.tipo) && forte.forca >= 40 && chance(mundo, 0.07)) {
    p.ato = { atividade: 'chorar', comId: null, ate: mundo.diaTotal + DIAS_DO_ATO, x: p.x, y: p.y, porque: forte.causa };
    forte.forca *= 0.85; // chorar também alivia
    return feito();
  }
  return false;
}

/** O gesto de hoje: o que já está em curso ou um novo. */
export function atoDeHoje(mundo, p) {
  if (!p.ato && !tentarGesto(mundo, p)) return null;
  const ato = p.ato;
  if (!ato) return null;
  const outro = ato.comId == null ? null : buscarPessoa(mundo, ato.comId);
  if (mundo.diaTotal >= ato.ate || p.doenca || p.isolado || (ato.comId != null && (!outro?.vivo || outro.isolado))) {
    p.ato = null;
    return null;
  }
  if (ato.comId != null) p.brigaCom = ato.comId; // de quem está em dupla: o desenho põe um de frente para o outro
  return { atividade: ato.atividade, x: ato.x, y: ato.y, porque: ato.porque, ...(ato.comId == null ? {} : { comQuem: ato.comId }) };
}

/** Quem se muda para o mundo de um passado sem sentimentos já traz o que a vida deixou. */
export function sentirOPassado(mundo) {
  mundo.ultimoSentido = mundo.eventos.at(-1)?.id ?? 0;
  const recentes = mundo.mortos.filter((m) => !m.partiu && mundo.diaTotal - m.morte < 4 * DIAS_POR_ANO);
  for (const p of mundo.pessoas) {
    const par = vivo(mundo, p.conjugeId);
    if (par) sentir(mundo, p, 'amor', 40 + Math.max(0, sentimento(p, par)) * 0.4, { alvoId: par.id, causa: `divide a vida com ${par.nome}` });
    const filho = mundo.pessoas.filter((q) => q.idade < 14 && [q.paiId, q.maeId].includes(p.id)).at(-1);
    if (filho) sentir(mundo, p, 'amor', 45, { alvoId: filho.id, causa: `vê ${filho.nome} crescer` });
    for (const m of recentes) {
      const lado = [m.paiId, m.maeId].includes(p.id) ? 'filho' : [p.paiId, p.maeId].includes(m.id) ? 'pai' : p.viuvezDia === m.morte ? 'par' : p.maeId != null && p.maeId === m.maeId ? 'irmao' : null;
      if (!lado) continue;
      const passou = (mundo.diaTotal - m.morte) / DIAS_POR_ANO;
      const causa = `perdeu ${m.nome}`;
      sentir(mundo, p, 'saudade', 65 * 0.7 ** passou, { alvoId: m.id, causa });
      sentir(mundo, p, 'tristeza', 55 * 0.45 ** passou, { alvoId: m.id, causa });
      p.datas.push({ dia: m.morte % DIAS_POR_ANO, ano: Math.floor(m.morte / DIAS_POR_ANO) + 1, alvoId: m.id, nome: m.nome });
      p.datas = p.datas.slice(-MAXIMO_DATAS);
    }
  }
  for (const rixa of mundo.rixas) {
    if (rixa.estado !== 'aberta') continue;
    const [a, b] = [vivo(mundo, rixa.a), vivo(mundo, rixa.b)];
    if (!a || !b) continue;
    for (const [p, q] of [[a, b], [b, a]]) sentir(mundo, p, 'raiva', 16 * rixa.grau + inteiro(mundo, 0, 10), { alvoId: q.id, causa: `ainda está brigad${g(p, 'a', 'o')} com ${q.nome}` });
  }
}
