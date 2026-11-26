'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../simulacao/engine.js');

function candidato(pedido, classGeral, extras) {
  return Object.assign({
    cidade: 'teste',
    pedido: String(pedido),
    nome: 'Candidato ' + pedido,
    ordem: classGeral,
    classGeral: classGeral,
    nota: 300 - classGeral,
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
    vagasTotais: 4,
    percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 0 },
    arredondamento: 'comercial',
    quantidadeTurmas: 1,
    metodoTurmas: 'personalizada',
    tamanhosTurmas: [4],
    excluirDesistentes: true
  }, extras || {});
}

function porPedido(resultado) {
  const mapa = {};
  resultado.alocados.forEach(function (a) { mapa[a.pedido] = a; });
  return mapa;
}

test('distribui as vagas oficiais de Fortaleza em 510/136/34', function () {
  assert.deepEqual(E.distribuirSegmentos(680, { ampla: 75, negros: 20, pcd: 5 }, 'comercial'), [510, 136, 34]);
  assert.deepEqual(E.distribuirSegmentos(142, { ampla: 75, negros: 20, pcd: 5 }, 'comercial'), [107, 28, 7]);
});

test('arredondamento comercial do item 72.1 trata a ampla como resíduo', function () {
  assert.deepEqual(E.distribuirSegmentos(7, { ampla: 75, negros: 20, pcd: 5 }, 'comercial'), [6, 1, 0]);
  assert.deepEqual(E.distribuirSegmentos(8, { ampla: 75, negros: 20, pcd: 5 }, 'comercial'), [6, 2, 0]);
  assert.deepEqual(E.distribuirSegmentos(10, { ampla: 75, negros: 20, pcd: 5 }, 'comercial'), [7, 2, 1]);
});

test('todos os métodos de distribuição somam exatamente o total', function () {
  const metodos = ['comercial', 'baixo', 'cima', 'maiorResto'];
  [0, 1, 2, 3, 7, 10, 34, 136, 142, 680, 1001].forEach(function (total) {
    metodos.forEach(function (metodo) {
      const r = E.distribuirSegmentos(total, { ampla: 75, negros: 20, pcd: 5 }, metodo);
      assert.equal(r.reduce(function (a, b) { return a + b; }, 0), total, metodo + ' total ' + total);
      assert.ok(r.every(function (x) { return x >= 0; }), metodo + ' total ' + total + ' sem negativos');
    });
  });
});

test('reserva de mulheres fica dentro de cada segmento, sem criar quarta modalidade', function () {
  const plano = E.calcularPlanoVagas(config({
    vagasTotais: 680,
    percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 },
    baseReservaMulheres: 'segmento',
    metodoTurmas: 'personalizada',
    tamanhosTurmas: [680]
  }));
  assert.equal(plano.segments.length, 3);
  assert.deepEqual(plano.segments.map(function (s) { return s.vagas; }), [510, 136, 34]);
  assert.deepEqual(plano.segments.map(function (s) { return s.vagasMulheres; }), [128, 34, 9]);
  assert.equal(plano.reservaMulheresTotal, 171);
  plano.segments.forEach(function (s) {
    assert.ok(s.vagasMulheres <= s.vagas);
    assert.equal(s.vagasMulheres + s.vagasGerais, s.vagas);
  });
});

test('reserva de mulheres pela base total rateia 25% do total entre os segmentos', function () {
  const plano = E.calcularPlanoVagas(config({
    vagasTotais: 680,
    percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 },
    baseReservaMulheres: 'total'
  }));
  assert.equal(plano.reservaMulheresTotal, 170);
  assert.deepEqual(plano.segments.map(function (s) { return s.vagasMulheres; }), [128, 34, 8]);
  assert.equal(plano.segments.reduce(function (a, s) { return a + s.vagasMulheres; }, 0), 170);
});

test('valida percentuais, soma de segmentos e turmas personalizadas', function () {
  assert.equal(E.validarConfig(config({ percentuais: { ampla: 70, negros: 20, pcd: 5, mulheres: 0 } })).ok, false);
  assert.equal(E.validarConfig(config({ vagasPorSegmento: { AD: 2, NEG: 1, PCD: 0 } })).ok, false);
  assert.equal(E.validarConfig(config({ quantidadeTurmas: 2, tamanhosTurmas: [4] })).ok, false);
  assert.equal(E.validarConfig(config({ percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 } })).avisos.some(function (a) {
    return /sexo/i.test(a);
  }), true);
});

