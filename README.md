# Simulador SEAS — simulação de convocações e turmas

Extensão estática do `index.html` do Simulador SEAS (Código 10 — Socioeducador). A aba **Simulação** lê as tabelas oficiais e cria cenários independentes; os dados oficiais, a T1 publicada, a T2 publicada e o cadastro de reserva permanecem intactos.

## 1. Visão geral

- **Fonte única**: `index.html` continua sendo a única fonte das listas oficiais. O parser `dados-oficiais.js` apenas lê o DOM; nada do conteúdo oficial é reescrito.
- **Dois modos independentes**:
  - **Modo A**: preserva a T1 oficial como turma separada, identifica os já convocados e simula apenas T2, T3, ... com os demais candidatos da classificação geral.
  - **Modo B**: simula desde a primeira turma (T1 simulada), sem considerar a T1 oficial preenchida, usando apenas a classificação geral oficial e um **total de vagas informado**.
- **Configuração enxuta**: modo, cidade, quantidade de turmas simuladas, **total de vagas do concurso no Modo B** (ou ampla legada), percentuais de ampla/negros/PcD e observação.
- **Critério único de ordem**: sempre a classificação geral oficial (maior nota para menor nota), com os desempates já presentes na tabela. Não há critérios alternativos na configuração.
- **Sem reserva feminina**: não há percentual de mulheres, marcação manual de candidatas, subcota feminina, indicadores ou relatórios relacionados.
- **Resultados**: histórico por turma, lista nominal com `posição/total` da modalidade efetiva e com a situação racial/modalidade, não convocados, desistentes, contagem por modalidade, saldo acumulado, duplicidades, auditoria individual e comparação de cenários. Um negro aprovado na ampla continua identificado como negro, mas não consome vaga reservada (itens 74 e 144).
- **Flexibilidade por turma (a partir da T2)**: cada turma pode manter a distribuição percentual atual (Opção A) ou informar apenas o total de convocados (Opção B), repartido pelos percentuais com arredondamento comercial. A última turma pode completar os saldos reais de AD/NEG/PCD. É uma **hipótese de simulação**, não regra oficial do edital; sem configuração individual, o resultado é idêntico ao comportamento anterior.
- **Convocação extra**: a seção **Nova convocação — Cadastro de Reserva** acrescenta `CR-1` sem reprocessar T1/T2/T3, reutilizando os percentuais configurados no cenário, sem percentuais independentes, e apenas candidatos ainda não convocados. As opções por turma não afetam a CR-1.
- **Cenários**: salvar, abrir, duplicar, excluir e comparar no `localStorage` do navegador, sem envio a servidor.

## 2. Como usar

1. Abra `index.html`.
2. Na barra **Modo**, clique em **Simulação**. Para voltar às tabelas originais, clique em **Dados oficiais**.
3. Escolha a cidade. Cada cidade tem seus próprios dados oficiais e vagas do edital.
4. Em **Configuração**:
   - escolha **Modo A** ou **Modo B**;
   - informe a **quantidade de turmas simuladas**;
   - no **Modo B**, informe o **total de vagas do concurso** (`0` mantém o modo legado pela ampla); no **Modo A**, informe a **quantidade de convocados da ampla** — campo explicitamente da ampla, não do total;
   - ajuste os percentuais padrão **75% ampla / 20% negros / 5% PcD**, se desejar;
   - em **Distribuição por turma — a partir da T2**, escolha, para cada turma, **Opção A** (percentual atual), **Opção B** (informar só o total de convocados) ou marcar **Última turma — completar vagas restantes**. O campo de total aparece somente na Opção B;
   - confira o **Plano calculado** e a prévia por turma antes de gerar.
5. Clique em **Gerar simulação**. As convocações anteriores do cenário são recalculadas com a configuração atual.
6. Para acrescentar uma convocação de cadastro de reserva, use a seção **Nova convocação — Cadastro de Reserva**: informe AD, NEG e PCD, confira o total calculado e clique em **Adicionar CR-1**. As convocações imediatas não são recalculadas; **Remover CR-1** desfaz apenas essa convocação. Ao adicionar, a visão **Todas as turmas (acumulado)** é aberta por padrão; **Imediatas (sem CR)** e **CR-1** continuam disponíveis.
7. Em **Resultados por turma**, alterne entre o acumulado, **Imediatas (sem CR)** e cada turma; os filtros de modalidade e turma são reaplicados e apenas uma opção de visualização fica destacada. A coluna **Pos. modalidade** mostra `posição/total` da modalidade efetiva, sem substituir a classificação geral. A coluna **Situação** distingue `Ampla — negro aprovado pela ampla` de `Negro — vaga reservada`; o filtro **Negros** inclui ambos. Em **Saldos**, veja o controle por modalidade. Cada turma exibe planejado, ofertado, efetivo, cotas por modalidade e não convocados/não preenchidas quando houver diferença. Em **Auditoria**, busque nome, pedido ou classificação para ver classificação geral, posição na lista negra, modalidade efetiva e se a vaga reservada foi consumida, sem alterar as posições já salvas.
8. Em **Cenários**, selecione pelo menos dois cenários e compare. Use **Salvar**, **Novo**, **Duplicar**, **Abrir** e **Excluir** conforme necessário.

### 2.1 Como funciona o critério de convocação?

Esta seção descreve, em linguagem simples, a metodologia adotada nesta simulação. A proporção aproximada de **75% para ampla concorrência, 20% para candidatos negros e 5% para pessoas com deficiência (PcD)** é uma **premissa metodológica de projeção**, baseada na distribuição dos blocos publicados na T1 oficial de Fortaleza. Ela orienta os cálculos do simulador, mas **não é garantia de que a Administração adotará obrigatoriamente essa distribuição nas próximas convocações**. Se você alterar os percentuais na configuração, o simulador passa a usar os novos valores.

