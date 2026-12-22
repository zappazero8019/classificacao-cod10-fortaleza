import json, os, csv
from collections import Counter

base=r"C:\Users\Samuel\Documents\classificação"
errors=[]
ok=[]

def check(name, cond, detail=""):
    if cond:
        ok.append((name,detail))
        print("OK  ", name, detail)
    else:
        errors.append((name,detail))
        print("ERR ", name, detail)

# load
t2=json.load(open(os.path.join(base,'t2_oficial_doe_2026_12_21.json'),encoding='utf-8'))
t1=json.load(open(os.path.join(base,'t1_doe.json'),encoding='utf-8'))
parsed=json.load(open(os.path.join(base,'parsed.json'),encoding='utf-8'))
t3=json.load(open(os.path.join(base,'t3_previsao_fortaleza.json'),encoding='utf-8'))
rows=t2['rows']

# 1 integrity counts
fort=[r for r in rows if r['city']=='FORTALEZA']
sob=[r for r in rows if r['city']=='SOBRAL']
jua=[r for r in rows if r['city']=='JUAZEIRO DO NORTE']
check('T2 total rows', len(rows)==248, len(rows))
check('T2 Fortaleza total', len(fort)==160, len(fort))
check('T2 Sobral total', len(sob)==22, len(sob))
check('T2 Juazeiro total', len(jua)==66, len(jua))

# 2 counts by segment
c=Counter((r['city'],r['seg']) for r in rows)
check('Fortaleza AMPLA=120', c[('FORTALEZA','AMPLA')]==120, c[('FORTALEZA','AMPLA')])
check('Fortaleza NEGRO=32', c[('FORTALEZA','NEGRO')]==32, c[('FORTALEZA','NEGRO')])
check('Fortaleza PCD=8', c[('FORTALEZA','PCD')]==8, c[('FORTALEZA','PCD')])
check('Sobral AMPLA=17', c[('SOBRAL','AMPLA')]==17, c[('SOBRAL','AMPLA')])
check('Sobral NEGRO=4', c[('SOBRAL','NEGRO')]==4, c[('SOBRAL','NEGRO')])
check('Sobral PCD=1', c[('SOBRAL','PCD')]==1, c[('SOBRAL','PCD')])
check('Juazeiro AMPLA=56', c[('JUAZEIRO DO NORTE','AMPLA')]==56, c[('JUAZEIRO DO NORTE','AMPLA')])
check('Juazeiro NEGRO=7', c[('JUAZEIRO DO NORTE','NEGRO')]==7, c[('JUAZEIRO DO NORTE','NEGRO')])
check('Juazeiro PCD=3', c[('JUAZEIRO DO NORTE','PCD')]==3, c[('JUAZEIRO DO NORTE','PCD')])

# 3 no duplicates
peds=[r['pedido'] for r in rows]
check('No duplicate pedidos in T2', len(peds)==len(set(peds)), f'dupes={[p for p,n in Counter(peds).items() if n>1]}')
# no overlap T1-T2 Fortaleza
t1p=set(r['pedido'] for r in t1)
t2fp=set(r['pedido'] for r in fort)
check('No overlap T1 x T2 Fortaleza', len(t1p & t2fp)==0, len(t1p&t2fp))

# 4 T1 preserved
check('T1 count preserved (375)', len(t1)==375, len(t1))
c1=Counter(r['seg'] for r in t1)
check('T1 AMPLA=283', c1['AMPLA']==283, c1['AMPLA'])
check('T1 NEGRO=75', c1['NEGRO']==75, c1['NEGRO'])
check('T1 PCD=17', c1['PCD']==17, c1['PCD'])

# 5 ranges
def rng(rs,seg):
    xs=sorted([r['class'] for r in rs if r['seg']==seg])
    return (xs[0],xs[-1],len(xs))
check('Fortaleza T2 AMPLA range 288-425', rng(fort,'AMPLA')==(288,425,120), rng(fort,'AMPLA'))
check('Fortaleza T2 NEGRO range 113-144', rng(fort,'NEGRO')==(113,144,32), rng(fort,'NEGRO'))
check('Fortaleza T2 PCD range 32-39', rng(fort,'PCD')==(32,39,8), rng(fort,'PCD'))

# 6 Samuel
negros=[r for r in parsed if r.get('cod')=='10' and 'Especial (Negro)' in r.get('sec','') and 'Fortaleza' in r.get('sec','')]
sam=[r for r in negros if r['pedido']==3528]
check('Samuel exists in negro list', len(sam)==1)
check('Samuel negro class=181', sam[0]['cls']=='181', sam[0]['cls'])
check('Samuel not in T1', 3528 not in t1p)
check('Samuel not in T2 oficial', 3528 not in t2fp)
check('T3 report says Samuel 181', t3['samuel']['classificacao_negro_fortaleza']==181, t3['samuel']['classificacao_negro_fortaleza'])
check('T3 report Samuel not called', t3['samuel']['convocado_t2_oficial']==False)

# 7 scenario reproducibility
negros.sort(key=lambda x:int(x['cls']))
called=t1p|t2fp
rem=[r for r in negros if r['pedido'] not in called]
pos = next(i for i,r in enumerate(rem,1) if r['pedido']==3528)
check('Samuel is 36th remaining negro', pos==36, pos)
sc={r['cenario']:r for r in t3['cenarios']}
check('Conservador last negro 170', sc['CONSERVADOR']['ultima_negro']==170, sc['CONSERVADOR']['ultima_negro'])
check('Provavel last negro 178', sc['PROVAVEL']['ultima_negro']==178, sc['PROVAVEL']['ultima_negro'])
check('Otimista last negro 186', sc['OTIMISTA']['ultima_negro']==186, sc['OTIMISTA']['ultima_negro'])
check('Provavel Samuel NAO', sc['PROVAVEL']['samuel_convocado']=='NAO')
check('Otimista Samuel SIM', sc['OTIMISTA']['samuel_convocado']=='SIM')

# 8 quota sanity
check('T2 Fortaleza ratio 75/20/5', (c[('FORTALEZA','AMPLA')]/160, c[('FORTALEZA','NEGRO')]/160, c[('FORTALEZA','PCD')]/160)==(0.75,0.2,0.05))

# 9 files exist
for fn in ['t2_oficial_doe_2026_12_21.json','t2_oficial_fortaleza.csv','t2_oficial_sobral.csv','t2_oficial_juazeiro.csv','t2_oficial_consolidado.csv','t3_previsao_fortaleza.json','t3_previsao_fortaleza.csv','t3_previsao_fortaleza.md','t2_oficial_t3_previsao.html']:
    check(f'file exists {fn}', os.path.exists(os.path.join(base,fn)))

# 10 existing key files preserved
for fn in ['index.html','exporta_t2.py','t1_doe.json','parsed.json','t2_primeira_convocacao.csv','t3_segunda_convocacao.csv']:
    check(f'preserved {fn}', os.path.exists(os.path.join(base,fn)))

print('\n====')
print('PASS', len(ok))
print('FAIL', len(errors))
if errors:
    for e in errors: print(' -',e)
    raise SystemExit(1)
