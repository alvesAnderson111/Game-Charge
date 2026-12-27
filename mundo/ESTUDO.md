# Estudo do relevo

O vale da cidade é um lugar real: **Skjolden**, no fundo do Sognefjord, Noruega (61,495° N, 7,597° L). O recorte tem 1,92 km de lado, sem exagero vertical: vai do nível do mar a 634 m.

## Como foi escolhido

Primeiro medi quadros de 4 km em 14 lugares do norte da Europa:

| Lugar | Altura máxima | Inclinação mediana | Terra com menos de 10° |
|---|---|---|---|
| Vik, Noruega | 748 m | 19,9° | 28% |
| Aurland, Noruega | 973 m | 27,9° | 13% |
| Undredal, Noruega | 1241 m | 37,1° | 3% |
| Borg, Lofoten | 395 m | 6,6° | 65% |
| Glencoe, Escócia | 582 m | 13,0° | 41% |
| Lake District, Inglaterra | 622 m | 15,7° | 32% |
| Eyjafjörður, Islândia | 605 m | 7,8° | 71% |
| Koli, Finlândia | 337 m | 3,4° | 78% |
| Uppsala, Suécia | 55 m | 1,1° | 100% |

Os outros foram Solvorn, Urnes e Balestrand (fiordes, 5% a 21% de terra suave), Jæren (quase plano) e Siljan (o ponto caiu dentro do lago).

Depois procurei, em 15 vales costeiros noruegueses, a janela de 1,92 km com mais terra plana, cerca de 25% de água e encosta alta. Rosendal e Borg tiveram nota maior; Skjolden ficou em terceiro e foi escolhido porque junta, no mesmo recorte, fiorde, rio com curvas, lago, vale plano e encosta de 600 m.

## O que é real e o que é interpretação

- **Real:** altitude, contorno do fiorde, do lago e a forma do vale.
- **Calculado a partir do relevo:** rios e riachos, pela drenagem. O curto rio entre o lago e o fiorde foi traçado pelo ponto mais baixo, porque o cálculo não o encontrou.
- **Interpretação:** vegetação (pinheiro, bétula, campina), fertilidade e madeira, por regras de altitude, inclinação e distância da água. Não vêm de mapa florestal.

## Construções

Toras, turfa e casca de bétula nos telhados e igrejas de madeira (stavkirke) são da arquitetura norueguesa ([Vernacular architecture in Norway](https://en.wikipedia.org/wiki/Vernacular_architecture_in_Norway)). As proporções são simplificadas para leitura de longe.

## Fonte e crédito

[Terrain Tiles, AWS Open Data](https://registry.opendata.aws/terrain-tiles). Norway terrain data © Kartverket. O crédito precisa aparecer no site. Para refazer: `python3 ferramentas/relevo/gerar.py`.
