import csv, os, re, sys, json, unicodedata, html as H
from collections import Counter

sys.stdout.reconfigure(encoding="utf-8")
os.chdir(os.path.dirname(os.path.abspath(__file__)))

# =====================================================================
# 0. HELPERS
# =====================================================================
TOK = ("NOME PEDIDO CÓD CARGO SEGMENTO CONDIÇÃO NASCIMENTO LES FASE TÍTULOS "
       "PFC TOTAL CLASS").split()
CORES = {"AMPLA": "4472c4", "NEGRO": "7030a0", "PcD": "c55a11"}
NOME_LISTA = {"AMPLA": "AMPLA", "NEGRO": "NEGRO", "PcD": "PcD"}
ROT_ST = {"T1": "T1 — NOMEADO", "T2": "T2 — OFICIAL (DOE)", "DES": "DESISTENTE",
          "NAO": "NÃO CONVOCADO", "NAO_T3": "T3 — RECONSTRUÍDA"}
ORDEM_BLOCO = {"AMPLA": 0, "NEGRO": 1, "PCD": 2}
esc = H.escape


def num(s):
    m = re.findall(r"\d+", s or "")
    return int(m[-1]) if m else None


def fl(s):
    m = re.findall(r"\d+(?:,\d+)?", s or "")
    return float(m[-1].replace(",", ".")) if m else 0.0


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


def fmt(v):
    if isinstance(v, float):
        s = ("%.1f" % v).rstrip("0").rstrip(".")
        return s.replace(".", ",")
    return v


def norm(s):
    s = unicodedata.normalize("NFD", str(s))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).upper().strip()


def mil(n):
    s = str(int(n))
    out = ""
    while len(s) > 3:
        out = "." + s[-3:] + out
        s = s[:-3]
    return s + out


def oxford(ns):
    ns = [str(x) for x in ns]
    if len(ns) <= 1:
        return "".join(ns)
    return ", ".join(ns[:-1]) + " e " + ns[-1]


# =====================================================================
# 0b. CIDADES (Edital nº 01/2024 – SEAS/SPS, Anexo I; T1 = Ato de Nomeação,
#      DOE 09/06/2026, Série 3 nº 102)
# =====================================================================
CIDADES = [
    dict(
        id="fortaleza", nome="Fortaleza", curto="FORTALEZA", cod="10",
        gen="Listagem de Classificação Geral – Cód. 10 - Socioeducador – Fortaleza",
        neg="Listagem de Classificação Especial (Negro) – Cód. 10 - Socioeducador – Fortaleza",
        pcd="Listagem de Classificação Especial (PcD) – Cód. 10 - Socioeducador - Fortaleza",
        NA=510, NN=136, NP=34,
        # Autorizado pelo usuário (17/10/2026): no Exemplo real 1, a posição na
        # lista especial negra passa a ser lida de cls_neg em vez de cbloco.
        # cbloco é a classe no bloco publicado da T1; para quem foi convocado
        # pela AMPLA, ele carrega a posição geral e não a posição na lista negra.
        # Fonte Fortaleza: DOE 27/03/2026, pág. 51 — "Listagem de Classificação
        # Especial (Negro) – Cód. 10", TATIANE OLIVEIRA RIBEIRO = CLASS 1
        # (cbloco era 10).
        ex1_esp_oficial=True,
        marcador="SOCIOEDUCADOR/FORTALEZA", pp="183&ndash;188"),
    dict(
        id="juazeiro", nome="Juazeiro do Norte", curto="JUAZEIRO DO NORTE", cod="11",
        gen="Listagem de Classificação Geral – Cód. 11 - Socioeducador - Juazeiro do Norte",
        neg="Listagem de Classificação Especial (Negro) – Cód. 11 - Socioeducador - Juazeiro do Norte",
        pcd="Listagem de Classificação Especial (PcD) – Cód. 11 - Socioeducador - Juazeiro do Norte",
        NA=107, NN=28, NP=7,
        # Mesmo caso de Fortaleza (autorizado pelo usuário em 17/10/2026).
        # Fonte: DOE 27/03/2026, pág. 67 — "Listagem de Classificação Especial
        # (Negro) – Cód. 11", JOSE WIYURON LOPES FIGUEIREDO (pedido 857) = CLASS 1
        # (cbloco era 5). Conferido também no ato da T1 (T1 for_so_ju.pdf, pág. 6:
        # "857 Jose Wiyuron Lopes Figueiredo 5º Class AMPLA").
        ex1_esp_oficial=True,
        marcador="SOCIOEDUCADOR/JUAZEIRO DO NORTE", pp="188&ndash;189"),
    dict(
        id="sobral", nome="Sobral", curto="SOBRAL", cod="12",
        gen="Listagem de Classificação Geral – Cód. 12 - Socioeducador – Sobral",
        neg="Listagem de Classificação Especial (Negro) – Cód. 12 - Socioeducador – Sobral",
        pcd="Listagem de Classificação Especial (PcD) – Cód. 12 - Socioeducador – Sobral",
        NA=107, NN=28, NP=7,
        # Mesmo caso de Fortaleza (autorizado pelo usuário em 17/10/2026).
        # Fonte: DOE 27/03/2026, pág. 75 — "Listagem de Classificação Especial
        # (Negro) – Cód. 12", FRANCISCO ELDER RODRIGUES DA SILVA (pedido 5526) = CLASS 1
        # (cbloco era 20). Conferido também no ato da T1 (pág. 6:
        # "5526 Francisco Elder Rodrigues da Silva 20º Class AMPLA").
        ex1_esp_oficial=True,
        marcador="SOCIOEDUCADOR/SOBRAL", pp="188"),
]

# =====================================================================
# 0b. DESISTENTES
# =====================================================================
# Candidatos que constam do ATO DE CONVOCAÇÃO de 07/05/2026 (DOE Nº 081) mas
# NÃO constam do ATO DE NOMEAÇÃO de 09/06/2026 (DOE Série 3, Nº 102).
# Foram convocados e não assumiram: não concorrem mais.
#
# A conferência é feita por lacuna de posição: o ato de nomeação numera as
# pessoas pela classificação (AMPLA, NEGRO e PcD). Se uma posição da faixa
# nomeada não aparece em nenhum bloco do ato, o candidato daquela posição é
# desistente. Lacunas de NEGRO/PcD no início da faixa são pessoas nomeadas
# pelo bloco AMPLA (dupla classificação), não desistentes.
#
# Fortaleza: 7 nomes conferidos um a um (transcrição do ato de 07/05 × ato de
#            09/06); todos fora do ato de nomeação.
# Sobral:    a posição 28 da AMPLA é a única lacuna do ato e o candidato não
#            aparece em nenhum bloco (confirmado pelo usuário em 26/10/2026).
# Juazeiro:  nenhuma lacuna na faixa nomeada — não há desistentes.
DESISTENTES = {
    "fortaleza": {
        418:   "AMPLA 189º",
        13219: "AMPLA 252º",
        1577:  "AMPLA 268º",
        19466: "AMPLA 283º",
        20416: "NEGRO 56º",
        6640:  "PcD 20º",
        16945: "PcD 26º",
    },
    "sobral": {
        4559:  "AMPLA 28º",
    },
    "juazeiro": {},
}

recs = json.load(open("parsed.json", encoding="utf-8"))
T1CID = json.load(open("t1_cidades.json", encoding="utf-8"))
T2OFICIAL = json.load(open("t2_oficial_doe_2026_12_21.json", encoding="utf-8"))
T2OFICIAL_BY_CITY = {}
T2OFICIAL_PCD_BY_CITY = {}
for _r in T2OFICIAL["rows"]:
    _city = _r["city"].lower().replace(" ", "")
    if _city not in T2OFICIAL_BY_CITY:
        T2OFICIAL_BY_CITY[_city] = set()
        T2OFICIAL_PCD_BY_CITY[_city] = set()
    T2OFICIAL_BY_CITY[_city].add(str(_r["pedido"]))
    if _r["seg"] == "PCD":
        T2OFICIAL_PCD_BY_CITY[_city].add(str(_r["pedido"]))
# Lista de exceção: candidatos dual (PcD e Negro) que constam no T2 Oficial como PCD
# Devem ser classificados como PCD, não como NEGRO, mesmo aparecendo como NEGRO na classificação geral
PCD_EXCECAO_PEDIDOS = {
    "fortaleza": {"6719", "2672"},  # Glaydson Alves da Silva, Antonio Leonardo Pereira da Silva Filho
    "juazeirodonorte": set(),
    "sobral": set(),
}
# Mapeamento de cfg["id"] para a chave usada em T2OFICIAL_BY_CITY
CIDADE_KEY_MAP = {
    "fortaleza": "fortaleza",
    "juazeiro": "juazeirodonorte",
    "sobral": "sobral",
}


