'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../simulacao/engine.js');

const PADRAO = { ampla: 75, negros: 20, pcd: 5 };

function candidato(pedido, classGeral, extras) {
  return Object.assign({
    cidade: 'teste',
    pedido: String(pedido),
    nome: 'Candidato ' + pedido,
    ordem: classGeral,
    classGeral: classGeral,
    nota: 1000 - classGeral,
    segmento: 'Ampla',
    eNegro: false,
    ePcD: false,
    status: 'NÃO CONVOCADO',
    desistente: false,
    t1Oficial: null
  }, extras || {});
}

function config(extras) {
  return Object.assign({
    cidade: 'teste',
    modo: 'B',
    quantidadeTurmas: 1,
    quantidadeAmpla: 4,
    percentuais: { ampla: 75, negros: 20, pcd: 5 },
    observacao: ''
  }, extras || {});
}

function candidatosPorVagas(vagas) {
  const arr = [];
  let classGeral = 1;
  function add(quantidade, extras) {
    for (let i = 0; i < quantidade; i++) {
      const posicao = classGeral++;
      arr.push(candidato(posicao, posicao, extras));
    }
  }
  add(vagas.AD || 0);
  add(vagas.NEG || 0, { eNegro: true, segmento: 'Negro' });
  add(vagas.PCD || 0, { ePcD: true, segmento: 'PcD' });
  return arr;
}

function plano(vagas) {
  const total = vagas.AD + vagas.NEG + vagas.PCD;
  return {
    vagasTotais: total,
    percentuais: PADRAO,
    segments: E.ORDEM_MODALIDADES.map(function (id) {
      return {
        id: id,
        nome: E.MODALIDADES[id].nome,
        curto: E.MODALIDADES[id].curto,
        cor: E.MODALIDADES[id].cor,
        percentual: PADRAO[id === 'AD' ? 'ampla' : id === 'NEG' ? 'negros' : 'pcd'],
        vagas: vagas[id] || 0,
        preenchidas: 0,
        vagasNaoPreenchidas: 0
      };
    }),
    origemSegmentos: 'teste',
    avisos: []
  };
}

function porPedido(resultado) {
  const mapa = {};
  resultado.alocados.forEach(function (a) { mapa[a.pedido] = a; });
  return mapa;
}

function totalAlocados(simulacao) {
  return simulacao.convocacoes.reduce(function (soma, conv) {
    return soma + conv.alocados.length;
  }, 0);
}

function pedidosUnicos(simulacao) {
  const vistos = {};
  let duplicados = 0;
  simulacao.convocacoes.forEach(function (conv) {
    conv.alocados.forEach(function (a) {
      if (vistos[a.pedido]) duplicados++;
      vistos[a.pedido] = true;
    });
  });
  return { vistos: vistos, duplicados: duplicados };
}

test('distribui as vagas oficiais em 510/136/34 e 107/28/7', function () {
  assert.deepEqual(E.distribuirSegmentos(680, PADRAO, 'comercial'), [510, 136, 34]);
  assert.deepEqual(E.distribuirSegmentos(142, PADRAO, 'comercial'), [107, 28, 7]);
});

test('arredondamento comercial trata a ampla como resíduo e nunca cria vagas', function () {
  assert.deepEqual(E.distribuirSegmentos(7, PADRAO, 'comercial'), [6, 1, 0]);
  assert.deepEqual(E.distribuirSegmentos(8, PADRAO, 'comercial'), [6, 2, 0]);
  assert.deepEqual(E.distribuirSegmentos(10, PADRAO, 'comercial'), [7, 2, 1]);
  [0, 1, 2, 3, 7, 10, 34, 136, 142, 680, 1001].forEach(function (total) {
    ['comercial', 'baixo', 'cima'].forEach(function (metodo) {
      const r = E.distribuirSegmentos(total, PADRAO, metodo);
      assert.equal(r[0] + r[1] + r[2], total, metodo + ' total ' + total);
      assert.ok(r.every(function (x) { return x >= 0; }));
    });
  });
});

test('distribuição proporcional entre turmas soma exatamente o total', function () {
  ['comercial', 'baixo', 'cima'].forEach(function (metodo) {
    [0, 1, 2, 7, 10, 100, 1001].forEach(function (total) {
      [1, 2, 3, 4, 7].forEach(function (quantidade) {
        const pesos = new Array(quantidade).fill(1);
        const r = E.distribuirProporcional(total, pesos, metodo);
        assert.equal(r.length, quantidade);
        assert.equal(r.reduce(function (a, b) { return a + b; }, 0), total,
          metodo + ' total ' + total + ' turmas ' + quantidade);
        assert.ok(r.every(function (x) { return x >= 0; }));
      });
    });
  });
});

test('plano do Modo A usa o saldo real de cada modalidade, sem derivar da ampla', function () {
  const cfg = config({ modo: 'A', quantidadeAmpla: 30 });
  const base = E.calcularPlanoPorSaldo(cfg, { vagasDisponiveis: { AD: 30, NEG: 20, PCD: 10 } });
  assert.deepEqual([base.AD, base.NEG, base.PCD, base.total], [30, 20, 10, 60]);
  assert.deepEqual(base.limites, { AD: 30, NEG: 20, PCD: 10 });
  assert.ok(base.avisos.some(function (a) { return /sem derivação da ampla/.test(a); }));

  const limitado = E.calcularPlanoPorSaldo(config({ modo: 'A', quantidadeAmpla: 40 }), {
    vagasDisponiveis: { AD: 30, NEG: 20, PCD: 10 }
  });
  assert.equal(limitado.AD, 30);
  assert.equal(limitado.NEG, 20);
  assert.equal(limitado.PCD, 10);
  assert.ok(limitado.avisos.some(function (a) { return /limitada a 30/.test(a); }));
});

