"""Motor determinístico e reproduzível da auditoria do item 74 do Edital nº 01/2024.

EXECUÇÃO:  python auditoria_item74.py
SAÍDAS:    dados_auditoria.json + auditoria_lista_a.csv / _b.csv / _c.csv

MODELO A — prática oficial (T1 + T2 Oficial), reproduzido integralmente:
  Para cada município e turma, com os 8 desistentes documentados excluídos,
  preenchem-se os blocos AMPLA / NEGRO / PCD nos quantitativos publicados,
  percorrendo-se, nessa ordem, as listas GERAL / NEGRO / PCD, sem reaproveitar
  pedido já alocado. Este algoritmo reproduz 535/535 (Fortaleza), 122/122
  (Juazeiro) e 85/85 (Sobral) convocações oficiais, sem qualquer divergência.

MODELO B — aplicação literal do item 74 ("candidatos negros aprovados dentro do
  número de vagas ofertadas para ampla concorrência não serão computados para
  efeito do preenchimento das vagas reservadas para candidatos negros"):
  A faixa AMPLA é o conjunto dos primeiros NA classificados da GERAL (item 61 +
  Anexo I); nenhum deles entra na reserva NEGRO. Os blocos NEGRO e PCD são
  preenchidos, na ordem de classificação, apenas por candidatos com classificação
  geral > NA, preservando-se os quantitativos oficiais por turma e a regra de não
  dupla contabilização. Duas leituras para o candidato dual (PcD e Negro):
    B1 — item 73 literal: dual concorre a PCD + AMPLA, não à reserva NEGRO;
    B2 — item 144 + prática oficial: dual concorre à reserva NEGRO (exclusiva),
         não sendo contabilizado também na reserva PCD.

LISTAS NOMINAIS:
  A — todos os negros convocados em T1/T2 oficial, com classificação geral,
      classificação na lista NEGRO/PCD, segmento publicado e enquadramento.
  B — convocados oficiais que, pela classificação geral, pertencem à faixa AMPLA
      (inclui os 41 negros publicados no bloco NEGRO com geral <= NA).
  C — candidatos negros que passam a ser convocados no Modelo B1 e não foram
      convocados oficialmente em T1/T2 (prejuízo potencial sob a leitura literal).

Nenhum dado oficial é alterado; todo reparo de parsed.json está documentado em
dados_canonicos.py e rastreado ao DOE CE de 27/03/2026.
"""

import ast
import csv
import json
import os
from collections import Counter, defaultdict

from dados_canonicos import BASE, VAGAS, carregar

CIDADES = ["FORTALEZA", "JUAZEIRO DO NORTE", "SOBRAL"]
TURMAS = ["T1", "T2"]
CID_KEY = {"FORTALEZA": "fortaleza", "JUAZEIRO DO NORTE": "juazeiro", "SOBRAL": "sobral"}


def desistentes():
    tree = ast.parse(open(os.path.join(BASE, "exporta_t2.py"), encoding="utf-8").read())
    return next(
        ast.literal_eval(n.value)
        for n in tree.body
        if isinstance(n, ast.Assign) and any(getattr(t, "id", None) == "DESISTENTES" for t in n.targets)
    )


def _blocos(d, city, turma):
    rows = [r for r in d["convocados"] if r["city"] == city and r["turma"] == turma]
    return Counter(r["seg"] for r in rows), rows


def _pools(d, city, cenario):
    """Pools por segmento sob o Modelo B (faixa AMPLA integral)."""
    cfg = VAGAS[city]
    NA = cfg["NA"]
    g = d["listas"][("GERAL", city)]
    ampla = [r for r in g if r["cls"] <= NA]
    resto = [r for r in g if r["cls"] > NA]
    dual = lambda r: r["is_negro"] and r["is_pcd"]
    if cenario == "B1":
        negro = [r for r in resto if r["is_negro"] and not dual(r)]
        pcd = [r for r in resto if r["is_pcd"]]
    elif cenario == "B2":
        negro = [r for r in resto if r["is_negro"]]
        pcd = [r for r in resto if r["is_pcd"] and not dual(r)]
    else:
        raise ValueError(cenario)
    return {"AMPLA": ampla, "NEGRO": negro, "PCD": pcd,
            "neg_cls": {r["pedido"]: r["cls"] for r in d["listas"][("NEGRO", city)]},
            "pcd_cls": {r["pedido"]: r["cls"] for r in d["listas"][("PCD", city)]}}