#### Proporção de referência por segmento

- **75% — Ampla concorrência (AD)**
- **20% — Candidatos negros (NEG)**
- **5% — Pessoas com deficiência (PCD)**

A T1 oficial serve como **referência histórica** dessa premissa. A proporção não deve ser confundida com a distribuição efetiva das vagas da T1: a convocação publicada é preservada conforme a vaga indicada para cada candidato, e o bloco de publicação não define, por si só, a modalidade efetiva.

Composição da T1 oficial por **bloco publicado**, conforme as tabelas oficiais carregadas no projeto:

| Bloco publicado | Quantidade | Percentual aproximado |
|---|---:|---:|
| AD | 283 | 75,47% |
| NEG | 75 | 20,00% |
| PCD | 17 | 4,53% |
| Total | 375 | 100% |

Esses números representam os blocos publicados na T1 oficial. Não devem ser interpretados automaticamente como quantidade de vagas efetivamente consumidas em cada modalidade: a modalidade efetiva depende da vaga ocupada por cada candidato. A tabela fundamenta a premissa metodológica aproximada de 75% / 20% / 5%, mas não comprova que a Administração repetirá essa distribuição nas próximas convocações.

#### Aplicação da proporção às turmas

A proporção de referência pode orientar a repartição planejada das turmas intermediárias e da T1 manual, conforme o modo de operação e a configuração escolhida. Quando a turma é destinada a completar os saldos restantes, prevalecem os quantitativos efetivamente disponíveis por modalidade. Nas turmas intermediárias e nos rateios com total informado, NEG e PCD são calculados com arredondamento comercial e a ampla absorve o resíduo, fechando exatamente o total planejado:

| Total da turma | Ampla | Negros | PCD |
|---:|---:|---:|---:|
| 40 | 30 | 8 | 2 |
| 75 | 56 | 15 | 4 |
| 100 | 75 | 20 | 5 |
| 150 | 112 | 30 | 8 |

Quando a **última turma** é configurada para completar vagas restantes, ou quando o cenário já parte de uma **T1 configurada no Modo B**, as turmas seguintes herdam os **saldos efetivos por modalidade** e podem não seguir a proporção de referência. As seções 2.2, 2.3 e 4 descrevem esses caminhos sem alterar esta premissa.

#### Segmento de pertencimento e modalidade efetiva

Existem duas análises distintas, que não devem ser confundidas:

1. **Composição por segmento de pertencimento dos candidatos** — identidade/elegibilidade declarada na classificação oficial.
2. **Quantidade de vagas efetivamente ocupadas em cada modalidade** — `AD`, `NEG` ou `PCD`, conforme a vaga realmente preenchida.

Um candidato negro com nota suficiente para ser convocado pela ampla **continua pertencendo ao segmento negro** na análise de composição. Ao ocupar uma vaga de ampla, porém:

- continua contabilizado como candidato negro no segmento de pertencimento;
- **não consome vaga reservada NEG**;
- sua vaga efetivamente ocupada é contabilizada como **AD**.

Assim, a quantidade de candidatos negros presentes em uma lista não pode ser lida como quantidade de vagas da reserva NEG. A reserva é debitada somente quando a modalidade efetiva da convocação é `NEG`. O mesmo princípio se aplica, no que couber, a candidatos PcD convocados pela ampla.

#### Como a classificação é considerada

1. Os candidatos são considerados conforme a classificação geral, da maior para a menor nota, respeitando os critérios de desempate.
2. A alocação observa a classificação, a elegibilidade e a modalidade efetiva da vaga.
3. Candidatos negros e PcD que alcançam classificação suficiente para a ampla são convocados pela ampla, sem consumir vagas reservadas.
4. As vagas reservadas são destinadas aos próximos candidatos elegíveis de cada modalidade.
5. Quando não existem candidatos suficientes em uma modalidade, o sistema aplica as regras de remanejamento já existentes e informa eventuais vagas não preenchidas.

#### Percentuais e arredondamentos

- Os percentuais efetivamente utilizados vêm da configuração atual do cenário; 75% / 20% / 5% é a premissa de referência.
- Nas distribuições proporcionais do Modo B, nos rateios entre turmas e na CR-1, NEG e PCD são calculados com arredondamento comercial. No Modo A, NEG e PCD partem dos respectivos saldos reais após a T1 oficial.
- No Modo B livre e na CR-1, a ampla recebe o quantitativo residual, garantindo que a soma das modalidades corresponda ao total de vagas. No Modo B legado, a ampla informada serve de referência para calcular NEG e PCD. No Modo A, a ampla respeita o saldo disponível após a T1 oficial.
- Quando a última turma completa saldos ou quando há T1 configurada no Modo B, prevalecem os saldos efetivos por modalidade, sem reaplicar automaticamente a proporção de referência.
- A convocação extra CR-1 reutiliza os percentuais configurados no cenário e não possui percentuais independentes, sem alterar T1, T2 ou T3.

#### Participação feminina

O modelo não estabelece uma quarta reserva percentual independente. Essa é uma **premissa metodológica desta simulação**, não uma afirmação de regra legal universal.

Os dados oficiais utilizados não permitem comprovar quantitativamente a participação feminina, e o simulador não infere essa informação pelo nome dos candidatos. As candidatas continuam participando normalmente da classificação e dos segmentos de concorrência (`AD`, `NEG` ou `PCD`) aos quais pertencem. Trata-se de limitação dos dados e de premissa metodológica, não de uma regra legal universal.

#### Modo A e Modo B

- **Modo A:** mantém a alocação histórica por turma.
- **Modo B:** realiza a alocação global e divide os candidatos entre as turmas, preservando a continuidade da classificação.

As seções 2.2 e 2.3 detalham esses modos, incluindo T1 oficial e T1 manual. A premissa percentual não altera nenhuma dessas regras.