# =====================================================================
# 1. PREPARAÇÃO DE UMA CIDADE
# =====================================================================
def prepara(cfg):
    # Filtrar por sec (nome da cidade) em vez de cod, pois cod tem múltiplos
    # valores inconsistentes para o mesmo município no parsed.json.
    g = sorted([r for r in recs if cfg["nome"] in r.get("sec", "")], key=lambda r: num(r["cls"]))
    for r in g:
        r["c"] = num(r["cls"])
        r["s2"] = clean(r["seg"])
        r["nome"] = strip_hdr(r["nome"])
        r["cond"] = strip_hdr(r["cond"])
        r["nasc"] = strip_hdr(r["nasc"])
        r["nota"] = fl(r["total"])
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

    isneg = lambda r: "Negro" in r["s2"]
    ispcd = lambda r: "PcD" in r["s2"]
    NA, NN, NP = cfg["NA"], cfg["NN"], cfg["NP"]
    NV = NA + NN + NP

    ampla = g[:NA]
    resto = g[NA:]
    # Correção: candidatos duais (PcD e Negro) alocados prioritariamente à reserva NEGRO,
    # exceto aqueles na lista de exceção (PCD no T2 Oficial), que devem ir para a lista PCD.
    _cidade_key = CIDADE_KEY_MAP.get(cfg["id"], cfg["id"])
    _t2_pcd_pedidos = T2OFICIAL_PCD_BY_CITY.get(_cidade_key, set())
    _excecao_pcd_pedidos = PCD_EXCECAO_PEDIDOS.get(_cidade_key, set())
    neg_list = []
    pcd_list = []
    for r in resto:
        if isneg(r) and len(neg_list) < NN:
            # Candidato negro (ou dual) candidato à reserva NEGRO
            if ispcd(r) and str(r["pedido"]) in _t2_pcd_pedidos:
                # Dual que é PCD no T2 Oficial: vai para PCD
                pcd_list.append(r)
            elif str(r["pedido"]) in _excecao_pcd_pedidos:
                # Candidato na lista de exceção: vai para PCD
                pcd_list.append(r)
            else:
                neg_list.append(r)
        elif ispcd(r) and len(pcd_list) < NP:
            # Candidato PCD (não dual, ou dual já alocado acima) candidato à reserva PCD
            pcd_list.append(r)

    neg_ids = {id(r) for r in neg_list}
    # Garantir que candidatos duais PCD no T2 Oficial não fiquem na NEGRO
    pcd_list = [r for r in pcd_list if id(r) not in neg_ids]

    LISTA = {}
    for i, r in enumerate(ampla, 1):
        LISTA[id(r)] = ("AMPLA", i, NA)
    for i, r in enumerate(neg_list, 1):
        LISTA[id(r)] = ("NEGRO", i, NN)
    for i, r in enumerate(pcd_list, 1):
        LISTA[id(r)] = ("PcD", i, NP)

    cls_neg = {r["pedido"]: num(r["cls"]) for r in recs if r["sec"] == cfg["neg"]}
    cls_pcd = {r["pedido"]: num(r["cls"]) for r in recs if r["sec"] == cfg["pcd"]}
    NEG_TOT, PCD_TOT = len(cls_neg), len(cls_pcd)

    # --- T1 oficial (mesmo ato do DOE 09/06/2026, bloco da cidade) ---
    byp = {r["pedido"]: r for r in g}
    t1_ids, T1 = set(), []
    for i, r in enumerate(T1CID[cfg["id"]], 1):
        gr = byp[r["pedido"]]
        lst = LISTA.get(id(gr))
        t1_ids.add(r["pedido"])
        T1.append({"ord": i, "bloco": r["seg"], "cbloco": r["cls"], "pedido": r["pedido"],
                   "gr": gr, "lista": lst[0] if lst else "—",
                   "pos": lst[1] if lst else None, "tot": lst[2] if lst else None})
    T1.sort(key=lambda x: (ORDEM_BLOCO[x["bloco"]], x["cbloco"]))
    for i, x in enumerate(T1, 1):
        x["ord"] = i

    des_ids = set(DESISTENTES.get(cfg["id"], {}))

    def mod_de(r):
        toks = []
        lst = LISTA.get(id(r))
        if lst:
            toks.append("PCD" if lst[0] == "PcD" else lst[0])
        s = r["s2"]
        if "PcD" in s:
            toks.append("PCD")
        if "Negro" in s:
            toks.append("NEGRO")
        if not toks:
            toks.append("AMPLA")
        out = []
        for t in toks:
            if t not in out:
                out.append(t)
        return " ".join(out)

    def pos_modalidade(r):
        lst = LISTA.get(id(r))
        if lst:
            return "%d/%d" % (lst[1], lst[2])
        if r["pedido"] in cls_neg:
            return "esp. %d/%d" % (cls_neg[r["pedido"]], NEG_TOT)
        if r["pedido"] in cls_pcd:
            return "esp. %d/%d" % (cls_pcd[r["pedido"]], PCD_TOT)
        return "—"

    for r in g:
        lst = LISTA.get(id(r))
        r["lista"] = lst[0] if lst else "—"
        r["pos"] = lst[1] if lst else None
        r["tot"] = lst[2] if lst else None
        r["mod"] = mod_de(r)
        if r["pedido"] in des_ids:
            r["st"] = "DES"
        elif r["pedido"] in t1_ids:
            r["st"] = "T1"
        elif str(r["pedido"]) in T2OFICIAL_BY_CITY.get(CIDADE_KEY_MAP.get(cfg["id"], cfg["id"]), set()):
            r["st"] = "T2"
        elif lst:
            r["st"] = "NAO_T3"
        else:
            r["st"] = "NAO"
        r["posmod"] = pos_modalidade(r)

    aprov = [r for r in g if r["st"] in ("T1", "T2")]
    t2 = [r for r in g if r["st"] == "T2"]
    # T3 Reconstruída: candidatos dentro das vagas (LISTA) não convocados em T1 nem T2 Oficial
    t3 = [r for r in g if r["st"] == "NAO_T3"]
    des = [r for r in g if r["st"] == "DES"]

    # --- Calcular vagas remanescentes por segmento após T1 e T2 ---
    # Contar candidatos da T1 dentro das vagas (c <= NV), usando lista efetiva.
    # Candidatos dentro das vagas mas fora da LISTA ocupam vaga de AMPLA.
    t1_consumo = {"AMPLA": 0, "NEGRO": 0, "PcD": 0}
    for x in T1:
        gr = x["gr"]
        if gr["c"] <= NV:  # dentro das vagas
            lst = x["lista"]
            if lst in t1_consumo:
                t1_consumo[lst] += 1
            else:
                t1_consumo["AMPLA"] += 1  # fora da LISTA mas dentro das vagas -> AMPLA

    t2_consumo = {"AMPLA": 0, "NEGRO": 0, "PcD": 0}
    for r in t2:
        if r["c"] <= NV:  # dentro das vagas
            lst = r["lista"]
            if lst in t2_consumo:
                t2_consumo[lst] += 1
            else:
                t2_consumo["AMPLA"] += 1  # fora da LISTA mas dentro das vagas -> AMPLA

    # Manter contadores originais para retorno do dicionário (compatibilidade)
    t1_por_lista = Counter(x["lista"] for x in T1)
    t2_por_lista = Counter(r["lista"] for r in t2)

    vagas_por_seg = {"AMPLA": NA, "NEGRO": NN, "PcD": NP}
    vagas_remanescentes = {}
    for lst in ("AMPLA", "NEGRO", "PcD"):
        vagas_remanescentes[lst] = max(0, vagas_por_seg[lst] - t1_consumo[lst] - t2_consumo[lst])

    # --- Filtrar T3 por vagas remanescentes por segmento ---
    # Ordenar candidatos NAO_T3 de cada segmento por classificação geral (maior nota primeiro)
    t3_por_segmento = {lst: [] for lst in ("AMPLA", "NEGRO", "PcD")}
    t3_excedentes = []
    for r in t3:
        lst = r["lista"]
        if lst in t3_por_segmento:
            t3_por_segmento[lst].append(r)
        else:
            t3_excedentes.append(r)
    novo_t3 = []
    for lst in ("AMPLA", "NEGRO", "PcD"):
        seg_t3 = t3_por_segmento[lst]
        # Já vêm ordenados por classificação geral (de g)
        limite = vagas_remanescentes[lst]
        novo_t3.extend(seg_t3[:limite])
        for r in seg_t3[limite:]:
            r["st"] = "NAO"  # excedente vai para o CR
            t3_excedentes.append(r)
    t3 = novo_t3
    t3.sort(key=lambda r: r["c"])

    # --- CADASTRO DE RESERVA: geral fora das NV vagas (não está na LISTA)
    #   mais excedentes da T3 que ultrapassam as vagas remanescentes ---
    cr = [r for r in g if r["st"] == "NAO"]
    for _i, _r in enumerate(cr, 1):
        _r["cr"] = "CR-%03d" % _i
    cr_ids = {id(r) for r in cr}
    cr_seg = {"AMPLA": 0, "NEGRO": 0, "PCD": 0}
    for r in cr:
        if ispcd(r):
            cr_seg["PCD"] += 1
        elif isneg(r):
            cr_seg["NEGRO"] += 1
        else:
            cr_seg["AMPLA"] += 1

    des_por_lista = Counter(r["lista"] for r in des)
    negros_ampla = [r for r in ampla if isneg(r)]
    pcd_na_ampla = [r for r in ampla if ispcd(r)]
    pcd_na_ampla_esp = sorted(cls_pcd[r["pedido"]] for r in pcd_na_ampla)
    blocot1_de = {x["pedido"]: x["bloco"] for x in T1}

    # --- fatos estruturais da lista especial negra (Item 74) ---
    neg_esps = sorted(cls_neg[r["pedido"]] for r in neg_list)
    n_na = len(negros_ampla)
    primeiro_esp = n_na + 1
    ultimo_esp = max(neg_esps)
    span = set(range(primeiro_esp, ultimo_esp + 1))
    lacunas = sorted(span - set(neg_esps))
    cadastro_esp = sorted(set(range(1, NEG_TOT + 1)) - set(neg_esps)
                          - {cls_neg[r["pedido"]] for r in negros_ampla})

    # --- exemplos reais da seção 6 (defensivos: nem toda cidade tem os 4) ---
    ex1 = next((x for x in T1 if x["bloco"] == "AMPLA" and isneg(x["gr"])), None)
    ex2 = next((x for x in T1 if x["bloco"] == "NEGRO" and x["gr"]["c"] <= NA), None)
    ex3 = next((x for x in T1 if x["bloco"] == "NEGRO" and x["gr"]["c"] > NA), None)
    ex4 = next((x for x in T1 if x["bloco"] == "PCD" and x["gr"]["c"] <= NA), None)

    n_t1_ampla_negro = sum(1 for x in T1 if x["bloco"] == "AMPLA" and isneg(x["gr"]))
    n_t1_negro_ampla = sum(1 for x in T1 if x["bloco"] == "NEGRO" and x["gr"]["c"] <= NA)
    n_t1_pcd_ampla = sum(1 for x in T1 if x["bloco"] == "PCD" and x["gr"]["c"] <= NA)
    n_t1_negro_vaga_negro = sum(1 for x in T1 if x["bloco"] == "NEGRO" and x["lista"] == "NEGRO")
    n_t1_negro_vaga_pcd = sum(1 for x in T1 if x["bloco"] == "NEGRO" and x["lista"] == "PcD")
    n_t1_ampla_pcd = sum(1 for x in T1 if x["bloco"] == "AMPLA" and ispcd(x["gr"]))
    negro_sem_t1 = sum(1 for r in negros_ampla if r["st"] == "T2")
    negbloco = [x for x in T1 if x["bloco"] == "NEGRO"]
    dupn = sorted(n for n, c in Counter(r["nome"].upper() for r in g).items() if c > 1)

    return dict(cfg=cfg, cid=cfg["id"], nome=cfg["nome"], curto=cfg["curto"],
                cod=cfg["cod"], NA=NA, NN=NN, NP=NP, NV=NV, TAM={"AMPLA": NA, "NEGRO": NN, "PcD": NP},
                marcador=cfg["marcador"], pp=cfg["pp"],
                g=g, ampla=ampla, neg_list=neg_list, pcd_list=pcd_list, LISTA=LISTA,
                cls_neg=cls_neg, cls_pcd=cls_pcd, NEG_TOT=NEG_TOT, PCD_TOT=PCD_TOT,
                T1=T1, t1_ids=t1_ids, t2=t2, aprov=aprov, des=des, des_ids=des_ids,
                cr=cr, cr_ids=cr_ids, cr_seg=cr_seg,
                t3=t3, t3_ids={id(r) for r in t3},
                t1_por_lista=t1_por_lista, t2_por_lista=t2_por_lista,
                des_por_lista=des_por_lista,
                negros_ampla=negros_ampla, pcd_na_ampla=pcd_na_ampla,
                pcd_na_ampla_esp=pcd_na_ampla_esp, blocot1_de=blocot1_de,
                primeiro_esp=primeiro_esp, ultimo_esp=ultimo_esp, span=span,
                lacunas=lacunas, cadastro_esp=cadastro_esp, n_na=n_na,
                ex1=ex1, ex2=ex2, ex3=ex3, ex4=ex4,
                n_t1_ampla_negro=n_t1_ampla_negro, n_t1_negro_ampla=n_t1_negro_ampla,
                n_t1_pcd_ampla=n_t1_pcd_ampla, n_t1_negro_vaga_negro=n_t1_negro_vaga_negro,
                n_t1_negro_vaga_pcd=n_t1_negro_vaga_pcd, n_t1_ampla_pcd=n_t1_ampla_pcd,
                negro_sem_t1=negro_sem_t1, negbloco=negbloco, dupn=dupn, isneg=isneg, ispcd=ispcd)


