# -*- coding: utf-8 -*-
"""Gera o relatório independente da auditoria do item 74 do Edital nº 01/2024.

SAÍDAS (a partir de dados_auditoria.json / dados_canonicos.py, sem editar dados oficiais):
  1. relatorio_auditoria_item74.md      — relatório completo (entregável independente)
  2. relatorio_item74_fragment.html     — painel "RELATÓRIO DE AUDITORIA (Item 74)" para
                                          incorporação no fim de index.html, com:
                                          (i) bloco OFICIAL; (ii) bloco PROJEÇÃO com simulador
                                          interativo (Modo A / B1 / B2, campos numéricos de
                                          vagas, seletor de turma e persistência em
                                          localStorage); (iii) CONCLUSÃO JURÍDICA.

LINGUAGEM OBRIGATÓRIA: "indício de desconformidade", "possível erro de contabilização",
"prejuízo potencial". NÃO se afirma fraude, dolo ou ilegalidade definitiva.
EXECUÇÃO: py -3 gera_relatorio_item74.py
"""

import html
import json
import os
from collections import Counter, defaultdict

from dados_canonicos import BASE, VAGAS, carregar

OUT_MD = os.path.join(BASE, "relatorio_auditoria_item74.md")
OUT_FRAG = os.path.join(BASE, "relatorio_item74_fragment.html")

CIDADES = ["FORTALEZA", "JUAZEIRO DO NORTE", "SOBRAL"]
TURMAS = ["T1", "T2"]
ROTULO = {
    "FORTALEZA": "Fortaleza (Cód. 10)",
    "JUAZEIRO DO NORTE": "Juazeiro do Norte (Cód. 11)",
    "SOBRAL": "Sobral (Cód. 12)",
}
NOME_EDITAL = ("AUDITORIA DO CONCURSO SEAS — POSSÍVEL DESCUMPRIMENTO DO ITEM 74 "
               "E IMPACTOS NA RESERVA DE VAGAS")
AVISO = ("Este relatório é uma auditoria independente e reproduzível. Não substitui documento "
         "oficial, não altera dados históricos e NÃO conclui por fraude, dolo ou ilegalidade "
         "definitiva. O que se identifica é um <b>indício de desconformidade</b> entre a prática "
         "de convocação oficial e a leitura literal do item 74 do Edital nº 01/2024 e do art. 1º, "
         "§ 3º, da Lei estadual nº 17.432/2021, materializado em um <b>possível erro de "
         "contabilização</b> que produziria <b>prejuízo potencial</b> a candidatos negros. As duas "
         "leituras possíveis do item 74 são apresentadas e confrontadas na Parte VI.")

# ----------------------------------------------------------------------------- dados


def carregar_tudo():
    with open(os.path.join(BASE, "dados_auditoria.json"), encoding="utf-8") as f:
        d = json.load(f)
    return d


def tabela_md(cols, rows):
    out = ["| " + " | ".join(cols) + " |",
           "|" + "|".join(["---"] * len(cols)) + "|"]
    for r in rows:
        out.append("| " + " | ".join(str(x) for x in r) + " |")
    return "\n".join(out)


def tabela_html(cols, rows, cls="t pequena"):
    h = [f'<table class="{cls}"><thead><tr>' + "".join(f"<th>{c}</th>" for c in cols) +
         "</tr></thead><tbody>"]
    for r in rows:
        h.append("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>")
    h.append("</tbody></table>")
    return "".join(h)


def fmt_th(n):
    return f"{n:,}".replace(",", ".")


def cortes_turma(modelo_a):
    """Última classificação geral convocada por segmento em cada cidade/turma."""
    res = {}
    for city in CIDADES:
        for tu in TURMAS:
            rows = [r for r in modelo_a if r["city"] == city and r["turma"] == tu]
            res[(city, tu)] = {s: max((r["cls_geral"] for r in rows if r["seg"] == s), default=None)
                               for s in ("AMPLA", "NEGRO", "PCD")}
    return res


def diff_turma(mb1, mb2, city, tu):
    a = {r["pedido"]: r for r in mb1 if r["city"] == city and r["turma"] == tu}
    b = {r["pedido"]: r for r in mb2 if r["city"] == city and r["turma"] == tu}
    so_b1 = [(a[p]["nome"], a[p]["seg"], p) for p in sorted(set(a) - set(b), key=lambda p: a[p]["cls_geral"])]
    so_b2 = [(b[p]["nome"], b[p]["seg"], p) for p in sorted(set(b) - set(a), key=lambda p: b[p]["cls_geral"])]
    return so_b1, so_b2


def entradas_saidas(ma, mb1, city, tu):
    A = {r["pedido"]: r for r in ma if r["city"] == city and r["turma"] == tu}
    B = {r["pedido"]: r for r in mb1 if r["city"] == city and r["turma"] == tu}
    ent = [(B[p]["nome"], B[p]["seg"], B[p]["cls_geral"], p) for p in sorted(set(B) - set(A), key=lambda p: B[p]["cls_geral"])]
    sai = [(A[p]["nome"], A[p]["seg"], A[p]["cls_geral"], p) for p in sorted(set(A) - set(B), key=lambda p: A[p]["cls_geral"])]
    return ent, sai


def dados_simulador(d):
    """JSON compacto para o simulador interativo (Mesmo algoritmo de auditoria_item74.py)."""
    dd = carregar()
    des = _desistentes(dd)
    data = {}
    for city in CIDADES:
        geral = [[r["pedido"], r["nome"], r["cls"], 1 if r["is_negro"] else 0, 1 if r["is_pcd"] else 0]
                 for r in dd["listas"][("GERAL", city)]]
        blocos = {}
        for tu in TURMAS:
            blocos[tu] = {s: sum(1 for r in d["modelo_A"] if r["city"] == city and r["turma"] == tu and r["seg"] == s)
                          for s in ("AMPLA", "NEGRO", "PCD")}
        data[city] = dict(
            geral=geral,
            negro=[r["pedido"] for r in dd["listas"][("NEGRO", city)]],
            pcd=[r["pedido"] for r in dd["listas"][("PCD", city)]],
            des=sorted(des[city]),
            blocos=blocos,
            vagas=dict(VAGAS[city]),
        )
    return data


def _desistentes(dd):
    import ast
    tree = ast.parse(open(os.path.join(BASE, "exporta_t2.py"), encoding="utf-8").read())
    raw = next(ast.literal_eval(n.value) for n in tree.body
               if isinstance(n, ast.Assign) and any(getattr(t, "id", None) == "DESISTENTES" for t in n.targets))
    key = {"fortaleza": "FORTALEZA", "juazeiro": "JUAZEIRO DO NORTE", "sobral": "SOBRAL"}
    return {key[k]: set(v.keys()) for k, v in raw.items()}


# ----------------------------------------------------------------------------- relatório


