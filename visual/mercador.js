// O mercador chega a pe pela borda do mapa com um cavalo de carga, monta a
// banca na praca e depois vai embora pelo mesmo caminho.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar } from './geometria.js';

export function criarMercador(terreno, caminhos) {
  const N = terreno.N, mat = materialNeve({ vertexColors: true }, { neve: 0 }), grupo = new THREE.Group(); grupo.visible = false;
  const malha = (p) => { const m = new THREE.Mesh(juntar(p), mat); m.castShadow = m.receiveShadow = true; grupo.add(m); return m; };
  const homem = malha([caixa(0.05, 0.1, 0.06, '#3a2a22', -0.04), caixa(0.05, 0.1, 0.06, '#3a2a22', 0.04), peca(new THREE.CylinderGeometry(0.07, 0.13, 0.22, 7), '#6d3b7a', 0, 0.19, 0), caixa(0.2, 0.03, 0.17, '#e0a030', 0, 0.15, 0),
    caixa(0.16, 0.15, 0.15, '#e3a273', 0, 0.28, 0), caixa(0.025, 0.05, 0.02, '#2a1c1c', -0.038, 0.33, 0.075), caixa(0.025, 0.05, 0.02, '#2a1c1c', 0.038, 0.33, 0.075), caixa(0.14, 0.07, 0.04, '#8a4a22', 0, 0.27, 0.07),
    peca(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 9), '#3f6f5a', 0, 0.435, 0), peca(new THREE.CylinderGeometry(0.075, 0.1, 0.1, 8), '#3f6f5a', 0, 0.49, 0), caixa(0.03, 0.1, 0.02, '#f0c24c', 0.08, 0.48, 0), caixa(0.025, 0.46, 0.025, '#8a5a30', 0.16, 0, 0.05)]);
  const cavalo = malha([...[[-0.06, -0.16], [0.06, -0.16], [-0.06, 0.16], [0.06, 0.16]].map(([x, z]) => caixa(0.045, 0.2, 0.045, '#4a2f20', x, 0, z)), caixa(0.18, 0.18, 0.46, '#8a5533', 0, 0.19, 0), caixa(0.1, 0.24, 0.11, '#8a5533', 0, 0.3, 0.22, 0, 0.35), caixa(0.1, 0.11, 0.2, '#8a5533', 0, 0.48, 0.33), caixa(0.03, 0.25, 0.08, '#2e1c14', 0, 0.36, 0.17, 0, 0.35), caixa(0.04, 0.2, 0.04, '#2e1c14', 0, 0.16, -0.25),
    caixa(0.24, 0.04, 0.28, '#c9453b', 0, 0.37, -0.03), ...[-1, 1].flatMap((d) => [caixa(0.12, 0.18, 0.22, '#c9a267', d * 0.15, 0.2, -0.03), caixa(0.13, 0.03, 0.23, '#8a5a30', d * 0.15, 0.28, -0.03)]), peca(new THREE.CylinderGeometry(0.07, 0.07, 0.26, 7), '#3f6fc4', 0, 0.47, -0.03, Math.PI / 2, 0, 0), caixa(0.14, 0.1, 0.12, '#dcb04a', 0, 0.5, -0.1)]);
  const banca = malha([caixa(0.95, 0.025, 0.6, '#a3486b', 0, 0.01, 0.1), caixa(0.8, 0.17, 0.22, '#96633a', 0, 0, -0.05), ...[-0.42, 0.42].flatMap((x) => [caixa(0.04, 0.72, 0.04, '#6b3820', x, 0, -0.2), caixa(0.04, 0.6, 0.04, '#6b3820', x, 0, 0.14)]),
    ...Array.from({ length: 9 }, (_, i) => peca(new THREE.BoxGeometry(0.106, 0.025, 0.5), i % 2 ? '#f0dcae' : '#8c55b0', -0.424 + i * 0.106, 0.68, -0.03, 0, 0.34)),
    ...Array.from({ length: 14 }, (_, i) => caixa(0.06, 0.05 + (i % 3) * 0.025, 0.06, ['#f3f0e6', '#7c8da0', '#dcb04a', '#c9453b', '#3f9d72'][i % 5], -0.34 + (i % 7) * 0.113, 0.17, -0.1 + ((i / 7) | 0) * 0.1)), caixa(0.18, 0.15, 0.18, '#c9a267', -0.62, 0, 0.1), caixa(0.15, 0.13, 0.15, '#e3d3a8', -0.6, 0.15, 0.1), peca(new THREE.CylinderGeometry(0.08, 0.08, 0.19, 8), '#b07a42', 0.6, 0.095, 0.08)]);

  let dados = null, v = null, ultimo = undefined;
  const ir = (fim, depois) => { v.rota = caminhos.tracar(v, fim); v.i = 0; v.depois = depois; };
  const rastro = [];
  /** O ponto mais perto da praca onde a banca cabe inteira, sem encostar em parede. */
  function vaga(m) {
    const cabe = (x, y) => { for (let j = -0.7; j <= 1.1; j += 0.3) for (let i = -1; i <= 1.4; i += 0.3) if (caminhos.bloqueado(x + i, y + j)) return false; return true; };
    for (let r = 0; r <= 4; r += 0.5) for (let k = 0; k < (r ? 16 : 1); k++) {
      const x = m.x + 0.5 + Math.cos(k * 0.3927) * r, y = m.y + 0.5 + Math.sin(k * 0.3927) * r; if (cabe(x, y)) return { x, y };
    }
    return { x: m.x + 0.5, y: m.y + 0.5 };
  }
  return {
    grupo, get dados() { return v && dados; }, get lugar() { return v && homem.position; },
    atualizar(mundo) {
      const m = mundo.mercador ?? null;
      if (m) {
        if (!v) {
          const onde = ultimo === null && !m.partida ? m.chegada : vaga(m);   // so vem andando se chegou agora
          const l = caminhos.livre(onde.x, onde.y); v = { ...l, giro: 0, fase: 'parado' }; rastro.length = 0;
          if (ultimo === null && !m.partida) { v.fase = 'vindo'; ir(vaga(m), 'parado'); }
        }
        if (m.partida && v.fase !== 'indo') { v.fase = 'indo'; ir(m.chegada, 'fim'); }
        dados = m;
      } else if (v && v.fase !== 'indo') { v.fase = 'indo'; if (dados) ir(dados.chegada, 'fim'); else v = null; }
      ultimo = m;
    },
    quadro(dt, tempo, passo) {
      grupo.visible = !!v; if (!v) return;
      let anda = false;
      if (v.rota) {
        let r = 1.5 * passo * dt; anda = true;
        while (r > 0 && v.rota) {
          const q = v.rota[v.i], dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy); if (d > 0.01) v.giro = Math.atan2(dx, dy);
          if (d <= r) { v.x = q.x; v.y = q.y; r -= d; if (++v.i >= v.rota.length) { v.rota = null; v.fase = v.depois; if (v.depois === 'fim') { v = null; grupo.visible = false; return; } } } else { v.x += dx / d * r; v.y += dy / d * r; r = 0; }
        }
        rastro.push([v.x, v.y, v.giro]);
      }
      const pe = Math.floor(tempo * 6 / Math.PI); if (anda && pe !== v.pe) { this.aoPisar?.(homem.position, 1); this.aoPisar?.(cavalo.position, 2.6); } v.pe = pe;
      const parado = v.fase === 'parado'; if (parado) v.giro = 0.5;
      const pousar = (m, x, y, g, s, f) => { m.position.set(x - N / 2, Math.max(terreno.altura(x, y), caminhos.piso(x, y)) + (anda ? Math.abs(Math.sin(tempo * 6 + f)) * 0.03 : 0), y - N / 2); m.rotation.y = g; m.scale.setScalar(s); };
      pousar(homem, v.x, v.y, v.giro, 1.25, 0);
      // o cavalo pisa onde o dono pisou ha pouco
      let c = rastro[0], soma = 0; for (let i = rastro.length - 1; i > 0; i--) { soma += Math.hypot(rastro[i][0] - rastro[i - 1][0], rastro[i][1] - rastro[i - 1][1]); if (soma > 0.7) { c = rastro[i]; rastro.splice(0, i - 1); break; } }
      if (!c || (parado && !rastro.length)) { const l = caminhos.livre(v.x + 0.95, v.y - 0.1); c = [l.x, l.y, 0.9]; }
      pousar(cavalo, c[0], c[1], c[2], 1.25, 1.6);
      banca.visible = parado; if (parado) pousar(banca, v.x, v.y + 0.32, 0, 1.15, 0);
    },
  };
}