test('distribuição por saldo: T2 proporcional e T3 fecha exatamente 114/30/8 + 85/57/11', function () {
  const saldo = { AD: 199, NEG: 87, PCD: 19 };
  const r = E.distribuirTurmasPorSaldo(saldo, 2, PADRAO);
  assert.deepEqual([r.turmas[0].vagas.AD, r.turmas[0].vagas.NEG, r.turmas[0].vagas.PCD, r.turmas[0].total], [114, 30, 8, 152]);
  assert.deepEqual([r.turmas[1].vagas.AD, r.turmas[1].vagas.NEG, r.turmas[1].vagas.PCD, r.turmas[1].total], [85, 57, 11, 153]);
  E.ORDEM_MODALIDADES.forEach(function (seg) {
    assert.equal(r.turmas[0].vagas[seg] + r.turmas[1].vagas[seg], saldo[seg]);
  });
  assert.equal(r.turmas.reduce(function (s, t) { return s + t.total; }, 0), 305);

  [1, 2, 3, 4, 7].forEach(function (q) {
    const novo = E.distribuirTurmasPorSaldo(saldo, q, PADRAO);
    assert.equal(novo.turmas.length, q);
    assert.equal(novo.turmas.reduce(function (s, t) { return s + t.total; }, 0), 305);
    E.ORDEM_MODALIDADES.forEach(function (seg) {
      const soma = novo.turmas.reduce(function (s, t) { return s + t.vagas[seg]; }, 0);
      assert.equal(soma, saldo[seg]);
    });
  });
});

test('distribuição por saldo respeita arredondamento, limites e percentuais configuráveis', function () {
  const pequeno = E.distribuirTurmasPorSaldo({ AD: 4, NEG: 2, PCD: 1 }, 2, PADRAO);
  assert.deepEqual([pequeno.turmas[0].vagas.AD, pequeno.turmas[0].vagas.NEG, pequeno.turmas[0].vagas.PCD], [2, 1, 0]);
  assert.deepEqual([pequeno.turmas[1].vagas.AD, pequeno.turmas[1].vagas.NEG, pequeno.turmas[1].vagas.PCD], [2, 1, 1]);
  assert.equal(pequeno.turmas.reduce(function (s, t) { return s + t.total; }, 0), 7);

  const limitado = E.distribuirTurmasPorSaldo({ AD: 6, NEG: 20, PCD: 1 }, 2, PADRAO);
  assert.deepEqual([limitado.turmas[0].vagas.AD, limitado.turmas[0].vagas.NEG, limitado.turmas[0].vagas.PCD], [6, 3, 1]);
  assert.deepEqual([limitado.turmas[1].vagas.AD, limitado.turmas[1].vagas.NEG, limitado.turmas[1].vagas.PCD], [0, 17, 0]);
  assert.ok(limitado.avisos.some(function (a) { return /passaram para a turma de fechamento/.test(a); }));
  assert.equal(limitado.turmas.reduce(function (s, t) { return s + t.total; }, 0), 27);

  const custom = E.distribuirTurmasPorSaldo({ AD: 100, NEG: 20, PCD: 5 }, 2, { ampla: 80, negros: 16, pcd: 4 });
  assert.deepEqual([custom.turmas[0].vagas.AD, custom.turmas[0].vagas.NEG, custom.turmas[0].vagas.PCD], [50, 10, 2]);
  assert.deepEqual([custom.turmas[1].vagas.AD, custom.turmas[1].vagas.NEG, custom.turmas[1].vagas.PCD], [50, 10, 3]);
  assert.equal(custom.turmas.reduce(function (s, t) { return s + t.total; }, 0), 125);
});

test('valida percentuais, soma 100% e turmas simuladas', function () {
  assert.equal(E.validarPercentuais(PADRAO).length, 0);
  assert.ok(E.validarPercentuais({ ampla: 70, negros: 20, pcd: 5 }).length > 0);
  assert.ok(E.validarPercentuais({ ampla: 0, negros: 50, pcd: 50 }).length > 0);
  assert.ok(E.validarPercentuais({ ampla: 75, negros: -1, pcd: 26 }).length > 0);
  assert.equal(E.validarConfig(config({ quantidadeTurmas: 0 })).ok, false);
  assert.equal(E.validarConfig(config({ quantidadeAmpla: -1 })).ok, false);
  assert.ok(E.validarConfig(config({ quantidadeAmpla: 0 })).avisos.length > 0);
});