# =====================================================================
# 2. PAINEL DE UMA CIDADE — seções 1 a 8
# =====================================================================
def painel(c):
    N_A, N_N, N_P, NV = c["NA"], c["NN"], c["NP"], c["NV"]
    g, T1, t2, cr, t3 = c["g"], c["T1"], c["t2"], c["cr"], c["t3"]
    des = c["des"]
    ampla, neg_list, pcd_list = c["ampla"], c["neg_list"], c["pcd_list"]
    cls_neg, cls_pcd, NEG_TOT = c["cls_neg"], c["cls_pcd"], c["NEG_TOT"]
    t1_por_lista, t2_por_lista = c["t1_por_lista"], c["t2_por_lista"]
    des_por_lista = c["des_por_lista"]
    negros_ampla, isneg, ispcd = c["negros_ampla"], c["isneg"], c["ispcd"]
    TAM, CORES_ = c["TAM"], CORES
    t3_por_lista = Counter(r["lista"] for r in t3)
    h = []
    A = h.append

    def busca(r):
        return norm("%s %s %s %s %s %s %s %s" % (r["nome"], r["pedido"], r["c"], r["s2"],
                                                r["lista"], r["posmod"], r.get("cr", "") or "",
                                                "DESISTENTE" if r["st"] == "DES" else ""))

    def attrs(r):
        return ' data-mod="%s" data-st="%s" data-b="%s"' % (r["mod"], r["st"], esc(busca(r)))

    def chip(st):
        return '<span class="st %s">%s</span>' % (st.lower(), ROT_ST[st])

    # ---------- cabeçalho ----------
    A('<h1>C&oacute;d. %s &middot; SOCIOEDUCADOR &middot; %s &mdash; Geral &rarr; '
      'T1 oficial &rarr; T2 oficial</h1>' % (c["cod"], c["curto"]))
    if des:
        if len(des) == 1:
            txt_des = (' <b>1 candidato</b> convocado em 07/05/2026 n&atilde;o consta do ato '
                       'de nomea&ccedil;&atilde;o e est&aacute; marcado como '
                       '<b style="color:#b02a37">DESISTENTE</b> &mdash; n&atilde;o concorre mais.')
        else:
            txt_des = (' <b>%d candidatos</b> convocados em 07/05/2026 n&atilde;o constam do ato '
                       'de nomea&ccedil;&atilde;o e est&atilde;o marcados como '
                       '<b style="color:#b02a37">DESISTENTES</b> &mdash; n&atilde;o concorrem mais.'
                       % len(des))
    else:
        txt_des = ''
    A('<div class="sub">'
      'Classifica&ccedil;&atilde;o geral completa de %s (<b>%s candidatos</b>), '
      'a <b>Turma 1 oficial</b> (Ato de Nomea&ccedil;&atilde;o, DOE 09/06/2026, S&eacute;rie 3 '
      'n&ordm; 102, pp. %s &mdash; <b>%d nomeados</b>) e a <b>Turma 2 oficial</b> '
      '(Edital n&ordm; 12/2026, DOE 21/12/2026, pp. 184&ndash;187, <b>%d convocados</b>). '
      'Os <b>%d candidatos restantes</b> dentro das %d vagas, n&atilde;o convocados em '
      'T1 nem T2, formam a <b>T3 Reconstruída</b> (se&ccedil;&atilde;o 9). '
      'Os <b>%s candidatos</b> fora das %d vagas comp&otilde;em o '
      '<b>Cadastro de Reserva</b> (se&ccedil;&atilde;o 8).<br>'
      'Regra de reserva: Itens 61, 70, 72, 73, 74, 75, 76 e 77 do Edital n&ordm; 01/2024 &ndash; '
      'SEAS/SPS (DOE 27/03/2024). '
      'Clique no nome na barra de busca para seguir um candidato pelas tr&ecirc;s listas.'
      '</div>'
      % (c["nome"], mil(len(g)), c["pp"], len(T1), len(t2),
         len(t3), NV, mil(len(cr)), NV))

    # ---------- barra de pesquisa / filtros ----------
    A('<div class="barra">'
      '<input type="search" id="q-%s" placeholder="Buscar nome, pedido ou classifica&ccedil;&atilde;o geral…">'
      '<label class="ck"><input type="checkbox" class="f" id="c-todos-%s" checked>Todos</label>'
      '<label class="ck"><input type="checkbox" class="f mod" value="AMPLA">Ampla</label>'
      '<label class="ck"><input type="checkbox" class="f mod" value="NEGRO">Negros</label>'
      '<label class="ck"><input type="checkbox" class="f mod" value="PCD">PcD</label>'
      '<label class="ck"><input type="checkbox" class="f st" value="T1">T1</label>'
      '<label class="ck"><input type="checkbox" class="f st" value="T2">T2</label>'
      '<label class="ck"><input type="checkbox" class="f st" value="NAO_T3">T3 Reconstruída</label>'
      '<label class="ck"><input type="checkbox" class="f st" value="DES">Desistentes</label>'
      '<label class="ck"><input type="checkbox" class="f st" value="NAO">N&atilde;o convocados</label>'
      '<span id="cont-%s"></span>'
      '</div>' % (c["cid"], c["cid"], c["cid"]))

    A('<div class="idx"><b>Índice:</b> '
      '<a href="#geral-%s">1. Classifica&ccedil;&atilde;o geral</a>'
      '<a href="#modalidade-%s">2. Por modalidade</a>'
      '<a href="#t1-%s">3. Turma 1 oficial</a>'
      '<a href="#t2-%s">4. Turma 2 oficial</a>'
      '<a href="#negros-%s">5. Negros com nota de ampla</a>'
      '<a href="#explicacao-%s">6. Explica&ccedil;&atilde;o da confus&atilde;o</a>'
      '<a href="#conclusao-%s">7. Conclus&atilde;o</a>'
      '<a href="#cr-%s">8. Cadastro de Reserva</a>'
      '<a href="#previsao-%s">9. PREVIS&Atilde;O &mdash; T3 com o restante dos candidatos</a></div>'
      % tuple([c["cid"]] * 9))

    # ---------------------------------------------------------------- 1
    A('<h2 id="geral-%s">1. CLASSIFICA&Ccedil;&Atilde;O GERAL &mdash; todos os '
      'candidatos de %s</h2>' % (c["cid"], c["nome"]))
    A('<div class="leg">Posi&ccedil;&otilde;es 1&hellip;%d da listagem geral do C&oacute;d. %s. '
      '<b>MODALIDADE</b> = lista de vagas em que o candidato est&aacute; (ou, se fora das %d, '
      'o segmento autodeclarado). <b>POS. NA MODALIDADE</b> = posi&ccedil;&atilde;o '
      'dentro daquela lista (vaga X/Y). <b>Class. geral</b> e <b>posi&ccedil;&atilde;o na '
      'modalidade</b> s&atilde;o informa&ccedil;&otilde;es diferentes &mdash; veja a se&ccedil;&atilde;o 2. '
      'Na coluna T1/T2, <b>SIM</b> marca quem foi <b>nomeado</b> (T1) ou quem '
      '<b>permanece na T2</b>. '
      'Nos <b>filtros</b> da barra superior, <b>Ampla</b> / <b>Negros</b> / <b>PcD</b> '
      'marcam tanto quem ocupa <b>vaga</b> daquela lista quanto quem tem aquele '
      '<b>segmento autodeclarado</b> &mdash; por isso um negro aprovado na ampla '
      'aparece nos dois filtros. <b>N&atilde;o convocados</b> s&atilde;o os %d candidatos '
      'fora das %d vagas. Os <b>desistentes</b> s&atilde;o os %d convocados em '
      '07/05/2026 que n&atilde;o constam do ato de nomea&ccedil;&atilde;o de 09/06/2026 '
      '&mdash; continuam na classifica&ccedil;&atilde;o, mas n&atilde;o concorrem mais. '
      'Para acompanhar um candidato, leia na mesma linha: <b>CLASS. GERAL</b>, '
      'colunas <b>T1</b> e <b>T2</b> (SIM ou &mdash;) e <b>STATUS</b> &mdash; para quem '
      'n&atilde;o foi convocado o STATUS traz tamb&eacute;m a posi&ccedil;&atilde;o no '
      '<b>Cadastro de Reserva</b> (ex.: <span class="st nao">N&Atilde;O CONVOCADO</span> '
      '<span class="st cr">CR-062</span>); para os desistentes, o STATUS &eacute; '
      '<span class="st des">DESISTENTE</span>.</div>'
      % (len(g), c["cod"], NV, sum(1 for r in g if r["st"] == "NAO"), NV, len(des)))
    A('<table class="t" data-nome="1. Classifica&ccedil;&atilde;o geral"><thead><tr>'
      '<th class="n">ORDEM</th><th class="n">CLASS. GERAL</th><th class="n">PEDIDO</th>'
      '<th>NOME</th><th class="n">NOTA</th><th>MODALIDADE</th>'
      '<th>SEGMENTO (autodecl.)</th><th class="n">POS. NA MODALIDADE</th>'
      '<th class="n">T1</th><th class="n">T2</th><th>STATUS</th>'
      '</tr></thead><tbody>')
    for r in g:
        if r["lista"] != "—":
            modal = '%s &middot; vaga %s' % (r["lista"], r["posmod"])
        else:
            modal = 'fora das %d &middot; %s' % (NV, r["s2"])
        A('<tr%s><td class="n">%d</td><td class="n">%d&ordm;</td><td class="n">%s</td>'
          '<td>%s</td><td class="n nota">%s</td><td>%s</td><td>%s</td>'
          '<td class="n">%s</td><td class="n">%s</td><td class="n">%s</td>'
          '<td>%s</td></tr>'
          % (attrs(r), r["c"], r["c"], r["pedido"], esc(r["nome"]), fmt(r["nota"]),
             modal, r["s2"], r["posmod"],
             "SIM" if r["st"] == "T1" else "—",
             "SIM" if r["st"] == "T2" else "—",
             chip(r["st"]) + (' <span class="st cr">%s</span>' % r["cr"]
                              if r["st"] == "NAO" else "")))
    A("</tbody></table>")

    # ---------------------------------------------------------------- 2
    A('<h2 id="modalidade-%s">2. CLASSIFICA&Ccedil;&Atilde;O POR MODALIDADE &mdash; '
      'vaga X de Y</h2>' % c["cid"])
    A('<div class="leg">Aqui a posi&ccedil;&atilde;o &eacute; a <b>vaga dentro da lista</b>, '
      'n&atilde;o a classifica&ccedil;&atilde;o geral. Um mesmo candidato pode ser, por exemplo, '
      '293&ordm; na geral e 37&ordm; entre os negros &mdash; s&atilde;o coisas diferentes. '
      'Cada linha mostra tamb&eacute;m se o candidato j&aacute; est&aacute; na T1, se ficou '
      'para a T2 ou se &eacute; desistente.</div>')
    for lst in ("AMPLA", "NEGRO", "PcD"):
        rows = [r for r in g if r["lista"] == lst]
        n = TAM[lst]
        usados = sum(1 for r in rows if r["st"] == "T1")
        des_here = sum(1 for r in rows if r["st"] == "DES")
        A('<h3 style="border-left-color:#%s">%s &mdash; %d vagas '
          '(%d na T1 + %d na T2 + %d desistente%s)</h3>'
          % (CORES_[lst], NOME_LISTA[lst], n, usados, n - usados - des_here, des_here,
             "s" if des_here != 1 else ""))
        A('<table class="t" data-nome="2. %s"><thead><tr>'
          '<th class="n">VAGA</th><th class="n">CLASS. GERAL</th><th class="n">PEDIDO</th>'
          '<th>NOME</th><th class="n">NOTA</th><th>SEGMENTO</th>'
          '<th class="n">CLASS. NA LISTA ESPECIAL</th><th>STATUS</th>'
          '</tr></thead><tbody>' % NOME_LISTA[lst])
        for r in rows:
            esp = (cls_neg.get(r["pedido"]) if lst == "NEGRO"
                   else cls_pcd.get(r["pedido"]) if lst == "PcD" else None)
            A('<tr%s><td class="n"><b>%d/%d</b></td><td class="n">%d&ordm;</td>'
              '<td class="n">%s</td><td>%s</td><td class="n nota">%s</td><td>%s</td>'
              '<td class="n">%s</td><td>%s</td></tr>'
              % (attrs(r), r["pos"], n, r["c"], r["pedido"], esc(r["nome"]),
                 fmt(r["nota"]), r["s2"], ("%d&ordm;" % esp) if esp else "&mdash;",
                 chip(r["st"])))
        A("</tbody></table>")

    # ---------------------------------------------------------------- 3
    A('<h2 id="t1-%s" style="border-left-color:#c55a11">3. TURMA 1 &mdash; '
      'NOMEA&Ccedil;&Atilde;O OFICIAL (lista publicada)</h2>' % c["cid"])
    A('<div class="destaque"><b>Esta &eacute; a lista OFICIAL.</b> '
      'N&atilde;o foi reconstru&iacute;da: s&atilde;o exatamente os %d candidatos constantes do '
      '<b>Ato de Nomea&ccedil;&atilde;o publicado no DOE de 09/06/2026 (S&eacute;rie 3 '
      'n&ordm; 102, pp. %s)</b>, Anexo &Uacute;nico, bloco '
      '<i>Cargo: %s</i>.<br>'
      'O ato publica a rela&ccedil;&atilde;o em <b>tr&ecirc;s blocos</b> &mdash; '
      '<b>%d AMPLA</b>, <b>%d NEGRO</b>, <b>%d PcD</b> &mdash; que s&atilde;o o <i>r&oacute;tulo '
      'do bloco de publica&ccedil;&atilde;o</i>, e n&atilde;o a lista de vagas da modalidade '
      '(compare com a se&ccedil;&atilde;o 2: as vagas de negro somam %d, n&atilde;o %d).</div>'
      % (len(T1), c["pp"], c["marcador"],
         sum(1 for x in T1 if x["bloco"] == "AMPLA"),
         sum(1 for x in T1 if x["bloco"] == "NEGRO"),
         sum(1 for x in T1 if x["bloco"] == "PCD"), N_N,
         sum(1 for x in T1 if x["bloco"] == "NEGRO")))
    A('<table class="t" data-nome="3. Turma 1 oficial"><thead><tr>'
      '<th class="n">ORDEM NA T1</th><th>BLOCO PUBLICADO</th><th class="n">CLASS. NO BLOCO</th>'
      '<th class="n">PEDIDO</th><th>NOME</th><th class="n">NOTA</th>'
      '<th class="n">CLASS. GERAL</th><th>SEGMENTO (autodecl.)</th>'
      '<th class="n">VAGA (modalidade)</th><th class="n">POS. NA MODALIDADE</th>'
      '<th>STATUS</th></tr></thead><tbody>')
    for x in T1:
        r = x["gr"]
        A('<tr data-mod="%s" data-st="T1" data-b="%s"><td class="n">%d</td>'
          '<td><b style="color:#%s">%s</b></td><td class="n">%d&ordm;</td>'
          '<td class="n">%s</td><td>%s</td><td class="n nota">%s</td>'
          '<td class="n">%d&ordm;</td><td>%s</td><td class="n">%s</td>'
          '<td class="n">%s</td><td>%s</td></tr>'
          % (r["mod"], esc(norm("%s %s %s" % (r["nome"], r["pedido"], r["c"]))), x["ord"],
             CORES_.get({"AMPLA": "AMPLA", "NEGRO": "NEGRO", "PCD": "PcD"}[x["bloco"]], "1f4e78"),
             x["bloco"], x["cbloco"], r["pedido"], esc(r["nome"]), fmt(r["nota"]),
             r["c"], r["s2"],
             ("%s vaga %s" % (r["lista"], r["posmod"])) if r["lista"] != "—" else "&mdash;",
             r["posmod"] if r["lista"] != "—" else "&mdash;",
             chip("T1")))
    A("</tbody></table>")
    if des:
        nomes_des = ' &middot; '.join(
            '%s <span style="color:#777">(pedido %s, %s %s&ordm;)</span>'
            % (esc(r["nome"]), r["pedido"], r["lista"], r["pos"]) for r in des)
        A('<div class="destaque" style="background:#fdf2f3;border-color:#f1aeb5;'
          'border-left-color:#b02a37">'
          '<b>N&atilde;o constam deste ato de nomea&ccedil;&atilde;o &mdash; '
          'DESISTENTES (%d):</b><br>%s<br>'
          'Foram convocados no ato de 07/05/2026 e n&atilde;o foram nomeados em 09/06/2026. '
          'Seguem na classifica&ccedil;&atilde;o geral (se&ccedil;&atilde;o 1) com o status '
          '<span class="st des">DESISTENTE</span>, mas <b>n&atilde;o concorrem mais</b> '
          '&agrave; vaga.</div>' % (len(des), nomes_des))

    # ---------------------------------------------------------------- 4
    A('<h2 id="t2-%s" style="border-left-color:#70ad47">4. TURMA 2 &mdash; '
      'OFICIAL (DOE 21/12/2026)</h2>' % c["cid"])
    A('<div class="leg">S&atilde;o os <b>%d candidatos efetivamente convocados</b> no '
      'Edital n&ordm; 12/2026 (DOE CE 21/12/2026, pp. 184&ndash;187), excluídos os '
      '%d nomeados na T1 oficial e os %d desistentes. A posi&ccedil;&atilde;o '
      '&eacute; a vaga dentro da modalidade; '
      '<b>POS. NA LISTA</b> &eacute; a vaga que o candidato ocupar&aacute; quando a T2 for '
      'chamada.</div>'
      % (len(t2), len(T1), len(des)))
    for lst in ("AMPLA", "NEGRO", "PcD"):
        rows = [r for r in t2 if r["lista"] == lst]
        n = TAM[lst]
        A('<h3 style="border-left-color:#%s">Lista %s &ndash; T2: %d de %d vagas</h3>'
          % (CORES_[lst], lst, len(rows), n))
        if des_por_lista[lst]:
            n_dv = des_por_lista[lst]
            txt_dv = ' e %d %s com desistente%s (%s)' % (
                n_dv, "est&atilde;o" if n_dv > 1 else "est&aacute;",
                "s" if n_dv > 1 else "",
                ("posi&ccedil;&otilde;es %s" if n_dv > 1 else "posi&ccedil;&atilde;o %s")
                % oxford([r["pos"] for r in des if r["lista"] == lst]))
        else:
            txt_dv = ''
        A('<div class="leg">Posi&ccedil;&otilde;es 1&hellip;%d da fila da T2 nesta modalidade. '
          'Das %d vagas, %d foram preenchidas pela T1%s.</div>'
          % (len(rows), n, t1_por_lista[lst], txt_dv))
        A('<table class="t" data-nome="4. T2 %s"><thead><tr>'
          '<th class="n">POS T2</th><th class="n">CLASS. GERAL</th><th class="n">PEDIDO</th>'
          '<th>NOME</th><th>SEGMENTO</th><th>CONDI&Ccedil;&Atilde;O</th>'
          '<th class="n">NASC.</th><th class="n">NOTA</th>'
          '<th class="n">VAGA (POS. NA LISTA)</th><th>STATUS</th></tr></thead><tbody>'
          % lst)
        for i, r in enumerate(rows, 1):
            A('<tr%s><td class="n">%d</td><td class="n">%d&ordm;</td><td class="n">%s</td>'
              '<td>%s</td><td>%s</td><td>%s</td><td class="n">%s</td>'
              '<td class="n nota">%s</td><td class="n"><b>%d/%d</b></td><td>%s</td></tr>'
              % (attrs(r), i, r["c"], r["pedido"], esc(r["nome"]), r["s2"],
                 r["cond"], r["nasc"], fmt(r["nota"]), r["pos"], n, chip("T2")))
        A("</tbody></table>")

    A('<h3 style="border-left-color:#1f4e78">Confer&ecirc;ncia</h3>')
    A('<table class="pequena"><thead><tr><th>LISTA</th><th class="n">VAGAS</th>'
      '<th class="n">T1</th><th class="n">T2</th><th class="n">DES</th>'
      '<th class="n">SOMA</th></tr></thead><tbody>')
    for lst in ("AMPLA", "NEGRO", "PcD"):
        A('<tr><td>%s</td><td class="n">%d</td><td class="n">%d</td>'
          '<td class="n">%d</td><td class="n">%d</td><td class="n">%d</td></tr>'
          % (NOME_LISTA[lst], TAM[lst], t1_por_lista[lst], t2_por_lista[lst],
             des_por_lista[lst],
             t1_por_lista[lst] + t2_por_lista[lst] + des_por_lista[lst]))
    A('<tr><td><b>TOTAL</b></td><td class="n"><b>%d</b></td><td class="n"><b>%d</b></td>'
      '<td class="n"><b>%d</b></td><td class="n"><b>%d</b></td><td class="n"><b>%d</b></td>'
      '</tr></tbody></table>'
      % (NV, len(T1), len(t2), len(des), NV))
    A('<div class="leg">Nota de corte: AMPLA %s &middot; NEGRO %s &middot; PcD %s.</div>'
      % (fmt(ampla[-1]["nota"]), fmt(neg_list[-1]["nota"]), fmt(pcd_list[-1]["nota"])))

    # ---------------------------------------------------------------- 5
    A('<h2 id="negros-%s" style="border-left-color:#7030a0">5. CANDIDATOS NEGROS COM '
      'NOTA SUFICIENTE PARA AMPLA</h2>' % c["cid"])
    A('<div class="leg">S&atilde;o os <b>%d candidatos autodeclarados negros</b> que est&atilde;o '
      'dentro dos <b>%d primeiros</b> da classifica&ccedil;&atilde;o geral. Por defini&ccedil;&atilde;o '
      'da pr&oacute;pria lista, eles ocupam <b>vaga de AMPLA</b> &mdash; por isso o bloco de '
      '<b>%d vagas reservadas</b> come&ccedil;a na <b>%d&ordm; posi&ccedil;&atilde;o</b> da lista '
      'especial negra, e n&atilde;o na 1&ordm;.</div>'
      % (len(negros_ampla), N_A, N_N, c["primeiro_esp"]))
    A('<table class="t" data-nome="5. Negros com nota de ampla"><thead><tr>'
      '<th>CANDIDATO</th><th class="n">NOTA</th><th class="n">CLASS. GERAL</th>'
      '<th class="n">CLASS. NEGRO (especial)</th><th class="n">VAGA AMPLA</th>'
      '<th class="n">VAGA NEGRO</th><th>PUBLICADO NA T1 COMO</th>'
      '<th>COMO DEVE SER CONTABILIZADO</th></tr></thead><tbody>')
    for r in negros_ampla:
        bl = c["blocot1_de"].get(r["pedido"])
        if bl == "AMPLA":
            como = ('<span class="ok">Vaga de AMPLA (%d/%d).</span> Publicado no bloco '
                    'AMPLA da T1 &mdash; o r&oacute;tulo j&aacute; mostra que n&atilde;o '
                    'est&aacute; na reserva.' % (r["pos"], N_A))
        elif bl == "NEGRO":
            como = ('<span class="ok">Vaga de AMPLA (%d/%d), n&atilde;o de negro.</span> '
                    'Aparece no bloco NEGRO da T1, mas isso &eacute; r&oacute;tulo do bloco '
                    'de publica&ccedil;&atilde;o; <b>n&atilde;o consome uma das %d vagas '
                    'reservadas</b> (Item 74).' % (r["pos"], N_A, N_N))
        else:
            como = ('<span class="ruim">DESISTENTE.</span> Convocado no ato de 07/05/2026, '
                    'n&atilde;o consta do ato de nomea&ccedil;&atilde;o de 09/06/2026 '
                    '&mdash; n&atilde;o concorre mais a vaga.'
                    if r["st"] == "DES" else
                    '<span class="ok">Vaga de AMPLA (%d/%d).</span> Ainda n&atilde;o '
                    'consta da T1 oficial &mdash; seguir&aacute; pela T2.' % (r["pos"], N_A))
        A('<tr data-mod="AMPLA NEGRO" data-st="%s" data-b="%s"><td>%s</td>'
          '<td class="n nota">%s</td><td class="n">%d&ordm;</td><td class="n">%s</td>'
          '<td class="n"><b>%d/%d</b></td><td class="n">&mdash;</td>'
          '<td><b style="color:#%s">%s</b></td><td>%s</td></tr>'
          % (r["st"], esc(norm("%s %s" % (r["nome"], r["c"]))), esc(r["nome"]), fmt(r["nota"]),
             r["c"],
             ("%d&ordm;" % cls_neg[r["pedido"]]) if r["pedido"] in cls_neg else "&mdash;",
             r["pos"], N_A,
             CORES_.get(bl, "666") if bl else "666",
             bl if bl else "n&atilde;o consta", como))
    A("</tbody></table>")
    A('<div class="leg"><b>%d</b> foram publicados no bloco AMPLA da T1, <b>%d</b> no bloco '
      'NEGRO da T1 e <b>%d</b> ainda n&atilde;o constam do ato. Nenhum deles ocupa uma das '
      '%d vagas reservadas.</div>'
      % (c["n_t1_ampla_negro"], c["n_t1_negro_ampla"], c["negro_sem_t1"], N_N))

    # ---------------------------------------------------------------- 6
    A('<h2 id="explicacao-%s">6. POR QUE PARECE QUE CANDIDATOS NEGROS COM NOTA DE AMPLA '
      'EST&Atilde;O OCUPANDO VAGAS DE NEGROS?</h2>' % c["cid"])

    A('<div class="cit"><b>A d&uacute;vida que est&aacute; circulando:</b><br>'
      '&ldquo;Se esse candidato negro tinha nota suficiente para ampla concorr&ecirc;ncia, '
      'por que ele est&aacute; ocupando uma vaga de negro? Eu perdi minha vaga por causa '
      'disso?&rdquo;</div>')

    A('<h3 style="border-left-color:#1f4e78">6.1 A resposta curta</h3>')
    A('<div class="destaque">A lista da T1 <b>n&atilde;o</b> est&aacute; dispon&iacute;vel '
      'na ordem em que as pessoas imaginam. O ato de nomea&ccedil;&atilde;o publica os '
      'candidatos em <b>tr&ecirc;s blocos de tamanhos pr&oacute;prios da T1</b> '
      '(%d AMPLA / %d NEGRO / %d PcD = %d), e <b>n&atilde;o</b> na ordem das vagas do concurso '
      '(%d / %d / %d = %d).<br>'
      'Por isso <b>nomes de negros aparecem sob o r&oacute;tulo NEGRO mesmo de quem j&aacute; '
      'ocupa uma vaga de AMPLA</b>. A apar&ecirc;ncia existe; a ocupa&ccedil;&atilde;o '
      'da vaga reservada, na maioria dos casos, n&atilde;o existe.</div>'
      % (sum(1 for x in T1 if x["bloco"] == "AMPLA"),
         sum(1 for x in T1 if x["bloco"] == "NEGRO"),
         sum(1 for x in T1 if x["bloco"] == "PCD"), len(T1), N_A, N_N, N_P, NV))

    A('<h3 style="border-left-color:#1f4e78">6.2 Classifica&ccedil;&atilde;o N&Atilde;O '
      '&eacute; o mesmo que forma de preenchimento da vaga</h3>')
    ex2 = c["ex2"] or c["ex1"] or {"gr": negros_ampla[0], "cbloco": None}
    A('<div class="ex">Um candidato negro aparece <b>duas vezes</b> na contagem e isso '
      '&eacute; normal:<div class="graf">'
      'Classificação geral ................. %dº lugar   (nota %s)\n'
      'Classificação entre NEGROS .......... %dº lugar   (nota %s)\n'
      '\n'
      'As duas colunas respondem a perguntas diferentes.\n'
      'NÃO significam que ele usou duas vagas — e nem uma de negro.</div>'
      'Um candidato s&oacute; pode ocupar <b>uma</b> vaga. A pergunta correta n&atilde;o '
      '&eacute; &ldquo;onde ele apareceu na lista?&rdquo;, mas sim '
      '<b>&ldquo;em qual lista a vaga dele foi contada?&rdquo;</b>.</div>'
      % (ex2["gr"]["c"], fmt(ex2["gr"]["nota"]),
         ex2["cbloco"] if ex2["cbloco"] else cls_neg.get(ex2["gr"]["pedido"], 0),
         fmt(ex2["gr"]["nota"])))

    exemplos = []
    if c["ex1"]:
        exemplos.append(("Exemplo real 1 &mdash; aparece em AMPLA, segmento NEGRO", c["ex1"], "ex1"))
    if c["ex2"]:
        exemplos.append(("Exemplo real 2 &mdash; aparece em NEGRO, mas ocupa AMPLA &nbsp;(este "
                         "&eacute; o caso que causa a confus&atilde;o)", c["ex2"], "ex2"))
    if c["ex3"]:
        exemplos.append(("Exemplo real 3 &mdash; aparece em NEGRO e realmente ocupa vaga de negro",
                         c["ex3"], "ex3t1"))
    elif neg_list:
        exemplos.append(("Exemplo real 3 &mdash; quem realmente ocupa vaga de negro "
                         "(ainda na T2)", {"gr": neg_list[0], "cbloco": None}, "ex3t2"))
    for rot, ex, tipo in exemplos:
        r = ex["gr"]
        esp = cls_neg.get(r["pedido"])
        if tipo == "ex1":
            corpo = ('&bull; publicada na T1 como <b style="color:#%s">%d&ordm; Class AMPLA</b><br>'
                     '&rarr; <span class="ok">ocupa vaga de AMPLA (%d/%d)</span>. Ningu&eacute;m '
                     'discute isso &mdash; ele est&aacute; no bloco AMPLA.'
                     % (CORES_["AMPLA"], ex["cbloco"], r["pos"], N_A))
        elif tipo == "ex2":
            corpo = ('&bull; publicado na T1 no bloco <b style="color:#%s">NEGRO</b>, '
                     'linha &ldquo;%d&ordm; Class NEGRO&rdquo;<br>'
                     '&rarr; <span class="ok">ocupa vaga de AMPLA (%d/%d)</span>, porque est&aacute; '
                     'entre os %d primeiros da geral. <b>N&atilde;o consome uma das %d vagas de negro.'
                     '</b><br>'
                     '&rarr; se ele fosse contado na reserva, as %d vagas cairiam para %d &mdash; e o '
                     'Edital n&ordm; 01/2024, <b>Item 74</b>, pro&iacute;be exatamente isso.'
                     % (CORES_["NEGRO"], ex["cbloco"], r["pos"], N_A, N_A, N_N,
                        N_N, max(N_N - c["n_t1_negro_ampla"], 0)))
        elif tipo == "ex3t1":
            corpo = ('&bull; publicado na T1 no bloco <b style="color:#%s">NEGRO</b><br>'
                     '&rarr; <span class="ok">ocupa vaga de NEGRO (%s)</span> &mdash; ele est&aacute; '
                     'fora dos %d primeiros da geral. <b>Este, sim, &eacute; um uso leg&iacute;timo '
                     'da reserva.</b>' % (CORES_["NEGRO"], r["posmod"], N_A))
        else:
            corpo = ('&bull; consta da <b>T2</b> com <b style="color:#%s">vaga de NEGRO (%s)</b>, '
                     'porque est&aacute; fora dos %d primeiros da geral. <b>Este, sim, &eacute; um '
                     'uso leg&iacute;timo da reserva</b> &mdash; na T1 desta cidade nenhum nome do '
                     'bloco NEGRO ficou fora dos %d, ent&atilde;o a reserva ser&aacute; '
                     'preenchida pela T2.</b>'
                     % (CORES_["NEGRO"], r["posmod"], N_A, N_A))
        pos_esp = (esp if (tipo == "ex1" and c["cfg"].get("ex1_esp_oficial") and esp)
                   else ex.get("cbloco"))
        linhas = ('&bull; %d&ordm; na classifica&ccedil;&atilde;o geral &nbsp;&bull; '
                  '%d&ordm; na lista especial negra<br>' % (r["c"], pos_esp)) if pos_esp else (
                  '&bull; %d&ordm; na classifica&ccedil;&atilde;o geral<br>' % r["c"])
        A('<div class="ex"><b class="cab">%s</b><br>%s &middot; nota %s<br>%s%s</div>'
          % (rot, esc(r["nome"]), fmt(r["nota"]), linhas, corpo))

    if c["pcd_na_ampla"]:
        ex4 = c["ex4"] or {"gr": c["pcd_na_ampla"][0], "cbloco": None}
        r4 = ex4["gr"]
        A('<div class="ex"><b class="cab">Exemplo real 4 &mdash; o mesmo fen&ocirc;meno no PcD '
          '</b><br>%s &middot; nota %s, %d&ordm; na geral, %d&ordm; na lista especial PcD, '
          'publicado no bloco <b style="color:#%s">PCD</b> da T1<br>'
          '&rarr; <span class="ok">ocupa vaga de AMPLA (%d/%d)</span>. '
          'Por isso as <b>%d vagas de PcD come&ccedil;am na %d&ordm; posi&ccedil;&atilde;o</b> '
          'da lista especial: as <b>%d primeiras</b> j&aacute; estavam na ampla.</div>'
          % (esc(r4["nome"]), fmt(r4["nota"]), r4["c"],
             ex4["cbloco"] if ex4["cbloco"] else cls_pcd.get(r4["pedido"], 0),
             CORES_["PcD"], r4["pos"], N_A, N_P,
             (max(c["pcd_na_ampla_esp"]) + 1) if c["pcd_na_ampla_esp"] else 1,
             len(c["pcd_na_ampla"])))

    # 6.3 — efeito matemático sobre as vagas
    A('<h3 style="border-left-color:#7030a0">6.3 O efeito matem&aacute;tico sobre as vagas'
      '</h3>')
    lbls = ["1º … %dº" % c["n_na"], "%dº" % c["primeiro_esp"],
            "%dº … %dº" % (c["primeiro_esp"], c["ultimo_esp"]),
            "%dº … %dº" % (c["ultimo_esp"] + 1, NEG_TOT)]
    P = max(len(x) for x in lbls)
    if c["lacunas"]:
        det = (', %d delas são "PcD e\n               Negro" e entraram pela lista PcD: %s'
               % (len(c["lacunas"]), oxford(c["lacunas"])))
    else:
        det = " para %d vagas" % N_N
    A('<div class="graf">LISTA ESPECIAL NEGRA (oficial): %d candidatos, do 1º ao %dº\n'
      '\n'
      '  %s→ %d negros estão ENTRO dos %d primeiros da geral\n'
      '             → ocupam vaga de AMPLA\n'
      '             → Item 74: "aprovados dentro do número de vagas ofertadas para\n'
      '               ampla concorrência NÃO SERÃO COMPUTADOS para o preenchimento\n'
      '               das vagas reservadas para candidatos negros"\n'
      '  ────────────────────────────────────────────────────────────────────────\n'
      '  %s→ %dº geral, nota %s → primeiro FORA dos %d\n'
      '  %s→ as %d VAGAS RESERVADAS (%d posições%s)\n'
      '  %s→ cadastro de reserva\n'
      '\n'
      'CONTABILIDADE: %d (ampla) + %d (reservadas) = %d negros aprovados\n'
      'Nada some, nada é duplicado.</div>'
      % (NEG_TOT, NEG_TOT,
         lbls[0].ljust(P), c["n_na"], N_A,
         lbls[1].ljust(P), neg_list[0]["c"], fmt(neg_list[0]["nota"]), N_A,
         lbls[2].ljust(P), N_N, len(c["span"]), det,
         lbls[3].ljust(P),
         c["n_na"], N_N, c["n_na"] + N_N))

    B = c["ex3"] if c["ex3"] else ({"gr": neg_list[0], "cbloco": None} if neg_list else ex2)
    A('<div class="ex"><b class="cab">Como um candidato afeta &mdash; ou n&atilde;o afeta '
      '&mdash; o candidato seguinte</b><br><br>'
      '<b>Candidato A</b>: %s &mdash; %d&ordm; geral, %s, nota %s.<br>'
      '&rarr; Vaga de <b>AMPLA</b>. A vaga de negro dele <b>continua inteira</b> para quem '
      'veio depois. Ele <b>n&atilde;o</b> empurra ningu&eacute;m na lista de %d.<br><br>'
      '<b>Candidato B</b>: %s &mdash; %d&ordm; geral, %s, nota %s, '
      'vaga NEGRO %s.<br>'
      '&rarr; Vaga de <b>NEGRO</b>. Se A entrasse na reserva, B sairia de %s '
      'para %s. Como A <b>n&atilde;o</b> entra (Item 74), B permanece em <b>%s</b>.<br><br>'
      'Portanto: <b>%s n&atilde;o prejudica %s</b>. S&oacute; quem est&aacute; fora dos %d '
      'primeiros consome vaga reservada.</div>'
      % (esc(ex2["gr"]["nome"]), ex2["gr"]["c"],
         ("%d&ordm; entre negros" % ex2["cbloco"]) if ex2["cbloco"] else "na lista especial negra",
         fmt(ex2["gr"]["nota"]),
         N_N,
         esc(B["gr"]["nome"]), B["gr"]["c"],
         ("%d&ordm; entre negros" % B["cbloco"]) if B.get("cbloco") else "na lista especial negra",
         fmt(B["gr"]["nota"]), B["gr"]["posmod"], B["gr"]["posmod"],
         B["gr"]["pos"] + 1, B["gr"]["posmod"],
         esc(ex2["gr"]["nome"].split()[0]), esc(B["gr"]["nome"].split()[0]), N_A))

    A('<h3 style="border-left-color:#1f4e78">6.4 A regra do edital &mdash; verificada, '
      'n&atilde;o presumida</h3>')
    A('<div class="cit"><b>Edital n&ordm; 01/2024 &ndash; SEAS/SPS (DOE 27/03/2024)</b><br><br>'
      '<b>Item 74.</b> &ldquo;Os candidatos negros aprovados dentro do n&uacute;mero de vagas '
      'ofertadas para ampla concorr&ecirc;ncia <b>n&atilde;o ser&atilde;o computados</b> para '
      'efeito do preenchimento das vagas reservadas para candidatos negros.&rdquo;<br><br>'
      '<b>Item 144.</b> &ldquo;Os candidatos negros (pretos ou pardos) concorrer&atilde;o '
      '<b>concomitantemente</b> &agrave;s vagas reservadas para negros e &agrave;s vagas '
      'destinadas &agrave; ampla disputa, de acordo com a sua classifica&ccedil;&atilde;o no '
      'Concurso.&rdquo;<br><br>'
      '<b>Item 70</b> (PcD). Quem tem defici&ecirc;ncia confirmada ter&aacute; seu nome '
      '&ldquo;inclu&iacute;do na <b>lista geral de classificados (ampla disputa e PcD)</b> '
      '&hellip; e na <b>lista especial (somente PcD)</b>&rdquo; &mdash; ou seja, aparecer na '
      'lista de PcD tamb&eacute;m n&atilde;o significa ter consumido vaga de PcD.<br><br>'
      '<b>Item 61.</b> PcD 5%% &middot; <b>Item 72.</b> Negros 20%% &middot; '
      '<b>Item 76.</b> vaga remanescente reverte para a ampla &middot; '
      '<b>Item 77.</b> contrata&ccedil;&atilde;o observa ordem de classifica&ccedil;&atilde;o, '
      'altern&acirc;ncia e proporcionalidade.<br><br>'
      '<b>Anexo I.</b> C&oacute;d. %s Socioeducador/%s: <b>AD %d &middot; '
      'NEG %d &middot; PcD %d &middot; TOTAL %d</b>.</div>'
      % (c["cod"], c["nome"], N_A, N_N, N_P, NV))
    A('<div class="leg">Todos os quatro pontos da conclus&atilde;o abaixo foram conferidos: '
      '(1) classifica&ccedil;&atilde;o geral completa, (2) a lista oficial da T1 extra&iacute;da '
      'do PDF do DOE, (3) as tr&ecirc;s listas por modalidade e (4) os itens do edital acima. '
      'Nada foi presumido.</div>')

    A('<h3 style="border-left-color:#c00000">6.5 &ldquo;Eu perdi minha vaga porque um '
      'candidato negro com nota maior entrou pela cota?&rdquo;</h3>')
    A('<div class="destaque"><b>N&atilde;o, voc&ecirc; n&atilde;o perdeu vaga de negro por '
      'causa de um negro com nota de ampla &mdash; matematicamente isso n&atilde;o ocorre '
      'nesta lista.</b><br><br>'
      '<b>1. Quando o negro com nota de ampla n&atilde;o prejudica ningu&eacute;m:</b> '
      'quando a classifica&ccedil;&atilde;o geral dele est&aacute; entre os '
      '<b>%d primeiros</b>. Nesse caso ele ocupa uma vaga de <b>AMPLA</b> e as '
      '<b>%d vagas de negro ficam intactas</b>. &Eacute; o caso de <b>%d</b> dos candidatos '
      'da lista &mdash; veja a tabela integral da <a href="#negros-%s">se&ccedil;&atilde;o 5</a>. '
      'No ato da T1, <b>%d</b> deles aparecem no bloco NEGRO e s&atilde;o exatamente os que '
      'est&atilde;o causando a impress&atilde;o.</div>'
      % (N_A, N_N, len(negros_ampla), c["cid"], c["n_t1_negro_ampla"]))
    A('<div class="destaque"><b>2. Quando ele efetivamente ocupa uma vaga reservada:</b> '
      'quando a classifica&ccedil;&atilde;o geral dele est&aacute; <b>fora</b> dos %d '
      'primeiros (nota abaixo do corte de ampla, %s). A&iacute; ele consome 1 das %d vagas '
      '&mdash; e o pr&oacute;ximo candidato negro sobe uma posi&ccedil;&atilde;o. Isso '
      '&eacute; o funcionamento normal da reserva e n&atilde;o &eacute; &ldquo;furto&rdquo;: '
      'as %d vagas foram criadas justamente para isso (Item 72).</div>'
      % (N_A, fmt(ampla[-1]["nota"]), N_N, N_N))
    dentro_neg = [x for x in c["negbloco"] if x["gr"]["c"] <= N_A]
    fora_neg = len(c["negbloco"]) - c["n_t1_negro_ampla"]
    if fora_neg > 0 and dentro_neg:
        A('<div class="destaque"><b>3. Como isso aparece visualmente na lista da T1:</b> o ato '
          'publica <b>%d linhas no bloco NEGRO</b>, mas <b>%d</b> delas (as %d&ordm;&ndash;'
          '%d&ordm; da lista especial) t&ecirc;m classifica&ccedil;&atilde;o geral dentro dos %d '
          '&rarr; s&atilde;o vaga de AMPLA. As demais <b>%d</b> est&atilde;o fora dos %d: '
          '<b>%d</b> ocupam vaga de NEGRO e <b>%d</b> s&atilde;o &ldquo;PcD e Negro&rdquo; que '
          'entraram pela lista PcD. '
          'Al&eacute;m disso, o bloco AMPLA da T1 traz <b>%d negros</b> &mdash; o que prova que '
          'o r&oacute;tulo do bloco &eacute; separa&ccedil;&atilde;o editorial, n&atilde;o vaga.'
          '</div>'
          % (len(c["negbloco"]), c["n_t1_negro_ampla"],
             min(x["cbloco"] for x in dentro_neg), max(x["cbloco"] for x in dentro_neg), N_A,
             fora_neg, N_A,
             c["n_t1_negro_vaga_negro"], c["n_t1_negro_vaga_pcd"],
             c["n_t1_ampla_negro"]))
    else:
        A('<div class="destaque"><b>3. Como isso aparece visualmente na lista da T1:</b> o ato '
          'publica <b>%d linhas no bloco NEGRO</b> e <b>todas</b> t&ecirc;m '
          'classifica&ccedil;&atilde;o geral dentro dos %d (faixa da lista especial '
          '%d&ordm;&ndash;%d&ordm;) &rarr; <b>nenhuma</b> consome vaga de NEGRO: s&atilde;o '
          'vaga de AMPLA. Por isso a reserva de %d vagas ficou <b>&iacute;ntegra</b> e ser&aacute; '
          'preenchida pela T2. '
          'Al&eacute;m disso, o bloco AMPLA da T1 traz <b>%d negros</b> &mdash; o que prova que '
          'o r&oacute;tulo do bloco &eacute; separa&ccedil;&atilde;o editorial, n&atilde;o vaga.'
          '</div>'
          % (len(c["negbloco"]), N_A,
             min(x["cbloco"] for x in c["negbloco"]), max(x["cbloco"] for x in c["negbloco"]),
             N_N, c["n_t1_ampla_negro"]))
    A('<div class="destaque"><b>4. Por que a T1 causa essa impress&atilde;o:</b> porque '
      'mostra a T1 em blocos de tamanhos pr&oacute;prios (%d/%d/%d) em vez dos totais do '
      'concurso (%d/%d/%d), e quem l&ecirc; associa &ldquo;apareceu no bloco NEGRO = '
      'pegou vaga de negro&rdquo;. A associa&ccedil;&atilde;o &eacute; natural, mas '
      'n&atilde;o &eacute; verdadeira &mdash; o Item 74 diz o contr&aacute;rio, e a '
      'conta fecha: %d na ampla + %d reservadas = <b>%d negros aprovados</b>.</div>'
      % (sum(1 for x in T1 if x["bloco"] == "AMPLA"),
         sum(1 for x in T1 if x["bloco"] == "NEGRO"),
         sum(1 for x in T1 if x["bloco"] == "PCD"), N_A, N_N, N_P,
         len(negros_ampla), N_N, len(negros_ampla) + N_N))

    # ---------------------------------------------------------------- 7
    A('<h2 id="conclusao-%s">7. CONCLUS&Atilde;O</h2>' % c["cid"])
    A('<div class="destaque"><b>A interpreta&ccedil;&atilde;o de que &ldquo;todo negro que '
      'aparece na lista de negros est&aacute; tirando a vaga de outro negro&rdquo; N&Atilde;O '
      '&eacute; correta.</b><br><br>'
      '&bull; Dos <b>%d</b> candidatos negros com nota para ampla, <b>todos</b> ocupam vaga '
      'de AMPLA; nenhum consome uma das %d vagas reservadas (Item 74 do Edital n&ordm; '
      '01/2024).<br>'
      '&bull; Por isso a lista de %d vagas de negro come&ccedil;a na <b>%d&ordm; posi&ccedil;&atilde;o</b> '
      'da lista especial: as <b>%d primeiras</b> j&aacute; estavam na ampla. '
      'A reserva est&aacute; <b>inteira</b>.<br>'
      '&bull; A T1 oficial publica %d/%d/%d (blocos da pr&oacute;pria T1), e n&atilde;o '
      '%d/%d/%d (vagas do concurso). <b>%d</b> negros do bloco NEGRO da T1 s&atilde;o, na '
      'verdade, vaga de AMPLA &mdash; da&iacute; a impress&atilde;o.<br>'
      '&bull; No bloco AMPLA da T1 ha <b>%d</b> negros e <b>%d</b> PcD, o que confirma que a '
      'coluna SEGMENTO &eacute; autodeclara&ccedil;&atilde;o e n&atilde;o a lista de chamada.<br>'
      '&bull; A divis&atilde;o oficial &eacute;: <b>T1 = %d</b> nomeados &rarr; '
      '<b>T2 Oficial = %d</b> convocados (DOE 21/12/2026) '
      '+ <b>T3 Reconstruída = %d</b> remanescentes. Somando: <b>%d</b> '
      '(%d/%d/%d por modalidade em T1 + T2 Oficial).<br><br>'
      'A T1 est&aacute; publicada da forma como foi publicada; a confus&atilde;o vem da '
      'leitura dela como se fosse a lista das vagas de cota.</div>'
      % (len(negros_ampla),
         N_N,
         N_N, c["primeiro_esp"], c["n_na"],
         sum(1 for x in T1 if x["bloco"] == "AMPLA"),
         sum(1 for x in T1 if x["bloco"] == "NEGRO"),
         sum(1 for x in T1 if x["bloco"] == "PCD"),
         N_A, N_N, N_P, c["n_t1_negro_ampla"],
         c["n_t1_ampla_negro"], c["n_t1_ampla_pcd"],
         len(T1), len(t2), len(t3), NV,
         t1_por_lista["AMPLA"] + t2_por_lista["AMPLA"],
         t1_por_lista["NEGRO"] + t2_por_lista["NEGRO"],
         t1_por_lista["PcD"] + t2_por_lista["PcD"]))

    # ---------------------------------------------------------------- 8
    A('<h2 id="cr-%s" style="border-left-color:#bf8f00">8. CADASTRO DE RESERVA &mdash; '
      'LISTA GERAL</h2>' % c["cid"])

    A('<div class="destaque"><b>CADASTRO DE RESERVA &mdash; %s</b><br><br>'
      '&bull; <b>Total de candidatos no CR:</b> %d<br>'
      '&bull; <b>Primeiro colocado no CR:</b> %s &mdash; classifica&ccedil;&atilde;o geral '
      '<b>%d&ordm;</b> (<span class="st cr">%s</span>)<br>'
      '&bull; <b>&Uacute;ltimo candidato da base:</b> %s &mdash; classifica&ccedil;&atilde;o geral '
      '<b>%d&ordm;</b> (<span class="st cr">%s</span>)<br><br>'
      '&bull; <b>Composi&ccedil;&atilde;o por segmento:</b> Ampla <b>%d</b> &middot; '
      'Negros <b>%d</b> &middot; PcD <b>%d</b> &nbsp;(soma %d, cada candidato contado '
      'uma &uacute;nica vez)</div>'
      % (c["curto"], len(cr), esc(cr[0]["nome"]), cr[0]["c"], cr[0]["cr"],
         esc(cr[-1]["nome"]), cr[-1]["c"], cr[-1]["cr"],
         c["cr_seg"]["AMPLA"], c["cr_seg"]["NEGRO"], c["cr_seg"]["PCD"], len(cr)))

    if des:
        txt_des_f = ' + DESISTENTES (%d)' % len(des)
        txt_des_gr = ('        &darr;\n'
                      'DESISTENTES ........................... %d  (convocados em 07/05/2026,\n'
                      '                                          ausentes do ato de nomeação)\n'
                      % len(des))
        txt_sub_g = ' &minus; %d &minus; %d &minus; %d' % (len(T1), len(t2), len(des))
    else:
        txt_des_f = ''
        txt_des_gr = ''
        txt_sub_g = ' &minus; %d &minus; %d' % (len(T1), len(t2))

    A('<div class="formula">CLASSIFICA&Ccedil;&Atilde;O GERAL (%d) = T1 (%d) + T2 (%d)'
      '%s + CADASTRO DE RESERVA (%d)</div>'
      % (len(g), len(T1), len(t2), txt_des_f, len(cr)))

    A('<div class="graf">CLASSIFICAÇÃO GERAL ................. %d candidatos (1º … %dº)\n'
      '        &darr;\n'
      'T1 OFICIAL ............................ %d  (Ato de Nomeação, DOE 09/06/2026)\n'
      '        &darr;\n'
      'T2 RECONSTRUÍDA ....................... %d\n'
      '%s'
      '        &darr;\n'
      'CADASTRO DE RESERVA ................... %d  (CR-001 … CR-%d)\n'
      '\n'
      '%d%s = %d</div>'
      % (len(g), len(g), len(T1), len(t2), txt_des_gr, len(cr), len(cr),
         len(g), txt_sub_g, len(cr)))

    A('<div class="leg">A <b>ordem no Cadastro de Reserva</b> (CR-001, CR-002&hellip;) '
      '&eacute; uma numera&ccedil;&atilde;o pr&oacute;pria e <b>n&atilde;o confundir</b> com a '
      '<b>classifica&ccedil;&atilde;o geral</b>: o <span class="st cr">CR-001</span> do CR '
      '&eacute; o primeiro da reserva, mas a classifica&ccedil;&atilde;o geral dele pode ser, '
      'por exemplo, <b>%d&ordm;</b>. As duas informa&ccedil;&otilde;es aparecem em colunas '
      'separadas na tabela abaixo.</div>' % cr[0]["c"])

    A('<div class="destaque"><b>Aten&ccedil;&atilde;o:</b> a posi&ccedil;&atilde;o de um '
      'candidato no Cadastro de Reserva <b>n&atilde;o deve ser interpretada apenas observando '
      'seu segmento/autodeclara&ccedil;&atilde;o</b>. Candidatos negros que tamb&eacute;m '
      'possuem pontua&ccedil;&atilde;o suficiente para ampla podem aparecer relacionados ao '
      'segmento negro, mas isso <b>n&atilde;o significa automaticamente</b> que estejam '
      'consumindo uma vaga reservada. A explica&ccedil;&atilde;o completa est&aacute; na '
      '<a href="#explicacao-%s">se&ccedil;&atilde;o 6</a>.</div>' % c["cid"])

    A('<div class="leg"><b>MODALIDADE DA VAGA</b> e <b>SEGMENTO (autodeclara&ccedil;&atilde;o)</b> '
      'continuam sendo informa&ccedil;&otilde;es distintas: <b>todos</b> os candidatos do CR '
      'est&atilde;o <b>fora das %d vagas</b>, por isso a coluna de modalidade da vaga '
      '&eacute; <b>&mdash;</b>. O que define a fila aqui &eacute; a '
      '<b>classifica&ccedil;&atilde;o geral</b>; o segmento &eacute; apenas a '
      'autodeclara&ccedil;&atilde;o, e <b>CLASS. NA MODALIDADE</b> mostra a posi&ccedil;&atilde;o '
      'na lista especial oficial (quando existir).</div>' % NV)

    A('<div class="crbar"><b>Ver o CR por:</b>'
      '<label class="ck"><input type="radio" name="crf-%s" class="f cr" value="" checked>Todos</label>'
      '<label class="ck"><input type="radio" name="crf-%s" class="f cr" value="AMPLA">Ampla</label>'
      '<label class="ck"><input type="radio" name="crf-%s" class="f cr" value="NEGRO">Negros</label>'
      '<label class="ck"><input type="radio" name="crf-%s" class="f cr" value="PCD">PcD</label>'
      '<span id="cont-cr-%s"></span></div>'
      % tuple([c["cid"]] * 5))
    A('<div class="leg">Estes filtros s&atilde;o <b>locais desta se&ccedil;&atilde;o</b> e '
      'combinam-se com os filtros e com a <b>busca</b> da barra superior (a busca tamb&eacute;m '
      'encontra candidatos do CR pelo nome, pedido, classifica&ccedil;&atilde;o geral ou '
      '<b>n&uacute;mero CR</b>). Ao pesquisar, a coluna STATUS mostra '
      '<b>CADASTRO DE RESERVA</b> e a primeira coluna mostra a posi&ccedil;&atilde;o no CR.<br>'
      'Os filtros s&atilde;o por <b>segmento autodeclarado</b>: os <b>%d</b> candidatos '
      '&ldquo;PcD e Negro&rdquo; aparecem em <i>Negros</i> e tamb&eacute;m em <i>PcD</i> '
      '(mesma regra dos filtros do restante da p&aacute;gina). J&aacute; o '
      '<b>resumo l&aacute; acima conta cada candidato uma &uacute;nica vez</b> '
      '&mdash; Ampla %d + Negros %d + PcD %d = %d.</div>'
      % (c["cr_seg"]["PCD"] - sum(1 for r in cr if r["s2"] == "PcD"),
         c["cr_seg"]["AMPLA"], c["cr_seg"]["NEGRO"], c["cr_seg"]["PCD"], len(cr)))

    A('<table class="t" data-nome="8. Cadastro de Reserva"><thead><tr>'
      '<th class="n">ORDEM NO CR</th><th class="n">CLASS. GERAL</th><th class="n">PEDIDO</th>'
      '<th>NOME</th><th class="n">NOTA</th><th class="n">MODALIDADE DA VAGA</th>'
      '<th>SEGMENTO (autodecl.)</th><th class="n">CLASS. NA MODALIDADE</th>'
      '<th>STATUS</th></tr></thead><tbody>')
    for r in cr:
        A('<tr data-cr="1"%s><td class="n"><b>%s</b></td><td class="n">%d&ordm;</td>'
          '<td class="n">%s</td><td>%s</td><td class="n nota">%s</td>'
          '<td class="n">&mdash;</td><td>%s</td><td class="n">%s</td>'
          '<td><span class="st cr">CADASTRO DE RESERVA</span></td></tr>'
          % (attrs(r), r["cr"], r["c"], r["pedido"], esc(r["nome"]), fmt(r["nota"]),
             r["s2"], r["posmod"]))
    A("</tbody></table>")
    A('<div class="leg">Fila do CR em ordem de classifica&ccedil;&atilde;o geral: '
      '<b>%s &hellip; %s</b>. Quem for convocado em futuras publica&ccedil;&otilde;es sai do '
      'CR e passa a constar como T1 ou T2.</div>' % (cr[0]["cr"], cr[-1]["cr"]))

    # ---------------------------------------------------------------- 9
    # ---------------------------------------------------------------- 9
    # Dados para a ferramenta interativa de projecao (T3 com o restante dos candidatos)
    import json as _json
    def _cand_t2(r):
        return {"c": r["c"], "pedido": r["pedido"], "nome": r["nome"],
                "seg": r["s2"], "lista": r["lista"], "pos": r["pos"],
                "nota": fmt(r["nota"]), "mod": r["mod"]}
    def _mod_efetiva_negro(r):
        s = r["s2"]
        if "Negro" in s:
            return "NEGRO"
        if "PcD" in s:
            return "PcD"
        return "AMPLA"
    def _mod_efetiva_pcd(r):
        s = r["s2"]
        if "PcD" in s:
            return "PcD"
        if "Negro" in s:
            return "NEGRO"
        return "AMPLA"
    def _cand_cr(r):
        return {"c": r["c"], "pedido": r["pedido"], "nome": r["nome"],
                "seg": r["s2"], "lista": r["lista"], "posmod": r["posmod"],
                "nota": fmt(r["nota"]), "mod": r["mod"],
                "modEfNegro": _mod_efetiva_negro(r),
                "modEfPcD": _mod_efetiva_pcd(r)}
    t2_by_mod = {lst: [_cand_t2(r) for r in t2 if r["lista"] == lst]
                 for lst in ("AMPLA", "NEGRO", "PcD")}
    cr_negro = {lst: [] for lst in ("AMPLA", "NEGRO", "PcD")}
    cr_pcd = {lst: [] for lst in ("AMPLA", "NEGRO", "PcD")}
    for r in cr:
        cr_negro[_mod_efetiva_negro(r)].append(_cand_cr(r))
        cr_pcd[_mod_efetiva_pcd(r)].append(_cand_cr(r))
    # T2 sorted by general classification (for Mode B)
    t2_sorted = [_cand_t2(r) for r in sorted(t2, key=lambda r: r["c"])]
    proj_data = {
        "city": c["cid"],
        "nome": c["nome"],
        "tam": {"AMPLA": TAM["AMPLA"], "NEGRO": TAM["NEGRO"], "PcD": TAM["PcD"]},
        "t2": t2_by_mod,
        "t2sorted": t2_sorted,
        "crNegro": cr_negro,
        "crPcD": cr_pcd,
        "maxT2": {lst: len(t2_by_mod[lst]) for lst in ("AMPLA", "NEGRO", "PcD")},
        "maxCRNegro": {lst: len(cr_negro[lst]) for lst in ("AMPLA", "NEGRO", "PcD")},
        "maxCRPcD": {lst: len(cr_pcd[lst]) for lst in ("AMPLA", "NEGRO", "PcD")},
    }
    A('<script type="application/json" id="projdata-%s">%s</script>'
      % (c["cid"], _json.dumps(proj_data, ensure_ascii=False)))

    # ---------------------------------------------------------------- 9
    # T2 Oficial (1a convocacao) e T3 Reconstruida (2a convocacao / remanescentes)
    A('<h2 id="previsao-%s" style="border-left-color:#8e44ad">9. T2 OFICIAL (1a '
      'CONVOCACAO) E T3 RECONSTRUIDA (2a CONVOCACAO)</h2>' % c["cid"])
    A('<div class="destaque" style="background:#fdecea;border-color:#f5c6cb;'
      'border-left-color:#c00000">'
      '<b>T2 OFICIAL:</b> candidatos efetivamente convocados no Edital n&ordm; 12/2026 '
      '(DOE CE 21/12/2026, pp. 184&ndash;187). '
      '<b>T3 RECONSTRUIDA:</b> candidatos restantes dentro das %d vagas, '
      'n&atilde;o convocados em T1 nem T2, ordenados por classifica&ccedil;&atilde;o '
      'geral. '
      '<b>Nenhuma dessas listas representa convocacao oficial adicional.</b> '
      'O Cadastro de Reserva (secao 8) permanece separado e inalterado.</div>'
      % NV)
    A('<div class="cit">'
      '<b>Metodologia:</b> T2 Oficial = os %d candidatos constantes da convocacao '
      'oficial do DOE 21/12/2026. T3 Reconstruida = candidatos da CLASSIFICACAO '
      'GERAL dentro das %d vagas (LISTA) que n&atilde;o foram convocados em T1 '
      'nem em T2 Oficial, excluindo desistentes. '
      'A ordem preserva a classificacao geral original. '
      'Nenhum candidato e duplicado ou excluido. O CR nao e utilizado.</div>'
      % (len(t2), NV))
    A('<div class="destaque" style="background:#fff3cd;border-color:#ffc107;'
      'border-left-color:#ffc107">'
      'As informacoes apresentadas n&atilde;o determinam a ordem oficial de '
      'convoca&ccedil;&atilde;o. A T3 e uma reconstrucao/projecao matematica, '
      'não um ato administrativo. '
      'N&atilde;o constituem resultado oficial, garantia de convoca&ccedil;&atilde;o ou '
      'previs&atilde;o vinculante da SEAS.</div>')

    # Resumo comparativo por cidade e modalidade
    A('<h3 style="border-left-color:#1f4e78">Resumo comparativo &mdash; %s</h3>' % c["nome"])
    A('<table class="pequena"><thead><tr><th>MODALIDADE</th>'
      '<th class="n">VAGAS</th><th class="n">T1</th><th class="n">T2 OFICIAL</th>'
      '<th class="n">T3 RECONSTRUIDA</th><th class="n">DES</th>'
      '<th class="n">SOMA</th></tr></thead><tbody>')
    total_v = total_t1 = total_t2 = total_t3 = total_des = total_soma = 0
    for lst in ("AMPLA", "NEGRO", "PcD"):
        v = TAM[lst]
        t1 = t1_por_lista[lst]
        t2c = t2_por_lista[lst]
        t3c = t3_por_lista[lst]
        d = des_por_lista[lst]
        soma = t1 + t2c + t3c + d
        total_v += v
        total_t1 += t1
        total_t2 += t2c
        total_t3 += t3c
        total_des += d
        total_soma += soma
        A('<tr><td>%s</td><td class="n">%d</td><td class="n">%d</td>'
          '<td class="n">%d</td><td class="n">%d</td><td class="n">%d</td>'
          '<td class="n">%d</td></tr>'
          % (NOME_LISTA[lst], v, t1, t2c, t3c, d, soma))
    A('<tr><td><b>TOTAL</b></td><td class="n"><b>%d</b></td>'
      '<td class="n"><b>%d</b></td><td class="n"><b>%d</b></td>'
      '<td class="n"><b>%d</b></td><td class="n"><b>%d</b></td>'
      '<td class="n"><b>%d</b></td></tr></tbody></table>'
      % (total_v, total_t1, total_t2, total_t3, total_des, total_soma))

    # T2 — Primeira Convocacao (already rendered above in the summary tables)
    A('<h3 style="border-left-color:#8e44ad">T3 &mdash; SEGUNDA CONVOCACAO</h3>')
    # T2 Oficial (1a convocacao) — todos os candidatos convocados no DOE
    A('<h3 style="border-left-color:#2f6b21">T2 Oficial — 1a Convocacao</h3>')
    A('<div class="leg">%d candidatos efetivamente convocados no Edital n&ordm; 12/2026 '
      '(DOE CE 21/12/2026, pp. 184&ndash;187), ordenados por classificação geral.</div>'
      % len(t2))
    for lst in ("AMPLA", "NEGRO", "PcD"):
        rows = [r for r in t2 if r["lista"] == lst]
        n = len(rows)
        A('<h4 style="border-left-color:#%s;margin:10px 0 2px;font-size:13px">%s — %d candidatos</h4>'
          % (CORES_[lst], NOME_LISTA[lst], n))
        if not rows:
            A('<div class="leg">Nenhum candidato nesta modalidade.</div>')
            continue
        A('<table class="t" data-nome="T2 oficial 1a convocacao %s"><thead><tr>'
          '<th class="n">POS</th><th class="n">CLASS. GERAL</th><th class="n">PEDIDO</th>'
          '<th>NOME</th><th>SEGMENTO</th><th class="n">NOTA</th>'
          '<th class="n">VAGA (POS. NA LISTA)</th></tr></thead><tbody>' % lst)
        for i, r in enumerate(rows, 1):
            A('<tr%s><td class="n">%d</td><td class="n">%d&ordm;</td><td class="n">%s</td>'
              '<td>%s</td><td>%s</td><td class="n nota">%s</td>'
              '<td class="n"><b>%d/%d</b></td></tr>'
              % (attrs(r), i, r["c"], r["pedido"], esc(r["nome"]), r["s2"],
                 fmt(r["nota"]), r["pos"], TAM[lst]))
        A("</tbody></table>")

    # T3 Reconstruída (2ª convocação) — remanescentes dentro das vagas
    A('<h3 style="border-left-color:#7030a0">T3 Reconstruída — 2a Convocacao (remanescentes)</h3>')
    A('<div class="leg">%d candidatos restantes dentro das %d vagas, '
      'n&atilde;o convocados em T1 nem T2 Oficial, ordenados por classificação geral. '
      'Projeção — não é convocação oficial.</div>'
      % (len(t3), NV))
    for lst in ("AMPLA", "NEGRO", "PcD"):
        rows = [r for r in t3 if r["lista"] == lst]
        n = len(rows)
        A('<h4 style="border-left-color:#%s;margin:10px 0 2px;font-size:13px">%s — %d candidatos</h4>'
          % (CORES_[lst], NOME_LISTA[lst], n))
        if not rows:
            A('<div class="leg">Nenhum candidato nesta modalidade.</div>')
            continue
        A('<table class="t" data-nome="T3 2a convocacao %s"><thead><tr>'
          '<th class="n">POS</th><th class="n">CLASS. GERAL</th><th class="n">PEDIDO</th>'
          '<th>NOME</th><th>SEGMENTO</th><th class="n">NOTA</th>'
          '<th class="n">VAGA (POS. NA LISTA)</th></tr></thead><tbody>' % lst)
        for i, r in enumerate(rows, 1):
            A('<tr%s><td class="n">%d</td><td class="n">%d&ordm;</td><td class="n">%s</td>'
              '<td>%s</td><td>%s</td><td class="n nota">%s</td>'
              '<td class="n"><b>%d/%d</b></td></tr>'
              % (attrs(r), i, r["c"], r["pedido"], esc(r["nome"]), r["s2"],
                 fmt(r["nota"]), r["pos"], TAM[lst]))
        A("</tbody></table>")

    # Cadastro de Reserva — permanece separado
    A('<h3 style="border-left-color:#bf8f00">Cadastro de Reserva — inalterado</h3>')
    A('<div class="leg">O CR permanece exatamente como esta (secao 8), sem alteracoes. '
      'Nenhum candidato do CR foi utilizado nas convocacoes acima. '
      'Total no CR: %d candidatos.</div>' % len(cr))

    # Explicacao curta
    A('<div class="destaque" style="background:#f5f0fa;border-color:#d8c5e8;'
      'border-left-color:#8e44ad">'
      '<b>Resumo da estrutura:</b><br>'
      '&bull; <b>T1 = %d</b> nomeados (Ato de Nomeação, DOE 09/06/2026).<br>'
      '&bull; <b>T2 Oficial = %d</b> convocados (Edital nº 12/2026, DOE 21/12/2026).<br>'
      '&bull; <b>T3 Reconstruída = %d</b> remanescentes dentro das vagas, '
      'não convocados em T1 nem T2.<br>'
      '&bull; <b>CR = %d</b> candidatos fora das %d vagas (Cadastro de Reserva).<br>'
      '&bull; <b>T1 + T2 + T3 + DES + CR = %d</b> (classificação geral completa).</div>'
      % (len(T1), len(t2), len(t3), len(cr), NV, len(g)))

    return "".join(h)





