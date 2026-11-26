# Simulador SEAS — simulação de convocações e turmas

Extensão estática do `index.html` do Simulador SEAS (Código 10 — Socioeducador). A aba **Simulação** lê as tabelas oficiais e cria cenários independentes; os dados oficiais, a T1 publicada, a T2 publicada e o cadastro de reserva permanecem intactos.

## 1. Visão geral

- **Fonte única**: `index.html` continua sendo a única fonte das listas oficiais. O parser `dados-oficiais.js` apenas lê o DOM; nada do conteúdo oficial é reescrito.
- **Dois modos independentes**:
  - **Modo A**: preserva a T1 oficial como turma separada, identifica os já convocados e simula apenas T2, T3, ... com os demais candidatos da classificação geral.
  - **Modo B**: simula desde a primeira turma, sem considerar a T1 oficial preenchida, usando apenas a classificação geral oficial.
- **Configuração enxuta**: modo, cidade, quantidade de turmas simuladas, quantidade de convocados da ampla, percentuais de ampla/negros/PcD e observação.
- **Critério único de ordem**: sempre a classificação geral oficial (maior nota para menor nota), com os desempates já presentes na tabela. Não há critérios alternativos na configuração.
- **Sem reserva feminina**: não há percentual de mulheres, marcação manual de candidatas, subcota feminina, indicadores ou relatórios relacionados.
- **Resultados**: histórico por turma, lista nominal, não convocados, desistentes, contagem por modalidade, saldo acumulado, duplicidades, auditoria individual e comparação de cenários.
- **Cenários**: salvar, abrir, duplicar, excluir e comparar no `localStorage` do navegador, sem envio a servidor.

## 2. Como usar

1. Abra `index.html`.
2. Na barra **Modo**, clique em **Simulação**. Para voltar às tabelas originais, clique em **Dados oficiais**.
3. Escolha a cidade. Cada cidade tem seus próprios dados oficiais e vagas do edital.
4. Em **Configuração**:
   - escolha **Modo A** ou **Modo B**;
   - informe a **quantidade de turmas simuladas**;
   - informe a **quantidade de convocados da ampla** — o campo é explicitamente da ampla, não do total;
   - ajuste os percentuais padrão **75% ampla / 20% negros / 5% PcD**, se desejar;
   - confira o **Plano calculado** antes de gerar.
5. Clique em **Gerar simulação**. As convocações anteriores do cenário são recalculadas com a configuração atual.
6. Em **Resultados por turma**, alterne entre o acumulado e cada turma. Em **Saldos**, veja o controle por modalidade. Em **Auditoria**, busque nome, pedido ou classificação para saber por que o candidato foi ou não convocado.
7. Em **Cenários**, selecione pelo menos dois cenários e compare. Use **Salvar**, **Novo**, **Duplicar**, **Abrir** e **Excluir** conforme necessário.

### 2.1 Modo A

A T1 oficial é copiada integralmente: pedido, nome, nota, classificação geral, bloco publicado e, sobretudo, a modalidade efetiva indicada na coluna `VAGA` (`AD`, `NEG` ou `PCD`). Nenhum candidato da T1 é recalculado ou realocado. Ela aparece no histórico como **T1 oficial**, separada das turmas simuladas.

A contagem de turmas é **adicional à T1**:

| Turmas simuladas | Resultado |
|---|---|
| 1 | T2 recebe integralmente o plano calculado. |
| 2 | T2 recebe a primeira parte; T3 completa o saldo de cada modalidade. |
| 3 | T2 e T3 recebem partes; T4 completa o saldo de cada modalidade. |
| 4 | T2, T3 e T4 recebem partes; T5 completa o saldo de cada modalidade. |

O padrão da quantidade de ampla no Modo A é o saldo de vagas de ampla após a T1 oficial. Nesse modo, **negros e PcD não são derivados da ampla**: cada modalidade usa seu próprio saldo real. Os percentuais repartem as turmas intermediárias; a última completa os saldos. Em Fortaleza, com `199/87/19` restantes e duas turmas, T2 fica com `114/30/8` (152) e T3 com `85/57/11` (153), fechando as 680 vagas.

### 2.2 Modo B

