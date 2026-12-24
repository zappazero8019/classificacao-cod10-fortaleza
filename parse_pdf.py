import pdfplumber, re, json, statistics
from collections import defaultdict

PDF = r"C:\Users\Samuel\Downloads\do20260327p03-5-80completo.pdf"
NUM = re.compile(r"^\d+$")

COLS = [
    ("nome", 70, 138), ("cod", 138, 160),
    ("cargo", 160, 232), ("seg", 232, 274), ("cond", 274, 318),
    ("nasc", 318, 375), ("les", 375, 402), ("f1", 402, 432),
    ("tit", 432, 465), ("pfc", 465, 485), ("total", 485, 515),
    ("cls", 515, 999),
]
TOL = 2.0


def clusters(tops):
    tops = sorted(tops)
    out, cur = [], [tops[0]]
    for t in tops[1:]:
        if t - cur[-1] <= TOL:
            cur.append(t)
        else:
            out.append(cur)
            cur = [t]
    out.append(cur)
    return out


def parse():
    recs = []
    active_sec = "cabecalho"
    with pdfplumber.open(PDF) as pdf:
        for i, p in enumerate(pdf.pages):
            txt = p.extract_text() or ""
            sec_tops = []
            for m in re.finditer(r"Listagem de [^\n]*", txt):
                h = m.group(0).strip()
                pat = re.escape(h.split("\u2013")[0].strip()[:40])
                hit = p.search(pat)
                if hit:
                    sec_tops.append((hit[0]["top"], h))
            sec_tops.sort()

            words = p.extract_words(use_text_flow=False, keep_blank_chars=False)
            if not words:
                continue
            pedido_tops = sorted(w["top"] for w in words
                                 if w["text"] == "PEDIDO" and not NUM.match(w["text"]))
            if not pedido_tops:
                continue

            bounds = sorted(set([round(t, 2) for t in pedido_tops] +
                                [round(t, 2) for t, _ in sec_tops]))

            # group words into line clusters
            line_tops = clusters([w["top"] for w in words])
            line_of = {}
            for idx, g in enumerate(line_tops):
                for t in g:
                    line_of[round(t, 1)] = idx

            # candidate anchors: line containing numeric x<95 and numeric x>515
            lines = defaultdict(list)
            for w in words:
                lines[line_of[round(w["top"], 1)]].append(w)
            anchors = []
            for li, ws in lines.items():
                a = [w for w in ws if w["x0"] < 95 and NUM.match(w["text"])]
                b = [w for w in ws if w["x0"] > 515 and NUM.match(w["text"])]
                if a and b:
                    top = min(w["top"] for w in ws)
                    anchors.append((top, int(a[0]["text"]), int(b[0]["text"])))
            anchors.sort()
            if not anchors:
                continue

            for bi, htop in enumerate([b for b in bounds
                                       if any(w["text"] == "PEDIDO" and abs(w["top"] - b) < 1
                                              for w in words)]):
                bend = None
                for nb in bounds:
                    if nb > htop + 1:
                        bend = nb
                        break
                bend = bend if bend else p.height + 1
                blk = [a for a in anchors if htop < a[0] < bend]
                if not blk:
                    continue
                px = [w["x0"] for t, _, _ in blk for w in words
                      if abs(w["top"] - t) <= TOL and w["x0"] < 95 and NUM.match(w["text"])]
                delta = (statistics.median(px) if px else 51.4) - 51.4

                edges = [htop] + [(blk[k][0] + blk[k + 1][0]) / 2
                                  for k in range(len(blk) - 1)] + [bend]
                for k, (t, pedido, cls) in enumerate(blk):
                    lo, hi = edges[k], edges[k + 1]
                    lo = max(lo, htop)
                    hi = min(hi, bend)
                    sel = sorted((w for w in words if lo <= w["top"] < hi),
                                 key=lambda w: (w["top"], w["x0"]))
                    sec = active_sec
                    for stop, sname in sec_tops:
                        if t > stop:
                            sec = sname
                    r = {"sec": sec, "page": i, "pedido": pedido, "cls": cls}
                    for name, x0, x1 in COLS:
                        r[name] = " ".join(
                            w["text"] for w in sel
                            if (x0 + delta) <= w["x0"] < (x1 + delta))
                    recs.append(r)
                    active_sec = sec
    return recs


if __name__ == "__main__":
    recs = parse()
    json.dump(recs, open("parsed.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    bysec = defaultdict(list)
    for r in recs:
        bysec[r["sec"]].append(r)
    for s, rs in bysec.items():
        cs = [r["cls"] for r in rs]
        print("====", s)
        print("   registros:", len(rs), "| cls:", min(cs), "->", max(cs),
              "| unicos:", len(set(cs)))
