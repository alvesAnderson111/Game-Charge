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
| `mes`, `diaDoMes` | `março` a `fevereiro`; 1 a 30. O ano começa em 1º de março, com a primavera. `dataDoDia(dia)` dá o texto |
| `clima` | número: 1 = ano normal; menos, frio; mais, fartura |
| `tempo` | `{tipo, forca, ate}`: `sol`, `nublado`, `chuva`, `tempestade`, `neve`, `neblina`; força 0..1; dura de 5 a 14 dias. `passoDoTempo(mundo)` dá a velocidade de quem anda (1 = tempo bom) |
| `umidade` | da terra, 0..1; seca ou encharcada demais, a planta cresce menos |
| `porte` | `sítio`, `aldeia` (15), `vila` (50), `cidade` (120) |
| `centro` | `{x, y}` da praça |
| `pessoas` | os vivos, ver abaixo |
| `construcoes` | `{id, tipo, x, y, largura, altura, rotacao, estado, progresso, fase, entrada, familia, donos}` |
| `patio` | `{x, y, largura, altura, guarda {madeira, comida}}`: chão perto da praça onde se empilha o que não tem telhado; anda-se nele |
| `campos` | `{id, x, y, largura, altura, estagio, fase, crescimento, colheita, feixes}`; `colheita`: rações colhidas este ano; `feixes`: as que ainda estão no chão, até alguém levar |
| `caminhos` | `{x, y, uso}`, uso 1 a 3 |
| `madeira` | `Uint8Array`, 0 a 100 por célula, muda com corte e rebrota |
| `cortes` | célula -> m³ já cortados da árvore ainda de pé; no fim ela cai de uma vez e `madeira[celula]` vira 0 |
| `fauna` | bandos: `{id, especie, x, y, quantidade, filhotes, destino}`; `veado`, `javali`, `lebre`, `lobo`, `urso`. `quantidade` inclui os filhotes |
| `mercador` | `null` ou `{nome, chegada {x, y}, x, y, partida, traz [textos], leva [textos]}`; fica 34 dias, `partida` por mais 14 |
| `recursos` | `{comida, madeira, pedra, minerio, ferro, ferramentas, ferramentasPedra, ervas, sal, sementes, peles}` da vila toda. A pedra fica no pátio (`patio.guarda.pedra`). Comida (rações) e madeira (m³) estão repartidas entre `patio.guarda` e a `guarda` de cada `armazem` e `celeiro` pronto. Cada casa tem ainda `despensa`, `lenha` (0 a uns 15 m³) e `agua` (0 a 10 dias) |
| `surto` | `null` ou `{nome, desde, casos, mortes}` |
| `rebanho` | `{vacas, ovelhas, filhotes, noCurral}` (cabeças, filhotes incluídos). `noCurral {vacas, ovelhas}`: os que ficam dentro dos currais prontos; os outros, em volta de `pasto`, `{x, y}` |
| `ervas` | canteiros `{id, x, y, especie, quantidade 0..1}`; espécies em `ERVAS`; somem no inverno |
| `jazidas` | `{id, x, y, tipo: 'pedra' ou 'ferro', resta, total}`; quando uma acaba, acham outra |
| `plano` | `null` ou `{tipo, nome, motivo, vontade 0..100, falta {madeira, pedra}}`: a próxima obra, enquanto se junta o material |
| `rixas` | `{id, a, b, motivo, grau 1..3, desde, ultima, vezes, estado: 'aberta' ou 'resolvida', fim}` |
| `fome` | 0..1 |
| `festa` | `null` ou `{nome, ate}` |
| `chefe`, `chefes` | `null` ou `{id, nome, desde, votos}`; lista de todos |
| `escriba` | `{titularId, interino, lista}` |
| `livro`, `estante` | volume aberto da crônica; volumes fechados ainda não guardados em arquivo |
| `eventos`, `marcos` | `{id, ano, dia, tipo, texto, pessoas, lugar}`; os 400 últimos; os históricos |
| `historico` | um resumo por ano: `{ano, populacao, casas, campos, comida, madeira, vacas, ovelhas, nascimentos, mortes, casamentos}`; depois de 500 anos, um em cada dez |
| `mensal` | `{ano, dia, populacao, comida, madeira}` dos últimos 120 meses |
| `esquecidos` | linhas da árvore que ainda não foram para `estado/linhagem.json` |

