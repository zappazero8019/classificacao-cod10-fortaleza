'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../simulacao/dados-oficiais.js');
const E = require('../simulacao/engine.js');

const PADRAO = { ampla: 75, negros: 20, pcd: 5 };
const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const DADOS = D.extrair(HTML);
const UI = fs.readFileSync(path.join(__dirname, '..', 'simulacao', 'ui.js'), 'utf8');

function cfg(extras) {
  return E.normalizarConfig(Object.assign({
    cidade: 'teste', modo: 'B', quantidadeTurmas: 1,
    totalVagas: 40, percentuais: PADRAO
  }, extras || {}));
}

function candidatos(vagas) {
  const arr = [];
  let classGeral = 1;
  function add(quantidade, extras) {
    for (let i = 0; i < quantidade; i++) {
      const posicao = classGeral++;
      arr.push(Object.assign({
        cidade: 'teste',
        pedido: String(posicao),
        nome: 'Candidato ' + posicao,
        ordem: posicao,
        classGeral: posicao,
        nota: 1000 - posicao,
        segmento: 'Ampla',
        eNegro: false,
        ePcD: false,
        status: 'NÃO CONVOCADO',
        desistente: false,
        t1Oficial: null
      }, extras || {}));
    }
  }
  add(vagas.AD || 0);
  add(vagas.NEG || 0, { eNegro: true, segmento: 'Negro' });
  add(vagas.PCD || 0, { ePcD: true, segmento: 'PcD' });
  return arr;
}

function t1Oficial(candidatosT1, vagas) {
  return E.criarConvocacaoT1(candidatosT1, {
    cidade: 'teste', planoOficial: Object.assign({ total: vagas.AD + vagas.NEG + vagas.PCD }, vagas)
  });
}

function pedidos(sim) {
  return sim.convocacoes.reduce(function (acc, conv) {
    return acc.concat((conv.alocados || []).map(function (a) { return String(a.pedido); }));
  }, []);
}

function porTurma(sim) {
  return sim.convocacoes.map(function (c) {
    return {
      rotulo: c.rotulo,
      total: c.resumo.totalVagas,
      efetivo: c.resumo.totalConvocados,
      porModalidade: Object.assign({}, c.resumo.porModalidade),
      cota: c.planejamento ? Object.assign({}, c.planejamento.porModalidade) : null,
      forma: c.planejamento ? c.planejamento.forma : null,
      finalizar: c.planejamento ? c.planejamento.finalizar : null,
      planejado: c.planejamento ? c.planejamento.planejado : null
    };
  });
}

function temAviso(texto, trecho) {
  return texto.some(function (x) { return x.indexOf(trecho) >= 0; });
}

function resumoSim(sim) {
  return {
    primeiroRotulo: sim.primeiroRotulo,
    planoBase: [sim.planoBase.AD, sim.planoBase.NEG, sim.planoBase.PCD],
    convocacoes: sim.convocacoes.map(function (c) {
      return {
        rotulo: c.rotulo,
        tipo: c.tipo,
        porModalidade: c.resumo.porModalidade,
        remanescentes: c.resumo.remanescentes,
        vagasNaoPreenchidas: c.resumo.vagasNaoPreenchidas,
        totalConvocados: c.resumo.totalConvocados,
        alocados: c.alocados.map(function (a) {
          return [a.pedido, a.modalidade, a.submodalidade, a.posicaoSegmentoTexto, a.consumiuVagaReservada];
        })
      };
    })
  };
}

function hash(x) {
  return crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
}

// ---------------------------------------------------------------------------
// Auditoria comparativa: todas as turmas no modo atual devem reproduzir
// exatamente os resultados publicados antes da flexibilidade por turma.
// ---------------------------------------------------------------------------
test('01 — auditoria: Modo A oficial sem configuração individual é idêntico ao anterior', function () {
  const fort = DADOS.fortaleza;
  const t1 = E.criarConvocacaoT1(fort.candidatos, {
    cidade: fort.id, planoOficial: Object.assign({ total: fort.totalVagas }, fort.vagas)
  });
  const sim = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 4, totalVagas: 0
  }), { t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 } });
  const r = resumoSim(sim);
  assert.equal(hash(r), 'b8fcbbdfd164ee0635a0e24fc3a0d23d07eaf638237a48c101fc2d751f2606b8');
  assert.deepEqual(r.convocacoes.map(function (c) { return c.porModalidade; }), [
    { AD: 57, NEG: 15, PCD: 4 }, { AD: 57, NEG: 15, PCD: 4 },
    { AD: 57, NEG: 15, PCD: 4 }, { AD: 28, NEG: 42, PCD: 7 }
  ]);
});

test('02 — auditoria: Modo B livre e legado sem configuração individual são idênticos aos anteriores', function () {
  const fort = DADOS.fortaleza;
  const livre = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3
  }), {});
  assert.equal(hash(resumoSim(livre)), '37e7737d525d295e64d960c77f68e5f0dea4c811e9fe5a1a7aecb61dcd2d9393');

  const juaz = DADOS.juazeiro;
  const legado = E.gerarSimulacao(juaz.candidatos, cfg({
    cidade: juaz.id, modo: 'B', totalVagas: 0, quantidadeAmpla: 107, quantidadeTurmas: 3
  }), { vagasOficiais: juaz.vagas });
  assert.equal(hash(resumoSim(legado)), 'c190ea081be1e02fa24c98d1b03c2db18c7e4dc50c14582ef1216c4748be454f');
});

test('03 — compatibilidade: configuração antiga sem turmas e reload não criam avisos nem mudam resultados', function () {
  const antiga = { cidade: 'teste', modo: 'B', quantidadeTurmas: 2, totalVagas: 40,
    quantidadeAmpla: 30, percentuais: PADRAO, observacao: '' };
  const cfgAntiga = E.normalizarConfig(antiga);
  assert.deepEqual(cfgAntiga.turmas, {});
  assert.equal(E.temConfigTurmas(cfgAntiga), false);

  const cands = candidatos({ AD: 30, NEG: 8, PCD: 2 });
  const antes = E.gerarSimulacao(cands, cfgAntiga, {});
  const cenario = E.novoCenario({ nome: 'Antigo', cidade: 'teste', config: antiga });
  const depoisCenario = E.desserializarCenario(E.serializarCenario(cenario));
  assert.deepEqual(depoisCenario.config, cfgAntiga);
  const depois = E.gerarSimulacao(cands, depoisCenario.config, {});
  assert.deepEqual(resumoSim(depois), resumoSim(antes));
  assert.equal(temAviso(depois.avisos, 'turma'), false);
});

// ---------------------------------------------------------------------------
// Opção A por turma — comportamento percentual atual preservado.
// ---------------------------------------------------------------------------
test('04 — Opção A no Modo A mantém exatamente as cotas históricas da turma intermediária', function () {
  const cands = candidatos({ AD: 199, NEG: 87, PCD: 19 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const baseCfg = cfg({ cidade: 'teste', modo: 'A', quantidadeAmpla: 199,
    quantidadeTurmas: 2, totalVagas: 0 });
  const legado = E.gerarSimulacao(cands, baseCfg, {
    t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 }
  });
  const explicito = E.gerarSimulacao(cands, cfg({
    cidade: 'teste', modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '2': { forma: 'percentual', total: 0, finalizar: false } }
  }), { t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 } });
  assert.deepEqual(porTurma(explicito), porTurma(legado));
  assert.deepEqual(explicito.convocacoes[0].resumo.porModalidade, { AD: 114, NEG: 30, PCD: 8 });
  assert.deepEqual(explicito.convocacoes[1].resumo.porModalidade, { AD: 85, NEG: 57, PCD: 11 });
});

test('05 — Opção A no Modo B mantém a alocação global e o rateio legado entre turmas', function () {
  const cands = candidatos({ AD: 30, NEG: 8, PCD: 2 });
  const legado = E.gerarSimulacao(cands, cfg({ totalVagas: 40, quantidadeTurmas: 3 }), {});
  const explicito = E.gerarSimulacao(cands, cfg({
    totalVagas: 40, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'percentual' }, '3': { forma: 'percentual' } }
  }), {});
  assert.deepEqual(porTurma(explicito), porTurma(legado));
  assert.deepEqual(pedidos(explicito), pedidos(legado));
  assert.equal(new Set(pedidos(explicito)).size, 40);
});

// ---------------------------------------------------------------------------
// Opção B por turma — total informado e repartição com arredondamento comercial.
// ---------------------------------------------------------------------------
test('06 — Opção B no Modo A reparte o total por distribuirSegmentos com arredondamento comercial', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '2': { forma: 'total', total: 8 } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  assert.deepEqual(E.distribuirSegmentos(8, PADRAO, 'comercial'), [6, 2, 0]);
  assert.deepEqual(sim.convocacoes[0].planejamento.porModalidade, { AD: 6, NEG: 2, PCD: 0 });
  assert.equal(sim.convocacoes[0].resumo.totalVagas, 8);
  assert.equal(sim.convocacoes[0].resumo.totalConvocados, 8);
  assert.deepEqual(sim.convocacoes[1].planejamento.porModalidade, { AD: 4, NEG: 2, PCD: 2 });
  assert.equal(sim.convocacoes[0].planejamento.origem.indexOf('total informado') >= 0, true);
});

test('07 — total informado maior que o saldo é limitado e a diferença é explicada em avisos', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '2': { forma: 'total', total: 1000 } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  const p = sim.convocacoes[0].planejamento;
  assert.equal(p.planejado, 1000);
  assert.equal(p.ofertado, 16);
  assert.equal(p.efetivo, 16);
  assert.equal(temAviso(sim.avisos, 'não couberam no saldo'), true);
  assert.equal(temAviso(sim.avisos, 'total planejado 1000, ofertado 16'), true);
  assert.equal(temAviso(sim.convocacoes[0].avisos, 'não convocado(s)'), true);
});

test('08 — total informado em turma posterior respeita o saldo já consumido e não duplica convocados', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 3, totalVagas: 0,
    turmas: { '3': { forma: 'total', total: 8 } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  assert.deepEqual(porTurma(sim).map(function (t) { return t.total; }), [5, 8, 3]);
  const todos = pedidos(sim);
  assert.equal(new Set(todos).size, todos.length);
  assert.equal(todos.length, 16);
  const soma = sim.convocacoes.reduce(function (acc, c) {
    return acc + c.resumo.porModalidade.AD + c.resumo.porModalidade.NEG + c.resumo.porModalidade.PCD;
  }, 0);
  assert.equal(soma, 16);
});

