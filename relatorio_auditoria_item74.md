# AUDITORIA DO CONCURSO SEAS — POSSÍVEL DESCUMPRIMENTO DO ITEM 74 E IMPACTOS NA RESERVA DE VAGAS

**Socioeducador — Cód. 10 (Fortaleza), 11 (Juazeiro do Norte) e 12 (Sobral) · Edital nº 01/2024 – SEAS/SPS · Turma 1 (Ato de Nomeação, DOE CE 09/06/2026) · Turma 2 (Edital nº 12/2026, DOE CE 21/12/2026, pp. 184–187)**

> **Aviso metodológico.** Este relatório é uma auditoria independente e reproduzível. Não substitui documento oficial, não altera dados históricos e NÃO conclui por fraude, dolo ou ilegalidade definitiva. O que se identifica é um **indício de desconformidade** entre a prática de convocação oficial e a leitura literal do item 74 do Edital nº 01/2024 e do art. 1º, § 3º, da Lei estadual nº 17.432/2021, materializado em um **possível erro de contabilização** que produziria **prejuízo potencial** a candidatos negros. As duas leituras possíveis do item 74 são apresentadas e confrontadas na Parte VI.

Data da auditoria: 22/12/2026 · Motor: `auditoria_item74.py` · Base: `dados_canonicos.py` · Reprodução do resultado oficial: **100%** nas 6 turmas/municípios.

## PARTE I — OBJETO, FONTES OFICIAIS E METODOLOGIA

### 1.1. Fontes oficiais preservadas (não alteradas)

| Documento | Referência |
|---|---|
| Edital nº 01/2024 – SEAS/SPS | DOE CE 27/03/2024 (itens 61, 71–77, 144; Anexo I) |
| Resultado final | DOE CE 27/03/2026, Série 3 Ano XVIII nº 056, Edital nº 05/2026 (pp. 1-76) |
| Turma 1 (T1) | DOE CE 09/06/2026, Série 3 nº 102 (Ato de Nomeação) — 375 nomeados (Fortaleza 375) + Juazeiro 56 + Sobral 63 |
| Turma 2 (T2) | Diário Oficial do Estado do Ceará, 21/12/2026, Série 3, Ano XVIII, Nº 236, pp.184-187 — Edital nº 12/2026 – SEAS/SPS: 248 convocados (Fortaleza 160 · Juazeiro do Norte 66 · Sobral 22) |

Vagas do Anexo I (Edital nº 01/2024):

| Cidade | AMPLA (NA) | NEGRO (NN) | PCD (NP) | TOTAL (NV) |
|---|---|---|---|---|
| Fortaleza (Cód. 10) | 510 | 136 | 34 | 680 |
| Juazeiro do Norte (Cód. 11) | 107 | 28 | 7 | 142 |
| Sobral (Cód. 12) | 107 | 28 | 7 | 142 |

### 1.2. Base canônica e reparos documentados

A base `parsed.json` (DOE CE 27/03/2026) contém 3.121 registros brutos; após normalização foram mantidos **3.120 registros** (GERAL 1.865/362/344 · NEGRO 301/83/62 · PcD 80/15/8 por cidade). Nove linhas apresentavam colunas coladas por quebra de página do PDF: **8 reparos** conferidos integralmente no texto do DOE e **1 descarte documentado** (ruído de aditivo contratual). Nada foi inventado; todos os 742 convocados de T1+T2 constam da lista GERAL.

| Lista/cidade | Pedido | Classe corrigida | Nome |
|---|---|---|---|
| NEGRO — FORTALEZA | 24396 | 1 | Tatiane Oliveira Ribeiro |
| NEGRO — JUAZEIRO DO NORTE | 857 | 1 | Jose Wiyuron Lopes Figueiredo |
| PCD — JUAZEIRO DO NORTE | 15895 | 1 | Matheus Bezerra de Macedo |
| GERAL — SOBRAL | 11843 | 1 | Rosimeire Martins de Castro |
| GERAL — SOBRAL | 23791 | 344 | Roberlano Linhares Braga |
| NEGRO — SOBRAL | 23791 | 62 | Roberlano Linhares Braga |
| PCD — SOBRAL | 26392 | 1 | Francisco Daelson Laureano Pinheiro |
| PCD — SOBRAL | 2465 | 8 | Valmor Tarcio dos Santos Luz |

| Motivo do descarte | Pedido bruto | Seção |
|---|---|---|
| Ruído de extrato de aditivo contratual colado à listagem PcD Sobral (DOE 27/03/2026, p. 208) — descartado com registro explícito | 6 | Listagem de Classificação Especial (PcD) – Cód. 12 - Socioeducador – Sobral |

### 1.3. Reprodutibilidade do resultado oficial (Modelo A)

Com os 8 desistentes documentados excluídos (Fortaleza 7 · Sobral 1 · Juazeiro do Norte 0) e os blocos oficiais fixos, o algoritmo AMPLA→NEGRO→PCD varrendo GERAL→NEGRO→PCD (sem reaproveitar pedido já alocado) reproduz **todas** as 535 + 122 + 85 = 742 convocações oficiais, sem qualquer divergência:

| Cidade | Turma | Oficial | Reproduzido | Diferenças | OK |
|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | 375 | 375 | 0 | SIM |
| Fortaleza (Cód. 10) | T2 | 160 | 160 | 0 | SIM |
| Juazeiro do Norte (Cód. 11) | T1 | 56 | 56 | 0 | SIM |
| Juazeiro do Norte (Cód. 11) | T2 | 66 | 66 | 0 | SIM |
| Sobral (Cód. 12) | T1 | 63 | 63 | 0 | SIM |
| Sobral (Cód. 12) | T2 | 22 | 22 | 0 | SIM |

## PARTE II — QUADRO NORMATIVO (texto literal do edital e da lei)

Transcrições literais (Edital nº 01/2024 – SEAS/SPS, DOE CE 27/03/2024):

| Item | Texto literal |
|---|---|
| 61 | Às Pessoas com Deficiência (PcD) serão reservados 5% (cinco por cento) do total de vagas ofertadas neste Edital. (61.1: quantitativos no Anexo I.) |
| 71 | Não havendo candidatos PcD suficientes, as vagas remanescentes, por código, serão migradas ao quantitativo de vagas para a ampla disputa. |
| 72 / 72.1 | 20% das vagas serão preenchidas na forma da Lei Estadual nº 17.432/2021, alterada pela Lei nº 17.455/2021. Parte decimal ≥ 0,5 eleva-se; < 0,5 reduz-se (item 72.1). |
| 73 | O candidato negro que se declarar com deficiência concorrerá concomitantemente às vagas reservadas para PcD e às vagas destinadas à ampla disputa, conforme sua classificação. |
| 74 | **"Os candidatos negros aprovados dentro do número de vagas ofertadas para ampla concorrência não serão computados para efeito do preenchimento das vagas reservadas para candidatos negros."** |
| 75 | Desistência de candidato negro aprovado em vaga reservada → vaga preenchida pelo subsequente candidato negro classificado. |
| 76 | Não havendo candidato negro aprovado em número suficiente, as vagas remanescentes serão revertidas para ampla disputa, observada a ordem de classificação geral. |
| 77 | A contratação observará a ordem de classificação e os critérios de **alternância e proporcionalidade**, considerando a classificação da ampla disputa e da reserva. |
| 144 | Os candidatos negros concorrerão concomitantemente às vagas reservadas para negros e às vagas de ampla disputa, conforme a classificação. |

Lei Estadual nº 17.432/2021 (art. 1º): § 3º reproduz a regra do item 74; § 4º trata da desistência; § 5º prevê que o provimento observará **alternância e proporcionalidade** entre a lista geral e a reserva; art. 2º recebe a Lei nº 17.455/2021. CF/88: art. 5º, caput (isonomia) e art. 37, caput e II (legalidade, impessoalidade e concurso).

## PARTE III — DEMONSTRAÇÃO MATEMÁTICA

Definições (leitura literal, adotada no Modelo B): a **faixa AMPLA** é o conjunto dos primeiros `NA` classificados da lista GERAL (Anexo I). Um candidato negro integrante dessa faixa não pode ser computado no bloco NEGRO (item 74). A prática oficial (Modelo A) não fixa a faixa pelo Anexo I: ela apenas ignora, ao preencher o bloco NEGRO, quem já foi alocado na AMPLA **daquela turma** (leitura operacional dinâmica).

### 3.1. Cortes oficiais e divergências por cidade/turma

| Cidade | Turma | NA | NN | NP | Ampla convoc. | Negro (bloco) | PCD (bloco) | Última geral AMPLA | Negros no bloco | …na faixa (geral ≤ NA) | …fora da faixa |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | 510 | 136 | 34 | 283 | 75 | 17 | 287 | 75 | 26 | 49 |
| Fortaleza (Cód. 10) | T2 | 510 | 136 | 34 | 120 | 32 | 8 | 425 | 32 | 0 | 32 |
| Juazeiro do Norte (Cód. 11) | T1 | 107 | 28 | 7 | 42 | 11 | 3 | 42 | 11 | 11 | 0 |
| Juazeiro do Norte (Cód. 11) | T2 | 107 | 28 | 7 | 56 | 7 | 3 | 109 | 7 | 0 | 7 |
| Sobral (Cód. 12) | T1 | 107 | 28 | 7 | 47 | 13 | 3 | 48 | 13 | 4 | 9 |
| Sobral (Cód. 12) | T2 | 107 | 28 | 7 | 17 | 4 | 1 | 67 | 4 | 0 | 4 |

