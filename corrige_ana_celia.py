import re, json, os, sys, pdfplumber

sys.stdout.reconfigure(encoding="utf-8")
os.chdir(os.path.dirname(os.path.abspath(__file__)))

GEN = "Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza"
NEG = "Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza"
PCD = "Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza"


def num(s):
    m = re.findall(r"\d+", s or ""); return int(m[-1]) if m else None


def clean(seg):
    s = re.sub(r"\s+", " ", (seg or "").strip())
    if s.upper() == "E NEGRO": return "PcD e Negro"
    return s.upper().replace("PCD", "PcD").replace("NEGRO", "Negro").replace("AMPLA", "Ampla")


recs = json.load(open("parsed.json", encoding="utf-8"))
g = sorted([r for r in recs if r["sec"] == GEN], key=lambda r: num(r["cls"]))
for r in g:
    r["c"] = num(r["cls"]); r["s2"] = clean(r["seg"])
neg = {int(r["pedido"]): num(r["cls"]) for r in recs if r["sec"] == NEG}
pcd = {int(r["pedido"]): num(r["cls"]) for r in recs if r["sec"] == PCD}
isneg = lambda r: "Negro" in r["s2"]
ispcd = lambda r: "PcD" in r["s2"]

ampla = g[:510]; resto = g[510:]
pcdl = [r for r in resto if ispcd(r)][:34]
ps = {id(r) for r in pcdl}
negl = [r for r in resto if isneg(r) and id(r) not in ps][:136]
by = {r["pedido"]: r for r in g}
peds = set(by)

s = []
with pdfplumber.open("turma 1.0.pdf") as pdf:
    for pi, pg in enumerate(pdf.pages, 1):
        if pi > 10:
            break
        for w in pg.extract_words(x_tolerance=1.5, y_tolerance=2):
            if 105 <= w["x0"] < 160:
                m = re.match(r"\d+", w["text"])
                if m and int(m.group(0)) in peds:
                    s.append(int(m.group(0)))

sA = {id(r) for r in ampla}
sN = {id(r) for r in negl}
sP = {id(r) for r in pcdl}
idx = {id(r): i for i, r in enumerate(negl, 1)}

for nome, lista in [("arquivo turma 1.0 (381)", s), ("DOE 07/05 (382)", s + [4645])]:
    na = sum(1 for v in lista if id(by[v]) in sA)
    nn = sum(1 for v in lista if id(by[v]) in sN)
    np_ = sum(1 for v in lista if id(by[v]) in sP)
    print("%-26s total %3d | T1: A %3d / N %3d / P %2d  ->  T2: %3d / %3d / %2d = %3d"
          % (nome, len(lista), na, nn, np_, 510 - na, 136 - nn, 34 - np_,
             (510 - na) + (136 - nn) + (34 - np_)))

t1n = {id(by[v]) for v in s} | {id(by[4645])}
resta = [r for r in negl if id(r) not in t1n]
print("\nAna Celia (4645): esp", neg[4645], "| gen", by[4645]["c"],
      "| vaga na lista NEGRO:", idx[id(by[4645])], "de 136")
print("primeira da T2 (corrigida): esp", neg[resta[0]["pedido"]],
      "| vaga", idx[id(resta[0])], "de", len(resta))
print("ultima da T2: esp", neg[resta[-1]["pedido"]], "| vaga", idx[id(resta[-1])])
sam = by[3528]
nn_corr = sum(1 for v in s if id(by[v]) in sN) + 1
print("Samuel 3528: vaga na lista", idx[id(sam)], "| em T2 corrigida:",
      idx[id(sam)] - nn_corr, "de", 136 - nn_corr)