def modelo_a(d):
    """Reprodução determinística do oficial; retorna (linhas, checagem)."""
    des = desistentes()
    saida, checagem = [], []
    for city in CIDADES:
        used = set(des[CID_KEY[city]].keys())
        for turma in TURMAS:
            blocos, real = _blocos(d, city, turma)
            pred = []
            for seg, lista in (("AMPLA", "GERAL"), ("NEGRO", "NEGRO"), ("PCD", "PCD")):
                n = blocos[seg]
                taken = 0
                for r in d["listas"][(lista, city)]:
                    if taken >= n:
                        break
                    if r["pedido"] in used:
                        continue
                    pred.append(dict(
                        city=city, turma=turma, pedido=r["pedido"], nome=r["nome"],
                        seg=seg, cls_lista=r["cls"], cls_geral=None,
                    ))
                    used.add(r["pedido"])
                    taken += 1
            geral = {r["pedido"]: r["cls"] for r in d["listas"][("GERAL", city)]}
            for r in pred:
                r["cls_geral"] = geral[r["pedido"]]
            real_set = {(r["seg"], r["pedido"]) for r in real}
            pred_set = {(r["seg"], r["pedido"]) for r in pred}
            checagem.append(dict(cidade=city, turma=turma, oficial=len(real_set),
                                 reproduzido=len(real_set & pred_set),
                                 diferencas=len(real_set ^ pred_set),
                                ok=(real_set == pred_set)))
            saida.extend(pred)
    return saida, checagem


def modelo_b(d, cenario="B1"):
    """Aplicação literal do item 74 preservando blocos/desistentes oficiais."""
    des = desistentes()
    saida = []
    for city in CIDADES:
        pl = _pools(d, city, cenario)
        used = set(des[CID_KEY[city]].keys())
        for turma in TURMAS:
            blocos, _ = _blocos(d, city, turma)
            for seg in ("AMPLA", "NEGRO", "PCD"):
                n, taken = blocos[seg], 0
                for r in pl[seg]:
                    if taken >= n:
                        break
                    if r["pedido"] in used:
                        continue
                    saida.append(dict(
                        city=city, turma=turma, pedido=r["pedido"], nome=r["nome"],
                        seg=seg, cls_geral=r["cls"], cls_lista=r["cls"],
                    ))
                    used.add(r["pedido"])
                    taken += 1
    return saida


def _evidencia(r, d):
    if r["turma"] == "T1":
        return f"Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. {r.get('pag', '?')}"
    return f"Edital nº 12/2026 (DOE CE 21/12/2026, pp. 184-187) — p. {r.get('pag') or '?'}"


def _enriquecer(r, d):
    city = r["city"]
    pl = _pools(d, city, "B2")
    oficial = next((x for x in d["convocados"] if x["city"] == city and x["pedido"] == r["pedido"]), None)
    geral = next((x for x in d["listas"][("GERAL", city)] if x["pedido"] == r["pedido"]), None)
    return dict(
        pedido=r["pedido"], nome=r["nome"], cidade=city,
        classificacao_geral=geral["cls"] if geral else r["cls_geral"],
        classificacao_negro=pl["neg_cls"].get(r["pedido"]),
        classificacao_pcd=pl["pcd_cls"].get(r["pedido"]),
        segmento_declarado_geral=geral["seg"] if geral else "",
        turma=r["turma"], tratamento_oficial=oficial["seg"] if oficial else "NÃO CONVOCADO",
        dentro_vagas_ampla=(geral["cls"] if geral else r["cls_geral"]) <= VAGAS[city]["NA"],
        evidencia=_evidencia(oficial, d) if oficial else "Ausente de T1 e T2 Oficial",
    )


def listas_nominais(d, mb1):
    neg = {c: {r["pedido"] for r in d["listas"][("NEGRO", c)]} for c in CIDADES}
    of = {(r["city"], r["pedido"]): r for r in d["convocados"]}
    b1 = {(r["city"], r["pedido"]): r for r in mb1}

    lista_a, lista_b, lista_c = [], [], []
    for r in d["convocados"]:
        c, ped = r["city"], r["pedido"]
        e = _enriquecer(r, d)
        is_neg = ped in neg[c]
        if is_neg:
            if e["dentro_vagas_ampla"] and r["seg"] == "NEGRO":
                analise = "Divergência sob leitura literal: computado na reserva NEGRO com geral <= NA (item 74)"
            elif e["dentro_vagas_ampla"] and r["seg"] == "PCD":
                analise = "PCD (dual PcD+Negro; item 73: PCD + ampla, sem dupla contagem)"
            elif e["dentro_vagas_ampla"]:
                analise = "AMPLA (dentro das vagas de ampla concorrência)"
            else:
                analise = "NEGRO (reserva; fora da faixa AMPLA, conforme item 74)"
            lista_a.append(dict(**e, negro=True,
                                tratamento_conforme_analise=analise,
                                divergencia_item74_literal=bool(e["dentro_vagas_ampla"] and r["seg"] == "NEGRO")))
        if e["dentro_vagas_ampla"]:
            fund = ("Item 74: negro aprovado na faixa AMPLA não pode ser computado na reserva NEGRO"
                    if is_neg else "Anexo I + ordem de classificação geral (faixa AMPLA)")
            lista_b.append(dict(**e, negro=is_neg, pcd=e["classificacao_pcd"] is not None,
                                fundamentacao=fund,
                                publicado_fora_da_faixa_ampla=(r["seg"] != "AMPLA")))
    for r in mb1:
        c, ped = r["city"], r["pedido"]
        if ped not in neg[c] or (c, ped) in of:
            continue
        e = _enriquecer(r, d)
        lista_c.append(dict(**e, negro=True,
                            tratamento_conforme_analise=f"MODELO B1 / {r['turma']} ({r['seg']})",
                            situacao_efetiva="Não convocado em T1 nem T2 Oficial",
                            situacao_cenario_literal=f"Convocado em {r['turma']} — {r['seg']} (Modelo B1)",
                            observacao="Prejuízo potencial apenas sob a leitura literal do item 74"))
    return lista_a, lista_b, lista_c


