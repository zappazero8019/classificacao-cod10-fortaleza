/*
 * Simulador SEAS — motor de simulação de convocações e turmas.
 *
 * Regras oficiais preservadas (Edital nº 01/2024 – SEAS/SPS, DOE 27/03/2024):
 *  - Item 61: 5% das vagas para PcD.
 *  - Itens 72 e 72.1: 20% das vagas para negros; arredondamento comercial.
 *  - Itens 71 e 76: vagas de reserva não ocupadas revertem para a ampla.
 *  - Itens 74 e 144: negro aprovado dentro da ampla não consome a reserva.
 *  - Item 155: a classificação geral já contém os desempates oficiais.
 *
 * Critérios alternativos de ordenação foram removidos: a classificação geral
 * é a única fonte de ordem. O motor é puro: não lê nem altera o DOM e não
 * modifica os dados oficiais.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    root.SimuladorSEAS = root.SimuladorSEAS || {};
    root.SimuladorSEAS.Engine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSAO = '2.0.0';

  var MODALIDADES = {
    AD: { id: 'AD', nome: 'Ampla concorrência', curto: 'Ampla', cor: '#4472c4' },
    NEG: { id: 'NEG', nome: 'Reservada a negros', curto: 'Negros', cor: '#7030a0' },
    PCD: { id: 'PCD', nome: 'Reservada a PcD', curto: 'PcD', cor: '#c55a11' }
  };

  var ORDEM_MODALIDADES = ['AD', 'NEG', 'PCD'];

  function numero(valor, padrao) {
    var n = typeof valor === 'number' ? valor : parseFloat(String(valor == null ? '' : valor).replace(',', '.'));
    return isFinite(n) ? n : (padrao == null ? 0 : padrao);
  }

  function inteiro(valor, padrao) {
    var n = Math.round(numero(valor, padrao));
    return isFinite(n) ? n : (padrao == null ? 0 : padrao);
  }

  function somaArray(arr) {
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s;
  }

  function copiar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function arredondarComercial(x) {
    return Math.floor(x + 0.5 + 1e-12);
  }

  /**
   * Distribui um total inteiro segundo pesos, garantindo soma exata.
   * Usado apenas para repartir cada modalidade entre as turmas.
   */
  function distribuirProporcional(total, pesos, metodo) {
    total = Math.max(0, inteiro(total, 0));
    metodo = metodo || 'comercial';
    var ps = (pesos || []).map(function (p) { return Math.max(0, numero(p, 0)); });
    if (!ps.length) throw new Error('É necessário pelo menos um peso para distribuir as vagas.');
    var somaPesos = somaArray(ps);
    if (somaPesos <= 0) throw new Error('A soma dos pesos deve ser maior que zero.');

    var brutos = ps.map(function (p) { return total * p / somaPesos; });
    var base;
    if (metodo === 'cima') base = brutos.map(function (x) { return Math.ceil(x - 1e-12); });
    else if (metodo === 'comercial') base = brutos.map(function (x) { return arredondarComercial(x); });
    else base = brutos.map(function (x) { return Math.floor(x + 1e-12); });

    var restos = brutos.map(function (x, i) {
      return { i: i, resto: x - Math.floor(x + 1e-12) };
    });
    var dif = total - somaArray(base);

    function ordemMaioresRestos() {
      return restos.slice().sort(function (a, b) {
        return (b.resto - a.resto) || (a.i - b.i);
      }).map(function (x) { return x.i; });
    }
    function ordemMenoresRestos() {
      return restos.slice().sort(function (a, b) {
        return (a.resto - b.resto) || (b.i - a.i);
      }).map(function (x) { return x.i; });
    }

    if (dif > 0) {
      var ordemAdd = metodo === 'baixo' ? restos.map(function (x) { return x.i; }) : ordemMaioresRestos();
      for (var k = 0; k < dif; k++) base[ordemAdd[k % ordemAdd.length]]++;
    } else if (dif < 0) {
      var ordemDel = metodo === 'cima' ? restos.map(function (x) { return x.i; }).reverse() : ordemMenoresRestos();
      var faltam = -dif;
      var guarda = 0;
      while (faltam > 0 && guarda++ < 10000) {
        var removeu = false;
        for (var j = 0; j < ordemDel.length && faltam > 0; j++) {
          var idx = ordemDel[j];
          if (base[idx] > 0) { base[idx]--; faltam--; removeu = true; }
        }
        if (!removeu) break;
      }
    }

    var ajuste = total - somaArray(base);
    var pos = 0;
    while (ajuste > 0) { base[pos % base.length]++; ajuste--; pos++; }
    while (ajuste < 0) {
      var achou = false;
      for (var q = base.length - 1; q >= 0; q--) {
        if (base[q] > 0) { base[q]--; ajuste++; achou = true; break; }
      }
      if (!achou) break;
    }
    return base;
  }

  /**
   * Distribuição oficial entre os três segmentos. A ampla absorve o resíduo.
   */
  function distribuirSegmentos(total, p, metodo) {
    total = Math.max(0, inteiro(total, 0));
    var pesos = [numero(p && p.ampla, 75), numero(p && p.negros, 20), numero(p && p.pcd, 5)];
    function arred(x) {
      if (metodo === 'baixo') return Math.floor(x + 1e-12);
      if (metodo === 'cima') return Math.ceil(x - 1e-12);
      return arredondarComercial(x);
    }
    var neg = Math.max(0, Math.min(total, arred(total * pesos[1] / 100)));
    var pcd = Math.max(0, Math.min(total - neg, arred(total * pesos[2] / 100)));
    var ad = total - neg - pcd;
    if (ad < 0) {
      var excesso = -ad;
      var corte = Math.min(neg, excesso);
      neg -= corte;
      excesso -= corte;
      pcd = Math.max(0, pcd - excesso);
      ad = total - neg - pcd;
    }
    return [ad, neg, pcd];
  }

  function validarPercentuais(p) {
    var erros = [];
    var ad = numero(p.ampla, 75), neg = numero(p.negros, 20), pcd = numero(p.pcd, 5);
    if (ad < 0 || neg < 0 || pcd < 0) erros.push('Os percentuais não podem ser negativos.');
    if (ad > 100 || neg > 100 || pcd > 100) erros.push('Cada percentual deve estar entre 0% e 100%.');
    var soma = ad + neg + pcd;
    if (Math.abs(soma - 100) > 0.01) {
      erros.push('A soma de ampla + negros + PcD deve ser 100% (atual: ' + soma.toFixed(2).replace('.', ',') + '%).');
    }
    if (ad <= 0) erros.push('O percentual da ampla deve ser maior que zero: as reservas são calculadas em relação a ela.');
    return erros;
  }

  /**
   * Configuração individual das turmas a partir da T2, indexada pelo número
   * da turma. Entradas ausentes preservam integralmente o comportamento atual.
   */
  function normalizarTurmas(turmas) {
    var out = {};
    var src = (turmas && typeof turmas === 'object') ? turmas : {};
    Object.keys(src).forEach(function (chave) {
      var numero = inteiro(chave, 0);
      if (numero < 2 || numero > 99) return;
      var t = src[chave] || {};
      var forma = t.forma === 'total' ? 'total' : 'percentual';
      out[String(numero)] = {
        forma: forma,
        total: forma === 'total' ? Math.max(0, inteiro(t.total != null ? t.total : t.quantidade, 0)) : 0,
        finalizar: !!t.finalizar
      };
    });
    return out;
  }

  /** Faixa de turmas configuráveis: A = T2..T(q+1), B = T2..Tq. */
  function faixaTurmasConfiguraveis(config) {
    var cfg = config || {};
    var inicio = cfg.modo === 'A' ? 2 : 1;
    var quantidade = inteiro(cfg.quantidadeTurmas != null ? cfg.quantidadeTurmas : cfg.turmas, 1);
    return { menor: Math.max(2, inicio), maior: inicio + quantidade - 1 };
  }

  /**
   * Remove definitivamente do próprio objeto as configurações de turmas que
   * não existem mais. Sem isso, um aumento posterior da quantidade faria as
   * configurações antigas reaparecerem. Convocações já geradas não são tocadas.
   */
  function removerTurmasExcluidas(config) {
    if (!config || !config.turmas || typeof config.turmas !== 'object') return [];
    var faixa = faixaTurmasConfiguraveis(config);
    var removidas = [];
    Object.keys(config.turmas).forEach(function (chave) {
      var numero = inteiro(chave, 0);
      if (numero < faixa.menor || numero > faixa.maior) {
        delete config.turmas[chave];
        removidas.push(chave);
      }
    });
    return removidas;
  }

  function temConfigTurmas(cfg, primeiro, quantidade) {
    var t = (cfg && cfg.turmas) || {};
    var inicio = inteiro(primeiro, cfg && cfg.modo === 'A' ? 2 : 1);
    var q = inteiro(quantidade != null ? quantidade : (cfg && cfg.quantidadeTurmas), 1);
    return Object.keys(t).some(function (chave) {
      var numero = inteiro(chave, 0);
      var x = t[chave];
      // Configurações órfãs (turma removida) não podem alterar o resultado.
      return numero >= Math.max(2, inicio) && numero < inicio + q &&
        !!x && ((x.forma === 'total' && x.total > 0) || !!x.finalizar);
    });
  }

  /**
   * Configuração da T1 no Modo B. Ausência (`config.t1` inexistente) significa
   * comportamento legado e nunca é convertida automaticamente em T1 oficial.
   * A flag `usarOficial` prevalece sobre `total`, que é ignorado quando a T1
   * oficial está selecionada.
   */
  function normalizarT1(t1) {
    if (!t1 || typeof t1 !== 'object') return null;
    return {
      usarOficial: t1.usarOficial === true,
      total: inteiro(t1.total, 0)
    };
  }

  /** Estado efetivo da T1: legado, oficial ou manual. */
  function estadoT1(config) {
    var cfg = normalizarConfig(config);
    if (!cfg.t1) return { estado: 'legado', usarOficial: false, total: 0 };
    if (cfg.t1.usarOficial) return { estado: 'oficial', usarOficial: true, total: 0 };
    return { estado: 'manual', usarOficial: false, total: inteiro(cfg.t1.total, 0) };
  }

  function normalizarConfig(config) {
    config = config || {};
    removerTurmasExcluidas(config);
    var p = config.percentuais || {};
    var out = {
      cidade: config.cidade || null,
      modo: config.modo === 'A' ? 'A' : 'B',
      quantidadeTurmas: inteiro(config.quantidadeTurmas != null ? config.quantidadeTurmas : config.turmas, 1),
      quantidadeAmpla: inteiro(config.quantidadeAmpla != null ? config.quantidadeAmpla : config.ampla, 0),
      // Modo B (livre): total informado pelo usuário. Zero mantém o comportamento
      // legado, em que a ampla informada definia o plano.
      totalVagas: inteiro(config.totalVagas != null ? config.totalVagas : config.vagasTotais, 0),
      percentuais: {
        ampla: numero(p.ampla != null ? p.ampla : 75, 75),
        negros: numero(p.negros != null ? p.negros : 20, 20),
        pcd: numero(p.pcd != null ? p.pcd : 5, 5)
      },
      turmas: normalizarTurmas(config.turmas),
      observacao: config.observacao || ''
    };
    var t1 = normalizarT1(config.t1);
    if (t1) out.t1 = t1;
    return out;
  }

  function validarConfig(config, opcoes) {
    opcoes = opcoes || {};
    var cfg = normalizarConfig(config);
    var erros = validarPercentuais(cfg.percentuais);
    var avisos = [];
    if (cfg.quantidadeTurmas < 1 || cfg.quantidadeTurmas > 99) {
      erros.push('A quantidade de turmas simuladas deve estar entre 1 e 99.');
    }
    if (cfg.quantidadeAmpla < 0) erros.push('A quantidade de convocados da ampla não pode ser negativa.');
    if (cfg.totalVagas < 0) erros.push('O total de vagas do concurso não pode ser negativo.');
    if (cfg.modo === 'B' && cfg.totalVagas === 0 && cfg.quantidadeAmpla === 0) {
      avisos.push('Informe o total de vagas do concurso (ou a ampla, no modo legado) para gerar a simulação.');
    }
    if (cfg.modo === 'A' && cfg.quantidadeAmpla === 0) {
      avisos.push('Informe a quantidade de convocados da ampla para gerar a simulação.');
    }
    var primeiroTurma = cfg.modo === 'A' ? 2 : 1;
    Object.keys(cfg.turmas).forEach(function (chave) {
      var numero = inteiro(chave, 0);
      var t = cfg.turmas[chave];
      if (numero < Math.max(2, primeiroTurma) || numero >= primeiroTurma + cfg.quantidadeTurmas) return;
      if (t.forma === 'total' && t.total <= 0) {
        erros.push('T' + numero + ': informe um total de convocados maior que zero na Opção B (ou volte à Opção A).');
      }
    });
    // A T1 configurável existe somente no Modo B. No Modo A o campo é ignorado,
    // preservando integralmente o fluxo oficial.
    if (cfg.modo === 'B' && cfg.t1 && !cfg.t1.usarOficial) {
      var totalT1 = inteiro(cfg.t1.total, 0);
      if (totalT1 <= 0) {
        erros.push('T1 manual: informe um total de convocados maior que zero.');
      }
      var limiteT1 = 0;
      if (cfg.totalVagas > 0) limiteT1 = cfg.totalVagas;
      else if (opcoes.vagasOficiais) {
        var v = opcoes.vagasOficiais;
        limiteT1 = inteiro(v.total, 0) || (inteiro(v.AD, 0) + inteiro(v.NEG, 0) + inteiro(v.PCD, 0));
      }
      if (totalT1 > 0 && limiteT1 > 0 && totalT1 > limiteT1) {
        erros.push('T1 manual: o total informado (' + totalT1 + ') não pode ultrapassar o limite disponível (' + limiteT1 + ').');
      }
    }
    return { ok: erros.length === 0, erros: erros, avisos: avisos, config: cfg };
  }

  /**
   * Modo B. Com `totalVagas` informado, o total é repartido pelos percentuais
   * com o mesmo critério oficial usado nas demais distribuições: arredondamento
   * comercial para negros e PcD, com a ampla absorvendo o resíduo. Assim
   * AD + NEG + PCD é sempre exatamente o total informado, sem vaga extra.
   *
   * Sem `totalVagas`, mantém-se o comportamento legado em que a ampla informada
   * definia as reservas — necessário para cenários salvos anteriormente.
   *
   *   [AD,NEG,PCD] = distribuirSegmentos(TOTAL, percentuais, 'comercial')
   */
  function calcularVagasPorModalidade(config, opcoes) {
    var cfg = normalizarConfig(config);
    var validacao = validarConfig(cfg);
    if (!validacao.ok) {
      var e = new Error(validacao.erros.join(' '));
      e.erros = validacao.erros;
      throw e;
    }
    var p = cfg.percentuais;
    var disp = (opcoes && opcoes.vagasDisponiveis) || {};
    function limite(valor) {
      if (valor == null) return Infinity;
      return Math.max(0, inteiro(valor, 0));
    }
    var maxAD = limite(disp.AD), maxNEG = limite(disp.NEG), maxPCD = limite(disp.PCD);
    var usarTotal = cfg.totalVagas > 0;
    var pedidoAD;
    var negBruto;
    var pcdBruto;
    if (usarTotal) {
      var partes = distribuirSegmentos(cfg.totalVagas, p, 'comercial');
      pedidoAD = partes[0];
      negBruto = partes[1];
      pcdBruto = partes[2];
    } else {
      pedidoAD = Math.max(0, cfg.quantidadeAmpla);
      negBruto = arredondarComercial(pedidoAD * p.negros / p.ampla);
      pcdBruto = arredondarComercial(pedidoAD * p.pcd / p.ampla);
    }
    var ampla = Math.min(pedidoAD, maxAD);
    var neg = Math.min(negBruto, maxNEG);
    var pcd = Math.min(pcdBruto, maxPCD);
    var total = ampla + neg + pcd;

    var avisos = validacao.avisos.slice();
    if (usarTotal) {
      avisos.push('Modo B livre: ' + cfg.totalVagas + ' vagas repartidas por ' +
        p.ampla + '%/' + p.negros + '%/' + p.pcd + '% com arredondamento comercial; ' +
        'a ampla absorve o resíduo e a soma das modalidades é exata' +
        (total === cfg.totalVagas ? '.' : ', limitada a ' + total + ' pelos limites disponíveis.'));
    }
    if (ampla < pedidoAD) {
      avisos.push('A quantidade de ampla foi limitada a ' + ampla + ' para respeitar as vagas disponíveis da ampla (' + maxAD + ').');
    }
    if (neg < negBruto) {
      avisos.push('A reserva de negros foi limitada a ' + neg + ' para respeitar as vagas disponíveis (' + maxNEG + ').');
    }
    if (pcd < pcdBruto) {
      avisos.push('A reserva de PcD foi limitada a ' + pcd + ' para respeitar as vagas disponíveis (' + maxPCD + ').');
    }

    return {
      AD: ampla, NEG: neg, PCD: pcd,
      total: total,
      percentuais: p,
      config: cfg,
      totalVagasInformado: usarTotal ? cfg.totalVagas : 0,
      origem: usarTotal ? 'total' : 'ampla',
      objetivo: usarTotal ? cfg.totalVagas : total,
      brutos: { AD: pedidoAD, NEG: negBruto, PCD: pcdBruto },
      limites: { AD: maxAD, NEG: maxNEG, PCD: maxPCD },
      avisos: avisos
    };
  }

  /**
   * Modo A: o plano vem do saldo real de cada modalidade após a T1 oficial.
   * Negros e PcD NÃO são derivados da ampla; a ampla informada apenas limita
   * quantas vagas de ampla serão ofertadas.
   */
  function calcularPlanoPorSaldo(config, opcoes) {
    var cfg = normalizarConfig(config);
    var validacao = validarConfig(cfg);
    if (!validacao.ok) {
      var e = new Error(validacao.erros.join(' '));
      e.erros = validacao.erros;
      throw e;
    }
    var disp = (opcoes && opcoes.vagasDisponiveis) || {};
    function limite(valor) {
      return valor == null ? 0 : Math.max(0, inteiro(valor, 0));
    }
    var saldo = {
      AD: limite(disp.AD), NEG: limite(disp.NEG), PCD: limite(disp.PCD)
    };
    var pedidoAD = Math.max(0, cfg.quantidadeAmpla);
    var ampla = Math.min(pedidoAD, saldo.AD);
    var avisos = validacao.avisos.slice();
    avisos.push('Modo A: negros (' + saldo.NEG + ') e PcD (' + saldo.PCD +
      ') usam o saldo real de cada modalidade após a T1 oficial, sem derivação da ampla.');
    if (ampla < pedidoAD) {
      avisos.push('A quantidade de ampla foi limitada a ' + ampla +
        ' para respeitar o saldo disponível de ampla (' + saldo.AD + ').');
    } else if (ampla < saldo.AD) {
      avisos.push('A ampla informada (' + ampla + ') é menor que o saldo disponível (' +
        saldo.AD + '); ' + (saldo.AD - ampla) + ' vaga(s) de ampla não serão ofertadas.');
    }

    return {
      AD: ampla, NEG: saldo.NEG, PCD: saldo.PCD,
      total: ampla + saldo.NEG + saldo.PCD,
      percentuais: cfg.percentuais,
      config: cfg,
      limites: { AD: saldo.AD, NEG: saldo.NEG, PCD: saldo.PCD },
      saldo: saldo,
      avisos: avisos
    };
  }

  /**
   * Reparte cada modalidade separadamente entre as turmas. As turmas
   * intermediárias recebem a parte proporcional; a última recebe o saldo
   * exato, sem arredondamento que crie vagas extras.
   */
  function distribuirTurmasPorModalidade(vagas, quantidade, opcoes) {
    var q = Math.max(1, inteiro(quantidade, 1));
    var pesos = (opcoes && Array.isArray(opcoes.pesos) && opcoes.pesos.length === q)
      ? opcoes.pesos.map(function (x) { return Math.max(0, numero(x, 1)); })
      : new Array(q).fill(1);
    var avisos = [];
    var turmas = [];
    for (var i = 0; i < q; i++) {
      turmas.push({ numero: i + 1, rotulo: 'Turma ' + (i + 1), vagas: { AD: 0, NEG: 0, PCD: 0 }, total: 0 });
    }

    ORDEM_MODALIDADES.forEach(function (seg) {
      var total = Math.max(0, inteiro(vagas && vagas[seg], 0));
      var cotas = distribuirProporcional(total, pesos, 'comercial');
      var usado = 0;
      for (var i = 0; i < q - 1; i++) {
        turmas[i].vagas[seg] = cotas[i];
        usado += cotas[i];
      }
      turmas[q - 1].vagas[seg] = Math.max(0, total - usado);
    });

    turmas.forEach(function (t) {
      t.total = t.vagas.AD + t.vagas.NEG + t.vagas.PCD;
    });
    var soma = turmas.reduce(function (a, t) { return a + t.total; }, 0);
    var esperado = ORDEM_MODALIDADES.reduce(function (a, seg) { return a + Math.max(0, inteiro(vagas && vagas[seg], 0)); }, 0);
    if (soma !== esperado) avisos.push('A soma das turmas (' + soma + ') foi ajustada para ' + esperado + ' convocações.');
    return { turmas: turmas, avisos: avisos };
  }

  /**
   * Modo A: reparte o saldo real entre as turmas. As intermediárias aplicam
   * os percentuais configurados ao TOTAL da turma; a última recebe exatamente
   * o que sobrou em cada modalidade, sem aplicar percentuais sobre si mesma.
   */
  function distribuirTurmasPorSaldo(saldo, quantidadeTurmas, percentuais, opcoes) {
    var q = Math.max(1, inteiro(quantidadeTurmas, 1));
    var pesos = (opcoes && Array.isArray(opcoes.pesos) && opcoes.pesos.length === q)
      ? opcoes.pesos.map(function (x) { return Math.max(0, numero(x, 1)); })
      : new Array(q).fill(1);
    var somaPesos = somaArray(pesos);
    if (somaPesos <= 0) throw new Error('A soma dos pesos deve ser maior que zero.');

    var vagas = {
      AD: Math.max(0, inteiro(saldo && saldo.AD, 0)),
      NEG: Math.max(0, inteiro(saldo && saldo.NEG, 0)),
      PCD: Math.max(0, inteiro(saldo && saldo.PCD, 0))
    };
    var total = vagas.AD + vagas.NEG + vagas.PCD;
    var pendente = { AD: vagas.AD, NEG: vagas.NEG, PCD: vagas.PCD };
    var turmas = [];
    var avisos = [];
    for (var i = 0; i < q; i++) {
      turmas.push({ numero: i + 1, rotulo: 'Turma ' + (i + 1), vagas: { AD: 0, NEG: 0, PCD: 0 }, total: 0 });
    }

    for (var i = 0; i < q - 1; i++) {
      // O arredondamento fica para a última turma: esta recebe o piso.
      var parte = Math.floor(total * pesos[i] / somaPesos);
      var cotas = distribuirSegmentos(parte, percentuais, 'comercial');
      ORDEM_MODALIDADES.forEach(function (seg, idx) {
        var pedido = cotas[idx];
        var permitido = Math.min(pedido, pendente[seg]);
        turmas[i].vagas[seg] = permitido;
        pendente[seg] -= permitido;
        if (permitido < pedido) {
          avisos.push('Turma ' + (i + 1) + ': ' + (pedido - permitido) + ' vaga(s) de ' +
            MODALIDADES[seg].curto + ' não couberam no saldo e passaram para a turma de fechamento.');
        }
      });
    }

    // Última turma: saldo exato de cada modalidade, sem reaplicar percentuais.
    ORDEM_MODALIDADES.forEach(function (seg) {
      turmas[q - 1].vagas[seg] = pendente[seg];
    });
    turmas.forEach(function (t) {
      t.total = t.vagas.AD + t.vagas.NEG + t.vagas.PCD;
    });
    var soma = turmas.reduce(function (a, t) { return a + t.total; }, 0);
    if (soma !== total) avisos.push('A soma das turmas (' + soma + ') foi ajustada para ' + total + ' convocações.');
    return { turmas: turmas, avisos: avisos };
  }

  /**
   * Planeja as cotas das turmas simuladas.
   *
   * Sem configuração individual, delega integralmente às funções históricas
   * (distribuirTurmasPorSaldo no Modo A e distribuirTurmasPorModalidade no
   * Modo B): nenhum resultado anterior é alterado.
   *
   * Com configuração individual, cada turma a partir da T2 pode informar um
   * total de convocados (repartido por distribuirSegmentos, o mesmo
   * arredondamento comercial) ou herdar o saldo real como turma de encerramento.
   */
  function planejarTurmas(config, base, primeiro, opcoes) {
    opcoes = opcoes || {};
    var cfg = normalizarConfig(config);
    // `opcoes.quantidade` permite ao Modo B com T1 configurada planejar apenas
    // T2 em diante, sem alterar a faixa de configurações salva no cenário.
    var q = opcoes.quantidade != null ? Math.max(0, inteiro(opcoes.quantidade, 0)) : cfg.quantidadeTurmas;
    var primeiroNumero = inteiro(primeiro, cfg.modo === 'A' ? 2 : 1);
    if (q <= 0) return { turmas: [], avisos: [], personalizado: false };
    var vagasBase = {
      AD: Math.max(0, inteiro(base && base.AD, 0)),
      NEG: Math.max(0, inteiro(base && base.NEG, 0)),
      PCD: Math.max(0, inteiro(base && base.PCD, 0))
    };

    var usarPorSaldo = cfg.modo === 'A' || opcoes.planejamento === 'por-saldo';
    if (!temConfigTurmas(cfg, primeiroNumero, q)) {
      var legado = usarPorSaldo
        ? distribuirTurmasPorSaldo(vagasBase, q, cfg.percentuais)
        : distribuirTurmasPorModalidade(vagasBase, q);
      return {
        turmas: legado.turmas.map(function (t, i) {
          var numero = primeiroNumero + i;
          return {
            numero: numero,
            rotulo: 'T' + numero,
            vagas: copiar(t.vagas),
            total: t.total,
            planejado: t.total,
            forma: 'percentual',
            finalizar: false,
            encerramento: i === q - 1,
            avisos: []
          };
        }),
        avisos: legado.avisos.slice(),
        personalizado: false
      };
    }

    var pendente = copiar(vagasBase);
    var totalBase = vagasBase.AD + vagasBase.NEG + vagasBase.PCD;
    var pesos = new Array(q).fill(1);
    var somaPesos = q;
    var turmas = [];
    var avisos = [];

    var info = [];
    var i;
    for (i = 0; i < q; i++) {
      var numeroI = primeiroNumero + i;
      var cfgI = cfg.turmas[String(numeroI)] || { forma: 'percentual', total: 0, finalizar: false };
      var configuravelI = numeroI >= 2;
      var ehUltimaI = i === q - 1;
      var pediuI = !!cfgI.finalizar && configuravelI;
      info.push({
        cfgT: cfgI,
        numero: numeroI,
        configuravel: configuravelI,
        ehUltima: ehUltimaI,
        pediuFinalizar: pediuI,
        fixa: cfg.modo === 'B' && configuravelI && cfgI.forma === 'total' && inteiro(cfgI.total, 0) > 0 && !(pediuI && ehUltimaI),
        fecha: cfg.modo === 'B' && ehUltimaI && !(configuravelI && cfgI.forma === 'total' && inteiro(cfgI.total, 0) > 0 && !(pediuI && ehUltimaI))
      });
    }

    // As turmas com quantitativo fixo são reservadas primeiro. Depois disso,
    // as turmas percentuais recebem a cota histórica calculada sobre a base
    // completa, e não sobre o saldo deixado pelo arredondamento das anteriores.
    var reservas = new Array(q).fill(null);
    if (cfg.modo === 'B') {
      for (i = 0; i < q; i++) {
        if (!info[i].fixa) continue;
        var partesFixa = distribuirSegmentos(inteiro(info[i].cfgT.total, 0), cfg.percentuais, 'comercial');
        var vagasFixa = { AD: 0, NEG: 0, PCD: 0 };
        var ajustesFixa = [];
        ORDEM_MODALIDADES.forEach(function (seg, idx) {
          vagasFixa[seg] = Math.min(partesFixa[idx], pendente[seg]);
          if (vagasFixa[seg] < partesFixa[idx]) {
            ajustesFixa.push(MODALIDADES[seg].curto + ' ' + (partesFixa[idx] - vagasFixa[seg]));
          }
          pendente[seg] -= vagasFixa[seg];
        });
        reservas[i] = { vagas: vagasFixa, ajustes: ajustesFixa };
      }
    }

    // Cota histórica do Modo B: a mesma repartição por modalidade usada quando
    // não há configuração individual. Se não houver turma de encerramento (a
    // última estiver com total fixo), o saldo não reservado é repartido entre
    // as turmas percentuais por esse mesmo critério, fechando o total global.
    var historico = null;
    var historicoSaldo = null;
    if (cfg.modo === 'B') {
      historico = usarPorSaldo
        ? distribuirTurmasPorSaldo(vagasBase, q, cfg.percentuais).turmas
        : distribuirTurmasPorModalidade(vagasBase, q).turmas;
      var temFechamento = info.some(function (x) { return x.fecha; });
      if (!temFechamento) {
        var indices = [];
        var restante = { AD: vagasBase.AD, NEG: vagasBase.NEG, PCD: vagasBase.PCD };
        for (i = 0; i < q; i++) {
          if (info[i].fixa) {
            ORDEM_MODALIDADES.forEach(function (seg) { restante[seg] -= reservas[i].vagas[seg]; });
          } else {
            indices.push(i);
          }
        }
        if (indices.length) {
          var partesRestantes = distribuirTurmasPorModalidade(restante, indices.length).turmas;
          historicoSaldo = {};
          indices.forEach(function (idx, k) { historicoSaldo[idx] = partesRestantes[k].vagas; });
        }
      }
    }

    for (i = 0; i < q; i++) {
      var atual = info[i];
      var cfgT = atual.cfgT;
      var numero = atual.numero;
      var ehUltima = atual.ehUltima;
      var pediuFinalizar = atual.pediuFinalizar;
      var finalizar = pediuFinalizar && ehUltima;
      var forma = cfgT.forma;
      var planejado = 0;
      var vagas = { AD: 0, NEG: 0, PCD: 0 };
      var ajustes = [];
      var avisosTurma = [];
      var encerramento = false;

      if (pediuFinalizar && !ehUltima) {
        var avisoIgnorada = 'T' + numero + ': completar vagas restantes só se aplica à última turma; opção ignorada.';
        avisos.push(avisoIgnorada);
        avisosTurma.push(avisoIgnorada);
      }

      if (finalizar || atual.fecha) {
        // Encerramento explícito ou automático: recebe o saldo real deixado
        // pelas turmas anteriores, sem participar do rateio percentual.
        forma = 'restante';
        ORDEM_MODALIDADES.forEach(function (seg) { vagas[seg] = pendente[seg]; });
        pendente = { AD: 0, NEG: 0, PCD: 0 };
        encerramento = !finalizar;
      } else if (atual.fixa) {
        planejado = inteiro(cfgT.total, 0);
        vagas = copiar(reservas[i].vagas);
        ajustes = reservas[i].ajustes.slice();
        forma = 'total';
      } else if (atual.configuravel && forma === 'total' && cfgT.total > 0) {
        planejado = inteiro(cfgT.total, 0);
        var partes = distribuirSegmentos(planejado, cfg.percentuais, 'comercial');
        ORDEM_MODALIDADES.forEach(function (seg, idx) {
          vagas[seg] = Math.min(partes[idx], pendente[seg]);
          if (vagas[seg] < partes[idx]) ajustes.push(MODALIDADES[seg].curto + ' ' + (partes[idx] - vagas[seg]));
          pendente[seg] -= vagas[seg];
        });
      } else if (cfg.modo === 'A' && ehUltima) {
        // Comportamento histórico do Modo A: a última turma fecha o saldo
        // deixado pelas anteriores, antes de qualquer cota própria.
        ORDEM_MODALIDADES.forEach(function (seg) { vagas[seg] = pendente[seg]; });
        pendente = { AD: 0, NEG: 0, PCD: 0 };
        forma = 'restante';
        encerramento = true;
      } else {
        var cotas;
        if (cfg.modo === 'A') {
          var parte = Math.floor(totalBase * pesos[i] / somaPesos);
          var partesCotas = distribuirSegmentos(parte, cfg.percentuais, 'comercial');
          cotas = {};
          ORDEM_MODALIDADES.forEach(function (seg, idx) { cotas[seg] = partesCotas[idx]; });
        } else {
          cotas = historicoSaldo && historicoSaldo[i]
            ? historicoSaldo[i]
            : (historico ? historico[i].vagas : { AD: 0, NEG: 0, PCD: 0 });
        }
        ORDEM_MODALIDADES.forEach(function (seg) {
          vagas[seg] = Math.min(cotas[seg], pendente[seg]);
          if (vagas[seg] < cotas[seg]) ajustes.push(MODALIDADES[seg].curto + ' ' + (cotas[seg] - vagas[seg]));
          pendente[seg] -= vagas[seg];
        });
      }

      var total = vagas.AD + vagas.NEG + vagas.PCD;
      if (ajustes.length) {
        var avisoSaldo = 'T' + numero + ': ' + ajustes.join(', ') + ' vaga(s) não couberam no saldo disponível.';
        avisos.push(avisoSaldo);
        avisosTurma.push(avisoSaldo);
      }
      if (planejado > 0 && total !== planejado) {
        var avisoTotal = 'T' + numero + ': total planejado ' + planejado + ', ofertado ' + total +
          ' após respeitar os saldos (' + (planejado - total) + ' não ofertado(s)).';
        avisos.push(avisoTotal);
        avisosTurma.push(avisoTotal);
      }
      turmas.push({
        numero: numero,
        rotulo: 'T' + numero,
        vagas: vagas,
        total: total,
        planejado: planejado || total,
        forma: forma,
        finalizar: finalizar,
        encerramento: encerramento,
        avisos: avisosTurma
      });
    }

    // Com total individual informado, o arredondamento por modalidade pode
    // somar 1 vaga a mais que o total global. A ampla absorve esse resíduo,
    // como já faz distribuirSegmentos, preservando a turma configurada.
    if (cfg.modo === 'B' && turmas.some(function (t) { return t.forma === 'total'; })) {
      var somaPlanos = turmas.reduce(function (soma, t) { return soma + t.total; }, 0);
      var excesso = somaPlanos - totalBase;
      for (var k = 0; k < turmas.length && excesso > 0; k++) {
        var tAjuste = turmas[k];
        if (tAjuste.forma !== 'percentual' || tAjuste.vagas.AD <= 0) continue;
        var corte = Math.min(excesso, tAjuste.vagas.AD);
        tAjuste.vagas.AD -= corte;
        tAjuste.total -= corte;
        tAjuste.planejado = tAjuste.total;
        excesso -= corte;
        var avisoArred = 'T' + tAjuste.numero + ': ' + corte +
          ' vaga(s) de arredondamento removida(s) da ampla para que a soma das turmas respeite o total global.';
        avisos.push(avisoArred);
        tAjuste.avisos.push(avisoArred);
      }
    }

    var resto = pendente.AD + pendente.NEG + pendente.PCD;
    if (resto > 0) {
      avisos.push('Restaram ' + resto + ' vaga(s) de saldo sem turma configurada para completá-las.');
    }
    return { turmas: turmas, avisos: avisos, personalizado: true };
  }

  /** Diferença entre o planejado para a turma e o efetivamente convocado. */
  function avisoConvocacaoTurma(turma, conv) {
    var planejado = inteiro(turma && turma.planejado != null ? turma.planejado : (turma && turma.total), 0);
    var resumo = (conv && conv.resumo) || {};
    var efetivo = inteiro(resumo.totalConvocados, 0);
    if (efetivo === planejado) return [];
    if (efetivo > planejado) {
      return ['T' + turma.numero + ': planejado ' + planejado + ' convocado(s); efetivamente convocado ' +
        efetivo + ' (' + (efetivo - planejado) + ' a mais, após a distribuição das modalidades e o remanejamento).'];
    }
    var faltas = [];
    (resumo.porSegmento || []).forEach(function (s) {
      var n = Math.max(0, inteiro(s.vagas, 0) - inteiro(s.preenchidas, 0));
      if (n > 0) faltas.push(MODALIDADES[s.id].curto + ': ' + n);
    });
    return ['T' + turma.numero + ': planejado ' + planejado + ' convocado(s); efetivamente convocado ' + efetivo +
      ' (' + (planejado - efetivo) + ' não convocado(s)' +
      (faltas.length ? '; sem candidato elegível suficiente em ' + faltas.join(', ') : '') + ').'];
  }

  /** Origem informada no plano de cada turma. */
  function origemTurma(t, cfg) {
    if (!t || !t.forma) return null;
    if (t.forma === 'restante') return 'saldo real por modalidade (turma de encerramento)';
    if (t.forma === 'total') return 'total informado para a turma + percentuais (arredondamento comercial)';
    return cfg.modo === 'A'
      ? 'saldo real por modalidade + percentuais nas turmas intermediárias'
      : (cfg.totalVagas > 0 ? 'total informado + percentuais (arredondamento comercial)' : 'ampla informada + percentuais');
  }

  /** Maior nota para menor nota = ordem da classificação oficial (item 155). */
  function ordenarCandidatos(candidatos) {
    var arr = (candidatos || []).slice();
    arr.sort(function (a, b) {
      var ca = a.classGeral == null ? Infinity : numero(a.classGeral, Infinity);
      var cb = b.classGeral == null ? Infinity : numero(b.classGeral, Infinity);
      return (ca - cb) || (numero(a.ordem, 0) - numero(b.ordem, 0));
    });
    return arr;
  }

  function candidatoElegivel(c, segmento) {
    if (segmento === 'AD') return true;
    if (segmento === 'NEG') return !!c.eNegro;
    if (segmento === 'PCD') return !!c.ePcD;
    return false;
  }

  /** Converte o segmento publicado na classificação oficial em modalidade. */
  function segmentoDaModalidade(c) {
    var txt = String((c && c.segmento) || '');
    if (/NEGRO/i.test(txt)) return 'NEG';
    if (/PCD/i.test(txt)) return 'PCD';
    return 'AD';
  }

  /**
   * A condição racial é informação do candidato; a modalidade efetiva é a
   * vaga realmente ocupada. Só consome reserva quem foi convocado nela.
   */
  function consumiuVagaReservada(a) {
    if (!a) return false;
    return a.modalidade === 'NEG' || a.modalidade === 'PCD';
  }

  function situacaoModalidade(a) {
    if (!a) return '';
    if (a.eNegro && a.modalidade === 'AD') return 'Ampla — negro aprovado pela ampla';
    if (a.eNegro && a.modalidade === 'NEG') return 'Negro — vaga reservada';
    if (a.ePcD && a.modalidade === 'AD') return 'Ampla — PcD aprovado pela ampla';
    if (a.ePcD && a.modalidade === 'PCD') return 'PcD — vaga reservada';
    if (a.modalidade === 'NEG') return 'Negro — vaga reservada';
    if (a.modalidade === 'PCD') return 'PcD — vaga reservada';
    return 'Ampla — vaga de ampla';
  }

  /**
   * Posição de cada candidato negro dentro da lista de negros, ordenada pela
   * classificação geral. Não é a posição da vaga efetiva nem da reserva.
   */
  function posicoesNegras(candidatos) {
    var lista = ordenarCandidatos((candidatos || []).filter(function (c) { return !!c.eNegro; }));
    var posicoes = {};
    lista.forEach(function (c, i) { posicoes[String(c.pedido)] = i + 1; });
    return { posicoes: posicoes, total: lista.length };
  }

  function textoPosicaoNegra(pedido, info) {
    var total = (info && info.negras && info.negras.total) || 0;
    var pos = (info && info.negras && info.negras.posicoes &&
      info.negras.posicoes[String(pedido)]) || 0;
    return (pos ? pos : '—') + '/' + total;
  }

  /**
   * Total de vagas de cada modalidade no cenário, usado como denominador da
   * posição por segmento. No Modo A o total é o do edital (T1 oficial
   * incluída); no Modo B livre vem do total informado e dos percentuais.
   * Reservas não preenchidas que revertem para a ampla ampliam o denominador
   * da ampla, para que as posições permaneçam contínuas.
   */
  function totaisVagasPorModalidade(cenario, opcoes) {
    opcoes = opcoes || {};
    var convocacoes = (cenario && cenario.convocacoes) || [];
    var cfg = normalizarConfig((cenario && cenario.config) || opcoes.config || {});
    var totais = { AD: 0, NEG: 0, PCD: 0 };
    var t1Conv = convocacoes.filter(function (conv) {
      return conv && (conv.tipo === 'T1_OFICIAL' || conv.tipo === 'T1_MANUAL');
    })[0] || null;

    if (t1Conv && opcoes.vagasOficiais) {
      ORDEM_MODALIDADES.forEach(function (id) {
        totais[id] = Math.max(0, inteiro(opcoes.vagasOficiais[id], 0));
      });
    } else if (t1Conv && t1Conv.tipo === 'T1_OFICIAL' && t1Conv.plano) {
      (t1Conv.plano.segments || []).forEach(function (s) {
        if (totais[s.id] != null) totais[s.id] = Math.max(0, inteiro(s.vagas, 0));
      });
    } else if (cfg.modo === 'B' && cfg.totalVagas > 0) {
      var partes = distribuirSegmentos(cfg.totalVagas, cfg.percentuais, 'comercial');
      ORDEM_MODALIDADES.forEach(function (id, i) { totais[id] = partes[i]; });
    } else {
      convocacoes.forEach(function (conv) {
        ((conv && conv.plano && conv.plano.segments) || []).forEach(function (s) {
          if (totais[s.id] != null) totais[s.id] += Math.max(0, inteiro(s.vagas, 0));
        });
      });
      if (!totais.AD && !totais.NEG && !totais.PCD && opcoes.vagasOficiais) {
        ORDEM_MODALIDADES.forEach(function (id) {
          totais[id] = Math.max(0, inteiro(opcoes.vagasOficiais[id], 0));
        });
      }
    }

    var alocadosPorSeg = { AD: 0, NEG: 0, PCD: 0 };
    convocacoes.forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) {
        var seg = a.modalidade || segmentoDaModalidade(a);
        if (alocadosPorSeg[seg] != null) alocadosPorSeg[seg]++;
      });
    });
    ORDEM_MODALIDADES.forEach(function (seg) {
      if (alocadosPorSeg[seg] > totais[seg]) totais[seg] = alocadosPorSeg[seg];
    });
    return totais;
  }

  /**
   * Posição de cada convocado dentro da sua modalidade, acumulando as turmas
   * do cenário (T1 oficial inclusive). Usa o índice de vaga registrado pelo
   * motor — ou a posição publicada na T1 oficial — nunca a classificação geral.
   */
  function posicoesPorSegmento(cenario, candidatos, opcoes) {
    opcoes = opcoes || {};
    var convocacoes = (cenario && cenario.convocacoes) || [];
    var totais = totaisVagasPorModalidade(cenario, opcoes);
    var acumulado = { AD: 0, NEG: 0, PCD: 0 };
    var posicoes = { AD: {}, NEG: {}, PCD: {} };

    convocacoes.forEach(function (conv) {
      // `vagaIndice` já é a posição dentro da turma; some apenas o total
      // alocado nas turmas anteriores da mesma modalidade.
      var inicio = {
        AD: acumulado.AD, NEG: acumulado.NEG, PCD: acumulado.PCD
      };
      var contados = { AD: 0, NEG: 0, PCD: 0 };
      (conv.alocados || []).forEach(function (a) {
        var seg = a.modalidade || segmentoDaModalidade(a);
        if (!MODALIDADES[seg]) return;
        var oficial = conv && conv.tipo === 'T1_OFICIAL';
        var partes = String((oficial && a.t1Oficial && a.t1Oficial.posModalidade) || '').split('/');
        var publicada = parseInt(partes[0], 10);
        var indice = oficial && publicada > 0 ? publicada : inteiro(a.vagaIndice, 0);
        var pos = oficial ? indice : inicio[seg] + indice;
        if (!pos) pos = acumulado[seg] + 1;
        contados[seg]++;
        if (pos > totais[seg]) totais[seg] = pos;
        posicoes[seg][String(a.pedido)] = pos;
      });
      ORDEM_MODALIDADES.forEach(function (seg) { acumulado[seg] += contados[seg]; });
    });
    return {
      posicoes: posicoes,
      totais: totais,
      negras: posicoesNegras(candidatos)
    };
  }

  function textoPosicaoSegmento(seg, pedido, info) {
    var total = (info && info.totais && info.totais[seg]) || 0;
    var pos = (info && info.posicoes && info.posicoes[seg] && info.posicoes[seg][String(pedido)]) || 0;
    return (pos ? pos : '—') + '/' + total;
  }

  /** Anexa uma informação de posições já calculada às convocações informadas. */
  function aplicarInfoPosicoes(convocacoes, info) {
    (convocacoes || []).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) {
        var seg = a.modalidade || segmentoDaModalidade(a);
        if (!MODALIDADES[seg]) return;
        a.posicaoSegmento = info.posicoes[seg][String(a.pedido)] || inteiro(a.vagaIndice, 0);
        a.totalVagasSegmento = info.totais[seg];
        a.posicaoSegmentoTexto = textoPosicaoSegmento(seg, a.pedido, info);
        var publicado = String((a.t1Oficial && a.t1Oficial.posModalidade) || '');
        if (conv.tipo === 'T1_OFICIAL' && /^\d+\/\d+$/.test(publicado)) {
          a.posicaoSegmentoTexto = publicado;
        }
        a.modalidadeEfetiva = seg;
        a.consumiuVagaReservada = consumiuVagaReservada(a);
        a.situacaoModalidade = situacaoModalidade(a);
        a.posicaoNegra = info.negras.posicoes[String(a.pedido)] || 0;
        a.totalNegros = info.negras.total;
        a.posicaoNegraTexto = textoPosicaoNegra(a.pedido, info);
      });
    });
  }

  /**
   * Anexa a posição por segmento aos convocados do cenário (muta o cenário).
   * Com `preservarConvocacoes`, apenas as convocações CR são atualizadas: as
   * imediatas conservam integralmente o texto de posição já gerado.
   */
  function aplicarPosicoesPorSegmento(cenario, opcoes) {
    opcoes = opcoes || {};
    var candidatos = opcoes.candidatos || (cenario && cenario.candidatos) || null;
    var info = posicoesPorSegmento(cenario, candidatos, opcoes);
    var convocacoes = (cenario && cenario.convocacoes) || [];
    if (opcoes.preservarConvocacoes) {
      convocacoes = convocacoes.filter(function (conv) { return conv && conv.tipo === 'CR'; });
    }
    aplicarInfoPosicoes(convocacoes, info);
    return info;
  }

  function textoVaga(seg, indice, total) {
    var m = MODALIDADES[seg] || { curto: seg };
    return m.curto + ' ' + indice + '/' + total;
  }

  function justificativaAlocacao(c, seg, sub, indice, total, plano) {
    var partes = [];
    var classTxt = c.classGeral ? c.classGeral + 'º' : '—';
    var adSeats = plano && plano.segments && plano.segments[0] ? (plano.segments[0].vagas || 0) : 0;
    if (sub === 'REMANESCENTE') {
      partes.push('Vaga remanescente revertida para a ampla concorrência (' + indice + '/' + total + ').');
      partes.push('Itens 71 e 76: vagas de reserva não ocupadas migram para a ampla, observada a classificação geral.');
    } else if (seg === 'AD') {
      partes.push('Classificação geral ' + classTxt + '. Ocupa vaga de ampla concorrência (' + indice + '/' + total + ').');
      if (c.eNegro) {
        partes.push('Ampla — negro aprovado pela ampla: candidato negro dentro das ' + adSeats +
          ' vagas de ampla; não consome a vaga reservada a negros (Item 74; Item 144).');
      } else if (c.ePcD) {
        partes.push('Ampla — PcD aprovado pela ampla: não consome a vaga reservada a PcD (Item 70).');
      } else {
        partes.push('Vaga de ampla concorrência preenchida pela ordem da classificação geral.');
      }
    } else if (seg === 'NEG') {
      partes.push('Classificação geral ' + classTxt + '. Candidato negro fora das ' + adSeats + ' vagas de ampla; ocupa vaga reservada a negros (' + indice + '/' + total + ').');
      partes.push('Itens 72, 74 e 144: a reserva de 20% é preenchida por candidatos negros não computados na ampla.');
    } else if (seg === 'PCD') {
      partes.push('Classificação geral ' + classTxt + '. Candidato PcD fora das ' + adSeats + ' vagas de ampla; ocupa vaga reservada a PcD (' + indice + '/' + total + ').');
      partes.push('Itens 61 e 70: a reserva de 5% é preenchida por candidatos PcD não computados na ampla.');
    }
    if (c.t1Oficial) {
      partes.push('Consta da T1 oficial (bloco ' + c.t1Oficial.bloco + ', vaga ' + c.t1Oficial.vaga + ' ' + c.t1Oficial.posModalidade + ').');
    }
    return partes.join(' ');
  }

  function motivoNaoAlocado(c, opcoes) {
    if (c.desistente) return 'Desistente: não concorre mais (ausente do ato de nomeação).';
    if (opcoes.jaAlocados && opcoes.jaAlocados.indexOf(c.pedido) >= 0) return 'Já convocado nesta simulação.';
    return 'Não alcançou vaga nesta turma. Classificação geral ' + (c.classGeral || '—') +
      'º; modalidade sem vaga remanescente ou fora do número de convocações.';
  }

  /** Aloca candidatos em um plano de vagas, usando sempre a classificação geral. */
  function alocar(candidatos, plano, opcoes) {
    opcoes = opcoes || {};
    var ja = {};
    (opcoes.jaAlocados || []).forEach(function (p) { ja[String(p)] = true; });
    var permitirRemanescente = opcoes.permitirRemanescente !== false;

    var pool = ordenarCandidatos(candidatos).filter(function (c) {
      return !ja[String(c.pedido)] && !(opcoes.excluirDesistentes !== false && c.desistente);
    });

    var alocados = [];
    var alocadosPorPedido = {};
    var porModalidade = { AD: 0, NEG: 0, PCD: 0 };
    var porSub = { GERAL: 0, REMANESCENTE: 0 };
    var avisos = [];
    var seq = 0;

    function alocarCandidato(c, seg, sub, indice, total) {
      seq++;
      var a = {
        pedido: c.pedido,
        nome: c.nome,
        nota: c.nota,
        ordem: c.ordem,
        classGeral: c.classGeral,
        segmento: c.segmento,
        eNegro: !!c.eNegro,
        ePcD: !!c.ePcD,
        statusOficial: c.status,
        t1Oficial: c.t1Oficial || null,
        modalidade: seg,
        modalidadeNome: MODALIDADES[seg].nome,
        modalidadeCurto: MODALIDADES[seg].curto,
        modalidadeEfetiva: seg,
        consumiuVagaReservada: consumiuVagaReservada({ modalidade: seg, eNegro: !!c.eNegro, ePcD: !!c.ePcD }),
        situacaoModalidade: situacaoModalidade({ modalidade: seg, eNegro: !!c.eNegro, ePcD: !!c.ePcD }),
        submodalidade: sub,
        vagaIndice: indice,
        vagaTotal: total,
        vagaTexto: textoVaga(seg, indice, total),
        turma: null,
        turmaRotulo: null,
        ordemAlocacao: seq,
        justificativa: justificativaAlocacao(c, seg, sub, indice, total, plano)
      };
      alocados.push(a);
      alocadosPorPedido[String(c.pedido)] = a;
      ja[String(c.pedido)] = true;
      porModalidade[seg]++;
      porSub[sub]++;
      return a;
    }

    ORDEM_MODALIDADES.forEach(function (seg) {
      var segPlan = (plano.segments || []).filter(function (s) { return s.id === seg; })[0];
      if (!segPlan) return;
      var total = Math.max(0, inteiro(segPlan.vagas, 0));
      var feitas = 0;
      for (var i = 0; i < pool.length && feitas < total; i++) {
        var c = pool[i];
        if (ja[String(c.pedido)] || !candidatoElegivel(c, seg)) continue;
        feitas++;
        alocarCandidato(c, seg, 'GERAL', feitas, total);
      }
      segPlan.preenchidas = feitas;
      segPlan.vagasNaoPreenchidas = Math.max(0, total - feitas);
    });

    // Itens 71 e 76: só revertem para a ampla dentro do limite de vagas da ampla.
    var faltam = plano.vagasTotais - alocados.length;
    var remanescentes = 0;
    if (permitirRemanescente && faltam > 0) {
      var limite = faltam;
      for (var k = 0; k < pool.length && remanescentes < limite; k++) {
        var c3 = pool[k];
        if (ja[String(c3.pedido)]) continue;
        remanescentes++;
        alocarCandidato(c3, 'AD', 'REMANESCENTE', remanescentes, limite);
      }
      if (remanescentes > 0) {
        avisos.push(remanescentes + ' vaga(s) de reserva não ocupada(s) revertida(s) para a ampla (Itens 71 e 76), observada a classificação geral.');
      }
    }

    var naoAlocados = pool.filter(function (c) { return !ja[String(c.pedido)]; }).map(function (c) {
      return {
        pedido: c.pedido, nome: c.nome, nota: c.nota, ordem: c.ordem,
        classGeral: c.classGeral, segmento: c.segmento,
        eNegro: !!c.eNegro, ePcD: !!c.ePcD, statusOficial: c.status,
        motivo: motivoNaoAlocado(c, opcoes)
      };
    });

    var desistentes = (candidatos || []).filter(function (c) { return c.desistente; }).map(function (c) {
      return {
        pedido: c.pedido, nome: c.nome, nota: c.nota, classGeral: c.classGeral,
        segmento: c.segmento, statusOficial: c.status,
        motivo: 'Desistente: não concorre mais (ausente do ato de nomeação).'
      };
    });

    return {
      alocados: alocados,
      alocadosPorPedido: alocadosPorPedido,
      naoAlocados: naoAlocados,
      desistentes: desistentes,
      resumo: {
        totalVagas: plano.vagasTotais,
        totalConvocados: alocados.length,
        totalNaoConvocados: naoAlocados.length,
        totalDesistentes: desistentes.length,
        porModalidade: porModalidade,
        porSubmodalidade: porSub,
        remanescentes: remanescentes,
        vagasNaoPreenchidas: Math.max(0, plano.vagasTotais - alocados.length)
      },
      avisos: avisos
    };
  }

  function resumoTurma(candidatos) {
    var r = { total: candidatos.length, AD: 0, NEG: 0, PCD: 0, GERAL: 0, REMANESCENTE: 0, OFICIAL: 0 };
    candidatos.forEach(function (c) {
      r[c.modalidade] = (r[c.modalidade] || 0) + 1;
      r[c.submodalidade] = (r[c.submodalidade] || 0) + 1;
    });
    return r;
  }

  /** Distribui os convocados nas turmas segundo as cotas por modalidade. */
  function dividirTurmas(alocados, config, cotas, rotuloBase) {
    var cfg = normalizarConfig(config);
    var lista = alocados || [];
    var fontes = cotas && cotas.length
      ? cotas.map(function (c) { return { AD: inteiro(c.AD, 0), NEG: inteiro(c.NEG, 0), PCD: inteiro(c.PCD, 0) }; })
      : distribuirTurmasPorModalidade({
        AD: lista.filter(function (a) { return a.modalidade === 'AD'; }).length,
        NEG: lista.filter(function (a) { return a.modalidade === 'NEG'; }).length,
        PCD: lista.filter(function (a) { return a.modalidade === 'PCD'; }).length
      }, cfg.quantidadeTurmas).turmas.map(function (t) { return t.vagas; });

    var q = fontes.length;
    var turmas = fontes.map(function (vagas, i) {
      return {
        numero: i + 1,
        rotulo: rotuloBase ? rotuloBase + ' ' + (i + 1) : 'Turma ' + (i + 1),
        tamanho: 0,
        vagas: copiar(vagas),
        candidatos: [],
        resumo: { total: 0, AD: 0, NEG: 0, PCD: 0, GERAL: 0, REMANESCENTE: 0, OFICIAL: 0 }
      };
    });

    ORDEM_MODALIDADES.forEach(function (seg) {
      var restantes = lista.filter(function (a) { return a.modalidade === seg; });
      var pos = 0;
      turmas.forEach(function (t) {
        var n = Math.max(0, inteiro(t.vagas[seg], 0));
        for (var k = 0; k < n && pos < restantes.length; k++) {
          var a = restantes[pos++];
          a.turma = t.numero;
          a.turmaRotulo = t.rotulo;
          t.candidatos.push(a);
        }
      });
      if (pos < restantes.length) {
        // Não deve acontecer: as cotas vêm da própria alocação.
        turmas[q - 1].candidatos = turmas[q - 1].candidatos.concat(restantes.slice(pos));
        restantes.slice(pos).forEach(function (a) { a.turma = q; a.turmaRotulo = turmas[q - 1].rotulo; });
      }
    });

    var avisos = [];
    turmas.forEach(function (t) {
      t.candidatos.sort(function (a, b) {
        return (numero(a.classGeral, 0) - numero(b.classGeral, 0)) || (numero(a.ordem, 0) - numero(b.ordem, 0));
      });
      t.candidatos.forEach(function (a, i) { a.vagaTurmaTexto = textoVaga(a.modalidade, i + 1, t.candidatos.length); });
      t.tamanho = t.candidatos.length;
      t.resumo = resumoTurma(t.candidatos);
    });

    var vistos = {};
    var duplicados = 0;
    turmas.forEach(function (t) {
      t.candidatos.forEach(function (a) {
        if (vistos[String(a.pedido)]) duplicados++;
        vistos[String(a.pedido)] = true;
      });
    });
    if (duplicados > 0) avisos.push('ATENÇÃO: ' + duplicados + ' duplicidade(s) detectada(s) na divisão de turmas.');
    if (Object.keys(vistos).length !== lista.length) avisos.push('ATENÇÃO: a soma dos candidatos nas turmas difere do total de convocados.');
    if (q > lista.length && lista.length > 0) avisos.push('Há mais turmas (' + q + ') do que convocados (' + lista.length + '); algumas turmas ficarão vazias.');

    return { turmas: turmas, cotas: fontes, avisos: avisos };
  }

  /**
   * Repartição com quantitativo individual configurado. A chamada global do
   * Modo B continua única; apenas a divisão entre turmas muda. Os convocados
   * normais são repartidos em blocos por modalidade, na ordem da classificação,
   * preservando a continuidade histórica. Os remanescentes dos Itens 71/76 são
   * separados e usam apenas o saldo da turma de encerramento (ou da última com
   * capacidade), sem consumir antes as cotas normais das turmas anteriores.
   */
  function dividirTurmasRespeitandoPlanos(alocados, planos) {
    var lista = (alocados || []).slice();
    var turmas = (planos || []).map(function (p) {
      return {
        numero: p.numero,
        rotulo: p.rotulo || ('T' + p.numero),
        tamanho: 0,
        vagas: copiar(p.vagas || {}),
        cotas: copiar(p.vagas || {}),
        limite: Math.max(0, inteiro(p.total, 0)),
        substituicoes: 0,
        remanejados: 0,
        candidatos: [],
        resumo: { total: 0, AD: 0, NEG: 0, PCD: 0, GERAL: 0, REMANESCENTE: 0, OFICIAL: 0 }
      };
    });
    var semTurma = [];

    function ordemAlocacao(a, b) {
      return (numero(a.ordemAlocacao, 0) - numero(b.ordemAlocacao, 0)) ||
        (numero(a.classGeral, 0) - numero(b.classGeral, 0)) ||
        (numero(a.ordem, 0) - numero(b.ordem, 0));
    }

    function colocar(t, a) {
      t.candidatos.push(a);
      t.limite--;
      a.turma = 1;
      a.turmaRotulo = t.rotulo;
    }

    var normais = { AD: [], NEG: [], PCD: [] };
    var remanescentes = [];
    lista.forEach(function (a) {
      if (a.submodalidade === 'REMANESCENTE') { remanescentes.push(a); return; }
      if (normais[a.modalidade]) normais[a.modalidade].push(a);
      else remanescentes.push(a);
    });
    ORDEM_MODALIDADES.forEach(function (seg) { normais[seg].sort(ordemAlocacao); });
    remanescentes.sort(ordemAlocacao);

    // Blocos por modalidade: a melhor classificação de cada modalidade vai
    // para a primeira turma com cota, depois a seguinte, e assim por diante.
    ORDEM_MODALIDADES.forEach(function (seg) {
      var pool = normais[seg];
      var pos = 0;
      turmas.forEach(function (t) {
        var n = Math.min(inteiro(t.cotas[seg], 0), t.limite);
        for (var k = 0; k < n && pos < pool.length; k++) {
          colocar(t, pool[pos]);
          t.cotas[seg]--;
          pos++;
        }
      });
      for (; pos < pool.length; pos++) semTurma.push(pool[pos]);
    });

    // Remanescentes: primeiro a turma de encerramento; se não houver saldo
    // nela, a última turma com capacidade, conforme a regra de fechamento.
    function turmaEncerramento() {
      for (var i = 0; i < turmas.length; i++) {
        if (turmas[i].limite > 0 && (planos[i] && (planos[i].encerramento || planos[i].finalizar))) {
          return turmas[i];
        }
      }
      return null;
    }
    function ultimaComCapacidade() {
      for (var i = turmas.length - 1; i >= 0; i--) {
        if (turmas[i].limite > 0) return turmas[i];
      }
      return null;
    }
    remanescentes.forEach(function (a) {
      var alvo = turmaEncerramento() || ultimaComCapacidade();
      if (!alvo) { semTurma.push(a); return; }
      alvo.remanejados++;
      alvo.substituicoes++;
      colocar(alvo, a);
    });

    var avisos = [];
    turmas.forEach(function (t) {
      t.candidatos.sort(function (a, b) {
        return (numero(a.classGeral, 0) - numero(b.classGeral, 0)) ||
          (numero(a.ordem, 0) - numero(b.ordem, 0));
      });
      t.candidatos.forEach(function (a, i) {
        a.vagaTurmaTexto = textoVaga(a.modalidade, i + 1, t.candidatos.length);
      });
      t.tamanho = t.candidatos.length;
      t.resumo = resumoTurma(t.candidatos);
      delete t.cotas;
    });
    turmas.forEach(function (t) {
      if (t.remanejados > 0) {
        var avisoTurma = 'T' + t.numero + ': ' + t.remanejados +
          ' vaga(s) sem candidato elegível na modalidade prevista foram preenchidas por remanejamento dentro do quantitativo desta turma (Itens 71 e 76).';
        t.avisos = [avisoTurma];
        avisos.push(avisoTurma);
      }
    });
    if (semTurma.length) {
      avisos.push(semTurma.length + ' convocado(s) da chamada global não couberam no quantitativo das turmas configuradas e não foram convocados em nenhuma turma.');
    }
    var vistos = {};
    var duplicados = 0;
    turmas.forEach(function (t) {
      t.candidatos.forEach(function (a) {
        if (vistos[String(a.pedido)]) duplicados++;
        vistos[String(a.pedido)] = true;
      });
    });
    if (duplicados > 0) avisos.push('ATENÇÃO: ' + duplicados + ' duplicidade(s) detectada(s) na divisão de turmas.');
    if (Object.keys(vistos).length + semTurma.length !== lista.length) {
      avisos.push('ATENÇÃO: a soma dos candidatos nas turmas difere do total de convocados da chamada global.');
    }
    return {
      turmas: turmas,
      cotas: turmas.map(function (t) { return t.vagas; }),
      semTurma: semTurma,
      avisos: avisos
    };
  }

  /**
   * Executa uma turma/convocação. `estado` pode trazer `plano` e `cotas`
   * já calculados por gerarSimulacao, além dos pedidos já convocados.
   */
  function executarConvocacao(candidatos, config, estado) {
    estado = estado || {};
    var cfg = normalizarConfig(config);
    var validacao = validarConfig(cfg);
    if (!validacao.ok) {
      var err = new Error(validacao.erros.join(' '));
      err.erros = validacao.erros;
      throw err;
    }

    var plano;
    if (estado.plano) {
      plano = copiar(estado.plano);
    } else {
      var base = calcularVagasPorModalidade(cfg, { vagasDisponiveis: estado.vagasDisponiveis });
      plano = {
        vagasTotais: base.total,
        percentuais: base.percentuais,
        segments: ORDEM_MODALIDADES.map(function (id) {
          var m = MODALIDADES[id];
          return {
            id: id, nome: m.nome, curto: m.curto, cor: m.cor,
            percentual: id === 'AD' ? base.percentuais.ampla : id === 'NEG' ? base.percentuais.negros : base.percentuais.pcd,
            vagas: base[id], preenchidas: 0, vagasNaoPreenchidas: 0
          };
        }),
        origemSegmentos: 'ampla informada + percentuais',
        avisos: base.avisos.slice()
      };
    }

    var alocacao = alocar(candidatos, plano, {
      jaAlocados: estado.jaAlocados || [],
      excluirDesistentes: true,
      permitirRemanescente: estado.permitirRemanescente !== false
    });
    var divisao = dividirTurmas(alocacao.alocados, cfg, estado.cotas, estado.rotuloBase);
    var avisos = (plano.avisos || []).concat(alocacao.avisos, divisao.avisos);
    var porTurma = {};
    divisao.turmas.forEach(function (t) { porTurma[t.numero] = t.resumo; });

    return {
      versao: VERSAO,
      tipo: 'SIMULADA',
      rotulo: estado.rotulo || null,
      config: cfg,
      plano: plano,
      cotas: divisao.cotas,
      alocados: alocacao.alocados,
      naoAlocados: alocacao.naoAlocados,
      desistentes: alocacao.desistentes,
      turmas: divisao.turmas,
      resumo: Object.assign({}, alocacao.resumo, {
        porTurma: porTurma,
        porSegmento: plano.segments.map(function (s) {
          return {
            id: s.id, nome: s.nome, vagas: s.vagas,
            preenchidas: s.preenchidas, naoPreenchidas: s.vagasNaoPreenchidas
          };
        })
      }),
      avisos: avisos
    };
  }

  /**
   * Convocação 1 do Modo A: cópia fiel da T1 oficial, sem recálculo.
   */
  function criarConvocacaoT1(candidatos, opcoes) {
    opcoes = opcoes || {};
    var planoOficial = opcoes.planoOficial || { AD: 0, NEG: 0, PCD: 0, total: 0 };
    var t1 = (candidatos || []).filter(function (c) { return !!c.t1Oficial; })
      .sort(function (a, b) { return a.t1Oficial.ordem - b.t1Oficial.ordem; });
    var negras = posicoesNegras(candidatos);

    var alocados = t1.map(function (c, i) {
      var vaga = String(c.t1Oficial.vaga || '');
      var seg = /NEG/.test(vaga) ? 'NEG' : /PCD/i.test(vaga) ? 'PCD' : 'AD';
      var pos = String(c.t1Oficial.posModalidade || '');
      var partes = pos.split('/');
      var indice = parseInt(partes[0], 10) || (i + 1);
      var total = parseInt(partes[1], 10) || planoOficial[seg] || 0;
      var blocoSeg = /NEG/.test(String(c.t1Oficial.bloco || '')) ? 'NEG' : /PCD/i.test(String(c.t1Oficial.bloco || '')) ? 'PCD' : 'AD';
      var just = 'T1 oficial preservada (ato de nomeação já publicado). Publicado no bloco ' + c.t1Oficial.bloco + '; ocupa ' + textoVaga(seg, indice, total) + '.';
      if (c.eNegro && seg === 'AD') {
        just += ' Ampla — negro aprovado pela ampla; não consumiu vaga reservada a negros (Item 74; Item 144).';
      }
      if (blocoSeg !== seg) {
        just += ' O bloco de publicação não define a modalidade efetiva: prevalece a vaga indicada (' + textoVaga(seg, indice, total) + '), pois candidatos dentro das vagas de ampla não são computados na reserva (Item 74).';
      }
      return {
        pedido: c.pedido,
        nome: c.nome,
        nota: c.nota,
        ordem: c.ordem,
        classGeral: c.classGeral,
        segmento: c.segmento,
        eNegro: !!c.eNegro,
        ePcD: !!c.ePcD,
        statusOficial: c.status,
        t1Oficial: c.t1Oficial,
        modalidade: seg,
        modalidadeNome: MODALIDADES[seg].nome,
        modalidadeCurto: MODALIDADES[seg].curto,
        submodalidade: 'OFICIAL',
        vagaIndice: indice,
        vagaTotal: total,
        vagaTexto: textoVaga(seg, indice, total),
        posicaoSegmento: indice,
        totalVagasSegmento: total,
        posicaoSegmentoTexto: pos,
        modalidadeEfetiva: seg,
        consumiuVagaReservada: consumiuVagaReservada({ modalidade: seg, eNegro: !!c.eNegro, ePcD: !!c.ePcD }),
        situacaoModalidade: situacaoModalidade({ modalidade: seg, eNegro: !!c.eNegro, ePcD: !!c.ePcD }),
        posicaoNegra: negras.posicoes[String(c.pedido)] || 0,
        totalNegros: negras.total,
        posicaoNegraTexto: textoPosicaoNegra(c.pedido, { negras: negras }),
        turma: 1,
        turmaRotulo: 'T1 oficial',
        ordemAlocacao: i + 1,
        justificativa: just
      };
    });

    var porModalidade = { AD: 0, NEG: 0, PCD: 0 };
    alocados.forEach(function (a) { porModalidade[a.modalidade]++; });

    var segments = ORDEM_MODALIDADES.map(function (id) {
      var m = MODALIDADES[id];
      var total = planoOficial[id] || 0;
      var usadas = porModalidade[id] || 0;
      return {
        id: id, nome: m.nome, curto: m.curto, cor: m.cor,
        percentual: planoOficial.total ? (total / planoOficial.total * 100) : 0,
        vagas: total,
        preenchidas: usadas,
        vagasNaoPreenchidas: Math.max(0, total - usadas)
      };
    });

    var turma = {
      numero: 1,
      rotulo: 'T1 oficial',
      tamanho: alocados.length,
      candidatos: alocados.slice().sort(function (a, b) {
        return (numero(a.classGeral, 0) - numero(b.classGeral, 0)) || (numero(a.ordem, 0) - numero(b.ordem, 0));
      }),
      resumo: resumoTurma(alocados)
    };

    var avisos = [
      'T1 oficial preservada integralmente; nenhum candidato foi recalculado ou realocado.',
      'A modalidade efetiva de cada nome é a indicada na coluna "VAGA (modalidade)" da T1 oficial, não o bloco de publicação.'
    ];

    return {
      versao: VERSAO,
      tipo: 'T1_OFICIAL',
      rotulo: 'T1 oficial',
      config: normalizarConfig({ cidade: opcoes.cidade || null, modo: 'A', quantidadeTurmas: 1, quantidadeAmpla: alocados.length }),
      plano: {
        vagasTotais: planoOficial.total || alocados.length,
        percentuais: { ampla: 75, negros: 20, pcd: 5 },
        segments: segments,
        origemSegmentos: 'oficial',
        avisos: avisos.slice()
      },
      alocados: alocados,
      naoAlocados: [],
      desistentes: (candidatos || []).filter(function (c) { return c.desistente; }).map(function (c) {
        return { pedido: c.pedido, nome: c.nome, nota: c.nota, classGeral: c.classGeral, segmento: c.segmento, statusOficial: c.status, motivo: 'Desistente: não concorre mais.' };
      }),
      turmas: [turma],
      resumo: {
        totalVagas: alocados.length,
        totalVagasPlano: planoOficial.total || alocados.length,
        totalConvocados: alocados.length,
        totalNaoConvocados: 0,
        totalDesistentes: (candidatos || []).filter(function (c) { return c.desistente; }).length,
        porModalidade: porModalidade,
        porSubmodalidade: { OFICIAL: alocados.length },
        remanescentes: 0,
        vagasNaoPreenchidas: 0,
        porSegmento: segments.map(function (s) {
          return { id: s.id, nome: s.nome, vagas: s.vagas, preenchidas: s.preenchidas, naoPreenchidas: s.vagasNaoPreenchidas };
        }),
        porTurma: { 1: turma.resumo }
      },
      avisos: avisos
    };
  }

  /**
   * Modo B com T1 configurada: as turmas seguintes usam o saldo real por
   * modalidade, sem derivar NEG/PCD da ampla e sem reaplicar o total global.
   */
  function planoPorSaldoReal(config, saldo, estado) {
    var cfg = normalizarConfig(config);
    var s = {
      AD: Math.max(0, inteiro(saldo && saldo.AD, 0)),
      NEG: Math.max(0, inteiro(saldo && saldo.NEG, 0)),
      PCD: Math.max(0, inteiro(saldo && saldo.PCD, 0))
    };
    var rotuloT1 = estado && estado.estado === 'oficial' ? 'T1 oficial' : 'T1 manual';
    return {
      AD: s.AD,
      NEG: s.NEG,
      PCD: s.PCD,
      total: s.AD + s.NEG + s.PCD,
      percentuais: cfg.percentuais,
      config: cfg,
      limites: { AD: s.AD, NEG: s.NEG, PCD: s.PCD },
      saldo: s,
      origem: 'saldo-real-t1',
      avisos: [
        'Modo B: ' + rotuloT1 + ' preservada; T2 em diante usam o saldo real por modalidade (' +
          s.AD + '/' + s.NEG + '/' + s.PCD + '), sem derivar as reservas da ampla.'
      ]
    };
  }

  /**
   * Convocação 1 manual do Modo B. O total informado é repartido por
   * `distribuirSegmentos` (arredondamento comercial; a ampla absorve o
   * resíduo) e alocado uma única vez pela classificação geral já vigente.
   */
  function criarConvocacaoT1Manual(candidatos, config, opcoes) {
    opcoes = opcoes || {};
    var cfg = normalizarConfig(config);
    var estado = estadoT1(cfg);
    var total = inteiro(opcoes.total != null ? opcoes.total : estado.total, 0);
    var cfgValidacao = Object.assign({}, cfg, {
      t1: { usarOficial: false, total: total }
    });
    var validacao = validarConfig(cfgValidacao, { vagasOficiais: opcoes.vagasOficiais });
    if (!validacao.ok) {
      var err = new Error(validacao.erros.join(' '));
      err.erros = validacao.erros;
      throw err;
    }
    var partes = distribuirSegmentos(total, cfg.percentuais, 'comercial');
    var vagas = { AD: partes[0], NEG: partes[1], PCD: partes[2] };
    var segments = ORDEM_MODALIDADES.map(function (id) {
      var m = MODALIDADES[id];
      return {
        id: id, nome: m.nome, curto: m.curto, cor: m.cor,
        percentual: id === 'AD' ? cfg.percentuais.ampla : id === 'NEG' ? cfg.percentuais.negros : cfg.percentuais.pcd,
        vagas: vagas[id], preenchidas: 0, vagasNaoPreenchidas: 0
      };
    });
    var plano = {
      vagasTotais: total,
      percentuais: copiar(cfg.percentuais),
      segments: segments,
      origemSegmentos: 'total manual da T1 + percentuais (arredondamento comercial; ampla absorve o resíduo)',
      avisos: [
        'T1 manual: ' + total + ' convocado(s) repartido(s) por ' +
          cfg.percentuais.ampla + '%/' + cfg.percentuais.negros + '%/' + cfg.percentuais.pcd +
          '% com arredondamento comercial (AD ' + vagas.AD + ' / NEG ' + vagas.NEG + ' / PCD ' + vagas.PCD + ').'
      ]
    };
    var resultado = executarConvocacao(candidatos, cfg, {
      jaAlocados: opcoes.jaAlocados || [],
      plano: plano,
      cotas: [vagas],
      rotuloBase: null,
      rotulo: 'T1 manual'
    });
    resultado.tipo = 'T1_MANUAL';
    resultado.nome = 'T1 manual';
    resultado.rotulo = 'T1 manual';
    resultado.alocados.forEach(function (a) {
      a.turma = 1;
      a.turmaRotulo = 'T1 manual';
    });
    resultado.turmas.forEach(function (t, i) {
      t.numero = i + 1;
      t.rotulo = 'T1 manual';
      t.candidatos.forEach(function (a) {
        a.turma = i + 1;
        a.turmaRotulo = 'T1 manual';
      });
    });
    var avisosEfetivo = avisoConvocacaoTurma({ numero: 1, planejado: total }, resultado);
    resultado.avisos = resultado.avisos.concat(avisosEfetivo);
    resultado.planejamento = {
      rotulo: 'T1 manual',
      numero: 1,
      forma: 'manual',
      finalizar: false,
      origem: plano.origemSegmentos,
      planejado: total,
      ofertado: total,
      efetivo: inteiro(resultado.resumo.totalConvocados, 0),
      porModalidade: copiar(vagas),
      avisos: avisosEfetivo.slice(),
      encerramento: false
    };
    return resultado;
  }

  /**
   * Gera todas as turmas simuladas de uma vez.
   * Modo A: T1 oficial + T2... (as turmas configuradas são adicionais à T1).
   * Modo B: T1, T2... simuladas desde a primeira convocação; com T1
   * configurada, a T1 é uma convocação própria e o resto usa o saldo real.
   */
  function gerarSimulacao(candidatos, config, opcoes) {
    opcoes = opcoes || {};
    var cfg = normalizarConfig(config);
    var validacao = validarConfig(cfg, opcoes);
    if (!validacao.ok) {
      var erro = new Error(validacao.erros.join(' '));
      erro.erros = validacao.erros;
      throw erro;
    }
    var t1 = opcoes.t1 || null;
    var ja = [];
    if (t1) (t1.alocados || []).forEach(function (a) { ja.push(a.pedido); });
    (opcoes.jaAlocados || []).forEach(function (p) { ja.push(p); });

    var estado = estadoT1(cfg);
    // Novo ramo do Modo B: a T1 é uma convocação própria (oficial ou manual) e
    // as demais turmas partem do saldo real por modalidade, preservando ainda
    // uma única alocação global dos candidatos restantes.
    var t1Configurada = cfg.modo === 'B' && estado.estado !== 'legado';
    if (t1Configurada) {
      var tipoEsperado = estado.estado === 'oficial' ? 'T1_OFICIAL' : 'T1_MANUAL';
      if (!t1) throw new Error('T1 ' + estado.estado + ' configurada: a convocação da T1 deve ser gerada antes da simulação.');
      if (t1.tipo !== tipoEsperado) {
        throw new Error('A configuração da T1 (' + estado.estado + ') exige uma convocação do tipo ' + tipoEsperado + '.');
      }
    }

    // Modo B livre: o total informado substitui as vagas do edital como limite.
    var livre = cfg.modo === 'B' && cfg.totalVagas > 0;
    var disponiveis;
    if (opcoes.vagasDisponiveis) disponiveis = opcoes.vagasDisponiveis;
    else if (livre) disponiveis = {};
    else if (t1) disponiveis = vagasRestantes(opcoes.vagasOficiais || {}, [t1]);
    else disponiveis = opcoes.vagasOficiais || {};

    var base;
    var primeiro;
    var divisao;
    if (t1Configurada) {
      // Saldo efetivo: a T1 pode ter tido remanejamentos 71/76, por isso as
      // cotas planejadas não podem servir de base para as turmas seguintes.
      var saldoT1 = vagasRestantes(opcoes.vagasOficiais || {}, [t1]);
      base = planoPorSaldoReal(cfg, saldoT1, estado);
      primeiro = 2;
      divisao = planejarTurmas(cfg, base, 2, {
        quantidade: Math.max(0, cfg.quantidadeTurmas - 1),
        planejamento: 'por-saldo'
      });
    } else {
      if (cfg.modo === 'A') {
        base = calcularPlanoPorSaldo(cfg, { vagasDisponiveis: disponiveis });
      } else {
        base = calcularVagasPorModalidade(cfg, { vagasDisponiveis: disponiveis });
      }
      primeiro = cfg.modo === 'A' ? 2 : 1;
      // O planejamento usa exatamente as funções históricas quando não há
      // configuração individual; com configuração, preserva os saldos e o
      // arredondamento comercial já adotados.
      divisao = planejarTurmas(cfg, base, primeiro);
    }
    // Avisos por turma já são anexados à própria convocação; aqui ficam apenas
    // os avisos gerais, para não repetir a mesma mensagem em várias linhas.
    var avisosGlobais = divisao.avisos.filter(function (texto) { return !/^T\d+:/.test(texto); });
    var convocacoes = [];

    /** Metadados exibidos na UI: origem, planejado, ofertado e efetivo. */
    function anotarPlanejamento(conv, t, efetivo) {
      conv.planejamento = {
        rotulo: t.rotulo,
        numero: t.numero,
        forma: t.forma,
        finalizar: !!t.finalizar,
        origem: (t1Configurada && t.forma === 'percentual' && base.origem)
          ? base.origem
          : origemTurma(t, cfg),
        planejado: inteiro(t.planejado, 0),
        ofertado: inteiro(t.total, 0),
        efetivo: inteiro(efetivo, 0),
        porModalidade: copiar(t.vagas),
        avisos: (t.avisos || []).slice(),
        encerramento: !!t.encerramento
      };
      if (divisao.personalizado) {
        conv.avisos = conv.avisos.concat(conv.planejamento.avisos, avisoConvocacaoTurma(t, conv));
      }
    }

    if (cfg.modo === 'A') {
      // Modo A preserva integralmente o fluxo anterior: cada turma executa
      // sua própria convocação com jaAlocados acumulado.
      divisao.turmas.forEach(function (t, i) {
        var rotulo = 'T' + (primeiro + i);
        var plano = {
          vagasTotais: t.total,
          percentuais: base.percentuais,
          segments: ORDEM_MODALIDADES.map(function (id) {
            var m = MODALIDADES[id];
            return {
              id: id, nome: m.nome, curto: m.curto, cor: m.cor,
              percentual: id === 'AD' ? base.percentuais.ampla : id === 'NEG' ? base.percentuais.negros : base.percentuais.pcd,
              vagas: t.vagas[id], preenchidas: 0, vagasNaoPreenchidas: 0
            };
          }),
          origemSegmentos: origemTurma(t, cfg) ||
            'saldo real por modalidade + percentuais nas turmas intermediárias',
          avisos: []
        };
        var r = executarConvocacao(candidatos, cfg, {
          jaAlocados: ja.slice(),
          plano: plano,
          cotas: [t.vagas],
          rotuloBase: rotulo,
          rotulo: rotulo
        });
        r.nome = rotulo;
        r.rotulo = rotulo;
        r.alocados.forEach(function (a) { a.turmaRotulo = rotulo; a.turma = 1; });
        anotarPlanejamento(r, t, r.resumo.totalConvocados);
        if (i === 0) r.avisos = base.avisos.concat(avisosGlobais, r.avisos);
        convocacoes.push(r);
        r.alocados.forEach(function (a) { ja.push(a.pedido); });
      });
    } else {
      // Modo B: a prioridade AD -> NEG -> PCD é aplicada UMA VEZ sobre a
      // classificação geral. As turmas apenas repartem essa lista já alocada:
      // refazer `alocar` por turma reinicia o corte da ampla (255 em vez de
      // 510, por exemplo), desloca negros da ampla para a reserva e faz
      // convocados da chamada única desaparecerem no resultado acumulado.
      var origemSegmentos = t1Configurada
        ? 'saldo real por modalidade após a T1 + percentuais nas turmas seguintes'
        : (cfg.totalVagas > 0
          ? 'total informado + percentuais (arredondamento comercial)'
          : 'ampla informada + percentuais');
      function segmentos(vagas) {
        return ORDEM_MODALIDADES.map(function (id) {
          var m = MODALIDADES[id];
          return {
            id: id, nome: m.nome, curto: m.curto, cor: m.cor,
            percentual: id === 'AD' ? base.percentuais.ampla : id === 'NEG' ? base.percentuais.negros : base.percentuais.pcd,
            vagas: inteiro(vagas && vagas[id], 0), preenchidas: 0, vagasNaoPreenchidas: 0
          };
        });
      }
      function planoDe(vagas, total) {
        return {
          vagasTotais: total,
          percentuais: base.percentuais,
          segments: segmentos(vagas),
          origemSegmentos: origemSegmentos,
          avisos: []
        };
      }

      var alocacaoGlobal = alocar(candidatos, planoDe(base, base.total), {
        jaAlocados: ja.slice(),
        excluirDesistentes: true,
        permitirRemanescente: true
      });
      var quantidadeReparticao = t1Configurada
        ? Math.max(0, cfg.quantidadeTurmas - 1)
        : cfg.quantidadeTurmas;
      var reparticao;
      if (!divisao.turmas.length) {
        reparticao = {
          turmas: [],
          cotas: [],
          semTurma: alocacaoGlobal.alocados.slice(),
          avisos: alocacaoGlobal.alocados.length
            ? ['Não há turmas configuradas após a T1 para receber o saldo restante.']
            : []
        };
      } else if (temConfigTurmas(cfg, primeiro, quantidadeReparticao)) {
        reparticao = dividirTurmasRespeitandoPlanos(alocacaoGlobal.alocados, divisao.turmas);
      } else {
        reparticao = dividirTurmas(
          alocacaoGlobal.alocados, cfg,
          divisao.turmas.map(function (t) { return t.vagas; }),
          null
        );
      }

      reparticao.turmas.forEach(function (turma, i) {
        var rotulo = 'T' + (primeiro + i);
        var t = divisao.turmas[i];
        if (turma.avisos && turma.avisos.length) {
          t.avisos = (t.avisos || []).concat(turma.avisos);
        }
        var plano = planoDe(t.vagas, t.total);
        plano.origemSegmentos = (t1Configurada && t.forma === 'percentual')
          ? origemSegmentos
          : (origemTurma(t, cfg) || origemSegmentos);
        var porModalidade = { AD: 0, NEG: 0, PCD: 0 };
        var porSub = { GERAL: 0, REMANESCENTE: 0, OFICIAL: 0 };
        // posicoesPorSegmento soma o acumulado das turmas anteriores; por isso
        // o índice de vaga é o da turma, numerado por modalidade.
        var indicePorModalidade = { AD: 0, NEG: 0, PCD: 0 };
        turma.candidatos.forEach(function (a) {
          indicePorModalidade[a.modalidade] = (indicePorModalidade[a.modalidade] || 0) + 1;
          a.vagaIndice = indicePorModalidade[a.modalidade];
          a.turma = 1;
          a.turmaRotulo = rotulo;
          porModalidade[a.modalidade] = (porModalidade[a.modalidade] || 0) + 1;
          porSub[a.submodalidade] = (porSub[a.submodalidade] || 0) + 1;
        });
        var ultima = i === reparticao.turmas.length - 1;
        var conv = {
          versao: VERSAO,
          tipo: 'SIMULADA',
          nome: rotulo,
          rotulo: rotulo,
          config: cfg,
          plano: plano,
          cotas: [t.vagas],
          alocados: turma.candidatos,
          naoAlocados: ultima ? alocacaoGlobal.naoAlocados.concat((reparticao.semTurma || []).map(function (a) {
            return {
              pedido: a.pedido, nome: a.nome, nota: a.nota, ordem: a.ordem,
              classGeral: a.classGeral, segmento: a.segmento,
              eNegro: !!a.eNegro, ePcD: !!a.ePcD, statusOficial: a.status,
              motivo: 'Convocado na chamada global, mas não coube no quantitativo individual das turmas configuradas.'
            };
          })) : [],
          desistentes: i === 0 ? alocacaoGlobal.desistentes : [],
          turmas: [Object.assign({}, turma, { numero: 1, rotulo: rotulo })],
          resumo: {
            totalVagas: t.total,
            totalConvocados: turma.candidatos.length,
            totalNaoConvocados: ultima
              ? alocacaoGlobal.naoAlocados.length + (reparticao.semTurma || []).length : 0,
            totalDesistentes: i === 0 ? alocacaoGlobal.desistentes.length : 0,
            porModalidade: porModalidade,
            porSubmodalidade: porSub,
            remanescentes: i === 0 ? alocacaoGlobal.resumo.remanescentes : 0,
            vagasNaoPreenchidas: Math.max(0, t.total - turma.candidatos.length),
            porSegmento: plano.segments.map(function (s) {
              return {
                id: s.id, nome: s.nome, vagas: s.vagas,
                preenchidas: porModalidade[s.id] || 0,
                naoPreenchidas: Math.max(0, s.vagas - (porModalidade[s.id] || 0))
              };
            }),
            porTurma: { 1: turma.resumo }
          },
          // Os avisos que começam com "T<n>:" já entram via planejamento.avisos;
          // repeti-los aqui duplicaria a mesma mensagem no histórico.
          avisos: i === 0
            ? base.avisos.concat(avisosGlobais, alocacaoGlobal.avisos,
              reparticao.avisos.filter(function (x) { return !/^T\d+:/.test(x); }))
            : []
        };
        anotarPlanejamento(conv, t, conv.resumo.totalConvocados);
        convocacoes.push(conv);
      });
    }

    // Posição por modalidade calculada pelo motor, com o total de vagas do
    // cenário (inclui a T1 oficial no Modo A). Funciona para T1 simulada ou oficial.
    var cenarioPosicoes = { convocacoes: (t1 ? [t1] : []).concat(convocacoes), config: cfg };
    var infoPosicoes = aplicarPosicoesPorSegmento(cenarioPosicoes, {
      candidatos: candidatos,
      vagasOficiais: opcoes.vagasOficiais,
      config: cfg
    });

    return {
      versao: VERSAO,
      modo: cfg.modo,
      config: cfg,
      primeiroRotulo: primeiro,
      convocacoes: convocacoes,
      planoBase: base,
      cotas: divisao.turmas.map(function (t) { return t.vagas; }),
      vagasPorModalidade: infoPosicoes.totais,
      posicoesPorModalidade: infoPosicoes.posicoes,
      avisos: base.avisos.concat(divisao.avisos)
    };
  }

  /** Pedidos de vagas informados para a convocação extra de cadastro de reserva. */
  function normalizarVagasCR(vagas) {
    vagas = vagas || {};
    return {
      AD: Math.max(0, inteiro(vagas.AD, 0)),
      NEG: Math.max(0, inteiro(vagas.NEG, 0)),
      PCD: Math.max(0, inteiro(vagas.PCD, 0))
    };
  }

  /**
   * Convocação adicional de cadastro de reserva (CR-1).
   *
   * Não reprocessa nem altera T1/T2/T3: lê os pedidos já convocados e apenas
   * acrescenta uma convocação nova. As cotas usam os percentuais da própria
   * configuração original, com o mesmo arredondamento comercial.
   */
  function gerarConvocacaoCR(candidatos, config, opcoes) {
    opcoes = opcoes || {};
    var cfg = normalizarConfig(config);
    var validacao = validarConfig(cfg);
    if (!validacao.ok) {
      var erro = new Error(validacao.erros.join(' '));
      erro.erros = validacao.erros;
      throw erro;
    }

    var solicitadas = normalizarVagasCR(opcoes.vagas);
    var totalSolicitado = solicitadas.AD + solicitadas.NEG + solicitadas.PCD;
    if (totalSolicitado <= 0) throw new Error('Informe ao menos uma vaga para a CR-1.');

    var partes = distribuirSegmentos(totalSolicitado, cfg.percentuais, 'comercial');
    var vagas = { AD: partes[0], NEG: partes[1], PCD: partes[2] };
    var avisos = [
      'CR-1: ' + totalSolicitado + ' vaga(s) solicitada(s) e repartida(s) por ' +
        cfg.percentuais.ampla + '%/' + cfg.percentuais.negros + '%/' + cfg.percentuais.pcd +
        '% com o mesmo arredondamento comercial da configuração original.'
    ];
    if (vagas.AD !== solicitadas.AD || vagas.NEG !== solicitadas.NEG || vagas.PCD !== solicitadas.PCD) {
      avisos.push('Os pedidos por modalidade (' + solicitadas.AD + '/' + solicitadas.NEG + '/' + solicitadas.PCD +
        ') foram ajustados para ' + vagas.AD + '/' + vagas.NEG + '/' + vagas.PCD +
        ' para preservar os percentuais configurados; o total permanece ' + totalSolicitado + '.');
    }

    var ja = [];
    if (opcoes.cenario) {
      var mapa = agregarAlocados(opcoes.cenario);
      Object.keys(mapa).forEach(function (p) { ja.push(p); });
    }
    (opcoes.jaAlocados || []).forEach(function (p) { ja.push(p); });

    var plano = {
      vagasTotais: totalSolicitado,
      percentuais: copiar(cfg.percentuais),
      segments: ORDEM_MODALIDADES.map(function (id) {
        var m = MODALIDADES[id];
        return {
          id: id, nome: m.nome, curto: m.curto, cor: m.cor,
          percentual: id === 'AD' ? cfg.percentuais.ampla : id === 'NEG' ? cfg.percentuais.negros : cfg.percentuais.pcd,
          vagas: vagas[id], preenchidas: 0, vagasNaoPreenchidas: 0
        };
      }),
      origemSegmentos: 'percentuais da configuração original (arredondamento comercial; ampla absorve o resíduo)',
      avisos: avisos.slice()
    };

    var resultado = executarConvocacao(candidatos, cfg, {
      jaAlocados: ja,
      plano: plano,
      cotas: [vagas],
      rotuloBase: 'CR-1',
      rotulo: 'CR-1',
      permitirRemanescente: opcoes.permitirRemanescente !== false
    });

    resultado.tipo = 'CR';
    resultado.nome = 'CR-1';
    resultado.rotulo = 'CR-1';
    resultado.solicitadas = solicitadas;
    resultado.cotasCR = vagas;
    resultado.alocados.forEach(function (a) {
      a.turma = 1;
      a.turmaRotulo = 'CR-1';
      a.justificativa = 'CR-1 — cadastro de reserva (percentuais da configuração original). ' + a.justificativa;
    });
    if (resultado.turmas.length) {
      resultado.turmas[0].rotulo = 'CR-1';
      resultado.turmas[0].numero = 1;
    }

    var porSegmento = (resultado.resumo.porSegmento || []).map(function (s) {
      var remanejadas = resultado.alocados.filter(function (a) {
        return a.modalidade === s.id && a.submodalidade === 'REMANESCENTE';
      }).length;
      return Object.assign({}, s, {
        solicitadas: solicitadas[s.id],
        convocadas: resultado.resumo.porModalidade[s.id] || 0,
        remanejadas: remanejadas
      });
    });
    resultado.resumo.porSegmento = porSegmento;
    resultado.resumo.solicitadas = solicitadas;
    // Preenchidas/não preenchidas se referem às vagas solicitadas por
    // modalidade; as remanejadas aparecem em `porSegmento` e nos avisos.
    resultado.resumo.preenchidas = porSegmento.reduce(function (soma, s) {
      return soma + Math.max(0, inteiro(s.preenchidas, 0));
    }, 0);
    resultado.resumo.naoPreenchidas = porSegmento.reduce(function (soma, s) {
      return soma + Math.max(0, inteiro(s.naoPreenchidas != null ? s.naoPreenchidas : s.vagasNaoPreenchidas, 0));
    }, 0);
    resultado.resumo.justificativas = avisos.concat(resultado.avisos || []).filter(function (texto, i, lista) {
      return lista.indexOf(texto) === i;
    });

    // As posições da CR continuam a sequência das imediatas, mas nenhuma
    // convocação anterior é reescrita: só a nova recebe as informações abaixo.
    var anteriores = (opcoes.cenario && opcoes.cenario.convocacoes) ? opcoes.cenario.convocacoes.slice() : [];
    var cenarioPosicoes = { convocacoes: anteriores.concat([resultado]), config: cfg };
    var info = posicoesPorSegmento(cenarioPosicoes, candidatos, {
      vagasOficiais: opcoes.vagasOficiais,
      config: cfg
    });
    aplicarInfoPosicoes([resultado], info);
    resultado.vagasPorModalidade = copiar(info.totais);
    resultado.posicoesPorModalidade = copiar(info.posicoes);
    resultado.avisos = resultado.resumo.justificativas.slice();
    return resultado;
  }

  function agregarAlocados(cenario) {
    var mapa = {};
    (cenario.convocacoes || []).forEach(function (conv, idx) {
      (conv.alocados || []).forEach(function (a) {
        if (!mapa[String(a.pedido)]) {
          mapa[String(a.pedido)] = Object.assign({}, a, {
            convocacaoNumero: conv.numero || idx + 1,
            convocacaoNome: conv.nome || ('Convocação ' + (idx + 1))
          });
        }
      });
    });
    return mapa;
  }

  function resumoCenario(cenario) {
    var mapa = agregarAlocados(cenario);
    var porModalidade = { AD: 0, NEG: 0, PCD: 0 };
    var totalVagas = 0;
    var convocacoesCR = 0;
    (cenario.convocacoes || []).forEach(function (c) {
      if (c.tipo === 'CR') {
        // CR é turma adicional: não consome vagas do edital no comparativo.
        convocacoesCR++;
        return;
      }
      if (c.tipo === 'T1_OFICIAL' || c.tipo === 'T1_MANUAL') totalVagas += (c.alocados || []).length;
      else totalVagas += (c.plano && c.plano.vagasTotais) || (c.config && c.config.vagasTotais) || 0;
    });
    Object.keys(mapa).forEach(function (k) {
      var a = mapa[k];
      porModalidade[a.modalidade] = (porModalidade[a.modalidade] || 0) + 1;
    });
    var totalCandidatos = cenario.totalCandidatos || 0;
    var totalDesistentes = cenario.totalDesistentes || 0;
    var totalConvocados = Object.keys(mapa).length;
    return {
      id: cenario.id,
      nome: cenario.nome,
      cidade: cenario.cidade,
      modo: cenario.modo,
      totalVagas: totalVagas,
      totalConvocados: totalConvocados,
      porModalidade: porModalidade,
      totalCandidatos: totalCandidatos,
      totalDesistentes: totalDesistentes,
      cadastroReserva: Math.max(0, totalCandidatos - totalDesistentes - totalConvocados),
      convocacoes: (cenario.convocacoes || []).length,
      convocacoesCR: convocacoesCR
    };
  }

  /** Controle acumulado por modalidade, atualizado a cada turma. */
  function controleAcumulado(opcoes) {
    opcoes = opcoes || {};
    var previsto = {
      AD: inteiro(opcoes.vagasOficiais && opcoes.vagasOficiais.AD, 0),
      NEG: inteiro(opcoes.vagasOficiais && opcoes.vagasOficiais.NEG, 0),
      PCD: inteiro(opcoes.vagasOficiais && opcoes.vagasOficiais.PCD, 0)
    };
    var t1 = { AD: 0, NEG: 0, PCD: 0 };
    var simuladas = { AD: 0, NEG: 0, PCD: 0 };
    var cr = { AD: 0, NEG: 0, PCD: 0 };
    var ja = {};
    (opcoes.convocacoes || []).forEach(function (conv) {
      var destino = (conv.tipo === 'T1_OFICIAL' || conv.tipo === 'T1_MANUAL') ? t1 : conv.tipo === 'CR' ? cr : simuladas;
      (conv.alocados || []).forEach(function (a) {
        if (destino[a.modalidade] != null) destino[a.modalidade]++;
        ja[String(a.pedido)] = true;
      });
    });
    var disponiveis = { AD: 0, NEG: 0, PCD: 0 };
    (opcoes.candidatos || []).forEach(function (c) {
      if (ja[String(c.pedido)] || c.desistente) return;
      disponiveis.AD++;
      if (c.eNegro) disponiveis.NEG++;
      if (c.ePcD) disponiveis.PCD++;
    });
    var porModalidade = ORDEM_MODALIDADES.map(function (id) {
      var m = MODALIDADES[id];
      return {
        id: id, nome: m.nome, curto: m.curto,
        previsto: previsto[id],
        t1: t1[id],
        simuladas: simuladas[id],
        saldo: Math.max(0, previsto[id] - t1[id] - simuladas[id]),
        disponiveis: disponiveis[id]
      };
    });

    var acum = { AD: 0, NEG: 0, PCD: 0 };
    var acumCR = { AD: 0, NEG: 0, PCD: 0 };
    var porTurma = [];
    var porCR = [];
    (opcoes.convocacoes || []).forEach(function (conv) {
      if (conv.tipo === 'T1_OFICIAL' || conv.tipo === 'T1_MANUAL') return;
      if (conv.tipo === 'CR') {
        (conv.alocados || []).forEach(function (a) {
          if (acumCR[a.modalidade] != null) acumCR[a.modalidade]++;
        });
        porCR.push({
          rotulo: conv.rotulo || conv.nome || 'CR-1',
          AD: acumCR.AD, NEG: acumCR.NEG, PCD: acumCR.PCD,
          total: acumCR.AD + acumCR.NEG + acumCR.PCD
        });
        return;
      }
      (conv.alocados || []).forEach(function (a) {
        if (acum[a.modalidade] != null) acum[a.modalidade]++;
      });
      porTurma.push({
        rotulo: conv.rotulo || conv.nome || ('Convocação ' + conv.numero),
        AD: acum.AD, NEG: acum.NEG, PCD: acum.PCD,
        total: acum.AD + acum.NEG + acum.PCD
      });
    });

    return {
      porModalidade: porModalidade,
      porTurma: porTurma,
      porCR: porCR,
      totais: {
        previsto: previsto.AD + previsto.NEG + previsto.PCD,
        t1: t1.AD + t1.NEG + t1.PCD,
        simuladas: simuladas.AD + simuladas.NEG + simuladas.PCD,
        cr: cr.AD + cr.NEG + cr.PCD,
        saldo: ORDEM_MODALIDADES.reduce(function (a, id) {
          return a + Math.max(0, previsto[id] - t1[id] - simuladas[id]);
        }, 0)
      }
    };
  }

  /** Compara 2+ cenários. O primeiro é a referência. */
  function compararCenarios(cenarios) {
    cenarios = cenarios || [];
    var resumos = cenarios.map(resumoCenario);
    var avisos = [];
    if (cenarios.length < 2) avisos.push('Selecione pelo menos dois cenários para comparar.');
    var cidades = {};
    cenarios.forEach(function (c) { cidades[c.cidade] = true; });
    if (Object.keys(cidades).length > 1) {
      avisos.push('Os cenários comparados são de cidades diferentes; a comparação nominal de candidatos pode não ser significativa.');
    }

    var comparacoes = [];
    if (cenarios.length >= 2) {
      var ref = agregarAlocados(cenarios[0]);
      for (var i = 1; i < cenarios.length; i++) {
        var outro = agregarAlocados(cenarios[i]);
        var entraram = [];
        var sairam = [];
        var mudaramTurma = [];
        var mudaramModalidade = [];
        Object.keys(outro).forEach(function (p) {
          if (!ref[p]) {
            entraram.push({ pedido: p, nome: outro[p].nome, modalidade: outro[p].modalidade, turma: outro[p].turmaRotulo, nota: outro[p].nota, classGeral: outro[p].classGeral });
          } else {
            if (String(ref[p].turmaRotulo) !== String(outro[p].turmaRotulo)) {
              mudaramTurma.push({ pedido: p, nome: outro[p].nome, de: ref[p].turmaRotulo, para: outro[p].turmaRotulo, modalidade: outro[p].modalidade, nota: outro[p].nota, classGeral: outro[p].classGeral });
            }
            if (ref[p].modalidade !== outro[p].modalidade) {
              mudaramModalidade.push({ pedido: p, nome: outro[p].nome, de: ref[p].modalidade, para: outro[p].modalidade, turma: outro[p].turmaRotulo, nota: outro[p].nota, classGeral: outro[p].classGeral });
            }
          }
        });
        Object.keys(ref).forEach(function (p) {
          if (!outro[p]) {
            sairam.push({ pedido: p, nome: ref[p].nome, modalidade: ref[p].modalidade, turma: ref[p].turmaRotulo, nota: ref[p].nota, classGeral: ref[p].classGeral });
          }
        });
        comparacoes.push({
          referencia: resumos[0],
          comparado: resumos[i],
          entraram: entraram,
          sairam: sairam,
          mudaramTurma: mudaramTurma,
          mudaramModalidade: mudaramModalidade,
          diferencas: {
            vagas: resumos[i].totalVagas - resumos[0].totalVagas,
            convocados: resumos[i].totalConvocados - resumos[0].totalConvocados,
            cadastroReserva: resumos[i].cadastroReserva - resumos[0].cadastroReserva,
            AD: resumos[i].porModalidade.AD - resumos[0].porModalidade.AD,
            NEG: resumos[i].porModalidade.NEG - resumos[0].porModalidade.NEG,
            PCD: resumos[i].porModalidade.PCD - resumos[0].porModalidade.PCD
          }
        });
      }
    }
    return { resumos: resumos, comparacoes: comparacoes, avisos: avisos };
  }

  function hashString(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8);
  }

  function novoId(prefixo) {
    return (prefixo || 'cen') + '_' + Date.now().toString(36) + '_' +
      Math.random().toString(36).slice(2, 8);
  }

  function novoCenario(opcoes) {
    opcoes = opcoes || {};
    var agora = new Date().toISOString();
    return {
      versao: VERSAO,
      id: opcoes.id || novoId('cen'),
      nome: opcoes.nome || 'Novo cenário',
      cidade: opcoes.cidade || null,
      modo: opcoes.modo === 'A' ? 'A' : 'B',
      criadoEm: opcoes.criadoEm || agora,
      atualizadoEm: agora,
      config: normalizarConfig(opcoes.config || {}),
      cadastroReserva: normalizarVagasCR(opcoes.cadastroReserva),
      totalCandidatos: inteiro(opcoes.totalCandidatos, 0),
      totalDesistentes: inteiro(opcoes.totalDesistentes, 0),
      convocacoes: []
    };
  }

  function adicionarConvocacao(cenario, resultado, meta) {
    if (!cenario || !resultado) throw new Error('Cenário ou resultado inválido.');
    cenario.convocacoes = cenario.convocacoes || [];
    meta = meta || {};
    var numero = meta.numero || (cenario.convocacoes.length + 1);
    var rotuloPadrao = resultado.tipo === 'T1_OFICIAL' ? 'T1 oficial'
      : resultado.tipo === 'T1_MANUAL' ? 'T1 manual' : ('T' + numero);
    var conv = {
      numero: numero,
      nome: meta.nome || resultado.nome || rotuloPadrao,
      rotulo: resultado.rotulo || rotuloPadrao,
      tipo: resultado.tipo || 'SIMULADA',
      criadoEm: meta.criadoEm || new Date().toISOString(),
      config: copiar(resultado.config || {}),
      plano: copiar(resultado.plano || {}),
      cotas: copiar(resultado.cotas || []),
      solicitadas: copiar(resultado.solicitadas || {}),
      resumo: copiar(resultado.resumo || {}),
      planejamento: resultado.planejamento ? copiar(resultado.planejamento) : null,
      alocados: copiar(resultado.alocados || []),
      turmas: (resultado.turmas || []).map(function (t) {
        return {
          numero: t.numero,
          rotulo: t.rotulo,
          tamanho: t.tamanho,
          vagas: copiar(t.vagas || {}),
          resumo: copiar(t.resumo || {})
        };
      }),
      avisos: copiar(resultado.avisos || [])
    };
    cenario.convocacoes.push(conv);
    cenario.atualizadoEm = new Date().toISOString();
    return conv;
  }

  function reidratarConvocacao(conv) {
    if (!conv) return conv;
    conv.alocados = conv.alocados || [];
    conv.turmas = conv.turmas || [];
    conv.turmas.forEach(function (t) {
      t.candidatos = conv.alocados.filter(function (a) { return a.turma === t.numero; });
    });
    return conv;
  }

  function reidratarCenario(cenario) {
    if (!cenario) return cenario;
    cenario.cadastroReserva = normalizarVagasCR(cenario.cadastroReserva);
    cenario.convocacoes = (cenario.convocacoes || []).map(reidratarConvocacao);
    return cenario;
  }

  function removerUltimaConvocacao(cenario) {
    if (!cenario || !cenario.convocacoes || !cenario.convocacoes.length) return null;
    var removida = cenario.convocacoes.pop();
    cenario.atualizadoEm = new Date().toISOString();
    return removida;
  }

  /** Remove somente CR-1; as convocações imediatas permanecem intactas. */
  function removerConvocacaoCR(cenario) {
    if (!cenario) return [];
    var convocacoes = cenario.convocacoes || [];
    var removidas = convocacoes.filter(function (conv) { return conv && conv.tipo === 'CR'; });
    cenario.convocacoes = convocacoes.filter(function (conv) { return !conv || conv.tipo !== 'CR'; });
    if (removidas.length) cenario.atualizadoEm = new Date().toISOString();
    return removidas;
  }

  function serializarCenario(cenario) {
    return JSON.stringify(cenario);
  }

  function desserializarCenario(json) {
    var obj = typeof json === 'string' ? JSON.parse(json) : json;
    if (!obj || !obj.id) throw new Error('Cenário inválido.');
    obj.convocacoes = obj.convocacoes || [];
    obj.config = normalizarConfig(obj.config || {});
    return reidratarCenario(obj);
  }

  function clonarCenario(cenario, novoNome) {
    var clone = copiar(cenario);
    clone.id = novoId('cen');
    clone.nome = novoNome || (cenario.nome + ' (cópia)');
    clone.criadoEm = new Date().toISOString();
    clone.atualizadoEm = clone.criadoEm;
    return reidratarCenario(clone);
  }

  /** Vagas oficiais ainda não ofertadas, por modalidade. */
  function vagasRestantes(vagasOficiais, convocacoes) {
    var usadas = { AD: 0, NEG: 0, PCD: 0 };
    (convocacoes || []).forEach(function (conv) {
      if (conv.tipo === 'CR') {
        // Convocação extra: não reduz o saldo das vagas do edital.
        return;
      }
      if (conv.tipo === 'T1_OFICIAL' || conv.tipo === 'T1_MANUAL') {
        // T1 manual também pode ter remanejamento 71/76: o saldo das turmas
        // seguintes deve usar a alocação efetiva, não as cotas planejadas.
        (conv.alocados || []).forEach(function (a) {
          if (usadas[a.modalidade] != null) usadas[a.modalidade]++;
        });
      } else {
        var segs = (conv.plano && conv.plano.segments) || [];
        segs.forEach(function (s) {
          if (usadas[s.id] != null) usadas[s.id] += (s.vagas || 0);
        });
      }
    });
    var res = {
      AD: Math.max(0, (vagasOficiais && vagasOficiais.AD || 0) - usadas.AD),
      NEG: Math.max(0, (vagasOficiais && vagasOficiais.NEG || 0) - usadas.NEG),
      PCD: Math.max(0, (vagasOficiais && vagasOficiais.PCD || 0) - usadas.PCD)
    };
    res.total = res.AD + res.NEG + res.PCD;
    return res;
  }

  return {
    VERSAO: VERSAO,
    MODALIDADES: MODALIDADES,
    ORDEM_MODALIDADES: ORDEM_MODALIDADES,
    numero: numero,
    inteiro: inteiro,
    distribuirProporcional: distribuirProporcional,
    distribuirSegmentos: distribuirSegmentos,
    validarPercentuais: validarPercentuais,
    normalizarConfig: normalizarConfig,
    estadoT1: estadoT1,
    validarConfig: validarConfig,
    normalizarTurmas: normalizarTurmas,
    removerTurmasExcluidas: removerTurmasExcluidas,
    temConfigTurmas: temConfigTurmas,
    planejarTurmas: planejarTurmas,
    avisoConvocacaoTurma: avisoConvocacaoTurma,
    origemTurma: origemTurma,
    calcularVagasPorModalidade: calcularVagasPorModalidade,
    calcularPlanoPorSaldo: calcularPlanoPorSaldo,
    planoPorSaldoReal: planoPorSaldoReal,
    distribuirTurmasPorModalidade: distribuirTurmasPorModalidade,
    distribuirTurmasPorSaldo: distribuirTurmasPorSaldo,
    ordenarCandidatos: ordenarCandidatos,
    candidatoElegivel: candidatoElegivel,
    segmentoDaModalidade: segmentoDaModalidade,
    consumiuVagaReservada: consumiuVagaReservada,
    situacaoModalidade: situacaoModalidade,
    posicoesNegras: posicoesNegras,
    textoPosicaoNegra: textoPosicaoNegra,
    posicoesPorSegmento: posicoesPorSegmento,
    totaisVagasPorModalidade: totaisVagasPorModalidade,
    aplicarPosicoesPorSegmento: aplicarPosicoesPorSegmento,
    textoPosicaoSegmento: textoPosicaoSegmento,
    alocar: alocar,
    dividirTurmas: dividirTurmas,
    dividirTurmasRespeitandoPlanos: dividirTurmasRespeitandoPlanos,
    executarConvocacao: executarConvocacao,
    criarConvocacaoT1: criarConvocacaoT1,
    criarConvocacaoT1Manual: criarConvocacaoT1Manual,
    gerarSimulacao: gerarSimulacao,
    normalizarVagasCR: normalizarVagasCR,
    gerarConvocacaoCR: gerarConvocacaoCR,
    removerConvocacaoCR: removerConvocacaoCR,
    agregarAlocados: agregarAlocados,
    resumoCenario: resumoCenario,
    controleAcumulado: controleAcumulado,
    compararCenarios: compararCenarios,
    hashString: hashString,
    novoId: novoId,
    novoCenario: novoCenario,
    adicionarConvocacao: adicionarConvocacao,
    reidratarConvocacao: reidratarConvocacao,
    reidratarCenario: reidratarCenario,
    removerUltimaConvocacao: removerUltimaConvocacao,
    serializarCenario: serializarCenario,
    desserializarCenario: desserializarCenario,
    clonarCenario: clonarCenario,
    vagasRestantes: vagasRestantes
  };
});
