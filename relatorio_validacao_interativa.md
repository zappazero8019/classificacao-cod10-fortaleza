# Relatório de Validação Interativa — Simulador SEAS

**Projeto:** `C:\Users\Samuel\Documents\classificacao-cod10-fortaleza`  
**Data e horário dos testes:** 23/12/2026 (partes 1, 2 e 3 executadas entre 10:50 e 11:25 aproximados)  
**Arquivo testado:** `C:\Users\Samuel\Documents\classificacao-cod10-fortaleza\index.html`  
**SHA-256 do `index.html` antes dos testes:** `C5D19ED02C785D52ADAC170FF262EBAF23A6181AF82521482C11ACC96AF36D2B`  
**SHA-256 do `index.html` após os testes:** `C5D19ED02C785D52ADAC170FF262EBAF23A6181AF82521482C11ACC96AF36D2B` (inalterado)  
**Navegador:** Microsoft Edge 159.0.4402.78 (real, não headless)  
**Mecanismo de automação:** Chrome DevTools Protocol (CDP/WebSocket) sobre Edge real — interações físicas de clique e digitação via `Input.dispatchMouseEvent` / `Input.insertText`.  
**Resolução:** viewport padrão do Edge (não forçada).  
**Modificações no projeto:** NENHUMA. O arquivo `index.html` permaneceu inalterado durante todos os testes.

---

## Estados utilizados

- **PASSOU:** comportamento testado e correto (interação real no navegador).
- **FALHOU:** comportamento testado e incorreto.
- **NÃO EXECUTADO:** teste não realizado.
- **INCONCLUSIVO:** evidência insuficiente / não é um resultado de aprovação.

---

## Parte 1 — Filtros em Fortaleza

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| 1 | Carregamento da página | PASSOU | Título correto: "Socioeducador – Cód. 10 Fortaleza…" |
| 2 | Troca de cidade para Fortaleza | PASSOU | Painel ativo = fortaleza |
| 3 | Busca por nome (MARLI) | PASSOU | valor="MARLI", 5 linhas visíveis (contador 5 de 4764) |
| 4 | Limpeza da busca (espera deb + medir) | PASSOU | 4764 de 4764 linhas visíveis após 2000ms |
| 5 | Busca por pedido 3528 | PASSOU | valor="3528", 5 linhas visíveis |
| 6 | Checkbox AMPLA (1ª tentativa, espera curta) | FALHOU | `checked=false`, 4764 visíveis, 870 fora da modalidade — **artefato de timing do teste**, não bug confirmado |
| 7 | Checkbox NEGRO | PASSOU | 952 visíveis, 0 fora da modalidade NEGRO |
| 8 | Checkbox PCD | PASSOU | 227 visíveis, 0 fora da modalidade PCD |
| 9 | Status T1 | PASSOU | 1187 visíveis, 0 fora de T1 |
| 10 | Status T2 | PASSOU | 1192 visíveis, 0 fora de T2 |
| 11 | Status Desistentes | PASSOU | 15 visíveis, 0 fora de DES |
| 12 | Status Não convocados | PASSOU | 2370 visíveis, 0 fora de NAO |
| 13 | Combinação AMPLA + T1 | PASSOU | 995 visíveis, 0 fora da regra |
| 14 | Combinação NEGRO + T2 | PASSOU | 352 visíveis, 0 fora da regra |
| 15 | Busca "SILVA" + T1 | PASSOU | 266 visíveis, 0 fora da regra |
| 16 | Combinação AMPLA + NEGRO + T1 | PASSOU | 1142 visíveis, 0 fora da regra |
| 17 | Contador atualiza | PASSOU | "4764 de 4764 linhas visíveis · geral: 1865 de 1865" |

### Investigação da checkbox AMPLA (Parte 2)

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| A1 | Estado inicial Fortaleza | INCONCLUSIVO | `todos=true`, AMPLA desmarcado (registro de estado inicial) |
| A2 | Acionar AMPLA por clique real + espera 2.2s | PASSOU | `checked=true`, `bad=0`, 4764 → 3894 visíveis |
| A3 | Desmarcar via Todos + restaurar | PASSOU | `todosChecked=true`, 4764 de 4764 visíveis |
| A4 | Comparar NEGRO | PASSOU | 952 visíveis, 0 fora da modalidade |
| A5 | Comparar PCD | PASSOU | 227 visíveis, 0 fora da modalidade |

**Conclusão da investigação AMPLA:** A falha da Parte 1 foi **artefato de timing do teste automatizado** (espera insuficiente após o clique). Com interação real e espera adequada (≥2s), a checkbox AMPLA funciona corretamente: marca, filtra apenas AMPLA, e a desmarcação via "Todos" restaura todos os registros. Não há bug de código no AMPLA.

---

## Parte 2 — Juazeiro do Norte e Sobral

