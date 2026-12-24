"""Base canônica da auditoria do concurso SEAS (Socioeducador).

Fontes oficiais (preservadas, não substituídas):
  - Edital nº 01/2024 – SEAS/SPS (DOE CE 27/03/2024, Série 3, Ano XVI nº 058)
  - Edital nº 05/2026 – SEAS/SPS (resultado final, DOE CE 27/03/2026)
  - Edital nº 06/2026 – SEAS/SPS (homologação, DOE CE 10/04/2026)
  - Ato de nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102)
  - Edital nº 12/2026 – SEAS/SPS (T2 oficial, DOE CE 21/12/2026, pp. 184-187)

Normalização de parsed.json:
  parsed.json foi extraído do DOE de 27/03/2026 (76 páginas) e contém 3.121
  registros, dos quais 9 apresentam colunas coladas por quebra de linha no PDF.
  Oito são reparados com conferência integral no texto do DOE; o nono é ruído
  de um extrato de contrato adjacente e é descartado com registro explícito.
  Nenhum dado é inventado: cada reparo é rastreável ao DOE.
"""

import json
import os
import re
from collections import defaultdict

BASE = os.path.dirname(os.path.abspath(__file__))

# Vagas ofertadas (Anexo I do Edital nº 01/2024): AMPLA, NEGRO, PCD, TOTAL
VAGAS = {
    "FORTALEZA": {"cod": "10", "NA": 510, "NN": 136, "NP": 34, "NV": 680},
    "JUAZEIRO DO NORTE": {"cod": "11", "NA": 107, "NN": 28, "NP": 7, "NV": 142},
    "SOBRAL": {"cod": "12", "NA": 107, "NN": 28, "NP": 7, "NV": 142},
}
CIDADE_POR_COD = {v["cod"]: k for k, v in VAGAS.items()}

# Reparos de quebra de coluna no parsed.json, conferidos no DOE 27/03/2026.
# chave: (tipo_lista, cidade, pedido) -> campos corrigidos
REPAROS = {
    ("NEGRO", "FORTALEZA", 24396): dict(cls=1, nome="Tatiane Oliveira Ribeiro", seg="Negro"),
    ("NEGRO", "JUAZEIRO DO NORTE", 857): dict(cls=1, nome="Jose Wiyuron Lopes Figueiredo", seg="Negro"),
    ("PCD", "JUAZEIRO DO NORTE", 15895): dict(cls=1, nome="Matheus Bezerra de Macedo", seg="PcD"),
    ("GERAL", "SOBRAL", 11843): dict(cls=1, nome="Rosimeire Martins de Castro", seg="Ampla"),
    ("GERAL", "SOBRAL", 23791): dict(cls=344, nome="Roberlano Linhares Braga", seg="Negro"),
    ("NEGRO", "SOBRAL", 23791): dict(cls=62, nome="Roberlano Linhares Braga", seg="Negro"),
    ("PCD", "SOBRAL", 26392): dict(cls=1, nome="Francisco Daelson Laureano Pinheiro", seg="PcD"),
    ("PCD", "SOBRAL", 2465): dict(cls=8, nome="Valmor Tarcio dos Santos Luz", seg="PcD e Negro", geral_cls=323, negro_cls=45),
}
DESCARTADOS = [
    dict(motivo="Ruído de extrato de aditivo contratual colado à listagem PcD Sobral (DOE p. 208)",
         pedido_bruto=6, sec="Listagem de Classificação Especial (PcD) – Cód. 12")
]


def _tipo(sec):
    if "Classifica" in sec and "Geral" in sec:
        return "GERAL"
    if "Especial (Negro)" in sec:
        return "NEGRO"
    if "Especial (PcD)" in sec:
        return "PCD"
    return None


def _cidade(sec):
    m = re.search(r"C.d. (\d+)", sec)
    return CIDADE_POR_COD.get(m.group(1)) if m else None


def _cls(valor):
    s = str(valor)
    if s.startswith("CLASS"):
        return 1
    m = re.match(r"\s*(\d+)", s)
    return int(m.group(1)) if m else None


def _nome(valor):
    s = str(valor)
    return s[5:].strip() if s.startswith("NOME ") else s.strip()


