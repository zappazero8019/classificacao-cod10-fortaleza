import json, re
from collections import Counter

recs = json.load(open("parsed.json", encoding="utf-8"))


def num(s):
    m = re.findall(r"\d+", s or "")
    return int(m[-1]) if m else None


GEN = "Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza"
NEG = "Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza"
PCD = "Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza"

g = sorted([r for r in recs if r["sec"] == GEN], key=lambda r: num(r["cls"]))
for r in g:
    r["c"] = num(r["cls"])
    r["nota"] = float((r["total"] or "0").replace(",", "."))

neg_oficial = {r["pedido"]: r for r in recs if r["sec"] == NEG}
pcd_oficial = {r["pedido"]: r for r in recs if r["sec"] == PCD}
print("oficiais: negro", len(neg_oficial), "| pcd", len(pcd_oficial))

# validacao: cruzar pedidos do geral com as listas especiais
gneg = [r for r in g if "NEGRO" in r["seg"].upper()]
gpcd = [r for r in g if "PCD" in r["seg"].upper() or r["seg"].strip().lower() == "e negro"]
print("geral->negros", len(gneg), "| geral->pcd", len(gpcd))
print("pedidos neg faltando na lista oficial:",
      sum(1 for r in gneg if r["pedido"] not in neg_oficial))
print("pedidos pcd faltando na lista oficial:",
      sum(1 for r in gpcd if r["pedido"] not in pcd_oficial))

# conferencia de nomes entre geral e lista oficial de negros
dif = [r for r in gneg if r["pedido"] in neg_oficial
       and r["nome"].upper().replace(" ", "") !=
       neg_oficial[r["pedido"]]["nome"].upper().replace(" ", "")]
print("divergencias de nome (geral x oficial negro):", len(dif))
for r in dif[:5]:
    print("   ", r["nome"], "||", neg_oficial[r["pedido"]]["nome"])

print("nomes vazios no geral:", sum(1 for r in g if not r["nome"].strip()))
print("segmentos:", Counter(r["seg"].strip() for r in g))
