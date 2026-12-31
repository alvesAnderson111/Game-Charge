// Resume uma construcao para a janela: quem mora ou trabalha ali e como ela esta.
import { racao, consumoDiario } from '../logica/despensa.js';
import { horaDaVila, turnoDeObra } from '../logica/turno.js';

const LUGARES = {
  armazem: { nome: 'Armazém', texto: 'Guarda a comida que as famílias entregam para a vila.', oficio: null },
  celeiro: { nome: 'Celeiro', texto: 'Guarda a colheita dos campos e aumenta o estoque da vila.', oficio: 'lavrador' },
  oficina: { nome: 'Oficina', texto: 'Onde os artesãos fazem ferramentas e utensílios.', oficio: 'artesao' },
  igreja: { nome: 'Templo', texto: 'Lugar de oração e das festas da vila.', oficio: 'sacerdote' },
  ponte: { nome: 'Ponte', texto: 'Liga as duas margens a pé.', oficio: null },
  pier: { nome: 'Píer', texto: 'De onde saem os barcos de pesca.', oficio: 'pescador' },
  poco: { nome: 'Poço', texto: 'Água limpa perto de casa, sem precisar descer até o rio.', oficio: null },
  curral: { nome: 'Curral', texto: 'Onde o rebanho é alimentado e fica protegido no inverno.', oficio: 'pastor' },
  cemiterio: { nome: 'Cemitério', texto: 'Onde a vila enterra e lembra os seus mortos.', oficio: null },
  sauna: { nome: 'Sauna', texto: 'Casa de banho a vapor, como nas aldeias do norte.', oficio: null },
  moinho: { nome: 'Moinho', texto: 'O rio gira a roda, e a roda gira a pedra que faz do grão farinha.', oficio: 'moleiro' },
  forno: { nome: 'Forno', texto: 'Onde a farinha vira pão para a vila.', oficio: 'padeiro' },
  defumadouro: { nome: 'Defumadouro', texto: 'A fumaça seca o peixe e a carne, que assim duram até o inverno acabar.', oficio: null },
  tecelagem: { nome: 'Tecelagem', texto: 'A lã das ovelhas vira fio no fuso e pano no tear.', oficio: 'tecelao' },
  guilda: { nome: 'Guilda de Mestres', texto: 'Onde os mestres ensinam o seu ofício a quem quer aprender.', oficio: null },
  salao: { nome: 'Salão', texto: 'A casa comprida onde a vila se reúne, ouve histórias e festeja.', oficio: null },
};
const dias = (n) => { const d = Math.round(n); return d < 1 ? 'menos de um dia' : d === 1 ? '1 dia' : `${d} dias`; };
const nivel = (v, baixo, bom) => (v < baixo ? 'pouca' : v < bom ? 'razoável' : 'bastante');

function estatuaDe(mundo, b) {
  const p = mundo.mortos.find((x) => x.id === b.fundadorId) ?? mundo.pessoas.find((x) => x.id === b.fundadorId);
  const nasceu = p && Math.floor(p.nascimento / 360) + 1, morreu = p?.morte != null && Math.floor(p.morte / 360) + 1;
  const viveu = morreu ? ` Viveu até o ano ${morreu}${nasceu > 0 ? '' : ', e já era gente feita quando a vila começou'}.` : '';
  return { nome: `Estátua de ${b.fundadorNome}`, texto: `Em pedra, ${p?.sexo === 'F' ? 'uma das duas mulheres' : 'um dos dois homens'} que começaram a vila.${viveu}`, quem: p ? p.id : null };
}