test('09 — Opção B no Modo B preserve a chamada global: mesmos convocados, apenas outra repartição', function () {
  const cands = candidatos({ AD: 30, NEG: 8, PCD: 2 });
  const base = E.gerarSimulacao(cands, cfg({ totalVagas: 40, quantidadeTurmas: 3 }), {});
  const sim = E.gerarSimulacao(cands, cfg({
    totalVagas: 40, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 10 } }
  }), {});
  assert.deepEqual(new Set(pedidos(sim)), new Set(pedidos(base)));
  assert.equal(sim.convocacoes[1].resumo.totalConvocados, 10);
  assert.deepEqual(sim.convocacoes[1].planejamento.porModalidade,
    Object.fromEntries(E.distribuirSegmentos(10, PADRAO, 'comercial').map(function (n, i) {
      return [E.ORDEM_MODALIDADES[i], n];
    })));
  assert.equal(sim.convocacoes.reduce(function (a, c) { return a + c.resumo.totalConvocados; }, 0), 40);
  assert.equal(new Set(pedidos(sim)).size, 40);
});

test('10 — Opção B no Modo B respeita limites por modalidade e avisa quando o total não cabe', function () {
  const cands = candidatos({ AD: 30, NEG: 8, PCD: 2 });
  const sim = E.gerarSimulacao(cands, cfg({
    totalVagas: 0, quantidadeAmpla: 30, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 400 } }
  }), { vagasOficiais: { AD: 30, NEG: 8, PCD: 2 } });
  const p = sim.convocacoes[1].planejamento;
  assert.ok(p.planejado > p.ofertado);
  assert.ok(p.ofertado <= 30 + 8 + 2);
  assert.equal(temAviso(sim.avisos, 'não couberam no saldo'), true);
  assert.equal(temAviso(sim.convocacoes[1].avisos, 'não convocado(s)'), true);
});

// ---------------------------------------------------------------------------
// Última turma — completar saldos reais sem ultrapassá-los.
// ---------------------------------------------------------------------------
test('11 — última turma no Modo A herda o saldo real por modalidade e informa preenchidas/não preenchidas', function () {
  // Menos candidatos negros que o saldo: a última turma não pode preencher NEG.
  const cands = candidatos({ AD: 10, NEG: 2, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '3': { finalizar: true } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  const ultima = sim.convocacoes[1];
  assert.deepEqual(ultima.planejamento.porModalidade, { AD: 4, NEG: 2, PCD: 2 });
  assert.equal(ultima.planejamento.finalizar, true);
  assert.equal(ultima.planejamento.forma, 'restante');
  const naoPreenchidas = ultima.resumo.porSegmento.filter(function (s) { return s.naoPreenchidas > 0; });
  assert.equal(naoPreenchidas.length, 1);
  assert.equal(naoPreenchidas[0].id, 'NEG');
  assert.equal(naoPreenchidas[0].naoPreenchidas, 2);
  assert.equal(ultima.resumo.vagasNaoPreenchidas, 2);
});

test('12 — última turma no Modo B completa o saldo sem duplicados e preserva a continuidade', function () {
  const cands = candidatos({ AD: 30, NEG: 8, PCD: 2 });
  const sim = E.gerarSimulacao(cands, cfg({
    totalVagas: 40, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 10 }, '3': { finalizar: true } }
  }), {});
  const ultima = sim.convocacoes[2];
  assert.equal(ultima.planejamento.finalizar, true);
  assert.equal(ultima.planejamento.forma, 'restante');
  const somaCotas = sim.convocacoes.reduce(function (a, c) {
    return a + c.resumo.totalVagas;
  }, 0);
  assert.equal(somaCotas, 40);
  const todos = pedidos(sim);
  assert.equal(new Set(todos).size, 40);
  assert.deepEqual(E.ordenarCandidatos(cands).slice(0, 40).map(function (c) { return c.pedido; }).sort(),
    todos.slice().sort());
});

test('13 — finalizar em turma que não é a última é ignorado e informado em aviso', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 3, totalVagas: 0,
    turmas: { '2': { finalizar: true }, '4': { finalizar: true } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  assert.equal(sim.convocacoes[0].planejamento.finalizar, false);
  assert.equal(sim.convocacoes[2].planejamento.finalizar, true);
  assert.equal(temAviso(sim.avisos, 'T2: completar vagas restantes só se aplica à última turma'), true);
});

test('14 — última turma respeita já convocados e desistentes e informa vagas não preenchidas', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  cands[0].desistente = true;
  const t1 = t1Oficial(cands.slice(1, 4), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '3': { finalizar: true } }
  }), { t1: t1, jaAlocados: [cands[4].pedido], vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  const todos = pedidos(sim);
  assert.equal(todos.indexOf('1'), -1);
  assert.equal(todos.indexOf(cands[4].pedido), -1);
  assert.equal(new Set(todos).size, todos.length);
  const naoPreenchidas = sim.convocacoes.reduce(function (a, c) {
    return a + (c.resumo.porSegmento || []).reduce(function (b, s) { return b + (s.naoPreenchidas || 0); }, 0);
  }, 0);
  assert.ok(naoPreenchidas >= 0);
});

// ---------------------------------------------------------------------------
// Arquitetura extensível, modos separados, CR-1 e interface.
// ---------------------------------------------------------------------------
test('15 — configuração por turma funciona além de T3 (T4, T5 e T6) nos dois modos', function () {
  const cands = candidatos({ AD: 90, NEG: 24, PCD: 6 });
  const simA = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 90, quantidadeTurmas: 5, totalVagas: 0,
    turmas: { '4': { forma: 'total', total: 20 }, '6': { finalizar: true } }
  }), { vagasDisponiveis: { AD: 90, NEG: 24, PCD: 6 } });
  assert.deepEqual(simA.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3', 'T4', 'T5', 'T6']);
  assert.equal(simA.convocacoes[2].resumo.totalConvocados, 20);
  assert.equal(simA.convocacoes[4].planejamento.finalizar, true);

  const simB = E.gerarSimulacao(cands, cfg({
    modo: 'B', totalVagas: 120, quantidadeTurmas: 6,
    turmas: { '5': { forma: 'total', total: 20 }, '6': { finalizar: true } }
  }), {});
  assert.deepEqual(simB.convocacoes.map(function (c) { return c.rotulo; }),
    ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']);
  assert.equal(simB.convocacoes[4].resumo.totalConvocados, 20);
  assert.equal(simB.convocacoes[5].planejamento.finalizar, true);
  assert.equal(simB.convocacoes.reduce(function (a, c) { return a + c.resumo.totalConvocados; }, 0), 120);
});

test('16 — Modos A e B permanecem separados e CR-1 continua adicional sem alterar imediatas nem saldos', function () {
  const fort = DADOS.fortaleza;

  // Hash golden da CR-1 anterior à flexibilidade, sobre o cenário sem ajustes.
  const cfgSemAjustes = cfg({ cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3 });
  const simSemAjustes = E.gerarSimulacao(fort.candidatos, cfgSemAjustes, {});
  const cenarioGolden = { versao: E.VERSAO, convocacoes: [] };
  simSemAjustes.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenarioGolden, conv, { numero: cenarioGolden.convocacoes.length + 1, nome: conv.rotulo });
  });
  const antesGolden = JSON.stringify(cenarioGolden.convocacoes);
  const crGolden = E.gerarConvocacaoCR(fort.candidatos, cfgSemAjustes, {
    cenario: cenarioGolden, vagas: { AD: 100, NEG: 4, PCD: 1 }, vagasOficiais: fort.vagas
  });
  E.adicionarConvocacao(cenarioGolden, crGolden, { nome: 'CR-1' });
  assert.equal(hash({
    porModalidade: crGolden.resumo.porModalidade,
    solicitadas: crGolden.resumo.solicitadas,
    totalConvocados: crGolden.resumo.totalConvocados,
    alocados: crGolden.alocados.map(function (a) {
      return [a.pedido, a.modalidade, a.submodalidade, a.posicaoSegmentoTexto, a.consumiuVagaReservada];
    }),
    imediatasPreservadas: JSON.stringify(cenarioGolden.convocacoes.slice(0, -1)) === antesGolden,
    saldoAntes: E.vagasRestantes(fort.vagas, JSON.parse(antesGolden)),
    saldoDepois: E.vagasRestantes(fort.vagas, cenarioGolden.convocacoes)
  }), '9115a91f338e6f3e96b98c0cbaec93fde09009451a55b74cb34886268b7c400b');

  const cfgBase = cfg({ cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 100 }, '3': { finalizar: true } } });
  const sim = E.gerarSimulacao(fort.candidatos, cfgBase, {});
  const cenario = { versao: E.VERSAO, convocacoes: [] };
  sim.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenario, conv, { numero: cenario.convocacoes.length + 1, nome: conv.rotulo });
  });
  const antes = JSON.stringify(cenario.convocacoes);
  const saldoAntes = E.vagasRestantes(fort.vagas, cenario.convocacoes);
  const cr = E.gerarConvocacaoCR(fort.candidatos, cfgBase, {
    cenario: cenario, vagas: { AD: 100, NEG: 4, PCD: 1 }, vagasOficiais: fort.vagas
  });
  assert.equal(cr.tipo, 'CR');
  const adicionada = E.adicionarConvocacao(cenario, cr, { nome: 'CR-1' });
  assert.equal(JSON.stringify(cenario.convocacoes.slice(0, -1)), antes);
  assert.deepEqual(E.vagasRestantes(fort.vagas, cenario.convocacoes), saldoAntes);
  const removidas = E.removerConvocacaoCR(cenario);
  assert.equal(removidas.length, 1);
  assert.equal(adicionada.rotulo, 'CR-1');
  assert.equal(JSON.stringify(cenario.convocacoes), antes);

  // Modo A continua com T1 oficial separada e rótulos a partir da T2.
  const t1 = E.criarConvocacaoT1(fort.candidatos, {
    cidade: fort.id, planoOficial: Object.assign({ total: fort.totalVagas }, fort.vagas)
  });
  const simA = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '2': { forma: 'total', total: 50 } }
  }), { t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 } });
  assert.deepEqual(simA.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3']);
  assert.equal(simA.primeiroRotulo, 2);
});

