import json, re
from collections import defaultdict
import pdfplumber

src = open("build.py", encoding="utf-8").read().split("HEAD =")[0]
head, _ = src.split("print(\"divergencias", 1)
ns = {}
exec(head, ns)
ampla, neg_list, pcd_list = ns["ampla"], ns["neg_list"], ns["pcd_list"]
g, recs = ns["g"], ns["recs"]
num = ns["num"]

p = 3528
for lst, nome in ((ampla, "AMPLA"), (neg_list, "NEGRO"), (pcd_list, "PcD")):
    for i, r in enumerate(lst, 1):
        if r["pedido"] == p:
            print(f"ESTA NA LISTA {nome}: vaga {i} de {len(lst)} | "
                  f"classe geral {r['c']} | nota {r['total']} | segmento {r['seg2']}")

T1 = set()
with pdfplumber.open("turma 1.0.pdf") as pdf:
    for pi, pg in enumerate(pdf.pages, 1):
        if pi > 10:
            break
        for w in pg.extract_words(x_tolerance=1.5, y_tolerance=2):
            if 105 <= w["x0"] < 160:
                m = re.match(r"\d+", w["text"])
                if m:
                    T1.add(int(m.group()))
print("na T1:", p in T1, "| na T2:", p not in T1)
print("classes especiais: negro",
      [num(r["cls"]) for r in recs if r["sec"].startswith("Listagem de Classificação Especial (Negro)") and r["pedido"] == p],
      "| pcd",
      [num(r["cls"]) for r in recs if r["sec"].startswith("Listagem de Classificação Especial (PcD)") and r["pedido"] == p])

# posicao na lista NEGRO da T2
for i, r in enumerate(neg_list, 1):
    if r["pedido"] == p:
        j = [x["pedido"] for x in neg_list].index(p)
        t1n = [x for x in neg_list if x["pedido"] in T1]
        print(f"vaga {i}/{len(neg_list)} na lista NEGRO; T1 levou {len(t1n)}; "
              f"ordem de chamada na T2: {i - len(t1n)} de {len(neg_list) - len(t1n)}")