test('a ampla informada define as reservas, respeitando os limites disponíveis', function () {
  const oficial = E.calcularVagasPorModalidade(config({ quantidadeAmpla: 510 }));
  assert.equal(oficial.AD, 510);
  assert.equal(oficial.NEG, 136);
  assert.equal(oficial.PCD, 34);
  assert.equal(oficial.total, 680);

  const custom = E.calcularVagasPorModalidade(config({
    quantidadeAmpla: 100,
    percentuais: { ampla: 80, negros: 16, pcd: 4 }
  }));
  assert.deepEqual([custom.AD, custom.NEG, custom.PCD], [100, 20, 5]);
  assert.equal(custom.total, 125);

  const limitado = E.calcularVagasPorModalidade(config({ quantidadeAmpla: 100 }), {
    vagasDisponiveis: { AD: 50, NEG: 10, PCD: 2 }
  });
  assert.deepEqual([limitado.AD, limitado.NEG, limitado.PCD], [50, 10, 2]);
  assert.ok(limitado.avisos.length >= 2);
});

test('modo B livre reparte 100, 300, 680 e 1.000 vagas com soma exata', function () {
  const casos = [
    { total: 100, esperado: [75, 20, 5] },
    { total: 300, esperado: [225, 60, 15] },
    { total: 680, esperado: [510, 136, 34] },
    { total: 1000, esperado: [750, 200, 50] }
  ];
  casos.forEach(function (caso) {
    const planoCalculado = E.calcularVagasPorModalidade(config({
      totalVagas: caso.total, quantidadeAmpla: 0
    }));
    assert.deepEqual([planoCalculado.AD, planoCalculado.NEG, planoCalculado.PCD], caso.esperado);
    assert.equal(planoCalculado.total, caso.total);
    assert.equal(planoCalculado.origem, 'total');
    assert.equal(planoCalculado.totalVagasInformado, caso.total);
    assert.deepEqual(E.distribuirSegmentos(caso.total, PADRAO, 'comercial'), caso.esperado);
  });

  const custom = E.calcularVagasPorModalidade(config({
    totalVagas: 300,
    percentuais: { ampla: 80, negros: 16, pcd: 4 }
  }));
  assert.deepEqual([custom.AD, custom.NEG, custom.PCD],
    E.distribuirSegmentos(300, { ampla: 80, negros: 16, pcd: 4 }, 'comercial'));
  assert.equal(custom.total, 300);
});

test('modo B livre documenta o arredondamento comercial e respeita limites informados', function () {
  const arredondado = E.calcularVagasPorModalidade(config({ totalVagas: 307 }));
  assert.deepEqual([arredondado.AD, arredondado.NEG, arredondado.PCD], [231, 61, 15]);
  assert.equal(arredondado.total, 307);
  assert.ok(arredondado.avisos.some(function (a) { return /arredondamento comercial/.test(a); }));
  assert.ok(arredondado.avisos.some(function (a) { return /soma das modalidades é exata/.test(a); }));

  const limitado = E.calcularVagasPorModalidade(config({ totalVagas: 300 }), {
    vagasDisponiveis: { AD: 50, NEG: 20, PCD: 5 }
  });
  assert.deepEqual([limitado.AD, limitado.NEG, limitado.PCD], [50, 20, 5]);
  assert.equal(limitado.total, 75);
  assert.equal(limitado.objetivo, 300);
  assert.ok(limitado.avisos.length >= 4);
});

test('modo B livre começa na T1 simulada, ignora a T1 oficial e não duplica convocados', function () {
  const candidatos = candidatosPorVagas({ AD: 225, NEG: 60, PCD: 15 });
  candidatos[0].t1Oficial = {
    ordem: 1, bloco: 'AMPLA', vaga: 'AD', posModalidade: '1/1',
    classGeral: 1, pedido: candidatos[0].pedido
  };
  const sim = E.gerarSimulacao(candidatos, config({
    totalVagas: 300, quantidadeTurmas: 2, quantidadeAmpla: 0
  }), { vagasOficiais: { AD: 10, NEG: 10, PCD: 10 } });

  assert.deepEqual(sim.convocacoes.map(function (c) { return c.rotulo; }), ['T1', 'T2']);
  assert.ok(sim.convocacoes.every(function (c) { return c.tipo === 'SIMULADA'; }));
  assert.ok(sim.convocacoes.every(function (c) { return !/oficial/i.test(c.rotulo); }));
  assert.deepEqual([sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD, sim.planoBase.total],
    [225, 60, 15, 300]);
  assert.equal(totalAlocados(sim), 300);
  assert.equal(pedidosUnicos(sim).duplicados, 0);
  assert.equal(sim.convocacoes[0].alocados.filter(function (a) {
    return a.modalidade === 'AD';
  })[0].posicaoSegmentoTexto, '1/225', 'a T1 oficial não pode influenciar as posições do Modo B');
});

