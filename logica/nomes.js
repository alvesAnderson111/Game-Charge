import { escolher } from './aleatorio.js';

const NOMES = {
  F: [
    'Astrid', 'Sigrid', 'Ingrid', 'Gudrun', 'Ragnhild', 'Solveig', 'Liv', 'Tora', 'Helga', 'Gunnhild', 'Åse', 'Hild',
    'Signe', 'Frida', 'Runa', 'Yrsa', 'Inga', 'Bergljot', 'Dagny', 'Eir', 'Marit', 'Sunniva', 'Turid', 'Alva',
    'Bodil', 'Estrid', 'Gyda', 'Thyra', 'Aud', 'Asta', 'Asgerd', 'Alfhild', 'Arnbjørg', 'Arnfrid', 'Arnhild',
    'Aslaug', 'Bera', 'Bergdis', 'Bergtora', 'Birgit', 'Borghild', 'Bothild', 'Brynhild', 'Dagrun', 'Disa', 'Ebba',
    'Edda', 'Elin', 'Embla', 'Eldrid', 'Eydis', 'Freydis', 'Frøydis', 'Gerd', 'Gjertrud', 'Grete', 'Grima', 'Groa',
    'Gro', 'Gudbjørg', 'Gudny', 'Gudveig', 'Gunnvor', 'Guro', 'Halldis', 'Halldora', 'Halla', 'Hallfrid', 'Hallgerd',
    'Hedda', 'Hedvig', 'Herdis', 'Herborg', 'Hervor', 'Hildegunn', 'Hjørdis', 'Idun', 'Ingebjørg', 'Ingunn', 'Jorunn',
    'Jorid', 'Jofrid', 'Kari', 'Kristin', 'Magnhild', 'Malfrid', 'Margit', 'Moa', 'Nanna', 'Oddny', 'Oddrun', 'Olaug',
    'Ragna', 'Rannveig', 'Randi', 'Sigfrid', 'Signy', 'Sigrun', 'Sigtrud', 'Sigyn', 'Siv', 'Skadi', 'Skjaldvor',
    'Snefrid', 'Steinvor', 'Svanhild', 'Synnøve', 'Tone', 'Tordis', 'Torunn', 'Torhild', 'Torgunn', 'Torbjørg',
    'Torfrid', 'Tova', 'Ulfhild', 'Una', 'Unn', 'Valborg', 'Vigdis', 'Vilborg', 'Ylva', 'Åshild',
  ],
  M: [
    'Leif', 'Erik', 'Harald', 'Olav', 'Sigurd', 'Bjørn', 'Arne', 'Gunnar', 'Ivar', 'Knut', 'Torstein', 'Håkon',
    'Sven', 'Rolf', 'Halvard', 'Einar', 'Ulf', 'Frode', 'Magnus', 'Orm', 'Trygve', 'Dag', 'Eivind', 'Asbjørn', 'Kåre',
    'Sverre', 'Toke', 'Vidar', 'Aksel', 'Alf', 'Alrik', 'Amund', 'Anund', 'Are', 'Aslak', 'Asger', 'Asmund', 'Audun',
    'Balder', 'Bård', 'Bersi', 'Birger', 'Bjarne', 'Bork', 'Brynjar', 'Bror', 'Egil', 'Eilif', 'Eldar', 'Endre',
    'Erling', 'Espen', 'Even', 'Eystein', 'Finn', 'Folke', 'Geir', 'Gaute', 'Gjermund', 'Gisle', 'Grim', 'Gudbrand',
    'Gudmund', 'Guttorm', 'Hallbjørn', 'Hallgeir', 'Hallstein', 'Halfdan', 'Hauk', 'Helge', 'Hemming', 'Herbrand',
    'Herjulf', 'Hjalmar', 'Hogne', 'Holger', 'Hårek', 'Inge', 'Ingolf', 'Ingvar', 'Jarle', 'Jorund', 'Jostein',
    'Kjartan', 'Kjell', 'Kjetil', 'Kolbein', 'Kolbjørn', 'Lodin', 'Njål', 'Odd', 'Oddvar', 'Ottar', 'Ragnar',
    'Ragnvald', 'Roald', 'Roar', 'Rune', 'Sigbjørn', 'Sigmund', 'Sigvald', 'Sigve', 'Sindre', 'Skarde', 'Skjalg',
    'Skule', 'Snorre', 'Stein', 'Steinar', 'Stig', 'Sturla', 'Styrkår', 'Sæmund', 'Tarald', 'Terje', 'Tjodolv', 'Tor',
    'Torbjørn', 'Tord', 'Torfinn', 'Torgeir', 'Torgils', 'Torgrim', 'Torkel', 'Torleif', 'Tormod', 'Torolf',
    'Torvald', 'Tore', 'Vagn', 'Valdemar', 'Vebjørn', 'Vegard', 'Vemund', 'Vigleik', 'Yngve', 'Øystein', 'Åsulv',
    'Øyvind',
  ],
};

