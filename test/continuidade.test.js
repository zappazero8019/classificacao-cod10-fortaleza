'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../simulacao/dados-oficiais.js');
const E = require('../simulacao/engine.js');

const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const DADOS = D.extrair(HTML);
const PADRAO = { ampla: 75, negros: 20, pcd: 5 };

function config(cidade, turmas, total) {
  return E.normalizarConfig({
    cidade: cidade || null,
    modo: 'B',
    quantidadeTurmas: turmas,
    totalVagas: total,
    quantidadeAmpla: 0,
    percentuais: PADRAO
  });
}

function relacao(simulacao) {
  const mapa = E.agregarAlocados(simulacao);
  return Object.keys(mapa).sort().map(function (pedido) {
    const a = mapa[pedido];
    return [pedido, a.nome, a.classGeral, a.modalidade, a.nota, a.posicaoSegmentoTexto];
  });
}

function sinteticos(quantidade) {
  const arr = [];
  for (let i = 1; i <= quantidade; i++) {
    const eNegro = i % 7 === 0;
    const ePcD = i % 11 === 0;
    arr.push({
      pedido: String(i), nome: 'CANDIDATO ' + i,
      nota: 400 - i, classGeral: i, ordem: i,
      segmento: ePcD ? 'PcD' : eNegro ? 'Negro' : 'Ampla',
      eNegro: eNegro, ePcD: ePcD
    });
  }
  return arr;
}

test('chamada única e T1+T2 produzem exatamente a mesma relação (dados sintéticos)', function () {
  const candidatos = sinteticos(300);
  const unica = E.gerarSimulacao(candidatos, config(null, 1, 100));
  const turmas = E.gerarSimulacao(candidatos, config(null, 2, 100));

  assert.deepEqual(relacao(turmas), relacao(unica));
  assert.equal(relacao(unica).length, 100);
  assert.equal(turmas.convocacoes.reduce(function (s, c) { return s + c.alocados.length; }, 0), 100);

  const por = { AD: 0, NEG: 0, PCD: 0 };
  Object.keys(E.agregarAlocados(turmas)).forEach(function (p) {
    por[E.agregarAlocados(turmas)[p].modalidade]++;
  });
  assert.deepEqual(por, { AD: 75, NEG: 20, PCD: 5 });
});

test('negro dentro da ampla continua negro, não consome reserva e mantém a posição na chamada única e nas turmas', function () {
  const candidatos = sinteticos(300);
  const unica = E.gerarSimulacao(candidatos, config(null, 1, 100));
  const turmas = E.gerarSimulacao(candidatos, config(null, 2, 100));

  [unica, turmas].forEach(function (sim) {
    const negrosNaAmpla = sim.convocacoes.reduce(function (s, conv) {
      return s.concat(conv.alocados.filter(function (a) { return a.eNegro && a.modalidade === 'AD'; }));
    }, []);
    assert.ok(negrosNaAmpla.length > 0);
    negrosNaAmpla.forEach(function (a) {
      assert.equal(a.consumiuVagaReservada, false);
      assert.equal(a.situacaoModalidade, 'Ampla — negro aprovado pela ampla');
    });
    const mapa = E.agregarAlocados(sim);
    assert.equal(mapa['7'].modalidade, 'AD');
    assert.equal(mapa['7'].consumiuVagaReservada, false);
    assert.equal(mapa['7'].posicaoSegmentoTexto, '7/75');
  });

  assert.equal(turmas.convocacoes[0].alocados.filter(function (a) { return a.modalidade === 'AD'; })[0].posicaoSegmentoTexto, '1/75');
  assert.equal(turmas.convocacoes[1].alocados.filter(function (a) { return a.modalidade === 'AD'; })[0].posicaoSegmentoTexto, '39/75');
  assert.equal(turmas.convocacoes[1].alocados.filter(function (a) { return a.modalidade === 'NEG'; })[0].posicaoSegmentoTexto, '11/20');
  assert.equal(turmas.convocacoes[1].alocados.filter(function (a) { return a.modalidade === 'PCD'; })[0].posicaoSegmentoTexto, '4/5');
});

test('ordem por nota e desempate por ordem é a mesma nas duas formas de gerar', function () {
  const candidatos = sinteticos(40);
  candidatos[3].nota = candidatos[2].nota;
  candidatos[3].ordem = candidatos[2].ordem + 1;
  const unica = E.gerarSimulacao(candidatos, config(null, 1, 20));
  const turmas = E.gerarSimulacao(candidatos, config(null, 2, 20));

  assert.deepEqual(relacao(turmas), relacao(unica));
  [unica, turmas].forEach(function (sim) {
    sim.convocacoes.forEach(function (conv) {
      const classes = conv.alocados.map(function (a) { return a.classGeral; });
      assert.deepEqual(classes, classes.slice().sort(function (a, b) { return a - b; }));
    });
  });
  assert.equal(E.agregarAlocados(unica)['4'].classGeral, 4);
});