- `x`, `y` são o canto noroeste, em células. Índice de célula = `y * largura + x`.
- `tipo`: `casa`, `armazem`, `celeiro`, `pier`, `oficina`, `igreja` (o templo), `ponte`, `poco` (1x1), `curral`, `cemiterio`, `sauna`, `salao`.
- Curral e cemitério crescem. A ampliação é outra construção do mesmo tipo, em obra, com `ampliaId`; pronta, as duas viram um retângulo só. Rebanho grande demais ganha um curral novo, e o velho é desfeito.
- `cemiterio.tumulos`: `{id da pessoa, nome, ano, x, y}`.
- Campos vão de 4x4 a 10x10 e mudam de tamanho na primavera, com o mesmo `id`.
- `pedraFalta`: blocos do alicerce por chegar; `pedra`: os que já estão no canteiro. A pedra vem antes da madeira.
- `pilhaDaObra(obra)`: m³ de madeira no chão do canteiro; cresce com cada carga e baixa conforme a obra sobe.
- `faltasDaVila(mundo)`: o que a vila precisa construir, do mais urgente ao menos, `{tipo, vontade, motivo, ampliaId, lado}`. A vontade, 0 a 100, nasce do incômodo real; de 50 para cima a vila junta material e constrói.
- `mundo.travessia`: a cada estação a vila mede quem dá volta grande por causa do rio (`logica/travessias.js`); quando muita gente dá, a ponte entra na lista do que falta. Lugares novos também pesam a volta até a praça.
- `ponte` cobre a travessia inteira, de uma célula de terra à outra; `entrada` `{x, y}` é a margem do lado da vila.
- `fase` da construção: 1 tábuas no chão (até 1/3), 2 vigas e portas (até 2/3), 3 em pé. Leva ao menos 60 dias, e a madeira de cada fase chega antes de ela começar.
- A obra só avança no turno, das 7h às 16h30 da hora do desenho (`horaDaVila(mundo)`, `turnoDeObra(mundo)`), sem festa, e com alguém que já teve tempo de chegar ao canteiro (`trabalhandoNaObra(pessoa)`). Quem começa o turno numa obra (`obraId`) fica nela até a tarde. Um dia de luz dura `SEGUNDOS_POR_DIA_DE_LUZ` segundos reais, uns 30 dias do calendário.
- `estado`: `obra`, `pronta`, `abandonada`. `rotacao`: porta para 0 sul, 1 oeste, 2 norte, 3 leste.
- `estagio`: `preparo`, `broto`, `verde`, `maduro`, `colhido`, `pousio`.
- `fase` do campo: 0 terra nua, 1 broto, 2 verde, 3 maduro; `crescimento` 0..1. Cada campo tem o seu ritmo.

### Pessoas

`id, nome, patronimico, familia, sexo ('F'|'M'), idade, paiId, maeId, conjugeId, casaId, profissao,
atividade, x, y, trabalhoX, trabalhoY, humor, tracos, talento, habilidades, fome, frio, doenca, sonho, lacos, lembrancas, aprendiz`

O nome se mostra com o patronímico (Leif Eriksson); `familia` é o nome da fazenda da linhagem.
`x, y` é a casa. Todo dia a pessoa escolhe `atividade` e o lugar dela, `trabalhoX, trabalhoY`.
`profissao`: `lavrador`, `lenhador`, `construtor`, `pescador`, `pastor`, `artesao`, `coletor`, `escriba`, `sacerdote`, `curandeira`, `pedreiro`, `moleiro`, `padeiro`, `tecelao` ou `null`.
`brigaCom`: com quem está discutindo, brigando ou fazendo as pazes hoje, ou `null`. `material`: `'pedra'` ou `'ferro'`, de que é a ferramenta.
As atividades e seus textos estão em `ATIVIDADES`.
`carga` (`'madeira'`, `'comida'`, `'agua'`, `'pedra'`, `'minerio'` ou `null`): o que leva hoje de `trabalhoX, trabalhoY` até `entregaX, entregaY`, o lugar onde fica guardado.
`recado`: o que foi buscar hoje para casa (`buscar_agua`, `buscar_lenha`, `buscar_comida`), ou `null`. `sede`: 0..1.
`ferramenta`: vida de 0 a 100; na ficha vem como `ferramenta {nome, estado}`, com `nova`, `boa`, `gasta` ou `quebrada`.

