# Simulador SEAS — simulação de classificações, vagas, turmas e convocações

Extensão do site estático `index.html` do Simulador SEAS (Código 10 — Socioeducador). O módulo adiciona uma aba **Simulação** ao lado dos **Dados oficiais**, sem alterar classificações, tabelas, T1/T2 oficiais, cadastro de reserva nem qualquer funcionalidade existente.

## 1. Visão geral

- **Dados oficiais continuam intactos**: `index.html` é a única fonte das tabelas oficiais. O módulo apenas lê o DOM e cria estruturas independentes em memória/`localStorage`.
- **Dois modos de simulação**:
  - **Modo A**: preserva a T1 oficial como primeira convocação e simula apenas as convocações seguintes com os candidatos ainda não convocados.
  - **Modo B**: ignora a divisão T1/T2 e simula toda a alocação desde a classificação geral.
- **Configuração por cenário**: total de vagas, percentuais, arredondamento, vagas por segmento, base da reserva de mulheres, prioridade em dupla elegibilidade, critério de ordenação, quantidade/método/pesos das turmas e observações.
- **Resultados e auditoria**: plano de vagas, totais por modalidade/subcota, lista nominal, não convocados, desistentes, turmas, justificativa por candidato, trilha de auditoria e link para o CR oficial.
- **Cenários**: salvar, abrir, duplicar, excluir e comparar no navegador.

## 2. Como usar

1. Abra `index.html` no navegador.
2. Na nova barra **Modo**, clique em **Simulação**. Os painéis oficiais ficam ocultos enquanto o modo simulação está ativo; **Dados oficiais** restaura a visualização original.
3. Escolha a cidade (Fortaleza, Juazeiro do Norte ou Sobral) e o modo do cenário.
4. Em **Configuração**, ajuste vagas, percentuais, turmas e regras. O preview valida a soma dos percentuais e a soma das vagas por segmento.
5. Se usar reserva de mulheres, marque manualmente as candidatas em **Marcações** (busca por nome/pedido/classificação ou lote de pedidos).
6. Em **Convocações**:
   - Modo A: clique em **Criar convocação 1 (T1 oficial)**; depois execute as convocações seguintes. Os atalhos **Usar vagas restantes oficiais** e **Usar composição da T2 oficial** preenchem a configuração com valores derivados do edital.
   - Modo B: execute diretamente a primeira convocação.
7. Em **Resultados**, alterne entre o acumulado e cada convocação; use **Abrir CR oficial** para voltar ao cadastro de reserva original.
8. Em **Cenários**, compare simulações selecionadas. Em **Auditoria**, busque um candidato e veja sua ordem, modalidade efetiva e justificativa.

### 2.1 Modo A — detalhes

A convocação 1 é uma cópia fiel da T1 publicada: pedido, nome, nota, classificação geral, bloco publicado e, sobretudo, a **modalidade efetiva da coluna `VAGA`** (`AD`, `NEG` ou `PCD`). Nenhum candidato da T1 é realocado. As convocações seguintes usam:

- `jaAlocados`: todos os pedidos já convocados no cenário;
- `vagasRestantes(vagasOficiais, convocacoes)`: subtrai as.modalidades efetivas da T1 e as vagas dos planos simulados;
- configuração independente por convocação (cada execução registra sua própria cópia da configuração).

Para Fortaleza, após a T1 oficial restam `199 AD / 87 NEG / 19 PcD` (305 vagas).

### 2.2 Modo B — detalhes

A primeira convocação usa toda a configuração atual. Com os valores padrão do edital e 680 vagas, o modo B reproduz exatamente `510 AD / 136 NEG / 34 PcD` e contém toda a T1+T2 oficial, acrescentando apenas os 7 desistentes.

## 3. Configuração

| Campo | Padrão | Efeito |
|---|---|---|
| `vagasTotais` | vagas oficiais da cidade | Base da distribuição proporcional. |
| `percentuais.ampla` | `75` | Deve somar 100 com negros e PcD. |
| `percentuais.negros` | `20` | Reserva do item 72. |
| `percentuais.pcd` | `5` | Reserva do item 61. |
| `percentuais.mulheres` | `25` | Subcota dentro de cada segmento (item 12) ou do total (item 5). |
| `arredondamento` | `comercial` | `comercial`, `baixo`, `cima` ou `maiorResto`. |
| `baseReservaMulheres` | `segmento` | `segmento` aplica 25% em cada segmento; `total` rateia 25% do total com teto por segmento. |
| `prioridadeDupla` | `NEG` | Ordem de disputa quando um candidato é negro **e** PcD (`NEG` ou `PCD`). |
| `criterioClassificacao` | `oficial` | Ordem oficial é a recomendada; alternativas de simulação não substituem o item 155. |
| `quantidadeTurmas` | `4` | Aceito de 1 a 99 (inclui 2–20+); a interface usa `max=99`. |
| `metodoTurmas` | `proporcional` | `proporcional`, `igualitaria` ou `personalizada`. |
| `tamanhosTurmas` | vazio | Obrigatório no método personalizado; se a soma divergir, é reajustada proporcionalmente. |
| `pesosTurmas` | vazio | Pesos opcionais no método proporcional. |
| `equilibrarModalidades` | `true` | Distribui modalidades/subcotas entre turmas. |
| `excluirDesistentes` | `true` | Impede convocação de desistentes. |
| `vagasPorSegmento` | `null` | Substitui os percentuais por contagens manuais; a soma deve igualar `vagasTotais`. |

