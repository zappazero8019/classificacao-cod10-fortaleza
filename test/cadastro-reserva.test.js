'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../simulacao/dados-oficiais.js');
const E = require('../simulacao/engine.js');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const DADOS = D.extrair(HTML);
const PADRAO = { ampla: 75, negros: 20, pcd: 5 };

function config(extras) {
  return E.normalizarConfig(Object.assign({
    cidade: 'teste',
    modo: 'B',
    quantidadeTurmas: 1,
    totalVagas: 0,
    quantidadeAmpla: 8,
    percentuais: PADRAO,
    observacao: ''
  }, extras || {}));
}

function candidatos(quantidade, opcoes) {
  opcoes = opcoes || {};
  const arr = [];
  for (let i = 1; i <= quantidade; i++) {
    const eNegro = i % 5 === 1;
    const ePcD = opcoes.pcd !== false && i % 20 === 3;
    arr.push({
      cidade: 'teste',
      pedido: 'P' + i,
      nome: 'Candidato ' + i,
      ordem: i,
      classGeral: i,
      nota: 1000 - i,
      segmento: ePcD ? 'PcD' : eNegro ? 'Negro' : 'Ampla',
      eNegro: eNegro,
      ePcD: ePcD,
      status: 'NÃO CONVOCADO',
      desistente: false,
      t1Oficial: null
    });
  }
  return arr;
}

function cenarioCom(simulacao, t1) {
  const cenario = { versao: E.VERSAO, convocacoes: [] };
  if (t1) E.adicionarConvocacao(cenario, t1, { numero: 1, nome: 'T1 oficial' });
  simulacao.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenario, conv, {
      numero: cenario.convocacoes.length + 1,
      nome: conv.rotulo
    });
  });
  return cenario;
}

function pedidos(cenario) {
  const todos = [];
  (cenario.convocacoes || []).forEach(function (conv) {
    (conv.alocados || []).forEach(function (a) { todos.push(String(a.pedido)); });
  });
  return todos;
}

function semDuplicados(lista) {
  return new Set(lista).size === lista.length;
}

function porModalidade(conv) {
  const r = conv.resumo.porModalidade;
  return { AD: r.AD || 0, NEG: r.NEG || 0, PCD: r.PCD || 0 };
}

test('CR-1 convoca nas três modalidades com o total informado pelo usuário', function () {
  const cand = candidatos(80);
  const cfg = config({ totalVagas: 20 });
  const cenario = cenarioCom(E.gerarSimulacao(cand, cfg, {}));
  const cr = E.gerarConvocacaoCR(cand, cfg, {
    cenario: cenario,
    vagas: { AD: 15, NEG: 4, PCD: 1 }
  });

  assert.equal(cr.tipo, 'CR');
  assert.equal(cr.rotulo, 'CR-1');
  assert.deepEqual(porModalidade(cr), { AD: 15, NEG: 4, PCD: 1 });
  assert.equal(cr.alocados.length, 20);
  assert.equal(cr.alocados.every(function (a) { return a.turmaRotulo === 'CR-1'; }), true);
  assert.equal(cr.alocados.filter(function (a) { return a.submodalidade === 'REMANESCENTE'; }).length, 0);
  assert.equal(cr.resumo.solicitadas.AD, 15);
  assert.equal(cr.resumo.solicitadas.NEG, 4);
  assert.equal(cr.resumo.solicitadas.PCD, 1);
});

test('CR-1 usa obrigatoriamente os percentuais e o arredondamento da configuração original', function () {
  const cand = candidatos(60);
  const cfg = config({
    quantidadeAmpla: 8,
    percentuais: { ampla: 70, negros: 25, pcd: 5 }
  });
  const pedido = { AD: 8, NEG: 2, PCD: 1 };
  const cr = E.gerarConvocacaoCR(cand, cfg, { vagas: pedido });
  const esperado = E.distribuirSegmentos(11, cfg.percentuais, 'comercial');

  assert.deepEqual(cr.plano.percentuais, cfg.percentuais);
  assert.deepEqual(cr.config.percentuais, cfg.percentuais);
  assert.deepEqual([cr.cotasCR.AD, cr.cotasCR.NEG, cr.cotasCR.PCD], esperado);
  assert.equal(cr.cotasCR.AD + cr.cotasCR.NEG + cr.cotasCR.PCD, 11);
  assert.match(cr.avisos.join(' '), /para preservar os percentuais configurados/);
  assert.deepEqual(porModalidade(cr), { AD: esperado[0], NEG: esperado[1], PCD: esperado[2] });
});

test('CR-1 não repete candidato já convocado nas vagas imediatas', function () {
  const cand = candidatos(80);
  const cfg = config({ totalVagas: 20 });
  const cenario = cenarioCom(E.gerarSimulacao(cand, cfg, {}));
  const imediatos = pedidos(cenario);
  const cr = E.gerarConvocacaoCR(cand, cfg, {
    cenario: cenario,
    vagas: { AD: 15, NEG: 4, PCD: 1 }
  });
  const todos = imediatos.concat(pedidos({ convocacoes: [cr] }));

  assert.equal(todos.length, 40);
  assert.equal(semDuplicados(todos), true);
  assert.equal(Object.keys(E.agregarAlocados({
    convocacoes: cenario.convocacoes.concat([cr])
  })).length, 40);
});

