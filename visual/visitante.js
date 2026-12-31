// O visitante: casaco preto de gorro, olheiras fundas, barba por fazer. So faz uma coisa:
// vai de uma estatua a outra e se senta perto dela. O lugar dele sai do relogio real,
// para todos que olham a vila o verem no mesmo ponto.
import * as THREE from './lib/three.module.js';
import { materialNeve } from './neve.js';
import { peca, caixa, juntar } from './geometria.js';

const PASSO = 0.75;   // celulas por segundo: anda devagar
const SENTADO = 90;   // segundos ao pe de cada estatua
const CASACO = '#1d1c22', CASACO2 = '#2a2830', PELE = '#d9a47a', OLHEIRA = '#7a5668', OLHO = '#6b3f1d', BARBA = '#8d6a55', CALCA = '#34323b', BOTA = '#17151a';

/** Do quadril para cima, com a origem no quadril. */
const tronco = () => [
  peca(new THREE.CylinderGeometry(0.072, 0.108, 0.2, 7), CASACO, 0, 0.09, 0), caixa(0.012, 0.17, 0.012, CASACO2, 0, 0.005, 0.098),
  ...[-0.1, 0.1].flatMap((x) => [caixa(0.045, 0.15, 0.055, CASACO2, x, 0.02, 0.005), caixa(0.04, 0.035, 0.045, PELE, x, -0.01, 0.01)]),
  // cabeca, um pouco baixa
  caixa(0.15, 0.14, 0.14, PELE, 0, 0.19, 0.01),
  ...[-0.036, 0.036].flatMap((x) => [caixa(0.032, 0.03, 0.012, OLHO, x, 0.265, 0.082), caixa(0.048, 0.024, 0.01, OLHEIRA, x, 0.24, 0.082)]),
  caixa(0.13, 0.04, 0.012, BARBA, 0, 0.19, 0.083), caixa(0.05, 0.012, 0.014, '#5b3f36', 0, 0.212, 0.085),
  // o gorro cobre o alto, as costas e os lados
  caixa(0.19, 0.055, 0.18, CASACO, 0, 0.325, -0.005), caixa(0.19, 0.17, 0.05, CASACO, 0, 0.18, -0.08), ...[-0.087, 0.087].map((x) => caixa(0.025, 0.16, 0.15, CASACO, x, 0.18, -0.005)),
  caixa(0.19, 0.022, 0.03, CASACO2, 0, 0.315, 0.09),
];
const EM_PE = () => juntar([...tronco().map((g) => g.translate(0, 0.11, 0)),
  ...[-0.038, 0.038].flatMap((x) => [caixa(0.052, 0.09, 0.062, CALCA, x, 0.03, 0), caixa(0.056, 0.032, 0.085, BOTA, x, 0, 0.012)])]);
// no chao, encolhido, com as pernas dobradas e a cabeca pendida
const SENTA = () => juntar([...tronco().map((g) => g.rotateX(0.16).translate(0, 0.035, -0.02)),
  ...[-0.042, 0.042].flatMap((x) => [caixa(0.055, 0.052, 0.13, CALCA, x, 0.02, 0.07), caixa(0.052, 0.12, 0.055, CALCA, x, 0.02, 0.135), caixa(0.056, 0.032, 0.085, BOTA, x, 0, 0.155)])]);

export function criarVisitante(terreno, caminhos) {
  const N = terreno.N, mat = materialNeve({ vertexColors: true }, { neve: 0 }), grupo = new THREE.Group(); grupo.visible = false;
  const malha = (g) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.scale.setScalar(1.3); grupo.add(m); return m; };
  const pe = malha(EM_PE()), sentado = malha(SENTA());
  let dados = null, trechos = [], volta = 0, marca = '', onde = '';
  const lugar = new THREE.Vector3();

  /** Ao pe da estatua, do lado de quem olha a vila, para se ver o rosto dele. */
  function assento(b) {
    const cx = b.x + b.largura / 2, cy = b.y + b.altura / 2;
    for (const [dx, dy] of [[0.58, 0.14], [0.14, 0.58], [0.6, 0.6], [0.72, -0.2], [-0.2, 0.72]]) if (!caminhos.bloqueado(cx + dx, cy + dy)) return { x: cx + dx, y: cy + dy };
    return caminhos.encostar(b, 0.3, false, 0.3);
  }

  return {
    grupo, aoPisar: null,
    get dados() { return grupo.visible ? { ...dados, onde } : null; },
    get lugar() { return grupo.visible ? lugar : null; },
    atualizar(mundo, mudou) {
      dados = mundo.visitante ?? null;
      const estatuas = mundo.construcoes.filter((b) => b.tipo === 'estatua' && b.estado === 'pronta').sort((a, b) => a.figura - b.figura);
      const nova = dados ? estatuas.map((b) => b.id).join() : '';
      if (nova === marca && !mudou) return;
      marca = nova; trechos = []; volta = 0;
      const paradas = nova ? estatuas.map((b) => ({ b, ...assento(b) })).filter((p) => p.x != null) : [];
      paradas.forEach((ate, i) => {
        const de = paradas[(i + paradas.length - 1) % paradas.length];
        const rota = caminhos.tracar(de, ate), passos = []; let total = 0;
        for (let k = 1; k < rota.length; k++) { const d = Math.hypot(rota[k].x - rota[k - 1].x, rota[k].y - rota[k - 1].y); passos.push({ a: rota[k - 1], b: rota[k], d }); total += d; }
        trechos.push({ passos, anda: total / PASSO, ate, ini: volta }); volta += total / PASSO + SENTADO;
      });
    },
    quadro(tempo) {
      grupo.visible = !!dados && trechos.length > 0; if (!grupo.visible) return;
      const t = (Date.now() / 1000) % volta, c = trechos.findLast((x) => x.ini <= t) ?? trechos[0], nome = c.ate.b.fundadorNome;
      let s = t - c.ini, x = c.ate.x, y = c.ate.y, giro = 0.55, anda = s < c.anda;
      if (anda) {
        let r = s * PASSO;
        for (const p of c.passos) {
          if (r <= p.d || p === c.passos.at(-1)) { const k = p.d ? Math.min(1, r / p.d) : 0; x = p.a.x + (p.b.x - p.a.x) * k; y = p.a.y + (p.b.y - p.a.y) * k; giro = Math.atan2(p.b.x - p.a.x, p.b.y - p.a.y); break; }
          r -= p.d;
        }
      }
      onde = anda ? `Caminha devagar até a estátua de ${nome}.` : `Sentado ao pé da estátua de ${nome}.`;
      const alvo = anda ? pe : sentado; pe.visible = anda; sentado.visible = !anda;
      const chao = Math.max(terreno.altura(x, y), caminhos.piso(x, y));
      lugar.set(x - N / 2, chao, y - N / 2);
      alvo.position.set(lugar.x, chao + (anda ? Math.abs(Math.sin(tempo * 3.4)) * 0.016 : 0), lugar.z); alvo.rotation.y = giro;
      const passo = Math.floor(tempo * 3.4 / Math.PI); if (anda && passo !== this.passo) { this.passo = passo; this.aoPisar?.(lugar, 0.8); }
    },
  };
}