## 4. Regras e fórmulas do edital

Referência: **Edital nº 01/2024 — SEAS/SPS, DOE 27/03/2024**.

### 4.1 Distribuição entre segmentos

Com percentuais `A` (ampla), `N` (negros) e `P` (PcD), `A + N + P = 100`:

- **Comercial (padrão, item 72.1)**: `NEG = arredondamentoComercial(T × N/100)`, `PCD = arredondamentoComercial(T × P/100)`, `AD = T − NEG − PCD`.
- **Baixo/cima**: mesma lógica com `floor`/`ceil`; a ampla absorve o resíduo.
- **Maior resto**: `distribuirProporcional` reparte por maiores frações e garante soma exata.

Exemplo oficial: `T = 680`, `N = 20%`, `P = 5%` → `136`, `34`, `510 AD`.

### 4.2 Reserva de mulheres — item 12 (e opção do item 5)

- A reserva é uma **subcota dentro de AD, NEG e PcD**, nunca uma quarta modalidade.
- Padrão (`segmento`): para cada segmento com `S` vagas, `M = distribuirProporcional(S, [25, 75], arredondamento)[0]`. As demais `S − M` são vagas gerais daquele segmento.
- Alternativa (`total`): calcula 25% de `T` e rateia entre os segmentos com `distribuirComCap`, respeitando o teto de cada segmento.
- Fortaleza com 680 vagas gera **171** reservas para mulheres pela base por segmento (`128 + 34 + 9`), contra 170 de 25% de 680. A diferença é de arredondamento e fica registrada como aviso; a base `total` pode ser escolhida para adotar exatamente 170.
- Vagas de mulheres não preenchidas **revertem ao pool geral do próprio segmento**; não aumentam o total de vagas.
- Os dados oficiais não contêm sexo/gênero. Sem marcação manual, nenhuma subcota de mulher é preenchida e um aviso é emitido.

### 4.3 Elegibilidade, itens 73, 74 e 144

- `AD`: qualquer candidato elegível, inclusive negros e PcD.
- `NEG`: candidatos com `eNegro` (inclui `PcD e Negro` e `Negro ESPECIAL`).
- `PCD`: candidatos com `ePcD` (inclui `PcD e Negro`).
- Quando um negro entra em uma vaga de ampla, ele **não consome** a reserva de negros (itens 74 e 144). A modalidade efetiva consta em `alocados[].modalidade` e na justificativa.
- Em dupla elegibilidade, a prioridade configurável decide se a vaga é contabilizada em `NEG` ou `PCD` (padrão: `NEG`).

### 4.4 Reversão de vagas — itens 71 e 76

Após preencher as subcotas e os segmentos, se faltarem vagas para atingir `vagasTotais`, o motor completa a ampla com os candidatos restantes na ordem escolhida (`REMANESCENTE`) e registra aviso. É o comportamento de vagas de negro/PcD não ocupadas que retornam à ampla.

### 4.5 Ordem oficial — item 155

`ordenarCandidatos` com `criterioClassificacao = 'oficial'` usa `ordem` e `classGeral` já calculados na página oficial. Os critérios alternativos apenas reordenam a simulação e geram aviso de que não substituem os desempates oficiais.

### 4.6 Turmas

Tamanhos por `proporcional` (iguais ou com pesos), `igualitaria` (blocos sequenciais) ou `personalizada`. A divisão equilibra `modalidade|submodalidade` entre as turmas, ordena cada turma pela classificação geral e valida: nenhum pedido duplicado, nenhum perdido e soma exata de convocados. Turmas vazias são permitidas se houver mais turmas que convocados.

### 4.7 Convocações sucessivas e comparação

Cada execução recebe explicitamente os pedidos já alocados e produz plano, alocação, turmas e resumo próprios. O histórico mantém todas as convocações; `removerUltimaConvocacao` desfaz apenas a última. `compararCenarios` cruza dois cenários e aponta entradas, saídas, mudanças de turma/modalidade, diferença de vagas por segmento e diferença de CR.