A mesma explicação está disponível na aba **Critério de convocação** do simulador, acessível pelo menu superior ou pelo botão **Entender o critério** na configuração.

### 2.2 Modo A

A T1 oficial é copiada integralmente: pedido, nome, nota, classificação geral, bloco publicado e, sobretudo, a modalidade efetiva indicada na coluna `VAGA` (`AD`, `NEG` ou `PCD`). Nenhum candidato da T1 é recalculado ou realocado. Ela aparece no histórico como **T1 oficial**, separada das turmas simuladas.

A contagem de turmas é **adicional à T1**:

| Turmas simuladas | Resultado |
|---|---|
| 1 | T2 recebe integralmente o plano calculado. |
| 2 | T2 recebe a primeira parte; T3 completa o saldo de cada modalidade. |
| 3 | T2 e T3 recebem partes; T4 completa o saldo de cada modalidade. |
| 4 | T2, T3 e T4 recebem partes; T5 completa o saldo de cada modalidade. |

O padrão da quantidade de ampla no Modo A é o saldo de vagas de ampla após a T1 oficial. Nesse modo, **negros e PcD não são derivados da ampla**: cada modalidade usa seu próprio saldo real. Os percentuais repartem as turmas intermediárias; a última completa os saldos. Em Fortaleza, com `199/87/19` restantes e duas turmas, T2 fica com `114/30/8` (152) e T3 com `85/57/11` (153), fechando as 680 vagas.

### 2.3 Modo B

A simulação começa na **T1 simulada** pela classificação geral. A T1 oficial publicada **não** é considerada preenchida: nenhum candidato é marcado como já convocado e nenhuma posição publicada dela é reutilizada. O limite da geração é o **total de vagas do concurso** informado, repartido pelos percentuais configurados; as vagas oficiais do edital não limitam este modo.

Exemplos com os percentuais padrão 75% / 20% / 5%:

| Total informado | Ampla | Negros | PcD | Soma |
|---:|---:|---:|---:|---:|
| 100 | 75 | 20 | 5 | 100 |
| 300 | 225 | 60 | 15 | 300 |
| 680 | 510 | 136 | 34 | 680 |
| 1.000 | 750 | 200 | 50 | 1.000 |

Com `totalVagas = 680` e 75/20/5, o modo B reproduz as vagas publicadas (`510/136/34`) a partir da classificação geral. Com `totalVagas = 0`, o campo legado **Convocados da AMPLA (legado)** volta a definir o plano, preservando cenários salvos.

### 2.4 Distribuição individual por turma (a partir da T2)

A seção **Distribuição por turma** lista somente as turmas configuráveis: no Modo A, de T2 até T(1 + quantidade simulada); no Modo B, de T2 até T(quantidade simulada), porque a T1 simulada permanece com a regra global. A lista cresce automaticamente com a quantidade de turmas e serve para T4, T5, T6 etc. — não é limitada a T3.

- **Opção A — manter percentual atual**: usa exatamente o mesmo caminho de antes para aquela turma. No Modo A, cada turma é executada separadamente com `jaAlocados` acumulado; no Modo B, a alocação global permanece única e `dividirTurmas()` reparte a lista já alocada.
- **Opção B — total de convocados**: você informa só o total da turma; AD/NEG/PCD são repartidos por `distribuirSegmentos(total, percentuais, 'comercial')`, com NEG e PCD por arredondamento comercial e AD como resíduo. O total é limitado aos saldos disponíveis; a diferença entre planejado, ofertado e efetivo é informada. **O valor informado é o objetivo daquela turma: a quantidade não é transferida para outra turma.** Quando não há candidato elegível na modalidade prevista, o remanejamento usa uma vaga da própria turma; se faltarem candidatos, o efetivo fica abaixo do planejado com justificativa. O total informado deve ser maior que zero — `0` é recusado com aviso no campo e impede a geração.
- **Última turma — completar vagas restantes**: a turma final herda o `pendente` real de cada modalidade e recebe o que sobrou, sem ultrapassar saldos. Se marcada em outra posição, a opção é ignorada, o checkbox é sinalizado como ignorado e um aviso é exibido. A última turma continua respeitando classificação, desempate, elegibilidade, remanejamento, já convocados e desistentes. No caminho legado (sem sua escolha), o histórico mostra **Encerramento automático (caminho legado)**; quando você marca a opção, mostra **Última turma (saldos restantes)**.
- **Exibição**: a prévia usa o próprio `planejarTurmas()` do motor. Após gerar — e também depois de recarregar a página e abrir o cenário — o histórico mostra a forma usada, o planejado, o ofertado (quando diferente), as cotas por modalidade, o efetivo, os não convocados, as vagas não preenchidas e os **avisos da turma** (planejado × ofertado/efetivo, remanejamento, saldos e opção ignorada). Avisos antigos desaparecem quando uma nova geração substitui os resultados.

Sem qualquer configuração individual ativa, `planejarTurmas()` chama diretamente `distribuirTurmasPorSaldo()` (Modo A) ou `distribuirTurmasPorModalidade()` (Modo B). Cenários antigos, inclusive os já publicados, continuam com resultados idênticos. Trocar cidade ou modo recria a configuração padrão e apaga os ajustes por turma; se houver ajustes ou convocações, a troca pede confirmação. Cancelar preserva integralmente a configuração e os resultados atuais. Nada é transportado automaticamente entre cidades ou modos.

**Importante:** essas opções são hipóteses de estudo, não uma regra do edital. Não alteram T1, CR-1, classificação, desempate, elegibilidade, remanejamento, já convocados nem desistentes. Não há unificação entre Modo A e Modo B.

### 2.5 Nova convocação — Cadastro de Reserva (CR-1)