test('Fortaleza: os 30 convocados da chamada única continuam presentes nas duas turmas', function () {
  const d = DADOS.fortaleza;
  const total = d.vagas.AD + d.vagas.NEG + d.vagas.PCD;
  const unica = E.gerarSimulacao(d.candidatos, config(d.id, 1, total), { vagasOficiais: d.vagas });
  const turmas = E.gerarSimulacao(d.candidatos, config(d.id, 2, total), { vagasOficiais: d.vagas });

  const antes = E.agregarAlocados(unica);
  const depois = E.agregarAlocados(turmas);
  assert.equal(Object.keys(antes).length, 680);
  assert.deepEqual(relacao(turmas), relacao(unica));
  Object.keys(antes).forEach(function (p) {
    assert.ok(depois[p], 'convocado desapareceu: ' + antes[p].nome);
    assert.equal(depois[p].modalidade, antes[p].modalidade);
  });

  const desapareciam = [
    'RAFAEL FREITAS DE SOUZA', 'CAZILAS QUEVILY RIBEIRO DE MOURA',
    'PAULO AUGUSTO DE FREITAS ARAUJO', 'SAMUEL DE CARVALHO ABREU',
    'WESDLEY JOSE SILVA DE CASTRO', 'CLAUDIO HENRIQUE DE SOUSA NASCIMENTO',
    'LUIZ ALDERLAN DE AMORIM AGUIAR SILVA', 'GILBERTO AGOSTINHO DA SILVA',
    'MIRELY AMARAL DA SILVA', 'GERBESON DOS SANTOS CORREIA',
    'FRANCISCO ALBERTO RIBEIRO DA CRUZ', 'JOSE ROBERTO DA SILVA EVANGELISTA',
    'FRANCISCA DAS CHAGAS ALVES DIAS', 'EDILENA DA CONCEICAO NUNES DE PAIVA',
    'JONH WILLESON COSTA SOUSA', 'ANA KELLY NASCIMENTO DA SILVA',
    'FRANCISCO JUCIVALDO FERNANDES DA COSTA', 'FLAVIANE DA CONCEICAO VALE',
    'SUIANNY FELIX RODRIGUES', 'JOHNETO GURGEL TEIXEIRA',
    'EDENILSON SOUSA MELO', 'GIOCONDA PAULA OLIVEIRA SOUZA',
    'RENATA FRANCA LOPES', 'FRANCIEL ALVES DA SILVA',
    'LUCAS DA SILVA ESTEVAM', 'JOSE ATILA DOS SANTOS NASCIMENTO',
    'CLAUDIA BRITO DOURADO NOGUEIRA', 'FRANCISCO JARBAS MAIA FORTE',
    'JOSE ADAO ALVES FILHO', 'GABRIEL RODRIGUES SILVA'
  ];
  const nomes = {};
  Object.keys(depois).forEach(function (p) { nomes[depois[p].nome] = depois[p]; });
  desapareciam.forEach(function (nome) {
    assert.ok(nomes[nome], 'ausente no acumulado das turmas: ' + nome);
    assert.match(nomes[nome].posicaoSegmentoTexto, /^\d+\/(136|34)$/);
  });

  const por = { AD: 0, NEG: 0, PCD: 0 };
  Object.keys(depois).forEach(function (p) { por[depois[p].modalidade]++; });
  assert.deepEqual(por, { AD: 510, NEG: 136, PCD: 34 });
  assert.equal(turmas.convocacoes.reduce(function (s, c) { return s + c.alocados.length; }, 0), total);

  const t1 = turmas.convocacoes[0];
  const t2 = turmas.convocacoes[1];
  assert.equal(t1.alocados.filter(function (a) { return a.modalidade === 'AD'; })[0].posicaoSegmentoTexto, '1/510');
  assert.equal(t2.alocados.filter(function (a) { return a.modalidade === 'AD'; })[0].posicaoSegmentoTexto, '256/510');
  assert.equal(t2.alocados.filter(function (a) { return a.modalidade === 'NEG'; })[0].posicaoSegmentoTexto, '69/136');
  assert.equal(t2.alocados.filter(function (a) { return a.modalidade === 'PCD'; })[0].posicaoSegmentoTexto, '18/34');

  const tatiane = nomes['TATIANE OLIVEIRA RIBEIRO'];
  assert.equal(tatiane.modalidade, 'AD');
  assert.equal(tatiane.consumiuVagaReservada, false);
  assert.equal(tatiane.situacaoModalidade, 'Ampla — negro aprovado pela ampla');

  const controle = E.controleAcumulado({
    vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: turmas.convocacoes
  });
  assert.equal(controle.totais.saldo, 0);
  controle.porModalidade.forEach(function (m) { assert.equal(m.saldo, 0); });
});