test('posição por modalidade acumula turmas e usa o total configurado, não a classificação geral', function () {
  const sim = E.gerarSimulacao(candidatosPorVagas({ AD: 75, NEG: 20, PCD: 5 }), config({
    totalVagas: 100, quantidadeTurmas: 2, quantidadeAmpla: 0
  }));
  assert.deepEqual(sim.vagasPorModalidade, { AD: 75, NEG: 20, PCD: 5 });

  function lista(conv, seg) {
    return conv.alocados.filter(function (a) { return a.modalidade === seg; });
  }
  assert.equal(lista(sim.convocacoes[0], 'AD')[0].posicaoSegmentoTexto, '1/75');
  assert.equal(lista(sim.convocacoes[1], 'AD')[0].posicaoSegmentoTexto, '39/75');
  assert.equal(lista(sim.convocacoes[1], 'AD').slice(-1)[0].posicaoSegmentoTexto, '75/75');
  assert.equal(lista(sim.convocacoes[0], 'NEG')[0].posicaoSegmentoTexto, '1/20');
  assert.equal(lista(sim.convocacoes[1], 'NEG').slice(-1)[0].posicaoSegmentoTexto, '20/20');
  assert.equal(lista(sim.convocacoes[0], 'PCD')[0].posicaoSegmentoTexto, '1/5');
  assert.equal(lista(sim.convocacoes[1], 'PCD').slice(-1)[0].posicaoSegmentoTexto, '5/5');
  assert.equal(lista(sim.convocacoes[0], 'AD')[0].posicaoSegmento, 1);

  const alterado = E.gerarSimulacao(candidatosPorVagas({ AD: 240, NEG: 48, PCD: 12 }), config({
    totalVagas: 300, quantidadeTurmas: 1, quantidadeAmpla: 0,
    percentuais: { ampla: 80, negros: 16, pcd: 4 }
  }));
  assert.deepEqual(alterado.vagasPorModalidade, { AD: 240, NEG: 48, PCD: 12 });
  assert.equal(alterado.convocacoes[0].alocados.filter(function (a) {
    return a.modalidade === 'AD';
  })[0].posicaoSegmentoTexto, '1/240');
});

test('cada modalidade é repartida separadamente; a última turma pega o saldo exato', function () {
  const divisao = E.distribuirTurmasPorModalidade({ AD: 100, NEG: 40, PCD: 20 }, 3);
  assert.equal(divisao.turmas.length, 3);
  E.ORDEM_MODALIDADES.forEach(function (seg) {
    const total = divisao.turmas.reduce(function (soma, t) { return soma + t.vagas[seg]; }, 0);
    assert.equal(total, seg === 'AD' ? 100 : seg === 'NEG' ? 40 : 20);
    const intermediarias = divisao.turmas.slice(0, 2).reduce(function (soma, t) { return soma + t.vagas[seg]; }, 0);
    assert.equal(divisao.turmas[2].vagas[seg], total - intermediarias);
  });
  const unica = E.distribuirTurmasPorModalidade({ AD: 7, NEG: 2, PCD: 1 }, 1);
  assert.deepEqual(unica.turmas[0].vagas, { AD: 7, NEG: 2, PCD: 1 });
});

test('item 74/144: negro aprovado na ampla não consome a reserva', function () {
  const candidatos = [
    candidato(1, 1, { eNegro: true, segmento: 'Negro' }),
    candidato(2, 2, { eNegro: true, segmento: 'Negro' }),
    candidato(3, 3, { eNegro: true, segmento: 'Negro' }),
    candidato(4, 4),
    candidato(5, 5, { ePcD: true, segmento: 'PcD' })
  ];
  const vagas = { AD: 2, NEG: 1, PCD: 1 };
  const r = E.executarConvocacao(candidatos, config(), {
    plano: plano(vagas), cotas: [vagas]
  });
  const m = porPedido(r);
  assert.equal(m['1'].modalidade, 'AD');
  assert.equal(m['2'].modalidade, 'AD');
  assert.equal(m['3'].modalidade, 'NEG');
  assert.equal(m['5'].modalidade, 'PCD');
  assert.equal(m['4'], undefined);
  assert.deepEqual(r.resumo.porModalidade, vagas);
  assert.match(m['1'].justificativa, /Item 74/);
  assert.match(m['3'].justificativa, /144/);
  assert.match(m['5'].justificativa, /61/);
});

test('modo B: negro na ampla não consome reserva e negro fora das duas fica de fora', function () {
  const negros = [1, 3, 16, 17, 18, 19, 30];
  const candidatos = [];
  for (let i = 1; i <= 30; i++) {
    candidatos.push(candidato(i, i, negros.indexOf(i) >= 0
      ? { eNegro: true, segmento: 'Negro' }
      : i === 20 ? { ePcD: true, segmento: 'PcD' } : {}));
  }
  const sim = E.gerarSimulacao(candidatos, config({
    quantidadeAmpla: 0,
    totalVagas: 20
  }));
  const m = {};
  sim.convocacoes[0].alocados.forEach(function (a) { m[a.pedido] = a; });
  assert.deepEqual(sim.planoBase && [sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD], [15, 4, 1]);

  // Negro dentro das vagas de ampla: convocado pela ampla, identificado como negro.
  assert.equal(m['1'].modalidade, 'AD');
  assert.equal(m['1'].eNegro, true);
  assert.equal(m['1'].consumiuVagaReservada, false);
  assert.equal(m['1'].situacaoModalidade, 'Ampla — negro aprovado pela ampla');
  assert.equal(m['1'].posicaoSegmentoTexto, '1/15');
  assert.equal(m['1'].posicaoNegraTexto, '1/7');
  assert.equal(m['3'].modalidade, 'AD');
  assert.equal(m['3'].consumiuVagaReservada, false);
  assert.equal(m['3'].posicaoNegraTexto, '2/7');

  // Negro fora da ampla, mas dentro da reserva: consome vaga reservada.
  assert.equal(m['16'].modalidade, 'NEG');
  assert.equal(m['16'].eNegro, true);
  assert.equal(m['16'].consumiuVagaReservada, true);
  assert.equal(m['16'].situacaoModalidade, 'Negro — vaga reservada');
  assert.equal(m['16'].posicaoSegmentoTexto, '1/4');
  assert.equal(m['16'].posicaoNegraTexto, '3/7');
  assert.equal(m['19'].modalidade, 'NEG');
  assert.equal(m['19'].posicaoSegmentoTexto, '4/4');

  // Negro fora das duas classificações: não convocado.
  assert.equal(m['30'], undefined);
  assert.ok(sim.convocacoes[0].naoAlocados.some(function (a) {
    return a.pedido === '30' && a.eNegro;
  }));

  assert.deepEqual(sim.convocacoes[0].resumo.porModalidade, { AD: 15, NEG: 4, PCD: 1 });
  assert.equal(sim.convocacoes[0].resumo.totalConvocados, 20);
  assert.equal(pedidosUnicos(sim).duplicados, 0);
  const ctrl = E.controleAcumulado({
    vagasOficiais: { AD: 15, NEG: 4, PCD: 1 },
    candidatos: candidatos,
    convocacoes: sim.convocacoes
  });
  assert.deepEqual(ctrl.porModalidade.map(function (x) { return x.saldo; }), [0, 0, 0]);
});

