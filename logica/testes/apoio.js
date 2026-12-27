import { readFileSync, existsSync } from 'node:fs';
import { criarTerrenoTeste } from '../index.js';

const real = new URL('../../mundo/terreno.json', import.meta.url);

/** O relevo de verdade quando ele existe; senão, o provisório. */
export const terreno = existsSync(real) ? JSON.parse(readFileSync(real, 'utf8')) : criarTerrenoTeste(1);