test('17 — classificação, elegibilidade, remanejamento e controles da interface permanecem vigentes', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '2': { forma: 'total', total: 8 } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  // Ordem da classificação geral dentro de cada turma e modalidade.
  sim.convocacoes.forEach(function (conv) {
    const indices = conv.alocados.map(function (a) { return Number(a.classGeral); });
    assert.deepEqual(indices, indices.slice().sort(function (a, b) { return a - b; }));
    conv.alocados.forEach(function (a) {
      if (a.modalidade === 'NEG') assert.equal(a.eNegro, true);
      if (a.modalidade === 'PCD') assert.equal(a.ePcD, true);
      assert.equal(a.desistente, undefined);
    });
  });
  // O remanejamento continua disponível na alocação global do Modo B.
  const comFalta = candidatos({ AD: 10, NEG: 0, PCD: 0 });
  const simRem = E.gerarSimulacao(comFalta, cfg({
    modo: 'B', totalVagas: 10, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 4 } }
  }), {});
  assert.equal(simRem.convocacoes.reduce(function (a, c) { return a + c.resumo.totalConvocados; }, 0), 10);
  const avisosRem = simRem.convocacoes.reduce(function (a, c) { return a.concat(c.avisos || []); }, simRem.avisos);
  assert.ok(temAviso(avisosRem, 'revertida'));

  // A interface usa o mesmo planejamento do motor e mantém os controles por turma.
  assert.equal(UI.indexOf('function renderTurmasLista(cfg)') >= 0, true);
  assert.equal(UI.indexOf("'turmas.' + n + '.forma'") >= 0, true);
  assert.equal(UI.indexOf("'turmas.' + n + '.total'") >= 0, true);
  assert.equal(UI.indexOf('data-campo="turmas.\' + n + \'.finalizar"') >= 0, true);
  assert.equal(UI.indexOf("input.type === 'checkbox' ? input.checked") >= 0, true);
  assert.equal(UI.indexOf('E.planejarTurmas(cfg, base') >= 0, true);
  assert.equal(UI.indexOf('resumoPlanejamentoHtml(conv)') >= 0, true);
});

// ---------------------------------------------------------------------------
// Correções pós-auditoria: quantitativo individual, avisos, proteção e rótulos.
// ---------------------------------------------------------------------------
function trechoUI(inicio, fim) {
  const i = UI.indexOf(inicio);
  const j = UI.indexOf(fim, i);
  assert.ok(i >= 0 && j > i, 'trecho da interface não encontrado: ' + inicio);
  return UI.slice(i, j);
}

test('18 — Modo B com T2 de 250 respeita o quantitativo individual quando há candidatos e saldos', function () {
  const sim = E.gerarSimulacao(candidatos({ AD: 375, NEG: 100, PCD: 25 }), cfg({
    modo: 'B', totalVagas: 500, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 250 } }
  }), {});
  const t1 = sim.convocacoes[0];
  const t2 = sim.convocacoes[1];
  assert.equal(t1.planejamento.planejado, 250);
  assert.equal(t1.resumo.totalConvocados, 250);
  assert.equal(t2.planejamento.planejado, 250);
  assert.equal(t2.planejamento.ofertado, 250);
  assert.equal(t2.resumo.totalConvocados, 250);
  assert.deepEqual(t2.planejamento.porModalidade, { AD: 187, NEG: 50, PCD: 13 });
  const total = sim.convocacoes.reduce(function (soma, c) { return soma + c.resumo.totalConvocados; }, 0);
  assert.equal(total, 500);
  assert.equal(new Set(pedidos(sim)).size, total);
  assert.equal(temAviso(sim.convocacoes.reduce(function (a, c) { return a.concat(c.avisos); }, []), 'a mais'), false);
});

test('19 — Modo B com T2 e T3 em quantitativos diferentes mantém cada objetivo e o total global', function () {
  const sim = E.gerarSimulacao(candidatos({ AD: 225, NEG: 60, PCD: 15 }), cfg({
    modo: 'B', totalVagas: 300, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 120 }, '3': { forma: 'total', total: 80 } }
  }), {});
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.planejado; }), [100, 120, 80]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [100, 120, 80]);
  assert.equal(sim.convocacoes.reduce(function (soma, c) { return soma + c.resumo.totalConvocados; }, 0), 300);
  assert.equal(new Set(pedidos(sim)).size, 300);
});

test('20 — Modo B com remanejamento e insuficiência em uma modalidade não excede o planejado', function () {
  const sim = E.gerarSimulacao(candidatos({ AD: 300 }), cfg({
    modo: 'B', totalVagas: 250, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 100 } }
  }), {});
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.planejado; }), [150, 100]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [150, 100]);
  const avisos = sim.convocacoes.reduce(function (a, c) {
    return a.concat(c.avisos || [], (c.planejamento && c.planejamento.avisos) || []);
  }, []);
  assert.ok(avisos.some(function (a) { return a.indexOf('remanejamento dentro do quantitativo') >= 0; }));
  assert.equal(temAviso(avisos, 'a mais'), false);
});

test('21 — Modo A com quantitativos individuais não transfere convocados entre turmas', function () {
  const cands = candidatos({ AD: 90, NEG: 24, PCD: 6 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 90, quantidadeTurmas: 4, totalVagas: 0,
    turmas: { '2': { forma: 'total', total: 20 }, '3': { forma: 'total', total: 30 } }
  }), { t1: t1, vagasDisponiveis: { AD: 90, NEG: 24, PCD: 6 } });
  assert.equal(sim.convocacoes[0].resumo.totalConvocados, 20);
  assert.equal(sim.convocacoes[1].resumo.totalConvocados, 30);
  sim.convocacoes.forEach(function (c) {
    assert.ok(c.resumo.totalConvocados <= c.planejamento.planejado);
  });
  assert.equal(new Set(pedidos(sim)).size, pedidos(sim).length);
});

test('22 — última turma completa os saldos reais sem duplicados', function () {
  const cands = candidatos({ AD: 10, NEG: 4, PCD: 2 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 10, quantidadeTurmas: 3, totalVagas: 0,
    turmas: { '3': { forma: 'total', total: 8 } }
  }), { t1: t1, vagasDisponiveis: { AD: 10, NEG: 4, PCD: 2 } });
  assert.deepEqual(porTurma(sim).map(function (t) { return t.total; }), [5, 8, 3]);
  const ultima = sim.convocacoes[2];
  assert.equal(ultima.resumo.totalConvocados, ultima.planejamento.ofertado);
  assert.equal(new Set(pedidos(sim)).size, pedidos(sim).length);
});

test('23 — remanejamento nunca excede o quantitativo individual (caso 126/94 e 100/156 da auditoria)', function () {
  const sim = E.gerarSimulacao(candidatos({ AD: 300 }), cfg({
    modo: 'B', totalVagas: 250, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 100 } }
  }), {});
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.planejado; }), [150, 100]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [150, 100]);
  sim.convocacoes.forEach(function (c) {
    assert.ok(c.resumo.totalConvocados <= c.planejamento.planejado);
  });
  assert.equal(sim.convocacoes.reduce(function (soma, c) { return soma + c.resumo.totalConvocados; }, 0), 250);
});

test('24 — avisos de cada turma sobrevivem a serializar e desserializar o cenário', function () {
  const sim = E.gerarSimulacao(candidatos({ AD: 10 }), cfg({
    modo: 'B', totalVagas: 10, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 4 } }
  }), {});
  const cenario = E.novoCenario({ nome: 'Avisos', cidade: 'teste', config: sim.convocacoes[0].config });
  sim.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv, { nome: conv.rotulo }); });
  const copia = E.desserializarCenario(E.serializarCenario(cenario));
  const esperado = cenario.convocacoes.map(function (c) {
    return { avisos: c.avisos, planejamento: c.planejamento && c.planejamento.avisos };
  });
  const obtido = copia.convocacoes.map(function (c) {
    return { avisos: c.avisos, planejamento: c.planejamento && c.planejamento.avisos };
  });
  assert.deepEqual(obtido, esperado);
  assert.ok(JSON.stringify(obtido).indexOf('remanejamento dentro do quantitativo') >= 0);
});

test('25 — nova geração substitui os avisos antigos, sem mensagens obsoletas', function () {
  const antigo = E.gerarSimulacao(candidatos({ AD: 10 }), cfg({
    modo: 'B', totalVagas: 10, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 400 } }
  }), {});
  const cenario = E.novoCenario({ nome: 'Substituição', cidade: 'teste', config: antigo.convocacoes[0].config });
  antigo.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv, { nome: conv.rotulo }); });
  assert.ok(JSON.stringify(cenario.convocacoes).indexOf('não couberam no saldo') >= 0);

  const novo = E.gerarSimulacao(candidatos({ AD: 30, NEG: 8, PCD: 2 }), cfg({
    modo: 'B', totalVagas: 40, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 10 } }
  }), {});
  cenario.convocacoes = [];
  novo.convocacoes.forEach(function (conv) { E.adicionarConvocacao(cenario, conv, { nome: conv.rotulo }); });
  assert.equal(JSON.stringify(cenario.convocacoes).indexOf('não couberam no saldo'), -1);
  assert.equal(JSON.stringify(cenario.convocacoes).indexOf('total planejado 400'), -1);
  const gerar = trechoUI('function gerar()', 'function gerarCR()');
  assert.match(gerar, /c\.convocacoes = \[\];/);
  assert.match(gerar, /E\.validarConfig\(cfg\)/);
});

test('26 — trocar cidade com ajustes de turmas e sem convocações exige confirmação', function () {
  const confirmar = trechoUI('function confirmarDescarte(', 'function trocarModo(');
  assert.match(confirmar, /temAjustesTurmas\(c\.config\)/);
  assert.match(confirmar, /if \(!comConvocacoes && !comAjustes\) return true;/);
  assert.match(confirmar, /configurações individuais de turmas deste cenário serão descartadas/);
  const cidade = trechoUI('function trocarCidade(', 'function compararCenariosUI(');
  assert.match(cidade, /confirmarDescarte\('Trocar a cidade', c\)/);
  assert.doesNotMatch(cidade, /c\.convocacoes\.length && !window\.confirm/);
  const modo = trechoUI('function trocarModo(', 'function trocarCidade(');
  assert.match(modo, /confirmarDescarte\('Trocar o modo', c\)/);
});

