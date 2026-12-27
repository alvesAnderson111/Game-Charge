// Aparencia do ano e do dia. progressoAno 0 = comeco da primavera (equinocio).
import * as THREE from './lib/three.module.js';
import { sorte } from './geometria.js';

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

// A luz conforme a altura do sol (seno do angulo). Muda sem parar, do meio-dia
// a noite fechada; `rosa` e a cor do amanhecer, `ouro` a do fim da tarde.
const LUZES = [
  // altura, sol manha, sol tarde, forca, ceu, chao, forca do ceu, fundo manha, fundo tarde, noite
  [-0.34, '#ff8a70', '#ff6a3c', 0, '#5a6684', '#161b28', 2.1, '#121a2b', '#121a2b', 1],
  [-0.2, '#ff8a70', '#ff6a3c', 0, '#64719a', '#1d2236', 2.4, '#26304f', '#232a4c', 0.86],
  [-0.09, '#ff9a86', '#ff6f42', 0, '#9a86c0', '#40385a', 2.55, '#6d6a92', '#5f4f7f', 0.58],
  [0.0, '#ffa48c', '#ff7f45', 1.1, '#b6a6c6', '#544c60', 2.2, '#d3a3a5', '#c97f6c', 0.3],
  [0.1, '#ffbe9c', '#ff9c58', 2.1, '#bdb6cc', '#4f5a58', 1.75, '#e6c2b0', '#e6ab80', 0.1],
  [0.25, '#ffd9b4', '#ffc587', 2.4, '#bccadf', '#4e6659', 1.36, '#dccfc4', '#e6cba6', 0.02],
  [0.45, '#fff0da', '#ffebcd', 2.45, '#bcd4ea', '#4e6a5a', 1.3, '#cfdde2', '#d3dcd9', 0],
  [1, '#fff4e4', '#fff2de', 2.5, '#bcd4ea', '#4e6a5a', 1.3, '#cfdde2', '#cfdde2', 0],
].map((l) => l.map((v) => (typeof v === 'string' ? cor(v) : v)));
const lerp = (a, b, k) => (a.isColor ? a.clone().lerp(b, k) : a + (b - a) * k);

export function luzDoDia(altura, hora) {
  let i = 1; while (i < LUZES.length - 1 && altura > LUZES[i][0]) i++;
  const a = LUZES[i - 1], b = LUZES[i], k = Math.min(1, Math.max(0, (altura - a[0]) / (b[0] - a[0])));
  const [, manha, tarde, forca, ceu, chao, forcaCeu, fundoM, fundoT, noite] = a.map((v, j) => lerp(v, b[j], k));
  // ao meio-dia e a meia-noite as duas paletas se encontram, sem degrau
  const t = 0.5 - 0.5 * Math.cos(Math.min(1, Math.max(0, (hora - 9) / 6)) * Math.PI), virada = hora < 3 ? 1 - hora / 3 : 0, tardeza = Math.max(t, virada);
  return { sol: lerp(manha, tarde, tardeza), forca, ceu, chao, forcaCeu, fundo: lerp(fundoM, fundoT, tardeza), noite, lua: 1.9 * suave(-0.1, -0.32, altura) };
}
const suave = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Quanto as janelas desta casa brilham: cada uma acende quando escurece para
    ela, apaga quando a familia dorme e algumas acordam antes do sol. */
export function lampiao(id, hora, noite) {
  const s = sorte(id, 70), dorme = 21.3 + sorte(id, 71) * 2.4, acorda = 4.6 + sorte(id, 72) * 1.6, h = hora < 12 ? hora + 24 : hora;
  const sono = suave(dorme, dorme + 0.25, h) * (1 - suave(acorda + 24, acorda + 24.25, h));
  return suave(0.2 + s * 0.35, 0.32 + s * 0.35, noite) * (1 - sono * (sorte(id, 73) < 0.18 ? 0.25 : 0.93));
}