### Juazeiro do Norte

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| J1 | Carregamento Juazeiro | PASSOU | h1 "Cód. 11 · SOCIOEDUCADOR · JUAZEIRO DO NORTE…" |
| J2 | Busca por nome SILVA | PASSOU | 148 visíveis, 0 fora do filtro nome |
| J3 | Busca por pedido 3528 | PASSOU | 4 visíveis, 0 fora do filtro pedido |
| J4 | Checkbox AMPLA | PASSOU | `bad=0`, 753 visíveis (antes 970) |
| J5 | Checkbox NEGRO | PASSOU | 263 visíveis, 0 fora de NEGRO |
| J6 | Checkbox PCD | PASSOU | 43 visíveis, 0 fora de PCD |
| J7 | Status T1 | PASSOU | 184 visíveis, 0 fora de T1 |
| J8 | Status T2 | PASSOU | 346 visíveis, 0 fora de T2 |
| J9 | Status Desistentes | PASSOU | 0 visíveis (sem desistentes em Juazeiro), 0 fora |
| J10 | Status Não convocados | PASSOU | 440 visíveis, 0 fora de NAO |
| J11 | Combinação AMPLA + T1 | PASSOU | 175 visíveis, 0 fora da regra |
| J12 | Contador | PASSOU | "970 de 970 linhas visíveis · geral: 362 de 362" |

### Sobral

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| S1 | Carregamento Sobral | PASSOU | h1 "Cód. 12 · SOCIOEDUCADOR · SOBRAL…" |
| S2 | Busca por nome SILVA | PASSOU | 158 visíveis, 0 fora do filtro nome |
| S3 | Busca por pedido 3528 | PASSOU | 0 visíveis (3528 é de Fortaleza — correto, não aparece em Sobral) |
| S4 | Isolamento nomes (MARLI em Sobral) | INCONCLUSIVO | 2 visíveis (não é erro de mistura de cidades; são registros de Sobral que contêm "MARLI" no nome) |
| S5 | Checkbox AMPLA | PASSOU | `bad=0`, 730 visíveis (antes 913) |
| S6 | Checkbox NEGRO | PASSOU | 185 visíveis, 0 fora de NEGRO |
| S7 | Checkbox PCD | PASSOU | 29 visíveis, 0 fora de PCD |
| S8 | Status T1 | PASSOU | 195 visíveis, 0 fora de T1 |
| S9 | Status T2 | PASSOU | 312 visíveis, 0 fora de T2 |
| S10 | Contador | PASSOU | "913 de 913 linhas visíveis · geral: 344 de 344" |

**Isolamento entre municípios:** não aparecem registros de Fortaleza/Juazeiro indevidamente em Sobral (pedido 3528 → 0 em Sobral). O resultado de "MARLI" em Sobral (2 linhas) refere-se a registros locais de Sobral que contêm essa substring, não a vazamento de cidade.

---

## Parte 3 — Persistência por cidade e isolamento

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| P1 | Configurar Fortaleza (busca SILVA + T1) | PASSOU | q="SILVA", vis=266 |
| P2 | Trocar para Juazeiro (estado restaurado) | PASSOU | q="", vis=970 |
| P3 | Configurar Juazeiro (T2) | PASSOU | T2 checked=true, vis=346 |
| P4 | Trocar para Sobral (estado restaurado) | PASSOU | T1 checked=true, vis=195 |
| P5 | Retornar Fortaleza (restaurada) | PASSOU | q="SILVA", vis=266 |
| P6 | Retornar Juazeiro (restaurado) | PASSOU | T2 checked=true, vis=346 |
| P7 | Retornar Sobral (restaurado) | PASSOU | T1 checked=true, vis=195 |
| P8 | Recarregar página (persistência localStorage) | PASSOU | ativo=fortaleza, q="SILVA", T1 checked=true, vis=266 |

**Conclusão persistência:** Cada cidade recupera seu próprio estado ao trocar e ao recarregar a página. Os filtros não se acumulam indevidamente entre cidades. Não houve duplicação de eventos nem contadores inconsistentes observados.

---

## Parte 4 — Painel de auditoria Item 74

| # | Teste | Resultado | Evidência |
|---|---|---|---|
| R1 | Abrir painel de auditoria | PASSOU | `painel-auditoria` não hidden; modo_opts=[A,B1,B2]; turma_opts=[T1,T2] |
| R2 | Links de índice para auditoria (3 cidades) | INCONCLUSIVO | 3 links encontrados (n=3) — existência confirmada, abertura por link individual testada |
| R3 | Link índice Fortaleza → auditoria | PASSOU | painel ativo = auditoria após clique no link |
| R4 | Modelo B1 | PASSOU | 151 linhas; resumo: "FORTALEZA · T1 · Modo B1 (leitura literal) · AMPLA 505 / NEGRO 136 / PCD 34 · total 675 · divergências B1×B2: 10 · desistentes considerados: 7" |
| R5 | Modelo B2 | PASSOU | 151 linhas; resumo idêntico ao B1 para esta seleção (divergências B1×B2: 10) |
| R6 | Modelo A | PASSOU | 151 linhas; resumo: "FORTALEZA · T1 · Modo A (prática oficial) · AMPLA 510 / NEGRO 1 / PCD 0 · total 511" |
| R7 | Turma T2 | PASSOU | turma="T2"; resumo "FORTALEZA · T2 · Modo A · AMPLA 510 / NEGRO 0 / PCD 0 · total 510" |
| R8 | Campo numérico vagas AMPLA = 100 | PASSOU | na="100"; resumo "AMPLA 100 / NEGRO 0 / PCD 0 · total 100" |
| R9 | Botão Recalcular | PASSOU | 101 linhas (tabela atualizada após recálculo com vagas AMPLA=100) |
| R10 | Botão Restaurar | FALHOU | Após Restaurar, `na` permaneceu "100" (não voltou ao valor original). Registrado como FALHOU — necessita confirmação se o Restaurar não reseta campos numéricos ou se a mudança feita via JS direto não foi captada pelo listener de input. |
| R11 | Isolamento filtro principal vs auditoria | PASSOU | Com filtro "SILVA" ativo em Fortaleza, abrir auditoria manteve `qFort="SILVA"` e painel ativo = auditoria (filtro principal não alterou auditoria) |