test('CR-1 continua a sequência da classificação e das posições por modalidade', function () {
  const cand = candidatos(60);
  const cfg = config({ totalVagas: 10 });
  const cenario = cenarioCom(E.gerarSimulacao(cand, cfg, {}));
  const imediatos = cenario.convocacoes[0].alocados.slice().sort(function (a, b) {
    return a.classGeral - b.classGeral;
  });
  const cr = E.gerarConvocacaoCR(cand, cfg, {
    cenario: cenario,
    vagas: { AD: 4, NEG: 1, PCD: 0 }
  });
  const ad = cr.alocados.filter(function (a) { return a.modalidade === 'AD'; })
    .sort(function (a, b) { return a.classGeral - b.classGeral; });

  assert.equal(imediatos.map(function (a) { return a.pedido; }).join(','),
    'P1,P2,P3,P4,P5,P6,P7,P11,P16,P23');
  assert.equal(ad[0].pedido, 'P8');
  assert.equal(ad[0].classGeral, 8);
  assert.equal(ad[0].vagaIndice, 1);
  assert.equal(ad[0].posicaoSegmentoTexto, '8/11');
  assert.equal(ad[3].posicaoSegmentoTexto, '11/11');
  assert.equal(cenario.convocacoes[0].alocados[0].posicaoSegmentoTexto, '1/7');
});

test('CR-1 mantém negros e PcD aprovados pela ampla sem consumir reserva', function () {
  const cand = candidatos(80);
  const cfg = config({
    totalVagas: 10,
    percentuais: { ampla: 100, negros: 0, pcd: 0 }
  });
  const cenario = cenarioCom(E.gerarSimulacao(cand, cfg, {}));
  const imediato = cenario.convocacoes[0];
  const cr = E.gerarConvocacaoCR(cand, cfg, {
    cenario: cenario,
    vagas: { AD: 40, NEG: 0, PCD: 0 }
  });

  const negroAmplaImadiato = imediato.alocados.filter(function (a) {
    return a.eNegro && a.modalidade === 'AD';
  })[0];
  assert.ok(negroAmplaImadiato);
  assert.equal(negroAmplaImadiato.consumiuVagaReservada, false);
  assert.match(negroAmplaImadiato.situacaoModalidade, /Ampla/);

  const amplaCR = cr.alocados.filter(function (a) { return a.modalidade === 'AD'; });
  assert.ok(amplaCR.some(function (a) { return a.eNegro; }));
  assert.ok(amplaCR.some(function (a) { return a.ePcD; }));
  assert.equal(amplaCR.every(function (a) { return a.consumiuVagaReservada === false; }), true);
  assert.equal(cr.alocados.filter(function (a) {
    return a.modalidade === 'NEG' || a.modalidade === 'PCD';
  }).length, 0);
});

test('CR-1 informa saldo não preenchido e aplica somente o remanejamento já permitido', function () {
  const cand = candidatos(30, { pcd: false });
  const cfg = config({
    quantidadeAmpla: 5,
    percentuais: { ampla: 50, negros: 20, pcd: 30 }
  });
  const cr = E.gerarConvocacaoCR(cand, cfg, { vagas: { AD: 5, NEG: 2, PCD: 3 } });
  const segmentos = {};
  cr.resumo.porSegmento.forEach(function (s) { segmentos[s.id] = s; });

  assert.deepEqual([cr.cotasCR.AD, cr.cotasCR.NEG, cr.cotasCR.PCD], [5, 2, 3]);
  assert.equal(segmentos.PCD.naoPreenchidas, 3);
  assert.equal(segmentos.PCD.preenchidas, 0);
  assert.equal(segmentos.AD.remanejadas, 3);
  assert.equal(cr.resumo.remanescentes, 3);
  assert.equal(cr.resumo.naoPreenchidas, 3);
  assert.equal(cr.resumo.preenchidas, 7);
  assert.equal(cr.alocados.length, 10);
  assert.equal(cr.alocados.length <= cr.plano.vagasTotais, true);
  assert.match(cr.avisos.join(' '), /revertida\(s\) para a ampla/);
});

test('CR-1 não reprocessa nem altera as convocações imediatas', function () {
  const cand = candidatos(60);
  const cfg = config({ totalVagas: 10 });
  const cenario = cenarioCom(E.gerarSimulacao(cand, cfg, {}));
  const antes = JSON.stringify(cenario.convocacoes);
  const cr = E.gerarConvocacaoCR(cand, cfg, {
    cenario: cenario,
    vagas: { AD: 4, NEG: 1, PCD: 0 }
  });

  assert.equal(JSON.stringify(cenario.convocacoes), antes);
  E.adicionarConvocacao(cenario, cr, { nome: 'CR-1' });
  assert.deepEqual(JSON.parse(antes), cenario.convocacoes.slice(0, -1));

  E.aplicarPosicoesPorSegmento(cenario, {
    candidatos: cand,
    preservarConvocacoes: true
  });
  assert.deepEqual(JSON.parse(antes), cenario.convocacoes.slice(0, -1));
});