### 3.2. Aritmética do indício (leitura literal)

- **Fortaleza** (NA = 510): na T1, o bloco NEGRO oficial tem 75 nomes; **26** deles têm classificação geral ≤ 287 (última AMPLA da T1) — isto é, estão dentro da faixa de ampla concorrência definida no Anexo I — e 49 estão fora. Na T2, os 32 do bloco NEGRO estão fora da faixa (geral 929–1072 > 510). Sob a leitura literal, esses **26 lugares** pertenceriam aos próximos negros classificados fora da faixa. Subtraindo os 12 PCD com geral ≤ 510 (duais, item 73), restam na faixa 63 negros no total, dos quais 26 foram contabilizados na reserva da T1. **26 divergências item 74 + 2 PCD dual.**
- **Juazeiro do Norte** (NA = 107): na T1, os 11 nomes do bloco NEGRO têm geral 43–85 (todos dentro da faixa ≤ 107); na T2, os 7 têm geral 111–132 (fora). Sob a leitura literal, os **11 lugares** da T1 pertenceriam aos próximos negros fora da faixa. **11 divergências.**
- **Sobral** (NA = 107): na T1, 4 dos 13 nomes do bloco NEGRO têm geral ≤ 107; na T2, os 4 têm geral 173–200. **4 divergências + 1 PCD dual.**
- **Total: 41 candidatos negros publicados no bloco NEGRO com classificação geral ≤ NA** (indício de desconformidade sob a leitura literal) e **44 convocados oficiais fora da faixa AMPLA** (Lista B), incluídos os duais tratados como PcD (item 73).

**Por que não é (ainda) conclusão de ilegalidade:** o algoritmo oficial é internamente coerente com (i) a leitura operacional de "não computado na reserva" (ignorar na lista NEGRO quem já ocupa vaga da AMPLA da turma), (ii) o item 77 e o § 5º da Lei nº 17.432/2021 (alternância e proporcionalidade por turma) e (iii) o item 76 (remanescentes de negro → ampla, por ordem geral). A divergência surge apenas quando a "faixa" do item 74 é lida como o quantitativo fixo do Anexo I. A questão do momento/corte não foi decidida vinculantemente pelo STF (ver Parte VI).

## PARTE IV — QUADROS NOMINAIS

### 4.1. Lista A — divergências do item 74 sob leitura literal (41 nomes)

Negros convocados oficialmente no bloco NEGRO com classificação geral ≤ NA (item 74):

| Cidade | Turma | Pedido | Nome | Cl. geral | Cl. NEGRO | Publicado como | Evidência |
|---|---|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | 8939 | Antonio Jordao Nascimento Ferreira | 293 | 37 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 5977 | Dario da Silva Furtado | 305 | 38 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 5873 | Danyelle Oliveira Gama | 306 | 39 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 7375 | Lindongilson do Carmo Pessoa | 329 | 40 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 1876 | Thiago Sousa e Silva | 333 | 41 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 10619 | Raron Chrystian Silvestre Silva | 336 | 42 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 24213 | Pedro Henrique da Silva | 346 | 43 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 6841 | Vilciane Bezerra da Silva | 367 | 44 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 24679 | Alessandro Tavares Costa | 385 | 45 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 12096 | Amisterdam de Oliveira Custodio | 386 | 46 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 18448 | Julio Cesar Alves de Souza | 387 | 47 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 11366 | Francisco Eder Brito Nojosa | 393 | 48 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 473 | Abimael Castro de Sousa | 407 | 49 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 7548 | Jardel dos Santos Aguiar | 410 | 50 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 9821 | Isabel Pena da Silva | 411 | 51 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 610 | Francisco Fabio Freitas de Souza | 423 | 52 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 9608 | Jose Augusto Barros de Sousa Filho | 433 | 53 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 27398 | Eriberton dos Santos Bezerra | 438 | 54 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 15792 | Emanoely Venancio Sobrinho | 439 | 55 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 26459 | Gislana Alves Peixoto | 450 | 57 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 5484 | Rafael Edmar Carneiro Cavalcante | 451 | 58 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 17326 | Jonnatas Alves Sabino | 453 | 59 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 8461 | Francisco Willemberg Barbosa Machado | 464 | 60 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 1939 | Nino Rafael da Silva Costa | 472 | 61 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 7235 | Rafael Lemos de Oliveira | 479 | 62 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Fortaleza (Cód. 10) | T1 | 1319 | Jeydson Barros Gomes | 483 | 63 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 5 |
| Juazeiro do Norte (Cód. 11) | T1 | 1044 | Lauro Raimundo de Luna Filho | 43 | 6 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 25438 | Matheus Alexandre Pereira de Sa | 50 | 7 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 15706 | Gabriel dos Santos Barbosa | 55 | 8 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 8685 | Valter Witalo Nelo Lima | 65 | 9 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 1646 | Gabriel Mendes Teixeira | 67 | 10 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 7352 | Francisco de Assis Lopes Feitosa | 68 | 11 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 12038 | Jose Jefferson Pereira dos Santos | 69 | 12 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 10446 | Cicero Costa de Lima | 72 | 13 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 4602 | Maria Andressa dos Santos Tomas | 75 | 14 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 5914 | Gledson Alves Pereira | 84 | 15 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Juazeiro do Norte (Cód. 11) | T1 | 26164 | Pedro dos Santos Calheira | 85 | 16 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 7 |
| Sobral (Cód. 12) | T1 | 1008 | Antonio Marcos Silva Pimentel | 55 | 3 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 6 |
| Sobral (Cód. 12) | T1 | 6028 | Ivanildo Souza Costa Mendes | 58 | 4 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 6 |
| Sobral (Cód. 12) | T1 | 26278 | Francisco Mateus Lopes Marques | 72 | 5 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 6 |
| Sobral (Cód. 12) | T1 | 12839 | Francisco de Aguiar Oliveira | 103 | 6 | NEGRO | Ato de Nomeação T1 (DOE CE 09/06/2026, Série 3 nº 102) — p. 6 |

### 4.2. Lista B — convocados oficiais fora da faixa AMPLA (44 nomes)

| Cidade | Turma | Pedido | Nome | Cl. geral | Publicado como | Observação |
|---|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | 8939 | Antonio Jordao Nascimento Ferreira | 293 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 5977 | Dario da Silva Furtado | 305 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 5873 | Danyelle Oliveira Gama | 306 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 7375 | Lindongilson do Carmo Pessoa | 329 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 1876 | Thiago Sousa e Silva | 333 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 10619 | Raron Chrystian Silvestre Silva | 336 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 24213 | Pedro Henrique da Silva | 346 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 6841 | Vilciane Bezerra da Silva | 367 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 24679 | Alessandro Tavares Costa | 385 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 12096 | Amisterdam de Oliveira Custodio | 386 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 18448 | Julio Cesar Alves de Souza | 387 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 11366 | Francisco Eder Brito Nojosa | 393 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 473 | Abimael Castro de Sousa | 407 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 7548 | Jardel dos Santos Aguiar | 410 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 9821 | Isabel Pena da Silva | 411 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 610 | Francisco Fabio Freitas de Souza | 423 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 9608 | Jose Augusto Barros de Sousa Filho | 433 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 27398 | Eriberton dos Santos Bezerra | 438 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 15792 | Emanoely Venancio Sobrinho | 439 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 26459 | Gislana Alves Peixoto | 450 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 5484 | Rafael Edmar Carneiro Cavalcante | 451 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 17326 | Jonnatas Alves Sabino | 453 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 8461 | Francisco Willemberg Barbosa Machado | 464 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 1939 | Nino Rafael da Silva Costa | 472 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 7235 | Rafael Lemos de Oliveira | 479 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 1319 | Jeydson Barros Gomes | 483 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Fortaleza (Cód. 10) | T1 | 25920 | Raimundo Nonato Maciel | 335 | PCD | Item 73 — dual PcD+Negro (PCD + ampla) |
| Fortaleza (Cód. 10) | T1 | 3670 | Jones Neves Marques | 368 | PCD | Item 73 — dual PcD+Negro (PCD + ampla) |
| Juazeiro do Norte (Cód. 11) | T1 | 1044 | Lauro Raimundo de Luna Filho | 43 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 25438 | Matheus Alexandre Pereira de Sa | 50 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 15706 | Gabriel dos Santos Barbosa | 55 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 8685 | Valter Witalo Nelo Lima | 65 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 1646 | Gabriel Mendes Teixeira | 67 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 7352 | Francisco de Assis Lopes Feitosa | 68 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 12038 | Jose Jefferson Pereira dos Santos | 69 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 10446 | Cicero Costa de Lima | 72 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 4602 | Maria Andressa dos Santos Tomas | 75 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 5914 | Gledson Alves Pereira | 84 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Juazeiro do Norte (Cód. 11) | T1 | 26164 | Pedro dos Santos Calheira | 85 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Sobral (Cód. 12) | T1 | 1008 | Antonio Marcos Silva Pimentel | 55 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Sobral (Cód. 12) | T1 | 6028 | Ivanildo Souza Costa Mendes | 58 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Sobral (Cód. 12) | T1 | 26278 | Francisco Mateus Lopes Marques | 72 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Sobral (Cód. 12) | T1 | 12839 | Francisco de Aguiar Oliveira | 103 | NEGRO | Item 74 — negro computado na reserva com geral ≤ NA |
| Sobral (Cód. 12) | T1 | 26392 | Francisco Daelson Laureano Pinheiro | 78 | PCD | Item 73 — dual PcD+Negro (PCD + ampla) |

