// Os balões de fala sobre a vila. Poucos de cada vez: uma conversa na tela, uma
// fala de cada vez, e um respiro entre uma conversa e outra. Só aparece quem está
// à vista e de perto; o resto fica guardado no quadro de conversas.
import * as THREE from './lib/three.module.js';

const RESPIRO = 7000; // ms sem balão depois de uma conversa
const VAO_MAXIMO = 34; // muito de longe, balão só suja a tela
const JUNTOS = 3.5; // células: até aqui os dois estão frente a frente
const RECENTES = 5; // conversas novas que ainda valem a pena mostrar
const tempoDe = (texto) => 2200 + texto.length * 55;

export function criarBaloes(cena, tela) {
  const caixa = document.createElement('div');
  caixa.id = 'balao';
  caixa.hidden = true;
  caixa.setAttribute('aria-hidden', 'true'); // o quadro de conversas é quem se lê
  document.body.append(caixa);
  const texto = caixa.appendChild(document.createElement('span'));

  let espera = []; // conversas que aguardam a vez, da mais nova para a mais velha
  let visto = null;
  let atual = null; // { v, i, ate }
  let livre = 0;
  let ligado = true;
  const ponto = new THREE.Vector3();

  /** Onde a cabeça aparece na tela, ou null se a pessoa não está à vista. */
  function naTela(id) {
    const p = cena.pessoas.onde.get(id);
    if (!p) return null;
    ponto.copy(p);
    ponto.y += 0.62;
    ponto.project(cena.camera.camera);
    const x = (ponto.x + 1) / 2 * tela.clientWidth;
    const y = (1 - ponto.y) / 2 * tela.clientHeight;
    if (x < 30 || x > tela.clientWidth - 30 || y < 0 || y > tela.clientHeight - 20) return null;
    return coberto(x, y) ? null : { x, y };
  }

  /** O balão não fica por cima da barra, dos avisos nem das janelas. */
  let tampas = [];
  let medidas = 0;
  function coberto(x, y) {
    if (performance.now() - medidas > 500) {
      medidas = performance.now();
      tampas = ['barra', 'avisos', 'plano', 'ficha', 'conversas'].map((id) => document.getElementById(id)?.getBoundingClientRect()).filter((r) => r?.width);
    }
    // o balão tem uns 240 por 80 acima da cabeça
    return tampas.some((r) => x + 70 > r.left && x - 70 < r.right && y - 70 < r.bottom && y > r.top);
  }

  const perto = (v) => {
    const [a, b] = v.ids.map((id) => cena.pessoas.onde.get(id));
    return a && b && Math.hypot(a.x - b.x, a.z - b.z) < JUNTOS;
  };

  function escolher() {
    const visiveis = espera.filter((v) => naTela(v.ids[0]));
    return visiveis.find(perto) ?? visiveis[0];
  }

  function parar(agora) {
    atual = null;
    caixa.hidden = true;
    livre = agora + RESPIRO;
  }

  return {
    ligar(sim) {
      ligado = sim;
      if (!sim) parar(0);
    },
    /** Chamado quando a vila viveu mais um dia. Depois de alcançar o presente, só o fim interessa. */
    novas(mundo) {
      const lista = mundo.conversas?.ultimas ?? [];
      const ultima = lista.at(-1)?.n ?? 0;
      if (visto == null) visto = ultima;
      const chegaram = lista.filter((v) => v.n > visto).slice(-RECENTES).reverse();
      visto = ultima;
      if (chegaram.length) espera = [...chegaram, ...espera].slice(0, RECENTES);
    },
    quadro(agora) {
      if (!ligado) return;
      if (cena.camera.vao > VAO_MAXIMO) {
        if (atual) parar(agora);
        return;
      }
      if (!atual) {
        if (agora < livre) return;
        const v = escolher();
        if (!v) return;
        espera = espera.filter((o) => o !== v);
        atual = { v, i: -1, ate: agora };
      }
      if (agora >= atual.ate) {
        const fala = atual.v.falas[++atual.i];
        if (!fala) return parar(agora);
        atual.ate = agora + tempoDe(fala[1]);
        texto.textContent = fala[1];
        caixa.dataset.de = atual.v.ids[fala[0]];
        // longe um do outro, o balão diz para quem é
        caixa.dataset.para = perto(atual.v) ? '' : `para ${atual.v.nomes[1 - fala[0]]}`;
      }
      const onde = naTela(Number(caixa.dataset.de));
      caixa.hidden = !onde;
      if (!onde) return;
      // centrado na cabeça, sem sair pelos lados; o rabicho continua apontando para quem fala
      const meia = caixa.offsetWidth / 2;
      const x = Math.max(meia + 8, Math.min(tela.clientWidth - meia - 8, onde.x));
      caixa.style.transform = `translate(${Math.round(x - meia)}px, ${Math.round(onde.y - caixa.offsetHeight - 10)}px)`;
      caixa.style.setProperty('--bico', `${Math.round(onde.x - x + meia)}px`);
    },
  };
}