# =====================================================================
# 3. VALIDAÇÃO (console)
# =====================================================================
def valida(c):
    probs, info = [], []

    def chk(cond, t, d):
        (info if cond else probs).append((t, d))

    NA, NN, NP, NV = c["NA"], c["NN"], c["NP"], c["NV"]
    g, T1, t2, cr, t3 = c["g"], c["T1"], c["t2"], c["cr"], c["t3"]
    chk(len(c["ampla"]) == NA and len(c["neg_list"]) == NN and len(c["pcd_list"]) == NP,
        "Quantidade por modalidade",
        "AMPLA %d/%d · NEGRO %d/%d · PcD %d/%d" % (
            len(c["ampla"]), NA, len(c["neg_list"]), NN, len(c["pcd_list"]), NP))
    ids = [id(r) for r in c["ampla"] + c["neg_list"] + c["pcd_list"]]
    chk(len(set(ids)) == NV == len(ids), "Duplicados nas vagas",
        "%d registros, %d distintos" % (len(ids), len(set(ids))))
    chk(len(T1) == len(c["t1_ids"]), "Quantidade da T1",
        "%d linhas, %d pedidos distintos" % (len(T1), len(c["t1_ids"])))
    chk(not [x for x in T1 if x["pedido"] not in {r["pedido"] for r in c["aprov"]}],
        "T1 fora das vagas", "0 candidato(s) da T1 fora das vagas")
    chk(not (c["t1_ids"] & {r["pedido"] for r in t2}), "Sobreposição T1 x T2",
        "%d em comum" % len(c["t1_ids"] & {r["pedido"] for r in t2}))
    des = c["des"]
    des_ids = {r["pedido"] for r in des}
    chk(not (des_ids & c["t1_ids"]), "Sobreposição T1 x Desistentes",
        "%d em comum" % len(des_ids & c["t1_ids"]))
    chk(not (des_ids & {r["pedido"] for r in t2}), "Sobreposição T2 x Desistentes",
        "%d em comum" % len(des_ids & {r["pedido"] for r in t2}))
    chk(all(r["lista"] != "—" for r in des), "Desistentes dentro das vagas",
        "%d de %d com vaga atribuída" % (sum(1 for r in des if r["lista"] != "—"), len(des)))
    chk(len(des) == len(des_ids & {r["pedido"] for r in g}), "Desistentes declarados = aplicados",
        "%d declarados, %d na página" % (len(des_ids), len(des)))
    t2_within_vagas = [r for r in t2 if r["lista"] != "—"]
    chk(len(T1) + len(t2_within_vagas) + len(t3) + len(des) == NV,
        "T1 + T2 Oficial (dentro das vagas) + T3 + Desistentes = vagas",
        "%d + %d + %d + %d = %d" % (len(T1), len(t2_within_vagas), len(t3), len(des),
                                    len(T1) + len(t2_within_vagas) + len(t3) + len(des)))
    chk([r["c"] for r in g] == list(range(1, len(g) + 1)), "Posições da classificação geral",
        "1…%d contíguas e sem repetição" % len(g))
    for nome, lst, n in (("AMPLA", c["ampla"], NA), ("NEGRO", c["neg_list"], NN),
                         ("PcD", c["pcd_list"], NP)):
        p = [c["LISTA"][id(r)][1] for r in lst]
        chk(p == list(range(1, n + 1)), "Posições na lista %s" % nome,
            "1…%d contíguas" % n if p == list(range(1, n + 1)) else "sequência irregular")
    inv = [(a["c"], a["nota"], b["c"], b["nota"]) for a, b in zip(g, g[1:])
           if a["nota"] < b["nota"]]
    chk(not inv, "Notas x posição na geral",
        "0 inversões" if not inv else "%d inversões" % len(inv))
    chk(len(g) == len(T1) + len(t2) + len(t3) + len(des) + len(cr),
        "Classificação geral = T1 + T2 Oficial + T3 + Desistentes + Cadastro de Reserva",
        "%d = %d + %d + %d + %d + %d" % (len(g), len(T1), len(t2), len(t3), len(des), len(cr)))
    chk(len(c["cr_ids"]) == len(cr), "Duplicados no Cadastro de Reserva",
        "%d registros, %d distintos" % (len(cr), len(c["cr_ids"])))
    chk(len(c["t3_ids"]) == len(t3), "Duplicados na T3 Reconstruída",
        "%d registros, %d distintos" % (len(t3), len(c["t3_ids"])))
    chk(not (c["cr_ids"] & {id(x["gr"]) for x in T1}), "CR × T1", "0")
    chk(not (c["cr_ids"] & {id(r) for r in t2}), "CR × T2 Oficial", "0")
    chk(not (c["cr_ids"] & {id(r) for r in des}), "CR × Desistentes", "0")
    chk(not (c["cr_ids"] & c["t3_ids"]), "CR × T3", "0")
    chk(not (c["t1_ids"] & c["t3_ids"]), "T1 × T3", "0")
    chk(not ({id(r) for r in t2} & c["t3_ids"]), "T2 Oficial × T3", "0")
    cobertos = ({id(x["gr"]) for x in T1} | {id(r) for r in t2}
                | {id(r) for r in t3} | {id(r) for r in des} | c["cr_ids"])
    chk(len(cobertos) == len(g), "Cada candidato em exatamente uma lista",
        "%d de %d cobertos por T1, T2 Oficial, T3, desistentes ou CR" % (len(cobertos), len(g)))
    cr_c = [r["c"] for r in cr]
    chk(cr_c == sorted(cr_c), "Ordem do Cadastro de Reserva",
        "%dº … %dº" % (cr_c[0], cr_c[-1]) if cr_c else "vazio")
    chk(all(r["lista"] == "—" for r in cr), "CR fora das vagas",
        "%d de %d sem vaga atribuída" % (sum(1 for r in cr if r["lista"] == "—"), len(cr)))
    return info, probs