test('item 74/144: negro aprovado dentro da ampla não consome vaga reservada', function () {
  const candidatos = [
    candidato(1, 1, { eNegro: true, segmento: 'Negro' }),
    candidato(2, 2, { eNegro: true, segmento: 'Negro' }),
    candidato(3, 3, { eNegro: true, segmento: 'Negro' }),
    candidato(4, 4),
    candidato(5, 5, { ePcD: true, segmento: 'PcD' })
  ];
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 2, NEG: 1, PCD: 1 },
    tamanhosTurmas: [4]
  }), {});
  const m = porPedido(r);
  assert.equal(m['1'].modalidade, 'AD');
  assert.equal(m['2'].modalidade, 'AD');
  assert.equal(m['3'].modalidade, 'NEG');
  assert.equal(m['5'].modalidade, 'PCD');
  assert.equal(m['4'], undefined);
  assert.deepEqual(r.resumo.porModalidade, { AD: 2, NEG: 1, PCD: 1 });
});

test('dupla elegibilidade respeita a prioridade configurada entre negro e PcD', function () {
  const candidatos = [
    candidato(1, 1, { eNegro: true, ePcD: true, segmento: 'PcD e Negro' }),
    candidato(2, 2, { eNegro: true, segmento: 'Negro' }),
    candidato(3, 3, { ePcD: true, segmento: 'PcD' })
  ];
  const base = {
    vagasTotais: 2,
    vagasPorSegmento: { AD: 0, NEG: 1, PCD: 1 },
    tamanhosTurmas: [2]
  };
  const neg = porPedido(E.executarConvocacao(candidatos, config(Object.assign({ prioridadeDupla: 'NEG' }, base)), {}));
  assert.equal(neg['1'].modalidade, 'NEG');
  assert.equal(neg['3'].modalidade, 'PCD');
  assert.equal(neg['2'], undefined);

  const pcd = porPedido(E.executarConvocacao(candidatos, config(Object.assign({ prioridadeDupla: 'PCD' }, base)), {}));
  assert.equal(pcd['1'].modalidade, 'PCD');
  assert.equal(pcd['2'].modalidade, 'NEG');
  assert.equal(pcd['3'], undefined);
});

test('reserva de mulher beneficia candidata fora do corte geral sem aumentar vagas', function () {
  const candidatos = [
    candidato(1, 1), candidato(2, 2), candidato(3, 3),
    candidato(4, 4, { segmento: 'Ampla' }),
    candidato(5, 5), candidato(6, 6)
  ];
  const cfg = config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 4, NEG: 0, PCD: 0 },
    percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 },
    baseReservaMulheres: 'segmento',
    tamanhosTurmas: [4]
  });
  const r = E.executarConvocacao(candidatos, cfg, { sexoPorPedido: { '4': 'F' } });
  const m = porPedido(r);
  assert.equal(r.alocados.length, 4);
  assert.equal(m['4'].submodalidade, 'MULHER');
  assert.equal(m['4'].vagaTexto, 'Ampla 1/1');
  assert.equal(m['5'], undefined);
  assert.equal(r.resumo.mulheres, 1);
});

test('vaga de mulher não preenchida reverte ao pool do próprio segmento', function () {
  const candidatos = [candidato(1, 1), candidato(2, 2), candidato(3, 3), candidato(4, 4), candidato(5, 5)];
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 4, NEG: 0, PCD: 0 },
    percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 },
    baseReservaMulheres: 'segmento',
    tamanhosTurmas: [4]
  }), {});
  assert.equal(r.alocados.length, 4);
  assert.ok(r.alocados.every(function (a) { return a.submodalidade === 'GERAL'; }));
  assert.ok(r.avisos.some(function (a) { return /não preencheu 1 vaga/.test(a); }));
  assert.ok(r.avisos.some(function (a) { return /Nenhuma candidata mulher/.test(a); }));
});