### 4.3. Lista C — prejuízo potencial sob a leitura literal (Modelo B1): 43 nomes

Candidatos negros que **passariam** a ser convocados (T1/T2) se o item 74 fosse aplicado na leitura literal e não foram convocados oficialmente. Por cidade: Fortaleza 28, Juazeiro do Norte 11, Sobral 4. **Samuel de Carvalho Abreu (pedido 3528, NEGRO 181/geral 1272, Fortaleza)** é o 36º negro remanescente e **não integra** a Lista C.

| Cidade | Turma (B1) | Pedido | Nome | Cl. geral | Cl. NEGRO | Situação efetiva | Situação no cenário literal |
|---|---|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T2 | 301 | THALES LINDEMBERG SANTOS DE AZEVEDO | 1073 | 145 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 17253 | ANA KAROLINE RODRIGUES DOS SANTOS | 1079 | 146 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 12272 | ALUISIO KENNEDY DE SOUSA | 1081 | 147 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 13074 | MARIA JAMILY QUEIROZ FERREIRA | 1082 | 148 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 12570 | JEFFERSON OLIVEIRA DE SOUSA | 1085 | 149 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 762 | MARIA NEUDIVANIA PEREIRA DA SILVA VIEIRA | 1086 | 150 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 23289 | PAULO HENRIQUE DE OLIVEIRA ROSA FREITAS | 1088 | 151 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 3193 | KELE GOMES CHAVES | 1101 | 152 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 6269 | ANA VALERIA SOUSA AMARO | 1116 | 154 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 3448 | JOSENILDO LIMA DOS SANTOS | 1118 | 155 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 12853 | CHARLES DE OLIVEIRA SOUZA BARBOSA | 1122 | 156 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 10318 | SUSANA SANTOS DA SILVA CARVALHO | 1124 | 157 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 22325 | SISNANDO DE MORAES FEITOSA | 1128 | 158 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 10308 | JOSIENE EVANGELISTA PONTES TEIXEIRA | 1143 | 159 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 3277 | GERLANE PEREIRA PEIXOTO | 1154 | 161 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 3631 | LUZIETY DA SILVA LIMA | 1157 | 162 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 16413 | JAILTON PEREIRA CARLOS | 1159 | 163 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 5685 | JOAO PAULO RICARDO SILVA | 1163 | 164 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 6912 | ROMARIO DA SILVA | 1173 | 165 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 7518 | ROBISON FELIX AZEVEDO DE LIRA FILHO | 1177 | 166 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 4284 | ADALBERTO DOS REIS SALES | 1179 | 167 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 3870 | REJANE DE SOUZA SILVA | 1183 | 168 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 3353 | ERISLANIA COELHO DA SILVA | 1195 | 169 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 1803 | MARCELO DUARTE CARNEIRO | 1208 | 170 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 2268 | MAIRA SANTOS DE SOUSA | 1217 | 171 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 2690 | PAULO AUGUSTO DE FREITAS ARAUJO | 1218 | 172 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 11480 | FLAVIANE DA CONCEICAO VALE | 1226 | 173 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Fortaleza (Cód. 10) | T2 | 6380 | FRANCISCO ALBERTO RIBEIRO DA CRUZ | 1236 | 174 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T1 | 26714 | Jose Romerio Alves Correia | 150 | 26 | Não convocado em T1 nem T2 Oficial | Convocado em T1 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T1 | 27202 | Josue Ferreira da Silva | 151 | 27 | Não convocado em T1 nem T2 Oficial | Convocado em T1 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T1 | 14727 | Egnaldo Rocha da Silva | 156 | 28 | Não convocado em T1 nem T2 Oficial | Convocado em T1 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T1 | 10629 | Tayane Suyane Gomes Soares | 159 | 29 | Não convocado em T1 nem T2 Oficial | Convocado em T1 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 715 | Joao Everaldo dos Santos Junior | 160 | 30 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 4487 | Lara Pianco Saraiva | 164 | 31 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 27127 | Maria Aparecida dos Santos | 168 | 32 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 5026 | Antonio Thalisson da Silva Candido | 174 | 33 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 25741 | Joao Paulo Pinheiro Gomes | 183 | 34 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 330 | Paulo Alberto dos Santos | 194 | 35 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Juazeiro do Norte (Cód. 11) | T2 | 12418 | Jose Andre de Andrade | 216 | 36 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Sobral (Cód. 12) | T2 | 8208 | Leandro Souza Mendes | 211 | 20 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Sobral (Cód. 12) | T2 | 352 | Sara Maria Silva Morais | 214 | 21 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Sobral (Cód. 12) | T2 | 9536 | Luciano Batista da Silva | 215 | 22 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |
| Sobral (Cód. 12) | T2 | 16876 | Francisco Helio de Souza | 221 | 23 | Não convocado em T1 nem T2 Oficial | Convocado em T2 — NEGRO (Modelo B1) |

### 4.4. Comparação B1 × B2 — candidatos duais PcD+Negro (20 posições)

Diferenças nominais entre os dois cenários de tratamento do candidato dual (B1: item 73 literal — PcD + ampla; B2: item 144 — reserva NEGRO):

| Cidade | Turma | Cenário | Pedido | Nome | Bloco |
|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | B1 (item 73 literal) | 1098 | ANTONIO WEBERTON TEOFILO RABELO | NEGRO |
| Fortaleza (Cód. 10) | T1 | B1 (item 73 literal) | 7880 | SAMIRA DOS SANTOS ROCHA | NEGRO |
| Fortaleza (Cód. 10) | T1 | B2 (item 144/prática) | 2412 | MARCOS PAULO UCHOA MACHADO | PCD |
| Fortaleza (Cód. 10) | T1 | B2 (item 144/prática) | 969 | SILVIO CESAR SOARES DE OLIVEIRA | PCD |
| Fortaleza (Cód. 10) | T2 | B1 (item 73 literal) | 2412 | MARCOS PAULO UCHOA MACHADO | PCD |
| Fortaleza (Cód. 10) | T2 | B1 (item 73 literal) | 969 | SILVIO CESAR SOARES DE OLIVEIRA | PCD |
| Fortaleza (Cód. 10) | T2 | B1 (item 73 literal) | 2268 | MAIRA SANTOS DE SOUSA | NEGRO |
| Fortaleza (Cód. 10) | T2 | B1 (item 73 literal) | 2690 | PAULO AUGUSTO DE FREITAS ARAUJO | NEGRO |
| Fortaleza (Cód. 10) | T2 | B1 (item 73 literal) | 11480 | FLAVIANE DA CONCEICAO VALE | NEGRO |
| Fortaleza (Cód. 10) | T2 | B1 (item 73 literal) | 6380 | FRANCISCO ALBERTO RIBEIRO DA CRUZ | NEGRO |
| Fortaleza (Cód. 10) | T2 | B2 (item 144/prática) | 1098 | ANTONIO WEBERTON TEOFILO RABELO | NEGRO |
| Fortaleza (Cód. 10) | T2 | B2 (item 144/prática) | 7880 | SAMIRA DOS SANTOS ROCHA | NEGRO |
| Fortaleza (Cód. 10) | T2 | B2 (item 144/prática) | 19835 | PAULO BRUNO DA SILVA | PCD |
| Fortaleza (Cód. 10) | T2 | B2 (item 144/prática) | 1000 | LUZANIRA CARVALHO FREITAS | PCD |
| Fortaleza (Cód. 10) | T2 | B2 (item 144/prática) | 14429 | DAVID BARBOSA GRANGEIRO | PCD |
| Fortaleza (Cód. 10) | T2 | B2 (item 144/prática) | 9997 | FRANCISCO HELDER FREITAS DAMASCENO | PCD |
| Juazeiro do Norte (Cód. 11) | T1 | B1 (item 73 literal) | 10645 | Francisco Aparecido Vieira | PCD |
| Juazeiro do Norte (Cód. 11) | T1 | B2 (item 144/prática) | 5374 | Jose Carlos Bezerra Duarte | PCD |
| Juazeiro do Norte (Cód. 11) | T2 | B1 (item 73 literal) | 5374 | Jose Carlos Bezerra Duarte | PCD |
| Juazeiro do Norte (Cód. 11) | T2 | B2 (item 144/prática) | 1165 | Glauber Ferreira Viana | PCD |

### 4.5. Reconstrução contrafactual desde a T1 (Modelo B1 × prática oficial)

Aplicando o Modelo B1 desde a T1 (blocos oficiais preservados, desistentes excluídos, encadeamento T1→T2 sem reaproveitar pedido):

