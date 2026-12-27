# Sons do vale

`lista.json` diz quais sons têm arquivo gravado, por exemplo:

```json
{ "rio": "rio.mp3", "chuva": "chuva.mp3" }
```

Nomes aceitos: `rio`, `passaros`, `chuva`, `trovao`, `vento`, `fogo`, `noite`, `vila`.
O que não estiver na lista toca uma versão simples, feita por código em `visual/som.js`.
Todos se repetem sem parar, menos `trovao`, que toca uma vez a cada raio.