test('as três cidades mantêm a mesma relação na chamada única e nas turmas', function () {
  Object.keys(DADOS).forEach(function (id) {
    const d = DADOS[id];
    const total = d.vagas.AD + d.vagas.NEG + d.vagas.PCD;
    const unica = E.gerarSimulacao(d.candidatos, config(id, 1, total), { vagasOficiais: d.vagas });
    const turmas = E.gerarSimulacao(d.candidatos, config(id, 2, total), { vagasOficiais: d.vagas });
    assert.deepEqual(relacao(turmas), relacao(unica), id);
    assert.equal(relacao(unica).length, total, id);
  });
});

test('Modo A conserva o fluxo turma a turma do HEAD, inclusive no cenário sintético', function () {
  // Golden gerado com o motor do HEAD 1245815: 0 remanescentes nas quatro
  // turmas. A alocação global do Modo B produziria 21 remanescentes neste
  // mesmo cenário; o Modo A não deve adotar esse comportamento.
  const candidatos = [];
  for (let i = 1; i <= 400; i++) {
    candidatos.push({
      cidade: 'teste', pedido: String(i), nome: 'Candidato ' + i,
      ordem: i, classGeral: i, nota: 1000 - i,
      segmento: i % 5 === 0 ? 'PcD' : i % 3 === 0 ? 'Negro' : 'Ampla',
      eNegro: i % 3 === 0, ePcD: i % 5 === 0,
      status: 'NAO CONVOCADO', desistente: false, t1Oficial: null
    });
  }
  [1, 2, 3].forEach(function (pedido, i) {
    candidatos[pedido - 1].t1Oficial = {
      ordem: i + 1, bloco: i === 0 ? 'NEGRO' : 'AMPLA', classNoBloco: i + 1,
      pedido: String(pedido), nome: candidatos[pedido - 1].nome,
      nota: candidatos[pedido - 1].nota, classGeral: pedido,
      segmento: candidatos[pedido - 1].segmento,
      vaga: i === 0 ? 'NEG' : i === 1 ? 'PCD' : 'AD',
      vagaTexto: 'vaga ' + (i + 1) + '/1',
      posModalidade: (i + 1) + '/1', vagaIndice: i + 1, vagaTotal: 1,
      status: 'T1 — NOMEADO'
    };
  });
  const t1 = E.criarConvocacaoT1(candidatos, {
    planoOficial: { AD: 1, NEG: 1, PCD: 1, total: 3 }
  });
  assert.deepEqual(t1.alocados.map(function (a) { return [a.pedido, a.modalidade]; }),
    [['1', 'NEG'], ['2', 'PCD'], ['3', 'AD']]);

  const sim = E.gerarSimulacao(candidatos, E.normalizarConfig({
    cidade: 'teste', modo: 'A', quantidadeAmpla: 199, quantidadeTurmas: 4,
    totalVagas: 0, percentuais: PADRAO
  }), { t1: t1, vagasDisponiveis: { AD: 199, NEG: 87, PCD: 19 } });

  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.porModalidade; }), [
    { AD: 57, NEG: 15, PCD: 4 },
    { AD: 57, NEG: 15, PCD: 4 },
    { AD: 57, NEG: 15, PCD: 4 },
    { AD: 28, NEG: 42, PCD: 7 }
  ]);
  assert.deepEqual(sim.convocacoes.map(function (c) { return c.resumo.remanescentes; }), [0, 0, 0, 0]);

  const relacaoGolden = sim.convocacoes.map(function (c) {
    return {
      rotulo: c.rotulo,
      porModalidade: c.resumo.porModalidade,
      remanescentes: c.resumo.remanescentes,
      alocados: c.alocados.map(function (a) {
        return [a.pedido, a.modalidade, a.submodalidade, a.posicaoSegmentoTexto];
      })
    };
  });
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(relacaoGolden)).digest('hex'),
    '8c8618fe9c2a9360c20b3a265972d6ca020d1c0e557d48ad1e68b391c5909c0b');
});

test('os dados oficiais das três cidades permanecem preservados', function () {
  const esperado = {
    fortaleza: { vagas: { AD: 510, NEG: 136, PCD: 34 }, t1: 375 },
    juazeiro: { vagas: { AD: 107, NEG: 28, PCD: 7 }, t1: 56 },
    sobral: { vagas: { AD: 107, NEG: 28, PCD: 7 }, t1: 63 }
  };
  Object.keys(esperado).forEach(function (id) {
    const d = DADOS[id];
    assert.deepEqual(d.vagas, esperado[id].vagas, id);
    assert.equal(d.totalVagas,
      esperado[id].vagas.AD + esperado[id].vagas.NEG + esperado[id].vagas.PCD, id);
    assert.equal(d.t1.length, esperado[id].t1, id);

    const t1 = E.criarConvocacaoT1(d.candidatos, {
      cidade: d.id,
      planoOficial: Object.assign({ total: d.totalVagas }, d.vagas)
    });
    assert.equal(t1.alocados.length, d.t1.length, id);
    const publicados = d.t1.map(function (x) { return String(x.pedido); }).sort();
    const gerados = t1.alocados.map(function (a) { return String(a.pedido); }).sort();
    assert.deepEqual(gerados, publicados, id);
  });
});
