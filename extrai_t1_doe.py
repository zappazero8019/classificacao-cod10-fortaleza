import re, sys, json, os
from collections import Counter
import pdfplumber

sys.stdout.reconfigure(encoding="utf-8")
os.chdir(os.path.dirname(os.path.abspath(__file__)))

SRC = r"C:\Users\Samuel\Downloads\T1 DOE.pdf"
GEN = "Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza"
NEG = "Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza"
PCD = "Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza"


def num(s):
    m = re.findall(r"\d+", s or "")
    return int(m[-1]) if m else None


recs = json.load(open("parsed.json", encoding="utf-8"))
g = {int(r["pedido"]): r for r in recs if r["sec"] == GEN}
negcls = {int(r["pedido"]): num(r["cls"]) for r in recs if r["sec"] == NEG}
pcdcls = {int(r["pedido"]): num(r["cls"]) for r in recs if r["sec"] == PCD}
peds = set(g)

rows = []          # (pagina, pedido, nome, classe_publicada, segmento_publicado)
secao = None
with pdfplumber.open(SRC) as pdf:
    for pi, pg in enumerate(pdf.pages, 1):
        for ln in (pg.extract_text() or "").split("\n"):
            m = re.match(r"^(\d{1,5})\s+(.+?)\s+(\d+)º Class\s+([A-Za-z]+)\s*$", ln)
            if m:
                ped = int(m.group(1))
                if ped in peds:
                    rows.append((pi, ped, m.group(2), int(m.group(3)), m.group(4).upper()))
                    continue
            m2 = re.match(r"^Cargo:\s*(.+)$", ln)
            if m2:
                secao = m2.group(1).strip()

print("linhas lidas:", len(rows))
print("paginas:", Counter(r[0] for r in rows))
print("segmentos publicados:", Counter(r[4] for r in rows))
print("unicos:", len({r[1] for r in rows}))

# blocos
prev = None
for i, r in enumerate(rows):
    if r[4] != prev:
        print("  idx %3d  p%d  %s  class=%d  %s" % (i, r[0], r[4], r[3], r[2]))
        prev = r[4]

# ordem: ampla 1..N, depois negros, depois pcd
amplas = [r for r in rows if r[4] == "AMPLA"]
negros = [r for r in rows if r[4] == "NEGRO"]
pcds = [r for r in rows if r[4] == "PCD"]
print("\nampla: n=%d class %d..%d" % (len(amplas), min(r[3] for r in amplas), max(r[3] for r in amplas)))
print("negro: n=%d class %d..%d" % (len(negros), min(r[3] for r in negros), max(r[3] for r in negros)))
print("pcd:   n=%d class %d..%d" % (len(pcds), min(r[3] for r in pcds), max(r[3] for r in pcds)))

print("\ncross-check com listas especiais oficiais:")
print("  ampla-block segmento real:", dict(Counter(g[r[1]]["seg"].strip().upper() for r in amplas)))
print("  negro-block classe negros oficiais:", sorted(r[3] for r in negros)[:3], "...",
      sorted(r[3] for r in negros)[-3:])
print("  pcd-block classe pcd oficiais:", sorted(r[3] for r in pcds))
print("  divergencia class publicada x oficial (negro):",
      [(r[3], negcls.get(r[1]), r[2]) for r in negros if negcls.get(r[1]) != r[3]][:10])
print("  divergencia class publicada x oficial (pcd):",
      [(r[3], pcdcls.get(r[1]), r[2]) for r in pcds if pcdcls.get(r[1]) != r[3]][:10])

json.dump([{"pag": r[0], "pedido": r[1], "nome": r[2], "class": r[3], "seg": r[4]} for r in rows],
          open("t1_doe.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("\nsalvo t1_doe.json")
