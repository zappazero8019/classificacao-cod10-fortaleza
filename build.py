import json, os, re, shutil
from collections import Counter
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.utils import get_column_letter

recs = json.load(open("parsed.json", encoding="utf-8"))
BKP = "classificacao_final_cotas_rascunho_antigo.xlsx"

GEN = "Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza"
NEG = "Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza"
PCD = "Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza"

N_AMPLA, N_NEGRO, N_PCD = 510, 136, 34


def num(s):
    m = re.findall(r"\d+", s or "")
    return int(m[-1]) if m else None


def fl(s):
    m = re.findall(r"\d+(?:,\d+)?", s or "")
    return float(m[-1].replace(",", ".")) if m else 0.0


TOK = ("NOME PEDIDO CÓD CARGO SEGMENTO CONDIÇÃO NASCIMENTO LES FASE TÍTULOS "
       "PFC TOTAL CLASS").split()


def strip_hdr(s):
    s = re.sub(r"\s+", " ", (s or "").strip())
    while True:
        hit = [t for t in TOK if s.upper().startswith(t + " ")]
        if not hit:
            return s.strip()
        s = s[len(hit[0]):].strip()


def clean(seg):
    s = re.sub(r"\s+", " ", (seg or "").strip())
    if s.upper() in ("E NEGRO",):
        return "PcD e Negro"
    if s.upper() == "AMPLA SUB":
        return "AMPLA"
    if s.upper() == "NEGRO SUB":
        return "NEGRO"
    return s.upper().replace("PCD", "PcD").replace("NEGRO", "Negro").replace("AMPLA", "Ampla")


g = sorted([r for r in recs if r["sec"] == GEN], key=lambda r: num(r["cls"]))
for r in g:
    r["c"] = num(r["cls"])
    r["seg2"] = clean(r["seg"])
    r["nome"] = strip_hdr(r["nome"])

# nomes com troca de nome entre parenteses podem transbordar para o registro
# seguinte; realinhar os tokens ate balancear os parenteses
for i in range(len(g) - 1):
    r = g[i]
    if r["nome"].count("(") <= r["nome"].count(")"):
        continue
    nxt = g[i + 1]["nome"].split()
    if not any(")" in t for t in nxt):
        continue
    k = 0
    while r["nome"].count("(") > r["nome"].count(")") and k < len(nxt):
        r["nome"] += " " + nxt[k]
        k += 1
    g[i + 1]["nome"] = " ".join(nxt[k:])

isneg = lambda r: "Negro" in r["seg2"]
ispcd = lambda r: "PcD" in r["seg2"]

ampla = g[:N_AMPLA]
resto = g[N_AMPLA:]

pcd_list = [r for r in resto if ispcd(r)][:N_PCD]
pcd_set = {id(r) for r in pcd_list}
neg_list = [r for r in resto if isneg(r) and id(r) not in pcd_set][:N_NEGRO]

assert len(ampla) == N_AMPLA, len(ampla)
assert len(pcd_list) == N_PCD, len(pcd_list)
assert len(neg_list) == N_NEGRO, len(neg_list)
todos = [id(r) for r in ampla + neg_list + pcd_list]
assert len(set(todos)) == 680, len(set(todos))

# ---- validacoes ----
oficial = {r["pedido"]: r for r in recs if r["sec"] in (NEG, PCD)}
div = []
for r in g:
    o = oficial.get(r["pedido"])
    if o:
        a = strip_hdr(o["nome"]).upper().replace(" ", "")
        b = r["nome"].upper().replace(" ", "")
        if a != b:
            div.append((r["c"], r["nome"], strip_hdr(o["nome"])))
print("divergencias de nome (geral x listas oficiais):", len(div))
for d in div[:10]:
    print("   ", d)

for campo, lo, hi in (("les", 0, 100), ("f1", 0, 400), ("pfc", 0, 100),
                      ("tit", 0, 100), ("total", 0, 400)):
    vals = [fl(r[campo]) for r in g]
    fora = [v for v in vals if not (lo <= v <= hi)]
    print(f"{campo}: min {min(vals)} max {max(vals)} fora da faixa: {len(fora)}")
print("nomes vazios:", sum(1 for r in g if not r["nome"]))
print("parenteses desbalanceados:",
      [(r["c"], r["nome"]) for r in g if r["nome"].count("(") != r["nome"].count(")")])
print("nomes com caracteres estranhos:",
      [(r["c"], r["nome"]) for r in g if re.search(r"[^A-Za-zÀ-ÿ ]", r["nome"])])
