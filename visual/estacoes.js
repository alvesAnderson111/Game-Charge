// Aparencia do ano e do dia. progressoAno 0 = comeco da primavera (equinocio).
import * as THREE from './lib/three.module.js';

const LATITUDE = 61.5 * Math.PI / 180;

function curva(pontos, t) {
  t = ((t % 1) + 1) % 1;
  for (let i = 1; i < pontos.length; i++) {
    const [t1, v1] = pontos[i];
    if (t > t1) continue;
    const [t0, v0] = pontos[i - 1];
    const k = (t - t0) / (t1 - t0);
    const s = k * k * (3 - 2 * k);
    return v0.isColor ? v0.clone().lerp(v1, s) : v0 + (v1 - v0) * s;
  }
  return pontos[pontos.length - 1][1];
}
const cor = (h) => new THREE.Color(h);

const GRAMA = [[0, cor('#8c9650')], [0.12, cor('#8aa650')], [0.3, cor('#7a9c4c')], [0.48, cor('#a9ac45')],
  [0.62, cor('#a08a50')], [0.8, cor('#8f8560')], [1, cor('#8c9650')]];
const BETULA = [[0, cor('#93a552')], [0.12, cor('#b2c53a')], [0.3, cor('#8fb52e')], [0.46, cor('#b3ae30')],
  [0.55, cor('#f0ac2c')], [0.66, cor('#dd6f2c')], [1, cor('#93a552')]];
const FOLHA = [[0, 0.1], [0.1, 0.8], [0.18, 1], [0.6, 1], [0.7, 0.05], [0.95, 0], [1, 0.1]];
// altitude (m) a partir da qual ha neve
const NEVE = [[0, 130], [0.12, 480], [0.25, 900], [0.5, 900], [0.6, 560], [0.72, 160], [0.78, -80], [0.92, -80], [1, 130]];

export function aparenciaDoAno(p) {
  return { grama: curva(GRAMA, p), betula: curva(BETULA, p), folha: curva(FOLHA, p), neve: curva(NEVE, p) };
}

/** Sol de 61,5 graus norte, com a diferenca entre verao e inverno reduzida a 60%
    para o inverno nao ser quase todo noite. x = leste, y = cima, z = sul. */
export function sol(progressoAno, hora) {
  const dec = 23.44 * 0.6 * Math.PI / 180 * Math.sin(progressoAno * Math.PI * 2);
  const h = (hora - 12) / 12 * Math.PI;
  return new THREE.Vector3(
    -Math.cos(dec) * Math.sin(h),
    Math.sin(LATITUDE) * Math.sin(dec) + Math.cos(LATITUDE) * Math.cos(dec) * Math.cos(h),
    Math.sin(LATITUDE) * Math.cos(dec) * Math.cos(h) - Math.cos(LATITUDE) * Math.sin(dec),
  );
}