| Cidade | Turma | Contrafactual | Pedido | Nome | Bloco | Cl. geral |
|---|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | SAIRIA | 8939 | Antonio Jordao Nascimento Ferreira | NEGRO | 293 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 5977 | Dario da Silva Furtado | NEGRO | 305 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 5873 | Danyelle Oliveira Gama | NEGRO | 306 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 7375 | Lindongilson do Carmo Pessoa | NEGRO | 329 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 1876 | Thiago Sousa e Silva | NEGRO | 333 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 25920 | Raimundo Nonato Maciel | PCD | 335 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 10619 | Raron Chrystian Silvestre Silva | NEGRO | 336 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 24213 | Pedro Henrique da Silva | NEGRO | 346 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 6841 | Vilciane Bezerra da Silva | NEGRO | 367 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 3670 | Jones Neves Marques | PCD | 368 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 24679 | Alessandro Tavares Costa | NEGRO | 385 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 12096 | Amisterdam de Oliveira Custodio | NEGRO | 386 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 18448 | Julio Cesar Alves de Souza | NEGRO | 387 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 11366 | Francisco Eder Brito Nojosa | NEGRO | 393 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 473 | Abimael Castro de Sousa | NEGRO | 407 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 7548 | Jardel dos Santos Aguiar | NEGRO | 410 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 9821 | Isabel Pena da Silva | NEGRO | 411 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 610 | Francisco Fabio Freitas de Souza | NEGRO | 423 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 9608 | Jose Augusto Barros de Sousa Filho | NEGRO | 433 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 27398 | Eriberton dos Santos Bezerra | NEGRO | 438 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 15792 | Emanoely Venancio Sobrinho | NEGRO | 439 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 26459 | Gislana Alves Peixoto | NEGRO | 450 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 5484 | Rafael Edmar Carneiro Cavalcante | NEGRO | 451 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 17326 | Jonnatas Alves Sabino | NEGRO | 453 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 8461 | Francisco Willemberg Barbosa Machado | NEGRO | 464 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 1939 | Nino Rafael da Silva Costa | NEGRO | 472 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 7235 | Rafael Lemos de Oliveira | NEGRO | 479 |
| Fortaleza (Cód. 10) | T1 | SAIRIA | 1319 | Jeydson Barros Gomes | NEGRO | 483 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 18003 | MARCOS DANIEL SOUZA DA SILVA | NEGRO | 929 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 7072 | ANA DYENICE CARLOS DA SILVA | NEGRO | 935 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 9248 | FRANCISCO WESLEY ARAUJO DE LIMA | NEGRO | 938 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 6295 | ANTONIO ALMEIDA DA SILVA | NEGRO | 941 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 1458 | BRENA KATRINE FREITAS CARDOSO | NEGRO | 947 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 19257 | ALAN FELIX FERREIRA | NEGRO | 948 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 9625 | ANTONIA ELIZIANE DA SILVA PINHEIRO | NEGRO | 950 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 50 | FRANCISCO HENRIQUE DA SILVA PIMENTEL | NEGRO | 951 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 29050 | MARCELO DE ABREU SANTOS | NEGRO | 954 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 8626 | MARCOS LENNON CABRAL DE SOUZA | NEGRO | 958 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 4836 | EDNA MARIA FELIX DE OLIVEIRA | NEGRO | 962 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 5959 | NATALIA DA SILVA MOURA | NEGRO | 967 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 9954 | BIANCA REIS PINHEIRO | NEGRO | 973 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 9437 | HUGO LEONARDO DOS SANTOS | NEGRO | 975 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 9365 | CICERO RAFAEL ALVES VENANCIO | NEGRO | 977 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 20560 | PRISCILLA CARLA PIRES ROCHA | NEGRO | 994 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 23138 | PEDRO LUIZ FERREIRA XAVIER | NEGRO | 1000 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 367 | LUMARA ARAUJO BEZERRA | NEGRO | 1002 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 4523 | DAVI SABINO NASCIMENTO | NEGRO | 1005 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 8629 | WESLEY JUNIOR PEREIRA LIMA | NEGRO | 1007 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 26473 | RUDSON DE SOUSA CARDOSO | NEGRO | 1009 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 3369 | MARCOS PACCIOLI DE OLIVEIRA FELIX | NEGRO | 1021 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 24778 | ARYANE NAZARE PEREIRA DA COSTA | NEGRO | 1027 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 4533 | THIAGO SILVA SANTOS | NEGRO | 1038 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 747 | ANA PAULA RIBEIRO DA SILVA | NEGRO | 1039 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 2208 | WILLIAM DOS SANTOS SILVA | NEGRO | 1043 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 1098 | ANTONIO WEBERTON TEOFILO RABELO | NEGRO | 1053 |
| Fortaleza (Cód. 10) | T1 | ENTRARIA | 7880 | SAMIRA DOS SANTOS ROCHA | NEGRO | 1062 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 23532 | FRANCISCO AUGUSTO SAMPAIO DE LIMA ARAUJO | AMPLA | 408 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 1194 | GUILHERME JAZZON DE PINHO FERREIRA | AMPLA | 409 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 22750 | MAYRA CASTRO CAVALCANTE | AMPLA | 412 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 5756 | JOSIANE CASTRO GARCEZ | AMPLA | 413 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 8873 | FRANCISCO ITALO FONTELES | AMPLA | 414 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 22079 | ANUZIA GABRIELLE CAVALCANTE BRIGIDO | AMPLA | 415 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 5442 | MARCIA NAYARA ARAUJO PINHEIRO | AMPLA | 416 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 13385 | MIGUEL ANGELO CABRAL E SILVA | AMPLA | 417 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 3217 | HERBERT DE SOUSA GIRAO | AMPLA | 418 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9849 | ROBSON LIMA FERREIRA | AMPLA | 419 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 26933 | GABRIELA OLIVEIRA RIBEIRO | AMPLA | 420 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 1418 | DANIEL MONTE BORGES | AMPLA | 421 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9794 | RUI FERREIRA DE MOURA | AMPLA | 422 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 8892 | KIZZY NOGUEIRA SOARES | AMPLA | 424 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 27770 | JOAO PAULO DE VASCONCELOS PEREIRA | AMPLA | 425 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 18003 | Marcos Daniel Souza da Silva | NEGRO | 929 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 7072 | Ana Dyenice Carlos da Silva | NEGRO | 935 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9248 | Francisco Wesley Araujo de Lima | NEGRO | 938 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 6295 | Antonio Almeida da Silva | NEGRO | 941 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 1458 | Brena Katrine Freitas Cardoso | NEGRO | 947 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 19257 | Alan Felix Ferreira | NEGRO | 948 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9625 | Antonia Eliziane da Silva Pinheiro | NEGRO | 950 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 50 | Francisco Henrique da Silva Pimentel | NEGRO | 951 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 29050 | Marcelo de Abreu Santos | NEGRO | 954 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 8626 | Marcos Lennon Cabral de Souza | NEGRO | 958 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 4836 | Edna Maria Felix de Oliveira | NEGRO | 962 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 5959 | Natalia da Silva Moura | NEGRO | 967 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9954 | Bianca Reis Pinheiro | NEGRO | 973 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9437 | Hugo Leonardo dos Santos | NEGRO | 975 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 9365 | Cicero Rafael Alves Venancio | NEGRO | 977 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 20560 | Priscilla Carla Pires Rocha | NEGRO | 994 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 23138 | Pedro Luiz Ferreira Xavier | NEGRO | 1000 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 367 | Lumara Araujo Bezerra | NEGRO | 1002 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 4523 | Davi Sabino Nascimento | NEGRO | 1005 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 8629 | Wesley Junior Pereira Lima | NEGRO | 1007 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 26473 | Rudson de Sousa Cardoso | NEGRO | 1009 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 3369 | Marcos Paccioli de Oliveira Felix | NEGRO | 1021 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 24778 | Aryane Nazare Pereira da Costa | NEGRO | 1027 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 4533 | Thiago Silva Santos | NEGRO | 1038 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 747 | Ana Paula Ribeiro da Silva | NEGRO | 1039 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 2208 | William dos Santos Silva | NEGRO | 1043 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 1098 | Antonio Weberton Teofilo Rabelo | NEGRO | 1053 |
| Fortaleza (Cód. 10) | T2 | SAIRIA | 7880 | Samira dos Santos Rocha | NEGRO | 1062 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 8939 | ANTONIO JORDAO NASCIMENTO FERREIRA | AMPLA | 293 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 5977 | DARIO DA SILVA FURTADO | AMPLA | 305 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 5873 | DANYELLE OLIVEIRA GAMA | AMPLA | 306 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 7375 | LINDONGILSON DO CARMO PESSOA | AMPLA | 329 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 1876 | THIAGO SOUSA E SILVA | AMPLA | 333 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 25920 | RAIMUNDO NONATO MACIEL | AMPLA | 335 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 10619 | RARON CHRYSTIAN SILVESTRE SILVA | AMPLA | 336 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 24213 | PEDRO HENRIQUE DA SILVA | AMPLA | 346 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 6841 | VILCIANE BEZERRA DA SILVA | AMPLA | 367 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3670 | JONES NEVES MARQUES | AMPLA | 368 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 24679 | ALESSANDRO TAVARES COSTA | AMPLA | 385 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 12096 | AMISTERDAM DE OLIVEIRA CUSTODIO | AMPLA | 386 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 18448 | JULIO CESAR ALVES DE SOUZA | AMPLA | 387 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 11366 | FRANCISCO EDER BRITO NOJOSA | AMPLA | 393 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 473 | ABIMAEL CASTRO DE SOUSA | AMPLA | 407 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 301 | THALES LINDEMBERG SANTOS DE AZEVEDO | NEGRO | 1073 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 17253 | ANA KAROLINE RODRIGUES DOS SANTOS | NEGRO | 1079 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 12272 | ALUISIO KENNEDY DE SOUSA | NEGRO | 1081 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 13074 | MARIA JAMILY QUEIROZ FERREIRA | NEGRO | 1082 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 12570 | JEFFERSON OLIVEIRA DE SOUSA | NEGRO | 1085 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 762 | MARIA NEUDIVANIA PEREIRA DA SILVA VIEIRA | NEGRO | 1086 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 23289 | PAULO HENRIQUE DE OLIVEIRA ROSA FREITAS | NEGRO | 1088 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3193 | KELE GOMES CHAVES | NEGRO | 1101 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 6269 | ANA VALERIA SOUSA AMARO | NEGRO | 1116 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3448 | JOSENILDO LIMA DOS SANTOS | NEGRO | 1118 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 12853 | CHARLES DE OLIVEIRA SOUZA BARBOSA | NEGRO | 1122 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 10318 | SUSANA SANTOS DA SILVA CARVALHO | NEGRO | 1124 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 22325 | SISNANDO DE MORAES FEITOSA | NEGRO | 1128 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 10308 | JOSIENE EVANGELISTA PONTES TEIXEIRA | NEGRO | 1143 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3277 | GERLANE PEREIRA PEIXOTO | NEGRO | 1154 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3631 | LUZIETY DA SILVA LIMA | NEGRO | 1157 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 16413 | JAILTON PEREIRA CARLOS | NEGRO | 1159 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 5685 | JOAO PAULO RICARDO SILVA | NEGRO | 1163 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 6912 | ROMARIO DA SILVA | NEGRO | 1173 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 7518 | ROBISON FELIX AZEVEDO DE LIRA FILHO | NEGRO | 1177 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 4284 | ADALBERTO DOS REIS SALES | NEGRO | 1179 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3870 | REJANE DE SOUZA SILVA | NEGRO | 1183 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 3353 | ERISLANIA COELHO DA SILVA | NEGRO | 1195 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 1803 | MARCELO DUARTE CARNEIRO | NEGRO | 1208 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 2268 | MAIRA SANTOS DE SOUSA | NEGRO | 1217 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 2690 | PAULO AUGUSTO DE FREITAS ARAUJO | NEGRO | 1218 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 11480 | FLAVIANE DA CONCEICAO VALE | NEGRO | 1226 |
| Fortaleza (Cód. 10) | T2 | ENTRARIA | 6380 | FRANCISCO ALBERTO RIBEIRO DA CRUZ | NEGRO | 1236 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 1044 | Lauro Raimundo de Luna Filho | NEGRO | 43 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 25438 | Matheus Alexandre Pereira de Sa | NEGRO | 50 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 15706 | Gabriel dos Santos Barbosa | NEGRO | 55 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 8685 | Valter Witalo Nelo Lima | NEGRO | 65 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 1646 | Gabriel Mendes Teixeira | NEGRO | 67 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 7352 | Francisco de Assis Lopes Feitosa | NEGRO | 68 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 12038 | Jose Jefferson Pereira dos Santos | NEGRO | 69 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 10446 | Cicero Costa de Lima | NEGRO | 72 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 4602 | Maria Andressa dos Santos Tomas | NEGRO | 75 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 5914 | Gledson Alves Pereira | NEGRO | 84 |
| Juazeiro do Norte (Cód. 11) | T1 | SAIRIA | 26164 | Pedro dos Santos Calheira | NEGRO | 85 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 24248 | Daylan Rodrigues Arraz Agostinho | NEGRO | 111 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 5145 | Vagna Gleciane Pessoa Dias | NEGRO | 113 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 23499 | Francislania Maria do Nascimento | NEGRO | 117 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 7448 | Wilson Carlos Saraiva | NEGRO | 120 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 2529 | Joao Gracindo Bernardo | NEGRO | 127 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 24710 | Cicero Hilderllon da Silva Cavalcante | NEGRO | 128 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 6274 | Maria Juliana Alves Matias | NEGRO | 132 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 26714 | Jose Romerio Alves Correia | NEGRO | 150 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 27202 | Josue Ferreira da Silva | NEGRO | 151 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 14727 | Egnaldo Rocha da Silva | NEGRO | 156 |
| Juazeiro do Norte (Cód. 11) | T1 | ENTRARIA | 10629 | Tayane Suyane Gomes Soares | NEGRO | 159 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 11888 | Elcio de Sales Coelho | AMPLA | 99 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 28281 | Ana Carolina Maia de Oliveira | AMPLA | 100 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 23416 | Johnatan de Lima Silva | AMPLA | 101 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 11576 | Alice Cardoso Lacerda Santos | AMPLA | 102 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 25704 | Clecia Micaele dos Santos | AMPLA | 103 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 19495 | Ramonyelle Keiciana Botelho Araujo de Brito | AMPLA | 104 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 7359 | Fabiana Macedo da Silva | AMPLA | 105 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 4473 | Gildenia Bezerra Silva | AMPLA | 106 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 22590 | Julia Guedes Santiago | AMPLA | 107 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 10178 | Paulo Victor Noberto de Oliveira | AMPLA | 108 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 26382 | Severino Filho Ferreira da Silva | AMPLA | 109 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 24248 | Daylan Rodrigues Arraz Agostinho | NEGRO | 111 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 5145 | Vagna Gleciane Pessoa Dias | NEGRO | 113 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 23499 | Francislania Maria do Nascimento | NEGRO | 117 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 7448 | Wilson Carlos Saraiva | NEGRO | 120 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 2529 | Joao Gracindo Bernardo | NEGRO | 127 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 24710 | Cicero Hilderllon da Silva Cavalcante | NEGRO | 128 |
| Juazeiro do Norte (Cód. 11) | T2 | SAIRIA | 6274 | Maria Juliana Alves Matias | NEGRO | 132 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 1044 | Lauro Raimundo de Luna Filho | AMPLA | 43 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 25438 | Matheus Alexandre Pereira de Sa | AMPLA | 50 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 15706 | Gabriel dos Santos Barbosa | AMPLA | 55 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 8685 | Valter Witalo Nelo Lima | AMPLA | 65 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 1646 | Gabriel Mendes Teixeira | AMPLA | 67 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 7352 | Francisco de Assis Lopes Feitosa | AMPLA | 68 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 12038 | Jose Jefferson Pereira dos Santos | AMPLA | 69 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 10446 | Cicero Costa de Lima | AMPLA | 72 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 4602 | Maria Andressa dos Santos Tomas | AMPLA | 75 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 5914 | Gledson Alves Pereira | AMPLA | 84 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 26164 | Pedro dos Santos Calheira | AMPLA | 85 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 715 | Joao Everaldo dos Santos Junior | NEGRO | 160 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 4487 | Lara Pianco Saraiva | NEGRO | 164 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 27127 | Maria Aparecida dos Santos | NEGRO | 168 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 5026 | Antonio Thalisson da Silva Candido | NEGRO | 174 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 25741 | Joao Paulo Pinheiro Gomes | NEGRO | 183 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 330 | Paulo Alberto dos Santos | NEGRO | 194 |
| Juazeiro do Norte (Cód. 11) | T2 | ENTRARIA | 12418 | Jose Andre de Andrade | NEGRO | 216 |
| Sobral (Cód. 12) | T1 | SAIRIA | 1008 | Antonio Marcos Silva Pimentel | NEGRO | 55 |
| Sobral (Cód. 12) | T1 | SAIRIA | 6028 | Ivanildo Souza Costa Mendes | NEGRO | 58 |
| Sobral (Cód. 12) | T1 | SAIRIA | 26278 | Francisco Mateus Lopes Marques | NEGRO | 72 |
| Sobral (Cód. 12) | T1 | SAIRIA | 26392 | Francisco Daelson Laureano Pinheiro | PCD | 78 |
| Sobral (Cód. 12) | T1 | SAIRIA | 12839 | Francisco de Aguiar Oliveira | NEGRO | 103 |
| Sobral (Cód. 12) | T1 | ENTRARIA | 3603 | Alber de Sa Gomes | NEGRO | 173 |
| Sobral (Cód. 12) | T1 | ENTRARIA | 17470 | Manoel Aurielio de Carvalho Lopes | NEGRO | 189 |
| Sobral (Cód. 12) | T1 | ENTRARIA | 15693 | Arlana de Sousa Amarante | NEGRO | 197 |
| Sobral (Cód. 12) | T1 | ENTRARIA | 2679 | Haroldo Coelho Gomes | NEGRO | 200 |
| Sobral (Cód. 12) | T1 | ENTRARIA | 433 | Joao Victor Silva Barros | PCD | 203 |
| Sobral (Cód. 12) | T2 | SAIRIA | 370 | Liana Luiza Teixeira Teles | AMPLA | 66 |
| Sobral (Cód. 12) | T2 | SAIRIA | 16769 | Jose Ewerton Bonifacio de Sousa | AMPLA | 67 |
| Sobral (Cód. 12) | T2 | SAIRIA | 3603 | Alber de Sa Gomes | NEGRO | 173 |
| Sobral (Cód. 12) | T2 | SAIRIA | 17470 | Manoel Aurielio de Carvalho Lopes | NEGRO | 189 |
| Sobral (Cód. 12) | T2 | SAIRIA | 15693 | Arlana de Sousa Amarante | NEGRO | 197 |
| Sobral (Cód. 12) | T2 | SAIRIA | 2679 | Haroldo Coelho Gomes | NEGRO | 200 |
| Sobral (Cód. 12) | T2 | SAIRIA | 433 | Joao Victor Silva Barros | PCD | 203 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 1008 | Antonio Marcos Silva Pimentel | AMPLA | 55 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 6028 | Ivanildo Souza Costa Mendes | AMPLA | 58 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 8208 | Leandro Souza Mendes | NEGRO | 211 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 352 | Sara Maria Silva Morais | NEGRO | 214 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 9536 | Luciano Batista da Silva | NEGRO | 215 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 16876 | Francisco Helio de Souza | NEGRO | 221 |
| Sobral (Cód. 12) | T2 | ENTRARIA | 3154 | Antonio Alisson da Silva Leite | PCD | 247 |

