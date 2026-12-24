"""Extrai a T1 (Ato de Nomeação DOE 09/06/2026) por cidade e reconstrói
as listas por modalidade + T2, com a MESMA regra de reconstroi_680.py.
Salva: t1_cidades.json, recon_cidades.json
"""
import re, sys, json, os
from collections import Counter
import pdfplumber

sys.stdout.reconfigure(encoding="utf-8")
os.chdir(os.path.dirname(os.path.abspath(__file__)))

SRC = r"D:\CF SEAS\DOE\T1 for_so_ju.pdf"
recs = json.load(open("parsed.json", encoding="utf-8"))

CIDADES = {
    "fortaleza": dict(
        rot="Fortaleza", cod="10", marcador="SOCIOEDUCADOR/FORTALEZA",
        gen="Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza",
        neg="Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza",
        pcd="Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza",
        NA=510, NN=136, NP=34),
    "juazeiro": dict(
        rot="Juazeiro do Norte", cod="11", marcador="SOCIOEDUCADOR/JUAZEIRO DO NORTE",
        gen="Listagem de Classificação Geral – Cód. 11 - Socioeducador - Juazeiro do Norte",
        neg="Listagem de Classificação Especial (Negro) – Cód. 11 - Socioeducador - Juazeiro do Norte",
        pcd="Listagem de Classificação Especial (PcD) – Cód. 11 - Socioeducador - Juazeiro do Norte",
        NA=107, NN=28, NP=7),
    "sobral": dict(
        rot="Sobral", cod="12", marcador="SOCIOEDUCADOR/SOBRAL",
        gen="Listagem de Classificação Geral – Cód. 12 - Socioeducador – Sobral",
        neg="Listagem de Classificação Especial (Negro) – Cód. 12 - Socioeducador – Sobral",
        pcd="Listagem de Classificação Especial (PcD) – Cód. 12 - Socioeducador – Sobral",
        NA=107, NN=28, NP=7),
}

TOK = ("NOME PEDIDO CÓD CARGO SEGMENTO CONDIÇÃO NASCIMENTO LES FASE TÍTULOS "
       "PFC TOTAL CLASS").split()


def num(s):
    m = re.findall(r"\d+", s or "")
    return int(m[-1]) if m else None


def strip_hdr(s):
    s = re.sub(r"\s+", " ", (s or "").strip())
    while True:
        hit = [t for t in TOK if s.upper().startswith(t + " ")]
        if not hit:
            return s.strip()
        s = s[len(hit[0]):].strip()


def clean(seg):
    s = re.sub(r"\s+", " ", (seg or "").strip())
    if s.upper() == "E NEGRO":
        return "PcD e Negro"
    if s.upper() == "AMPLA SUB":
        return "Ampla"
    if s.upper() == "NEGRO SUB":
        return "Negro"
    return s.upper().replace("PCD", "PcD").replace("NEGRO", "Negro").replace("AMPLA", "Ampla")


# ---------- 1. varre o PDF marcando o cargo vigente ----------
linhas = []
with pdfplumber.open(SRC) as pdf:
    for pi, pg in enumerate(pdf.pages, 1):
        for ln in (pg.extract_text() or "").split("\n"):
            linhas.append((pi, ln))

marc_re = re.compile(r"^Cargo:\s*(.+?)\s*$", re.I)
por_cidade = {c: [] for c in CIDADES}
cargo_atual = None
for pi, ln in linhas:
    m = marc_re.match(ln.strip())
    if m:
        rot = m.group(1).upper()
        cargo_atual = next((c for c, cfg in CIDADES.items()
                            if cfg["marcador"] in rot), None)
        continue
    if cargo_atual:
        por_cidade[cargo_atual].append((pi, ln))

# ---------- 2/3. parse + reconstrucao ----------
pedido_re = re.compile(r"^(\d{1,5})\s+(.+?)\s+(\d+)º\s+Class\s+([A-Za-z]+)\s*$")
t1_cidades, recon = {}, {}