print("duplicados no geral (nome):",
      [n for n, c in Counter(r['nome'] for r in g).items() if c > 1])

HEAD = ["POSIÇÃO", "CLASS. GERAL", "PEDIDO", "NOME", "SEGMENTO ORIGINAL",
        "CONDIÇÃO", "NASCIMENTO", "LES", "FASE 1", "TÍTULOS", "PFC", "TOTAL"]


def row(pos, r):
    return [pos, r["c"], r["pedido"], r["nome"], r["seg2"],
            strip_hdr(r["cond"]), strip_hdr(r["nasc"]),
            num(r["les"]), num(r["f1"]), fl(r["tit"]),
            num(r["pfc"]), fl(r["total"])]


wb = Workbook()
HDR_FILL = PatternFill("solid", fgColor="1F4E78")
HDR_FONT = Font(bold=True, color="FFFFFF")


def sheet(title, rows, start=1):
    ws = wb.create_sheet(title)
    ws.append(HEAD)
    for i in rows:
        ws.append(i)
    for c in range(1, len(HEAD) + 1):
        cl = ws.cell(row=1, column=c)
        cl.fill, cl.font = HDR_FILL, HDR_FONT
        cl.alignment = Alignment(horizontal="center")
    ws.freeze_panes = "A2"
    widths = [10, 13, 10, 48, 17, 11, 13, 6, 8, 9, 6, 9]
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for r in ws.iter_rows(min_row=2, min_col=8, max_col=12):
        for c in r:
            c.alignment = Alignment(horizontal="center")
    return ws


wb.remove(wb.active)

sheet("AMPLA (510)", [row(i + 1, r) for i, r in enumerate(ampla)])
sheet("NEGRO (136)", [row(i + 1, r) for i, r in enumerate(neg_list)])
sheet("PCD (34)", [row(i + 1, r) for i, r in enumerate(pcd_list)])

aprovados = sorted(ampla + neg_list + pcd_list, key=lambda r: r["c"])
lista_de = {}
for r in ampla:
    lista_de[id(r)] = "AMPLA"
for r in neg_list:
    lista_de[id(r)] = "NEGRO"
for r in pcd_list:
    lista_de[id(r)] = "PcD"

ws = wb.create_sheet("APROVADOS (680)")
ws.append(HEAD[:4] + ["LISTA"] + HEAD[4:])
for i, r in enumerate(aprovados, 1):
    ws.append(row(i, r)[:4] + [lista_de[id(r)]] + row(i, r)[4:])
for c in range(1, 13):
    cl = ws.cell(row=1, column=c)
    cl.fill, cl.font = HDR_FILL, HDR_FONT
    cl.alignment = Alignment(horizontal="center")
ws.freeze_panes = "A2"
for i, w in enumerate([10, 13, 10, 48, 8, 17, 11, 13, 6, 8, 9, 6, 9], 1):
    ws.column_dimensions[get_column_letter(i)].width = w

ws = wb.create_sheet("GERAL (1865)")
ws.append(HEAD[:4] + ["LISTA"] + HEAD[4:])
for i, r in enumerate(g, 1):
    ws.append(row(i, r)[:4] + [lista_de.get(id(r), "—")] + row(i, r)[4:])
for c in range(1, 13):
    cl = ws.cell(row=1, column=c)
    cl.fill, cl.font = HDR_FILL, HDR_FONT
    cl.alignment = Alignment(horizontal="center")
ws.freeze_panes = "A2"
for i, w in enumerate([10, 13, 10, 48, 8, 17, 11, 13, 6, 8, 9, 6, 9], 1):
    ws.column_dimensions[get_column_letter(i)].width = w

