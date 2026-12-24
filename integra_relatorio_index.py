# -*- coding: utf-8 -*-
"""Integra o relatório de auditoria (Item 74) ao index.html — idempotente.

Inclui:
  1. Botão "RELATÓRIO DE AUDITORIA" na barra de cidades (painel próprio, separado
     dos dados oficiais das 3 abas);
  2. Painel #painel-auditoria (fragmento gerado por gera_relatorio_item74.py) antes
     do botão #topo;
  3. Link "10. RELATÓRIO DE AUDITORIA (Item 74)" no índice de cada cidade;
  4. Script de persistência dos filtros por cidade (localStorage) e ativação do
     painel pelos links do índice.

Nada é removido; dados oficiais permanecem intactos. EXECUÇÃO: py -3 integra_relatorio_index.py
"""
import os

BASE = os.path.dirname(os.path.abspath(__file__))
IDX = os.path.join(BASE, "index.html")
FRAG = os.path.join(BASE, "relatorio_item74_fragment.html")

BTN = ('<button type="button" class="cid" data-cid="auditoria">'
       'RELAT&Oacute;RIO DE AUDITORIA <span class="n">Item 74</span></button>')

PERSIST = """
<script>
(function(){
  var K='sim-filtros-v1', CACHE={};
  function painelAtivo(){
    var p=document.querySelectorAll('.painel');
    for(var i=0;i<p.length;i++){ if(!p[i].hidden) return p[i].id.replace('painel-',''); }
    return 'fortaleza';
  }
  function estado(cid){
    var p=document.getElementById('painel-'+cid); if(!p) return null;
    var q=p.querySelector('input[type=search]');
    var cks=[].slice.call(p.querySelectorAll('.f')).map(function(c){return c.checked?1:0});
    return {q:q?q.value:'',c:cks};
  }
  function aplicarEstado(cid,st){
    var p=document.getElementById('painel-'+cid); if(!p||!st) return;
    var q=p.querySelector('input[type=search]');
    var cks=[].slice.call(p.querySelectorAll('.f'));
    if(q&&typeof st.q==='string'){ q.value=st.q; q.dispatchEvent(new Event('input',{bubbles:true})); }
    cks.forEach(function(c,i){
      if(st.c&&st.c[i]!==undefined&&c.checked!==(!!st.c[i])){
        c.checked=!!st.c[i]; c.dispatchEvent(new Event('change',{bubbles:true}));
      }
    });
  }
  try{ CACHE=JSON.parse(localStorage.getItem(K)||'{}')||{}; }catch(e){ CACHE={}; }
  function salvar(){
    try{
      var cid=painelAtivo(); if(cid==='auditoria') return;
      var st=estado(cid); if(st){ CACHE[cid]=st; localStorage.setItem(K,JSON.stringify(CACHE)); }
    }catch(e){}
  }
  document.addEventListener('input',function(e){
    if(e.target&&e.target.closest&&e.target.closest('.barra')) salvar();
  },true);
  document.addEventListener('change',function(e){
    if(e.target&&e.target.closest&&e.target.closest('.barra')) salvar();
  },true);
  [].slice.call(document.querySelectorAll('.cid')).forEach(function(b){
    b.addEventListener('click',function(){
      var id=b.getAttribute('data-cid');
      if(id==='auditoria') return;
      setTimeout(function(){ aplicarEstado(id,CACHE[id]); },0);
    });
  });
  [].slice.call(document.querySelectorAll('a[data-abrir="auditoria"]')).forEach(function(a){
    a.addEventListener('click',function(ev){
      ev.preventDefault();
      var b=document.querySelector('.cid[data-cid="auditoria"]');
      if(b) b.click();
    });
  });
  var ativo='fortaleza';
  [].slice.call(document.querySelectorAll('.cid')).forEach(function(b){
    if(b.classList.contains('ativo')) ativo=b.getAttribute('data-cid');
  });
  aplicarEstado(ativo,CACHE[ativo]);
})();
</script>
"""


def main():
    s = open(IDX, encoding="utf-8").read()
    frag = open(FRAG, encoding="utf-8").read()
    alterado = False

    if 'id="painel-auditoria"' not in s:
        marcador = '<button id="topo"'
        assert s.count(marcador) == 1, s.count(marcador)
        s = s.replace(marcador, frag + "\n" + marcador, 1)
        alterado = True

    if 'data-cid="auditoria"' not in s.split('<div class="cidbar"')[1].split("</div>")[0]:
        # Encontra o botão de Sobral independentemente da contagem
        import re
        m = re.search(r'<button type="button" class="cid" data-cid="sobral">Sobral <span class="n">\d+</span></button>', s)
        if not m:
            raise SystemExit("Não encontrou botão Sobral na cidbar")
        alvo = m.group(0)
        s = s.replace(alvo, alvo + BTN, 1)
        alterado = True

    for c in ("fortaleza", "juazeiro", "sobral"):
        # Busca o link de previsão atual (pode ser "T2 e T3" ou "DA T3")
        import re
        m = re.search(r'<a href="#previsao-%s">9\. PREVIS&Atilde;O [^<]*</a></div>' % c, s)
        if not m:
            raise SystemExit(f"Não encontrou link de previsão para {c}")
        antigo = m.group(0)
        novo = antigo + '<a href="#" data-abrir="auditoria">10. RELAT&Oacute;RIO DE AUDITORIA (Item 74)</a></div>'
        if novo not in s:
            s = s.replace(antigo, novo, 1)
            alterado = True

    if "sim-filtros-v1" not in s:
        fim = "</body></html>"
        assert s.endswith(fim)
        s = s[: -len(fim)] + PERSIST + fim
        alterado = True

    if alterado:
        with open(IDX, "w", encoding="utf-8", newline="") as f:
            f.write(s)
        print("index.html atualizado.")
    else:
        print("index.html já integrado — nada a fazer.")

    # verificação estrutural
    s = open(IDX, encoding="utf-8").read()
    checks = {
        "painel auditoria": s.count('id="painel-auditoria"') == 1,
        "botão auditoria": s.count('data-cid="auditoria"') >= 2,
        "links idx": s.count('data-abrir="auditoria"') == 4,  # 3 idx + handler js
        "persistência": "sim-filtros-v1" in s,
        "dados sim": 'id="audit-data"' in s,
        "Modos": ("Modo A" in s and "B1" in s and "B2" in s),
        "T3 rotulo": "T3 — PROJEÇÃO" in s or "T3 &mdash; PROJE&Ccedil;&Atilde;O" in s or "PROJE&Ccedil;&Atilde;O" in s,
        "fim html": s.endswith("</body></html>"),
    }
    for k, v in checks.items():
        print(("OK  " if v else "FAIL"), k)
    if not all(checks.values()):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