test('modo A: T1 oficial mantém negros na ampla sem descontar a reserva', function () {
  function t1(c, vaga, pos, bloco) {
    c.t1Oficial = { ordem: c.classGeral, bloco: bloco, classNoBloco: pos, vaga: vaga, vagaTexto: vaga, posModalidade: pos };
    return c;
  }
  const candidatos = [
    t1(candidato(1, 1, { eNegro: true, segmento: 'Negro' }), 'AD', '1/4', 'NEGRO'),
    t1(candidato(2, 2, { eNegro: true, segmento: 'Negro' }), 'AD', '2/4', 'AMPLA'),
    t1(candidato(3, 3), 'AD', '3/4', 'AMPLA'),
    t1(candidato(4, 4, { eNegro: true, segmento: 'Negro' }), 'NEG', '1/2', 'NEGRO'),
    t1(candidato(5, 5, { ePcD: true, segmento: 'PcD' }), 'PCD', '1/1', 'PCD'),
    candidato(6, 6),
    candidato(7, 7, { eNegro: true, segmento: 'Negro' }),
    candidato(8, 8, { eNegro: true, segmento: 'Negro' })
  ];
  const vagas = { AD: 4, NEG: 2, PCD: 1 };
  const oficial = E.criarConvocacaoT1(candidatos, {
    cidade: 'teste',
    planoOficial: { AD: vagas.AD, NEG: vagas.NEG, PCD: vagas.PCD, total: 7 }
  });
  const t1m = {};
  oficial.alocados.forEach(function (a) { t1m[a.pedido] = a; });
  assert.equal(t1m['1'].modalidade, 'AD');
  assert.equal(t1m['1'].eNegro, true);
  assert.equal(t1m['1'].consumiuVagaReservada, false);
  assert.equal(t1m['1'].posicaoSegmentoTexto, '1/4');
  assert.equal(t1m['1'].posicaoNegraTexto, '1/5');
  assert.match(t1m['1'].justificativa, /Item 74/);
  assert.equal(t1m['4'].modalidade, 'NEG');
  assert.equal(t1m['4'].consumiuVagaReservada, true);
  assert.equal(t1m['4'].posicaoSegmentoTexto, '1/2');
  assert.deepEqual(E.vagasRestantes(vagas, [oficial]), { AD: 1, NEG: 1, PCD: 0, total: 2 });

  const sim = E.gerarSimulacao(candidatos, config({
    modo: 'A',
    quantidadeTurmas: 1,
    quantidadeAmpla: 1,
    totalVagas: 99
  }), { t1: oficial, vagasOficiais: vagas });
  const t2m = {};
  sim.convocacoes[0].alocados.forEach(function (a) { t2m[a.pedido] = a; });
  assert.equal(t2m['6'].modalidade, 'AD');
  assert.equal(t2m['7'].modalidade, 'NEG');
  assert.equal(t2m['7'].consumiuVagaReservada, true);
  assert.equal(t2m['8'], undefined);
  assert.equal(pedidosUnicos({ convocacoes: [oficial].concat(sim.convocacoes) }).duplicados, 0);
  const ctrl = E.controleAcumulado({
    vagasOficiais: vagas,
    candidatos: candidatos,
    convocacoes: [oficial].concat(sim.convocacoes)
  });
  assert.deepEqual(ctrl.porModalidade.map(function (x) { return x.saldo; }), [0, 0, 0]);
});

test('situação da modalidade distingue identidade racial de vaga efetiva', function () {
  const base = { modalidade: 'AD', eNegro: true, ePcD: false };
  assert.equal(E.situacaoModalidade(base), 'Ampla — negro aprovado pela ampla');
  assert.equal(E.consumiuVagaReservada(base), false);
  const reserva = Object.assign({}, base, { modalidade: 'NEG' });
  assert.equal(E.situacaoModalidade(reserva), 'Negro — vaga reservada');
  assert.equal(E.consumiuVagaReservada(reserva), true);
  assert.equal(E.situacaoModalidade({ modalidade: 'AD' }), 'Ampla — vaga de ampla');
  assert.equal(E.consumiuVagaReservada({ modalidade: 'AD', ePcD: true }), false);
  assert.equal(E.consumiuVagaReservada({ modalidade: 'NEG' }), true);
});

