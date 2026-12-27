const PROFUNDIDADE = 4; // até trisavós

function ancestrais(pessoa, buscar) {
  // id do ancestral -> soma de (1/2)^gerações por todos os caminhos
  const pesos = new Map();
  let camada = [[pessoa.id, 1]];
  for (let geracao = 0; geracao <= PROFUNDIDADE && camada.length; geracao++) {
    const proxima = [];
    for (const [id, peso] of camada) {
      pesos.set(id, (pesos.get(id) ?? 0) + peso);
      const atual = buscar(id);
      if (atual?.paiId != null) proxima.push([atual.paiId, peso / 2]);
      if (atual?.maeId != null) proxima.push([atual.maeId, peso / 2]);
    }
    camada = proxima;
  }
  return pesos;
}

/**
 * Coeficiente de parentesco aproximado: irmãos 1/4, tio e sobrinha 1/8,
 * primos de primeiro grau 1/16, de segundo grau 1/64, estranhos 0.
 * Conta também os ancestrais dos ancestrais comuns só uma vez.
 */
export function parentesco(a, b, buscar) {
  const deA = ancestrais(a, buscar);
  const deB = ancestrais(b, buscar);
  const comuns = [...deA.keys()].filter((id) => deB.has(id));
  if (!comuns.length) return 0;

  // Um avô comum não conta de novo por causa dos pais que também são comuns.
  const cobertos = new Set();
  for (const id of comuns) {
    const pessoa = buscar(id);
    if (!pessoa) continue;
    for (const ancestral of ancestrais(pessoa, buscar).keys()) {
      if (ancestral !== id) cobertos.add(ancestral);
    }
  }
  let total = 0;
  for (const id of comuns) {
    if (!cobertos.has(id)) total += (deA.get(id) * deB.get(id)) / 2;
  }
  return total;
}
