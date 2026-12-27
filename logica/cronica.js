// Conta no terminal a história de um mundo: node logica/cronica.js [anos] [semente]
import { avancarAnos, criarMundo, criarTerrenoTeste } from './index.js';

const anos = Number(process.argv[2] ?? 100);
const semente = Number(process.argv[3] ?? 1);
const mundo = criarMundo({ terreno: criarTerrenoTeste(semente), semente });
avancarAnos(mundo, anos);

console.log('Marcos');
for (const m of mundo.marcos) console.log(`  Ano ${m.ano}: ${m.texto}`);
console.log('\nPopulação a cada 10 anos');
for (const h of mundo.historico.filter((h) => h.ano % 10 === 0)) {
  console.log(`  Ano ${String(h.ano).padStart(4)}  ${String(h.populacao).padStart(4)} pessoas  ${h.casas} casas  ${h.campos} campos  comida ${h.comida}  madeira ${h.madeira}`);
}
console.log('\nÚltimos acontecimentos');
for (const e of mundo.eventos.slice(-12)) console.log(`  Ano ${e.ano}: ${e.texto}`);
console.log('\nTotais', mundo.estatisticas);
