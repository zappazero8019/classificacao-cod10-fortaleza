import sys
from collections import defaultdict
import pdfplumber

f = sys.argv[1] if len(sys.argv) > 1 else "turma 1.0.pdf"
pages = [int(x) for x in sys.argv[2].split(",")] if len(sys.argv) > 2 else [1, 9]
with pdfplumber.open(f) as pdf:
    for pi in pages:
        p = pdf.pages[pi - 1]
        print("===== pagina", pi, "size", p.width, p.height, "=====")
        ws = p.extract_words(x_tolerance=1.5, y_tolerance=2)
        b = defaultdict(list)
        for w in ws:
            b[round(w["top"])].append(w)
        for y in sorted(b):
            print(y, " | ".join("%s@%.0f" % (w["text"], w["x0"])
                                for w in sorted(b[y], key=lambda z: z["x0"])))