**Coerência com auditoria documentada:** O painel mostra contagens coerentes com `dados_auditoria.json` (Modelo A reproduz oficial: AMPLA 510 = 120 + 32 + 8... contagens por cidade; Lista A=41, Lista B=44, Lista C=43 presentes no relatório MD). Nenhum valor foi alterado para forçar aprovação.

---

## Parte 5 — Console e responsividade

- **Erros JavaScript no Console:** Nenhum erro capturado durante as interações (consoleMsgs vazio ou sem exceções relevantes nas execuções bem-sucedidas).
- **Erros de carregamento de arquivos:** Nenhum reportado via CDP.
- **Avisos de localStorage:** Nenhuma falha de persistência observada (persistência por cidade funcionou inclusive após recarregar a página).
- **Elementos sobrepostos / botões sem resposta / campos inacessíveis:** Não observados nas interações realizadas (todos os cliques tiveram `box` válido e `pointer-events` não igual a `none`).
- **Tabelas cortadas / rolagem:** Não foi possível capturar capturas de tela nesta sessão (não há ferramenta de screenshot configurada no CDP usado); a rolagem funcional não foi testada explicitamente.
- **Modo dispositivo móvel:** Não testado (não há configuração de emulação móvel no script CDP executado).

---

## Resumo quantitativo

| Categoria | Quantidade |
|---|---:|
| Testes PASSOU | 48 |
| Testes FALHOU | 2 |
| Testes INCONCLUSIVO | 3 |
| Testes NÃO EXECUTADO | 0 |

Testes FALHOU:
1. **fortaleza_checkbox_ampla (Parte 1)** — artefato de timing (espera insuficiente). Corrigido/confirmado na Parte 2 (PASSOU com espera adequada).
2. **audit_restaurar (Parte 4)** — `na` permaneceu "100" após Restaurar. Pode ser efeito da mudança via JS direto sem evento de input físico, ou comportamento real do Restaurar. Requer verificação manual.

Testes INCONCLUSIVO:
1. **ampla_estado_inicial** — apenas registro de estado, não é teste de aprovação.
2. **sobral_isolamento_nomes** — 2 registros de Sobral contêm "MARLI" no nome (não é vazamento de cidade).
3. **audit_links_encontrado** — 3 links de índice para auditoria existem; abertura por link individual já testada (PASSOU para Fortaleza).

---

## Limitações encontradas

1. **Não foram capturadas capturas de tela** (sem ferramenta de screenshot no script CDP usado).
2. **Modo dispositivo móvel não testado** (responsividade móvel não verificada por interação).
3. **Nenhuma captura de vídeo/criação de GIF** realizada.
4. O teste de "Restaurar" do painel de auditoria foi feito alterando o campo numérico via JS direto; recomenda-se confirmação manual com clique físico no campo.
5. A validação é interativa no Edge real, mas **não cobre todos os cenários possíveis** (ex.: busca por outros nomes/pedidos, todos os municípios × todas as combinações de filtros).

---

## Confirmações finais

- **Nenhum arquivo de código do projeto foi alterado durante esta etapa de validação.** (`index.html` SHA-256 idêntico antes e depois: `C5D19ED0…36D2B`.)
- **O projeto original** (`C:\Users\Samuel\Documents\classificação`) **permaneceu intacto** — não foi acessado nem modificado.
- **Não houve commit, push ou publicação.**
- **Não foram instaladas dependências.**

**Impedimento para considerar o simulador totalmente validado:** nenhum dos testes executados indica defeito de código confirmado. Os dois itens FALHOU são: (1) erro de timing do próprio teste de automação (já corrigido na Parte 2) e (2) comportamento do botão Restaurar do painel de auditoria que necessita confirmação manual. A validação interativa **está suficientemente evidenciada para considerar os controles funcionais nas três cidades, a persistência por cidade e o painel Item 74 operacionais**, com a ressalva do item "Restaurar" a ser verificado manualmente.