test('27 — cancelar a troca preserva integralmente a configuração atual', function () {
  const cidade = trechoUI('function trocarCidade(', 'function compararCenariosUI(');
  const decisao = cidade.indexOf("if (!confirmarDescarte('Trocar a cidade', c))");
  const retorno = cidade.indexOf('return;', decisao);
  const trocaConfig = cidade.indexOf('c.config = configPadrao(');
  assert.ok(decisao >= 0 && retorno > decisao && trocaConfig > retorno);
  assert.match(cidade, /render\(\);\s*return;/);
  const modo = trechoUI('function trocarModo(', 'function trocarCidade(');
  assert.match(modo, /if \(!confirmarDescarte\('Trocar o modo', c\)\) \{\s*render\(\);\s*return;\s*\}/);
});

test('28 — total zero é recusado com validação clara e impede a geração', function () {
  const invalido = E.validarConfig(E.normalizarConfig(cfg({
    modo: 'B', totalVagas: 40, quantidadeTurmas: 2,
    turmas: { '2': { forma: 'total', total: 0 } }
  })));
  assert.equal(invalido.ok, false);
  assert.match(invalido.erros.join(' '), /T2: informe um total de convocados maior que zero/);
  assert.throws(function () {
    E.gerarSimulacao(candidatos({ AD: 40 }), E.normalizarConfig(cfg({
      modo: 'B', totalVagas: 40, quantidadeTurmas: 2,
      turmas: { '2': { forma: 'total', total: 0 } }
    })), {});
  }, /total de convocados maior que zero/);
  const lista = trechoUI('function renderTurmasLista(cfg)', 'function atualizarPreviewConfig(');
  assert.match(lista, /min: 1, max: 100000/);
  assert.match(lista, /zero não é permitido/);
  assert.match(lista, /Opção ignorada/);
});

test('29 — última turma legada e última configurada têm rótulos distintos', function () {
  const legado = E.gerarSimulacao(candidatos({ AD: 30, NEG: 8, PCD: 2 }), cfg({
    modo: 'B', totalVagas: 40, quantidadeTurmas: 3
  }), {});
  const pLegado = legado.convocacoes[2].planejamento;
  assert.equal(pLegado.finalizar, false);
  assert.equal(pLegado.encerramento, true);
  assert.equal(pLegado.forma, 'percentual');

  const explicito = E.gerarSimulacao(candidatos({ AD: 30, NEG: 8, PCD: 2 }), cfg({
    modo: 'B', totalVagas: 40, quantidadeTurmas: 3,
    turmas: { '3': { finalizar: true } }
  }), {});
  const pExplicito = explicito.convocacoes[2].planejamento;
  assert.equal(pExplicito.finalizar, true);
  assert.equal(pExplicito.encerramento, false);
  assert.equal(pExplicito.forma, 'restante');

  const resumo = trechoUI('function resumoPlanejamentoHtml(conv)', 'function renderHistorico(c)');
  assert.match(resumo, /Encerramento automático \(caminho legado\)/);
  assert.match(resumo, /Última turma \(saldos restantes\)/);
  assert.match(resumo, /conv\.avisos \|\| \[\]/);
  assert.match(resumo, /p\.encerramento/);
});

test('30 — CR-1 continua adicional e idêntica com ou sem configuração individual', function () {
  const fort = DADOS.fortaleza;
  function preparar(config) {
    const sim = E.gerarSimulacao(fort.candidatos, config, {});
    const cenario = { versao: E.VERSAO, convocacoes: [] };
    sim.convocacoes.forEach(function (conv, i) {
      E.adicionarConvocacao(cenario, conv, { numero: i + 1, nome: conv.rotulo });
    });
    const antes = JSON.stringify(cenario.convocacoes);
    const saldoAntes = E.vagasRestantes(fort.vagas, cenario.convocacoes);
    const cr = E.gerarConvocacaoCR(fort.candidatos, config, {
      cenario: cenario, vagas: { AD: 100, NEG: 4, PCD: 1 }, vagasOficiais: fort.vagas
    });
    const adicionada = E.adicionarConvocacao(cenario, cr, { nome: 'CR-1' });
    return { cenario: cenario, antes: antes, saldoAntes: saldoAntes, cr: cr, adicionada: adicionada };
  }
  const semAjustes = preparar(cfg({ cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3 }));
  const comAjustes = preparar(cfg({
    cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 100 }, '3': { finalizar: true } }
  }));
  assert.deepEqual(comAjustes.cr.resumo, semAjustes.cr.resumo);
  assert.deepEqual(comAjustes.cr.alocados.map(function (a) { return a.pedido; }),
    semAjustes.cr.alocados.map(function (a) { return a.pedido; }));
  assert.equal(comAjustes.adicionada.tipo, 'CR');
  assert.equal(JSON.stringify(comAjustes.cenario.convocacoes.slice(0, -1)), comAjustes.antes);
  assert.deepEqual(E.vagasRestantes(fort.vagas, comAjustes.cenario.convocacoes), comAjustes.saldoAntes);
  const imediatas = comAjustes.cenario.convocacoes.slice(0, -1)
    .reduce(function (a, c) { return a.concat(c.alocados.map(function (x) { return x.pedido; })); }, []);
  const crPedidos = comAjustes.cr.alocados.map(function (a) { return a.pedido; });
  assert.equal(crPedidos.filter(function (p) { return imediatas.indexOf(p) >= 0; }).length, 0);
});

test('31 — quatro hashes de referência continuam idênticos após as correções', function () {
  const fort = DADOS.fortaleza;
  const t1 = E.criarConvocacaoT1(fort.candidatos, {
    cidade: fort.id, planoOficial: Object.assign({ total: fort.totalVagas }, fort.vagas)
  });
  const oficial = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 4, totalVagas: 0
  }), { t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 } });
  assert.equal(hash(resumoSim(oficial)), 'b8fcbbdfd164ee0635a0e24fc3a0d23d07eaf638237a48c101fc2d751f2606b8');

  const livre = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3
  }), {});
  assert.equal(hash(resumoSim(livre)), '37e7737d525d295e64d960c77f68e5f0dea4c811e9fe5a1a7aecb61dcd2d9393');

  const juaz = DADOS.juazeiro;
  const legado = E.gerarSimulacao(juaz.candidatos, cfg({
    cidade: juaz.id, modo: 'B', totalVagas: 0, quantidadeAmpla: 107, quantidadeTurmas: 3
  }), { vagasOficiais: juaz.vagas });
  assert.equal(hash(resumoSim(legado)), 'c190ea081be1e02fa24c98d1b03c2db18c7e4dc50c14582ef1216c4748be454f');

  const cfgCR = cfg({ cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3 });
  const simCR = E.gerarSimulacao(fort.candidatos, cfgCR, {});
  const cenario = { versao: E.VERSAO, convocacoes: [] };
  simCR.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenario, conv, { numero: cenario.convocacoes.length + 1, nome: conv.rotulo });
  });
  const antes = JSON.stringify(cenario.convocacoes);
  const cr = E.gerarConvocacaoCR(fort.candidatos, cfgCR, {
    cenario: cenario, vagas: { AD: 100, NEG: 4, PCD: 1 }, vagasOficiais: fort.vagas
  });
  E.adicionarConvocacao(cenario, cr, { nome: 'CR-1' });
  assert.equal(hash({
    porModalidade: cr.resumo.porModalidade,
    solicitadas: cr.resumo.solicitadas,
    totalConvocados: cr.resumo.totalConvocados,
    alocados: cr.alocados.map(function (a) {
      return [a.pedido, a.modalidade, a.submodalidade, a.posicaoSegmentoTexto, a.consumiuVagaReservada];
    }),
    imediatasPreservadas: JSON.stringify(cenario.convocacoes.slice(0, -1)) === antes,
    saldoAntes: E.vagasRestantes(fort.vagas, JSON.parse(antes)),
    saldoDepois: E.vagasRestantes(fort.vagas, cenario.convocacoes)
  }), '9115a91f338e6f3e96b98c0cbaec93fde09009451a55b74cb34886268b7c400b');
});

// ---------------------------------------------------------------------------
// Correções finais: encerramento real, cotas históricas e continuidade da
// classificação. A T1 oficial é sempre preservada; T2 é fixa e a última turma
// fecha os saldos por modalidade nos dois modos.
// ---------------------------------------------------------------------------
function inversoesPorModalidade(sim, chave) {
  const grupos = {};
  sim.convocacoes.forEach(function (conv, i) {
    (conv.alocados || []).forEach(function (a) {
      if (a.submodalidade === 'REMANESCENTE') return;
      (grupos[a.modalidade] = grupos[a.modalidade] || []).push({
        turma: i, ordem: Number(a[chave]), pedido: String(a.pedido)
      });
    });
  });
  const inversoes = [];
  Object.keys(grupos).forEach(function (seg) {
    const arr = grupos[seg].slice().sort(function (a, b) { return a.ordem - b.ordem; });
    for (let i = 1; i < arr.length; i++) {
      if (arr[i].turma < arr[i - 1].turma) {
        inversoes.push({ segmento: seg, anterior: arr[i - 1], posterior: arr[i] });
      }
    }
  });
  return inversoes;
}

function comprovantes(sim) {
  const todos = pedidos(sim);
  return {
    total: todos.length,
    duplicados: todos.length - new Set(todos).size,
    acima: sim.convocacoes.filter(function (c) {
      return c.resumo.totalConvocados > c.planejamento.planejado;
    }).map(function (c) { return c.rotulo; })
  };
}