for cid, cfg in CIDADES.items():
    g = sorted([r for r in recs if r["sec"] == cfg["gen"]], key=lambda r: num(r["cls"]))
    for r in g:
        r["c"] = num(r["cls"])
        r["seg2"] = clean(r["seg"])
        r["nome"] = strip_hdr(r["nome"])
    peds = {r["pedido"] for r in g}
    by_ped = {r["pedido"]: r for r in g}
    isneg = lambda r: "Negro" in r["seg2"]
    ispcd = lambda r: "PcD" in r["seg2"]
    NA, NN, NP = cfg["NA"], cfg["NN"], cfg["NP"]

    rows, visto = [], set()
    for pi, ln in por_cidade[cid]:
        m = pedido_re.match(ln.strip())
        if not m or int(m.group(1)) in visto:
            continue
        ped = int(m.group(1))
        if ped not in peds:
            continue
        visto.add(ped)
        rows.append(dict(pag=pi, pedido=ped, nome=m.group(2),
                         cls=int(m.group(3)), seg=m.group(4).upper()))
    t1_cidades[cid] = rows

    # lista de vagas — mesma regra de reconstroi_680.py
    ampla = g[:NA]
    resto = g[NA:]
    pcd_list = [r for r in resto if ispcd(r)][:NP]
    pcd_ids = {id(r) for r in pcd_list}
    neg_list = [r for r in resto if isneg(r) and id(r) not in pcd_ids][:NN]
    LISTA = {}
    for i, r in enumerate(ampla, 1):
        LISTA[id(r)] = ("AMPLA", i, NA)
    for i, r in enumerate(neg_list, 1):
        LISTA[id(r)] = ("NEGRO", i, NN)
    for i, r in enumerate(pcd_list, 1):
        LISTA[id(r)] = ("PcD", i, NP)

    t1_ids = {r["pedido"] for r in rows}
    aprov = sorted([r for r in g if id(r) in LISTA], key=lambda r: r["c"])
    t2 = [r for r in aprov if r["pedido"] not in t1_ids]
    t1_na_lista = [r for r in aprov if r["pedido"] in t1_ids]
    t1_fora = [r for r in rows if r["pedido"] not in {x["pedido"] for x in aprov}]

    bloco = Counter(r["seg"] for r in rows)
    recon[cid] = dict(
        rot=cfg["rot"], cod=cfg["cod"],
        geral=len(g),
        especial_negro=sum(1 for r in recs if r["sec"] == cfg["neg"]),
        especial_pcd=sum(1 for r in recs if r["sec"] == cfg["pcd"]),
        NA=NA, NN=NN, NP=NP, NV=NA + NN + NP,
        t1_bloco=dict(bloco), t1_total=len(rows),
        t1_encaixa=dict(Counter(
            LISTA[id(by_ped[r["pedido"]])][0] for r in t1_na_lista)),
        t2_total=len(t2),
        t2_por_lista=dict(Counter(LISTA[id(r)][0] for r in t2)),
        t1_fora_das_vagas=len(t1_fora),
        cr=len(aprov) - len(t1_na_lista) - len(t2),
        negros_na_ampla=sum(1 for r in ampla if isneg(r)),
        pcd_na_ampla=sum(1 for r in ampla if ispcd(r)),
        corte_ampla=ampla[-1]["total"], corte_negro=neg_list[-1]["total"],
        corte_pcd=pcd_list[-1]["total"],
        paginas=sorted({r["pag"] for r in rows}),
    )

print("=" * 80)
for cid in CIDADES:
    r = recon[cid]
    print("%s (Cód. %s)" % (r["rot"], r["cod"]))
    print("  geral=%d  neg_esp=%d  pcd_esp=%d" % (r["geral"], r["especial_negro"], r["especial_pcd"]))
    print("  vagas AD/Neg/PcD/Total = %d/%d/%d/%d" % (r["NA"], r["NN"], r["NP"], r["NV"]))
    print("  T1: total=%d  bloco publicado=%s" % (r["t1_total"], r["t1_bloco"]))
    print("  T1 encaixada por lista=%s" % r["t1_encaixa"])
    print("  T2: %d  por lista=%s" % (r["t2_total"], r["t2_por_lista"]))
    print("  CR=%d  T1 fora das vagas=%d  paginas=%s" % (
        r["cr"], r["t1_fora_das_vagas"], r["paginas"]))
    print("  corte AMPLA=%s NEGRO=%s PcD=%s" % (r["corte_ampla"], r["corte_negro"], r["corte_pcd"]))
    print("  negros na AMPLA=%d  PcD na AMPLA=%d" % (r["negros_na_ampla"], r["pcd_na_ampla"]))
    tot = r["t1_encaixa"].get("AMPLA", 0) + r["t2_por_lista"].get("AMPLA", 0)
    print("  FECHAMENTO por lista: AMPLA %d+?=%d (vaga %d) | NEGRO %d+?=%d | PcD %d+?=%d" % (
        r["t1_encaixa"].get("AMPLA", 0), tot, r["NA"],
        r["t1_encaixa"].get("NEGRO", 0), r["t2_por_lista"].get("NEGRO", 0),
        r["t1_encaixa"].get("PcD", 0), r["t2_por_lista"].get("PcD", 0)))
    print()

json.dump(t1_cidades, open("t1_cidades.json", "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
json.dump(recon, open("recon_cidades.json", "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print("salvos: t1_cidades.json, recon_cidades.json")