## PARTE V — MODELOS A / B1 / B2 E COMPARAÇÃO

**Modelo A (prática oficial):** blocos oficiais por turma; ordem AMPLA→NEGRO→PCD; listas GERAL/NEGRO/PCD; desistentes excluídos; pedido já alocado é ignorado. Reproduz 100% do oficial.

**Modelo B (leitura literal do item 74):** a faixa AMPLA é fechada nos primeiros `NA` da GERAL; o bloco NEGRO só admite candidatos com classificação geral > NA. Duas variantes para o candidato dual PcD+Negro: **B1** (item 73 literal: concorre a PCD + ampla, não à reserva NEGRO) e **B2** (item 144: reserva NEGRO exclusiva). Totais por bloco preservados; mudam os nomes, não os quantitativos.

| Cidade | Turma | Oficial A/N/P | Modelo B1 A/N/P | Modelo B2 A/N/P | Entram B1 | Saem B1 | Entram B2 | Saem B2 | B1×B2 |
|---|---|---|---|---|---|---|---|---|---|
| Fortaleza (Cód. 10) | T1 | 283/75/17 = 375 | 283/75/17 | 283/75/17 | 28 | 28 | 28 | 28 | 4 |
| Fortaleza (Cód. 10) | T2 | 120/32/8 = 160 | 120/32/8 | 120/32/8 | 43 | 43 | 43 | 43 | 12 |
| Juazeiro do Norte (Cód. 11) | T1 | 42/11/3 = 56 | 42/11/3 | 42/11/3 | 11 | 11 | 12 | 12 | 2 |
| Juazeiro do Norte (Cód. 11) | T2 | 56/7/3 = 66 | 56/7/3 | 56/7/3 | 18 | 18 | 19 | 19 | 2 |
| Sobral (Cód. 12) | T1 | 47/13/3 = 63 | 47/13/3 | 47/13/3 | 5 | 5 | 5 | 5 | 0 |
| Sobral (Cód. 12) | T2 | 17/4/1 = 22 | 17/4/1 | 17/4/1 | 7 | 7 | 7 | 7 | 0 |

