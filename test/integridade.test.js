'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../simulacao/dados-oficiais.js');
const E = require('../simulacao/engine.js');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const DADOS = D.extrair(HTML);

function configOficial(d, extras) {
  return Object.assign({
    cidade: d.id,
    modo: 'B',
    vagasTotais: d.totalVagas,
    percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 0 },
    arredondamento: 'comercial',
    quantidadeTurmas: 4,
    metodoTurmas: 'proporcional',
    excluirDesistentes: true
  }, extras || {});
}

test('modo B com a configuração oficial reproduz exatamente as vagas por modalidade', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const r = E.executarConvocacao(d.candidatos, configOficial(d), {});
    assert.deepEqual(r.resumo.porModalidade, d.vagas, id);
    assert.equal(r.alocados.length, d.totalVagas, id);
    assert.equal(r.resumo.vagasNaoPreenchidas, 0, id);
  });
});

test('modo B contém toda a T1+T2 oficial e só acrescenta as vagas dos desistentes', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const r = E.executarConvocacao(d.candidatos, configOficial(d), {});
    const oficial = new Set(d.t1.map(function (x) { return x.pedido; }));
    d.candidatos.filter(function (c) { return c.t2Publicado; }).forEach(function (c) {
      oficial.add(c.pedido);
    });
    const simulado = new Set(r.alocados.map(function (a) { return a.pedido; }));
    oficial.forEach(function (pedido) {
      assert.equal(simulado.has(pedido), true, id + ' faltou ' + pedido);
    });
    const extras = Array.from(simulado).filter(function (p) { return !oficial.has(p); });
    assert.equal(extras.length, d.desistentes.length, id);
    extras.forEach(function (p) {
      assert.equal(d.porPedido[p].desistente, false, id + ' extra desistente ' + p);
    });
  });
});

test('modo A preserva a T1 oficial e usa as vagas efetivas restantes', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const t1 = E.criarConvocacaoT1(d.candidatos, {
      cidade: id,
      planoOficial: { AD: d.vagas.AD, NEG: d.vagas.NEG, PCD: d.vagas.PCD, total: d.totalVagas }
    });
    assert.equal(t1.alocados.length, d.t1.length, id);
    assert.deepEqual(t1.resumo.porModalidade, d.integridade.t1PorVagaEfetiva, id);

    const rest = E.vagasRestantes(d.vagas, [t1]);
    assert.equal(rest.AD, d.vagas.AD - d.integridade.t1PorVagaEfetiva.AD, id);
    assert.equal(rest.NEG, d.vagas.NEG - d.integridade.t1PorVagaEfetiva.NEG, id);
    assert.equal(rest.PCD, d.vagas.PCD - d.integridade.t1PorVagaEfetiva.PCD, id);
    assert.equal(rest.total, d.totalVagas - d.t1.length, id);

    const r2 = E.executarConvocacao(d.candidatos, configOficial(d, {
      modo: 'A',
      vagasTotais: rest.total,
      vagasPorSegmento: { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD },
      quantidadeTurmas: 2
    }), { jaAlocados: t1.alocados.map(function (a) { return a.pedido; }) });
    assert.equal(r2.alocados.length, rest.total, id);
    assert.deepEqual(r2.resumo.porModalidade, { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD }, id);
    assert.equal(r2.alocados.filter(function (a) {
      return t1.alocados.some(function (b) { return b.pedido === a.pedido; });
    }).length, 0, id);
    assert.equal(t1.alocados.length + r2.alocados.length, d.totalVagas, id);
  });
});

test('a modalidade efetiva da T1 prevalece e é justificada pelo item 74', function () {
  const t1 = E.criarConvocacaoT1(DADOS.fortaleza.candidatos, {
    cidade: 'fortaleza',
    planoOficial: {
      AD: DADOS.fortaleza.vagas.AD,
      NEG: DADOS.fortaleza.vagas.NEG,
      PCD: DADOS.fortaleza.vagas.PCD,
      total: DADOS.fortaleza.totalVagas
    }
  });
  const divergente = t1.alocados.filter(function (a) {
    return a.t1Oficial && a.t1Oficial.bloco !== a.modalidade &&
      a.t1Oficial.bloco === 'NEGRO' && a.modalidade === 'AD';
  });
  assert.ok(divergente.length > 0);
  divergente.forEach(function (a) {
    assert.match(a.justificativa, /Item 74/);
    assert.match(a.justificativa, /bloco de publicação não define/);
  });
  const coerente = t1.alocados.filter(function (a) {
    return a.t1Oficial && a.t1Oficial.bloco === 'AMPLA' && a.modalidade === 'AD';
  });
  assert.ok(coerente.length > 0);
  coerente.forEach(function (a) {
    assert.doesNotMatch(a.justificativa, /bloco de publicação não define/);
  });
});

test('marcar todas as candidatas como mulheres preenche a reserva sem alterar as vagas', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const sexo = {};
    d.candidatos.forEach(function (c) { sexo[c.pedido] = 'F'; });
    const r = E.executarConvocacao(d.candidatos, configOficial(d, {
      percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 }
    }), { sexoPorPedido: sexo });
    assert.equal(r.alocados.length, d.totalVagas, id);
    assert.deepEqual(r.resumo.porModalidade, d.vagas, id);
    assert.equal(r.resumo.mulheres, d.totalVagas, id);
    assert.equal(r.resumo.porSubmodalidade.MULHER, r.resumo.reservaMulheresTotal, id);
    assert.ok(r.resumo.reservaMulheresTotal > 0, id);
  });
});

test('sem marcações de sexo, a reserva de mulheres não é preenchida e gera aviso', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const r = E.executarConvocacao(d.candidatos, configOficial(d, {
      percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 }
    }), {});
    assert.equal(r.alocados.length, d.totalVagas, id);
    assert.deepEqual(r.resumo.porModalidade, d.vagas, id);
    assert.equal(r.resumo.mulheres, 0, id);
    assert.equal(r.resumo.porSubmodalidade.MULHER, 0, id);
    assert.ok(r.avisos.some(function (a) { return /Nenhuma candidata mulher/.test(a); }), id);
  });
});

test('os textos e tabelas oficiais permanecem no index.html', function () {
  assert.match(HTML, /510 AMPLA \/ 136 NEGRO \/ 34 PcD/);
  assert.match(HTML, /107 AMPLA \/ 28 NEGRO \/ 7 PcD/);
  assert.equal((HTML.match(/data-nome="1\. Classifica&ccedil;&atilde;o geral"/g) || []).length, 3);
  assert.equal((HTML.match(/data-nome="3\. Turma 1 oficial"/g) || []).length, 3);
  assert.equal((HTML.match(/data-nome="8\. Cadastro de Reserva"/g) || []).length, 3);
  assert.match(HTML, /id="painel-fortaleza"/);
  assert.match(HTML, /id="painel-juazeiro"/);
  assert.match(HTML, /id="painel-sobral"/);
});