# =====================================================================
# 4. CSVs
# =====================================================================
def escreve_csvs(c):
    cid = c["cid"]
    sufixo = "" if cid == "fortaleza" else "_%s" % cid
    base = [
        ("turma2_ampla%s.csv" % sufixo, "AMPLA", [r for r in c["t2"] if r["lista"] == "AMPLA"]),
        ("turma2_negro%s.csv" % sufixo, "NEGRO", [r for r in c["t2"] if r["lista"] == "NEGRO"]),
        ("turma2_pcd%s.csv" % sufixo, "PcD", [r for r in c["t2"] if r["lista"] == "PcD"]),
    ]
    for fn, _lst, rows in base:
        with open(fn, "w", newline="", encoding="utf-8-sig") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["POS_T2", "CLASS_GERAL", "PEDIDO", "NOME", "SEGMENTO",
                        "CONDICAO", "NASCIMENTO", "NOTA_TOTAL", "POS_NA_LISTA", "TURMA"])
            for i, r in enumerate(rows, 1):
                w.writerow([i, r["c"], r["pedido"], r["nome"], r["s2"], r["cond"],
                            r["nasc"], fmt(r["nota"]), r["pos"], "T2"])
        print("csv: %s %d" % (fn, len(rows)))
    fn = "turma2_reconstruida%s.csv" % sufixo
    with open(fn, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["POS_T2", "CLASS_GERAL", "PEDIDO", "NOME", "SEGMENTO",
                    "LISTA", "POS_NA_LISTA", "NOTA_TOTAL", "TURMA"])
        for i, r in enumerate(c["t2"], 1):
            w.writerow([i, r["c"], r["pedido"], r["nome"], r["s2"], r["lista"],
                        r["pos"], fmt(r["nota"]), "T2"])
    print("csv: %s" % fn)
    fn = "desistentes%s.csv" % sufixo
    with open(fn, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["POS_NA_LISTA", "PEDIDO", "NOME", "SEGMENTO", "CLASS_GERAL",
                    "NOTA_TOTAL", "MOTIVO"])
        for r in c["des"]:
            w.writerow([r["pos"], r["pedido"], r["nome"], r["s2"], r["c"],
                        fmt(r["nota"]),
                        "Convocado em 07/05/2026 e ausente do ato de nomeacao de 09/06/2026"])
        print("csv: %s %d" % (fn, len(c["des"])))
    import math as _m
    # T2 - Primeira Convocacao (estatica: ceil(n/2) por modalidade)
    fn = "t2_primeira_convocacao%s.csv" % sufixo
    with open(fn, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["POS", "CLASS_GERAL", "PEDIDO", "NOME", "SEGMENTO",
                    "LISTA", "POS_NA_LISTA", "NOTA_TOTAL", "CONVOCACAO"])
        for lst in ("AMPLA", "NEGRO", "PcD"):
            rows = [r for r in c["t2"] if r["lista"] == lst]
            k = _m.ceil(len(rows) / 2.0) if rows else 0
            for i, r in enumerate(rows[:k], 1):
                w.writerow([i, r["c"], r["pedido"], r["nome"], r["s2"], r["lista"],
                            r["pos"], fmt(r["nota"]), "T2 - PRIMEIRA CONVOCACAO"])
        print("csv: %s" % fn)
    # T3 - Segunda Convocacao (estatica: restante)
    fn = "t3_segunda_convocacao%s.csv" % sufixo
    with open(fn, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["POS", "CLASS_GERAL", "PEDIDO", "NOME", "SEGMENTO",
                    "LISTA", "POS_NA_LISTA", "NOTA_TOTAL", "CONVOCACAO"])
        for lst in ("AMPLA", "NEGRO", "PcD"):
            rows = [r for r in c["t2"] if r["lista"] == lst]
            k = _m.ceil(len(rows) / 2.0) if rows else 0
            for i, r in enumerate(rows[k:], 1):
                w.writerow([i, r["c"], r["pedido"], r["nome"], r["s2"], r["lista"],
                            r["pos"], fmt(r["nota"]), "T3 - SEGUNDA CONVOCACAO"])
        print("csv: %s" % fn)


