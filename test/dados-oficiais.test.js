'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../simulacao/dados-oficiais.js');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const DADOS = D.extrair(HTML);

const ESPERADO = {
  fortaleza: {
    candidatos: 1865, t1: 375, cr: 1185, desistentes: 7,
    vagas: { AD: 510, NEG: 136, PCD: 34 },
    vagaEfetiva: { AD: 311, NEG: 49, PCD: 15 },
    blocoPublicado: { AD: 283, NEG: 75, PCD: 17 }
  },
  juazeiro: {
    candidatos: 362, t1: 56, cr: 220, desistentes: 0,
    vagas: { AD: 107, NEG: 28, PCD: 7 },
    vagaEfetiva: { AD: 53, NEG: 0, PCD: 3 },
    blocoPublicado: { AD: 42, NEG: 11, PCD: 3 }
  },
  sobral: {
    candidatos: 344, t1: 63, cr: 202, desistentes: 1,
    vagas: { AD: 107, NEG: 28, PCD: 7 },
    vagaEfetiva: { AD: 52, NEG: 9, PCD: 2 },
    blocoPublicado: { AD: 47, NEG: 13, PCD: 3 }
  }
};

test('lê as três cidades e os totais oficiais', function () {
  assert.deepEqual(Object.keys(DADOS).sort(), ['fortaleza', 'juazeiro', 'sobral']);
  Object.keys(ESPERADO).forEach(function (id) {
    const d = DADOS[id];
    const e = ESPERADO[id];
    assert.equal(d.id, id);
    assert.equal(d.totalCandidatos, e.candidatos);
    assert.equal(d.t1.length, e.t1);
    assert.equal(d.cr.length, e.cr);
    assert.equal(d.desistentes.length, e.desistentes);
    assert.deepEqual(d.vagas, e.vagas);
    assert.equal(d.totalVagas, e.vagas.AD + e.vagas.NEG + e.vagas.PCD);
  });
});

test('lê a modalidade efetiva da T1, não o bloco publicado', function () {
  Object.keys(ESPERADO).forEach(function (id) {
    const d = DADOS[id];
    assert.deepEqual(d.integridade.t1PorVagaEfetiva, ESPERADO[id].vagaEfetiva, id);
    assert.deepEqual(d.integridade.t1PorBlocoPublicado, ESPERADO[id].blocoPublicado, id);
  });
  assert.ok(DADOS.fortaleza.integridade.divergenciasBlocoVaga.length > 0);
  assert.ok(DADOS.fortaleza.integridade.divergenciasBlocoVaga.every(function (x) {
    return x.bloco !== x.vaga && x.vagaTexto;
  }));
});

test('não há pedidos duplicados, T1 órfã ou T1 sem detalhe', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    assert.deepEqual(d.integridade.pedidosDuplicados, [], id);
    assert.deepEqual(d.integridade.t1SemClassificacaoGeral, [], id);
    assert.deepEqual(d.integridade.t1SemDetalhe, [], id);
    assert.equal(d.cr.length, d.integridade.crEsperado, id);
    assert.equal(d.integridade.ok, true, id);
  });
});

test('cada candidato tem os campos esperados e nenhum campo de sexo', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    d.candidatos.forEach(function (c) {
      assert.equal(typeof c.pedido, 'string');
      assert.equal(typeof c.nome, 'string');
      assert.equal(typeof c.nota, 'number');
      assert.equal(typeof c.classGeral, 'number');
      assert.equal(typeof c.eNegro, 'boolean');
      assert.equal(typeof c.ePcD, 'boolean');
      assert.equal(typeof c.desistente, 'boolean');
      assert.equal(c.sexo, undefined);
    });
  });
  assert.equal(DADOS.fortaleza.candidatos.filter(function (c) { return c.eNegro; }).length > 0, true);
  assert.equal(DADOS.fortaleza.candidatos.filter(function (c) { return c.ePcD; }).length > 0, true);
  assert.equal(DADOS.sobral.candidatos.some(function (c) { return /especial/i.test(c.segmento); }), true);
});

test('a T1 oficial está ligada ao candidato correto da classificação geral', function () {
  const d = DADOS.fortaleza;
  const primeiro = d.t1[0];
  const c = d.porPedido[primeiro.pedido];
  assert.ok(c);
  assert.equal(c.nome, primeiro.nome);
  assert.equal(c.classGeral, primeiro.classGeral);
  assert.deepEqual(c.t1Oficial, primeiro);
  assert.equal(primeiro.vaga, 'AD');
  assert.equal(primeiro.vagaTexto, 'AMPLA vaga 1/510');
});

test('a leitura é somente-leitura e idempotente', function () {
  const copia = JSON.stringify(DADOS);
  const outra = D.extrair(HTML);
  assert.equal(JSON.stringify(outra), copia);
  outra.fortaleza.candidatos[0].nome = 'ALTERADO';
  outra.fortaleza.candidatos.pop();
  const terceira = D.extrair(HTML);
  assert.notEqual(terceira.fortaleza.candidatos[0].nome, 'ALTERADO');
  assert.equal(terceira.fortaleza.candidatos.length, 1865);
});

test('extrai dados de uma lista de painéis do DOM (sem depender de string completa)', function () {
  const painel = HTML.match(/<div class="painel" id="painel-fortaleza"[\s\S]*?(?=<div class="painel" id="painel-juazeiro")/);
  assert.ok(painel);
  const d = D.extrairCidade('fortaleza', painel[0]);
  assert.equal(d.totalCandidatos, 1865);
  assert.equal(d.t1.length, 375);
});