A CR-1 é uma convocação **adicional**, identificada separadamente de T1/T2/T3. O usuário informa as vagas solicitadas em `AD`, `NEG` e `PCD`; o total é a soma dos três campos. A distribuição efetiva é recalculada com `distribuirSegmentos(total, percentuais, 'comercial')`, usando **os percentuais configurados no cenário** — a CR não possui percentuais independentes. Se os números digitados divergirem da distribuição exigida, eles são ajustados e o aviso aparece no resumo.

A seleção parte da classificação completa, mas descarta todos os pedidos já convocados nas vagas imediatas (inclusive a T1 oficial no Modo A) e os desistentes. Vale a mesma ordem `AD → NEG → PCD` e a mesma elegibilidade das turmas anteriores; um negro ou PcD aprovado pela ampla continua na ampla e não consome reserva. Se faltarem candidatos elegíveis em uma modalidade, o saldo não preenchido é informado por modalidade e a vaga só reverte para a ampla pela regra já existente dos itens 71/76.

A CR não altera as convocações imediatas: rótulos, pedidos, modalidades, posições e justificativas de T1/T2/T3 permanecem exatamente como foram gerados. Em **Resultados**, há uma seção própria com pedido, nome, classificação geral, modalidade, submodalidade, posição na modalidade e turma `CR-1`, além do resumo de solicitadas, convocadas, preenchidas, não preenchidas, total, justificativas e remanejamentos. O botão **Imediatas (sem CR)** permite consultar T1/T2/T3 isoladamente. A CR também não reduz o saldo oficial exibido em **Saldos**.

## 3. Configuração

| Campo | Padrão | Efeito |
|---|---|---|
| `modo` | `B` | `A` mantém a T1 oficial; `B` simula desde a primeira turma. |
| `cidade` | cidade aberta | Seleciona os dados oficiais e as vagas do edital. |
| `quantidadeTurmas` | `1` | Quantidade de turmas simuladas, de 1 a 99. No Modo A são adicionais à T1. |
| `totalVagas` | `0` (modo legado) | No **Modo B**, total hipotético do concurso que limita a geração; `0` mantém o modo legado pela ampla. Ignorado no Modo A. |
| `quantidadeAmpla` | saldo/vagas de ampla | Quantidade informada **somente de convocados da ampla**; no Modo B com `totalVagas > 0` é ignorada; no Modo A limita apenas a ampla, sem alterar negros/PcD. |
| `percentuais.ampla` | `75` | No Modo B, parte do total informado; no legado, base das reservas; no Modo A, proporção das turmas intermediárias. Deve ser maior que zero. |
| `percentuais.negros` | `20` | Reserva do item 72. |
| `percentuais.pcd` | `5` | Reserva do item 61. |
| `observacao` | vazio | Texto livre guardado no cenário. |
| `turmas[n].forma` | `percentual` | Por turma configurável (`n` ≥ 2): `percentual` (Opção A) ou `total` (Opção B). Somente `total` com `total > 0` ativa a ramificação individual. |
| `turmas[n].total` | `0` | Total de convocados da turma na Opção B; ignorado na Opção A. |
| `turmas[n].finalizar` | `false` | Faz a turma completar os saldos reais; só é aplicado na última turma. |
| `cadastroReserva` | `0/0/0` | Campos `AD/NEG/PCD` da CR-1, guardados no cenário e **fora** de `config`; não criam percentuais próprios. |

Os três percentuais devem somar 100%. No Modo A e no modo legado, a interface mostra o limite de ampla disponível e avisa quando há limitação pelas vagas restantes. No Modo B livre, o limite é o total informado; a prévia registra o arredondamento comercial e a soma exata das modalidades.

### 3.1 O que foi removido

Não existem mais: reserva feminina, percentual de mulheres, marcação manual de candidatas, critérios alternativos de classificação, método de turmas, tamanhos/pesos personalizados, vagas manuais por segmento, prioridade por dupla elegibilidade e indicadores de subcotas femininas. A ordem é sempre a oficial; a distribuição respeita os saldos reais e os percentuais configurados.

## 4. Regras e fórmulas

Referência: **Edital nº 01/2024 — SEAS/SPS, DOE 27/03/2024**, itens 5, 12, 61, 70, 71, 72, 72.1, 73, 74, 76, 144 e 155.

### 4.1 Vagas por modalidade

**Modo B livre (`totalVagas > 0`)** — a quantidade digitada é o **total do concurso** e os percentuais repartem esse total:

```
NEG = arredondamentoComercial(total × %negros / 100)
PCD = arredondamentoComercial(total × %pcd   / 100)
AD  = total − NEG − PCD        (a ampla absorve o resíduo)
```

`arredondamentoComercial(x) = floor(x + 0,5 + 1e-12)`.

A soma das modalidades é sempre exatamente o total informado: nenhum arredondamento cria ou remove vaga. As vagas oficiais do edital **não** limitam a geração neste modo. Com 75%/20%/5%: `100 → 75/20/5`, `300 → 225/60/15`, `680 → 510/136/34` e `1.000 → 750/200/50`. Com `300` e 80%/16%/4%, o resultado é `240/48/12`.

**Modo B legado (`totalVagas = 0`)** — preserva cenários salvos: a quantidade digitada é a ampla (`AMPLA`) e as reservas são derivadas dela:

```
NEG = arredondamentoComercial(AMPLA × %negros / %ampla)
PCD = arredondamentoComercial(AMPLA × %pcd   / %ampla)
AD  = AMPLA limitada às vagas de ampla disponíveis
```

Cada reserva é limitada ao saldo disponível da respectiva modalidade. Se houver limitação, um aviso é registrado. Nenhum arredondamento cria vaga extra: `NEG + PCD + AD` é sempre o total realmente planejado. Com os percentuais oficiais e `AMPLA = 510`, o resultado é `510 AD / 136 NEG / 34 PCD` (total 680); com `AMPLA = 107`, resulta `107 / 28 / 7` (total 142).

