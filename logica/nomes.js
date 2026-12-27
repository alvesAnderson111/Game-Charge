import { escolher } from './aleatorio.js';

const NOMES = {
  F: ['Astrid', 'Sigrid', 'Ingrid', 'Gudrun', 'Ragnhild', 'Solveig', 'Liv', 'Tora', 'Helga', 'Gunnhild', 'Åse', 'Hild', 'Signe', 'Frida', 'Runa', 'Yrsa', 'Inga', 'Bergljot', 'Dagny', 'Eir', 'Marit', 'Sunniva', 'Turid', 'Alva', 'Bodil', 'Estrid', 'Gyda', 'Thyra'],
  M: ['Leif', 'Erik', 'Harald', 'Olav', 'Sigurd', 'Bjørn', 'Arne', 'Gunnar', 'Ivar', 'Knut', 'Torstein', 'Håkon', 'Sven', 'Rolf', 'Halvard', 'Einar', 'Ulf', 'Frode', 'Magnus', 'Orm', 'Trygve', 'Dag', 'Eivind', 'Asbjørn', 'Kåre', 'Sverre', 'Toke', 'Vidar'],
};

// Nomes de fazenda, usados como sobrenome na Noruega rural.
const FAMILIAS = ['Haugen', 'Bergstad', 'Lunde', 'Dalen', 'Vik', 'Nygård', 'Solberg', 'Myhre', 'Strand', 'Bakken', 'Skogen', 'Fossum', 'Hagen', 'Moen', 'Lien', 'Sande', 'Ness', 'Tveit', 'Brekke', 'Rud', 'Sæter', 'Holm', 'Aune', 'Eide', 'Kleven', 'Sletten', 'Grønli', 'Ås', 'Hovland', 'Raknes'];

export function sortearNome(mundo, sexo, evitar = []) {
  const livres = NOMES[sexo].filter((nome) => !evitar.includes(nome));
  return escolher(mundo, livres.length ? livres : NOMES[sexo]);
}

export function sortearFamilia(mundo) {
  const usadas = new Set(mundo.pessoas.map((p) => p.familia));
  const livres = FAMILIAS.filter((familia) => !usadas.has(familia));
  return escolher(mundo, livres.length ? livres : FAMILIAS);
}

export function patronimico(nomeDoPai, sexo) {
  const raiz = nomeDoPai.endsWith('s') ? nomeDoPai : `${nomeDoPai}s`;
  return raiz + (sexo === 'F' ? 'datter' : 'son');
}