# =====================================================================
# 5. MONTAGEM DO SITE
# =====================================================================
CSS = """
:root{--bar:46px;--cidh:44px}
body{font-family:Segoe UI,Arial,sans-serif;margin:24px;color:#222}
h1{font-size:20px;margin:0 0 4px} h2{font-size:16px;margin:30px 0 6px;
   border-left:6px solid #1f4e78;padding-left:9px}
h3{font-size:14.5px;margin:22px 0 4px;padding-left:9px;border-left:6px solid #999}
.sub{color:#666;font-size:13px;margin-bottom:14px}
table{border-collapse:collapse;width:100%;font-size:12.5px;margin-top:6px}
th{background:#1f4e78;color:#fff;padding:5px 7px;text-align:left;
   position:sticky;top:var(--bar);z-index:20}
td{padding:4px 7px;border-bottom:1px solid #e6e6e6}
tr:nth-child(even){background:#f7f9fc}
td.n,th.n{text-align:center;white-space:nowrap}
.nota{font-weight:600}
.leg{font-size:13px;color:#444;margin:6px 0 0}
.cidbar{position:sticky;top:0;z-index:70;background:#fff;padding:7px 10px;
   display:flex;gap:8px;align-items:center;flex-wrap:wrap;
   border-bottom:2px solid #1f4e78;box-shadow:0 1px 5px rgba(0,0,0,.14)}
.cidbar .tit{font-size:13px;font-weight:700;color:#1f4e78;margin-right:6px}
.cid{font:inherit;font-size:13.5px;padding:6px 13px;border:1px solid #b9c8d8;
   background:#f4f7fb;color:#1f4e78;border-radius:5px;cursor:pointer;
   display:inline-flex;align-items:center;gap:7px}
.cid .n{font-size:11.5px;background:#dde7f2;border-radius:9px;padding:1px 7px;color:#33557a}
.cid:hover{background:#e7eef7}
.cid.ativo{background:#1f4e78;border-color:#1f4e78;color:#fff}
.cid.ativo .n{background:#2f6aa8;color:#fff}
.barra{position:sticky;top:var(--cidh);z-index:60;background:#fff;padding:7px 10px;
   display:flex;gap:14px;align-items:center;flex-wrap:wrap;
   border-bottom:2px solid #1f4e78;box-shadow:0 1px 5px rgba(0,0,0,.14)}
.barra input[type=search]{padding:5px 9px;font-size:13.5px;width:330px;
   border:1px solid #bbb;border-radius:4px}
.ck{font-size:13px;display:inline-flex;align-items:center;gap:4px;cursor:pointer;
   white-space:nowrap}
.ck input{margin:0}
#cont,#cont-fortaleza,#cont-juazeiro,#cont-sobral{font-size:12.5px;color:#1f4e78;
   font-weight:600;margin-left:auto}
.idx{font-size:13px;margin:10px 0 4px;line-height:2}
.idx a{color:#1f4e78;text-decoration:none;margin-right:14px;
   border-bottom:1px dotted #1f4e78}
.st{display:inline-block;padding:1px 7px;border-radius:9px;font-size:11.5px;
   font-weight:700;white-space:nowrap}
.st.t1{background:#fce4d6;color:#9c3b00}
.st.t2{background:#e2efda;color:#2f6b21}
.st.des{background:#fbe5e6;color:#b32234;border:1px solid #eab3b9}
.st.nao{background:#eee;color:#666}
.st.cr{background:#fff3cd;color:#8a6d00;border:1px solid #f0d68a}
.crbar{display:flex;gap:13px;align-items:center;flex-wrap:wrap;font-size:13px;
   background:#fff8e6;border:1px solid #f0d68a;border-left:6px solid #bf8f00;
   padding:7px 12px;margin:12px 0 4px;border-radius:4px}
[id^=cont-cr]{font-size:12.5px;color:#8a6d00;font-weight:700;margin-left:auto}
.destaque{background:#fff8e6;border:1px solid #f0d68a;border-left:6px solid #e0a800;
   padding:12px 16px;margin:14px 0;font-size:13.5px;line-height:1.65}
.cit{background:#f4f7fb;border-left:6px solid #1f4e78;padding:10px 14px;
   margin:12px 0;font-size:13.5px;line-height:1.6}
.ex{background:#fafafa;border:1px solid #e0e0e0;border-radius:5px;
   padding:10px 14px;margin:10px 0;font-size:13.5px;line-height:1.7}
.ex b.cab{color:#1f4e78}
.formula{font-family:Consolas,monospace;background:#1f4e78;color:#fff;
   padding:8px 12px;border-radius:4px;font-size:13.5px;display:inline-block;
   margin:6px 0}
table.pequena{width:auto;min-width:420px;font-size:13px}
ul{font-size:13.5px;line-height:1.75} li{margin-bottom:5px}
.ok{color:#2f6b21;font-weight:700} .ruim{color:#b00020;font-weight:700}
.graf{font-family:Consolas,monospace;font-size:12.5px;background:#f7f9fc;
   border:1px solid #dfe6ee;padding:10px 14px;line-height:1.6;
   white-space:pre;overflow-x:auto}
#topo{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));
   transform:translateX(-50%);z-index:90;
   width:46px;height:46px;
   border-radius:50%;border:none;background:#1f4e78;color:#fff;font-size:21px;
   line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.28);
   opacity:0;visibility:hidden;transition:opacity .25s,background .2s}
#topo.on{opacity:.95;visibility:visible}
#topo:hover{opacity:1;background:#2a6aa8}
@media (max-width:640px){
   #topo{width:54px;height:54px;font-size:25px;
      bottom:calc(14px + env(safe-area-inset-bottom))}
}
"""