**Modo A** — o plano vem do saldo real de cada modalidade após a T1 oficial; negros e PcD **não** são derivados da ampla:

```
AD  = min(AMPLA informada, vagas.AD  − T1.AD)
NEG =            vagas.NEG − T1.NEG
PCD =            vagas.PCD − T1.PCD
```

Em Fortaleza: `199 / 87 / 19 = 305`. Se a ampla informada for menor que seu saldo, a diferença é avisada e não é ofertada; nenhuma modalidade ultrapassa suas vagas.

### 4.2 Distribuição entre turmas

**Modo B** — cada modalidade é repartida separadamente entre as turmas:

```
parte_i = distribuirProporcional(vagasModalidade, pesos iguais, "comercial")
última  = vagasModalidade − soma(das turmas intermediárias)
```

**Modo A** — as turmas intermediárias aplicam os percentuais configurados ao **total** da turma; a última não reaplica percentuais e recebe o saldo exato de cada modalidade:

```
parte_i            = floor(totalSaldo / quantidadeTurmas)        (i < última)
[AD,NEG,PCD]_i     = distribuirSegmentos(parte_i, percentuais)   (i < última)
[AD,NEG,PCD]_última = saldo − soma(das turmas intermediárias)
```

Se a cota de uma modalidade exceder seu saldo, ela é limitada e o excedente passa para a turma de fechamento, com aviso na auditoria. Com `199/87/19` e duas turmas: T2 `114/30/8 = 152` e T3 `85/57/11 = 153` — total 305, que somados à T1 oficial de 375 chegam às 680 vagas, sem saldo remanescente. A soma das cotas é sempre exatamente o saldo, sem vagas extras por arredondamento.

**Com configuração individual ativa** (`planejarTurmas()`):

```
Opção A (qualquer turma configurável) = caminho legado daquela turma
Opção B (turma n)                     = [AD,NEG,PCD]_n = distribuirSegmentos(total_n, percentuais, 'comercial')
                                        limitado ao saldo pendente por modalidade
finalizar (última turma)              = [AD,NEG,PCD] = pendente real de cada modalidade
```

No Modo A, as turmas Opção A executam `executarConvocacao()` com `jaAlocados` acumulado; a Opção B informa o total da turma antes da alocação; a última turma herda o saldo após as anteriores. No Modo B, `alocar()` continua **global e única** (`AD → NEG → PCD`), preservando a continuidade histórica; com ajuste individual ativo, `dividirTurmasRespeitandoPlanos()` reparte essa chamada única em blocos por modalidade, respeitando o limite de cada turma e sem deixar remanescentes ocuparem cotas normais das turmas anteriores.

No Modo B com ajuste individual, as turmas com quantitativo fixo são reservadas primeiro, com o rateio `75/20/5` por modalidade. As turmas percentuais recebem **a cota histórica calculada por `distribuirTurmasPorModalidade()` sobre a base completa**, limitada ao saldo realmente disponível — não um novo rateio sobre o que sobrou. A turma marcada como encerramento recebe o saldo real depois das anteriores, e a ampla continua absorvendo o resíduo de arredondamento. Assim, marcar só a última turma como encerramento não altera os números: com `680` e quatro turmas o plano é `171/171/169/169`, igual ao caminho legado. Com `T2 = 250`, `T3 = 150` e `T4` encerrando, o resultado é `T1 171 (128/34/9)`, `T2 250 (187/50/13)`, `T3 150 (112/30/8)` e `T4 109 (83/22/4)`, totalizando `680` sem duplicados.

O remanejamento preenche vagas da própria turma; o que sobrar da chamada global é avisado e não é convocado. Sem ajuste individual, `dividirTurmas()` continua exatamente como antes. A diferença entre planejado, ofertado e efetivo aparece em avisos persistidos na convocação. `temConfigTurmas()` ignora configurações órfãs de turmas removidas, para que elas não alterem o resultado.

### 4.3 Ordem e elegibilidade

- A ordenação usa `classGeral` (e `ordem` apenas como desempate técnico), preservando os desempates oficiais do item 155.
- `AD`: qualquer candidato elegível, inclusive negros e PcD.
- `NEG`: candidatos com `eNegro`.
- `PCD`: candidatos com `ePcD`.
- Um negro aprovado dentro das vagas de ampla não consome a reserva de negros (itens 74 e 144); o mesmo princípio vale para PcD na ampla.
- Desistentes não são convocados.
- Um pedido já convocado em uma turma nunca aparece em outra.

A alocação segue sempre a classificação geral e acontece nesta ordem: primeiro as vagas de ampla (`AD`) são preenchidas pelos primeiros candidatos elegíveis, inclusive negros e PcD; depois as vagas de negros (`NEG`) são preenchidas pelos candidatos negros seguintes, e por fim as de PcD. Um pedido já alocado é removido do pool, de modo que nenhum candidato é contabilizado duas vezes.

**Continuidade entre turmas no Modo B** — apenas no Modo B a prioridade `AD → NEG → PCD` é aplicada **uma única vez** ao conjunto inteiro de vagas:

```
chamada única (1 turma)  = alocar(classificação, total configurado)
Modo B (T1 + T2)         = alocar(classificação, total configurado)
                           → dividirTurmas(lista já alocada, cotas por turma)
```

As turmas do Modo B apenas **repartem a lista já alocada**; não refazem a alocação com o corte da ampla reiniciado em cada turma. Com `totalVagas = 680` (510/136/34), a T1 e a T2 juntas têm exatamente os mesmos 680 pedidos, com as mesmas modalidades e posições, da chamada única (T1 `255/68/17`, T2 `255/68/17`). Sem ajuste individual, a regra histórica continua rateando cada modalidade proporcionalmente, com a última turma absorvendo o resto.

