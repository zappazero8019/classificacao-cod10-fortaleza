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

function configOficial(d, extras) {
  const base = E.normalizarConfig({
    cidade: d.id,
    modo: 'B',
    quantidadeTurmas: 1,
    quantidadeAmpla: d.vagas.AD,
    percentuais: PADRAO
  });
  return Object.assign({}, base, extras || {});
}

function totalAlocados(simulacao) {
  return simulacao.convocacoes.reduce(function (soma, conv) {
    return soma + conv.alocados.length;
  }, 0);
}

function contarModalidades(simulacao) {
  const mapa = E.agregarAlocados(simulacao);
  const por = { AD: 0, NEG: 0, PCD: 0 };
  Object.keys(mapa).forEach(function (pedido) { por[mapa[pedido].modalidade]++; });
  return por;
}

function pedidos(simulacao) {
  return Object.keys(E.agregarAlocados(simulacao));
}

test('modo B com a configuração oficial reproduz exatamente as vagas por modalidade', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const sim = E.gerarSimulacao(d.candidatos, configOficial(d), { vagasOficiais: d.vagas });
    assert.deepEqual(contarModalidades(sim), d.vagas, id);
    assert.equal(totalAlocados(sim), d.totalVagas, id);
    assert.equal(new Set(pedidos(sim)).size, pedidos(sim).length, id);
  });
});

test('modo B contém toda a T1+T2 oficial e só acrescenta as vagas dos desistentes', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const sim = E.gerarSimulacao(d.candidatos, configOficial(d), { vagasOficiais: d.vagas });
    const oficial = new Set(d.t1.map(function (x) { return x.pedido; }));
    d.candidatos.filter(function (c) { return c.t2Publicado; }).forEach(function (c) {
      oficial.add(c.pedido);
    });
    const simulado = new Set(pedidos(sim));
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

test('modo A preserva a T1 oficial como turma separada e não duplica candidatos', function () {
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

    const snapshot = t1.alocados.map(function (a) {
      return [a.pedido, a.modalidade, a.classGeral, a.justificativa];
    });
    const sim = E.gerarSimulacao(d.candidatos, configOficial(d, {
      modo: 'A',
      quantidadeAmpla: rest.AD,
      quantidadeTurmas: 3
    }), { t1: t1, vagasOficiais: d.vagas });

    assert.deepEqual(t1.alocados.map(function (a) {
      return [a.pedido, a.modalidade, a.classGeral, a.justificativa];
    }), snapshot, id);
    assert.deepEqual(sim.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3', 'T4'], id);
    assert.equal(pedidos(sim).length, totalAlocados(sim), id);

    const ja = t1.alocados.map(function (a) { return a.pedido; });
    pedidos(sim).forEach(function (p) {
      assert.equal(ja.indexOf(p), -1, id + ' duplicou ' + p);
    });
    assert.equal(totalAlocados(sim), rest.total, id);
    assert.deepEqual([sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD], [rest.AD, rest.NEG, rest.PCD], id);
    assert.equal(sim.planoBase.total, rest.total, id);

    const cenario = E.novoCenario({
      nome: 'A-' + id, cidade: id, modo: 'A',
      totalCandidatos: d.totalCandidatos,
      totalDesistentes: d.desistentes.length
    });
    E.adicionarConvocacao(cenario, t1, { nome: 'T1 oficial' });
    sim.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv); });
    const acum = E.controleAcumulado({
      vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: cenario.convocacoes
    });
    assert.equal(acum.totais.t1, d.t1.length, id);
    assert.equal(acum.totais.simuladas, totalAlocados(sim), id);
    assert.equal(acum.porModalidade.find(function (m) { return m.id === 'AD'; }).t1,
      d.integridade.t1PorVagaEfetiva.AD, id);
    acum.porModalidade.forEach(function (m) {
      assert.equal(m.saldo, Math.max(0, m.previsto - m.t1 - m.simuladas), id);
    });
  });
});