A simulação começa na T1 simulada pela classificação geral. A T1 oficial publicada **não** é considerada preenchida. Com a configuração oficial (ampla igual às vagas de ampla do edital e percentuais 75/20/5), o modo B reproduz exatamente as vagas publicadas e inclui toda a T1+T2 oficial, acrescentando apenas os desistentes que voltam a concorrer na simulação.

## 3. Configuração

| Campo | Padrão | Efeito |
|---|---|---|
| `modo` | `B` | `A` mantém a T1 oficial; `B` simula desde a primeira turma. |
| `cidade` | cidade aberta | Seleciona os dados oficiais e as vagas do edital. |
| `quantidadeTurmas` | `1` | Quantidade de turmas simuladas, de 1 a 99. No Modo A são adicionais à T1. |
| `quantidadeAmpla` | saldo/vagas de ampla | Quantidade informada **somente de convocados da ampla**; no Modo A limita apenas a ampla, sem alterar negros/PcD. |
| `percentuais.ampla` | `75` | No Modo B, base das reservas; no Modo A, proporção das turmas intermediárias. Deve ser maior que zero. |
| `percentuais.negros` | `20` | Reserva do item 72. |
| `percentuais.pcd` | `5` | Reserva do item 61. |
| `observacao` | vazio | Texto livre guardado no cenário. |

Os três percentuais devem somar 100%. A interface mostra o limite de ampla disponível e um aviso quando qualquer valor é limitado pelas vagas restantes.

### 3.1 O que foi removido

Não existem mais: reserva feminina, percentual de mulheres, marcação manual de candidatas, critérios alternativos de classificação, método de turmas, tamanhos/pesos personalizados, vagas manuais por segmento, prioridade por dupla elegibilidade e indicadores de subcotas femininas. A ordem é sempre a oficial; a distribuição respeita os saldos reais e os percentuais configurados.

## 4. Regras e fórmulas

Referência: **Edital nº 01/2024 — SEAS/SPS, DOE 27/03/2024**, itens 5, 12, 61, 70, 71, 72, 72.1, 73, 74, 76, 144 e 155.

### 4.1 Vagas por modalidade

**Modo B** — a quantidade digitada é a ampla (`AMPLA`) e as reservas são derivadas dela:

```
NEG = arredondamentoComercial(AMPLA × %negros / %ampla)
PCD = arredondamentoComercial(AMPLA × %pcd   / %ampla)
AD  = AMPLA limitada às vagas de ampla disponíveis
```

`arredondamentoComercial(x) = floor(x + 0,5 + 1e-12)`.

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

### 4.3 Ordem e elegibilidade

- A ordenação usa `classGeral` (e `ordem` apenas como desempate técnico), preservando os desempates oficiais do item 155.
- `AD`: qualquer candidato elegível, inclusive negros e PcD.
- `NEG`: candidatos com `eNegro`.
- `PCD`: candidatos com `ePcD`.
- Um negro aprovado dentro das vagas de ampla não consome a reserva de negros (itens 74 e 144); o mesmo princípio vale para PcD na ampla.
- Desistentes não são convocados.
- Um pedido já convocado em uma turma nunca aparece em outra.

### 4.4 Reversão de reservas não preenchidas

Se uma reserva não for preenchida por falta de candidatos elegíveis, a vaga reverte para a ampla, respeitando o limite da ampla e a classificação geral (itens 71 e 76). A justificativa do candidato registra `REMANESCENTE`.

### 4.5 Modalidade efetiva da T1 oficial

A T1 publicada informa o bloco de publicação e a coluna `VAGA`. Quando um candidato do bloco de negros aparece em vaga de ampla, prevalece a **vaga efetiva** (`AD`), conforme item 74; a justificativa explica a divergência. A T1 não é recalculada.

### 4.6 Controle acumulado

Para cada modalidade:

```
saldo = total previsto no edital
        − convocados na T1 (quando o modo A a inclui)
        − convocados nas turmas simuladas
```

`disponíveis` conta candidatos não convocados e não desistentes que possuem aquele atributo de elegibilidade. O controle é atualizado a cada turma e exibido em **Saldos** e no resumo de **Resultados**.

### 4.7 Auditoria

