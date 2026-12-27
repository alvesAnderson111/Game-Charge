// Guarda o presente da cidade em disco. É o que a tarefa agendada do GitHub roda:
//   node logica/guardar.js <pasta> [semente]
// Na pasta ficam mundo.json (o presente), volumes.json (índice da crônica)
// linhagem.json (quem o mundo já esqueceu, para a árvore das famílias)
// e um arquivo por livro que o escriba já fechou.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirMundo, carregar, salvar, sincronizar } from './index.js';

const pasta = process.argv[2];
if (!pasta) throw new Error('Uso: node logica/guardar.js <pasta> [semente]');
const semente = Number(process.argv[3] ?? 1); // só vale quando o mundo ainda não nasceu
mkdirSync(pasta, { recursive: true });

const caminho = (nome) => join(pasta, nome);
const ler = (nome) => (existsSync(caminho(nome)) ? readFileSync(caminho(nome), 'utf8') : null);
// Escreve ao lado e troca: uma queda no meio nunca deixa meio arquivo.
const gravar = (nome, texto) => {
  writeFileSync(caminho(`${nome}.novo`), texto);
  renameSync(caminho(`${nome}.novo`), caminho(nome));
};

const terreno = JSON.parse(readFileSync(new URL('../mundo/terreno.json', import.meta.url), 'utf8'));
// Se o arquivo existir mas não abrir, isto falha e nada é sobrescrito.
const mundo = abrirMundo({ terreno, estado: ler('mundo.json'), semente });
const dias = sincronizar(mundo);

const volumes = JSON.parse(ler('volumes.json') ?? '[]');
for (const livro of mundo.estante) {
  const arquivo = `volume-${String(livro.volume).padStart(4, '0')}.json`;
  gravar(arquivo, JSON.stringify(livro));
  volumes.push({ volume: livro.volume, deAno: livro.deAno, ateAno: livro.ateAno, arquivo });
}
mundo.estante = [];
if (mundo.esquecidos.length || !ler('linhagem.json')) {
  gravar('linhagem.json', JSON.stringify([...JSON.parse(ler('linhagem.json') ?? '[]'), ...mundo.esquecidos]));
  mundo.esquecidos = [];
}
gravar('volumes.json', JSON.stringify(volumes));

const texto = salvar(mundo);
carregar(texto, terreno); // confere antes de trocar o arquivo bom
gravar('mundo.json', texto);
console.log(`Ano ${mundo.ano}, dia ${mundo.dia}: ${mundo.pessoas.length} moradores. Viveu ${dias} dias desde a última vez.`);