test('vagas de negro e PcD não ocupadas revertem para a ampla (itens 71 e 76)', function () {
  const candidatos = [
    candidato(1, 1),
    candidato(2, 2, { eNegro: true, segmento: 'Negro' }),
    candidato(3, 3),
    candidato(4, 4)
  ];
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 1, NEG: 2, PCD: 1 },
    tamanhosTurmas: [4]
  }), {});
  assert.equal(r.alocados.length, 4);
  assert.deepEqual(r.resumo.porModalidade, { AD: 3, NEG: 1, PCD: 0 });
  assert.equal(r.resumo.remanescentes, 2);
  assert.ok(r.avisos.some(function (a) { return /revertida/.test(a); }));
});

test('desistentes não são convocados e já convocados não são repetidos', function () {
  const candidatos = [candidato(1, 1, { desistente: true }), candidato(2, 2), candidato(3, 3)];
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 2,
    vagasPorSegmento: { AD: 2, NEG: 0, PCD: 0 },
    tamanhosTurmas: [2]
  }), {});
  assert.deepEqual(r.alocados.map(function (a) { return a.pedido; }), ['2', '3']);
  assert.equal(r.desistentes.length, 1);

  const r2 = E.executarConvocacao(candidatos, config({
    vagasTotais: 2,
    vagasPorSegmento: { AD: 2, NEG: 0, PCD: 0 },
    tamanhosTurmas: [2]
  }), { jaAlocados: ['2'] });
  assert.deepEqual(r2.alocados.map(function (a) { return a.pedido; }), ['3']);
  assert.equal(r2.alocados.length, 1);
});

test('turmas somam todos os convocados, sem duplicidade, e preservam as modalidades', function () {
  const candidatos = [];
  for (let i = 1; i <= 10; i++) {
    candidatos.push(candidato(i, i, {
      eNegro: i % 3 === 0,
      ePcD: i % 5 === 0,
      segmento: i % 5 === 0 ? 'PcD' : i % 3 === 0 ? 'Negro' : 'Ampla'
    }));
  }
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 10,
    vagasPorSegmento: { AD: 6, NEG: 3, PCD: 1 },
    quantidadeTurmas: 3,
    metodoTurmas: 'proporcional',
    tamanhosTurmas: null
  }), {});
  assert.equal(r.turmas.length, 3);
  assert.equal(r.turmas.reduce(function (a, t) { return a + t.candidatos.length; }, 0), 10);
  const vistos = {};
  r.turmas.forEach(function (t) {
    assert.equal(t.resumo.total, t.candidatos.length);
    assert.equal(t.resumo.AD + t.resumo.NEG + t.resumo.PCD, t.resumo.total);
    t.candidatos.forEach(function (a) {
      assert.equal(vistos[a.pedido], undefined);
      vistos[a.pedido] = true;
    });
  });
  assert.equal(Object.keys(vistos).length, 10);
});

test('turmas personalizadas são ajustadas e turmas vazias são permitidas', function () {
  const candidatos = [1, 2, 3, 4, 5].map(function (i) { return candidato(i, i); });
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 5,
    vagasPorSegmento: { AD: 5, NEG: 0, PCD: 0 },
    quantidadeTurmas: 2,
    metodoTurmas: 'personalizada',
    tamanhosTurmas: [3, 1]
  }), {});
  assert.equal(r.turmas.reduce(function (a, t) { return a + t.tamanho; }, 0), 5);
  assert.ok(r.avisos.some(function (a) { return /ajustados/.test(a); }));

  const r2 = E.executarConvocacao(candidatos, config({
    vagasTotais: 5,
    vagasPorSegmento: { AD: 5, NEG: 0, PCD: 0 },
    quantidadeTurmas: 20,
    metodoTurmas: 'igualitaria',
    tamanhosTurmas: null
  }), {});
  assert.equal(r2.turmas.length, 20);
  assert.equal(r2.turmas.reduce(function (a, t) { return a + t.candidatos.length; }, 0), 5);
  assert.ok(r2.avisos.some(function (a) { return /mais turmas/.test(a); }));
});

