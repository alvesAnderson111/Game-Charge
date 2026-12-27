"""Gera mundo/terreno.json e mundo/relevo-fino.json a partir de elevacao real.

Fonte: Terrain Tiles (AWS Open Data); na Noruega os dados sao (c) Kartverket.
Lugar: Skjolden, no fundo do Sognefjord, Noruega.
Uso: pip install numpy scipy pillow && python3 ferramentas/relevo/gerar.py
"""
import base64, heapq, io, json, math, os, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image
from scipy import ndimage as nd

LAT, LON = 61.4952, 7.5966
N, CELULA = 192, 10          # malha da simulacao
REGIAO = 1000                # malha maior (10 km), so para calcular os rios
ZOOM = 14
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TIPOS = ['agua_funda', 'agua_rasa', 'praia', 'campina', 'pantano', 'floresta_betula',
         'floresta_pinheiro', 'charneca', 'rocha', 'neve']
T = {n: i for i, n in enumerate(TIPOS)}


def baixar():
    """Elevacao em pixels do mosaico, a posicao do centro e metros por pixel."""
    n = 2 ** ZOOM * 256
    cx = (LON + 180) / 360 * n
    cy = (1 - math.asinh(math.tan(math.radians(LAT))) / math.pi) / 2 * n
    res = 156543.03 * math.cos(math.radians(LAT)) / 2 ** ZOOM
    h = int(REGIAO * CELULA / 2 / res) + 8
    xs = range(int(cx - h) // 256, int(cx + h) // 256 + 1)
    ys = range(int(cy - h) // 256, int(cy + h) // 256 + 1)

    def um(t):
        u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{t[0]}/{t[1]}.png'
        with urllib.request.urlopen(u, timeout=60) as r:
            a = np.array(Image.open(io.BytesIO(r.read())).convert('RGB')).astype(float)
        return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

    pos = [(x, y) for y in ys for x in xs]
    with ThreadPoolExecutor(12) as ex:
        t = dict(zip(pos, ex.map(um, pos)))
    m = np.block([[t[x, y] for x in xs] for y in ys])
    return m, cx - xs[0] * 256, cy - ys[0] * 256, res


def amostrar(m, cx, cy, res, n, passo):
    o = (np.arange(n) + .5 - n / 2) * passo / res
    yy, xx = np.meshgrid(cy + o, cx + o, indexing='ij')
    return nd.map_coordinates(m, [yy - .5, xx - .5], order=1)


def drenagem(z):
    """Area de captacao de cada celula (priority-flood + D8)."""
    h, w = z.shape
    pai = np.full(h * w, -1)
    visto = np.zeros(h * w, bool)
    # ruido so nas encostas: sem ele o D8 desenha riachos em linha reta
    gy, gx = np.gradient(z)
    r = nd.gaussian_filter(np.random.default_rng(3).normal(size=z.shape), 2) * 40
    z = z + r * np.clip(np.hypot(gx, gy) / 5 - .4, 0, 1)
    zf = z.ravel().tolist()
    fila, ordem = [], []
    for i in range(h * w):
        y, x = divmod(i, w)
        if y in (0, h - 1) or x in (0, w - 1) or zf[i] <= .5:
            heapq.heappush(fila, (zf[i], i)); visto[i] = True
    viz = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    while fila:
        c, i = heapq.heappop(fila); ordem.append(i)
        y, x = divmod(i, w)
        for dy, dx in viz:
            a, b = y + dy, x + dx
            if 0 <= a < h and 0 <= b < w and not visto[a * w + b]:
                j = a * w + b
                visto[j] = True; pai[j] = i
                heapq.heappush(fila, (max(zf[j], c + 1e-4), j))
    # onde ha descida, segue a vizinha de maior inclinacao
    zc = np.empty(h * w)
    for i in ordem:
        zc[i] = max(zf[i], zc[pai[i]] + 1e-4) if pai[i] >= 0 else zf[i]
    p = np.pad(zc.reshape(h, w), 1, constant_values=1e9)
    q = np.stack([(p[1:-1, 1:-1] - p[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx]) / math.hypot(dy, dx) for dy, dx in viz])
    k = q.argmax(0).ravel()
    salto = np.array([dy * w + dx for dy, dx in viz])
    tem = (pai >= 0) & (q.max(0).ravel() > 0)
    pai[tem] = (np.arange(h * w) + salto[k])[tem]
    ordem = np.argsort(zc)
    ac = np.ones(h * w)
    for i in reversed(ordem):
        if pai[i] >= 0:
            ac[pai[i]] += ac[i]
    return ac.reshape(h, w)


def caminho(z, ini, fim):
    """Caminho mais baixo entre duas celulas (Dijkstra)."""
    custo, de, fila = {ini: 0}, {}, [(0, ini)]
    while fila:
        c, p = heapq.heappop(fila)
        if p == fim:
            break
        for d in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            q = p[0] + d[0], p[1] + d[1]
            if 0 <= q[0] < N and 0 <= q[1] < N:
                k = c + .3 + max(z[q], 0) ** 2
                if k < custo.get(q, 1e18):
                    custo[q] = k; de[q] = p
                    heapq.heappush(fila, (k, q))
    r = [fim]
    while r[-1] != ini:
        r.append(de[r[-1]])
    return r


def ruido(n, escala, semente):
    r = np.random.default_rng(semente).normal(size=(n, n))
    r = nd.gaussian_filter(r, escala, mode='wrap')
    return r / r.std()


def b64(a):
    return base64.b64encode(a.tobytes()).decode()


def main():
    m, cx, cy, res = baixar()
    m = nd.gaussian_filter(m, 1.1)   # tira a trama da reamostragem original
    fino = amostrar(m, cx, cy, res, N * 2, CELULA / 2)
    grande = amostrar(m, cx, cy, res, REGIAO, CELULA)
    a0 = (REGIAO - N) // 2
    rec = slice(a0, a0 + N)
    z = fino.reshape(N, 2, N, 2).mean((1, 3))

    captacao = drenagem(grande)[rec, rec] * CELULA ** 2 / 1e6   # km2
    mar = z <= .8
    gy, gx = np.gradient(z, CELULA)
    incl = np.degrees(np.arctan(np.hypot(gx, gy)))

    # lago: mancha grande quase sem inclinacao, acima do mar
    rot, k = nd.label((incl < .35) & ~mar & (z < 15))
    lago = np.zeros_like(mar)
    for i in range(1, k + 1):
        if (rot == i).sum() > 500:
            lago |= rot == i
    lago = nd.binary_closing(np.pad(lago, 4, 'edge'), iterations=2)[4:-4, 4:-4] & ~mar
    rio = (captacao > 9) & ~mar & ~lago
    rio |= nd.binary_dilation(captacao > 40, np.ones((2, 2))) & ~mar & ~lago & (z < 60)
    # o rio Eidselvi, que liga o lago Eidsvatnet ao fiorde, some no modelo de
    # drenagem; aqui ele e tracado pelo ponto mais baixo entre os dois
    ly, lx = np.nonzero(lago)
    k = np.argmin((ly - 142) ** 2 + (lx - 160) ** 2)
    for p in caminho(z, (int(ly[k]), int(lx[k])), (156, 122)):
        rio[p] = not (mar[p] or lago[p])
    riacho = (captacao > .22) & ~mar & ~lago & ~rio
    agua = mar | lago | rio
    dist = nd.distance_transform_edt(~agua)
    dist_mar = nd.distance_transform_edt(~mar)
    fundo = nd.distance_transform_edt(mar | lago)
    n1, n2 = ruido(N, 5, 7), ruido(N, 2, 8)

    tipo = np.full((N, N), T['campina'])
    umido = (incl < 2.5) & (dist < 6) & (n1 > .75)
    # mata: encosta e longe da agua; campina no fundo plano do vale
    prob = (incl - 9) / 7 + (z - 45) / 90 + n1 * .5 + n2 * .2
    mata = prob > 0
    # pinheiro em solo seco e pedregoso, betula nas encostas e no alto
    pinho = (z + n1 * 50 < 330) & ((-gx * .3 + gy) * 2 + n2 * .4 + n1 * .4 > -.35)
    tipo[umido] = T['pantano']
    tipo[mata] = T['floresta_betula']
    tipo[mata & pinho] = T['floresta_pinheiro']
    tipo[(z + n1 * 25 > 500) & (incl < 32)] = T['charneca']
    tipo[incl + n2 * 3 > 47] = T['rocha']
    tipo[(dist_mar < 2) & (incl < 12) & ~agua] = T['praia']
    tipo[agua] = T['agua_rasa']
    tipo[(mar | lago) & (fundo > 3)] = T['agua_funda']

    e = lambda *n: np.isin(tipo, [T[x] for x in n])
    solo = e('campina', 'floresta_betula', 'floresta_pinheiro', 'charneca')
    construivel = solo & (incl < 11) & (dist >= 2) & (z > 1.6) & ~riacho
    fert = np.clip(95 - incl * 4 - np.maximum(z - 25, 0) * .22 + n1 * 7, 0, 100)
    fert[agua | e('rocha', 'neve')] = 0
    fert[e('praia')] = 5
    fert[e('pantano')] *= .5
    mad = np.zeros((N, N))
    mad[e('floresta_pinheiro')] = 78
    mad[e('floresta_betula')] = 62
    mad[e('campina')] = np.clip(n2 * 14 - 12, 0, 35)[e('campina')]
    mad[e('pantano')] = 12
    mad[e('charneca')] = 6
    mad = np.clip(mad + (mad > 40) * n2 * 12, 0, 100)

    # inicio: plano, fertil, cercado de area construivel, mata e agua por perto
    bom = nd.uniform_filter(construivel.astype(float), 13)
    fl = nd.uniform_filter((mad > 40).astype(float), 41)
    nota = bom * 2 + fert / 100 + np.minimum(fl, .3) * 2 - np.abs(dist - 9) / 12 - dist_mar / 60
    nota[~construivel] = -9
    iy, ix = np.unravel_index(nota.argmax(), nota.shape)

    lin = lambda a: [int(round(float(v))) for v in a.ravel()]
    saida = {
        'lugar': 'Skjolden, Sognefjord, Noruega', 'latitude': LAT, 'longitude': LON,
        'fonte': 'Terrain Tiles (AWS Open Data). Norway terrain data (c) Kartverket',
        'largura': N, 'altura': N, 'metrosPorCelula': CELULA, 'nivelAgua': 0, 'tipos': TIPOS,
        'inicio': {'x': int(ix), 'y': int(iy)},
        'elevacao': [round(float(v), 1) for v in z.ravel()],
        'tipo': lin(tipo), 'construivel': lin(construivel), 'fertilidade': lin(fert), 'madeira': lin(mad),
    }
    # agua para o desenho: 0 terra, 1 riacho, 2 rio, 3 lago, 4 mar
    ag = np.zeros((N, N), np.uint8)
    ag[riacho] = 1; ag[rio] = 2; ag[lago] = 3; ag[mar] = 4
    os.makedirs(f'{RAIZ}/mundo', exist_ok=True)
    with open(f'{RAIZ}/mundo/terreno.json', 'w') as f:
        json.dump(saida, f, separators=(',', ':'))
    with open(f'{RAIZ}/mundo/relevo-fino.json', 'w') as f:
        json.dump({'largura': N * 2, 'altura': N * 2, 'metrosPorCelula': CELULA / 2,
                   'formato': 'int16 little-endian em base64, decimetros',
                   'elevacao': b64(np.round(fino * 10).astype('<i2')),
                   'agua': b64(ag), 'nivelLago': round(float(np.median(z[lago])), 1) if lago.any() else 0}, f)

    print('elevacao', z.min().round(1), z.max().round(1), '| inclinacao mediana', np.median(incl[~agua]).round(1))
    for i, n in enumerate(TIPOS):
        print(f'{n:18s}{(tipo == i).mean() * 100:6.1f}%')
    print('construivel', f'{construivel.mean() * 100:.1f}%', '| inicio', ix, iy, 'elev', z[iy, ix].round(1),
          'agua a', dist[iy, ix].round(1), 'celulas | lago', lago.sum(), 'rio', rio.sum(), 'riacho', riacho.sum())
    return z, tipo, ag, construivel, (ix, iy), gx, gy


if __name__ == '__main__':
    main()