def comparar(d, ma, mb1, mb2):
    res = {}
    for city in CIDADES:
        cfg = VAGAS[city]
        g = {r["pedido"]: r["cls"] for r in d["listas"][("GERAL", city)]}
        neg = {r["pedido"] for r in d["listas"][("NEGRO", city)]}
        for turma in TURMAS:
            blocos, off = _blocos(d, city, turma)
            a = [r for r in ma if r["city"] == city and r["turma"] == turma]
            b1 = [r for r in mb1 if r["city"] == city and r["turma"] == turma]
            b2 = [r for r in mb2 if r["city"] == city and r["turma"] == turma]
            ka = {r["pedido"] for r in a}
            k1, k2 = {r["pedido"] for r in b1}, {r["pedido"] for r in b2}
            res[f"{city}|{turma}"] = dict(
                vagas={"AMPLA": cfg["NA"], "NEGRO": cfg["NN"], "PCD": cfg["NP"]},
                oficial={s: blocos[s] for s in ("AMPLA", "NEGRO", "PCD")},
                modelo_B1={s: sum(1 for r in b1 if r["seg"] == s) for s in ("AMPLA", "NEGRO", "PCD")},
                modelo_B2={s: sum(1 for r in b2 if r["seg"] == s) for s in ("AMPLA", "NEGRO", "PCD")},
                negros_na_faixa_ampla=sum(1 for r in g if r <= cfg["NA"] and next(p for p, c in g.items() if c == r) in neg),
                negros_reserva_oficial=blocos["NEGRO"],
                negros_reserva_dentro_faixa_ampla=sum(1 for r in off if r["seg"] == "NEGRO" and r["pedido"] in neg and g[r["pedido"]] <= cfg["NA"]),
                negros_reserva_fora_faixa_ampla=sum(1 for r in off if r["seg"] == "NEGRO" and r["pedido"] in neg and g[r["pedido"]] > cfg["NA"]),
                entraram_no_B1=len(k1 - ka), sairam_no_B1=len(ka - k1),
                entraram_no_B2=len(k2 - ka), sairam_no_B2=len(ka - k2),
                divergencia_entre_B1_e_B2=len(k1 ^ k2),
                total_convocados=len(off),
            )
    return res


def main():
    d = carregar()
    ma, checagem = modelo_a(d)
    mb1, mb2 = modelo_b(d, "B1"), modelo_b(d, "B2")
    A, B, C = listas_nominais(d, mb1)
    comp = comparar(d, ma, mb1, mb2)

    out = dict(
        fontes=d["fontes"], vagas=VAGAS, reparos=d["reparos"], descartados=d["descartados"],
        reprodutibilidade_oficial=checagem,
        lista_a=A, lista_b=B, lista_c=C,
        modelo_A=ma, modelo_B1=mb1, modelo_B2=mb2,
        comparacao=comp,
    )
    with open(os.path.join(BASE, "dados_auditoria.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    for name, rows in (("a", A), ("b", B), ("c", C)):
        with open(os.path.join(BASE, f"auditoria_lista_{name}.csv"), "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)

    print("REPRODUÇÃO OFICIAL:", [(c["cidade"], c["turma"], c["ok"]) for c in checagem])
    print("Lista A", len(A), "(divergências item 74 literal:", sum(1 for r in A if r["divergencia_item74_literal"]), ")")
    print("Lista B", len(B), "(publicados fora da faixa AMPLA:", sum(1 for r in B if r["publicado_fora_da_faixa_ampla"]), ")")
    print("Lista C", len(C))
    for k, v in comp.items():
        print(k, "B1 dif", v["entraram_no_B1"], "/", v["sairam_no_B1"],
              "B2 dif", v["entraram_no_B2"], "/", v["sairam_no_B2"],
              "B1xB2", v["divergencia_entre_B1_e_B2"])


if __name__ == "__main__":
    main()