test('modo A com duas turmas adicionais: T2 114/30/8 e T3 85/57/11, total 680', function () {
  const d = DADOS.fortaleza;
  const t1 = E.criarConvocacaoT1(d.candidatos, { cidade: d.id, planoOficial: d.vagas });
  const rest = E.vagasRestantes(d.vagas, [t1]);
  assert.deepEqual([rest.AD, rest.NEG, rest.PCD, rest.total], [199, 87, 19, 305]);
  const snapshot = t1.alocados.map(function (a) {
    return [a.pedido, a.modalidade, a.classGeral, a.justificativa];
  });

  const sim = E.gerarSimulacao(d.candidatos, configOficial(d, {
    modo: 'A', quantidadeAmpla: rest.AD, quantidadeTurmas: 2
  }), { t1: t1, vagasOficiais: d.vagas });

  assert.deepEqual(sim.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3']);
  assert.deepEqual([sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD, sim.planoBase.total], [199, 87, 19, 305]);
  assert.deepEqual(sim.convocacoes[0].resumo.porModalidade, { AD: 114, NEG: 30, PCD: 8 });
  assert.deepEqual(sim.convocacoes[1].resumo.porModalidade, { AD: 85, NEG: 57, PCD: 11 });
  assert.equal(sim.convocacoes[0].alocados.length, 152);
  assert.equal(sim.convocacoes[1].alocados.length, 153);
  assert.equal(totalAlocados(sim), rest.total);
  assert.equal(totalAlocados(sim) + t1.alocados.length, d.totalVagas);

  assert.deepEqual(t1.alocados.map(function (a) {
    return [a.pedido, a.modalidade, a.classGeral, a.justificativa];
  }), snapshot);
  const ja = new Set(t1.alocados.map(function (a) { return a.pedido; }));
  const todos = pedidos(sim);
  assert.equal(new Set(todos).size, todos.length);
  todos.forEach(function (p) { assert.equal(ja.has(p), false, 'duplicou ' + p); });

  const cenario = E.novoCenario({
    nome: 'A-fortaleza-2', cidade: d.id, modo: 'A',
    totalCandidatos: d.totalCandidatos, totalDesistentes: d.desistentes.length
  });
  E.adicionarConvocacao(cenario, t1, { nome: 'T1 oficial' });
  sim.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv); });
  const acum = E.controleAcumulado({
    vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: cenario.convocacoes
  });
  assert.equal(acum.totais.saldo, 0);
  acum.porModalidade.forEach(function (m) { assert.equal(m.saldo, 0); });
});

test('campo totalVagas do modo B não altera o modo A: T1 preservada, saldo real fechado e sem colisões', function () {
  const d = DADOS.fortaleza;
  const t1 = E.criarConvocacaoT1(d.candidatos, {
    cidade: d.id, planoOficial: { AD: d.vagas.AD, NEG: d.vagas.NEG, PCD: d.vagas.PCD, total: d.totalVagas }
  });
  const rest = E.vagasRestantes(d.vagas, [t1]);
  const snapshot = t1.alocados.map(function (a) {
    return [a.pedido, a.modalidade, a.classGeral, a.justificativa, a.posModalidade];
  });
  const cfg = configOficial(d, {
    modo: 'A', quantidadeAmpla: rest.AD, quantidadeTurmas: 2, totalVagas: 1000
  });
  const sim = E.gerarSimulacao(d.candidatos, cfg, { t1: t1, vagasOficiais: d.vagas });

  assert.deepEqual(t1.alocados.map(function (a) {
    return [a.pedido, a.modalidade, a.classGeral, a.justificativa, a.posModalidade];
  }), snapshot, 'T1 oficial não pode ser recalculada pelo campo do modo B');
  assert.deepEqual([sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD, sim.planoBase.total],
    [rest.AD, rest.NEG, rest.PCD, rest.total]);
  assert.equal(totalAlocados(sim), rest.total);
  assert.equal(totalAlocados(sim) + t1.alocados.length, d.totalVagas);
  assert.equal(pedidos(sim).length, totalAlocados(sim));

  const ja = new Set(t1.alocados.map(function (a) { return a.pedido; }));
  pedidos(sim).forEach(function (p) { assert.equal(ja.has(p), false, 'duplicou ' + p); });
  assert.deepEqual(sim.vagasPorModalidade, d.vagas);

  const cenario = E.novoCenario({
    nome: 'A-fortaleza-campo-B', cidade: d.id, modo: 'A',
    totalCandidatos: d.totalCandidatos, totalDesistentes: d.desistentes.length, config: cfg
  });
  E.adicionarConvocacao(cenario, t1, { nome: 'T1 oficial' });
  sim.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv); });
  const acum = E.controleAcumulado({
    vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: cenario.convocacoes
  });
  assert.equal(acum.totais.saldo, 0);
  acum.porModalidade.forEach(function (m) { assert.equal(m.saldo, 0); });

  const primeiraAmpla = sim.convocacoes[0].alocados.filter(function (a) { return a.modalidade === 'AD'; })[0];
  assert.match(primeiraAmpla.posicaoSegmentoTexto, new RegExp('^' + (rest.AD ? 510 - rest.AD + 1 : 1) + '/510$'));
});

