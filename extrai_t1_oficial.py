import re, json
from collections import Counter, defaultdict
import pdfplumber

GEN = "Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza"
NEG = "Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza"
PCD = "Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza"


def num(s):
    m = re.findall(r"\d+", s or "")
    return int(m[-1]) if m else None


recs = json.load(open("parsed.json", encoding="utf-8"))
g = {int(r["pedido"]): r for r in recs if r["sec"] == GEN}
for r in g.values():
    r["c"] = num(r["cls"])
    r["seg"] = r["seg"].strip().upper()
negcls = {int(r["pedido"]): num(r["cls"]) for r in recs if r["sec"] == NEG}
pcdcls = {int(r["pedido"]): num(r["cls"]) for r in recs if r["sec"] == PCD}
peds_ok = set(g)


def extrair(path):
    ped, cls, seg, esp = [], [], [], []
    with pdfplumber.open(path) as pdf:
        for pi, pg in enumerate(pdf.pages, 1):
            ws = pg.extract_words(x_tolerance=1.5, y_tolerance=2)
            b = defaultdict(list)
            for w in ws:
                b[round(w["top"])].append(w)
            for y in sorted(b):
                for w in sorted(b[y], key=lambda z: z["x0"]):
                    t, x = w["text"], w["x0"]
                    if not re.fullmatch(r"\d+", t):
                        if t.upper() in ("AMPLA", "NEGRO", "PCD") and 370 < x < 400:
                            seg.append((pi, int(t) if False else t.upper()))
                        continue
                    v = int(t)
                    if x < 100:
                        cls.append((pi, v))
                    elif 105 <= x < 160:
                        ped.append((pi, v))
                    elif 405 <= x < 422:
                        esp.append((pi, v))
    return ped, cls, seg, esp


for path in ("turma 1.0.pdf", "turma 1.pdf"):
    ped, cls, seg, esp = extrair(path)
    p = [v for _, v in ped]
    unicos = [v for v in p if v in peds_ok]
    print("=" * 70)
    print(path)
    print("  tokens pedido:", len(p), "| validos (na geral):", len(unicos),
          "| duplicados:", len(p) - len(unicos))
    print("  fora da geral:", sorted({v for v in p if v not in peds_ok})[:20])
    print("  pedidos unicos:", len(set(unicos)))
    print("  classe: min", min(v for _, v in cls), "max", max(v for _, v in cls),
          "| n", len(cls))
    if path == "turma 1.0.pdf":
        seq = [v for _, v in cls]
        print("  sequencia monotonica:", all(a <= b for a, b in zip(seq, seq[1:])))
        faltando = [i for i in range(min(seq), max(seq) + 1) if i not in set(seq)]
        print("  faltam na coluna classe:", len(faltando), faltando[:30])
        print("  segmentos:", dict(Counter(s for _, s in seg)))
        oficial = set(unicos)
        segof = Counter(g[v]["seg"] for v in oficial)
        print("  segmento (pelo parsed.json):", dict(segof))
