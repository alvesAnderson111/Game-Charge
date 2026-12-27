# Sons do vale

`lista.json` diz quais sons têm arquivo gravado. Todo som depende do que acontece
na parte do vale que a pessoa está olhando.

Contínuos, repetidos sem emenda: `rio` (água corrente por perto), `passaros` (de dia,
fora do inverno e da chuva), `chuva`, `vento`, `fogo` (casa com lareira acesa por perto)
e `noite` (noites sem gelo nem chuva).

De uma vez só, na hora do acontecimento: `trovao` (depois do clarão), `martelo` (cada
batida de quem constrói ou fabrica), `machado` (cada golpe de quem corta lenha), `arvore`
(árvore que cai), `ovelha` e `vaca` (só quando há o bicho na tela).

Os passos de pessoas e animais soam a cada pé no chão, conforme o piso (`passo_grama`,
`passo_pedra`, `passo_madeira`, `passo_neve`, `passo_agua`) e o peso de quem pisa.

`musica` diz qual canção toca em cada estação. Para trocar as duas de lugar, troque os nomes na lista.
A música repete sem parar. `voltas` diz, em segundos, onde cada uma volta (`volta`), de que ponto segue (`para`)
e como emenda: `funde` troca uma pela outra aos poucos, `cauda` deixa as últimas notas soarem por cima do começo.
Uma música sem `voltas` funde o último segundo e meio com o começo.

Sem arquivo, `ovelha` e `vaca` ficam mudos; os outros tocam uma versão simples feita em
`visual/som.js`. Para trocar um som, ponha o arquivo aqui e cite-o na
lista. Um acontecimento pode ter vários arquivos, em `[ ]`: a cada vez toca um deles.