Com ajuste individual, `dividirTurmasRespeitandoPlanos()` mantém a continuidade histórica: percorre AD, NEG e PCD em blocos, na ordem da chamada global, e consome a cota de cada turma em sequência. Os remanescentes classificados pelos itens 71/76 são separados e preenchem a turma de encerramento (ou a última com capacidade), sem ocupar antes as cotas normais das turmas anteriores. No cenário sintético de 120 candidatos intercalados, com `T2 = 10` e `T3` encerrando, o resultado é `T1 34`, `T2 10` e `T3 56`, com os cinco remanescentes apenas na T3 e zero inversões de classificação dentro de cada modalidade.

**Modo A inalterado** — continua com o fluxo anterior, turma a turma: cada convocação recebe seu próprio plano e `executarConvocacao()` é chamado com `jaAlocados` acumulado. A alocação global **não** é aplicada ao Modo A. Essa distinção é intencional: a correção trata somente da continuidade entre T1/T2 simuladas no Modo B. Testes de regressão fixam o comportamento do Modo A, inclusive o cenário sintético em que a alocação global produziria 21 remanescentes (o fluxo anterior produz zero).

**Aproveitamento de negros na ampla** — identidade racial e modalidade efetiva são campos distintos:

| Situação do candidato negro | Modalidade efetiva | Consome reserva? | Situação exibida |
|---|---|---|---|
| Classificação suficiente para uma vaga da ampla | `AD` | Não | `Ampla — negro aprovado pela ampla` |
| Fora da ampla, dentro da reserva de negros | `NEG` | Sim | `Negro — vaga reservada` |
| Fora das duas classificações | — | Não | não convocado |

O candidato da primeira linha continua na relação de negros (inclusive no filtro **Negros** da lista de resultados), mas sua vaga é debitada da ampla; a reserva de negros só é debitada na segunda linha. Exemplo com `totalVagas = 20` (75/20/5 → `15 AD / 4 NEG / 1 PCD`): negros nas posições gerais 1 e 3 ocupam vagas da ampla; negros nas posições 16 a 19 ocupam a reserva; um negro na posição 30 não é convocado. O saldo final é `0/0/0` e o total de convocados é 20.

### 4.4 Reversão de reservas não preenchidas

Se uma reserva não for preenchida por falta de candidatos elegíveis, a vaga reverte para a ampla, respeitando o limite da ampla e a classificação geral (itens 71 e 76). A justificativa do candidato registra `REMANESCENTE`.

### 4.5 Modalidade efetiva da T1 oficial

A T1 publicada informa o bloco de publicação e a coluna `VAGA`. Quando um candidato do bloco de negros aparece em vaga de ampla, prevalece a **vaga efetiva** (`AD`), conforme item 74; a justificativa explica a divergência. A T1 não é recalculada.

Em Fortaleza, a T1 oficial tem 375 nomes: 62 candidatos negros ocupam vaga de ampla e 49 ocupam vaga reservada. Portanto o saldo de negros após a T1 é `136 − 49 = 87` — os 62 negros da ampla **não** são descontados da reserva. As turmas seguintes usam a classificação geral e não repetem os pedidos já convocados; com duas turmas adicionais, o saldo final das três modalidades é zero.

### 4.6 Controle acumulado

Para cada modalidade:

```
saldo = total previsto no edital
        − convocados na T1 (quando o modo A a inclui)
        − convocados nas turmas simuladas
```

`disponíveis` conta candidatos não convocados e não desistentes que possuem aquele atributo de elegibilidade. O controle é atualizado a cada turma e exibido em **Saldos** e no resumo de **Resultados**. Somente a modalidade efetiva da convocação entra no desconto: um negro convocado pela ampla reduz o saldo de `AD`, nunca o de `NEG`. Nos dois modos, o campo `consumiuVagaReservada` do registro alocado registra essa distinção.

### 4.7 Auditoria

Cada alocado recebe uma justificativa com classificação geral, modalidade, intervalo da vaga e item do edital aplicável. Cada não alocado recebe motivo objetivo: desistência, já convocado ou não alcance de vaga na turma. A busca por candidato mostra o que aconteceu com ele em cada convocação do cenário e, para candidatos negros, exibe:

- classificação geral;
- posição na modalidade negra (`posicaoNegraTexto`, por exemplo `3/189`), calculada pela ordem da lista de negros;
- modalidade efetiva de convocação (`AD` ou `NEG`);
- situação (`Ampla — negro aprovado pela ampla` ou `Negro — vaga reservada`);
- se consumiu vaga reservada (`consumiuVagaReservada`).

A posição na lista negra não substitui a posição na modalidade efetiva: ambas são exibidas, pois um mesmo candidato pode ser o 1º negro da classificação e ocupar a 10ª vaga da ampla.

### 4.8 Posição por modalidade

Cada convocado recebe `posição/total` da sua modalidade (`AD`, `NEG` ou `PCD`), exibido na coluna **Pos. modalidade** de **Resultados por turma**, na auditoria e nas listas pertinentes. A posição vem do índice de vaga registrado pelo motor e é acumulada entre convocações do mesmo cenário — nunca da classificação geral, que continua exibida à parte.

- **Modo A**: fluxo turma a turma preservado; a T1 oficial mantém o texto publicado (por exemplo `13/510`) e as turmas simuladas continuam a numeração (`312/510`). O denominador é o total do edital por modalidade; reservas revertidas para a ampla ampliam o denominador da ampla.
- **Modo B**: a numeração começa em `1` na T1 simulada e termina no total configurado (por exemplo `1/240` a `240/240` com `300` vagas e 80%/16%/4%). O denominador vem da distribuição configurada; nenhuma posição publicada da T1 oficial é reutilizada. Com duas turmas, a T2 continua a numeração da T1 por modalidade (Fortaleza: ampla `256/510`, negra `69/136`, PcD `18/34`), exatamente como na chamada única.

