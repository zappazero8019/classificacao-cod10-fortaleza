'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const UI = fs.readFileSync(path.join(__dirname, '..', 'simulacao', 'ui.js'), 'utf8');

function trecho(inicio, fim) {
  const i = UI.indexOf(inicio);
  const j = UI.indexOf(fim, i);
  assert.ok(i >= 0 && j > i, 'trecho não encontrado: ' + inicio);
  return UI.slice(i, j);
}

test('filtro nominal é reaplicado ao recriar a tabela', function () {
  assert.match(UI, /panel\.innerHTML = shellHTML\(\);\s*aplicarAba\(\);\s*aplicarFiltroNominal\(\);/);
});

test('filtro acompanha o seletor realmente exibido, inclusive ao trocar de visão', function () {
  const fn = trecho('function aplicarFiltroNominal()', 'function trocarModo(');
  assert.match(fn, /if \(selMod\) App\.filtros\.modalidade = selMod\.value \|\| '';/);
  assert.match(fn, /if \(selTurma\) App\.filtros\.turma = selTurma\.value \|\| '';/);
  assert.doesNotMatch(fn, /\|\| App\.filtros\./);
  assert.match(fn, /classList\.toggle\('sim-oculto'/);
});

test('histórico destaca apenas a visualização selecionada', function () {
  const fn = trecho('function renderHistorico(c)', 'function listaSelecionada(c)');
  assert.doesNotMatch(fn, /App\.convSelecionada === 'acumulado' && i === c\.convocacoes\.length - 1/);
  assert.match(fn, /var ativo = typeof App\.convSelecionada === 'number'\s*\? App\.convSelecionada === i\s*: String\(App\.convSelecionada\) === String\(i\);/);
});

test('adicionar CR-1 abre a visão acumulada e mantém as demais opções', function () {
  const fn = trecho('function gerarCR()', 'function executarAcao(');
  assert.match(fn, /App\.convSelecionada = 'acumulado';/);
  assert.doesNotMatch(fn, /App\.convSelecionada = c\.convocacoes\.indexOf/);
  assert.match(fn, /App\.aba = 'resultados';/);
  const historico = trecho('function renderHistorico(c)', 'function listaSelecionada(c)');
  assert.match(historico, /data-conv="imediatas"/);
  assert.match(historico, /data-conv="acumulado"/);
});

test('auditoria usa posições salvas e denominadores das imediatas, sem mutar o cenário', function () {
  const fn = trecho('function renderAuditoriaSecao()', 'function renderCandidatoAuditoria(');
  assert.match(fn, /convocacoes: \(App\.cenario\.convocacoes \|\| \[\]\)\.filter\(function \(conv\) \{\s*return conv && conv\.tipo !== 'CR';\s*\}\)/);
  assert.doesNotMatch(fn, /E\.posicoesPorSegmento\(App\.cenario,/);
  assert.doesNotMatch(fn, /aplicarPosicoesPorSegmento/);
  const posicao = trecho('function posicaoModalidadeTexto(', 'function situacaoTexto(');
  assert.match(posicao, /if \(pessoa && pessoa\.posicaoSegmentoTexto\) return pessoa\.posicaoSegmentoTexto;/);
});