test('CR-1 é acrescentada nos Modos A e B sem mudar rótulos nem duplicar convocados', function () {
  const cand = candidatos(90);
  cand.slice(0, 3).forEach(function (c, i) {
    c.t1Oficial = {
      ordem: i + 1,
      bloco: i === 2 ? 'NEG' : 'AD',
      vaga: i === 2 ? 'NEG 1/1' : 'AD ' + (i + 1) + '/2',
      posModalidade: i === 2 ? '1/1' : (i + 1) + '/2'
    };
  });
  const vagasOficiais = { AD: 12, NEG: 5, PCD: 2 };

  const cfgB = config({ totalVagas: 10 });
  const cenarioB = cenarioCom(E.gerarSimulacao(cand, cfgB, {}));
  const antesB = JSON.stringify(cenarioB.convocacoes);
  const crB = E.gerarConvocacaoCR(cand, cfgB, {
    cenario: cenarioB,
    vagas: { AD: 4, NEG: 1, PCD: 0 }
  });
  E.adicionarConvocacao(cenarioB, crB, { nome: 'CR-1' });
  assert.deepEqual(cenarioB.convocacoes.map(function (c) { return c.rotulo; }), ['T1', 'CR-1']);
  assert.equal(JSON.stringify(cenarioB.convocacoes.slice(0, 1)), antesB);
  assert.equal(semDuplicados(pedidos(cenarioB)), true);

  const cfgA = config({
    modo: 'A',
    quantidadeTurmas: 1,
    quantidadeAmpla: 4,
    totalVagas: 0
  });
  const t1 = E.criarConvocacaoT1(cand, { planoOficial: vagasOficiais });
  const cenarioA = cenarioCom(E.gerarSimulacao(cand, cfgA, {
    t1: t1,
    vagasOficiais: vagasOficiais
  }), t1);
  const antesA = JSON.stringify(cenarioA.convocacoes);
  const crA = E.gerarConvocacaoCR(cand, cfgA, {
    cenario: cenarioA,
    vagas: { AD: 4, NEG: 1, PCD: 0 },
    vagasOficiais: vagasOficiais
  });
  E.adicionarConvocacao(cenarioA, crA, { nome: 'CR-1' });
  assert.deepEqual(cenarioA.convocacoes.map(function (c) { return c.rotulo; }),
    ['T1 oficial', 'T2', 'CR-1']);
  assert.equal(JSON.stringify(cenarioA.convocacoes.slice(0, 2)), antesA);
  assert.equal(semDuplicados(pedidos(cenarioA)), true);
  assert.equal(crA.alocados.every(function (a) { return a.turmaRotulo === 'CR-1'; }), true);
});

test('Fortaleza, Juazeiro do Norte e Sobral preservam as imediatas ao acrescentar CR-1', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const cfg = config({ cidade: id, totalVagas: 12 });
    const cenario = cenarioCom(E.gerarSimulacao(d.candidatos, cfg, {}));
    const antes = JSON.stringify(cenario.convocacoes);
    const saldoAntes = E.vagasRestantes(d.vagas, cenario.convocacoes);
    const cr = E.gerarConvocacaoCR(d.candidatos, cfg, {
      cenario: cenario,
      vagas: { AD: 8, NEG: 2, PCD: 0 },
      vagasOficiais: d.vagas
    });
    E.adicionarConvocacao(cenario, cr, { nome: 'CR-1' });

    assert.equal(cr.alocados.length, 10, id);
    assert.equal(semDuplicados(pedidos(cenario)), true, id);
    assert.equal(JSON.stringify(cenario.convocacoes.slice(0, -1)), antes, id);
    assert.deepEqual(E.vagasRestantes(d.vagas, cenario.convocacoes), saldoAntes, id);
    assert.equal(cr.alocados[0].classGeral > 0, true, id);
    assert.equal(cr.alocados.every(function (a) { return a.turmaRotulo === 'CR-1'; }), true, id);
  });
});

test('remover CR-1 preserva integralmente T1/T2/T3', function () {
  const cand = candidatos(60);
  const cfg = config({ totalVagas: 10 });
  const cenario = cenarioCom(E.gerarSimulacao(cand, cfg, {}));
  const antes = JSON.stringify(cenario.convocacoes);
  E.adicionarConvocacao(cenario, E.gerarConvocacaoCR(cand, cfg, {
    cenario: cenario,
    vagas: { AD: 4, NEG: 1, PCD: 0 }
  }), { nome: 'CR-1' });

  const removidas = E.removerConvocacaoCR(cenario);
  assert.equal(removidas.length, 1);
  assert.equal(JSON.stringify(cenario.convocacoes), antes);
  assert.equal(E.removerConvocacaoCR(cenario).length, 0);
});