Para candidatos negros há ainda a posição dentro da lista de negros (`posicaoNegraTexto`), ordenada pela classificação geral e com denominador igual ao total de candidatos negros do cadastro. Ela é informação de identidade, não de vaga: um negro aprovado pela ampla mantém a posição da ampla `1/510` e a posição negra `1/189`, sem aparecer como ocupante de vaga reservada.

### 4.9 Convocação CR-1

```
totalCR          = AD + NEG + PCD informados na seção da CR
[AD,NEG,PCD]_CR  = distribuirSegmentos(totalCR, percentuais da configuração, 'comercial')
pool             = classificação geral − já convocados − desistentes
convocados_CR    = alocar(pool, planoCR)   // mesma ordem e elegibilidade das imediatas
```

O `tamanho` da CR é o total informado; a soma das cotas é exata. A posição por modalidade na CR continua a numeração das convocações anteriores e o denominador passa a incluir as vagas da CR (por exemplo, ampla `8/11` depois de sete vagas imediatas mais quatro da CR). Os textos de T1/T2/T3 são preservados — inclusive o denominador anterior — porque a CR nunca reescreve convocações imediatas.

`controleAcumulado()` e `vagasRestantes()` excluem a CR do saldo oficial; `resumoCenario()` mantém os convocados da CR no total nominal, mas não soma suas vagas ao total de vagas do edital na comparação. A remoção da CR (`removerConvocacaoCR`) atua somente nas convocações com `tipo === 'CR'`. A CR usa exclusivamente `cfg.percentuais` e os pedidos já convocados: `config.turmas` não interfere em T1/T2/T3, nos saldos imediatos, no total da CR nem na elegibilidade. Adicionar ou remover CR-1 não altera nenhuma convocação existente.

## 5. Persistência e cenários

- `SEAS_SIM_CENARIOS_V1`: array de cenários compactos (sem candidatos duplicados nas turmas).
- `SEAS_SIM_ATIVO_V1`: id do cenário ativo.
- Cenários antigos da versão anterior são reiniciados ao serem carregados, para não misturar regras removidas.
- `serializarCenario`, `desserializarCenario`, `clonarCenario`, `reidratarCenario`, `removerUltimaConvocacao` e `compararCenarios` formam a API de persistência e comparação do motor.
- Nada é enviado a servidores; o GoatCounter existente continua apenas no site original.

## 6. Arquitetura

```
index.html                    dados oficiais e integração da aba (somente leitura)
├── simulacao/dados-oficiais.js   parser UMD/Node das tabelas oficiais
├── simulacao/engine.js           motor puro: plano, alocação, turmas, cenários
├── simulacao/ui.js               estado, persistência, renderização e eventos
└── simulacao/simulacao.css       estilos escopados ao modo simulação

test/dados-oficiais.test.js   parser e leitura de DOM
test/engine.test.js           regras do motor e ausência das opções removidas
test/integridade.test.js      paridade com os dados oficiais e T1 preservada
test/continuidade.test.js     igualdade no Modo B, regressão do Modo A e dados oficiais
test/turmas-flexiveis.test.js 17 cenários de flexibilidade por turma e auditoria comparativa
```

O motor não toca o DOM. No navegador, os módulos são expostos em `window.SimuladorSEAS.Engine` e `window.SimuladorSEAS.DadosOficiais`; no Node, são carregados por `require()`. API principal do motor: `normalizarConfig`, `validarConfig`, `normalizarTurmas`, `temConfigTurmas`, `planejarTurmas`, `avisoConvocacaoTurma`, `origemTurma`, `calcularVagasPorModalidade`, `calcularPlanoPorSaldo`, `distribuirTurmasPorModalidade`, `distribuirTurmasPorSaldo`, `executarConvocacao`, `criarConvocacaoT1`, `gerarSimulacao`, `segmentoDaModalidade`, `consumiuVagaReservada`, `situacaoModalidade`, `posicoesNegras`, `textoPosicaoNegra`, `posicoesPorSegmento`, `totaisVagasPorModalidade`, `aplicarPosicoesPorSegmento`, `textoPosicaoSegmento`, `controleAcumulado`, `vagasRestantes`, `agregarAlocados`, `compararCenarios` e as funções de cenário.

## 7. Auditoria Graphify

Foi usada a instalação já existente (`graphifyy` 0.9.42, via `py -m graphify`); nada foi reinstalado ou reconfigurado. O CLI avisa que a skill local é 0.9.111, mais nova que o pacote; a extração é AST/local e não exige chave de API.

- **Antes da correção de continuidade**: 185 nós, 481 arestas brutas e 12 comunidades.
- **Depois da alteração**: 221 nós, 537 arestas brutas, 520 arestas após o build e 9 comunidades. O grafo foi atualizado com `py -m graphify update . --no-cluster --force` e `py -m graphify cluster-only .`; os dois fluxos de `gerarSimulacao()`, `alocar()`, `dividirTurmas()`, `executarConvocacao()`, as funções de sequência por modalidade, a coluna **Situação** e os novos testes (`test/continuidade.test.js`) estão representados. `graphify-out/` continua ignorado pelo Git.
- **`diagnose multigraph --json`**: 0 arestas duplicadas exatas, 0 laços, 0 colapsos de mesma extremidade e 0 extremidades ausentes.
- **`affected` e `query`**: `affected("gerarSimulacao", depth=2)` alcança `alocar()`, `aplicarPosicoesPorSegmento()`, `calcularPlanoPorSaldo()`, `calcularVagasPorModalidade()`, `distribuirTurmasPorModalidade()`, `distribuirTurmasPorSaldo()`, `executarConvocacao()` e `dividirTurmas()`, evidenciando os fluxos separados do Modo A e do Modo B; `affected("test/continuidade.test.js")` alcança `simulacao/engine.js` e `simulacao/dados-oficiais.js`. As consultas anteriores sobre o aproveitamento de negros na ampla continuam alcançando `renderConvocados()`, `renderSaldosSecao()`, `renderAuditoriaSecao()`, `renderCandidatoAuditoria()`, `situacaoTexto()`, `posicaoNegraTexto()` e as seções 4.3/4.5/4.7/4.8 do README.
- Nenhuma referência às regras removidas aparece no código-fonte; o teste específico falha se elas retornarem.