Atividades da versão 10: `moer`, `assar`, `tecer`, `tosquiar`, `buscar_pao`, `trocar`, `pedir_ajuda`, `cuidar_de_vizinho`.

### Memória, favores e ofícios novos (versão 10)

- `mundo.fatos`: o que marcou a vila (`tema`, `impacto`, `titulo`, `texto`, `pessoas`). `p.historias` diz quem viveu, ouviu ou leu cada um, com a nitidez. `oQueAVilaLembra(mundo)` conta quantos guardam cada história.
- `mundo.feitos`: atos de que se fala, bons ou maus. Deles sai `p.fama`, de -100 a 100, que pesa em casamento, ajuda e na escolha do chefe.
- `mundo.dividas`: `{ deId, paraId, coisas, valor, desde, vence }`. Pagam-se com serviço, comida ou lenha.
- `p.porque`: o motivo do que a pessoa faz hoje. `p.decisoes`: as escolhas que envolveram outra pessoa, com o motivo.
- `recursos.farinha`, `pao`, `la`, `roupas`; `casa.pao`; `p.roupa` de 0 (peles) a 100 (lã nova). Construções `moinho` (com `roda`, o lado do rio, sempre diferente de `rotacao`), `forno` e `tecelagem`.
- Eventos novos: `memoria`, `negativa`, `divida`, `mudanca`.

### Comida, quintais e Guilda de Mestres (versão 11)

- `comidaPorTipo(mundo)`: `[{ tipo, nome, quantidade }]`, da maior para a menor. A soma é sempre `Math.round(comidaTotal(mundo))`. Por dentro é `mundo.mantimentos` (rações guardadas por tipo) mais farinha e pão. `recursos.defumado` é a reserva do defumadouro.
- `mundo.fontes` e `fontesPassadas`: de onde veio a comida deste ano e do anterior. `mundo.rendePorCampo`: o que a vila aprendeu sobre a própria terra. `campo.semDescanso`: anos seguidos plantando; na primavera, perto de um terço da terra fica em `pousio`.
- A reserva que a vila quer ter (`metaDeDias`) e o quanto está longe dela (`folga`) ficam em `fartura.js`. Com pouca folga: mais lavoura e pesca, porção menor (`p.porcao`, 0,7 a 1), mais caça, compra de comida ao mercador, menos filhos e chegadas, e celeiro, armazém, píer e defumadouro na frente das outras obras.
- `casa.horta`: `{ desde, fase 0..3, cuidado 0..1 }`, ou ausente. `casa.galinhas`: 0 a 8, ou ausente. Atividades `cuidar_da_horta`, `cuidar_das_galinhas`, `defumar`. Construções `defumadouro` e `guilda`.
- `mundo.guilda`: `null` ou `{ desde }`. `p.guilda`: `null` ou `{ titulo: 'mestre' | 'instrutor', oficio, desde, alunos: quantos }`; `p.aprendendo`: `{ mestreId, oficio, desde, aulas }`; `p.convite`: `{ ano, resposta, porque }`. Nas aulas, `ensinar` e `aprender_oficio` acontecem no mesmo ponto, e `p.comQuem` é o id do outro.

### O texto do escriba

`pena.js` monta cada registro: um núcleo entre várias formas, às vezes algo do passado das pessoas, às vezes um comentário no jeito de quem escreve. `escriba.usadas` guarda as formas recentes, que ficam de fora por um tempo. O `texto` do evento continua simples, porque a memória o lê; `evento.dados` leva o que a pena precisa. Coisas miúdas ficam em `escriba.rascunho` e viram uma página por mês, cujo registro traz `inclui: [{ dia, tipo }]`.

## Por onde se anda

`podeAndar(mundo, x, y)`: falso para água, paredes e fora do mapa; ponte pronta e píer deixam passar.
`porta(mundo, construcao)`: o ponto em frente à porta. Riacho (classe 1 de `relevo-fino.json`) se atravessa.
A simulação só dá casa, campo, trabalho e visita aonde se chega a pé. Quem fica ilhado tem `isolado: true` e espera a ponte em casa.

