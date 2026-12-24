# Reconcilia??o T2 ? oficial (DOE 21/12/2026) vs vers?es hist?ricas

- Fonte oficial de refer?ncia: `t2_oficial_doe_2026_12_21.json` + `t2_oficial_consolidado.csv` (248 convocados; conferidos contra o PDF copiado em `fontes_oficiais/`).
- Identificador ?nico usado: `PEDIDO/inscri??o` (nunca apenas nome).
- Vers?es hist?ricas preservadas; usadas apenas para compara??o.

## Totais T2 oficial (refer?ncia)
- FORTALEZA / AMPLA: 120
- FORTALEZA / NEGRO: 32
- FORTALEZA / PCD: 8
- JUAZEIRO DO NORTE / AMPLA: 56
- JUAZEIRO DO NORTE / NEGRO: 7
- JUAZEIRO DO NORTE / PCD: 3
- SOBRAL / AMPLA: 17
- SOBRAL / NEGRO: 4
- SOBRAL / PCD: 1
- TOTAL: 248

## Compara??o por arquivo hist?rico (por PEDIDO)
| Arquivo hist?rico | Registros (IDs) | Em comum com oficial | S? no hist?rico | S? no oficial (global) | Observa??o |
|---|---:|---:|---:|---:|---|
| t2_primeira_convocacao.csv (150, Fortaleza) | 150 | 136 | 14 | 112 | Fortaleza-only: comum 136, s? hist?rico 14, s? oficial-Fortaleza 24 |
| t2_primeira_convocacao_juazeiro.csv | 43 | 36 | 7 | 212 |  |
| t2_primeira_convocacao_sobral.csv | 40 | 22 | 18 | 226 |  |
| turma2_reconstruida.csv (298, Fortaleza) | 298 | 160 | 138 | 88 | Fortaleza-only: comum 160, s? hist?rico 138, s? oficial-Fortaleza 0 |
| turma2_reconstruida_juazeiro.csv | 86 | 64 | 22 | 184 |  |
| turma2_reconstruida_sobral.csv | 78 | 22 | 56 | 226 |  |

## Diverg?ncias nominais (exemplos) ? Fortaleza
- `turma2_reconstruida.csv` tem 138 PEDIDO(s) que N?O est?o no T2 oficial de Fortaleza (hist?rico superincluiu/n?o bate).
- T2 oficial Fortaleza tem 0 PEDIDO(s) ausentes em `turma2_reconstruida.csv`.

### Exemplos: no hist?rico (298) mas n?o no T2 oficial Fortaleza (primeiros 15)
- 11222 | RAUL MENEZES MOREIRA | AMPLA
- 12161 | FRANCISCO JONATHAN LUCIANO DA SILVA | AMPLA
- 12833 | ARIEL RIBEIRO PINHEIRO | AMPLA
- 13501 | ROLDAO BASTOS CAVALCANTE FILHO | AMPLA
- 148 | LUCAS DE ALBUQUERQUE SILVA | AMPLA
- 14814 | JORGE LUIZ LAURENTINO ROCHA | AMPLA
- 14947 | EMERSON LEONARDO GOMES | AMPLA
- 15583 | CLAUDIO ROBERTO LEITAO DA SILVA | AMPLA
- 15597 | CICERA ALVES DO NASCIMENTO FERREIRA | AMPLA
- 1647 | LEANDRO PEREIRA DE LIMA | AMPLA
- 16794 | CARLOS KAYK ARAUJO LOPES | AMPLA
- 17850 | ROBSON CORDEIRO SAMPAIO | AMPLA
- 1794 | FRANCISCO ERNALDO SOARES SILVA | AMPLA
- 18165 | MARIA ESTER VALE PORTELA | AMPLA
- 18688 | DAVI NOGUEIRA DO NASCIMENTO | AMPLA

### Exemplos: no T2 oficial Fortaleza mas n?o no hist?rico (298) (primeiros 15)

## Verifica??o de integridade (T2 oficial)
- IDs duplicados: 0
- JSON vs CSV oficial (conjunto exato): CONFIRMADO no teste anterior (248/248, mesmos campos).
- PDF oficial vs JSON/CSV: CONFIRMADO por extra??o textual do PDF copiado (248/248 IDs; 0 diverg?ncias de campo; totais por munic?pio/modalidade id?nticos).

## Conclus?o operacional
- A **T2 oficial de refer?ncia** para o projeto ? `t2_oficial_doe_2026_12_21.json`/`t2_oficial_consolidado.csv` (248), consistente com o PDF oficial do DOE 21/12/2026.
- `t2_primeira_convocacao.csv` (150) e `turma2_reconstruida.csv` (298) s?o **hist?ricos** e apresentam diverg?ncias relevantes; n?o devem ser usados como fonte de convoca??o efetiva.
- Qualquer T3/simulador deve excluir apenas convocados efetivos de T1 + T2 oficial (por PEDIDO).