test('modo A com 1 a 4 turmas adicionais fecha as vagas em todas as cidades', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const t1 = E.criarConvocacaoT1(d.candidatos, { cidade: id, planoOficial: d.vagas });
    const rest = E.vagasRestantes(d.vagas, [t1]);
    const ja = new Set(t1.alocados.map(function (a) { return a.pedido; }));
    const totais = [];

    [1, 2, 3, 4].forEach(function (q) {
      const sim = E.gerarSimulacao(d.candidatos, configOficial(d, {
        modo: 'A', quantidadeAmpla: rest.AD, quantidadeTurmas: q
      }), { t1: t1, vagasOficiais: d.vagas });

      assert.equal(sim.convocacoes.length, q, id);
      assert.equal(sim.convocacoes[q - 1].rotulo, 'T' + (q + 1), id);
      assert.deepEqual([sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD], [rest.AD, rest.NEG, rest.PCD], id);
      assert.equal(totalAlocados(sim), rest.total, id);
      assert.deepEqual(contarModalidades(sim), { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD }, id);
      totais.push(totalAlocados(sim));

      const todos = pedidos(sim);
      assert.equal(new Set(todos).size, todos.length, id);
      todos.forEach(function (p) { assert.equal(ja.has(p), false, id + ' duplicou ' + p); });

      const anteriores = { AD: 0, NEG: 0, PCD: 0 };
      sim.convocacoes.slice(0, -1).forEach(function (conv) {
        E.ORDEM_MODALIDADES.forEach(function (seg) { anteriores[seg] += conv.resumo.porModalidade[seg]; });
      });
      const ultima = sim.convocacoes[sim.convocacoes.length - 1].resumo.porModalidade;
      E.ORDEM_MODALIDADES.forEach(function (seg) {
        assert.equal(ultima[seg], rest[seg] - anteriores[seg], id + ' ' + seg);
      });
    });

    assert.deepEqual(totais, [rest.total, rest.total, rest.total, rest.total], id);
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

test('Fortaleza 680: negro na ampla não consome reserva nos dois modos', function () {
  const d = DADOS.fortaleza;
  const totalNegros = E.posicoesNegras(d.candidatos).total;
  const cfgB = configOficial(d, { totalVagas: 680, quantidadeAmpla: 0 });
  const simB = E.gerarSimulacao(d.candidatos, cfgB);
  const mapaB = E.agregarAlocados(simB);
  assert.deepEqual(contarModalidades(simB), { AD: 510, NEG: 136, PCD: 34 });
  assert.equal(Object.keys(mapaB).length, 680);
  assert.equal(new Set(Object.keys(mapaB)).size, 680);
  const negrasB = Object.keys(mapaB).filter(function (p) { return mapaB[p].eNegro; });
  const naAmplaB = negrasB.filter(function (p) { return mapaB[p].modalidade === 'AD'; });
  const naReservaB = negrasB.filter(function (p) { return mapaB[p].modalidade === 'NEG'; });
  assert.ok(naAmplaB.length > 0);
  assert.equal(naReservaB.length, 136);
  naAmplaB.forEach(function (p) {
    const a = mapaB[p];
    assert.equal(a.consumiuVagaReservada, false);
    assert.equal(a.situacaoModalidade, 'Ampla — negro aprovado pela ampla');
    assert.match(a.posicaoSegmentoTexto, /^\d+\/510$/);
    assert.equal(a.posicaoNegraTexto, a.posicaoNegra + '/' + totalNegros);
  });
  naReservaB.forEach(function (p) {
    const a = mapaB[p];
    assert.equal(a.consumiuVagaReservada, true);
    assert.equal(a.situacaoModalidade, 'Negro — vaga reservada');
    assert.match(a.posicaoSegmentoTexto, /^\d+\/136$/);
  });

  const t1 = E.criarConvocacaoT1(d.candidatos, {
    cidade: 'fortaleza',
    planoOficial: { AD: d.vagas.AD, NEG: d.vagas.NEG, PCD: d.vagas.PCD, total: d.totalVagas }
  });
  assert.equal(t1.alocados.length, 375);
  const t1NegrasAd = t1.alocados.filter(function (a) { return a.eNegro && a.modalidade === 'AD'; });
  const t1NegrasNeg = t1.alocados.filter(function (a) { return a.eNegro && a.modalidade === 'NEG'; });
  assert.equal(t1NegrasAd.length, 62);
  assert.equal(t1NegrasNeg.length, 49);
  t1NegrasAd.forEach(function (a) {
    assert.equal(a.consumiuVagaReservada, false);
    assert.equal(a.situacaoModalidade, 'Ampla — negro aprovado pela ampla');
    assert.match(a.justificativa, /não consumiu vaga reservada/);
  });
  t1NegrasNeg.forEach(function (a) {
    assert.equal(a.consumiuVagaReservada, true);
    assert.equal(a.situacaoModalidade, 'Negro — vaga reservada');
  });
  const rest = E.vagasRestantes(d.vagas, [t1]);
  assert.deepEqual([rest.AD, rest.NEG, rest.PCD], [199, 87, 19]);

  const simA = E.gerarSimulacao(d.candidatos, configOficial(d, {
    modo: 'A',
    quantidadeTurmas: 2,
    quantidadeAmpla: rest.AD
  }), { t1: t1, vagasOficiais: d.vagas });
  const convocacoes = [t1].concat(simA.convocacoes);
  const mapaA = E.agregarAlocados({ convocacoes: convocacoes });
  assert.equal(Object.keys(mapaA).length, 680);
  assert.equal(new Set(Object.keys(mapaA)).size, 680);
  const ctrl = E.controleAcumulado({
    vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: convocacoes
  });
  assert.deepEqual(ctrl.porModalidade.map(function (x) { return x.saldo; }), [0, 0, 0]);
  const simuladas = mapaA;
  Object.keys(simuladas).forEach(function (p) {
    const a = simuladas[p];
    if (a.eNegro && a.modalidade === 'AD') assert.equal(a.consumiuVagaReservada, false);
    if (a.eNegro && a.modalidade === 'NEG') assert.equal(a.consumiuVagaReservada, true);
  });
});

test('configuração e resultados usam apenas ampla, negros e PcD', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const cfg = configOficial(d);
    assert.deepEqual(Object.keys(cfg.percentuais).sort(), ['ampla', 'negros', 'pcd'], id);
    assert.equal(E.validarConfig(cfg).ok, true, id);
    const sim = E.gerarSimulacao(d.candidatos, cfg, { vagasOficiais: d.vagas });
    sim.convocacoes.forEach(function (conv) {
      conv.alocados.forEach(function (a) {
        assert.ok(['AD', 'NEG', 'PCD'].indexOf(a.modalidade) >= 0, id);
        assert.ok(['GERAL', 'REMANESCENTE', 'OFICIAL'].indexOf(a.submodalidade) >= 0, id);
        assert.equal(a.sexo, undefined, id);
      });
    });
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