test('cenário serializa, reidrata turmas, clona e remove a última convocação', function () {
  const candidatos = [1, 2, 3, 4].map(function (i) { return candidato(i, i); });
  const r = E.executarConvocacao(candidatos, config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 4, NEG: 0, PCD: 0 },
    quantidadeTurmas: 2,
    metodoTurmas: 'proporcional'
  }), {});
  const cen = E.novoCenario({ nome: 'Teste', cidade: 'teste', modo: 'B', totalCandidatos: 10, totalDesistentes: 1 });
  E.adicionarConvocacao(cen, r);
  assert.equal(cen.convocacoes.length, 1);
  const resumo = E.resumoCenario(cen);
  assert.equal(resumo.totalVagas, 4);
  assert.equal(resumo.totalConvocados, 4);
  assert.equal(resumo.cadastroReserva, 5);

  const json = E.serializarCenario(cen);
  const voltou = E.desserializarCenario(json);
  assert.equal(voltou.convocacoes.length, 1);
  assert.equal(voltou.convocacoes[0].turmas[0].candidatos.length, voltou.convocacoes[0].turmas[0].tamanho);
  assert.equal(voltou.convocacoes[0].turmas.reduce(function (a, t) { return a + t.candidatos.length; }, 0), 4);

  const clone = E.clonarCenario(voltou, 'Cópia');
  assert.notEqual(clone.id, voltou.id);
  assert.equal(clone.nome, 'Cópia');
  assert.equal(clone.convocacoes.length, 1);

  const removida = E.removerUltimaConvocacao(clone);
  assert.equal(removida.numero, 1);
  assert.equal(clone.convocacoes.length, 0);
});

test('compara cenários com entradas, saídas, mudança de modalidade e diferenças', function () {
  const candidatos = [
    candidato(1, 1), candidato(2, 2), candidato(3, 3),
    candidato(4, 4, { eNegro: true, segmento: 'Negro' })
  ];
  const cfgA = config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 4, NEG: 0, PCD: 0 },
    quantidadeTurmas: 2,
    metodoTurmas: 'igualitaria'
  });
  const cfgB = config({
    vagasTotais: 4,
    vagasPorSegmento: { AD: 3, NEG: 1, PCD: 0 },
    quantidadeTurmas: 2,
    metodoTurmas: 'igualitaria'
  });
  const a = E.novoCenario({ nome: 'A', cidade: 'teste', modo: 'B', totalCandidatos: 4 });
  E.adicionarConvocacao(a, E.executarConvocacao(candidatos, cfgA, {}));
  const b = E.novoCenario({ nome: 'B', cidade: 'teste', modo: 'B', totalCandidatos: 4 });
  E.adicionarConvocacao(b, E.executarConvocacao(candidatos, cfgB, {}));

  const comp = E.compararCenarios([a, b]);
  assert.equal(comp.comparacoes.length, 1);
  const c = comp.comparacoes[0];
  assert.equal(c.diferencas.AD, -1);
  assert.equal(c.diferencas.NEG, 1);
  assert.equal(c.diferencas.convocados, 0);
  assert.equal(c.mudaramModalidade.length, 1);
  assert.equal(c.mudaramModalidade[0].pedido, '4');
  assert.equal(c.mudaramModalidade[0].de, 'AD');
  assert.equal(c.mudaramModalidade[0].para, 'NEG');

  const cfgC = config({
    vagasTotais: 3,
    vagasPorSegmento: { AD: 3, NEG: 0, PCD: 0 },
    quantidadeTurmas: 2,
    metodoTurmas: 'igualitaria'
  });
  const d = E.novoCenario({ nome: 'C', cidade: 'teste', modo: 'B', totalCandidatos: 4 });
  E.adicionarConvocacao(d, E.executarConvocacao(candidatos, cfgC, {}));
  const comp2 = E.compararCenarios([a, d]);
  assert.equal(comp2.comparacoes[0].sairam.length, 1);
  assert.equal(comp2.comparacoes[0].diferencas.vagas, -1);
  assert.equal(comp2.comparacoes[0].diferencas.cadastroReserva, 1);
});

test('vagas restantes da T1 oficial consideram a modalidade efetiva publicada', function () {
  const t1 = {
    tipo: 'T1_OFICIAL',
    alocados: [
      { modalidade: 'AD' }, { modalidade: 'AD' }, { modalidade: 'AD' },
      { modalidade: 'NEG' }, { modalidade: 'PCD' }
    ],
    plano: { segments: [] }
  };
  const rest = E.vagasRestantes({ AD: 10, NEG: 5, PCD: 2 }, [t1]);
  assert.deepEqual(rest, { AD: 7, NEG: 4, PCD: 1, total: 12 });
});