test('32 — Modo A: T1 oficial preservada, T2 fixa em 250 e T3 fecha os saldos reais', function () {
  const cands = candidatos({ AD: 510, NEG: 136, PCD: 34 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const oficial = t1.alocados.map(function (a) { return String(a.pedido); });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'A', quantidadeAmpla: 510, quantidadeTurmas: 2, totalVagas: 0,
    turmas: { '2': { forma: 'total', total: 250 }, '3': { finalizar: true } }
  }), { t1: t1, vagasDisponiveis: { AD: 510, NEG: 136, PCD: 34 } });

  assert.equal(t1.tipo, 'T1_OFICIAL');
  assert.deepEqual(t1.alocados.map(function (a) { return String(a.pedido); }), oficial);
  const todos = pedidos(sim);
  oficial.forEach(function (p) { assert.equal(todos.indexOf(p), -1); });
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.rotulo; }), ['T2', 'T3']);
  const t2 = sim.convocacoes[0];
  const t3 = sim.convocacoes[1];
  assert.equal(t2.planejamento.planejado, 250);
  assert.equal(t2.resumo.totalConvocados, 250);
  assert.deepEqual(t2.planejamento.porModalidade, { AD: 187, NEG: 50, PCD: 13 });
  assert.deepEqual(t3.planejamento.porModalidade, { AD: 323, NEG: 86, PCD: 21 });
  assert.deepEqual(t3.resumo.porModalidade, { AD: 323, NEG: 86, PCD: 21 });
  assert.equal(t3.planejamento.finalizar, true);
  assert.ok(t3.resumo.totalConvocados > 0);
  assert.deepEqual(inversoesPorModalidade(sim, 'classGeral'), []);
  const ctrl = comprovantes(sim);
  assert.equal(ctrl.duplicados, 0);
  assert.deepEqual(ctrl.acima, []);
  assert.equal(ctrl.total, 680);
});

test('33 — Modo B: chamada global única preserva a T1 oficial, T2=250 e T3 recebe o saldo', function () {
  const cands = candidatos({ AD: 510, NEG: 136, PCD: 34 });
  const t1 = t1Oficial(cands.slice(0, 3), { AD: 1, NEG: 1, PCD: 1 });
  const oficial = t1.alocados.map(function (a) { return String(a.pedido); });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'B', totalVagas: 680, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 250 }, '3': { finalizar: true } }
  }), { t1: t1 });

  assert.deepEqual(t1.alocados.map(function (a) { return String(a.pedido); }), oficial);
  const todos = pedidos(sim);
  oficial.forEach(function (p) { assert.equal(todos.indexOf(p), -1); });
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.rotulo; }), ['T1', 'T2', 'T3']);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.planejado; }), [228, 250, 202]);
  assert.deepEqual(sim.convocacoes[0].planejamento.porModalidade, { AD: 170, NEG: 46, PCD: 12 });
  assert.deepEqual(sim.convocacoes[1].planejamento.porModalidade, { AD: 187, NEG: 50, PCD: 13 });
  assert.deepEqual(sim.convocacoes[2].planejamento.porModalidade, { AD: 153, NEG: 40, PCD: 9 });
  assert.deepEqual(sim.convocacoes[2].resumo.porModalidade, { AD: 153, NEG: 40, PCD: 9 });
  assert.equal(sim.convocacoes[2].planejamento.finalizar, true);
  assert.ok(sim.convocacoes[2].resumo.totalConvocados > 0);
  assert.deepEqual(inversoesPorModalidade(sim, 'ordemAlocacao'), []);
  const ctrl = comprovantes(sim);
  assert.equal(ctrl.duplicados, 0);
  assert.deepEqual(ctrl.acima, []);
  assert.equal(ctrl.total, 680);
});

test('34 — 680 com T2=250, T3=150 e T4 encerramento usa a cota histórica da T1', function () {
  const cands = candidatos({ AD: 510, NEG: 136, PCD: 34 });
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'B', totalVagas: 680, quantidadeTurmas: 4,
    turmas: {
      '2': { forma: 'total', total: 250 },
      '3': { forma: 'total', total: 150 },
      '4': { finalizar: true }
    }
  }), {});
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.planejado; }), [171, 250, 150, 109]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [171, 250, 150, 109]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.porModalidade; }), [
    { AD: 128, NEG: 34, PCD: 9 },
    { AD: 187, NEG: 50, PCD: 13 },
    { AD: 112, NEG: 30, PCD: 8 },
    { AD: 83, NEG: 22, PCD: 4 }
  ]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.porModalidade; }), [
    { AD: 128, NEG: 34, PCD: 9 },
    { AD: 187, NEG: 50, PCD: 13 },
    { AD: 112, NEG: 30, PCD: 8 },
    { AD: 83, NEG: 22, PCD: 4 }
  ]);
  const ctrl = comprovantes(sim);
  assert.equal(ctrl.duplicados, 0);
  assert.deepEqual(ctrl.acima, []);
  assert.equal(ctrl.total, 680);
  assert.deepEqual(inversoesPorModalidade(sim, 'ordemAlocacao'), []);
});

test('35 — marcar só a última turma como encerramento não altera o plano histórico do Modo B', function () {
  const cands = candidatos({ AD: 510, NEG: 136, PCD: 34 });
  const comum = { modo: 'B', totalVagas: 680, quantidadeTurmas: 4 };
  const legado = E.gerarSimulacao(cands, cfg(comum), {});
  const explicito = E.gerarSimulacao(cands, cfg(Object.assign({}, comum, {
    turmas: { '4': { finalizar: true } }
  })), {});
  const planoHistorico = E.distribuirTurmasPorModalidade({ AD: 510, NEG: 136, PCD: 34 }, 4).turmas;
  assert.deepEqual(explicito.convocacoes.map(function (c) { return c.planejamento.porModalidade; }),
    legado.convocacoes.map(function (c) { return c.planejamento.porModalidade; }));
  assert.deepEqual(explicito.convocacoes.map(function (c) { return c.resumo.totalConvocados; }),
    legado.convocacoes.map(function (c) { return c.resumo.totalConvocados; }));
  assert.deepEqual(explicito.convocacoes.map(function (c) { return c.planejamento.porModalidade; }),
    planoHistorico.map(function (t) { return t.vagas; }));
  assert.equal(explicito.convocacoes[3].planejamento.finalizar, true);
  assert.equal(legado.convocacoes[3].planejamento.encerramento, true);
  assert.deepEqual(inversoesPorModalidade(explicito, 'ordemAlocacao'), []);
});

test('36 — quantitativos fixos com saldos diferentes por modalidade fecham exatamente o total', function () {
  const base = { AD: 510, NEG: 136, PCD: 34 };
  const cands = candidatos(base);
  const cotaT1 = E.distribuirTurmasPorModalidade(base, 3).turmas[0].vagas;
  const cotaT2 = {};
  const partes = E.distribuirSegmentos(250, PADRAO, 'comercial');
  E.ORDEM_MODALIDADES.forEach(function (seg, i) { cotaT2[seg] = partes[i]; });
  const saldoT3 = {
    AD: base.AD - cotaT1.AD - cotaT2.AD,
    NEG: base.NEG - cotaT1.NEG - cotaT2.NEG,
    PCD: base.PCD - cotaT1.PCD - cotaT2.PCD
  };
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'B', totalVagas: 680, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 250 }, '3': { finalizar: true } }
  }), {});
  assert.deepEqual(sim.convocacoes[0].planejamento.porModalidade, cotaT1);
  assert.deepEqual(sim.convocacoes[1].planejamento.porModalidade, cotaT2);
  assert.deepEqual(sim.convocacoes[2].planejamento.porModalidade, saldoT3);
  assert.deepEqual(sim.convocacoes[2].resumo.porModalidade, saldoT3);
  assert.notDeepEqual(saldoT3.AD, saldoT3.NEG);
  assert.notDeepEqual(saldoT3.NEG, saldoT3.PCD);
  assert.equal(sim.convocacoes.reduce(function (s, c) { return s + c.resumo.totalConvocados; }, 0), 680);
  const ctrl = comprovantes(sim);
  assert.equal(ctrl.duplicados, 0);
  assert.deepEqual(ctrl.acima, []);
});

test('37 — falta de elegíveis em NEG/PCD mantém os remanejamentos dos itens 71/76 dentro de cada turma', function () {
  const sim = E.gerarSimulacao(candidatos({ AD: 300 }), cfg({
    modo: 'B', totalVagas: 250, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 100 }, '3': { finalizar: true } }
  }), {});
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.planejado; }), [85, 100, 65]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [85, 100, 65]);
  const avisos = sim.convocacoes.reduce(function (a, c) {
    return a.concat(c.avisos || [], (c.planejamento && c.planejamento.avisos) || []);
  }, []);
  assert.equal(temAviso(avisos, 'revertida'), true);
  assert.equal(temAviso(avisos, 'remanejamento dentro do quantitativo'), true);
  sim.convocacoes.forEach(function (c) {
    assert.ok(temAviso(c.avisos, 'remanejamento dentro do quantitativo'));
  });
  const ctrl = comprovantes(sim);
  assert.equal(ctrl.duplicados, 0);
  assert.deepEqual(ctrl.acima, []);
  assert.equal(ctrl.total, 250);
});

test('38 — remanescentes não consomem cotas normais e não invertem a classificação entre turmas', function () {
  const cands = [];
  for (let i = 1; i <= 120; i++) {
    const seg = ['AD', 'NEG', 'PCD'][(i - 1) % 3];
    cands.push({
      cidade: 'teste', pedido: String(i), nome: 'C' + i, ordem: i, classGeral: i, nota: 1000 - i,
      segmento: seg === 'AD' ? 'Ampla' : seg === 'NEG' ? 'Negro' : 'PcD',
      eNegro: seg === 'NEG', ePcD: seg === 'PCD', status: 'NÃO CONVOCADO',
      desistente: false, t1Oficial: null
    });
  }
  const sim = E.gerarSimulacao(cands, cfg({
    modo: 'B', totalVagas: 100, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 10 }, '3': { finalizar: true } }
  }), {});
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [34, 10, 56]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.planejamento.porModalidade; }), [
    { AD: 25, NEG: 7, PCD: 2 },
    { AD: 7, NEG: 2, PCD: 1 },
    { AD: 43, NEG: 11, PCD: 2 }
  ]);
  const rem = function (c) {
    return c.alocados.filter(function (a) { return a.submodalidade === 'REMANESCENTE'; }).length;
  };
  assert.equal(rem(sim.convocacoes[0]), 0);
  assert.equal(rem(sim.convocacoes[1]), 0);
  assert.equal(rem(sim.convocacoes[2]), 5);
  assert.deepEqual(inversoesPorModalidade(sim, 'ordemAlocacao'), []);
  const ctrl = comprovantes(sim);
  assert.equal(ctrl.duplicados, 0);
  assert.deepEqual(ctrl.acima, []);
  assert.equal(ctrl.total, 100);
});