JS = """
<script>
(function(){
 var painelAtivo=CID_INICIAL, t=null;
 function P(){return document.getElementById('painel-'+painelAtivo)}
 function el(id){return document.getElementById(id+'-'+painelAtivo)}
 function qall(s){return [].slice.call(P().querySelectorAll(s))}
 function ajusta(){
   var cb=document.querySelector('.cidbar'), b=P().querySelector('.barra');
   var h=cb?cb.offsetHeight:44;
   document.documentElement.style.setProperty('--cidh',h+'px');
   document.documentElement.style.setProperty('--bar',(h+(b?b.offsetHeight:46))+'px');
 }
 function aplicar(){
   var qq=el('q'),txt=((qq&&qq.value)||'').trim().toUpperCase(),
       M=qall('.f.mod').filter(function(c){return c.checked}).map(function(c){return c.value}),
       S=qall('.f.st').filter(function(c){return c.checked}).map(function(c){return c.value}),
       crf=qall('.f.cr').filter(function(c){return c.checked}),
       C=(crf[0]||{}).value||'',
       cont=el('cont'),contcr=el('cont-cr'),
       rows=qall('tr[data-b]'),crrows=qall('tr[data-cr]'),
       vis=0,crv=0;
   for(var i=0;i<rows.length;i++){
     var r=rows[i],ok=true;
     if(txt && r.getAttribute('data-b').indexOf(txt)<0) ok=false;
     if(ok && M.length){
       var rm=(r.getAttribute('data-mod')||'').split(' ');
       ok=M.some(function(m){return rm.indexOf(m)>=0});
     }
     if(ok && r.getAttribute('data-cr') && C){
       ok=(r.getAttribute('data-mod')||'').split(' ').indexOf(C)>=0;
     }
     if(ok && S.length) ok=S.indexOf(r.getAttribute('data-st'))>=0;
     r.style.display=ok?'':'none';
     if(ok) vis++;
     if(r.getAttribute('data-cr') && ok) crv++;
   }
   var gt=P().querySelector('table.t tbody'),
       gv=gt?gt.querySelectorAll('tr:not([style*="none"])').length:0,
       tot=P().getAttribute('data-n');
   if(cont) cont.textContent=vis+' de '+rows.length+' linhas visíveis'
     +' · geral: '+gv+' de '+tot;
   if(contcr) contcr.textContent=crv+' de '+crrows.length+' no Cadastro de Reserva';
 }
 function deb(){clearTimeout(t);t=setTimeout(aplicar,140)}
 function liga(){
   var qq=el('q'), todos=el('c-todos');
   if(qq) qq.addEventListener('input',deb);
   if(todos) todos.addEventListener('change',function(){
     if(todos.checked) qall('.f.mod,.f.st').forEach(function(c){c.checked=false});
     aplicar();
   });
   qall('.f.mod,.f.st').forEach(function(c){
     c.addEventListener('change',function(){
       if(c.checked && todos) todos.checked=false;
       var alg=qall('.f.mod,.f.st').some(function(x){return x.checked});
       if(todos) todos.checked=!alg;
       aplicar();
     });
   });
   qall('.f.cr').forEach(function(c){ c.addEventListener('change',aplicar); });
 }
 [].slice.call(document.querySelectorAll('.cid')).forEach(function(b){
   b.addEventListener('click',function(){
     var id=b.getAttribute('data-cid');
     if(id===painelAtivo) return;
     painelAtivo=id;
     [].slice.call(document.querySelectorAll('.cid')).forEach(function(x){
       x.classList.toggle('ativo',x===b);
     });
     [].slice.call(document.querySelectorAll('.painel')).forEach(function(p){
       p.hidden=(p.id!=='painel-'+id);
     });
     liga(); ajusta(); aplicar();
     window.scrollTo({top:0,behavior:'smooth'});
   });
 });
 window.addEventListener('resize',ajusta);
 var topo=document.getElementById('topo');
 window.addEventListener('scroll',function(){
   if(window.scrollY>300) topo.classList.add('on');
   else topo.classList.remove('on');
 });
 topo.addEventListener('click',function(){
   window.scrollTo({top:0,behavior:'smooth'});
 });
 liga(); ajusta(); aplicar();
})();
</script>
"""