Cada alocado recebe uma justificativa com classificação geral, modalidade, intervalo da vaga e item do edital aplicável. Cada não alocado recebe motivo objetivo: desistência, já convocado ou não alcance de vaga na turma. A busca por candidato mostra o que aconteceu com ele em cada convocação do cenário.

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
```

O motor não toca o DOM. No navegador, os módulos são expostos em `window.SimuladorSEAS.Engine` e `window.SimuladorSEAS.DadosOficiais`; no Node, são carregados por `require()`. API principal do motor: `normalizarConfig`, `validarConfig`, `calcularVagasPorModalidade`, `calcularPlanoPorSaldo`, `distribuirTurmasPorModalidade`, `distribuirTurmasPorSaldo`, `executarConvocacao`, `criarConvocacaoT1`, `gerarSimulacao`, `controleAcumulado`, `vagasRestantes`, `agregarAlocados`, `compararCenarios` e as funções de cenário.

## 7. Auditoria Graphify

Foi usada a instalação já existente (`graphifyy` 0.9.42, via `py -m graphify`); nada foi reinstalado ou reconfigurado. O CLI avisa que a skill local é 0.9.111, mais nova que o pacote; a extração é AST/local e não exige chave de API.

- **Antes desta correção**: 189 nós, 455 arestas brutas, 12 pontas pendentes e 443 arestas após o build.
- **Depois da correção**: 191 nós, 466 arestas brutas, 12 pontas pendentes e 454 arestas após o build. O grafo foi reconstruído com `update . --no-cluster --force`; `engine.js`, `ui.js`, os testes e o README estão representados.
- **`diagnose multigraph`**: 0 arestas duplicadas, 0 laços, 0 colapsos de mesma extremidade; as 12 pontas pendentes são referências AST externas ao recorte local.
- **`affected` e `query`**: `calcularPlanoPorSaldo()` e `distribuirTurmasPorSaldo()` são chamados por `gerarSimulacao()`, que segue para `executarConvocacao()`/`dividirTurmas()` e para `renderResultadosSecao()`/`renderSaldosSecao()`/`renderAuditoriaSecao()`; o caminho do Modo B (`calcularVagasPorModalidade()`/`distribuirTurmasPorModalidade()`) permanece separado. A consulta também alcança `configPadrao()`, `trocarModo()` e a seção de fórmulas do README.
- Nenhuma referência às regras removidas aparece no código-fonte; o teste específico falha se elas retornarem.

## 8. Testes

```powershell
node --check simulacao/engine.js
node --check simulacao/ui.js
node --check test/engine.test.js
node --test
```

Resultado verificado: **36 testes, 36 aprovados, 0 falhas**. `npm.cmd test` executa o mesmo comando; `node --test test` falha no Node 24 desta máquina.

Cobertura: distribuição 510/136/34 e 107/28/7, arredondamento comercial, soma exata, percentuais configuráveis e soma 100%, limites por modalidade, repartição proporcional no Modo B, rateio por percentual nas intermediárias do Modo A, última turma com saldo exato, itens 61/71/72/72.1/74/76/144/155, desistentes, ausência de duplicados, Modo A com T1 preservada e fechamento de 199/87/19 (T2 114/30/8 + T3 85/57/11 = 680), Modo A com 1 a 4 turmas adicionais nas três cidades, Modo B desde a primeira turma, saldos acumulados zerados, serialização/clonagem/comparação, motivos de auditoria, integridade dos textos/tabelas oficiais e ausência total da reserva feminina e das opções antigas.

A integridade byte a byte do conteúdo oficial também foi conferida: desconsideradas as inclusões da aba Simulação no `index.html`, o conteúdo oficial permanece idêntico ao da versão anterior ao módulo. `verify-official.js` confirma `igual: true` e as 48 tabelas oficiais.

## 9. Limitações

- Os dados oficiais não contêm sexo/gênero; por isso a reserva feminina foi removida em vez de estimada.
- No Modo A o fechamento integral depende de existirem candidatos elegíveis suficientes em cada modalidade; se faltarem, a reversão dos itens 71/76 registra o remanescente em vez de inventar vagas. Nos dados oficiais das três cidades há folga suficiente e o saldo final é zero.
- No navegador de teste com arquivo `file://`, o `localStorage` pode ser descartado em recarga; a serialização e a persistência dentro da sessão foram validadas, e os testes cobrem o ciclo completo no Node.
- Graphify opera em modo AST/local, sem rótulos semânticos de comunidades e com aviso de versão mais antiga que a skill.
- O módulo não altera nem substitui atos oficiais, editais ou nomeações; é apenas uma ferramenta de estudo de cenários.
