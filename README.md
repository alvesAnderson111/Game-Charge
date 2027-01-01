# Game Charge

Uma pequena vila medieval que vive e cresce sozinha, em um fiorde real da Noruega.

## Ver

Os módulos precisam de um servidor local: `npx serve` nesta pasta e abra o endereço mostrado.
Precisa das pastas `logica/` (simulação) e `mundo/`. Arrastar move, a roda ou a pinça aproxima, Q e E giram. Clicar em uma pessoa abre a ficha dela.

## Como fica viva 24 horas

Nenhum servidor e nenhuma IA: é só simulação. O dia da cidade depende da hora real (1 ano = 48 minutos).
A tarefa `.github/workflows/mundo-vivo.yml` roda de hora em hora, guarda o presente na branch `mundo-vivo`
e publica o site. Entre uma vez e outra, a página de quem abre continua a conta até agora.

## Pastas

- `logica/`: a simulação e a crônica do escriba. Veja a [interface](logica/INTERFACE.md). `npm test` testa, `npm run cronica` conta uma história no terminal.
- `cronica.html`: o livro do escriba e os moradores. `arvore.html`: as famílias desde os fundadores. `graficos.html`: população, comida e madeira. O que têm em comum está em `paginas/`.
- `mundo/`: terreno real em dados (`terreno.json`, `relevo-fino.json`) e o [estudo do relevo](mundo/ESTUDO.md).
- `visual/`: desenho em three.js. Só lê o estado da vila, nunca o altera.
- `ferramentas/relevo/`: gera os dados do terreno.

Norway terrain data © Kartverket.
