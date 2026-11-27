'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../simulacao/dados-oficiais.js');
const E = require('../simulacao/engine.js');

const RAIZ = path.join(__dirname, '..');
const UI = fs.readFileSync(path.join(RAIZ, 'simulacao', 'ui.js'), 'utf8');
const DADOS = D.extrair(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'));
const PADRAO = { ampla: 75, negros: 20, pcd: 5 };
const Fortaleza = DADOS.fortaleza;

function trecho(inicio, fim) {
  const i = UI.indexOf(inicio);
  const j = UI.indexOf(fim, i);
  assert.ok(i >= 0 && j > i, 'trecho não encontrado: ' + inicio);
  return UI.slice(i, j);
}

function cfg(extras) {
  return E.normalizarConfig(Object.assign({
    cidade: 'fortaleza',
    modo: 'B',
    quantidadeTurmas: 3,
    totalVagas: 680,
    percentuais: PADRAO,
    t1: { usarOficial: true, total: 0 },
    turmas: { '2': { forma: 'total', total: 100 }, '3': { finalizar: true } }
  }, extras || {}));
}

function t1De(config) {
  return E.estadoT1(config).estado === 'oficial'
    ? E.criarConvocacaoT1(Fortaleza.candidatos, {
        cidade: Fortaleza.id,
        planoOficial: Object.assign({ total: 680 }, Fortaleza.vagas)
      })
    : E.criarConvocacaoT1Manual(Fortaleza.candidatos, config, {
        cidade: Fortaleza.id,
        total: E.estadoT1(config).total,
        vagasOficiais: Fortaleza.vagas
      });
}

function simular(config) {
  const t1 = t1De(config);
  const sim = E.gerarSimulacao(Fortaleza.candidatos, config, {
    t1: t1,
    vagasOficiais: Fortaleza.vagas
  });
  return { t1: t1, sim: sim };
}

function modas(conv) {
  return conv.resumo.porModalidade;
}

test('contador geral da lista é exibido e recalculado pela função dos filtros', function () {
  assert.match(UI, /id="sim-contador-convocados"[^>]*>Total de convocados: 0</);
  assert.match(UI, /panel\.innerHTML = shellHTML\(\);\s*aplicarAba\(\);\s*aplicarFiltroNominal\(\);/);
  const filtro = trecho('function aplicarFiltroNominal()', 'function confirmarDescarte(');
  assert.match(filtro, /var pedidos = \{\};\s*var visiveis = 0;/);
  assert.match(filtro, /if \(visivel\) \{[\s\S]*pedidos\[chave\] = true;\s*visiveis\+\+;/);
  assert.match(filtro, /contador\.textContent = 'Total de convocados: ' \+ fmt\(visiveis\)/);
});

test('contador acompanha o filtro de turma efetivamente aplicado', function () {
  const render = trecho('function renderConvocados(', 'function motivoNaoConvocado(');
  assert.match(render, /data-turma="'/);
  const filtro = trecho('function aplicarFiltroNominal()', 'function confirmarDescarte(');
  assert.match(filtro, /selTurma\.value \|\| ''/);
  assert.match(filtro, /tr\.getAttribute\('data-turma'\) === App\.filtros\.turma/);
  const onChange = trecho('function onChange(ev)', 'function onKeyDown(');
  assert.match(onChange, /t\.id === 'sim-filtro-mod' \|\| t\.id === 'sim-filtro-turma'/);
  assert.match(onChange, /aplicarFiltroNominal\(\);/);
});

test('contador acompanha o filtro de modalidade, incluindo negros pela ampla', function () {
  const render = trecho('function renderConvocados(', 'function motivoNaoConvocado(');
  assert.match(render, /data-modalidade="'/);
  assert.match(render, /data-e-negro="'/);
  const filtro = trecho('function aplicarFiltroNominal()', 'function confirmarDescarte(');
  assert.match(filtro, /tr\.getAttribute\('data-modalidade'\) === App\.filtros\.modalidade/);
  assert.match(filtro, /App\.filtros\.modalidade === 'NEG' && tr\.getAttribute\('data-e-negro'\) === '1'/);
});

test('contador acompanha busca por nome ou pedido sem alterar a ordem da lista', function () {
  const render = trecho('function renderConvocados(', 'function motivoNaoConvocado(');
  assert.match(render, /id="sim-filtro-busca"/);
  assert.match(render, /data-pedido="'/);
  assert.match(render, /data-busca="'/);
  const onInput = trecho('function onInput(ev)', 'function onChange(');
  assert.match(onInput, /t\.id === 'sim-filtro-busca'\) \{ App\.filtros\.busca = t\.value; aplicarFiltroNominal\(\); return; \}/);
  assert.doesNotMatch(render, /sort\(/);
});

test('checkbox marcada usa a T1 oficial, desabilita o campo manual e mostra o total publicado', function () {
  assert.match(UI, /if \(m === 'B'\) cfg\.t1 = \{ usarOficial: true, total: 0 \}/);
  assert.match(UI, /campoNumero\('Total de convocados da T1 \(oficial\)', 't1\.total', contarT1\(d\)\.total, \{/);
  assert.match(UI, /disabled: true/);
  assert.match(UI, /opts\.disabled \? '' : ' data-campo="'/);
  const gerar = trecho('function gerar()', 'function gerarCR()');
  assert.match(gerar, /estado\.estado === 'oficial'/);
  assert.match(gerar, /E\.criarConvocacaoT1\(d\.candidatos/);
  assert.match(UI, /if \(cenario\.config\.modo === 'B' && !cenario\.config\.t1\)/);
});

test('checkbox desmarcada habilita a edição do total manual e a grava no estado', function () {
  assert.match(UI, /campoNumero\('Total de convocados da T1', 't1\.total', estado\.total/);
  const onChange = trecho('function onChange(ev)', 'function onKeyDown(');
  assert.match(onChange, /if \(campo === 't1\.usarOficial'\) \{ render\(\); return; \}/);
  const config = cfg({ t1: { usarOficial: false, total: 375 } });
  assert.deepEqual(E.estadoT1(config), { estado: 'manual', usarOficial: false, total: 375 });
});

test('alteração do quantitativo manual é refletida na geração e no saldo posterior', function () {
  const r = simular(cfg({ t1: { usarOficial: false, total: 375 } }));
  assert.equal(r.t1.tipo, 'T1_MANUAL');
  assert.equal(r.t1.resumo.totalConvocados, 375);
  assert.deepEqual(modas(r.t1), { AD: 281, NEG: 75, PCD: 19 });
  assert.deepEqual([r.sim.planoBase.AD, r.sim.planoBase.NEG, r.sim.planoBase.PCD], [229, 61, 15]);
  assert.deepEqual(r.sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [100, 205]);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 20, PCD: 5 });
  assert.deepEqual(modas(r.sim.convocacoes[1]), { AD: 154, NEG: 41, PCD: 10 });
});

test('T1 oficial preserva a convocação publicada e as turmas seguintes partem do saldo efetivo', function () {
  const r = simular(cfg());
  assert.equal(r.t1.tipo, 'T1_OFICIAL');
  assert.equal(r.t1.resumo.totalConvocados, 375);
  assert.deepEqual(modas(r.t1), { AD: 311, NEG: 49, PCD: 15 });
  assert.deepEqual([r.sim.planoBase.AD, r.sim.planoBase.NEG, r.sim.planoBase.PCD], [199, 87, 19]);
  assert.deepEqual(r.sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [100, 205]);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 20, PCD: 5 });
  assert.deepEqual(modas(r.sim.convocacoes[1]), { AD: 124, NEG: 67, PCD: 14 });
});

test('lista acumulada não repete candidatos após a T1 configurável', function () {
  const config = cfg();
  const r = simular(config);
  const cenario = E.novoCenario({
    cidade: 'fortaleza',
    modo: 'B',
    config: config,
    totalCandidatos: Fortaleza.candidatos.length
  });
  E.adicionarConvocacao(cenario, r.t1, { numero: 1, nome: r.t1.rotulo, rotulo: r.t1.rotulo });
  r.sim.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenario, conv, { nome: conv.rotulo });
  });
  const pedidos = [r.t1].concat(r.sim.convocacoes).reduce(function (acc, conv) {
    return acc.concat((conv.alocados || []).map(function (a) { return String(a.pedido); }));
  }, []);
  assert.equal(pedidos.length, 680);
  assert.equal(new Set(pedidos).size, 680);
  assert.equal(Object.keys(E.agregarAlocados(cenario)).length, 680);
});