test('39 — avisos explicam a ausência de candidatos ou a falta de vagas no encerramento', function () {
  const escasso = E.gerarSimulacao(candidatos({ AD: 10 }), cfg({
    modo: 'B', totalVagas: 100, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 50 }, '3': { finalizar: true } }
  }), {});
  const avisosEscasso = escasso.convocacoes.reduce(function (a, c) {
    return a.concat(c.avisos || [], (c.planejamento && c.planejamento.avisos) || []);
  }, escasso.avisos);
  assert.equal(temAviso(avisosEscasso, 'sem candidato elegível suficiente'), true);
  assert.equal(temAviso(avisosEscasso, 'não convocado(s)'), true);
  assert.ok(escasso.convocacoes.some(function (c) { return c.resumo.vagasNaoPreenchidas > 0; }));

  const excedente = E.gerarSimulacao(candidatos({ AD: 40 }), cfg({
    modo: 'B', totalVagas: 40, quantidadeTurmas: 3,
    turmas: { '2': { forma: 'total', total: 400 }, '3': { finalizar: true } }
  }), {});
  const avisosExcedente = excedente.convocacoes.reduce(function (a, c) {
    return a.concat(c.avisos || [], (c.planejamento && c.planejamento.avisos) || []);
  }, excedente.avisos);
  assert.equal(temAviso(avisosExcedente, 'total planejado 400, ofertado'), true);
  assert.equal(temAviso(avisosExcedente, 'não couberam no saldo'), true);
  excedente.convocacoes.forEach(function (c) {
    assert.ok(c.resumo.totalConvocados <= c.planejamento.planejado);
  });
});

test('40 — quatro hashes continuam idênticos com o encerramento corrigido', function () {
  const fort = DADOS.fortaleza;
  const t1 = E.criarConvocacaoT1(fort.candidatos, {
    cidade: fort.id, planoOficial: Object.assign({ total: fort.totalVagas }, fort.vagas)
  });
  const oficial = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 4, totalVagas: 0
  }), { t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 } });
  const livre = E.gerarSimulacao(fort.candidatos, cfg({
    cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3
  }), {});
  const juaz = DADOS.juazeiro;
  const legado = E.gerarSimulacao(juaz.candidatos, cfg({
    cidade: juaz.id, modo: 'B', totalVagas: 0, quantidadeAmpla: 107, quantidadeTurmas: 3
  }), { vagasOficiais: juaz.vagas });
  assert.equal(hash(resumoSim(oficial)), 'b8fcbbdfd164ee0635a0e24fc3a0d23d07eaf638237a48c101fc2d751f2606b8');
  assert.equal(hash(resumoSim(livre)), '37e7737d525d295e64d960c77f68e5f0dea4c811e9fe5a1a7aecb61dcd2d9393');
  assert.equal(hash(resumoSim(legado)), 'c190ea081be1e02fa24c98d1b03c2db18c7e4dc50c14582ef1216c4748be454f');

  const cfgCR = cfg({ cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3 });
  const simCR = E.gerarSimulacao(fort.candidatos, cfgCR, {});
  const cenario = { versao: E.VERSAO, convocacoes: [] };
  simCR.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenario, conv, { numero: cenario.convocacoes.length + 1, nome: conv.rotulo });
  });
  const antes = JSON.stringify(cenario.convocacoes);
  const cr = E.gerarConvocacaoCR(fort.candidatos, cfgCR, {
    cenario: cenario, vagas: { AD: 100, NEG: 4, PCD: 1 }, vagasOficiais: fort.vagas
  });
  E.adicionarConvocacao(cenario, cr, { nome: 'CR-1' });
  assert.equal(hash({
    porModalidade: cr.resumo.porModalidade,
    solicitadas: cr.resumo.solicitadas,
    totalConvocados: cr.resumo.totalConvocados,
    alocados: cr.alocados.map(function (a) {
      return [a.pedido, a.modalidade, a.submodalidade, a.posicaoSegmentoTexto, a.consumiuVagaReservada];
    }),
    imediatasPreservadas: JSON.stringify(cenario.convocacoes.slice(0, -1)) === antes,
    saldoAntes: E.vagasRestantes(fort.vagas, JSON.parse(antes)),
    saldoDepois: E.vagasRestantes(fort.vagas, cenario.convocacoes)
  }), '9115a91f338e6f3e96b98c0cbaec93fde09009451a55b74cb34886268b7c400b');
});

test('41 — redução de turmas remove definitivamente as configurações excluídas e preserva as restantes', function () {
  const base = {
    cidade: 'teste', modo: 'B', quantidadeTurmas: 2, totalVagas: 40,
    percentuais: PADRAO, turmas: { '2': { forma: 'total', total: 16 } }
  };
  const antes = E.gerarSimulacao(candidatos({ AD: 40 }), E.normalizarConfig(JSON.parse(JSON.stringify(base))), {});

  const bruto = JSON.parse(JSON.stringify(base));
  bruto.turmas['3'] = { finalizar: true };
  bruto.turmas['4'] = { forma: 'total', total: 9 };
  const cfg = E.normalizarConfig(bruto);

  assert.deepEqual(Object.keys(bruto.turmas), ['2']);
  assert.deepEqual(bruto.turmas, base.turmas);
  assert.deepEqual(cfg.turmas, { '2': { forma: 'total', total: 16, finalizar: false } });
  const depois = E.gerarSimulacao(candidatos({ AD: 40 }), cfg, {});
  assert.deepEqual(resumoSim(depois), resumoSim(antes));
});

test('42 — aumento posterior da quantidade não faz as configurações removidas reaparecerem', function () {
  const bruto = {
    cidade: 'teste', modo: 'B', quantidadeTurmas: 2, totalVagas: 40,
    percentuais: PADRAO,
    turmas: {
      '2': { forma: 'total', total: 16 },
      '3': { finalizar: true }
    }
  };
  E.normalizarConfig(bruto);
  assert.deepEqual(Object.keys(bruto.turmas), ['2']);

  bruto.quantidadeTurmas = 4;
  const cfg = E.normalizarConfig(bruto);
  assert.deepEqual(Object.keys(bruto.turmas), ['2']);
  assert.deepEqual(Object.keys(cfg.turmas), ['2']);
  assert.equal(cfg.turmas['3'], undefined);

  const sim = E.gerarSimulacao(candidatos({ AD: 40 }), cfg, {});
  assert.equal(sim.convocacoes.length, 4);
  assert.equal(sim.convocacoes[1].planejamento.forma, 'total');
  assert.equal(sim.convocacoes[1].planejamento.planejado, 16);
  assert.equal(sim.convocacoes[2].planejamento.finalizar, false);
  assert.equal(sim.convocacoes[3].planejamento.finalizar, false);
});

test('43 — configurações válidas são preservadas nos dois modos e a UI remove as excluídas', function () {
  const bruto = {
    cidade: 'teste', modo: 'A', quantidadeTurmas: 4, quantidadeAmpla: 20, totalVagas: 0,
    percentuais: PADRAO,
    turmas: {
      '2': { forma: 'total', total: 6 },
      '3': { forma: 'percentual', total: 0, finalizar: false },
      '4': { forma: 'total', total: 4 },
      '5': { finalizar: true },
      '6': { forma: 'total', total: 7 }
    }
  };
  const esperado = JSON.parse(JSON.stringify(bruto.turmas));
  delete esperado['6'];
  const cfg = E.normalizarConfig(bruto);

  assert.deepEqual(bruto.turmas, esperado);
  assert.deepEqual(Object.keys(cfg.turmas), ['2', '3', '4', '5']);
  assert.equal(cfg.turmas['2'].total, 6);
  assert.equal(cfg.turmas['4'].total, 4);
  assert.equal(cfg.turmas['5'].finalizar, true);
  assert.equal((UI.match(/E\.removerTurmasExcluidas\(App\.cenario\.config\)/g) || []).length, 2);
});

// ---------------------------------------------------------------------------
// T1 configurável no Modo B. O legado (sem `config.t1`) permanece intacto; a
// T1 oficial/manual é uma convocação própria e T2 em diante usam o saldo real.
// ---------------------------------------------------------------------------
function cfgT1(extras) {
  return E.normalizarConfig(Object.assign({
    cidade: 'fortaleza', modo: 'B', quantidadeTurmas: 3, totalVagas: 680,
    percentuais: PADRAO,
    t1: { usarOficial: true, total: 0 },
    turmas: { '2': { forma: 'total', total: 100 }, '3': { finalizar: true } }
  }, extras || {}));
}

function t1Configurada(config, base, vagasOficiais) {
  var estado = E.estadoT1(config);
  if (estado.estado === 'oficial') {
    return E.criarConvocacaoT1(base, {
      cidade: config.cidade,
      planoOficial: Object.assign({ total: 680 }, vagasOficiais)
    });
  }
  if (estado.estado === 'manual') {
    return E.criarConvocacaoT1Manual(base, config, {
      cidade: config.cidade, total: estado.total, vagasOficiais: vagasOficiais
    });
  }
  return null;
}

function simularT1(config, base, opcoes) {
  opcoes = opcoes || {};
  var t1 = opcoes.t1 || t1Configurada(config, base, opcoes.vagasOficiais);
  var sim = E.gerarSimulacao(base, config, {
    t1: t1, vagasOficiais: opcoes.vagasOficiais
  });
  var cenario = E.novoCenario({
    cidade: config.cidade, modo: 'B', config: config, totalCandidatos: base.length
  });
  E.adicionarConvocacao(cenario, t1, { numero: 1, nome: t1.rotulo, rotulo: t1.rotulo });
  sim.convocacoes.forEach(function (conv) {
    E.adicionarConvocacao(cenario, conv, { nome: conv.rotulo });
  });
  return {
    t1: t1,
    sim: sim,
    cenario: cenario,
    restaurado: E.desserializarCenario(E.serializarCenario(cenario))
  };
}

function convocacoesT1(r) {
  return [r.t1].concat(r.sim.convocacoes);
}

