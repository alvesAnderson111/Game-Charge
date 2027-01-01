// Rebanho e bichos do mato. Cada um passeia sozinho em volta do bando, sem
// entrar na agua nem atravessar paredes; quando o bando muda de lugar, vai junto.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { caixa, juntar, sorte } from './geometria.js';
import { lugarDoPoleiro, lugarDaHorta } from './quintal.js';

const B = '#ffffff';
const patas = (x, z, a, cor, l = 0.04) => [[-x, -z], [x, -z], [-x, z], [x, z]].map(([i, j]) => caixa(l, a, l, cor, i, 0, j));
const olhos = (x, y, z) => [-x, x].map((i) => caixa(0.02, 0.025, 0.02, '#1c1414', i, y, z));
const ESPECIES = {
  vacas: { peso: 3, max: 200, cores: ['#a4562e', '#7a4028', '#c98a4b', '#54413a'], passo: 0.25, forma: () => [...patas(0.07, 0.15, 0.13, '#4a3328'), caixa(0.2, 0.19, 0.44, B, 0, 0.12, 0), caixa(0.21, 0.1, 0.13, '#f3ead2', 0, 0.19, -0.06), caixa(0.14, 0.14, 0.15, B, 0, 0.24, 0.27), caixa(0.1, 0.07, 0.05, '#e8b49a', 0, 0.24, 0.35), caixa(0.24, 0.035, 0.035, '#f3ead2', 0, 0.38, 0.25), caixa(0.03, 0.17, 0.03, '#4a3328', 0, 0.13, -0.235)] },
  ovelhas: { peso: 0.6, max: 400, cores: ['#f2ead6', '#e2d8c0', '#cfc6b2'], passo: 0.3, forma: () => [...patas(0.05, 0.08, 0.09, '#3a3030'), caixa(0.19, 0.17, 0.28, B, 0, 0.08, 0), caixa(0.14, 0.05, 0.2, B, 0, 0.24, 0), caixa(0.1, 0.11, 0.1, '#3a3030', 0, 0.15, 0.18), caixa(0.11, 0.05, 0.07, B, 0, 0.25, 0.17)] },
  veado: { peso: 1, max: 40, cores: ['#b0703c', '#9a5f35', '#c08348'], passo: 0.7, forma: () => [...patas(0.05, 0.12, 0.2, '#6b4128', 0.032), caixa(0.14, 0.15, 0.36, B, 0, 0.19, 0), caixa(0.09, 0.05, 0.05, '#f6ecd4', 0, 0.28, -0.18), caixa(0.07, 0.2, 0.08, B, 0, 0.3, 0.17, 0, 0.3), caixa(0.09, 0.09, 0.15, B, 0, 0.45, 0.25), caixa(0.05, 0.04, 0.03, '#2a1c1c', 0, 0.46, 0.33), ...[-1, 1].flatMap((d) => [caixa(0.022, 0.2, 0.022, '#e6d3a8', d * 0.05, 0.53, 0.2, 0, 0, -d * 0.45), caixa(0.02, 0.09, 0.02, '#e6d3a8', d * 0.13, 0.6, 0.23, 0, 0.7, 0)])] },
  javali: { peso: 0.9, max: 40, cores: ['#5a4334', '#4a382d', '#6b5140'], passo: 0.5, forma: () => [...patas(0.06, 0.1, 0.08, '#2e2420'), caixa(0.18, 0.18, 0.32, B, 0, 0.07, 0), caixa(0.06, 0.05, 0.3, '#33271f', 0, 0.24, 0), caixa(0.13, 0.12, 0.14, B, 0, 0.08, 0.21), caixa(0.07, 0.06, 0.06, '#c08a78', 0, 0.09, 0.3), ...[-1, 1].map((d) => caixa(0.02, 0.05, 0.02, '#f3ead2', d * 0.05, 0.13, 0.31))] },
  lobo: { peso: 0.4, max: 20, cores: ['#7d8286', '#686e74', '#94979a'], passo: 0.8, forma: () => [...patas(0.045, 0.11, 0.13, '#5a5e63', 0.034), caixa(0.12, 0.13, 0.32, B, 0, 0.12, 0), caixa(0.13, 0.15, 0.12, B, 0, 0.13, 0.1), caixa(0.11, 0.1, 0.11, B, 0, 0.23, 0.21), caixa(0.05, 0.05, 0.08, '#d8d6cf', 0, 0.24, 0.29), ...[-1, 1].map((d) => caixa(0.03, 0.05, 0.03, '#4a4e53', d * 0.035, 0.33, 0.19)), caixa(0.05, 0.05, 0.18, B, 0, 0.15, -0.23, 0, 0.5)] },
  lebre: { peso: 0.15, max: 40, cores: ['#b08c62', '#c9a97a', '#94744f'], passo: 0.9, salta: true, forma: () => [caixa(0.08, 0.08, 0.14, B, 0, 0.02, 0), caixa(0.07, 0.07, 0.07, B, 0, 0.08, 0.08), ...[-1, 1].map((d) => caixa(0.018, 0.09, 0.02, B, d * 0.02, 0.14, 0.07)), caixa(0.04, 0.04, 0.03, '#f6f0e2', 0, 0.06, -0.08)] },
  urso: { peso: 3, max: 10, cores: ['#5b3b28', '#6b482f', '#4a3022'], passo: 0.35, forma: () => [...patas(0.09, 0.15, 0.14, '#3a261b', 0.08), caixa(0.28, 0.26, 0.46, B, 0, 0.12, 0), caixa(0.2, 0.19, 0.18, B, 0, 0.25, 0.28), caixa(0.1, 0.08, 0.08, '#b08c62', 0, 0.26, 0.39), ...[-1, 1].map((d) => caixa(0.05, 0.05, 0.03, B, d * 0.08, 0.43, 0.28)), ...olhos(0.05, 0.37, 0.375)] },
  galinhas: { peso: 0.05, max: 700, cores: ['#f4ead2', '#c9743a', '#8a4a2c', '#4a3c3a', '#e0b06a'], passo: 0.42, cisca: true, forma: () => [...[-0.018, 0.018].map((x) => caixa(0.01, 0.05, 0.012, '#e6a03a', x, 0, 0)), caixa(0.075, 0.07, 0.11, B, 0, 0.045, 0), caixa(0.05, 0.075, 0.03, B, 0, 0.08, -0.06, 0, -0.45), caixa(0.045, 0.06, 0.045, B, 0, 0.1, 0.055), caixa(0.045, 0.045, 0.045, B, 0, 0.145, 0.062), caixa(0.012, 0.03, 0.04, '#d8332c', 0, 0.187, 0.06), caixa(0.018, 0.014, 0.024, '#e6a03a', 0, 0.158, 0.092), caixa(0.014, 0.02, 0.01, '#d8332c', 0, 0.135, 0.088), ...[-1, 1].map((d) => caixa(0.012, 0.045, 0.07, '#d9cdb8', d * 0.042, 0.06, -0.008))] },
};