def gerar():
    d = carregar_tudo()
    A, B, C = d["lista_a"], d["lista_b"], d["lista_c"]
    ma, mb1, mb2 = d["modelo_A"], d["modelo_B1"], d["modelo_B2"]
    comp = d["comparacao"]
    repro = d["reprodutibilidade_oficial"]
    cortes = cortes_turma(ma)

    div41 = [r for r in A if r["divergencia_item74_literal"]]
    fora44 = [r for r in B if r["publicado_fora_da_faixa_ampla"]]
    n_div = len(div41)
    n_fora = len(fora44)
    n_c = len(C)
    n_b1b2 = sum(v["divergencia_entre_B1_e_B2"] for v in comp.values())
    assert (n_div, n_fora, n_c, n_b1b2) == (41, 44, 43, 20), (n_div, n_fora, n_c, n_b1b2)

    # ---- Parte III — matemática por cidade/turma
    linhas_mat = []
    for city in CIDADES:
        v = VAGAS[city]
        negros_faixa = sum(1 for r in d["modelo_B1"] if False)  # placeholder evitado abaixo
        for tu in TURMAS:
            c = comp[f"{city}|{tu}"]
            linhas_mat.append([
                ROTULO[city], tu, fmt_th(v["NA"]), fmt_th(v["NN"]), fmt_th(v["NP"]),
                fmt_th(c["oficial"]["AMPLA"]), fmt_th(c["oficial"]["NEGRO"]), fmt_th(c["oficial"]["PCD"]),
                fmt_th(cortes[(city, tu)]["AMPLA"]) if cortes[(city, tu)]["AMPLA"] else "—",
                fmt_th(c["negros_reserva_oficial"]),
                fmt_th(c["negros_reserva_dentro_faixa_ampla"]),
                fmt_th(c["negros_reserva_fora_faixa_ampla"]),
            ])

    # ---- Parte IV — quadros nominais
    t_div = [[ROTULO[r["cidade"]], r["turma"], r["pedido"], r["nome"], r["classificacao_geral"],
              r["classificacao_negro"], r["tratamento_oficial"], r["evidencia"]] for r in div41]
    t_fora = [[ROTULO[r["cidade"]], r["turma"], r["pedido"], r["nome"], r["classificacao_geral"],
               r["tratamento_oficial"],
               ("Item 73 — dual PcD+Negro (PCD + ampla)" if r["tratamento_oficial"] == "PCD"
                else "Item 74 — negro computado na reserva com geral ≤ NA")]
              for r in fora44]
    t_c = [[ROTULO[r["cidade"]], r["turma"], r["pedido"], r["nome"], r["classificacao_geral"],
            r["classificacao_negro"], r["situacao_efetiva"], r["situacao_cenario_literal"]]
           for r in C]

    b1b2_rows = []
    for city in CIDADES:
        for tu in TURMAS:
            so_b1, so_b2 = diff_turma(mb1, mb2, city, tu)
            if not so_b1 and not so_b2:
                continue
            for nome, seg, ped in so_b1:
                b1b2_rows.append([ROTULO[city], tu, "B1 (item 73 literal)", ped, nome, seg])
            for nome, seg, ped in so_b2:
                b1b2_rows.append([ROTULO[city], tu, "B2 (item 144/prática)", ped, nome, seg])

    contrafactual = []
    for city in CIDADES:
        for tu in TURMAS:
            ent, sai = entradas_saidas(ma, mb1, city, tu)
            for nome, seg, cg, ped in sai:
                contrafactual.append([ROTULO[city], tu, "SAIRIA", ped, nome, seg, cg])
            for nome, seg, cg, ped in ent:
                contrafactual.append([ROTULO[city], tu, "ENTRARIA", ped, nome, seg, cg])

    # ---- Parte V — comparativo
    t_comp = []
    for city in CIDADES:
        for tu in TURMAS:
            c = comp[f"{city}|{tu}"]
            t_comp.append([ROTULO[city], tu,
                           f'{c["oficial"]["AMPLA"]}/{c["oficial"]["NEGRO"]}/{c["oficial"]["PCD"]} = {c["total_convocados"]}',
                           f'{c["modelo_B1"]["AMPLA"]}/{c["modelo_B1"]["NEGRO"]}/{c["modelo_B1"]["PCD"]}',
                           f'{c["modelo_B2"]["AMPLA"]}/{c["modelo_B2"]["NEGRO"]}/{c["modelo_B2"]["PCD"]}',
                           c["entraram_no_B1"], c["sairam_no_B1"], c["entraram_no_B2"], c["sairam_no_B2"],
                           c["divergencia_entre_B1_e_B2"]])

    t_repro = [[ROTULO[r["cidade"]], r["turma"], r["oficial"], r["reproduzido"], r["diferencas"],
                "SIM" if r["ok"] else "NÃO"] for r in repro]

    t_reparos = [[f'{r["tipo"]} — {r["city"]}', r["pedido"], r["cls"], r["nome"]] for r in d["reparos"]]
    t_descartes = [["Ruído de extrato de aditivo contratual colado à listagem PcD Sobral "
                    "(DOE 27/03/2026, p. 208) — descartado com registro explícito",
                    r.get("pedido", ""), r.get("sec", "")] for r in d["descartados"]]

    lc_cidade = Counter(r["cidade"] for r in C)
    div_cidade = Counter(r["cidade"] for r in div41)
    fora_cidade = Counter((r["cidade"], r["tratamento_oficial"]) for r in fora44)

    # ======================================================================= MARKDOWN
    md = []
    md.append(f"# {NOME_EDITAL}")
    md.append("")
    md.append("**Socioeducador — Cód. 10 (Fortaleza), 11 (Juazeiro do Norte) e 12 (Sobral) · "
              "Edital nº 01/2024 – SEAS/SPS · Turma 1 (Ato de Nomeação, DOE CE 09/06/2026) · "
              "Turma 2 (Edital nº 12/2026, DOE CE 21/12/2026, pp. 184–187)**")
    md.append("")
    md.append(f"> **Aviso metodológico.** {AVISO.replace('<b>', '**').replace('</b>', '**')}")
    md.append("")
    md.append(f"Data da auditoria: 22/12/2026 · Motor: `auditoria_item74.py` · Base: `dados_canonicos.py` "
              f"· Reprodução do resultado oficial: **100%** nas 6 turmas/municípios.")
    md.append("")

    md.append("## PARTE I — OBJETO, FONTES OFICIAIS E METODOLOGIA")
    md.append("")
    md.append("### 1.1. Fontes oficiais preservadas (não alteradas)")
    md.append("")
    md.append(tabela_md(["Documento", "Referência"], [
        ["Edital nº 01/2024 – SEAS/SPS", "DOE CE 27/03/2024 (itens 61, 71–77, 144; Anexo I)"],
        ["Resultado final", d["fontes"]["resultado_final"]],
        ["Turma 1 (T1)", d["fontes"]["t1"] + " — 375 nomeados (Fortaleza 375) + Juazeiro 56 + Sobral 63"],
        ["Turma 2 (T2)", d["fontes"]["t2"] + " — Edital nº 12/2026 – SEAS/SPS: 248 convocados "
                                          "(Fortaleza 160 · Juazeiro do Norte 66 · Sobral 22)"],
    ]))
    md.append("")
    md.append("Vagas do Anexo I (Edital nº 01/2024):")
    md.append("")
    md.append(tabela_md(["Cidade", "AMPLA (NA)", "NEGRO (NN)", "PCD (NP)", "TOTAL (NV)"],
                        [[ROTULO[c], v["NA"], v["NN"], v["NP"], v["NV"]] for c, v in VAGAS.items()]))
    md.append("")
    md.append("### 1.2. Base canônica e reparos documentados")
    md.append("")
    md.append("A base `parsed.json` (DOE CE 27/03/2026) contém 3.121 registros brutos; após normalização "
              "foram mantidos **3.120 registros** (GERAL 1.865/362/344 · NEGRO 301/83/62 · PcD 80/15/8 por "
              "cidade). Nove linhas apresentavam colunas coladas por quebra de página do PDF: **8 reparos** "
              "conferidos integralmente no texto do DOE e **1 descarte documentado** (ruído de aditivo "
              "contratual). Nada foi inventado; todos os 742 convocados de T1+T2 constam da lista GERAL.")
    md.append("")
    md.append(tabela_md(["Lista/cidade", "Pedido", "Classe corrigida", "Nome"], t_reparos))
    md.append("")
    md.append(tabela_md(["Motivo do descarte", "Pedido bruto", "Seção"], t_descartes))
    md.append("")
    md.append("### 1.3. Reprodutibilidade do resultado oficial (Modelo A)")
    md.append("")
    md.append("Com os 8 desistentes documentados excluídos (Fortaleza 7 · Sobral 1 · Juazeiro do Norte 0) e "
              "os blocos oficiais fixos, o algoritmo AMPLA→NEGRO→PCD varrendo GERAL→NEGRO→PCD (sem "
              "reaproveitar pedido já alocado) reproduz **todas** as 535 + 122 + 85 = 742 convocações "
              "oficiais, sem qualquer divergência:")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "Oficial", "Reproduzido", "Diferenças", "OK"], t_repro))
    md.append("")

    md.append("## PARTE II — QUADRO NORMATIVO (texto literal do edital e da lei)")
    md.append("")
    md.append("Transcrições literais (Edital nº 01/2024 – SEAS/SPS, DOE CE 27/03/2024):")
    md.append("")
    md.append(tabela_md(["Item", "Texto literal"], [
        ["61", "Às Pessoas com Deficiência (PcD) serão reservados 5% (cinco por cento) do total de vagas "
               "ofertadas neste Edital. (61.1: quantitativos no Anexo I.)"],
        ["71", "Não havendo candidatos PcD suficientes, as vagas remanescentes, por código, serão migradas "
               "ao quantitativo de vagas para a ampla disputa."],
        ["72 / 72.1", "20% das vagas serão preenchidas na forma da Lei Estadual nº 17.432/2021, alterada "
                      "pela Lei nº 17.455/2021. Parte decimal ≥ 0,5 eleva-se; < 0,5 reduz-se (item 72.1)."],
        ["73", "O candidato negro que se declarar com deficiência concorrerá concomitantemente às vagas "
               "reservadas para PcD e às vagas destinadas à ampla disputa, conforme sua classificação."],
        ["74", "**\"Os candidatos negros aprovados dentro do número de vagas ofertadas para ampla "
               "concorrência não serão computados para efeito do preenchimento das vagas reservadas para "
               "candidatos negros.\"**"],
        ["75", "Desistência de candidato negro aprovado em vaga reservada → vaga preenchida pelo "
               "subsequente candidato negro classificado."],
        ["76", "Não havendo candidato negro aprovado em número suficiente, as vagas remanescentes serão "
               "revertidas para ampla disputa, observada a ordem de classificação geral."],
        ["77", "A contratação observará a ordem de classificação e os critérios de **alternância e "
               "proporcionalidade**, considerando a classificação da ampla disputa e da reserva."],
        ["144", "Os candidatos negros concorrerão concomitantemente às vagas reservadas para negros e às "
                "vagas de ampla disputa, conforme a classificação."],
    ]))
    md.append("")
    md.append("Lei Estadual nº 17.432/2021 (art. 1º): § 3º reproduz a regra do item 74; § 4º trata da "
              "desistência; § 5º prevê que o provimento observará **alternância e proporcionalidade** "
              "entre a lista geral e a reserva; art. 2º recebe a Lei nº 17.455/2021. CF/88: art. 5º, caput "
              "(isonomia) e art. 37, caput e II (legalidade, impessoalidade e concurso).")
    md.append("")

    md.append("## PARTE III — DEMONSTRAÇÃO MATEMÁTICA")
    md.append("")
    md.append("Definições (leitura literal, adotada no Modelo B): a **faixa AMPLA** é o conjunto dos "
              "primeiros `NA` classificados da lista GERAL (Anexo I). Um candidato negro integrante dessa "
              "faixa não pode ser computado no bloco NEGRO (item 74). A prática oficial (Modelo A) não "
              "fixa a faixa pelo Anexo I: ela apenas ignora, ao preencher o bloco NEGRO, quem já foi "
              "alocado na AMPLA **daquela turma** (leitura operacional dinâmica).")
    md.append("")
    md.append("### 3.1. Cortes oficiais e divergências por cidade/turma")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "NA", "NN", "NP", "Ampla convoc.", "Negro (bloco)",
                         "PCD (bloco)", "Última geral AMPLA", "Negros no bloco", "…na faixa (geral ≤ NA)",
                         "…fora da faixa"], linhas_mat))
    md.append("")
    md.append("### 3.2. Aritmética do indício (leitura literal)")
    md.append("")
    md.append(f"- **Fortaleza** (NA = 510): na T1, o bloco NEGRO oficial tem 75 nomes; **26** deles têm "
              f"classificação geral ≤ 287 (última AMPLA da T1) — isto é, estão dentro da faixa de ampla "
              f"concorrência definida no Anexo I — e 49 estão fora. Na T2, os 32 do bloco NEGRO estão fora "
              f"da faixa (geral 929–1072 > 510). Sob a leitura literal, esses **26 lugares** pertenceriam "
              f"aos próximos negros classificados fora da faixa. Subtraindo os 12 PCD com geral ≤ 510 "
              f"(duais, item 73), restam na faixa 63 negros no total, dos quais 26 foram contabilizados na "
              f"reserva da T1. **{div_cidade['FORTALEZA']} divergências item 74 + "
              f"{fora_cidade[('FORTALEZA','PCD')]} PCD dual.**")
    md.append(f"- **Juazeiro do Norte** (NA = 107): na T1, os 11 nomes do bloco NEGRO têm geral 43–85 "
              f"(todos dentro da faixa ≤ 107); na T2, os 7 têm geral 111–132 (fora). Sob a leitura literal, "
              f"os **11 lugares** da T1 pertenceriam aos próximos negros fora da faixa. "
              f"**{div_cidade['JUAZEIRO DO NORTE']} divergências.**")
    md.append(f"- **Sobral** (NA = 107): na T1, 4 dos 13 nomes do bloco NEGRO têm geral ≤ 107; na T2, os 4 "
              f"têm geral 173–200. **{div_cidade['SOBRAL']} divergências + "
              f"{fora_cidade[('SOBRAL','PCD')]} PCD dual.**")
    md.append(f"- **Total: {n_div} candidatos negros publicados no bloco NEGRO com classificação geral "
              f"≤ NA** (indício de desconformidade sob a leitura literal) e **{n_fora} convocados oficiais "
              f"fora da faixa AMPLA** (Lista B), incluídos os duais tratados como PcD (item 73).")
    md.append("")
    md.append("**Por que não é (ainda) conclusão de ilegalidade:** o algoritmo oficial é internamente "
              "coerente com (i) a leitura operacional de \"não computado na reserva\" (ignorar na lista "
              "NEGRO quem já ocupa vaga da AMPLA da turma), (ii) o item 77 e o § 5º da Lei nº 17.432/2021 "
              "(alternância e proporcionalidade por turma) e (iii) o item 76 (remanescentes de negro → "
              "ampla, por ordem geral). A divergência surge apenas quando a \"faixa\" do item 74 é lida "
              "como o quantitativo fixo do Anexo I. A questão do momento/corte não foi decidida "
              "vinculantemente pelo STF (ver Parte VI).")
    md.append("")

    md.append("## PARTE IV — QUADROS NOMINAIS")
    md.append("")
    md.append(f"### 4.1. Lista A — divergências do item 74 sob leitura literal ({n_div} nomes)")
    md.append("")
    md.append("Negros convocados oficialmente no bloco NEGRO com classificação geral ≤ NA (item 74):")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "Pedido", "Nome", "Cl. geral", "Cl. NEGRO", "Publicado como",
                         "Evidência"], t_div))
    md.append("")
    md.append(f"### 4.2. Lista B — convocados oficiais fora da faixa AMPLA ({n_fora} nomes)")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "Pedido", "Nome", "Cl. geral", "Publicado como", "Observação"],
                        t_fora))
    md.append("")
    md.append(f"### 4.3. Lista C — prejuízo potencial sob a leitura literal (Modelo B1): {n_c} nomes")
    md.append("")
    md.append("Candidatos negros que **passariam** a ser convocados (T1/T2) se o item 74 fosse aplicado na "
              "leitura literal e não foram convocados oficialmente. Por cidade: Fortaleza "
              f"{lc_cidade['FORTALEZA']}, Juazeiro do Norte {lc_cidade['JUAZEIRO DO NORTE']}, Sobral "
              f"{lc_cidade['SOBRAL']}. **Samuel de Carvalho Abreu (pedido 3528, NEGRO 181/geral 1272, "
              "Fortaleza)** é o 36º negro remanescente e **não integra** a Lista C.")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma (B1)", "Pedido", "Nome", "Cl. geral", "Cl. NEGRO",
                         "Situação efetiva", "Situação no cenário literal"], t_c))
    md.append("")
    md.append("### 4.4. Comparação B1 × B2 — candidatos duais PcD+Negro (20 posições)")
    md.append("")
    md.append("Diferenças nominais entre os dois cenários de tratamento do candidato dual "
              "(B1: item 73 literal — PcD + ampla; B2: item 144 — reserva NEGRO):")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "Cenário", "Pedido", "Nome", "Bloco"], b1b2_rows))
    md.append("")
    md.append("### 4.5. Reconstrução contrafactual desde a T1 (Modelo B1 × prática oficial)")
    md.append("")
    md.append("Aplicando o Modelo B1 desde a T1 (blocos oficiais preservados, desistentes excluídos, "
              "encadeamento T1→T2 sem reaproveitar pedido):")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "Contrafactual", "Pedido", "Nome", "Bloco", "Cl. geral"],
                        contrafactual))
    md.append("")

    md.append("## PARTE V — MODELOS A / B1 / B2 E COMPARAÇÃO")
    md.append("")
    md.append("**Modelo A (prática oficial):** blocos oficiais por turma; ordem AMPLA→NEGRO→PCD; listas "
              "GERAL/NEGRO/PCD; desistentes excluídos; pedido já alocado é ignorado. Reproduz 100% do "
              "oficial.")
    md.append("")
    md.append("**Modelo B (leitura literal do item 74):** a faixa AMPLA é fechada nos primeiros `NA` da "
              "GERAL; o bloco NEGRO só admite candidatos com classificação geral > NA. Duas variantes para "
              "o candidato dual PcD+Negro: **B1** (item 73 literal: concorre a PCD + ampla, não à reserva "
              "NEGRO) e **B2** (item 144: reserva NEGRO exclusiva). Totais por bloco preservados; mudam os "
              "nomes, não os quantitativos.")
    md.append("")
    md.append(tabela_md(["Cidade", "Turma", "Oficial A/N/P", "Modelo B1 A/N/P", "Modelo B2 A/N/P",
                         "Entram B1", "Saem B1", "Entram B2", "Saem B2", "B1×B2"], t_comp))
    md.append("")
    md.append("Leitura: os quantitativos por bloco são idênticos em A, B1 e B2 — a divergência é "
              "**nominal** (quem ocupa cada vaga). B1 e B2 diferem em **20 posições** "
              "(Fortaleza 16 · Juazeiro do Norte 4 · Sobral 0), todas ligadas ao candidato dual.")
    md.append("")

    md.append("## PARTE VI — PESQUISA JURÍDICA OFICIAL E DIVERGÊNCIAS INTERPRETATIVAS")
    md.append("")
    md.append("### 6.1. Precedentes constitucionais e legais (somente fontes oficiais)")
    md.append("")
    md.append(tabela_md(["Precedente / norma", "Órgão · data", "Conteúdo relevante para o caso"], [
        ["CF/88, art. 5º, caput; art. 37, caput e II", "Constituição Federal",
         "Isonomia; legalidade, impessoalidade e regra do concurso público; vinculação ao edital."],
        ["Lei Estadual nº 17.432/2021, art. 1º, §§ 3º–5º; Lei nº 17.455/2021",
         "Assembleia Legislativa do CE",
         "§ 3º reproduz o item 74; § 5º impõe alternância e proporcionalidade no provimento. "
         "https://www2.al.ce.gov.br/legislativo/legislacao5/leis2021/17432.htm"],
        ["ADC 41/DF", "STF, Tribunal Pleno, j. 08/06/2017, Rel. Min. Roberto Barroso (DJe 17/08/2017)",
         "Constitucionalidade da reserva de 20%; heteroidentificação legítima; parâmetros: (i) percentuais "
         "em todas as fases; (ii) todas as vagas do concurso; (iii) vedação de fracionamento para burlar a "
         "política; (iv) ordem por alternância/proporcionalidade produz efeitos em toda a carreira. "
         "https://www.stf.jus.br/arquivo/cms/publicacaoBOInternet/anexo/link_download/casos_relevantes/pt/ADC_41.pdf"],
        ["ARE 1.546.999 (decisão monocrática)", "STF, Rel. Min. André Mendonça, j. 01/07/2025",
         "**Anulou os acórdãos do STJ no REsp 2.076.494/DF** por ausência de aderência estrita: \"a questão "
         "da aplicação da reversão dos candidatos cotistas aprovados para ampla concorrência em cada fase "
         "do processo não foi objeto de debate e decisão na ADC nº 41/DF\". "
         "https://jurisprudencia.stf.jus.br/pages/search/despacho1670208/false"],
        ["Rcl 9.106 e AgR", "STF, Rel. Min. Flávio Dino (26/02/2026); 1ª Turma (DJe 01/06/2026)",
         "Confirma que a ADC 41 não obriga remanejamento mecânico em cada etapa; a controvérsia sobre o "
         "momento do remanejamento não encontra identidade material com a tese da ADC 41. "
         "https://jurisprudencia.stf.jus.br/pages/search/sjur564594/false"],
        ["REsp 2.076.494/DF (tese original)", "STJ, 1ª Turma, abr/2024, Rel. Min. Regina Helena Costa",
         "Notícia institucional: percentuais de reserva aplicados em todas as fases e todas as vagas. "
         "**Atenção:** o acórdão foi anulado pelo STF (ARE 1.546.999, j. 01/07/2025) e, no AgInt no REsp "
         "2.076.494 (1ª Turma, j. 02/03/2026, DJEN 24/03/2026), o STJ não conheceu do recurso (lei "
         "distrital nº 6.321/2019; aplicação analógica da Súmula 280/STF). **Não deve ser citado como tese "
         "vinculante de reversão por fase.** "
         "https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/2025/27042025-O-STJ-e-os-conflitos-sobre-cotas-para-pretos-e-pardos-em-concursos-publicos-e-outras-selecoes.aspx"],
        ["REsp 2.105.250/RJ", "STJ, 1ª Turma, j. 26/11/2024, Rel. Min. Sérgio Kukina (Informativo 836)",
         "A não homologação da autodeclaração elimina o candidato apenas das vagas reservadas, não da "
         "ampla — leitura em sintonia com a vedação de dupla punição. "
         "https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D021180"],
        ["MS 31.562-DF (Informativo STJ 875)", "STJ, Primeira Seção, j. 04/12/2025, Rel. Min. Benedito Gonçalves",
         "Quantitativo de reserva incide sobre o total de vagas do cargo; observância dos critérios de "
         "alternância e proporcionalidade (ADC 41). "
         "https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D022077"],
        ["MS 24.589/DF", "STJ, Corte Especial, j. 18/11/2020, Rel. Min. Napoleão Nunes Maia Filho",
         "Notícia institucional: é legal critério adicional à autodeclaração (combate a fraude); "
         "observância estrita do edital. Ementa (consulta pública; conferir no DJe): ordem denegada por "
         "unanimidade. https://precedentes.com.br/decisao/153a0fc3-674f-4585-9a8e-a948feb8ed1a"],
        ["RMS 54.907", "STJ, 1ª Turma, 2018, Rel. Min. Sérgio Kukina",
         "Notícia institucional: vaga em cota assegurada a candidato excluído por comissão não prevista no "
         "edital — vinculação ao edital e segurança jurídica."],
        ["RMS 62.040", "STJ, 2ª Turma, dez/2019, Rel. Min. Herman Benjamin",
         "Notícia institucional: contraditório e ampla defesa nos procedimentos de heteroidentificação; "
         "cláusula de \"decisão terminativa\" é nula."],
        ["ARE 1.553.243 (RG)", "STF, Plenário, acórdão de RG publicado 05/09/2025",
         "Tema: controle judicial do ato de heteroidentificação (reafirmação de jurisprudência; Tema 485/RE "
         "632.853). https://jurisprudencia.stf.jus.br/pages/search/repercussao-geral15168/false"],
        ["Resoluções CNJ nº 203/2015 e nº 657/2025", "CNJ",
         "Parâmetros de heteroidentificação e efetividade das ações afirmativas no âmbito do CNJ (aplicação "
         "analógica discutível no caso estadual)."],
    ]))
    md.append("")
    md.append("**Registro de diligência:** não foram localizados, nas bases oficiais consultadas nesta "
              "auditoria (STF, STJ, TJCE e TRFs), precedentes específicos sobre o Edital nº 01/2024 – "
              "SEAS/SPS ou sobre este certame; nada foi inventado e nenhuma notícia foi tratada como "
              "acórdão (quando só há notícia institucional, isto está indicado).")
    md.append("")
    md.append("### 6.2. As duas leituras do item 74 (confronto)")
    md.append("")
    md.append(tabela_md(["Leitura", "Argumentos favoráveis", "Consequência prática"], [
        ["**Literal / estática** (Modelo B) — \"número de vagas ofertadas para ampla concorrência\" = "
         "quantitativo fixo do Anexo I (510/107/107)",
         "Literalidade do item 74 e do art. 1º, § 3º, da Lei nº 17.432/2021; o Anexo I fixa NA por código; "
         "item 76 remete à \"ordem de classificação geral\"; maior efetividade da política pública "
         "(ADC 41, parâmetro de promoção ao máximo).",
         f"Os {n_div} negros publicados no bloco NEGRO com geral ≤ NA passariam a ocupar apenas a faixa "
         f"AMPLA; {n_c} negros (Lista C) teriam prejuízo potencial (não convocados em T1/T2)."],
        ["**Operacional / dinâmica** (Modelo A) — a faixa é a AMPLA efetivamente preenchida em cada turma; "
         "\"não computado\" = ignorar quem já foi alocado na AMPLA",
         "Item 77 e § 5º da Lei nº 17.432/2021 (alternância e proporcionalidade por turma); items 71/76 "
         "(remanescentes migram para ampla na ordem geral); coerência interna do algoritmo oficial "
         "(reproduzível a 100%); ADC 41 não fixou o momento (ARE 1.546.999/STF: ausência de aderência "
         "estrita); vinculação ao edital e segurança jurídica.",
         "Prática oficial válida na forma como executada; nenhuma reconvocação decorrente; divergência "
         "reduz-se a questão interpretativa a esclarecer administrativamente."],
    ]))
    md.append("")
    md.append("**Síntese do confronto:** ambas as leituras preservam os percentuais (20% negro, 5% PcD) e "
              "os totais por turma; divergem sobre **quem** ocupa as vagas da reserva a partir do corte da "
              "T1. A leitura literal maximiza a reserva (afasta da reserva negros já aprovados na faixa "
              "ampla); a leitura operacional preserva a alternância turma a turma. O STF, no ARE "
              "1.546.999 (j. 01/07/2025), deixou expresso que a ADC 41 **não decidiu** o momento do "
              "remanejamento — logo, não há precedente vinculante que torne evidente qual das leituras "
              "deve prevalecer, o que reforça o caráter de **indício** (e não de ilegalidade demonstrada).")
    md.append("")

    md.append("## PARTE VII — CONCLUSÃO JURÍDICA (respostas objetivas)")
    md.append("")
    respostas = [
        ("Q1. O item 74 foi cumprido?",
         "Sob a leitura operacional, sim — o algoritmo oficial foi reproduzido a 100% e não há dupla "
         "contabilização de pedido. Sob a leitura literal (faixa AMPLA = NA do Anexo I), há **indício de "
         "desconformidade**: 41 candidatos negros foram publicados no bloco NEGRO com classificação geral "
         "≤ NA (26 Fortaleza T1; 11 Juazeiro T1; 4 Sobral T1). Não há elementos, nesta auditoria, para "
         "afirmar fraude, dolo ou ilegalidade definitiva."),
        ("Q2. Qual leitura do item 74 é a correta?",
         "Não há decisão vinculante que defina o ponto. A literalidade (item 74 + art. 1º, § 3º, da Lei "
         "17.432/2021) sustenta a faixa fixa do Anexo I; o item 77 e o § 5º da mesma lei sustentam a "
         "alternância/proporcionalidade por turma (leitura operacional). O STF (ARE 1.546.999, j. "
         "01/07/2025) consignou que a ADC 41 não decidiu o momento do remanejamento. Recomenda-se "
         "esclarecimento administrativo da banca/SEAS."),
        ("Q3. Houve prejuízo potencial? A quem?",
         f"Sob a leitura literal, **sim, prejuízo potencial** a {n_c} candidatos negros não convocados em "
         "T1/T2 (Lista C: Fortaleza 28 · Juazeiro do Norte 11 · Sobral 4). Sob a leitura operacional, "
         "nenhum. **Samuel de Carvalho Abreu (pedido 3528)**, NEGRO 181/geral 1272, é o 36º negro "
         "remanescente de Fortaleza e **não integra** a Lista C."),
        ("Q4. Impactos na reserva NEGRO e PCD?",
         "Nenhum impacto nos quantitativos (20%/5% e blocos por turma preservados em todos os modelos). O "
         "impacto é **nominal**: na leitura literal, os 26/11/4 lugares do bloco NEGRO da T1 seriam "
         "ocupados pelos próximos negros fora da faixa; os candidatos duais PcD+Negro (7 Fortaleza, 4 "
         "Juazeiro, 1 Sobral) geram 20 posições diferentes entre B1 e B2."),
        ("Q5. A prática oficial é legal?",
         "A prática é internamente coerente, reproduzível e compatível com o item 77/§ 5º (alternância e "
         "proporcionalidade) e com os itens 71/76 (remanescentes → ampla). Não se afirma ilegalidade. "
         "Registra-se apenas o indício de desconformidade com a leitura literal do item 74, sujeito a "
         "esclarecimento."),
        ("Q6. O que mudaria com o Modelo B?",
         "Nada nos totais; tudo nos nomes a partir do corte de cada turma (contrafactual da Parte IV: 28+43 "
         "posições em Fortaleza, 11+18 em Juazeiro, 5+7 em Sobral). Entre B1 e B2, 20 posições dependem do "
         "tratamento do candidato dual."),
        ("Q7. Providências cabíveis?",
         "(i) administrativa: pedido de esclarecimento à SEAS/SPS e à banca sobre o critério de corte do "
         "item 74 (via processual própria e dentro dos prazos); (ii) documental: esta auditoria e os "
         "quadros nominais reproduzíveis; (iii) judicial, eventualmente, apenas se demonstrado prejuízo "
         "concreto e atual, observados os prazos decadenciais e a jurisprudência sobre o momento do "
         "remanejamento (ARE 1.546.999/STF; Rcl 9.106). Nenhuma conclusão de fraude."),
        ("Q8. Como reproduzir e verificar?",
         "Ver Parte VIII: base canônica (`dados_canonicos.py`), motor (`auditoria_item74.py`), saídas "
         "(`dados_auditoria.json`, `auditoria_lista_a/b/c.csv`), validações (`valida_t2_t3.py`, "
         "`testes_auditoria.py`) e o simulador interativo do painel \"RELATÓRIO DE AUDITORIA (Item 74)\" "
         "do `index.html` (Modos A/B1/B2, campos de vagas, seletor de turma)."),
    ]
    for q, a in respostas:
        md.append(f"**{q}** {a}")
        md.append("")

    md.append("## PARTE VIII — COMO REPRODUZIR E VERIFICAR")
    md.append("")
    md.append(tabela_md(["Passo", "Comando / arquivo", "Resultado esperado"], [
        ["1. Base canônica", "`python dados_canonicos.py` (import) / `parsed.json` + JSONs oficiais",
         "3.120 registros; 8 reparos; 1 descarte; 742 convocados na GERAL"],
        ["2. Motor da auditoria", "`py -3 auditoria_item74.py`",
         "Reprodução 100% do oficial (6/6 turmas); listas A/B/C e comparações idênticas às aqui "
         "publicadas"],
        ["3. Validação oficial", "`py -3 valida_t2_t3.py`", "PASS ≥ 50 · FAIL 0"],
        ["4. Testes da auditoria", "`py -3 testes_auditoria.py`", "Todos os checks PASS (41/44/43/20)"],
        ["5. Simulador", "Abrir `index.html` → botão **RELATÓRIO DE AUDITORIA (Item 74)** → bloco PROJEÇÃO",
         "Modos A/B1/B2, campos numéricos de vagas, seletor de turma; persistência via localStorage"],
    ]))
    md.append("")
    md.append("Todos os arquivos oficiais (`t2_oficial_doe_2026_12_21.json`, `t1_doe.json`, `parsed.json`, "
              "`index.html`) permanecem intactos em relação às suas fontes; as correções anteriores já "
              "aplicadas foram preservadas e os backups em `_backup/` mantidos. Nada foi versionado, "
              "publicado ou enviado a repositórios nesta auditoria.")
    md.append("")
    md.append("## ANEXO — FONTES CONSULTADAS (links oficiais)")
    md.append("")
    for u in [
        "https://www2.al.ce.gov.br/legislativo/legislacao5/leis2021/17432.htm",
        "https://www.stf.jus.br/arquivo/cms/publicacaoBOInternet/anexo/link_download/casos_relevantes/pt/ADC_41.pdf",
        "https://jurisprudencia.stf.jus.br/pages/search/despacho1670208/false",
        "https://jurisprudencia.stf.jus.br/pages/search/sjur564594/false",
        "https://jurisprudencia.stf.jus.br/pages/search/repercussao-geral15168/false",
        "https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/2025/27042025-O-STJ-e-os-conflitos-sobre-cotas-para-pretos-e-pardos-em-concursos-publicos-e-outras-selecoes.aspx",
        "https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D021180",
        "https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D022077",
    ]:
        md.append(f"- {u}")
    md.append("")

    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(md))

    # ======================================================================= FRAGMENTO HTML
    frag = gerar_fragmento(d, t_div, t_fora, t_c, b1b2_rows, contrafactual, t_comp, t_repro,
                           t_reparos, t_descartes, linhas_mat, respostas)
    with open(OUT_FRAG, "w", encoding="utf-8") as f:
        f.write(frag)

    print("MD   :", OUT_MD, len("\n".join(md)), "chars")
    print("FRAG :", OUT_FRAG, len(frag), "chars")
    print("counts:", n_div, n_fora, n_c, n_b1b2)