Leitura: os quantitativos por bloco são idênticos em A, B1 e B2 — a divergência é **nominal** (quem ocupa cada vaga). B1 e B2 diferem em **20 posições** (Fortaleza 16 · Juazeiro do Norte 4 · Sobral 0), todas ligadas ao candidato dual.

## PARTE VI — PESQUISA JURÍDICA OFICIAL E DIVERGÊNCIAS INTERPRETATIVAS

### 6.1. Precedentes constitucionais e legais (somente fontes oficiais)

| Precedente / norma | Órgão · data | Conteúdo relevante para o caso |
|---|---|---|
| CF/88, art. 5º, caput; art. 37, caput e II | Constituição Federal | Isonomia; legalidade, impessoalidade e regra do concurso público; vinculação ao edital. |
| Lei Estadual nº 17.432/2021, art. 1º, §§ 3º–5º; Lei nº 17.455/2021 | Assembleia Legislativa do CE | § 3º reproduz o item 74; § 5º impõe alternância e proporcionalidade no provimento. https://www2.al.ce.gov.br/legislativo/legislacao5/leis2021/17432.htm |
| ADC 41/DF | STF, Tribunal Pleno, j. 08/06/2017, Rel. Min. Roberto Barroso (DJe 17/08/2017) | Constitucionalidade da reserva de 20%; heteroidentificação legítima; parâmetros: (i) percentuais em todas as fases; (ii) todas as vagas do concurso; (iii) vedação de fracionamento para burlar a política; (iv) ordem por alternância/proporcionalidade produz efeitos em toda a carreira. https://www.stf.jus.br/arquivo/cms/publicacaoBOInternet/anexo/link_download/casos_relevantes/pt/ADC_41.pdf |
| ARE 1.546.999 (decisão monocrática) | STF, Rel. Min. André Mendonça, j. 01/07/2025 | **Anulou os acórdãos do STJ no REsp 2.076.494/DF** por ausência de aderência estrita: "a questão da aplicação da reversão dos candidatos cotistas aprovados para ampla concorrência em cada fase do processo não foi objeto de debate e decisão na ADC nº 41/DF". https://jurisprudencia.stf.jus.br/pages/search/despacho1670208/false |
| Rcl 9.106 e AgR | STF, Rel. Min. Flávio Dino (26/02/2026); 1ª Turma (DJe 01/06/2026) | Confirma que a ADC 41 não obriga remanejamento mecânico em cada etapa; a controvérsia sobre o momento do remanejamento não encontra identidade material com a tese da ADC 41. https://jurisprudencia.stf.jus.br/pages/search/sjur564594/false |
| REsp 2.076.494/DF (tese original) | STJ, 1ª Turma, abr/2024, Rel. Min. Regina Helena Costa | Notícia institucional: percentuais de reserva aplicados em todas as fases e todas as vagas. **Atenção:** o acórdão foi anulado pelo STF (ARE 1.546.999, j. 01/07/2025) e, no AgInt no REsp 2.076.494 (1ª Turma, j. 02/03/2026, DJEN 24/03/2026), o STJ não conheceu do recurso (lei distrital nº 6.321/2019; aplicação analógica da Súmula 280/STF). **Não deve ser citado como tese vinculante de reversão por fase.** https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/2025/27042025-O-STJ-e-os-conflitos-sobre-cotas-para-pretos-e-pardos-em-concursos-publicos-e-outras-selecoes.aspx |
| REsp 2.105.250/RJ | STJ, 1ª Turma, j. 26/11/2024, Rel. Min. Sérgio Kukina (Informativo 836) | A não homologação da autodeclaração elimina o candidato apenas das vagas reservadas, não da ampla — leitura em sintonia com a vedação de dupla punição. https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D021180 |
| MS 31.562-DF (Informativo STJ 875) | STJ, Primeira Seção, j. 04/12/2025, Rel. Min. Benedito Gonçalves | Quantitativo de reserva incide sobre o total de vagas do cargo; observância dos critérios de alternância e proporcionalidade (ADC 41). https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D022077 |
| MS 24.589/DF | STJ, Corte Especial, j. 18/11/2020, Rel. Min. Napoleão Nunes Maia Filho | Notícia institucional: é legal critério adicional à autodeclaração (combate a fraude); observância estrita do edital. Ementa (consulta pública; conferir no DJe): ordem denegada por unanimidade. https://precedentes.com.br/decisao/153a0fc3-674f-4585-9a8e-a948feb8ed1a |
| RMS 54.907 | STJ, 1ª Turma, 2018, Rel. Min. Sérgio Kukina | Notícia institucional: vaga em cota assegurada a candidato excluído por comissão não prevista no edital — vinculação ao edital e segurança jurídica. |
| RMS 62.040 | STJ, 2ª Turma, dez/2019, Rel. Min. Herman Benjamin | Notícia institucional: contraditório e ampla defesa nos procedimentos de heteroidentificação; cláusula de "decisão terminativa" é nula. |
| ARE 1.553.243 (RG) | STF, Plenário, acórdão de RG publicado 05/09/2025 | Tema: controle judicial do ato de heteroidentificação (reafirmação de jurisprudência; Tema 485/RE 632.853). https://jurisprudencia.stf.jus.br/pages/search/repercussao-geral15168/false |
| Resoluções CNJ nº 203/2015 e nº 657/2025 | CNJ | Parâmetros de heteroidentificação e efetividade das ações afirmativas no âmbito do CNJ (aplicação analógica discutível no caso estadual). |

**Registro de diligência:** não foram localizados, nas bases oficiais consultadas nesta auditoria (STF, STJ, TJCE e TRFs), precedentes específicos sobre o Edital nº 01/2024 – SEAS/SPS ou sobre este certame; nada foi inventado e nenhuma notícia foi tratada como acórdão (quando só há notícia institucional, isto está indicado).

### 6.2. As duas leituras do item 74 (confronto)