## Pop-up de uma pessoa

`ficha(mundo, id)` serve para vivos e mortos. Devolve `null` se a pessoa foi esquecida (130 anos após a morte).

`id, nome (completo), familia, patronimico, sexo, idade, vivo, partiu, anoNascimento, anoMorte,
morte {ano, dia, causa, frase}, geracao, fundador, chefe, aprendizDeEscriba, resumo, porque, decisoes [{ano, dia, texto, porque}], plano {objetivo, desde, avanco 0..100, como, custo}, reputacao {valor, texto, motivos [{ano, texto, bom}]}, mudancas [{ano, traco, pontos, texto}], dividas [{com, texto, valor, desdeAno, atrasada}], roupa {nome, estado}, recordacao, historias, licoes, jeito [textos], tracos {0..100}, temperamento [{chave, nome, valor, nivel, efeito}],
desejo {texto} ou null, sonhosRealizados [{texto, ano}], brigas [{com, motivo, gravidade, ano, vezes, aberta}] recentes primeiro,
profissao, talento, habilidades [{oficio, nivel}], atividade, doenca,
necessidades {fome, sede, sono, frio, companhia: 0..100}, despensa {comida, lenha, agua}, humor, sonho {texto, realizadoNoAno}, casa {id, x, y, familia}, conjuge, pais [],
irmaos [], filhos [], amigos [], desafetos [], vinculoComEscriba, lembrancas [{ano, idade, texto}] recentes primeiro,
arvore {ancestrais: {…, pai, mae}, descendentes: {…, filhos}}`

Parentes e amigos vêm como `{id, nome, sexo, vivo, partiu, idade, anoNascimento, anoMorte}`, prontos para abrir outra ficha.

`ficha().racao` é `{ parte, texto }` quando a casa come porção menor. `ficha().guilda` é `null` ou `{ titulo, oficio, desde, alunos, mestre, aprendendo, progresso 0..100, convite }`, com nomes de ofício prontos para mostrar.

## Árvore genealógica

`arvoreGenealogica(mundo, antigos)`, com `antigos` vindo de `estado/linhagem.json`, devolve um `Map` de id para
`{id, nome, sexo, familia, geracao, nasceu, saiu, idade, vivo, partiu, fundador, paiId, maeId, pares [ids], filhos [ids]}`
com todos os que já existiram. `descendentesDe(gente, ids)` e `caminhoDeOrigem(gente, id)` andam por ela.
`paginas/desenho-arvore.js` diz onde fica cada pessoa no desenho. A página abre em uma pessoa com `arvore.html#id`.

## Mudar o temperamento do mundo

Tudo está em `configuracao.js`. Um mundo salvo guarda a configuração com que nasceu.

## Sentimentos (versão 12)

- `p.sentimentos`: `[{ tipo, forca 0..100, alvoId, causa, desde, sabem, pego }]`. Tipos e nomes em `SENTIMENTOS`. `causa` é uma frase curta, sem ponto.
- `sentir(mundo, p, tipo, forca, { alvoId, causa })`, `quanto(p, tipo, alvoId)`, `oMaisForte(p)`, `aparece(p, s)` (a vila percebe), `percebe(quem, p, s)`.
- `fixarSentimentos(mundo, p, { saudade: 'frase', tristeza: 'frase' })`: quem só sente isso, e não passa (`p.soSente`).
- `p.ato`: `null` ou `{ atividade, comId, ate, x, y, porque }`. Em dupla: `desabafar`/`escutar`, `consolar`/`ser_consolado`, `declarar`/`ouvir_declaracao`, `pedir_perdao`/`ouvir_desculpas`, `namorar`/`namorar`. Só: `chorar` (`comId` nulo).
- Eventos novos: `namoro`, `consolo`, `perdao`. `ficha().sentimentos` e `ficha().coracao` (o pensamento em primeira pessoa).
- `sentimentos.js` só sente; `afetos.js` liga fatos a sentimentos e sentimentos a escolhas; `coracao.js` os põe em palavras.