// Nomes de fazenda, usados como sobrenome na Noruega rural.
const FAMILIAS = [
  'Haugen', 'Bergstad', 'Lunde', 'Dalen', 'Vik', 'Nygård', 'Solberg', 'Myhre', 'Strand', 'Bakken', 'Skogen',
  'Fossum', 'Hagen', 'Moen', 'Lien', 'Sande', 'Ness', 'Tveit', 'Brekke', 'Rud', 'Sæter', 'Holm', 'Aune', 'Eide',
  'Kleven', 'Sletten', 'Grønli', 'Ås', 'Hovland', 'Raknes', 'Berge', 'Bjerke', 'Bråten', 'Dahl', 'Engen',
  'Espeland', 'Fjeld', 'Flaten', 'Fossheim', 'Furuset', 'Granli', 'Grande', 'Hauge', 'Heggen', 'Helland', 'Hovde',
  'Husby', 'Kvam', 'Kvåle', 'Langeland', 'Lid', 'Løken', 'Mo', 'Myklebust', 'Nordby', 'Oppedal', 'Ramstad',
  'Rognes', 'Rønning', 'Sandvik', 'Skaar', 'Skjelde', 'Skogstad', 'Solheim', 'Stokke', 'Støren', 'Sunde',
  'Svartdal', 'Teigen', 'Ulvestad', 'Vangen', 'Viken', 'Voll', 'Øvrebø', 'Østby', 'Åsen', 'Ødegård',
];

/** Um nome que ninguém na vila usa hoje e, entre esses, o menos usado na história dela. */
export function sortearNome(mundo, sexo, evitar = []) {
  const uso = new Map(NOMES[sexo].map((nome) => [nome, 0]));
  const contar = (lista, quanto) => { for (const { nome } of lista) if (uso.has(nome)) uso.set(nome, uso.get(nome) + quanto); };
  contar(mundo.pessoas, 1000);
  contar(mundo.mortos, 1);
  for (const nome of evitar) if (uso.has(nome)) uso.set(nome, Infinity);
  const menor = Math.min(...uso.values());
  return escolher(mundo, NOMES[sexo].filter((nome) => uso.get(nome) === menor));
}

/** O nome do pai de quem veio de fora: pode ser qualquer um. */
export const sortearPai = (mundo) => escolher(mundo, NOMES.M);

export function sortearFamilia(mundo) {
  const usadas = new Set(mundo.pessoas.map((p) => p.familia));
  const livres = FAMILIAS.filter((familia) => !usadas.has(familia));
  return escolher(mundo, livres.length ? livres : FAMILIAS);
}

export function patronimico(nomeDoPai, sexo) {
  const raiz = nomeDoPai.endsWith('s') ? nomeDoPai : `${nomeDoPai}s`;
  return raiz + (sexo === 'F' ? 'datter' : 'son');
}