| Leitura | Argumentos favoráveis | Consequência prática |
|---|---|---|
| **Literal / estática** (Modelo B) — "número de vagas ofertadas para ampla concorrência" = quantitativo fixo do Anexo I (510/107/107) | Literalidade do item 74 e do art. 1º, § 3º, da Lei nº 17.432/2021; o Anexo I fixa NA por código; item 76 remete à "ordem de classificação geral"; maior efetividade da política pública (ADC 41, parâmetro de promoção ao máximo). | Os 41 negros publicados no bloco NEGRO com geral ≤ NA passariam a ocupar apenas a faixa AMPLA; 43 negros (Lista C) teriam prejuízo potencial (não convocados em T1/T2). |
| **Operacional / dinâmica** (Modelo A) — a faixa é a AMPLA efetivamente preenchida em cada turma; "não computado" = ignorar quem já foi alocado na AMPLA | Item 77 e § 5º da Lei nº 17.432/2021 (alternância e proporcionalidade por turma); items 71/76 (remanescentes migram para ampla na ordem geral); coerência interna do algoritmo oficial (reproduzível a 100%); ADC 41 não fixou o momento (ARE 1.546.999/STF: ausência de aderência estrita); vinculação ao edital e segurança jurídica. | Prática oficial válida na forma como executada; nenhuma reconvocação decorrente; divergência reduz-se a questão interpretativa a esclarecer administrativamente. |

**Síntese do confronto:** ambas as leituras preservam os percentuais (20% negro, 5% PcD) e os totais por turma; divergem sobre **quem** ocupa as vagas da reserva a partir do corte da T1. A leitura literal maximiza a reserva (afasta da reserva negros já aprovados na faixa ampla); a leitura operacional preserva a alternância turma a turma. O STF, no ARE 1.546.999 (j. 01/07/2025), deixou expresso que a ADC 41 **não decidiu** o momento do remanejamento — logo, não há precedente vinculante que torne evidente qual das leituras deve prevalecer, o que reforça o caráter de **indício** (e não de ilegalidade demonstrada).

## PARTE VII — CONCLUSÃO JURÍDICA (respostas objetivas)

**Q1. O item 74 foi cumprido?** Sob a leitura operacional, sim — o algoritmo oficial foi reproduzido a 100% e não há dupla contabilização de pedido. Sob a leitura literal (faixa AMPLA = NA do Anexo I), há **indício de desconformidade**: 41 candidatos negros foram publicados no bloco NEGRO com classificação geral ≤ NA (26 Fortaleza T1; 11 Juazeiro T1; 4 Sobral T1). Não há elementos, nesta auditoria, para afirmar fraude, dolo ou ilegalidade definitiva.

**Q2. Qual leitura do item 74 é a correta?** Não há decisão vinculante que defina o ponto. A literalidade (item 74 + art. 1º, § 3º, da Lei 17.432/2021) sustenta a faixa fixa do Anexo I; o item 77 e o § 5º da mesma lei sustentam a alternância/proporcionalidade por turma (leitura operacional). O STF (ARE 1.546.999, j. 01/07/2025) consignou que a ADC 41 não decidiu o momento do remanejamento. Recomenda-se esclarecimento administrativo da banca/SEAS.

**Q3. Houve prejuízo potencial? A quem?** Sob a leitura literal, **sim, prejuízo potencial** a 43 candidatos negros não convocados em T1/T2 (Lista C: Fortaleza 28 · Juazeiro do Norte 11 · Sobral 4). Sob a leitura operacional, nenhum. **Samuel de Carvalho Abreu (pedido 3528)**, NEGRO 181/geral 1272, é o 36º negro remanescente de Fortaleza e **não integra** a Lista C.

**Q4. Impactos na reserva NEGRO e PCD?** Nenhum impacto nos quantitativos (20%/5% e blocos por turma preservados em todos os modelos). O impacto é **nominal**: na leitura literal, os 26/11/4 lugares do bloco NEGRO da T1 seriam ocupados pelos próximos negros fora da faixa; os candidatos duais PcD+Negro (7 Fortaleza, 4 Juazeiro, 1 Sobral) geram 20 posições diferentes entre B1 e B2.

**Q5. A prática oficial é legal?** A prática é internamente coerente, reproduzível e compatível com o item 77/§ 5º (alternância e proporcionalidade) e com os itens 71/76 (remanescentes → ampla). Não se afirma ilegalidade. Registra-se apenas o indício de desconformidade com a leitura literal do item 74, sujeito a esclarecimento.

**Q6. O que mudaria com o Modelo B?** Nada nos totais; tudo nos nomes a partir do corte de cada turma (contrafactual da Parte IV: 28+43 posições em Fortaleza, 11+18 em Juazeiro, 5+7 em Sobral). Entre B1 e B2, 20 posições dependem do tratamento do candidato dual.

**Q7. Providências cabíveis?** (i) administrativa: pedido de esclarecimento à SEAS/SPS e à banca sobre o critério de corte do item 74 (via processual própria e dentro dos prazos); (ii) documental: esta auditoria e os quadros nominais reproduzíveis; (iii) judicial, eventualmente, apenas se demonstrado prejuízo concreto e atual, observados os prazos decadenciais e a jurisprudência sobre o momento do remanejamento (ARE 1.546.999/STF; Rcl 9.106). Nenhuma conclusão de fraude.

**Q8. Como reproduzir e verificar?** Ver Parte VIII: base canônica (`dados_canonicos.py`), motor (`auditoria_item74.py`), saídas (`dados_auditoria.json`, `auditoria_lista_a/b/c.csv`), validações (`valida_t2_t3.py`, `testes_auditoria.py`) e o simulador interativo do painel "RELATÓRIO DE AUDITORIA (Item 74)" do `index.html` (Modos A/B1/B2, campos de vagas, seletor de turma).

## PARTE VIII — COMO REPRODUZIR E VERIFICAR

> **Cautela sobre fontes:** este bloco usa textos legais e jurisprudência publicada pelos próprios tribunais (STF/STJ/planalto). Notícias institucionais, informativos e páginas de “precedentes qualificados” **não são acórdão** e não substituem verificação da íntegra/certidão no DJe/portal oficial. MS 24.589/DF, RMS 54.907/CE e RMS 62.040/RN são tratados aqui como precedentes localizados por fonte oficial/notícia e só devem ser citados como ratio decidendi após conferência da íntegra; a conclusão não depende isoladamente deles. Nada aqui é opinião definitiva sobre ilegalidade.

## PARTE VII — CONCLUSÃO JURÍDICA E RESPOSTAS OBJETIVAS (Q1–Q8)

### 1. Os candidatos negros que pontuaram dentro da ampla e foram convocados dentro das vagas reservadas podem ter sido contabilizados indevidamente nas vagas da cota racial?
**Sim, sob a leitura literal do item 74 / Lei 17.432/2021 art. 1º, § 3º.** Foram identificados **41** casos (Lista A): negros dentro da faixa de corte da ampla que ocuparam vaga nominal publicada como `Negro`. Isso configura **indício de desconformidade** e possível erro de contabilização. Sob a leitura operacional (Modelo A), a Administração aplicou autodeclaração no momento da convocação com alternância (item 77) — leitura defensável, porém em tensão com a literalidade do item 74.

### 2. Essa convocação pode ter reduzido vagas que deveriam ter ido para cotistas negros?
**Sim, em tese (prejuízo potencial).** A Lista C identifica **43** candidatos negros (geral > `NA`) não convocados em T1/T2 oficial, mas que estariam convocados em ao menos um dos modelos literais (B1). Não é prova automática de direito líquido e certo individual sem análise do caso concreto (nota, empate, documentação).

### 3. Qual é a lista nominal exata dos candidatos possivelmente afetados?
- **Lista A (41)** — “contabilização indevida sob leitura literal”: `auditoria_lista_a.csv` / Parte IV.2.
- **Lista B (44, sendo 41 negros + 3 PCD duais)** — “convocados fora da faixa ampla”: `auditoria_lista_b.csv` / Parte IV.3.
- **Lista C (43)** — “prejuízo potencial (teriam entrado sob leitura literal B1)”: `auditoria_lista_c.csv` / Parte IV.1.

### 4. Em qual turma e município isso ocorreu?
Somente na **T1** (não houve divergência na T2): Fortaleza 26, Juazeiro do Norte 11, Sobral 4 (total 41). Ver Parte III.1.

### 5. O erro, se confirmado, altera materialmente a lista de convocação da Turma 2?
**Potencialmente sim.** O contrafactual da Parte V mostra que, aplicada a leitura literal desde a T1, a composição nominal da T2 mudaria (entram 41 negros da faixa e saem 41 que estavam na T2 oficial; em Sobral, 1 PCD também muda por efeito cascata). Como a T2 já foi publicada, eventual correção exigiria ato administrativo formal (retificação/reconvocação), com observância de contraditório e segurança jurídica.

### 6. O caso de Samuel de Carvalho Abreu (pedido 3528) é afetado?
**Não, como prejudicado direto na Lista C.** Samuel (pedido 3528, Fortaleza, negro cls. 181, geral 1272) não foi convocado em T1/T2 oficial e **não** integraria a convocação sequer pelo Modelo B1 literal (é o **36º** remanescente negro após T1+T2 no cenário literal; a margem B1 para Fortaleza T1+T2 é de 19 nomes). O caso só mudaria em cenário de ampliação de vagas além do Anexo I ou por outra tese.