test('reservas não preenchidas revertem para a ampla sem ultrapassar o total', function () {
  const candidatos = [
    candidato(1, 1),
    candidato(2, 2, { eNegro: true, segmento: 'Negro' }),
    candidato(3, 3),
    candidato(4, 4)
  ];
  const vagas = { AD: 1, NEG: 2, PCD: 1 };
  const r = E.executarConvocacao(candidatos, config(), {
    plano: plano(vagas), cotas: [vagas]
  });
  assert.equal(r.alocados.length, 4);
  assert.deepEqual(r.resumo.porModalidade, { AD: 3, NEG: 1, PCD: 0 });
  assert.equal(r.resumo.remanescentes, 2);
  assert.ok(r.avisos.some(function (a) { return /revertida/.test(a); }));
});

test('desistentes não são convocados e já convocados não são repetidos', function () {
  const candidatos = [candidato(1, 1, { desistente: true }), candidato(2, 2), candidato(3, 3)];
  const vagas = { AD: 2, NEG: 0, PCD: 0 };
  const r = E.executarConvocacao(candidatos, config(), { plano: plano(vagas), cotas: [vagas] });
  assert.deepEqual(r.alocados.map(function (a) { return a.pedido; }), ['2', '3']);
  assert.equal(r.desistentes.length, 1);

  const r2 = E.executarConvocacao(candidatos, config(), {
    plano: plano(vagas), cotas: [vagas], jaAlocados: ['2']
  });
  assert.deepEqual(r2.alocados.map(function (a) { return a.pedido; }), ['3']);
});

test('a auditoria registra motivo para cada não convocado e para já convocados', function () {
  const candidatos = [candidato(1, 1), candidato(2, 2), candidato(3, 3)];
  const vagas = { AD: 1, NEG: 0, PCD: 0 };
  const r = E.executarConvocacao(candidatos, config(), {
    plano: plano(vagas), cotas: [vagas], jaAlocados: ['1']
  });
  assert.deepEqual(r.alocados.map(function (a) { return a.pedido; }), ['2']);
  assert.deepEqual(r.naoAlocados.map(function (a) { return a.pedido; }), ['3']);
  assert.match(r.naoAlocados[0].motivo, /Classificação geral 3º/);
  const ignorado = E.executarConvocacao(candidatos, config(), {
    plano: plano(vagas), cotas: [vagas], jaAlocados: ['1', '2']
  });
  assert.equal(ignorado.alocados.some(function (a) { return a.pedido === '1' || a.pedido === '2'; }), false);
});

test('a ordem segue a classificação geral (maior nota para menor nota)', function () {
  const candidatos = [
    candidato(3, 3), candidato(1, 1), candidato(2, 2)
  ];
  const vagas = { AD: 3, NEG: 0, PCD: 0 };
  const r = E.executarConvocacao(candidatos, config(), { plano: plano(vagas), cotas: [vagas] });
  assert.deepEqual(r.alocados.map(function (a) { return a.pedido; }), ['1', '2', '3']);
});

test('alterar a quantidade de turmas redistribui as mesmas vagas, sem extras', function () {
  const candidatos = [];
  for (let i = 1; i <= 20; i++) {
    candidatos.push(candidato(i, i, {
      eNegro: i % 3 === 0,
      ePcD: i % 5 === 0,
      segmento: i % 5 === 0 ? 'PcD' : i % 3 === 0 ? 'Negro' : 'Ampla'
    }));
  }
  const opcoes = { vagasOficiais: { AD: 100, NEG: 100, PCD: 100 } };
  const uma = E.gerarSimulacao(candidatos, config({ quantidadeAmpla: 10, quantidadeTurmas: 1 }), opcoes);
  const tres = E.gerarSimulacao(candidatos, config({ quantidadeAmpla: 10, quantidadeTurmas: 3 }), opcoes);

  assert.equal(uma.convocacoes.length, 1);
  assert.equal(tres.convocacoes.length, 3);
  assert.equal(totalAlocados(uma), uma.planoBase.total);
  assert.equal(totalAlocados(tres), uma.planoBase.total);
  assert.equal(totalAlocados(tres), totalAlocados(uma));
  assert.equal(pedidosUnicos(tres).duplicados, 0);
  assert.deepEqual(tres.convocacoes.map(function (c) { return c.rotulo; }), ['T1', 'T2', 'T3']);
  E.ORDEM_MODALIDADES.forEach(function (seg) {
    const soma = tres.cotas.reduce(function (s, cota) { return s + cota[seg]; }, 0);
    assert.equal(soma, tres.planoBase[seg]);
  });
});