def _flags(seg):
    """No PDF, a quebra de linha de 'PcD e Negro' faz o extrator capturar apenas
    'e Negro' ou 'E NEGRO' na coluna SEGMENTO; a condição dual é confirmada pela
    presença simultânea nas listas especiais NEGRO e PCD (ver carregar)."""
    s = str(seg).lower()
    return ("negro" in s, "pcd" in s or "e negro" in s)


def carregar():
    """Retorna dict com listas canônicas e metadados de reparo."""
    raw = json.load(open(os.path.join(BASE, "parsed.json"), encoding="utf-8"))
    listas = defaultdict(list)
    reparados = []
    descartados = []
    for r in raw:
        tipo, cidade = _tipo(r["sec"]), _cidade(r["sec"])
        ped, cls = r["pedido"], _cls(r["cls"])
        if tipo is None or cidade is None or not isinstance(ped, int) or ped > 100000:
            descartados.append(dict(pedido=ped, sec=r["sec"], cls=r["cls"], nome=_nome(r["nome"])[:80]))
            continue
        key = (tipo, cidade, ped)
        fix = REPAROS.get(key)
        if cls is None or (fix is None and (str(r["cod"]) not in ("10", "11", "12") or str(r["cls"]).strip() != str(cls))):
            if fix is None:
                descartados.append(dict(pedido=ped, sec=r["sec"], cls=r["cls"], nome=_nome(r["nome"])[:80]))
                continue
        rec = dict(
            tipo=tipo, city=cidade, pedido=ped,
            cls=fix["cls"] if fix else cls,
            nome=fix["nome"] if fix else _nome(r["nome"]),
            seg=fix["seg"] if fix else str(r["seg"]).strip(),
            total=str(r.get("total", "")),
            page=r.get("page"),
        )
        rec["is_negro"], rec["is_pcd"] = _flags(rec["seg"])
        if fix:
            rec["reparo"] = True
            reparados.append(dict(tipo=tipo, city=cidade, pedido=ped, cls=rec["cls"], nome=rec["nome"]))
        listas[(tipo, cidade)].append(rec)

    for k in listas:
        listas[k].sort(key=lambda x: (x["cls"], x["pedido"]))

    # Condição de cota confirmada por presença nas listas especiais oficiais
    neg_ids = {(r["city"], r["pedido"]) for city in VAGAS for r in listas[("NEGRO", city)]}
    pcd_ids = {(r["city"], r["pedido"]) for city in VAGAS for r in listas[("PCD", city)]}
    for k, rows in listas.items():
        for r in rows:
            key = (r["city"], r["pedido"])
            r["is_negro"] = key in neg_ids or r["is_negro"]
            r["is_pcd"] = key in pcd_ids or r["is_pcd"]

    t1_fort = json.load(open(os.path.join(BASE, "t1_doe.json"), encoding="utf-8"))
    t1_cid = json.load(open(os.path.join(BASE, "t1_cidades.json"), encoding="utf-8"))
    t1 = [dict(city="FORTALEZA", turma="T1", pedido=r["pedido"], nome=r["nome"],
               seg=r["seg"], cls=r["class"], pag=r["pag"]) for r in t1_fort]
    for cid, rows in t1_cid.items():
        if cid == "fortaleza":
            continue
        city = "SOBRAL" if cid == "sobral" else "JUAZEIRO DO NORTE"
        for r in rows:
            t1.append(dict(city=city, turma="T1", pedido=r["pedido"], nome=r["nome"],
                           seg=r["seg"], cls=r["cls"], pag=r["pag"]))

    t2raw = json.load(open(os.path.join(BASE, "t2_oficial_doe_2026_12_21.json"), encoding="utf-8"))
    t2 = [dict(city=r["city"], turma="T2", pedido=r["pedido"], nome=r["nome"],
               seg=r["seg"], cls=int(r["class"]), pag=r["page"])
          for r in t2raw["rows"]]

    return dict(
        listas=dict(listas),
        t1=t1,
        t2=t2,
        convocados=t1 + t2,
        reparos=reparados,
        descartados=descartados,
        fontes=dict(
            resultado_final="DOE CE 27/03/2026, Série 3 Ano XVIII nº 056, Edital nº 05/2026 (pp. 1-76)",
            t1="DOE CE 09/06/2026, Série 3 nº 102 (Ato de Nomeação)",
            t2=t2raw["source"],
            t2_edital=t2raw["edital"],
        ),
    )


def por_pedido(d):
    return {(r["city"], r["pedido"]): r for city in VAGAS for r in d["listas"][("GERAL", city)]}