# ----------------------------------------------------------------------------- fragmento


def gerar_fragmento(d, t_div, t_fora, t_c, b1b2_rows, contrafactual, t_comp, t_repro,
                    t_reparos, t_descartes, linhas_mat, respostas):
    e = html.escape
    sim = json.dumps(dados_simulador(d), ensure_ascii=False, separators=(",", ":"))

    CSS = """
<style>
#painel-auditoria .aviso{border-left-color:#b02a37;background:#fdf2f3;border:1px solid #f1aeb5;
  padding:12px 16px;margin:14px 0;font-size:13.5px;line-height:1.65;border-radius:4px}
#painel-auditoria .bloco{border:1px solid #dfe6ee;border-left:6px solid #1f4e78;border-radius:4px;
  padding:12px 16px;margin:16px 0;background:#fff}
#painel-auditoria .bloco h3{margin-top:4px;border-left:none;padding-left:0}
#painel-auditoria .proj{border-left-color:#8e44ad;background:#faf7ff}
#painel-auditoria .jur{border-left-color:#b02a37;background:#fffafa}
#painel-auditoria .controles{display:flex;gap:10px;flex-wrap:wrap;align-items:center;
  font-size:13px;background:#f4f7fb;border:1px solid #dfe6ee;border-radius:4px;padding:9px 12px;margin:10px 0}
#painel-auditoria .controles label{display:inline-flex;gap:5px;align-items:center;white-space:nowrap}
#painel-auditoria .controles select,#painel-auditoria .controles input[type=number]{
  padding:4px 7px;font-size:13px;border:1px solid #bbb;border-radius:4px}
#painel-auditoria .controles input[type=number]{width:78px}
#painel-auditoria .controles button{padding:5px 12px;font-size:13px;border:1px solid #1f4e78;
  background:#1f4e78;color:#fff;border-radius:4px;cursor:pointer}
#painel-auditoria .controles button.sec{background:#fff;color:#1f4e78}
#painel-auditoria .resumo{font-size:13.5px;margin:8px 0;color:#333}
#painel-auditoria .resumo b{color:#8e44ad}
#painel-auditoria .st-am{background:#e7f0fa;color:#1f4e78}
#painel-auditoria .st-ng{background:#f3e8fb;color:#7030a0}
#painel-auditoria .st-pc{background:#fdeee2;color:#c55a11}
</style>"""

    P = []
    P.append('<div class="painel" id="painel-auditoria" data-n="0" hidden>')
    P.append('<h1>RELATÓRIO DE AUDITORIA (Item 74) — SEAS/SPS · Edital nº 01/2024</h1>')
    P.append('<div class="sub">Área própria de auditoria. Não altera os dados oficiais das abas '
             'Fortaleza / Juazeiro do Norte / Sobral; não contém convocação oficial e não substitui '
             'documento do DOE.</div>')
    P.append('<div class="aviso">' + AVISO + '</div>')

    # ---------- BLOCO 1: OFICIAL
    P.append('<div class="bloco"><h3>BLOCO 1 · DADOS OFICIAIS (reproduzidos e verificados)</h3>')
    P.append('<div class="leg">Fontes: Edital nº 01/2024 (Anexo I), resultado final (DOE 27/03/2026), '
             'T1 — Ato de Nomeação (DOE 09/06/2026) e T2 oficial — Edital nº 12/2026 (DOE CE 21/12/2026, '
             'pp. 184–187). Reprodução determinística do oficial: <b>742/742 convocações</b> '
             '(535 Fortaleza · 122 Juazeiro · 85 Sobral).</div>')
    P.append(tabela_html(["Cidade", "Turma", "Oficial", "Reproduzido", "Diferenças", "Reproduzido 100%?"],
                         [[e(str(c)) for c in r] for r in t_repro]))
    P.append('<div class="leg">Vagas do Anexo I: Fortaleza 510/136/34 (680) · Juazeiro do Norte '
             '107/28/7 (142) · Sobral 107/28/7 (142). T2 oficial: 248 convocados '
             '(Fortaleza 160 · Juazeiro 66 · Sobral 22).</div>')
    P.append(tabela_html(["Lista/cidade", "Pedido", "Classe", "Nome (reparo documentado no DOE 27/03/2026)"],
                         [[e(str(c)) for c in r] for r in t_reparos]))
    P.append(tabela_html(["Descarte documentado", "Pedido bruto", "Seção"],
                         [[e(str(c)) for c in r] for r in t_descartes]))
    P.append('</div>')

    # ---------- BLOCO 2: PROJEÇÃO (simulador)
    P.append('<div class="bloco proj"><h3>BLOCO 2 · PROJEÇÃO / CENÁRIOS (NÃO é ato oficial)</h3>')
    P.append('<div class="leg"><b>PROJEÇÃO — CANDIDATOS REMANESCENTES.</b> Este bloco é exercício '
             'matemático contrafactual (Modelo A = prática oficial reproduzida; B1/B2 = leitura literal do '
             'item 74). Os resultados <u>não</u> são convocação, nomeação ou ato administrativo, e nunca '
             'deverão ser lidos como T3 oficial — a T3 permanece definida apenas como <b>“T3 — PROJEÇÃO / '
             'CANDIDATOS REMANESCENTES”</b> nas abas de cada cidade.</div>')
    P.append('<div class="controles">'
             '<label>Cidade <select id="aud-cidade">'
             '<option value="FORTALEZA">Fortaleza</option>'
             '<option value="JUAZEIRO DO NORTE">Juazeiro do Norte</option>'
             '<option value="SOBRAL">Sobral</option></select></label>'
             '<label>Turma <select id="aud-turma"><option value="T1">T1</option>'
             '<option value="T2">T2</option></select></label>'
             '<label>Modo <select id="aud-modo">'
             '<option value="A">Modo A — prática oficial (reproduz o DOE)</option>'
             '<option value="B1">Modo B1 — item 74 literal (dual → PcD + ampla)</option>'
             '<option value="B2">Modo B2 — item 144 (dual → reserva NEGRO)</option>'
             '</select></label>'
             '<label>Vagas AMPLA <input type="number" id="aud-na" min="0" max="2000" step="1"></label>'
             '<label>NEGRO <input type="number" id="aud-nn" min="0" max="2000" step="1"></label>'
             '<label>PCD <input type="number" id="aud-np" min="0" max="2000" step="1"></label>'
             '<button id="aud-recalc" type="button">Recalcular</button>'
             '<button id="aud-reset" type="button" class="sec">Restaurar vagas do Anexo I</button>'
             '</div>')
    P.append('<div class="resumo" id="aud-resumo"></div>')
    P.append('<div class="leg" id="aud-nota"></div>')
    P.append('<div id="aud-tabela"></div>')
    P.append('</div>')

    # ---------- BLOCO 3: CONCLUSÃO JURÍDICA
    P.append('<div class="bloco jur"><h3>BLOCO 3 · CONCLUSÃO JURÍDICA (relatório integral)</h3>')
    P.append('<div class="leg">Relatório nominal, matemático e jurídico — <b>indício de desconformidade</b>, '
             'não afirmação de ilegalidade. Tabelas: divergências item 74 (41), convocados fora da faixa '
             'AMPLA (44), prejuízo potencial (Lista C, 43), B1×B2 (20 posições) e contrafactual desde a T1.</div>')

    P.append('<h4>III. Demonstração matemática — cortes oficiais e divergências</h4>')
    P.append(tabela_html(["Cidade", "Turma", "NA", "NN", "NP", "Ampla", "Negro", "PCD",
                          "Últ. geral AMPLA", "Negros bloco", "na faixa", "fora da faixa"],
                         [[e(str(c)) for c in r] for r in linhas_mat]))
    P.append('<h4>IV.1 — Divergências do item 74 sob leitura literal (41 nomes)</h4>')
    P.append(tabela_html(["Cidade", "Turma", "Pedido", "Nome", "Cl. geral", "Cl. NEGRO", "Publicado como",
                          "Evidência"], [[e(str(c)) for c in r] for r in t_div]))
    P.append('<h4>IV.2 — Convocados oficiais fora da faixa AMPLA (44 nomes)</h4>')
    P.append(tabela_html(["Cidade", "Turma", "Pedido", "Nome", "Cl. geral", "Publicado como", "Observação"],
                         [[e(str(c)) for c in r] for r in t_fora]))
    P.append('<h4>IV.3 — Lista C: prejuízo potencial sob a leitura literal (43 nomes)</h4>')
    P.append('<div class="leg">Samuel de Carvalho Abreu (pedido 3528, NEGRO 181/geral 1272, Fortaleza) é o '
             '36º negro remanescente e <b>não integra</b> a Lista C.</div>')
    P.append(tabela_html(["Cidade", "Turma (B1)", "Pedido", "Nome", "Cl. geral", "Cl. NEGRO",
                          "Situação efetiva", "Cenário literal"], [[e(str(c)) for c in r] for r in t_c]))
    P.append('<h4>IV.4 — B1 × B2: candidatos duais PcD+Negro (20 posições)</h4>')
    P.append(tabela_html(["Cidade", "Turma", "Cenário", "Pedido", "Nome", "Bloco"],
                         [[e(str(c)) for c in r] for r in b1b2_rows]))
    P.append('<h4>IV.5 — Reconstrução contrafactual desde a T1 (Modelo B1 × prática oficial)</h4>')
    P.append(tabela_html(["Cidade", "Turma", "Contrafactual", "Pedido", "Nome", "Bloco", "Cl. geral"],
                         [[e(str(c)) for c in r] for r in contrafactual]))
    P.append('<h4>V. Comparação de modelos por turma</h4>')
    P.append(tabela_html(["Cidade", "Turma", "Oficial A/N/P", "B1 A/N/P", "B2 A/N/P", "Entram B1",
                          "Saem B1", "Entram B2", "Saem B2", "B1×B2"],
                         [[e(str(c)) for c in r] for r in t_comp]))
    P.append('<h4>VII. Respostas às perguntas de conclusão jurídica</h4>')
    for q, a in respostas:
        P.append(f'<p><b>{e(q)}</b> {e(a).replace("&lt;NA&gt;", "≤ NA")}</p>')
    P.append('<h4>VIII. Reprodução</h4>')
    P.append('<p>Motors: <code>auditoria_item74.py</code> (gera <code>dados_auditoria.json</code> e as '
             'listas CSV), <code>valida_t2_t3.py</code> e <code>testes_auditoria.py</code>. Relatório '
             'completo em Markdown: <code>relatorio_auditoria_item74.md</code>. Backups preservados em '
             '<code>_backup/</code>; nenhum commit/push foi realizado.</p>')
    P.append('</div>')
    P.append('</div>')

    # ---------- dados + JS do simulador
    P.append('<script type="application/json" id="audit-data">' + sim + '</script>')
    P.append("""<script>
(function(){
  var DATA={}, Q=document.getElementById('audit-data');
  try{ DATA=JSON.parse(Q.textContent||Q.innerText); }catch(err){ DATA={}; }
  var $=function(id){return document.getElementById(id)};
  var CID=$('aud-cidade'), TU=$('aud-turma'), MO=$('aud-modo'),
      NA=$('aud-na'), NN=$('aud-nn'), NP=$('aud-np'),
      RES=$('aud-resumo'), NOTA=$('aud-nota'), TAB=$('aud-tabela');
  var CHAVE='audit-sim-v1';
  function cfg(){var c=DATA[CID.value]||{};return (c.vagas)||{NA:0,NN:0,NP:0};}
  function salvar(){try{localStorage.setItem(CHAVE,JSON.stringify({
      cidade:CID.value,turma:TU.value,modo:MO.value,na:NA.value,nn:NN.value,np:NP.value}));}catch(e){}}
  function restaurar(){try{return JSON.parse(localStorage.getItem(CHAVE)||'null');}catch(e){return null;}}
  function oficial(){var c=cfg();NA.value=c.NA;NN.value=c.NN;NP.value=c.NP;}
  function num(el){var v=parseInt(el.value,10);return isNaN(v)||v<0?0:v;}
  function pool(city,modo,n,na){
    var g=DATA[city].geral,out=[];
    for(var i=0;i<g.length;i++){
      var p=g[i],negro=p[3],pcd=p[4],dual=(negro&&pcd);
      if(modo==='A'){
        if(n==='AMPLA')out.push(p);
      }else{
        if(n==='AMPLA'){ if(p[2]<=na) out.push(p); }
        else if(n==='NEGRO'){ if(p[2]>na&&negro&&(modo==='B2'||!dual)) out.push(p); }
        else { if(p[2]>na&&pcd&&(modo==='B1'||!dual)) out.push(p); }
      }
    }
    return out;
  }
  function listaOrd(city,nome){
    if(nome==='NEGRO')return DATA[city].negro;
    if(nome==='PCD')return DATA[city].pcd;
    return null;
  }
  function projetar(city,turma,modo,na,nn,np){
    var used={},i;
    var des=DATA[city].des;for(i=0;i<des.length;i++)used[des[i]]=1;
    var t1=DATA[city].blocos.T1;
    if(turma==='T2'){ // encadeamento oficial T1 -> T2 (sem reaproveitar pedido)
      var pre=projetarInterno(city,'T1',modo,DATA[city].blocos.T1,used);
      used=pre.used;
    }
    return projetarInterno(city,turma,modo,{AMPLA:na,NEGRO:nn,PCD:np},used);
  }
  function projetarInterno(city,turma,modo,blocos,used){
    var saida=[],ordem=['AMPLA','NEGRO','PCD'],i;
    for(var o=0;o<ordem.length;o++){
      var seg=ordem[o],n=blocos[seg],taken=0;
      var src;
      if(seg==='AMPLA'){ src=pool(city,modo,'AMPLA',blocos.AMPLA); }
      else { src=listaOrd(city,seg); }
      // Modo B: pools derivados da GERAL (faixa literal)
      if(modo!=='A'&&seg!=='AMPLA'){ src=pool(city,modo,seg,blocos.AMPLA); }
      for(i=0;i<src.length&&taken<n;i++){
        var p=src[i],ped=p[0];
        if(used[ped])continue;
        used[ped]=1;taken++;
        saida.push({pedido:ped,nome:p[1],cls:p[2],seg:seg,
                    negro:p[3],pcd:p[4],dual:(p[3]&&p[4])});
      }
    }
    return {saida:saida,used:used};
  }
  function badge(seg){
    var m={'AMPLA':'st-am','NEGRO':'st-ng','PCD':'st-pc'};
    return '<span class="st '+m[seg]+'">'+seg+'</span>';
  }
  function calcular(){
    var city=CID.value,turma=TU.value,modo=MO.value,na=num(NA),nn=num(NN),np=num(NP);
    var r=projetar(city,turma,modo,na,nn,np);
    var s=r.saida,c={AMPLA:0,NEGRO:0,PCD:0},i;
    for(i=0;i<s.length;i++)c[s[i].seg]++;
    var div='—';
    if(modo!=='A'){
      var r2=projetar(city,turma,modo==='B1'?'B2':'B1',na,nn,np);
      var k1={},k2={},d=0;
      for(i=0;i<s.length;i++)k1[s[i].pedido]=1;
      for(i=0;i<r2.saida.length;i++)k2[r2.saida[i].pedido]=1;
      for(var p in k1)if(!k2[p])d++;
      for(p in k2)if(!k1[p])d++;
      div=d;
    }
    var obs=DATA[city].des.length;
    RES.innerHTML='PROJEÇÃO — '+city+' · '+turma+' · <b>'+(modo==='A'?'Modo A (prática oficial)':('Modo '+modo+' (leitura literal)'))+
      '</b> · blocos AMPLA '+c.AMPLA+' / NEGRO '+c.NEGRO+' / PCD '+c.PCD+' · total '+s.length+
      (modo!=='A?(' · divergências B1×B2 nesta seleção: '+div):'')+
      ' · desistentes considerados: '+obs;
    NOTA.innerHTML=(modo==='A'
      ? 'Modo A reproduz a prática oficial quando os campos mantêm os valores do Anexo I e os blocos oficiais. Alterar os campos gera apenas <b>simulação</b> de quantitativos.'
      : 'Modo '+modo+' aplica a leitura literal do item 74: nenhum negro com classificação geral ≤ AMPLA informado é computado na reserva NEGRO. Resultado é <b>PROJEÇÃO — não é convocação oficial</b>.');
    var linhas=s.slice(0,150),h=[];
    h.push('<table class="t"><thead><tr><th class="n">#</th><th class="n">Cl. geral</th><th class="n">Pedido</th><th>Nome</th><th>Bloco (PROJEÇÃO)</th><th>Segmento</th></tr></thead><tbody>');
    for(i=0;i<linhas.length;i++){
      var x=linhas[i];
      h.push('<tr><td class="n">'+(i+1)+'</td><td class="n">'+x.cls+'</td><td class="n">'+x.pedido+
             '</td><td>'+x.nome.replace(/</g,'&lt;')+'</td><td>'+badge(x.seg)+'</td><td>'+
             (x.dual?'PcD e Negro':(x.negro?'Negro':(x.pcd?'PcD':'Ampla')))+'</td></tr>');
    }
    h.push('</tbody></table>');
    if(s.length>150)h.push('<div class="leg">Mostrando 150 de '+s.length+' linhas da PROJEÇÃO.</div>');
    TAB.innerHTML=h.join('');
    salvar();
  }
  CID.addEventListener('change',function(){oficial();calcular();});
  TU.addEventListener('change',calcular);
  MO.addEventListener('change',calcular);
  [NA,NN,NP].forEach(function(x){x.addEventListener('input',calcular);x.addEventListener('change',calcular);});
  $('aud-recalc').addEventListener('click',calcular);
  $('aud-reset').addEventListener('click',function(){oficial();calcular();});
  var st=restaurar();
  if(st){ if(DATA[st.cidade])CID.value=st.cidade; TU.value=(st.turma==='T2'?'T2':'T1');
    if(['A','B1','B2'].indexOf(st.modo)>=0)MO.value=st.modo;
    if(st.na!==undefined&&st.na!==''){NA.value=st.na;NN.value=st.nn;NP.value=st.np;}
    else oficial();
  } else oficial();
  calcular();
})();</script>""")
    return "\n".join(P)


if __name__ == "__main__":
    gerar()