test('quatro etapas: Modo A fecha o saldo real e Modo B mantém o total', function () {
  function baseCandidatos() {
    const arr = [];
    for (let i = 1; i <= 400; i++) {
      arr.push(candidato(i, i, {
        eNegro: i % 3 === 0,
        ePcD: i % 5 === 0,
        segmento: i % 5 === 0 ? 'PcD' : i % 3 === 0 ? 'Negro' : 'Ampla'
      }));
    }
    return arr;
  }

  const candidatosA = baseCandidatos();
  [1, 2, 3].forEach(function (pedido, i) {
    candidatosA[pedido - 1].t1Oficial = {
      ordem: i + 1, bloco: i === 0 ? 'NEGRO' : 'AMPLA', classNoBloco: i + 1,
      pedido: String(pedido), nome: candidatosA[pedido - 1].nome,
      nota: candidatosA[pedido - 1].nota, classGeral: pedido,
      segmento: candidatosA[pedido - 1].segmento,
      vaga: i === 0 ? 'NEG' : i === 1 ? 'PCD' : 'AD',
      vagaTexto: 'vaga ' + (i + 1) + '/1',
      posModalidade: (i + 1) + '/1', vagaIndice: i + 1, vagaTotal: 1,
      status: 'T1 — NOMEADO'
    };
  });
  const t1 = E.criarConvocacaoT1(candidatosA, {
    planoOficial: { AD: 1, NEG: 1, PCD: 1, total: 3 }
  });
  const snapshotT1 = t1.alocados.map(function (a) { return [a.pedido, a.modalidade, a.classGeral]; });
  const jaT1 = t1.alocados.map(function (a) { return a.pedido; });

  const saldo = { AD: 199, NEG: 87, PCD: 19 };
  const a = E.gerarSimulacao(candidatosA, config({
    modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 4
  }), { t1: t1, vagasDisponiveis: saldo });
  const b = E.gerarSimulacao(baseCandidatos(), config({
    modo: 'B', quantidadeAmpla: 12, quantidadeTurmas: 4
  }), { vagasOficiais: { AD: 100, NEG: 100, PCD: 100 } });

  assert.deepEqual(t1.alocados.map(function (x) { return [x.pedido, x.modalidade, x.classGeral]; }), snapshotT1);
  assert.deepEqual(a.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3', 'T4', 'T5']);
  assert.deepEqual(b.convocacoes.map(function (c) { return c.rotulo; }), ['T1', 'T2', 'T3', 'T4']);
  assert.deepEqual([a.planoBase.AD, a.planoBase.NEG, a.planoBase.PCD, a.planoBase.total], [199, 87, 19, 305]);

  [{ sim: a, ja: jaT1, limite: saldo }, { sim: b, ja: [], limite: { AD: 100, NEG: 100, PCD: 100 } }].forEach(function (item) {
    const sim = item.sim;
    assert.equal(totalAlocados(sim), sim.planoBase.total);
    assert.equal(pedidosUnicos(sim).duplicados, 0);
    sim.convocacoes.forEach(function (conv) {
      conv.alocados.forEach(function (x) { assert.equal(item.ja.indexOf(x.pedido), -1); });
      const classes = conv.turmas[0].candidatos.map(function (x) { return x.classGeral; });
      assert.deepEqual(classes, classes.slice().sort(function (x, y) { return x - y; }));
    });
    E.ORDEM_MODALIDADES.forEach(function (seg) {
      const intermediarias = sim.cotas.slice(0, 3).reduce(function (s, cota) { return s + cota[seg]; }, 0);
      assert.equal(sim.cotas[3][seg], sim.planoBase[seg] - intermediarias);
      assert.ok(sim.planoBase[seg] <= item.limite[seg]);
      const usado = sim.convocacoes.reduce(function (s, conv) {
        return s + conv.alocados.filter(function (x) { return x.modalidade === seg; }).length;
      }, 0);
      assert.equal(usado, sim.planoBase[seg]);
    });
  });

  // Intermediárias aplicam os percentuais ao total da turma (305/4 = 76 -> 57/15/4).
  [0, 1, 2].forEach(function (i) {
    assert.deepEqual([a.cotas[i].AD, a.cotas[i].NEG, a.cotas[i].PCD], [57, 15, 4]);
  });
  // A última não reaplica percentuais: pega o saldo exato (28/42/7).
  assert.deepEqual([a.cotas[3].AD, a.cotas[3].NEG, a.cotas[3].PCD], [28, 42, 7]);
  assert.notDeepEqual([a.cotas[3].AD, a.cotas[3].NEG, a.cotas[3].PCD],
    E.distribuirSegmentos(a.cotas[3].total, PADRAO, 'comercial'));
});

test('modo A preserva a T1 oficial, rotula T2/T3 e nunca duplica convocados', function () {
  const candidatos = [];
  for (let i = 1; i <= 20; i++) {
    candidatos.push(candidato(i, i, {
      eNegro: i % 4 === 0,
      ePcD: i % 7 === 0,
      segmento: i % 7 === 0 ? 'PcD' : i % 4 === 0 ? 'Negro' : 'Ampla'
    }));
  }
  [1, 5, 9].forEach(function (pedido, i) {
    candidatos[pedido - 1].t1Oficial = {
      ordem: i + 1,
      bloco: i === 1 ? 'NEGRO' : 'AMPLA',
      classNoBloco: i + 1,
      pedido: String(pedido),
      nome: candidatos[pedido - 1].nome,
      nota: candidatos[pedido - 1].nota,
      classGeral: pedido,
      segmento: candidatos[pedido - 1].segmento,
      vaga: i === 1 ? 'NEG' : 'AD',
      vagaTexto: i === 1 ? 'NEGRO vaga 1/1' : 'AMPLA vaga ' + (i + 1) + '/2',
      posModalidade: (i + 1) + '/2',
      vagaIndice: i + 1,
      vagaTotal: 2,
      status: 'T1 — NOMEADO'
    };
  });
  const t1 = E.criarConvocacaoT1(candidatos, {
    planoOficial: { AD: 2, NEG: 1, PCD: 0, total: 3 }
  });
  const snapshot = t1.alocados.map(function (a) {
    return [a.pedido, a.modalidade, a.classGeral, a.justificativa];
  });

  const r = E.gerarSimulacao(candidatos, config({
    modo: 'A', quantidadeAmpla: 6, quantidadeTurmas: 2
  }), {
    t1: t1,
    vagasDisponiveis: { AD: 10, NEG: 5, PCD: 2 }
  });

  assert.deepEqual(t1.alocados.map(function (a) {
    return [a.pedido, a.modalidade, a.classGeral, a.justificativa];
  }), snapshot);
  assert.deepEqual(r.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3']);
  assert.equal(pedidosUnicos(r).duplicados, 0);
  const ja = t1.alocados.map(function (a) { return a.pedido; });
  r.convocacoes.forEach(function (conv) {
    conv.alocados.forEach(function (a) {
      assert.equal(ja.indexOf(a.pedido), -1);
    });
  });
  assert.equal(totalAlocados(r), r.planoBase.total);
});

test('controle acumulado acompanha T1, simuladas, saldo e disponíveis', function () {
  const candidatos = [1, 2, 3, 4, 5, 6].map(function (i) {
    return candidato(i, i, { eNegro: i === 4, ePcD: i === 6 });
  });
  const r = E.gerarSimulacao(candidatos, config({ quantidadeAmpla: 3, quantidadeTurmas: 2 }), {
    vagasOficiais: { AD: 10, NEG: 10, PCD: 10 }
  });
  const cenario = E.novoCenario({
    nome: 'Acumulado', cidade: 'teste', modo: 'B',
    totalCandidatos: candidatos.length, totalDesistentes: 0
  });
  r.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv); });
  const acum = E.controleAcumulado({
    vagasOficiais: { AD: 10, NEG: 10, PCD: 10 },
    candidatos: candidatos,
    convocacoes: cenario.convocacoes
  });
  assert.equal(acum.totais.t1, 0);
  assert.equal(acum.totais.simuladas, totalAlocados(r));
  assert.equal(acum.porTurma.length, 2);
  acum.porModalidade.forEach(function (m) {
    assert.equal(m.saldo, Math.max(0, m.previsto - m.t1 - m.simuladas));
    assert.ok(m.disponiveis >= 0);
  });
});