export function dadosDaCasa(mundo, id) {
  const b = mundo.construcoes.find((c) => c.id === id); if (!b) return null;
  const casa = b.tipo === 'casa', lugar = b.tipo === 'estatua' ? estatuaDe(mundo, b) : LUGARES[b.tipo] || { nome: 'Construção' };
  const gente = casa ? mundo.pessoas.filter((p) => p.casaId === id).sort((p, q) => q.idade - p.idade) : [];
  const idades = Math.max(0, mundo.ano - (b.anoConstrucao ?? mundo.ano));
  const estado = b.estado === 'obra' ? `Em construção: ${['tábuas e estacas', 'vigas e porta', 'quase de pé'][(b.fase || Math.min(3, 1 + Math.floor(b.progresso * 3))) - 1]} (${Math.floor(b.progresso * 100)}%)` : b.estado === 'abandonada' ? 'Abandonada'
    : `De pé desde o ano ${b.anoConstrucao}${idades ? `, há ${idades} ${idades === 1 ? 'ano' : 'anos'}` : ''}`;
  const d = { tipo: b.tipo, id, estado, gente: gente.map((p) => p.id), despensa: [], abandonada: b.estado === 'abandonada' };
  if (casa) {
    d.nome = b.familia ? `Casa da família ${b.familia}` : 'Casa vazia';
    d.tituloGente = gente.length ? `Moradores (${gente.length})` : null;
    if (b.estado === 'pronta') {
      if (!gente.length) d.texto = 'Ninguém mora aqui agora.';
      const come = gente.reduce((s, p) => s + racao(p.idade), 0);
      if (come && b.despensa != null) d.despensa.push(`Comida para ${dias(b.despensa / come)}`);
      if (b.lenha != null) d.despensa.push(`Lenha: ${nivel(b.lenha, 2, 7)}`);
      if (b.agua != null) d.despensa.push(`Água: ${nivel(b.agua, 2, 6)}`);
      if (b.horta) d.despensa.push(`Horta: ${['terra preparada', 'brotando', 'crescendo', 'pronta para colher'][b.horta.fase | 0]}`);
      if (b.galinhas >= 1) d.despensa.push(`Galinhas: ${Math.floor(b.galinhas)}`);
    } else if (b.estado === 'abandonada') d.texto = b.familia ? `Foi da família ${b.familia}. Outra família ainda pode ocupá-la.` : 'Está vazia. Outra família ainda pode ocupá-la.';
  } else {
    d.nome = b.ampliaId != null && b.estado === 'obra' ? `Ampliação do ${lugar.nome.toLowerCase()}` : lugar.nome; d.texto = b.estado === 'pronta' ? lugar.texto : null;
    if (lugar.oficio) d.gente = mundo.pessoas.filter((p) => p.profissao === lugar.oficio).sort((p, q) => q.idade - p.idade).map((p) => p.id);
    if (lugar.quem != null) d.gente = [lugar.quem];
    d.tituloGente = lugar.quem != null ? 'Em memória de' : d.gente.length ? { armazem: '', curral: 'Pastores da vila', celeiro: 'Lavradores da vila', oficina: 'Artesãos da vila', igreja: 'Quem cuida do templo', pier: 'Pescadores da vila', moinho: 'Moleiros da vila', forno: 'Padeiros da vila', tecelagem: 'Tecelões da vila' }[b.tipo] : null;
    if (b.tipo === 'guilda') { d.gente = mundo.pessoas.filter((p) => p.guilda?.titulo).sort((p, q) => q.idade - p.idade).map((p) => p.id); d.tituloGente = d.gente.length ? 'Mestres e instrutores' : null; }
    const consumo = consumoDiario(mundo);
    if (b.tipo === 'curral' && b.estado === 'pronta' && mundo.rebanho?.noCurral) {
      const { vacas = 0, ovelhas = 0 } = mundo.rebanho.noCurral, quantos = mundo.construcoes.filter((c) => c.tipo === 'curral' && c.estado === 'pronta').length;
      const cont = (n, um, mais) => n && `${n} ${n === 1 ? um : mais}`; const l = [cont(Math.round(vacas), 'vaca', 'vacas'), cont(Math.round(ovelhas), 'ovelha', 'ovelhas')].filter(Boolean);
      d.despensa.push(l.length ? `${quantos > 1 ? `Nos ${quantos} currais` : 'Dentro da cerca'}: ${l.join(' e ')}` : 'Vazio por enquanto', `Tamanho: ${b.largura} por ${b.altura} passos`);
    }
    if (b.tipo === 'cemiterio') d.tumulos = (b.tumulos || []).toSorted((p, q) => q.ano - p.ano || q.id - p.id);
    if (b.guarda && b.estado === 'pronta') {
      if (consumo) d.despensa.push(`Guarda aqui comida para ${dias((b.guarda.comida || 0) / consumo)} da vila`);
      if (b.guarda.madeira >= 1) d.despensa.push(`Madeira: ${Math.round(b.guarda.madeira)} m³`);
    }
    if ((b.tipo === 'armazem' || b.tipo === 'celeiro') && b.estado === 'pronta' && consumo) d.despensa.push(`Estoque comum da vila: comida para ${dias(mundo.recursos.comida / consumo)}`);
  }
  if (b.estado === 'obra') {
    const nela = mundo.pessoas.filter((p) => p.obraId === id && ['construir', 'carregar'].includes(p.atividade)), hora = horaDaVila(mundo);
    d.gente = nela.map((p) => p.id); d.tituloGente = nela.length ? 'Trabalhando na obra' : null;
    if (!nela.length) d.texto = mundo.festa ? 'Parada por causa da festa.' : turnoDeObra(mundo) ? 'Parada: ninguém pôde vir trabalhar agora.' : `Parada até ${hora < 12 ? 'o dia começar' : 'amanhã de manhã'}.`;
  }
  if (b.tipo === 'oficina' && b.estado === 'pronta') {
    const { ferro, ferramentas } = mundo.recursos;
    if (ferramentas != null) d.despensa.push(`Ferramentas prontas: ${Math.floor(typeof ferramentas === 'number' ? ferramentas : Object.values(ferramentas).reduce((s, v) => s + v, 0))}`);
    if (ferro != null) d.despensa.push(`Ferro: ${Math.floor(ferro)}`);
  }
  const R = mundo.recursos, conta = { moinho: [['Farinha', R.farinha]], forno: [['Farinha', R.farinha], ['Pão', R.pao]], tecelagem: [['Lã', R.la], ['Roupas prontas', R.roupas]], defumadouro: [['Rações defumadas', R.defumado]] }[b.tipo];
  if (conta && b.estado === 'pronta') for (const [nome, v] of conta) if (v != null) d.despensa.push(`${nome}: ${Math.floor(v)}`);
  // o que aconteceu neste lugar
  const vistos = new Set();
  d.historia = [...mundo.marcos, ...mundo.eventos].filter((e) => e.lugar && e.lugar.x === b.x && e.lugar.y === b.y && !vistos.has(e.id) && vistos.add(e.id))
    .sort((p, q) => q.ano - p.ano || q.dia - p.dia).slice(0, 8);
  return d;
}