### 7. O material permite pedir revisão administrativa e/ou judicial individual ou coletiva?
**Permite fundamentar um pedido administrativo de revisão**, com base no item 74, art. 1º §3º Lei 17.432/2021 e precedentes do STJ (REsp 2.105.250/Informativo 836; MS 31.562/Informativo 875) — anexando esta auditoria, as Listas A/B/C e os PDFs oficiais. Para medida judicial, o interessado deve procurar advogado/defensoria para avaliar: (i) legitimidade (individual de prejudicado da Lista C; coletiva por entidade), (ii) prazo (MS: 120 dias do ato impugnado), (iii) prova pré-constituída (auditoria + DOE), (iv) risco de efeito sobre terceiros e litisconsórcio. **Este relatório não é petição nem substitui assessoria jurídica.**

### 8. Quais são as chances práticas de êxito?
**Depende da tese e do fórum.** A favor: literalidade do item 74/Lei 17.432; Lista C nominal; jurisprudência STJ favorável à não contabilização do cotista dentro das vagas da ampla (REsp 2.105.250/Inf. 836) e à incidência sobre o total (MS 31.562/Inf. 875). Contra/riscos: (i) ADC 41 não fixou momento do remanejamento por fase (STF ARE 1.546.999 cassou acórdão do STJ por falta de aderência estrita; Rcl 9.106/AgR na mesma linha); (ii) Administração pode defender leitura operacional + item 77/alternância + proporcionalidade; (iii) efeito sobre convocados/nomeados de boa-fé e segurança jurídica; (iv) prazo decadencial de MS. **Avaliação prudente: controvérsia jurídica real, com argumento literal forte, mas risco concreto por distinção (fase de convocação) e segurança jurídica. Não há conclusão definitiva de ilegalidade.**


## PARTE VIII — COMO REPRODUZIR E VERIFICAR

> **Cautela sobre fontes:** este bloco usa textos legais e jurisprudência publicada pelos próprios tribunais (STF/STJ/planalto). Notícias institucionais, informativos e páginas de “precedentes qualificados” **não são acórdão** e não substituem verificação da íntegra/certidão no DJe/portal oficial. MS 24.589/DF, RMS 54.907/CE e RMS 62.040/RN são tratados aqui como precedentes localizados por fonte oficial/notícia e só devem ser citados como ratio decidendi após conferência da íntegra; a conclusão não depende isoladamente deles. Nada aqui é opinião definitiva sobre ilegalidade.

## PARTE VII — CONCLUSÃO JURÍDICA E RESPOSTAS OBJETIVAS (Q1–Q8)

### 1. Os candidatos negros que pontuaram dentro da ampla e foram convocados dentro das vagas reservadas podem ter sido contabilizados indevidamente nas vagas da cota racial?
**Sim, sob a leitura literal do item 74 / Lei 17.432/2021 art. 1º, § 3º.** Foram identificados **41** casos (Lista A): negros dentro da faixa de corte da ampla que ocuparam vaga nominal publicada como `Negro`. Isso configura **indício de desconformidade** e possível erro de contabilização. Sob a leitura operacional (Modelo A), a Administração aplicou autodeclaração no momento da convocação com alternância (item 77) — leitura defensável, porém em tensão com a literalidade do item 74.

### 2. Essa convocação pode ter reduzido vagas que deveriam ter ido para cotistas negros?
**Sim, em tese (prejuízo potencial).** A Lista C identifica **43** candidatos negros (geral > `NA`) não convocados em T1/T2 oficial, mas que estariam convocados em ao menos um dos modelos literais (B1). Não é prova automática de direito líquido e certo individual sem análise do caso concreto (nota, empate, documentação).

### 3. Qual é a lista nominal exata dos candidatos possivelmente afetados?
- **Lista A (41)** — “contabilização indevida sob leitura literal”: `auditoria_lista_a.csv` / Parte IV.2.
- **Lista B (44, sendo 41 negros + 3 PCD duais)** — “convocados fora da faixa ampla”: `auditoria_lista_b.csv` / Parte IV.3.
- **Lista C (43)** — “prejuízo potencial (teriam entrado sob leitura literal B1)”: `auditoria_lista_c.csv` / Parte IV.1.

### 4. Em qual turma e município isso ocorreu?
Somente na **T1** (não houve divergência na T2): Fortaleza 26, Juazeiro do Norte 11, Sobral 4 (total 41). Ver Parte III.1.

### 5. O erro, se confirmado, altera materialmente a lista de convocação da Turma 2?
**Potencialmente sim.** O contrafactual da Parte V mostra que, aplicada a leitura literal desde a T1, a composição nominal da T2 mudaria (entram 41 negros da faixa e saem 41 que estavam na T2 oficial; em Sobral, 1 PCD também muda por efeito cascata). Como a T2 já foi publicada, eventual correção exigiria ato administrativo formal (retificação/reconvocação), com observância de contraditório e segurança jurídica.

### 6. O caso de Samuel de Carvalho Abreu (pedido 3528) é afetado?
**Não, como prejudicado direto na Lista C.** Samuel (pedido 3528, Fortaleza, negro cls. 181, geral 1272) não foi convocado em T1/T2 oficial e **não** integraria a convocação sequer pelo Modelo B1 literal (é o **36º** remanescente negro após T1+T2 no cenário literal; a margem B1 para Fortaleza T1+T2 é de 19 nomes). O caso só mudaria em cenário de ampliação de vagas além do Anexo I ou por outra tese.

### 7. O material permite pedir revisão administrativa e/ou judicial individual ou coletiva?
**Permite fundamentar um pedido administrativo de revisão**, com base no item 74, art. 1º §3º Lei 17.432/2021 e precedentes do STJ (REsp 2.105.250/Informativo 836; MS 31.562/Informativo 875) — anexando esta auditoria, as Listas A/B/C e os PDFs oficiais. Para medida judicial, o interessado deve procurar advogado/defensoria para avaliar: (i) legitimidade (individual de prejudicado da Lista C; coletiva por entidade), (ii) prazo (MS: 120 dias do ato impugnado), (iii) prova pré-constituída (auditoria + DOE), (iv) risco de efeito sobre terceiros e litisconsórcio. **Este relatório não é petição nem substitui assessoria jurídica.**

### 8. Quais são as chances práticas de êxito?
**Depende da tese e do fórum.** A favor: literalidade do item 74/Lei 17.432; Lista C nominal; jurisprudência STJ favorável à não contabilização do cotista dentro das vagas da ampla (REsp 2.105.250/Inf. 836) e à incidência sobre o total (MS 31.562/Inf. 875). Contra/riscos: (i) ADC 41 não fixou momento do remanejamento por fase (STF ARE 1.546.999 cassou acórdão do STJ por falta de aderência estrita; Rcl 9.106/AgR na mesma linha); (ii) Administração pode defender leitura operacional + item 77/alternância + proporcionalidade; (iii) efeito sobre convocados/nomeados de boa-fé e segurança jurídica; (iv) prazo decadencial de MS. **Avaliação prudente: controvérsia jurídica real, com argumento literal forte, mas risco concreto por distinção (fase de convocação) e segurança jurídica. Não há conclusão definitiva de ilegalidade.**


## PARTE VIII — COMO REPRODUZIR E VERIFICAR

| Passo | Comando / arquivo | Resultado esperado |
|---|---|---|
| 1. Base canônica | `python dados_canonicos.py` (import) / `parsed.json` + JSONs oficiais | 3.120 registros; 8 reparos; 1 descarte; 742 convocados na GERAL |
| 2. Motor da auditoria | `py -3 auditoria_item74.py` | Reprodução 100% do oficial (6/6 turmas); listas A/B/C e comparações idênticas às aqui publicadas |
| 3. Validação oficial | `py -3 valida_t2_t3.py` | PASS ≥ 50 · FAIL 0 |
| 4. Testes da auditoria | `py -3 testes_auditoria.py` | Todos os checks PASS (41/44/43/20) |
| 5. Simulador | Abrir `index.html` → botão **RELATÓRIO DE AUDITORIA (Item 74)** → bloco PROJEÇÃO | Modos A/B1/B2, campos numéricos de vagas, seletor de turma; persistência via localStorage |

Todos os arquivos oficiais (`t2_oficial_doe_2026_12_21.json`, `t1_doe.json`, `parsed.json`, `index.html`) permanecem intactos em relação às suas fontes; as correções anteriores já aplicadas foram preservadas e os backups em `_backup/` mantidos. Nada foi versionado, publicado ou enviado a repositórios nesta auditoria.

## ANEXO — FONTES CONSULTADAS (links oficiais)

- https://www2.al.ce.gov.br/legislativo/legislacao5/leis2021/17432.htm
- https://www.stf.jus.br/arquivo/cms/publicacaoBOInternet/anexo/link_download/casos_relevantes/pt/ADC_41.pdf
- https://jurisprudencia.stf.jus.br/pages/search/despacho1670208/false
- https://jurisprudencia.stf.jus.br/pages/search/sjur564594/false
- https://jurisprudencia.stf.jus.br/pages/search/repercussao-geral15168/false
- https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/2025/27042025-O-STJ-e-os-conflitos-sobre-cotas-para-pretos-e-pardos-em-concursos-publicos-e-outras-selecoes.aspx
- https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D021180
- https://scon.stj.jus.br/jurisprudencia/externo/informativo/?livre=%40CNOT%3D022077