const VOZ = { ovelhas: 'ovelha', vacas: 'vaca', galinhas: 'galinha' };

const s0 = (i) => sorte(i, 17);
export function criarAnimais(terreno, caminhos) {
  const N = terreno.N, grupo = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color(), malhas = {}, bichos = new Map();
  for (const [n, e] of Object.entries(ESPECIES)) {
    const m = malhas[n] = new THREE.InstancedMesh(juntar(e.forma()), materialNeve({ vertexColors: true }, { neve: 0 }), e.max);
    m.castShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, c); grupo.add(m);
  }
  let bandos = [], currais = []; const iscas = new Map();
  /** Ponto dentro da cerca, de preferencia longe dos outros. */
  const noCurral = (c, eu) => {
    let m = null, dm = -1;
    for (let k = 0; k < 5; k++) { const q = { x: c.x + (Math.random() * 2 - 1) * c.l, y: c.y + (Math.random() * 2 - 1) * c.p }; let d = 9; for (const v of c.bichos) if (v !== eu) { const e = v.alvo || v; d = Math.min(d, Math.hypot(e.x - q.x, e.y - q.y)); } if (d > dm) { dm = d; m = q; } }
    return m;
  };
  const dentro = (c, v, f = 0.05) => Math.abs(v.x - c.x) < c.l + f && Math.abs(v.y - c.y) < c.p + f;
  /** Reparte entre os currais prontos, pela area, quem fica preso; cada bicho so troca de curral se faltar lugar. */
  function repartir(especie, quantos) {
    const area = currais.reduce((s, c) => s + c.area, 0); let resta = currais.length ? quantos : 0, soma = 0;
    const vagas = currais.map((c, i) => { soma += c.area; const n = i === currais.length - 1 ? resta : Math.min(resta, Math.round(quantos * soma / area) - (quantos - resta)); resta -= n; return n; });
    return { especie, vagas, quantos: currais.length ? quantos : 0 };
  }
  // galinha cisca em volta da casa, sem entrar na horta nem no poleiro
  const terreiro = (b) => { const m = b.chamado > 0 ? b.isca : null; for (let k = 0; k < 8; k++) { const a = Math.random() * 6.283, r = m ? 0.25 + Math.random() * 0.4 : 0.35 + Math.random() * 0.95, q = { x: (m || b.centro).x + Math.cos(a) * r, y: (m || b.centro).y + Math.sin(a) * r }; if (!caminhos.bloqueado(q.x, q.y) && !b.fora.some((h) => Math.abs(q.x - h.x) < h.l + 0.07 && Math.abs(q.y - h.y) < h.p + 0.07)) return q; } return b.centro; };
  const lugar = (b, raio) => { if (b.fora) return terreiro(b); const a = Math.random() * 6.283, r = raio * Math.sqrt(Math.random()); return { x: b.x + 0.5 + Math.cos(a) * r, y: b.y + 0.5 + Math.sin(a) * r }; };
  return {
    grupo,
    atualizar(mundo) {
      bandos = [];
      const p = mundo.pasto;
      // folga da cerca: o corpo do bicho nao atravessa a tabua
      currais = mundo.construcoes.filter((b) => b.tipo === 'curral' && b.estado === 'pronta').map((b) => ({ id: b.id, x: b.x + b.largura / 2, y: b.y + b.altura / 2, l: b.largura / 2 - 0.62, p: b.altura / 2 - 0.62, area: b.largura * b.altura, bichos: currais.find((c) => c.id === b.id)?.bichos || new Set() }));
      if (p) for (const n of ['vacas', 'ovelhas']) bandos.push({ presos: repartir(n, Math.round(mundo.rebanho?.noCurral?.[n] || 0)), chave: n, especie: n, x: p.x, y: p.y, quantidade: Math.round(mundo.rebanho?.[n] || 0), filhotes: Math.round(mundo.rebanho?.filhotes?.[n] || 0), campo: n === 'ovelhas' ? mundo.pastagem : null });
      (mundo.fauna || []).forEach((f, i) => { if (ESPECIES[f.especie]) bandos.push({ ...f, chave: `f${f.id ?? i}${f.especie}`, filhotes: f.filhotes || 0 }); });
      for (const b of mundo.construcoes) if (b.tipo === 'casa' && b.estado === 'pronta' && b.galinhas >= 1) {
        const p = lugarDoPoleiro(b), h = b.horta && lugarDaHorta(b); let c = iscas.get(b.id); if (!c) iscas.set(b.id, c = {});
        // o meio do terreiro fica um passo para fora, no canto do poleiro
        bandos.push(Object.assign(c, { casa: b.id, chave: `g${b.id}`, especie: 'galinhas', x: b.x, y: b.y, poleiro: p, centro: { x: p.x + (p.x - b.x - 1) * 0.55, y: p.y + (p.y - b.y - 1) * 0.55 }, fora: h ? [p, h] : [p], quantidade: Math.min(10, Math.floor(b.galinhas)), filhotes: 0 }));
      }
    },
    quadro(dt, tempo, escuro) {
      for (const m of Object.values(malhas)) m.count = 0;
      const vistos = new Set(); for (const c of currais) c.bichos.clear();
      for (let b of bandos) {
        // de dia o rebanho de ovelhas sai para o campo; ao escurecer volta para a cerca
        const fora = b.campo && escuro < 0.35; if (fora) b = { ...b, x: b.campo.x - 0.5, y: b.campo.y - 0.5 };
        const e = ESPECIES[b.especie], m = malhas[b.especie], raio = fora ? 2.8 : 1.4 + Math.sqrt(b.quantidade) * 0.75; if (b.chamado > 0) b.chamado -= dt;
        // de quem e cada vaga: primeiro quem ja esta la
        const vagas = fora ? null : b.presos?.vagas.slice(), casa = [];
        if (vagas) {
          for (let i = 0; i < Math.min(b.quantidade, b.presos.quantos); i++) { const k = currais.findIndex((c) => c.id === bichos.get(`${b.chave}.${i}`)?.curral); if (k >= 0 && vagas[k] > 0) { vagas[k]--; casa[i] = currais[k]; } }
          for (let i = 0; i < Math.min(b.quantidade, b.presos.quantos); i++) if (!casa[i]) { const k = vagas.findIndex((n) => n > 0); if (k >= 0) { vagas[k]--; casa[i] = currais[k]; } }
        }
        for (let i = 0; i < b.quantidade && m.count < e.max; i++) {
          const cur = casa[i];
          const k = `${b.chave}.${i}`; vistos.add(k); let v = bichos.get(k);
          if (!v) {
            const l = cur ? noCurral(cur) : lugar(b, raio), q = caminhos.livre(l.x, l.y); if (!q) continue;
            v = { x: q.x, y: q.y, giro: Math.random() * 6.283, espera: Math.random() * 6, alvo: null }; bichos.set(k, v);
          }
          v.curral = cur?.id; cur?.bichos.add(v);
          if (b.casa != null) {                                          // de noite cada uma sobe no poleiro
            v.dona = b.casa; const noite = escuro > 0.55; if (noite && !v.recolhe) { v.recolhe = true; v.alvo = { x: b.poleiro.x, y: b.poleiro.y }; } else if (!noite && v.recolhe) { v.recolhe = v.dorme = false; v.alvo = null; v.espera = s0(i) * 6; }
            if (v.recolhe && !v.dorme && (Math.hypot(v.x - b.poleiro.x, v.y - b.poleiro.y) < 0.25 || !v.alvo)) v.dorme = true; if (v.dorme) continue;
            if (b.chamado > 0 && v.chamada !== b.vezes) { v.chamada = b.vezes; v.alvo = null; v.espera = s0(i) * 1.5; }
          }
          let anda = false; v.especie = b.especie; v.criacao = b.chave === b.especie;
          if (v.cuidado > 0) { v.cuidado -= dt; v.alvo = null; v.espera = Math.max(v.espera, 1.5); }   // espera quieto quem cuida dele
          if (caminhos.bloqueado(v.x, v.y)) Object.assign(v, caminhos.livre(v.x, v.y), { alvo: null });   // nasceu uma casa aqui
          // entra ou sai do curral pela porteira, andando
          const preso = currais.find((c) => dentro(c, v, 0.5)), fora = cur ? !dentro(cur, v, 0.3) : !!preso && !!b.presos;
          if (fora && !v.rota) { v.rota = caminhos.tracar(v, cur ? noCurral(cur, v) : caminhos.livre(b.x + Math.random() * 2, b.y + Math.random() * 2) || v); v.passo = 0; v.alvo = null; }
          if (v.rota) {
            const q = v.rota[v.passo]; if (!q) { v.rota = null; v.espera = 2; } else {
              const dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy), k = e.passo * 2.6 * dt; anda = true; if (d > 0.01) { const g = Math.atan2(dx, dy); v.giro += Math.atan2(Math.sin(g - v.giro), Math.cos(g - v.giro)) * Math.min(1, dt * 5); }
              if (d <= k) { v.x = q.x; v.y = q.y; v.passo++; } else { v.x += dx / d * k; v.y += dy / d * k; }
            }
          } else if (v.alvo) {
            const dx = v.alvo.x - v.x, dy = v.alvo.y - v.y, d = Math.hypot(dx, dy), passo = e.passo * (d > raio * 2 ? 2 : 1) * dt, nx = v.x + dx / (d || 1) * passo, ny = v.y + dy / (d || 1) * passo;
            if (d < passo + 0.02 || caminhos.bloqueado(nx + dx / (d || 1) * 0.2, ny + dy / (d || 1) * 0.2) || caminhos.bloqueado(nx, ny)) { v.alvo = null; v.espera = 1 + Math.random() * 7; }
            else { v.x = nx; v.y = ny; anda = true; const g = Math.atan2(dx, dy); v.giro += Math.atan2(Math.sin(g - v.giro), Math.cos(g - v.giro)) * Math.min(1, dt * 5); }
          } else if ((v.espera -= dt * (escuro > 0.6 ? 0.25 : 1)) < 0) v.alvo = cur ? noCurral(cur, v) : lugar(b, raio);
          if (VOZ[b.especie] && (v.voz = (v.voz ?? 5 + Math.random() * 60) - dt * (escuro > 0.6 ? 0.15 : 1)) < 0) { v.voz = 30 + Math.random() * 60 + (e.cisca ? b.quantidade * 12 : 0); this.aoBerrar?.(VOZ[b.especie], { x: v.x - N / 2, y: terreno.altura(v.x, v.y), z: v.y - N / 2 }); }
          const filhote = i >= b.quantidade - b.filhotes, s = sorte(i, b.chave.length + 3), f = tempo * (e.salta ? 9 : 6) + s * 9;
          o.position.set(v.x - N / 2, terreno.altura(v.x, v.y) + (anda ? Math.abs(Math.sin(f)) * (e.salta ? 0.09 : 0.018) : 0), v.y - N / 2);
          const pe = Math.floor(f / Math.PI); if (anda && !e.cisca && pe !== v.pe) this.aoPisar?.(o.position, e.peso); v.pe = pe;
          // parado, abaixa de vez em quando para pastar
          o.rotation.set(!anda && (e.cisca ? Math.sin(tempo * 0.9 + s * 40) > -0.2 : Math.sin(tempo * 0.4 + s * 20) > 0.3) ? (e.cisca ? 0.35 + Math.max(0, Math.sin(tempo * 9 + s * 30)) * 0.45 : 0.13) : 0, v.giro, 0, 'YXZ'); o.scale.setScalar((filhote ? 0.62 : 1.05 + s * 0.2)); if (v.tosada > 0) { v.tosada -= dt; o.scale.x *= 0.72; o.scale.y *= 0.9; } o.updateMatrix();
          m.setColorAt(m.count, v.tosada > 0 ? c.set('#e6bfa6') : c.set(e.cores[Math.floor(s * e.cores.length)])); m.setMatrixAt(m.count++, o.matrix);
        }
      }
      for (const k of bichos.keys()) if (!vistos.has(k)) bichos.delete(k);
      for (const m of Object.values(malhas)) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    },
    bichos,
    /** Alguem joga milho: as galinhas daquela casa correm para perto. */
    chamar(casa, x, y) { const c = iscas.get(casa); if (!c) return; if (!(c.chamado > 0) || Math.hypot(c.isca.x - x, c.isca.y - y) > 0.5) c.vezes = (c.vezes || 0) + 1; c.isca = { x, y }; c.chamado = 4; },
    /** Bicho mais perto do ponto; `criacao` escolhe entre o rebanho e a caca. `pula` serve para variar. */
    perto(x, y, criacao, raio, pula = 0, serve = null) {
      const l = []; for (const v of bichos.values()) { if (v.dona != null || serve && !serve(v)) continue; const d = Math.hypot(v.x - x, v.y - y); if (!!v.criacao === criacao && d < raio) l.push([d, v]); }
      l.sort((a, b) => a[0] - b[0]); return l.length ? l[pula % Math.min(l.length, 5)][1] : null;
    },
  };
}