## 5. Persistência

- `SEAS_SIM_CENARIOS_V1`: array de cenários compactos no `localStorage`.
- `SEAS_SIM_ATIVO_V1`: id do cenário ativo.
- Cenários serializados não incluem funções nem referências ao DOM; `desserializarCenario` reconstrói convocações, planos e turmas.
- Nada é enviado a servidores. O GoatCounter existente continua apenas no site original.

## 6. Arquitetura

```
index.html (dados oficiais, somente leitura)
  ├─ simulacao/dados-oficiais.js  → parser UMD/Node das tabelas oficiais
  ├─ simulacao/engine.js          → motor puro (plano, alocação, turmas, cenários)
  ├─ simulacao/ui.js              → estado, persistência, renderização e eventos
  └─ simulacao/simulacao.css      → estilos escopados ao modo simulação

test/engine.test.js          → regras do motor e integridade
test/dados-oficiais.test.js  → parser e leitura de DOM
test/integridade.test.js     → paridade com os dados oficiais
```

O motor não toca o DOM e não modifica os dados oficiais. A UI obtém os dados com `DadosOficiais.extrairDoDocumento(document)` e chama `Engine.executarConvocacao(candidatos, config, estado)`. Ambos os módulos são UMD: funcionam como globais `window.SimuladorSEAS.Engine` / `.DadosOficiais` no navegador e via `require()` no Node.

## 7. Auditoria Graphify

Foi usada a instalação **já existente** (`graphifyy` 0.9.42, invocada por `py -m graphify`); nada foi reinstalado ou reconfigurado. O CLI avisa que a skill local é 0.9.111, versão mais nova que o pacote — isso não afetou a extração AST local, que não exige chave de API.

- **Antes**: o repositório continha apenas `index.html`. O extrator `code-only` do Graphify não indexa HTML, então o grafo "antes" ficou com **0 nós**; a mudança no `index.html` foi auditada à parte por `git diff` (4 linhas adicionadas, 1 linha substituída, sem alteração de tabelas/textos oficiais).
- **Depois**: **188 nós** e **498 arestas** no grafo pós-build (508 arestas brutas, 10 pontas pendentes de referências AST, 0 colapsos de mesmo par de extremidades). Arquivos indexados: `engine.js` (37 nós), `ui.js` (81), `dados-oficiais.js` (15), os três testes (26), `README.md` (20) e `package.json` (9).
- **Nós de arquitetura** (`god-nodes`): `esc()` (29), `fmt()` (27), `executarAcao()` (24), `cidadeAtual()`/`render()` (21), `toast()` (19), `persistirAtivo()` (18), `renderResultadosSecao()` (15), `extrairCidade()` (11).
- **Consulta de arquitetura**: uma busca por "alocação por modalidade e reserva de mulheres" alcançou `vagasRestantes`, `alocar`, `calcularPlanoVagas`, `distribuirSegmentos`, `dividirTurmas`, `ordenarCandidatos`, `candidatoElegivel` e as renderizações de resultados/auditoria, confirmando o fluxo descrito na seção 6.

## 8. Testes

```powershell
node --check simulacao/engine.js
node --check simulacao/dados-oficiais.js
node --check simulacao/ui.js
node --test
```

Resultado verificado: **31 testes, 31 aprovados, 0 falhas**. `npm.cmd test` também executa `node --test` e passou; no PowerShell, `npm test` pode ser bloqueado pela política de execução de scripts (`npm.ps1`). Use `node --test` diretamente — `node --test test` falha no Node 24 desta máquina.

Cobertura: distribuição oficial 510/136/34, arredondamentos, soma exata, subcota de mulheres (inclusive fora do corte e com reversão), itens 71/74/76/144, dupla elegibilidade, desistentes, turmas, serialização, comparação, vagas restantes, paridade Mode A/B e integridade dos textos/tabelas oficiais.

## 9. Limitações

- **Sexo/gênero não existe nos dados oficiais**; a reserva de mulheres depende de marcação manual por cenário.
- A base `segmento` do item 12 pode gerar 171 reservas em Fortaleza, enquanto 25% de 680 é 170; a diferença é de arredondamento e está documentada e é configurável.
- Regras de classificação alternativas são apenas simulações e não substituem os critérios oficiais de desempate do item 155.
- Cenários vivem no `localStorage` do navegador; limpar dados ou trocar de navegador remove os cenários salvos.
- Graphify foi usado em modo **AST/local** (sem chave de API), sem rótulos semânticos de comunidades; o pacote instalado é mais antigo que a skill disponível.
- O módulo não altera nem substitui atos oficiais, editais ou nomeações; é uma ferramenta de estudo de cenários.