test('cenário serializa, reidrata turmas, clona, compara e remove a última convocação', function () {
  const candidatos = [1, 2, 3, 4].map(function (i) {
    return candidato(i, i, { eNegro: i === 4 });
  });
  const vagasA = { AD: 4, NEG: 0, PCD: 0 };
  const vagasB = { AD: 3, NEG: 1, PCD: 0 };
  const cenA = E.novoCenario({ nome: 'A', cidade: 'teste', modo: 'B', totalCandidatos: 4 });
  E.adicionarConvocacao(cenA, E.executarConvocacao(candidatos, config(), {
    plano: plano(vagasA), cotas: [vagasA]
  }));
  const cenB = E.novoCenario({ nome: 'B', cidade: 'teste', modo: 'B', totalCandidatos: 4 });
  E.adicionarConvocacao(cenB, E.executarConvocacao(candidatos, config(), {
    plano: plano(vagasB), cotas: [vagasB]
  }));

  const resumo = E.resumoCenario(cenA);
  assert.equal(resumo.totalVagas, 4);
  assert.equal(resumo.totalConvocados, 4);
  assert.equal(resumo.cadastroReserva, 0);

  const voltou = E.desserializarCenario(E.serializarCenario(cenA));
  assert.equal(voltou.convocacoes[0].turmas[0].candidatos.length, 4);
  const clone = E.clonarCenario(voltou, 'Cópia');
  assert.notEqual(clone.id, voltou.id);
  assert.equal(clone.convocacoes.length, 1);
  assert.equal(E.removerUltimaConvocacao(clone).numero, 1);
  assert.equal(clone.convocacoes.length, 0);

  const comp = E.compararCenarios([cenA, cenB]);
  assert.equal(comp.comparacoes.length, 1);
  assert.equal(comp.comparacoes[0].diferencas.AD, -1);
  assert.equal(comp.comparacoes[0].diferencas.NEG, 1);
  assert.equal(comp.comparacoes[0].mudaramModalidade[0].pedido, '4');
});

test('vagas restantes da T1 consideram a modalidade efetiva publicada', function () {
  const t1 = {
    tipo: 'T1_OFICIAL',
    alocados: [
      { modalidade: 'AD' }, { modalidade: 'AD' }, { modalidade: 'AD' },
      { modalidade: 'NEG' }, { modalidade: 'PCD' }
    ],
    plano: { segments: [] }
  };
  assert.deepEqual(E.vagasRestantes({ AD: 10, NEG: 5, PCD: 2 }, [t1]), {
    AD: 7, NEG: 4, PCD: 1, total: 12
  });
});

test('código-fonte não contém opções das regras removidas', function () {
  ['../simulacao/engine.js', '../simulacao/ui.js', '../simulacao/simulacao.css'].forEach(function (rel) {
    const conteudo = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    assert.doesNotMatch(conteudo, /mulher|feminina|sexo/i, rel);
    assert.doesNotMatch(conteudo, /CRITERIOS|METODOS_TURMAS|vagasPorSegmento|tamanhosTurmas|metodoTurmas|baseReserva/i, rel);
  });
});