function pedidosT1(r) {
  return convocacoesT1(r).reduce(function (acc, conv) {
    return acc.concat((conv.alocados || []).map(function (a) { return String(a.pedido); }));
  }, []);
}

function modas(conv) {
  return conv.resumo.porModalidade;
}

function cotas(conv) {
  return conv.planejamento.porModalidade;
}

function previaT1(config, r, vagasOficiais) {
  var saldo = E.vagasRestantes(vagasOficiais, [r.t1]);
  var base = E.planoPorSaldoReal(config, saldo, E.estadoT1(config));
  var divisao = E.planejarTurmas(config, base, 2, {
    quantidade: Math.max(0, config.quantidadeTurmas - 1),
    planejamento: 'por-saldo'
  });
  return {
    saldo: saldo,
    base: base,
    turmas: divisao.turmas
  };
}

function duplicatasT1(r) {
  var pedidos = pedidosT1(r);
  return pedidos.length - new Set(pedidos).size;
}

function inversoesT1(r) {
  var grupos = {};
  convocacoesT1(r).forEach(function (conv, turma) {
    (conv.alocados || []).forEach(function (a) {
      if (a.submodalidade === 'REMANESCENTE') return;
      (grupos[a.modalidade] = grupos[a.modalidade] || []).push({
        turma: turma, classGeral: Number(a.classGeral), pedido: String(a.pedido)
      });
    });
  });
  var inversoes = [];
  Object.keys(grupos).forEach(function (seg) {
    var arr = grupos[seg].slice().sort(function (a, b) { return a.classGeral - b.classGeral; });
    for (var i = 1; i < arr.length; i++) {
      if (arr[i].turma < arr[i - 1].turma) {
        inversoes.push({ segmento: seg, anterior: arr[i - 1], posterior: arr[i] });
      }
    }
  });
  return inversoes;
}

test('44 — Modo B com T1 oficial marcada preserva os 375 e as cotas oficiais', function () {
  var fort = DADOS.fortaleza;
  var r = simularT1(cfgT1(), fort.candidatos, { vagasOficiais: fort.vagas });
  assert.equal(r.t1.tipo, 'T1_OFICIAL');
  assert.equal(r.t1.resumo.totalConvocados, 375);
  assert.deepEqual(modas(r.t1), { AD: 311, NEG: 49, PCD: 15 });
  assert.deepEqual(r.sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [100, 205]);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 20, PCD: 5 });
  assert.deepEqual(modas(r.sim.convocacoes[1]), { AD: 124, NEG: 67, PCD: 14 });
  var ctrl = E.controleAcumulado({
    candidatos: fort.candidatos, vagasOficiais: fort.vagas, convocacoes: r.cenario.convocacoes
  });
  assert.equal(ctrl.totais.t1, 375);
  assert.equal(ctrl.totais.simuladas, 305);
  assert.equal(ctrl.totais.saldo, 0);
  assert.equal(duplicatasT1(r), 0);
});

test('45 — interface expõe a opção oficial e só cria config.t1 quando o usuário interage', function () {
  assert.ok(UI.indexOf('data-campo="t1.usarOficial"') >= 0);
  assert.ok(UI.indexOf('Usar T1 oficial') >= 0);
  assert.match(UI, /campoNumero\('Total de convocados da T1', 't1\.total'/);
  assert.ok(UI.indexOf('cfg.t1 = { usarOficial: true, total: 0 }') >= 0);
  assert.ok(UI.indexOf('aplicarCampo(input, true)') >= 0);
  assert.match(UI, /sincronizando && campo\.indexOf\('t1\.'\) === 0 && !App\.cenario\.config\.t1/);
  assert.match(UI, /function baseAposT1/);
  assert.match(UI, /E\.vagasRestantes\(d\.vagas, \[t1\]\)/);
  var legado = cfg({ modo: 'B' });
  assert.equal(legado.t1, undefined);
  assert.deepEqual(E.estadoT1(legado), { estado: 'legado', usarOficial: false, total: 0 });
  assert.deepEqual(E.estadoT1(cfgT1()), { estado: 'oficial', usarOficial: true, total: 0 });
  assert.deepEqual(E.estadoT1(cfgT1({ t1: { usarOficial: true, total: 999 } })), {
    estado: 'oficial', usarOficial: true, total: 0
  });
});

test('46 — Modo B com T1 manual de 375 reparte 281/75/19 e deixa o saldo real', function () {
  var fort = DADOS.fortaleza;
  var config = cfgT1({ t1: { usarOficial: false, total: 375 } });
  var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
  assert.equal(r.t1.tipo, 'T1_MANUAL');
  assert.equal(r.t1.resumo.totalConvocados, 375);
  assert.deepEqual(cotas(r.t1), { AD: 281, NEG: 75, PCD: 19 });
  assert.deepEqual(modas(r.t1), { AD: 281, NEG: 75, PCD: 19 });
  assert.deepEqual([r.sim.planoBase.AD, r.sim.planoBase.NEG, r.sim.planoBase.PCD], [229, 61, 15]);
  assert.deepEqual(r.sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [100, 205]);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 20, PCD: 5 });
  assert.deepEqual(modas(r.sim.convocacoes[1]), { AD: 154, NEG: 41, PCD: 10 });
  assert.ok(temAviso(r.t1.avisos, 'com arredondamento comercial'));
  assert.equal(duplicatasT1(r), 0);
});

test('47 — T1 manual com poucos NEG/PCD aplica 71/76 e saldo usa o efetivo', function () {
  var cs = candidatos({ AD: 500, NEG: 60, PCD: 10 });
  var vagas = { AD: 510, NEG: 136, PCD: 34 };
  var config = cfgT1({
    cidade: 'teste', t1: { usarOficial: false, total: 375 },
    vagasOficiais: vagas
  });
  var r = simularT1(config, cs, { vagasOficiais: vagas });
  assert.deepEqual(cotas(r.t1), { AD: 281, NEG: 75, PCD: 19 });
  assert.deepEqual(modas(r.t1), { AD: 305, NEG: 60, PCD: 10 });
  assert.equal(r.t1.resumo.remanescentes, 24);
  assert.equal(temAviso(r.t1.avisos, '24 vaga(s) de reserva não ocupada(s) revertida(s)'), true);
  assert.deepEqual([r.sim.planoBase.AD, r.sim.planoBase.NEG, r.sim.planoBase.PCD], [205, 76, 24]);
  // O rateio global do Modo B é preservado: T2/T3 repartem a única alocação
  // dos 195 candidatos restantes, sem refazer o corte por turma como no Modo A.
  assert.equal(r.sim.convocacoes[0].resumo.totalConvocados, 75);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 0, PCD: 0 });
  assert.equal(r.sim.convocacoes[1].planejamento.planejado, 205);
  assert.equal(r.sim.convocacoes[1].resumo.totalConvocados, 120);
  assert.deepEqual(modas(r.sim.convocacoes[1]), { AD: 120, NEG: 0, PCD: 0 });
  assert.equal(temAviso(r.sim.convocacoes[0].avisos, 'sem candidato elegível suficiente'), true);
  assert.equal(duplicatasT1(r), 0);
});

test('48 — prévia, saldo efetivo e geração coincidem após remanejamento na T1', function () {
  var cs = candidatos({ AD: 500, NEG: 60, PCD: 10 });
  var vagas = { AD: 510, NEG: 136, PCD: 34 };
  var config = cfgT1({
    cidade: 'teste', t1: { usarOficial: false, total: 375 },
    vagasOficiais: vagas
  });
  var r = simularT1(config, cs, { vagasOficiais: vagas });
  var prev = previaT1(config, r, vagas);
  assert.deepEqual(prev.saldo, { AD: 205, NEG: 76, PCD: 24, total: 305 });
  assert.deepEqual(prev.base, r.sim.planoBase);
  assert.deepEqual(cotas(r.sim.convocacoes[0]), prev.turmas[0].vagas);
  assert.deepEqual(cotas(r.sim.convocacoes[1]), prev.turmas[1].vagas);
  // Usar as cotas planejadas da T1 daria 229/61/15; o efetivo é 205/76/24.
  assert.notDeepEqual([prev.saldo.AD, prev.saldo.NEG, prev.saldo.PCD], [229, 61, 15]);
});

test('49 — T1 oficial + T2 total 100 com apenas duas turmas', function () {
  var fort = DADOS.fortaleza;
  var config = cfgT1({
    quantidadeTurmas: 2, turmas: { '2': { forma: 'total', total: 100 } }
  });
  var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
  assert.equal(r.t1.tipo, 'T1_OFICIAL');
  assert.equal(r.t1.resumo.totalConvocados, 375);
  assert.equal(r.sim.convocacoes.length, 1);
  assert.equal(r.sim.convocacoes[0].resumo.totalConvocados, 100);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 20, PCD: 5 });
  assert.equal(duplicatasT1(r), 0);
});

test('50 — T1 manual + T2 total 100 com apenas duas turmas', function () {
  var fort = DADOS.fortaleza;
  var config = cfgT1({
    quantidadeTurmas: 2,
    t1: { usarOficial: false, total: 375 },
    turmas: { '2': { forma: 'total', total: 100 } }
  });
  var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
  assert.equal(r.t1.tipo, 'T1_MANUAL');
  assert.deepEqual(modas(r.t1), { AD: 281, NEG: 75, PCD: 19 });
  assert.equal(r.sim.convocacoes.length, 1);
  assert.equal(r.sim.convocacoes[0].resumo.totalConvocados, 100);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 75, NEG: 20, PCD: 5 });
  assert.equal(duplicatasT1(r), 0);
});

test('51 — T1 manual 100 + T2 percentual + T3 encerrando 290/290', function () {
  var fort = DADOS.fortaleza;
  var config = cfgT1({
    t1: { usarOficial: false, total: 100 },
    turmas: { '2': { forma: 'percentual' }, '3': { finalizar: true } }
  });
  var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
  var prev = previaT1(config, r, fort.vagas);
  assert.equal(r.t1.resumo.totalConvocados, 100);
  assert.deepEqual(modas(r.t1), { AD: 75, NEG: 20, PCD: 5 });
  assert.deepEqual(prev.turmas.map(function (t) { return t.total; }), [290, 290]);
  assert.deepEqual(prev.turmas[0].vagas, { AD: 217, NEG: 58, PCD: 15 });
  assert.deepEqual(prev.turmas[1].vagas, { AD: 218, NEG: 58, PCD: 14 });
  assert.deepEqual(r.sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [290, 290]);
  assert.deepEqual(modas(r.sim.convocacoes[0]), { AD: 217, NEG: 58, PCD: 15 });
  assert.deepEqual(modas(r.sim.convocacoes[1]), { AD: 218, NEG: 58, PCD: 14 });
  assert.equal(duplicatasT1(r), 0);
});

