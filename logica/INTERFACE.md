# Interface da simulação

JavaScript puro em módulos ES, sem dependências, no navegador e no Node (22+).
O visual **só lê** o mundo; quem muda o mundo é a simulação.

## Abrir e fazer o tempo passar

```js
import { abrirMundo, criarRelogio, ficha } from './logica/index.js';

const terreno = await (await fetch('mundo/terreno.json')).json();
const resposta = await fetch('estado/mundo.json', { cache: 'no-cache' });
const mundo = abrirMundo({ terreno, estado: resposta.ok ? await resposta.text() : null });
const relogio = criarRelogio(mundo);

function quadro() {
  const dias = relogio.atualizar();       // vive os dias que faltam até agora (no máximo 90 por chamada)
  // dias > 0: algo pode ter mudado
  desenhar(mundo, relogio.fracaoDoDia()); // 0..1 dentro do dia da cidade
  requestAnimationFrame(quadro);
}
```

`abrirMundo` sem `estado` cria um mundo que nasce naquele instante (aceita também `semente`,
`configuracao` e `inicioReal`). `diasAtrasados(mundo)` diz quanto falta para alcançar o presente,
útil para uma tela de "carregando".

## Por que roda 24/7 sem servidor

O dia de hoje depende só da hora real e da semente. `estado/mundo.json` é um retrato recente; quem abre
a página vive os dias que faltam e chega ao mesmo presente. A tarefa `.github/workflows/mundo-vivo.yml`
renova o retrato algumas vezes por dia, para ninguém ter de recalcular muito. Navegadores diferentes podem
arredondar contas de forma ligeiramente diferente; se isso acontecer, o próximo retrato realinha todos.

## O mundo

| Campo | Conteúdo |
|---|---|
| `ano`, `dia`, `estacao`, `progressoAno` | ano começa em 1; dia 0 a 359; `primavera`, `verao`, `outono`, `inverno`; 0..1 |
| `porte` | `sítio`, `aldeia` (15), `vila` (50), `cidade` (120) |
| `centro` | `{x, y}` da praça |
| `pessoas` | os vivos, ver abaixo |
| `construcoes` | `{id, tipo, x, y, largura, altura, rotacao, estado, progresso, familia, donos}` |
| `campos` | `{id, x, y, largura, altura, estagio}` |
| `caminhos` | `{x, y, uso}`, uso 1 a 3 |
| `madeira` | `Uint8Array`, 0 a 100 por célula, muda com corte e rebrota |
| `recursos` | `{comida, madeira}` do depósito comum; cada casa tem ainda `despensa` e `lenha` |
| `surto` | `null` ou `{nome, desde, casos, mortes}` |
| `rebanho` | `{vacas, ovelhas}` (cabeças; pastam em volta de `pasto`, `{x, y}`) |
| `fome` | 0..1 |
| `festa` | `null` ou `{nome, ate}` |
| `chefe`, `chefes` | `null` ou `{id, nome, desde, votos}`; lista de todos |
| `escriba` | `{titularId, interino, lista}` |
| `livro`, `estante` | volume aberto da crônica; volumes fechados ainda não guardados em arquivo |
| `eventos`, `marcos` | `{id, ano, dia, tipo, texto, pessoas, lugar}`; os 400 últimos; os históricos |
| `historico` | um resumo por ano |

- `x`, `y` são o canto noroeste, em células. Índice de célula = `y * largura + x`.
- `tipo`: `casa`, `armazem`, `celeiro`, `pier`, `oficina`, `igreja` (o templo).
- `estado`: `obra`, `pronta`, `abandonada`. `rotacao`: porta para 0 sul, 1 oeste, 2 norte, 3 leste.
- `estagio`: `preparo`, `broto`, `verde`, `maduro`, `colhido`, `pousio`.

### Pessoas

`id, nome, patronimico, familia, sexo ('F'|'M'), idade, paiId, maeId, conjugeId, casaId, profissao,
atividade, x, y, trabalhoX, trabalhoY, humor, tracos, talento, habilidades, fome, frio, doenca, sonho, lacos, lembrancas, aprendiz`

O nome se mostra com o patronímico (Leif Eriksson); `familia` é o nome da fazenda da linhagem.
`x, y` é a casa. Todo dia a pessoa escolhe `atividade` e o lugar dela, `trabalhoX, trabalhoY`.
`profissao`: `lavrador`, `lenhador`, `construtor`, `pescador`, `pastor`, `artesao`, `coletor`, `escriba`, `sacerdote` ou `null`.
As atividades e seus textos estão em `ATIVIDADES`.

## Pop-up de uma pessoa

`ficha(mundo, id)` serve para vivos e mortos. Devolve `null` se a pessoa foi esquecida (130 anos após a morte).

`id, nome (completo), familia, patronimico, sexo, idade, vivo, partiu, anoNascimento, anoMorte,
morte {ano, dia, causa}, geracao, fundador, chefe, aprendizDeEscriba, resumo, jeito [textos], tracos {0..100},
profissao, talento, habilidades [{oficio, nivel}], atividade, doenca,
necessidades {fome, sono, frio, companhia: 0..100}, despensa {comida, lenha}, humor, sonho {texto, realizadoNoAno}, casa {id, x, y, familia}, conjuge, pais [],
irmaos [], filhos [], amigos [], desafetos [], vinculoComEscriba, lembrancas [{ano, idade, texto}] recentes primeiro,
arvore {ancestrais: {…, pai, mae}, descendentes: {…, filhos}}`

Parentes e amigos vêm como `{id, nome, sexo, vivo, partiu, idade, anoNascimento, anoMorte}`, prontos para abrir outra ficha.

## Mudar o temperamento do mundo

Tudo está em `configuracao.js`. Um mundo salvo guarda a configuração com que nasceu.