## 8. Testes

```powershell
node --check simulacao/engine.js
node --check simulacao/ui.js
node --check test/engine.test.js
node --check test/continuidade.test.js
node --check test/turmas-flexiveis.test.js
node --test
```

Resultado verificado: **107 testes, 107 aprovados, 0 falhas** (67 anteriores, incluindo CR-1 e interface, 31 de flexibilidade por turma e 9 de encerramento/cotas históricas/continuidade). `npm.cmd test` executa o mesmo comando; `node --test test` falha no Node 24 desta máquina.

A auditoria comparativa fixa hashes SHA-256 dos cenários anteriores: Modo A oficial (`b8fcbbdf…`), Modo B livre (`37e7737d…`), Modo B legado (`c190ea08…`) e CR-1 (`9115a91f…`). Com todas as turmas no modo atual, posições, quantidades, ordem, modalidades e rótulos permanecem idênticos; os quatro hashes são reproduzidos pelos testes.

Cobertura: distribuição 510/136/34 e 107/28/7, arredondamento comercial, soma exata, percentuais configuráveis e soma 100%, limites por modalidade, Modo B livre com 100/300/680/1.000 vagas (75/20/5), arredondamento de 307 e 300 com 80/16/4, T1 simulada sem T1 oficial nem duplicados, posições acumuladas por modalidade com denominadores alterados, campo `totalVagas` sem efeito no Modo A (T1 preservada, saldo zero e sem colisões), **negro dentro da ampla / negro na reserva / negro fora das duas classificações nos dois modos**, **62 negras na ampla e 49 na reserva na T1 oficial de Fortaleza**, **posição na lista negra e distinção entre identidade racial e modalidade efetiva**, **igualdade exata entre chamada única e T1+T2 (pedidos, nomes, classificação, modalidade, nota e posição) com dados sintéticos, em Fortaleza e nas três cidades, incluindo os 30 nomes que antes desapareciam, continuidade das posições na T2 e saldos zerados**, **regressão do Modo A contra o comportamento do HEAD (hash golden do cenário sintético, zero remanescentes) e preservação das vagas/T1 oficiais das três cidades**, repartição proporcional no Modo B, rateio por percentual nas intermediárias do Modo A, última turma com saldo exato, itens 61/71/72/72.1/74/76/144/155, desistentes, ausência de duplicados, Modo A com T1 preservada e fechamento de 199/87/19 (T2 114/30/8 + T3 85/57/11 = 680), Modo A com 1 a 4 turmas adicionais nas três cidades, saldos acumulados zerados, serialização/clonagem/comparação, motivos de auditoria, integridade dos textos/tabelas oficiais e ausência total da reserva feminina e das opções antigas.

Os 40 cenários do arquivo `test/turmas-flexiveis.test.js` cobrem: auditoria dos quatro hashes anteriores, compatibilidade de cenários antigos e reload, Opção A nos dois modos, Opção B com arredondamento comercial nos dois modos, total acima do saldo, total em turma posterior, limite por modalidade, última turma com saldos reais e não preenchidas, `finalizar` fora da última posição, já convocados/desistentes, T4/T5/T6, separação dos modos, CR-1 adicional e preservada, controles da interface (checkbox, prévia e resumo), T1 oficial com T2 fixa e T3 encerramento nos dois modos, cotas exatas por modalidade no cenário 680/250/150/encerramento, encerramento sem totais fixos idêntico ao legado, saldos diferentes por modalidade, falta de elegíveis e remanejamento dos itens 71/76, remanescentes sem consumo antecipado de cotas, zero inversões, zero duplicidades e avisos de insuficiência.

A integridade byte a byte do conteúdo oficial também foi conferida: desconsideradas as inclusões da aba Simulação no `index.html`, o conteúdo oficial permanece idêntico ao da versão anterior ao módulo. `verify-official.js` confirma `igual: true` e as 48 tabelas oficiais.

## 9. Limitações

- Os dados oficiais não contêm sexo/gênero; por isso a reserva feminina foi removida em vez de estimada.
- No Modo A o fechamento integral depende de existirem candidatos elegíveis suficientes em cada modalidade; se faltarem, a reversão dos itens 71/76 registra o remanescente em vez de inventar vagas. Nos dados oficiais das três cidades há folga suficiente e o saldo final é zero.
- No navegador de teste com arquivo `file://`, o `localStorage` pode ser descartado em recarga; a serialização e a persistência dentro da sessão foram validadas, e os testes cobrem o ciclo completo no Node.
- Graphify opera em modo AST/local, sem rótulos semânticos de comunidades e com aviso de versão mais antiga que a skill.
- A distribuição individual por turma é hipótese de simulação, não regra oficial. Ela não cria vagas além dos saldos nem além do total global: se o total informado não couber ou faltarem candidatos elegíveis, o efetivo pode ficar menor e a diferença é avisada (planejado, ofertado, efetivo e não preenchidas). O remanejamento da ampla ocorre dentro do quantitativo da própria turma; nenhuma turma recebe convocados além do planejado.
- A opção **Última turma — completar vagas restantes** só vale para a última turma gerada. Trocar cidade ou modo apaga os ajustes por turma, mas agora pede confirmação quando há ajustes ou convocações; cancelar preserva tudo. Apenas os resultados gerados novamente refletem a configuração atual.
- O módulo não altera nem substitui atos oficiais, editais ou nomeações; é apenas uma ferramenta de estudo de cenários.