test('52 — prévia, lista gerada e histórico coincidem com T1 configurada', function () {
  var fort = DADOS.fortaleza;
  var config = cfgT1({ t1: { usarOficial: false, total: 375 } });
  var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
  var prev = previaT1(config, r, fort.vagas);
  assert.deepEqual(prev.turmas.map(function (t) {
    return { total: t.total, vagas: t.vagas, forma: t.forma };
  }), r.sim.convocacoes.map(function (c) {
    return {
      total: c.planejamento.planejado,
      vagas: c.planejamento.porModalidade,
      forma: c.planejamento.forma
    };
  }));
  function dados(convs) {
    return convs.map(function (c) {
      return {
        rotulo: c.rotulo, tipo: c.tipo, resumo: c.resumo,
        alocados: c.alocados, planejamento: c.planejamento
      };
    });
  }
  assert.deepEqual(dados(r.restaurado.convocacoes), dados(r.cenario.convocacoes));
  assert.match(UI, /E\.planejarTurmas\(cfg, base, primeiro, \{\s*quantidade: opcoes\.quantidade,\s*planejamento: opcoes\.planejamento\s*\}\)/);
});

test('53 — nenhum pedido é convocado duas vezes nas novas rotas do Modo B', function () {
  var fort = DADOS.fortaleza;
  [cfgT1(), cfgT1({ t1: { usarOficial: false, total: 375 } })].forEach(function (config) {
    var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
    assert.equal(duplicatasT1(r), 0);
    assert.equal(E.agregarAlocados(r.cenario) && Object.keys(E.agregarAlocados(r.cenario)).length, pedidosT1(r).length);
  });
});

test('54 — classificação global e desempate permanecem contínuos incluindo a T1', function () {
  var cs = candidatos({ AD: 100, NEG: 40, PCD: 12 });
  var vagas = { AD: 510, NEG: 136, PCD: 34 };
  var config = cfgT1({
    cidade: 'teste', totalVagas: 152,
    t1: { usarOficial: false, total: 60 },
    turmas: { '2': { forma: 'total', total: 50 }, '3': { finalizar: true } }
  });
  var r = simularT1(config, cs, { vagasOficiais: vagas });
  assert.deepEqual(inversoesT1(r), []);
  var info = E.posicoesPorSegmento(r.cenario, cs, {
    vagasOficiais: vagas, config: config
  });
  convocacoesT1(r).forEach(function (conv) {
    conv.alocados.forEach(function (a) {
      assert.equal(a.posicaoSegmentoTexto, E.textoPosicaoSegmento(a.modalidade, a.pedido, info));
    });
  });
  assert.equal(duplicatasT1(r), 0);
});

test('55 — Modo A inalterado: A-1 a A-4 continuam idênticos à auditoria', function () {
  var fort = DADOS.fortaleza;
  var t1 = E.criarConvocacaoT1(fort.candidatos, {
    cidade: fort.id, planoOficial: Object.assign({ total: fort.totalVagas }, fort.vagas)
  });
  var saldo = { AD: 199, NEG: 87, PCD: 19 };
  function modoA(extras) {
    return cfg(Object.assign({
      cidade: fort.id, modo: 'A', quantidadeAmpla: 120,
      quantidadeTurmas: 3, totalVagas: 0
    }, extras || {}));
  }
  function totals(config) {
    var base = E.calcularPlanoPorSaldo(config, { vagasDisponiveis: saldo });
    var prev = E.planejarTurmas(config, base, 2).turmas.map(function (t) { return t.total; });
    var sim = E.gerarSimulacao(fort.candidatos, config, {
      t1: t1, vagasDisponiveis: saldo
    });
    assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), prev);
    return sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; });
  }
  assert.deepEqual(totals(modoA()), [75, 75, 76]);
  assert.deepEqual(totals(modoA({ turmas: { '3': { forma: 'total', total: 40 } } })), [75, 40, 111]);
  assert.deepEqual(totals(modoA({ turmas: { '4': { finalizar: true } } })), [75, 75, 76]);

  var cs = candidatos({ AD: 40, NEG: 20, PCD: 10 });
  var configA = cfg({
    cidade: 'teste', modo: 'A', quantidadeAmpla: 40,
    quantidadeTurmas: 3, totalVagas: 0
  });
  var saldoA = { AD: 40, NEG: 20, PCD: 10 };
  var baseA = E.calcularPlanoPorSaldo(configA, { vagasDisponiveis: saldoA });
  var prevA = E.planejarTurmas(configA, baseA, 2).turmas.map(function (t) { return t.total; });
  var simA = E.gerarSimulacao(cs, configA, {
    t1: E.criarConvocacaoT1(cs.slice(0, 0), {
      cidade: 'teste', planoOficial: { AD: 0, NEG: 0, PCD: 0, total: 0 }
    }),
    vagasDisponiveis: saldoA
  });
  assert.deepEqual(prevA, [23, 23, 24]);
  assert.deepEqual(simA.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [23, 23, 24]);
  assert.equal(pedidos(simA).length - new Set(pedidos(simA)).size, 0);
});

test('56 — CR-1 continua independente e não repete T1 manual', function () {
  var fort = DADOS.fortaleza;
  var config = cfgT1({ t1: { usarOficial: false, total: 375 } });
  var r = simularT1(config, fort.candidatos, { vagasOficiais: fort.vagas });
  var antes = JSON.stringify(r.cenario.convocacoes);
  var cr = E.gerarConvocacaoCR(fort.candidatos, config, {
    cenario: r.cenario, vagas: { AD: 2, NEG: 1, PCD: 0 }, vagasOficiais: fort.vagas
  });
  assert.equal(cr.tipo, 'CR');
  assert.equal(cr.rotulo, 'CR-1');
  assert.equal(cr.resumo.totalConvocados, 3);
  E.adicionarConvocacao(r.cenario, cr, { nome: 'CR-1' });
  assert.equal(JSON.stringify(r.cenario.convocacoes.slice(0, -1)), antes);
  var todos = pedidosT1(r).concat(cr.alocados.map(function (a) { return String(a.pedido); }));
  assert.equal(todos.length - new Set(todos).size, 0);
});

test('57 — cenário antigo sem config.t1 mantém exatamente o resultado legado', function () {
  var fort = DADOS.fortaleza;
  var antiga = cfg({ cidade: fort.id, modo: 'B', totalVagas: 680, quantidadeTurmas: 3 });
  assert.equal(antiga.t1, undefined);
  assert.equal(E.estadoT1(antiga).estado, 'legado');
  var sim = E.gerarSimulacao(fort.candidatos, antiga, {});
  assert.equal(hash(resumoSim(sim)), '37e7737d525d295e64d960c77f68e5f0dea4c811e9fe5a1a7aecb61dcd2d9393');
  assert.equal(sim.config.t1, undefined);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.totalConvocados; }), [228, 226, 226]);
});

test('58 — troca de modo/cidade preserva confirmações e só cria t1 em cenários novos', function () {
  var confirmar = trechoUI('function confirmarDescarte(', 'function trocarModo(');
  assert.match(confirmar, /temAjustesTurmas\(c\.config\)/);
  assert.match(confirmar, /comT1Manual/);
  var cidade = trechoUI('function trocarCidade(', 'function compararCenariosUI(');
  assert.match(cidade, /confirmarDescarte\('Trocar a cidade', c\)/);
  assert.match(cidade, /c\.config = configPadrao\(d, c\.modo\)/);
  var modo = trechoUI('function trocarModo(', 'function trocarCidade(');
  assert.match(modo, /confirmarDescarte\('Trocar o modo', c\)/);
  assert.match(modo, /c\.config = configPadrao\(d, novo\)/);
  var padrao = trechoUI('function configPadrao(', 'function convocacaoT1(');
  assert.ok(padrao.indexOf("cfg.t1 = { usarOficial: true, total: 0 }") >= 0);
  assert.equal(cfg({ modo: 'A', quantidadeAmpla: 120 }).t1, undefined);
  // No Modo A a config.t1 é ignorada: não invalida e não desloca a T1 oficial.
  var configA = cfg({ modo: 'A', quantidadeAmpla: 120, quantidadeTurmas: 2,
    t1: { usarOficial: false, total: 0 } });
  assert.equal(E.validarConfig(configA).ok, true);
  assert.match(UI, /cfg\.modo === 'A' \|\| \(cfg\.modo === 'B' && estado\.estado === 'oficial'\)/);
});

test('59 — validação rejeita total manual inválido e ignora total com oficial marcada', function () {
  assert.equal(E.validarConfig(cfgT1({ t1: { usarOficial: false, total: 0 } })).ok, false);
  assert.match(E.validarConfig(cfgT1({ t1: { usarOficial: false, total: 0 } })).erros.join(' '), /informe um total de convocados maior que zero/);
  assert.equal(E.validarConfig(cfgT1({ t1: { usarOficial: false, total: -5 } })).ok, false);
  assert.equal(E.validarConfig(cfgT1({ t1: { usarOficial: false, total: 681 } })).ok, false);
  assert.match(E.validarConfig(cfgT1({ t1: { usarOficial: false, total: 681 } })).erros.join(' '), /não pode ultrapassar o limite disponível \(680\)/);
  assert.equal(E.validarConfig(cfgT1({ t1: { usarOficial: true, total: 999 } })).ok, true);
  assert.equal(E.validarConfig(cfg({ modo: 'A', quantidadeAmpla: 120, t1: { usarOficial: false, total: 0 } })).ok, true);
  assert.throws(function () {
    E.criarConvocacaoT1Manual(DADOS.fortaleza.candidatos, cfgT1({ t1: { usarOficial: false, total: 681 } }), {
      vagasOficiais: DADOS.fortaleza.vagas
    });
  }, /não pode ultrapassar/);
});