# =====================================================================
# 5b. GOATCONTADOR (contador de visitas)
#      Fonte do numero: endpoint oficial
#      https://zappazero.goatcounter.com/counter/TOTAL.json
#      Nenhum valor e fixado no HTML; nenhum localStorage.
#      Documentacao: https://www.goatcounter.com/help/visitor-counter
#      O numero exibido e o TOTAL do site (caminho especial "TOTAL").
# =====================================================================
GC_SITE = "zappazero"
GC_CSS = '\n#gc-visitas{margin:26px 0 8px;padding:9px 13px;font-size:13.5px;\n   background:#f4f7fb;border:1px solid #dfe6ee;border-left:6px solid #1f4e78;\n   border-radius:4px;color:#444}\n#gc-visitas .gc-rotulo{color:#1f4e78;font-weight:600}\n#gc-visitas #gcvc-views{font-weight:700;color:#1f4e78;font-size:14.5px;margin-left:3px}\n#gc-visitas .gc-status{color:#888;font-style:italic}\n#gc-visitas .gc-credito{display:block;margin-top:3px;font-size:11.5px;color:#999}\n'

GC_BLOCO = '<script data-goatcounter="https://zappazero.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>\n<div id="gc-visitas"><span class="gc-rotulo">Total de visitas do site:</span><span id="gc-status" class="gc-status"></span><span class="gc-credito">Contagem fornecida pelo <a href="https://www.goatcounter.com/" rel="noopener" style="color:#999">GoatCounter</a>.</span></div>\n<script>\n(function(){\n  var giros=0, t=null, t2=null;\n  function semTotal(){\n    var st=document.getElementById(\'gc-status\');\n    if(st && !document.getElementById(\'gcvc-views\'))\n      st.textContent=\' indisponível no momento\';\n  }\n  function tenta(){\n    if(!(window.goatcounter && window.goatcounter.visit_count)) return;\n    clearInterval(t);\n    window.goatcounter.visit_count({\n      append:\'#gc-visitas\',\n      path:\'TOTAL\',\n      type:\'html\',\n      no_branding:true,\n      attr:{role:\'img\',\n            \'aria-label\':\'Total de visitas do site, fornecido pelo GoatCounter\'},\n      style:\'#gcvc-for,#gcvc-by{display:none!important}\'\n    });\n    t2=setTimeout(semTotal,4000);\n  }\n  t=setInterval(function(){ if(++giros>100){clearInterval(t);semTotal();return;} tenta(); },100);\n  setTimeout(function(){ if(!(window.goatcounter&&window.goatcounter.visit_count)){clearInterval(t);semTotal();} },10000);\n})();\n</script>\n'

# Marcas que devem aparecer exatamente uma vez no HTML gerado.
# Servem de trava contra duplicacao se o bloco for injetado mais de uma vez.
GC_MARCAS = ("data-goatcounter=", 'id="gc-visitas"', "visit_count({",
             "#gc-visitas{")





def monta(paineis):
    h = []
    A = h.append
    A('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">')
    A('<meta name="viewport" content="width=device-width,initial-scale=1">')
    A('<title>Socioeducador &ndash; Cód. 10 Fortaleza, 11 Juazeiro do Norte e 12 Sobral '
      '&ndash; Geral &rarr; T1 oficial &rarr; T2 reconstru&iacute;da</title>')
    A('<style>%s%s</style></head>' % (CSS, GC_CSS))
    A('<div class="cidbar"><span class="tit">Cidade:</span>')
    for cfg, c, _html in paineis:
        A('<button type="button" class="cid%s" data-cid="%s">%s '
          '<span class="n">%s</span></button>'
          % (" ativo" if cfg["id"] == CIDADES[0]["id"] else "", cfg["id"],
             cfg["nome"], mil(len(c["g"]))))
    A('</div>')
    for cfg, c, ph in paineis:
        primeiro = (cfg["id"] == CIDADES[0]["id"])
        A('<div class="painel" id="painel-%s" data-n="%d"%s>%s</div>'
          % (cfg["id"], len(c["g"]), "" if primeiro else " hidden", ph))
    A('<button id="topo" type="button" aria-label="Voltar ao topo" '
      'title="Voltar ao topo">&#8593;</button>')
    A(JS.replace("CID_INICIAL", '"%s"' % CIDADES[0]["id"]))
    A(GC_BLOCO)
    A('</body></html>')
    return "".join(h)


# =====================================================================
# 6. MAIN
# =====================================================================
if __name__ == "__main__":
    paineis, ctxs = [], []
    for cfg in CIDADES:
        c = prepara(cfg)
        ctxs.append(c)
        paineis.append((cfg, c, painel(c)))
        print("=" * 72)
        print("%s (Cód. %s)" % (c["nome"], c["cod"]))
        escreve_csvs(c)
        info, probs = valida(c)
        for t, d in info:
            print("  OK  %-44s %s" % (t[:44], d))
        for t, d in probs:
            print("  !!  %-44s %s" % (t[:44], d))
        print("  T1 bloco publicado:", dict(Counter(x["bloco"] for x in c["T1"])))
        print("  T1 por lista reconstr.:", dict(c["t1_por_lista"]))
        print("  T2 por lista:", dict(c["t2_por_lista"]))
        print("  negros com nota de ampla:", len(c["negros_ampla"]))
        print("  CR:", len(c["cr"]), c["cr_seg"])

    html = monta(paineis)
    # trava: o bloco do GoatCounter deve aparecer exatamente uma vez
    for _marca in GC_MARCAS:
        _n = html.count(_marca)
        assert _n == 1, "GoatCounter: %r aparece %d vezes (esperado 1)" % (
            _marca, _n)
    for out in ("turma2_reconstruida.html", "index.html"):
        open(out, "w", encoding="utf-8").write(html)
        print("\nhtml: %s (%d bytes)" % (out, os.path.getsize(out)))