ws = wb.create_sheet("RESUMO")
ws.column_dimensions["A"].width = 46
ws.column_dimensions["B"].width = 16
ws.column_dimensions["C"].width = 16
dados = [
    ("Cód. 10 – Socioeducador – Fortaleza", "", ""),
    ("", "", ""),
    ("LISTA", "QTD", "CORTE (nota)"),
    ("Ampla concorrência", len(ampla), ampla[-1]["total"]),
    ("Negro", len(neg_list), neg_list[-1]["total"]),
    ("PcD", len(pcd_list), pcd_list[-1]["total"]),
    ("TOTAL APROVADOS", 680, ""),
    ("", "", ""),
    ("Regra aplicada", "", ""),
    ("Classificação geral (1ª a 1865ª) ordenada por CLASS", "", ""),
    ("1ª a 510ª → AMPLA (qualquer segmento)", "", ""),
    ("A partir da 511ª: 136 Negros → lista NEGRO", "", ""),
    ("A partir da 511ª: 34 PcD → lista PcD", "", ""),
    ("Correspondência nas listas especiais oficiais:", "", ""),
    ("NEGRO = 64ª a 203ª da lista especial (Negro), 136 vagas", "", ""),
    ("PcD = 13ª a 46ª da lista especial (PcD), 34 vagas", "", ""),
    ("“PcD e Negro”: 5 entram na lista PcD (4 ocupariam vaga do NEGRO)", "", ""),
    ("Negros e PcD com nota dentro da ampla permanecem na AMPLA", "", ""),
    ("", "", ""),
    ("Segmentos na classificação geral", "QTD", ""),
]
for r in dados:
    ws.append(list(r))
for c in ("A3", "B3", "C3", "A9", "B20", "A14"):
    ws[c].font = Font(bold=True)
for i, (k, v) in enumerate(Counter(r["seg2"] for r in g).most_common()):
    ws.append([k, v, ""])

OUT = "classificacao_cotas_fortaleza_cod10.xlsx"
wb.save(OUT)
print("salvo:", OUT)

# ---- versao no formato do rascunho: NOME | CLASS | VAGA | NOTA ----
cls_neg = {r["pedido"]: num(r["cls"]) for r in recs if r["sec"] == NEG}
cls_pcd = {r["pedido"]: num(r["cls"]) for r in recs if r["sec"] == PCD}
assert all(r["pedido"] in cls_neg for r in neg_list), "negro fora da lista oficial"
assert all(r["pedido"] in cls_pcd for r in pcd_list), "pcd fora da lista oficial"

blocos = [
    ("AMPLA (510)", [(r["nome"], r["c"], i + 1, fl(r["total"]))
                     for i, r in enumerate(ampla)]),
    ("NEGRO (136)", [(r["nome"], cls_neg[r["pedido"]], i + 1, fl(r["total"]))
                     for i, r in enumerate(neg_list)]),
    ("PcD (34)", [(r["nome"], cls_pcd[r["pedido"]], i + 1, fl(r["total"]))
                  for i, r in enumerate(pcd_list)]),
]

wb2 = Workbook()
ws = wb2.active
ws.title = "Fortaleza 680"
bold = Font(bold=True)
cols = [1, 6, 11]
for (titulo, dados), c0 in zip(blocos, cols):
    ws.cell(row=1, column=c0, value=titulo).font = bold
    for j, h in enumerate(("NOME", "CLASS", "VAGA", "NOTA")):
        cl = ws.cell(row=2, column=c0 + j, value=h)
        cl.font = HDR_FONT
        cl.fill = HDR_FILL
        cl.alignment = Alignment(horizontal="center")
    for i, (nome, cls, vaga, nota) in enumerate(dados, start=3):
        ws.cell(row=i, column=c0, value=nome)
        ws.cell(row=i, column=c0 + 1, value=cls)
        ws.cell(row=i, column=c0 + 2, value=vaga)
        ws.cell(row=i, column=c0 + 3, value=nota)
for c0, w in zip(cols, (48, 8, 8, 9)):
    ws.column_dimensions[get_column_letter(c0)].width = w
    ws.column_dimensions[get_column_letter(c0 + 1)].width = w + 1
    ws.column_dimensions[get_column_letter(c0 + 2)].width = w + 1
    ws.column_dimensions[get_column_letter(c0 + 3)].width = w + 1
ws.freeze_panes = "A3"

RASC = "classificação final cotas.xlsx"
if os.path.exists(RASC) and not os.path.exists(BKP):
    shutil.copy2(RASC, BKP)
    print("backup do rascunho:", BKP)
try:
    wb2.save(RASC)
    print("salvo:", RASC, "(3 blocos: AMPLA/NEGRO/PcD)")
except PermissionError:
    print("NAO FOI POSSIVEL salvar", RASC, "- feche o arquivo no Excel e rode de novo")
print("AMPLA", len(ampla), "| NEGRO", len(neg_list), "| PcD", len(pcd_list),
      "| distintos", len(set(todos)))
print("cortes: ampla", ampla[-1]["total"], "| negro", neg_list[-1]["total"],
      "| pcd", pcd_list[-1]["total"])
print("segmentos ampla:", Counter(r["seg2"] for r in ampla))
