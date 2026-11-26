/*
 * Simulador SEAS — motor de simulação de classificações, vagas e convocações.
 *
 * Regras implementadas (Edital nº 01/2024 – SEAS/SPS, DOE 27/03/2024):
 *  - Item 12: 25% das vagas de CADA segmento (ampla, negro e PcD) para mulheres.
 *  - Item 61: 5% das vagas para PcD.
 *  - Item 72: 20% das vagas para negros.
 *  - Item 72.1: arredondamento comercial da reserva de negros.
 *  - Item 74: negros aprovados dentro das vagas de ampla não são computados na reserva.
 *  - Item 76: vagas de negro não ocupadas revertem para ampla.
 *  - Item 71: vagas de PcD não ocupadas migram para ampla.
 *  - Item 144: negros concorrem concomitantemente à ampla e à reserva.
 *  - Item 155: ordem oficial de classificação/desempate (a página já a aplica).
 *
 * O motor é puro: não lê nem altera o DOM e não modifica os dados oficiais.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    root.SimuladorSEAS = root.SimuladorSEAS || {};
    root.SimuladorSEAS.Engine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSAO = '1.0.0';

  var MODALIDADES = {
    AD: { id: 'AD', nome: 'Ampla concorrência', curto: 'Ampla', cor: '#4472c4' },
    NEG: { id: 'NEG', nome: 'Reservada a negros', curto: 'Negros', cor: '#7030a0' },
    PCD: { id: 'PCD', nome: 'Reservada a PcD', curto: 'PcD', cor: '#c55a11' }
  };

  var ORDEM_MODALIDADES = ['AD', 'NEG', 'PCD'];

  var ARREDONDAMENTOS = {
    comercial: 'Comercial (0,5 sobe) — regra do item 72.1',
    baixo: 'Para baixo, com sobras na ordem dos segmentos',
    cima: 'Para cima, com corte nos últimos segmentos',
    maiorResto: 'Maior resto (Hamilton)'
  };

  var BASES_MULHERES = {
    segmento: '25% dentro de cada segmento (item 12)',
    total: '25% do total, rateado entre os segmentos (item 5)'
  };

  var CRITERIOS = {
    oficial: 'Ordem oficial da classificação geral (item 155)',
    simulacao_nota_pedido: 'Simulação: nota decrescente e pedido crescente',
    simulacao_nota_nome: 'Simulação: nota decrescente e nome crescente'
  };

  var METODOS_TURMAS = {
    proporcional: 'Proporcional (equilibra as modalidades entre as turmas)',
    igualitaria: 'Igualitária (blocos de tamanho igual)',
    personalizada: 'Personalizada (tamanhos informados)'
  };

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

  /**
   * Distribui um total inteiro segundo pesos.
   * Métodos:
   *  - comercial: arredonda cada cota (0,5 sobe) e corrige a diferença pelo maior/menor resto.
   *  - baixo: trunca e distribui as sobras na ordem dos segmentos.
   *  - cima: arredonda para cima e retira o excesso dos últimos segmentos.
   *  - maiorResto: trunca e distribui as sobras pelo maior resto.
   * Sempre devolve inteiros que somam exatamente `total`.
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
    else if (metodo === 'comercial') base = brutos.map(function (x) { return Math.floor(x + 0.5 + 1e-12); });
    else base = brutos.map(function (x) { return Math.floor(x + 1e-12); });

    var restos = brutos.map(function (x, i) {
      return { i: i, resto: x - Math.floor(x + 1e-12), bruto: x };
    });
    var dif = total - somaArray(base);

    function maiorRestoOrdem() {
      return restos.slice().sort(function (a, b) {
        return (b.resto - a.resto) || (a.i - b.i);
      }).map(function (x) { return x.i; });
    }
    function menorRestoOrdem() {
      return restos.slice().sort(function (a, b) {
        return (a.resto - b.resto) || (b.i - a.i);
      }).map(function (x) { return x.i; });
    }

    if (dif > 0) {
      var ordemAdd;
      if (metodo === 'baixo') ordemAdd = restos.map(function (x) { return x.i; });
      else ordemAdd = maiorRestoOrdem();
      for (var k = 0; k < dif; k++) base[ordemAdd[k % ordemAdd.length]]++;
    } else if (dif < 0) {
      var ordemDel;
      if (metodo === 'cima') ordemDel = restos.map(function (x) { return x.i; }).reverse();
      else ordemDel = menorRestoOrdem();
      var faltam = -dif;
      var guarda = 0;
      while (faltam > 0 && guarda++ < 10000) {
        var removeu = false;
        for (var j = 0; j < ordemDel.length && faltam > 0; j++) {
          var idx = ordemDel[j];
          if (base[idx] > 0) {
            base[idx]--;
            faltam--;
            removeu = true;
          }
        }
        if (!removeu) break;
      }
    }

    // Segurança: garante a soma exata mesmo em casos extremos.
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
   * Distribui `total` entre posições com capacidade máxima (caps), proporcionalmente
   * aos pesos. Usado para ratear a reserva de mulheres (base "total") sem estourar
   * as vagas de cada segmento.
   */
  function distribuirComCap(total, pesos, caps) {
    var n = pesos.length;
    var res = new Array(n).fill(0);
    var restante = Math.max(0, inteiro(total, 0));
    var ativos = [];
    for (var i = 0; i < n; i++) if (caps[i] > 0) ativos.push(i);
    var guarda = 0;
    while (restante > 0 && ativos.length && guarda++ < 1000) {
      var somaPesos = 0;
      for (var a = 0; a < ativos.length; a++) somaPesos += Math.max(0, pesos[ativos[a]]);
      if (somaPesos <= 0) {
        // Sem pesos: distribui igualmente entre os ativos.
        for (var b = 0; b < ativos.length && restante > 0; b++) {
          var ib = ativos[b];
          if (res[ib] < caps[ib]) { res[ib]++; restante--; }
        }
      } else {
        var cotas = distribuirProporcional(restante, ativos.map(function (i2) { return pesos[i2]; }), 'maiorResto');
        var adicionado = 0;
        for (var c = 0; c < ativos.length; c++) {
          var ic = ativos[c];
          var espaco = caps[ic] - res[ic];
          var qtd = Math.min(cotas[c], espaco);
          res[ic] += qtd;
          adicionado += qtd;
          if (res[ic] >= caps[ic]) ativos[c] = -1;
        }
        ativos = ativos.filter(function (x) { return x >= 0; });
        if (adicionado === 0) break;
        restante -= adicionado;
      }
    }
    return res;
  }

  /**
   * Distribui as vagas entre os três segmentos.
   * Para os métodos de arredondamento, a ampla concorrência recebe o resíduo
   * (total - negros - PcD), como no edital: os percentuais de 20% e 5% são
   * aplicados e arredondados; a ampla é o restante.
   */
  function distribuirSegmentos(total, p, metodo) {
    total = Math.max(0, inteiro(total, 0));
    metodo = metodo || 'comercial';
    var pesos = [numero(p.ampla, 75), numero(p.negros, 20), numero(p.pcd, 5)];
    if (metodo === 'maiorResto') return distribuirProporcional(total, pesos, 'maiorResto');
    function arred(x) {
      if (metodo === 'baixo') return Math.floor(x + 1e-12);
      if (metodo === 'cima') return Math.ceil(x - 1e-12);
      return Math.floor(x + 0.5 + 1e-12);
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
    var mulheres = numero(p.mulheres, 25);
    if (mulheres < 0 || mulheres > 100) erros.push('O percentual de mulheres deve estar entre 0% e 100%.');
    return erros;
  }

  function normalizarConfig(config) {
    config = config || {};
    var p = config.percentuais || config;
    var cfg = {
      cidade: config.cidade || null,
      modo: config.modo || 'ZERO',
      vagasTotais: inteiro(config.vagasTotais != null ? config.vagasTotais : config.vagas, 0),
      percentuais: {
        ampla: numero(p.ampla != null ? p.ampla : p.percentualAmpla, 75),
        negros: numero(p.negros != null ? p.negros : p.percentualNegros, 20),
        pcd: numero(p.pcd != null ? p.pcd : p.percentualPcD, 5),
        mulheres: numero(p.mulheres != null ? p.mulheres : p.percentualMulheres, 25)
      },
      arredondamento: config.arredondamento || 'comercial',
      baseReservaMulheres: config.baseReservaMulheres || 'segmento',
      prioridadeDupla: config.prioridadeDupla || 'NEG',
      criterioClassificacao: config.criterioClassificacao || 'oficial',
      quantidadeTurmas: inteiro(config.quantidadeTurmas != null ? config.quantidadeTurmas : config.turmas, 1),
      metodoTurmas: config.metodoTurmas || 'proporcional',
      tamanhosTurmas: Array.isArray(config.tamanhosTurmas) ? config.tamanhosTurmas.map(function (x) { return inteiro(x, 0); }) : null,
      pesosTurmas: Array.isArray(config.pesosTurmas) ? config.pesosTurmas.map(function (x) { return Math.max(0, numero(x, 0)); }) : null,
      equilibrarModalidades: config.equilibrarModalidades !== false,
      vagasPorSegmento: null,
      excluirDesistentes: config.excluirDesistentes !== false,
      observacao: config.observacao || ''
    };
    if (config.vagasPorSegmento && typeof config.vagasPorSegmento === 'object') {
      cfg.vagasPorSegmento = {
        AD: inteiro(config.vagasPorSegmento.AD, 0),
        NEG: inteiro(config.vagasPorSegmento.NEG, 0),
        PCD: inteiro(config.vagasPorSegmento.PCD, 0)
      };
    }
    return cfg;
  }

  function validarConfig(config) {
    var cfg = normalizarConfig(config);
    var erros = validarPercentuais(cfg.percentuais);
    var avisos = [];

    if (!cfg.vagasTotais || cfg.vagasTotais < 1) erros.push('A quantidade total de vagas deve ser maior que zero.');
    if (cfg.quantidadeTurmas < 1) erros.push('A quantidade de turmas deve ser pelo menos 1.');
    if (!ARREDONDAMENTOS[cfg.arredondamento]) erros.push('Método de arredondamento inválido.');
    if (!BASES_MULHERES[cfg.baseReservaMulheres]) erros.push('Base da reserva de mulheres inválida.');
    if (!CRITERIOS[cfg.criterioClassificacao]) erros.push('Critério de classificação inválido.');
    if (!METODOS_TURMAS[cfg.metodoTurmas]) erros.push('Método de distribuição de turmas inválido.');
    if (cfg.prioridadeDupla !== 'NEG' && cfg.prioridadeDupla !== 'PCD') erros.push('Prioridade para candidatos negros e PcD inválida.');

    if (cfg.vagasPorSegmento) {
      var somaSeg = cfg.vagasPorSegmento.AD + cfg.vagasPorSegmento.NEG + cfg.vagasPorSegmento.PCD;
      if (cfg.vagasPorSegmento.AD < 0 || cfg.vagasPorSegmento.NEG < 0 || cfg.vagasPorSegmento.PCD < 0) {
        erros.push('As vagas por segmento não podem ser negativas.');
      }
      if (somaSeg !== cfg.vagasTotais) {
        erros.push('A soma das vagas por segmento (' + somaSeg + ') deve ser igual ao total de vagas (' + cfg.vagasTotais + ').');
      }
    }

    if (cfg.metodoTurmas === 'personalizada') {
      if (!cfg.tamanhosTurmas || cfg.tamanhosTurmas.length !== cfg.quantidadeTurmas) {
        erros.push('Informe um tamanho para cada uma das ' + cfg.quantidadeTurmas + ' turmas.');
      } else {
        var somaT = somaArray(cfg.tamanhosTurmas);
        if (somaT !== cfg.vagasTotais) {
          avisos.push('A soma dos tamanhos das turmas (' + somaT + ') difere do total de vagas (' + cfg.vagasTotais + '); os tamanhos serão ajustados proporcionalmente ao número de convocados.');
        }
        if (cfg.tamanhosTurmas.some(function (x) { return x < 0; })) {
          erros.push('Os tamanhos das turmas não podem ser negativos.');
        }
      }
    }

    if (cfg.criterioClassificacao !== 'oficial') {
      avisos.push('Critério de classificação de simulação: ele NÃO substitui os critérios oficiais de desempate do item 155 do edital. A ordem oficial é a recomendada.');
    }
    if (cfg.percentuais.mulheres > 0) {
      avisos.push('A reserva de mulheres depende de identificação de sexo. Os dados oficiais do projeto NÃO trazem esse campo; marque as candidatas manualmente no cenário. Sem marcações, as vagas de mulheres revertem ao pool do segmento.');
    }

    return { ok: erros.length === 0, erros: erros, avisos: avisos, config: cfg };
  }

  /**
   * Calcula o plano de vagas por segmento e a sub-reserva de mulheres.
   */
  function calcularPlanoVagas(config) {
    var cfg = normalizarConfig(config);
    var validacao = validarConfig(cfg);
    if (!validacao.ok) {
      var e = new Error(validacao.erros.join(' '));
      e.erros = validacao.erros;
      throw e;
    }
    var p = cfg.percentuais;
    var seats;
    var origemSegmentos;
    if (cfg.vagasPorSegmento) {
      seats = [cfg.vagasPorSegmento.AD, cfg.vagasPorSegmento.NEG, cfg.vagasPorSegmento.PCD];
      origemSegmentos = 'personalizada';
    } else {
      seats = distribuirSegmentos(cfg.vagasTotais, p, cfg.arredondamento);
      origemSegmentos = 'percentual';
    }

    var mulheresPorSegmento;
    var mulheresTotal;
    if (p.mulheres <= 0) {
      mulheresPorSegmento = [0, 0, 0];
      mulheresTotal = 0;
    } else if (cfg.baseReservaMulheres === 'segmento') {
      mulheresPorSegmento = seats.map(function (s) {
        var r = distribuirProporcional(s, [p.mulheres, 100 - p.mulheres], cfg.arredondamento);
        return Math.min(s, r[0]);
      });
      mulheresTotal = somaArray(mulheresPorSegmento);
    } else {
      mulheresTotal = distribuirProporcional(cfg.vagasTotais, [p.mulheres, 100 - p.mulheres], cfg.arredondamento)[0];
      mulheresPorSegmento = distribuirComCap(mulheresTotal, seats, seats);
      mulheresTotal = somaArray(mulheresPorSegmento);
    }

    var segments = ORDEM_MODALIDADES.map(function (id, i) {
      var m = MODALIDADES[id];
      return {
        id: id,
        nome: m.nome,
        curto: m.curto,
        cor: m.cor,
        percentual: id === 'AD' ? p.ampla : id === 'NEG' ? p.negros : p.pcd,
        vagas: seats[i],
        vagasMulheres: mulheresPorSegmento[i],
        vagasGerais: seats[i] - mulheresPorSegmento[i],
        preenchidas: 0,
        mulheresPreenchidas: 0,
        vagasNaoPreenchidas: 0
      };
    });

    var avisos = validacao.avisos.slice();
    var esperado = cfg.vagasTotais * p.mulheres / 100;
    if (p.mulheres > 0 && cfg.baseReservaMulheres === 'segmento' && Math.abs(mulheresTotal - esperado) > 0.01) {
      avisos.push('A soma das reservas de mulheres por segmento (' + mulheresTotal + ') difere do percentual global (' + esperado.toFixed(2).replace('.', ',') + ') por arredondamento. O item 12 aplica 25% em cada segmento; o item 5 indica 25% do total. A diferença é de arredondamento e fica registrada na auditoria.');
    }
    if (somaArray(seats) !== cfg.vagasTotais) {
      avisos.push('A soma das vagas por segmento foi ajustada para coincidir com o total.');
    }

    return {
      vagasTotais: cfg.vagasTotais,
      percentuais: p,
      arredondamento: cfg.arredondamento,
      baseReservaMulheres: cfg.baseReservaMulheres,
      origemSegmentos: origemSegmentos,
      segments: segments,
      reservaMulheresTotal: mulheresTotal,
      avisos: avisos
    };
  }

  function ordenarCandidatos(candidatos, criterio) {
    var arr = (candidatos || []).slice();
    if (criterio === 'simulacao_nota_pedido') {
      arr.sort(function (a, b) {
        return (numero(b.nota, 0) - numero(a.nota, 0)) ||
          (String(a.pedido).localeCompare(String(b.pedido), 'pt-BR', { numeric: true })) ||
          (a.ordem - b.ordem);
      });
    } else if (criterio === 'simulacao_nota_nome') {
      arr.sort(function (a, b) {
        return (numero(b.nota, 0) - numero(a.nota, 0)) ||
          String(a.nome).localeCompare(String(b.nome), 'pt-BR') ||
          (a.ordem - b.ordem);
      });
    } else {
      arr.sort(function (a, b) { return (a.ordem - b.ordem) || (a.classGeral - b.classGeral); });
    }
    return arr;
  }

  function candidatoElegivel(c, segmento) {
    if (segmento === 'AD') return true;
    if (segmento === 'NEG') return !!c.eNegro;
    if (segmento === 'PCD') return !!c.ePcD;
    return false;
  }

  function textoVaga(seg, indice, total) {
    var m = MODALIDADES[seg] || { nome: seg, curto: seg };
    return m.curto + ' ' + indice + '/' + total;
  }

  function justificativaAlocacao(c, seg, sub, indice, total, plano) {
    var partes = [];
    var classTxt = c.classGeral ? c.classGeral + 'º' : '—';
    var adSeats = plano && plano.segments ? (plano.segments[0].vagas || 0) : 0;
    if (sub === 'MULHER') {
      partes.push('Vaga reservada a mulher no segmento ' + (MODALIDADES[seg] ? MODALIDADES[seg].nome : seg) + ' (' + indice + '/' + total + ').');
      partes.push('Item 12: 25% das vagas de cada segmento são reservadas a candidatas mulheres.');
    } else if (sub === 'REMANESCENTE') {
      partes.push('Vaga remanescente revertida para a ampla concorrência (' + indice + '/' + total + ').');
      partes.push('Itens 71 e 76: vagas de PcD/negros não ocupadas migram para a ampla disputa, observada a ordem de classificação geral.');
    } else if (seg === 'AD') {
      partes.push('Classificação geral ' + classTxt + '. Ocupa vaga de ampla concorrência (' + indice + '/' + total + ').');
      if (c.eNegro || c.ePcD) {
        partes.push('Candidato com direito a reserva, mas aprovado dentro das ' + adSeats + ' vagas de ampla; a vaga reservada não é consumida (Item 74; Item 144 para negros; Item 70 para PcD).');
      } else {
        partes.push('Vaga de ampla concorrência preenchida pela ordem oficial de classificação.');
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
    if (opcoes.jaAlocados && opcoes.jaAlocados.indexOf(c.pedido) >= 0) return 'Já convocado em convocação anterior deste cenário.';
    return 'Não alcançou vaga nesta convocação. Classificação geral ' + (c.classGeral || '—') + 'º; modalidade/segmento sem vaga remanescente ou fora do número de vagas.';
  }

  /**
   * Aloca candidatos em um plano de vagas.
   * Ordem: ampla primeiro (item 74), depois reservas na ordem configurada.
   * Dentro de cada segmento: primeiro as vagas de mulheres (item 12), depois as gerais.
   */
  function alocar(candidatos, plano, opcoes) {
    opcoes = opcoes || {};
    var ja = {};
    (opcoes.jaAlocados || []).forEach(function (p) { ja[String(p)] = true; });
    var sexo = opcoes.sexoPorPedido || {};
    var criterio = opcoes.criterioClassificacao || 'oficial';
    var excluirDesistentes = opcoes.excluirDesistentes !== false;
    var permitirRemanescente = opcoes.permitirRemanescente !== false;

    var pool = ordenarCandidatos(candidatos, criterio).filter(function (c) {
      if (ja[String(c.pedido)]) return false;
      if (excluirDesistentes && c.desistente) return false;
      return true;
    });

    var alocados = [];
    var alocadosPorPedido = {};
    var seq = 0;
    var avisos = [];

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
        submodalidade: sub,
        vagaIndice: indice,
        vagaTotal: total,
        vagaTexto: textoVaga(seg, indice, total),
        turma: null,
        turmaRotulo: null,
        sexo: sexo[String(c.pedido)] === 'F' ? 'F' : (sexo[String(c.pedido)] === 'M' ? 'M' : null),
        ordemAlocacao: seq,
        justificativa: justificativaAlocacao(c, seg, sub, indice, total, plano)
      };
      alocados.push(a);
      alocadosPorPedido[String(c.pedido)] = a;
      ja[String(c.pedido)] = true;
      return a;
    }

    function preencherSegmento(segPlan) {
      var seg = segPlan.id;
      var vagasMulheres = segPlan.vagasMulheres;
      var vagasGerais = segPlan.vagasGerais;
      var mulheresFeitas = 0;
      var geraisFeitas = 0;

      // 1) vagas de mulheres
      for (var i = 0; i < pool.length && mulheresFeitas < vagasMulheres; i++) {
        var c = pool[i];
        if (ja[String(c.pedido)]) continue;
        if (!candidatoElegivel(c, seg)) continue;
        if (sexo[String(c.pedido)] !== 'F') continue;
        mulheresFeitas++;
        alocarCandidato(c, seg, 'MULHER', mulheresFeitas, vagasMulheres);
      }

      // Vagas de mulheres não preenchidas revertem ao pool geral do segmento.
      var sobraMulheres = vagasMulheres - mulheresFeitas;
      if (sobraMulheres > 0 && vagasMulheres > 0) {
        vagasGerais += sobraMulheres;
        avisos.push('O segmento ' + MODALIDADES[seg].curto + ' não preencheu ' + sobraMulheres + ' vaga(s) de mulher; a(s) vaga(s) foi(ram) revertida(s) ao pool geral do próprio segmento.');
      }

      // 2) vagas gerais do segmento
      for (var j = 0; j < pool.length && geraisFeitas < vagasGerais; j++) {
        var c2 = pool[j];
        if (ja[String(c2.pedido)]) continue;
        if (!candidatoElegivel(c2, seg)) continue;
        geraisFeitas++;
        alocarCandidato(c2, seg, 'GERAL', geraisFeitas, vagasGerais);
      }

      segPlan.preenchidas = mulheresFeitas + geraisFeitas;
      segPlan.mulheresPreenchidas = mulheresFeitas;
      segPlan.vagasGeraisEfetivas = vagasGerais;
      segPlan.vagasNaoPreenchidas = segPlan.vagas - segPlan.preenchidas;
      return segPlan.preenchidas;
    }

    var ordem = ['AD'];
    if (opcoes.prioridadeDupla === 'PCD') ordem.push('PCD', 'NEG');
    else ordem.push('NEG', 'PCD');

    ordem.forEach(function (segId) {
      var segPlan = plano.segments.filter(function (s) { return s.id === segId; })[0];
      if (segPlan) preencherSegmento(segPlan);
    });

    // 3) vagas remanescentes (itens 71 e 76): completa a ampla com quem sobrou.
    var remanescentes = 0;
    var faltam = plano.vagasTotais - alocados.length;
    if (permitirRemanescente && faltam > 0) {
      for (var k = 0; k < pool.length && remanescentes < faltam; k++) {
        var c3 = pool[k];
        if (ja[String(c3.pedido)]) continue;
        remanescentes++;
        alocarCandidato(c3, 'AD', 'REMANESCENTE', remanescentes, faltam);
      }
      if (remanescentes > 0) {
        avisos.push(remanescentes + ' vaga(s) remanescente(s) de reserva revertida(s) para a ampla concorrência (Itens 71 e 76), observada a ordem de classificação geral.');
      }
    }

    var naoAlocados = pool.filter(function (c) { return !ja[String(c.pedido)]; }).map(function (c) {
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
        sexo: sexo[String(c.pedido)] === 'F' ? 'F' : (sexo[String(c.pedido)] === 'M' ? 'M' : null),
        motivo: motivoNaoAlocado(c, opcoes)
      };
    });

    var porModalidade = { AD: 0, NEG: 0, PCD: 0 };
    var porSub = { MULHER: 0, GERAL: 0, REMANESCENTE: 0 };
    var mulheres = 0;
    alocados.forEach(function (a) {
      porModalidade[a.modalidade] = (porModalidade[a.modalidade] || 0) + 1;
      porSub[a.submodalidade] = (porSub[a.submodalidade] || 0) + 1;
      if (a.sexo === 'F') mulheres++;
    });

    var marcacoesInvalidas = 0;
    var pedidosCidade = {};
    (candidatos || []).forEach(function (c) { pedidosCidade[String(c.pedido)] = true; });
    Object.keys(sexo).forEach(function (p) { if (!pedidosCidade[String(p)]) marcacoesInvalidas++; });
    if (marcacoesInvalidas > 0) {
      avisos.push(marcacoesInvalidas + ' marcação(ões) de sexo não correspondem a candidatos desta cidade e foram ignoradas.');
    }
    if (plano.percentuais.mulheres > 0 && !pool.some(function (c) { return sexo[String(c.pedido)] === 'F'; })) {
      avisos.push('Nenhuma candidata mulher foi marcada neste cenário. As vagas reservadas a mulheres não puderam ser preenchidas e reverteram ao pool do segmento. Os dados oficiais não informam sexo.');
    }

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
        mulheres: mulheres,
        remanescentes: remanescentes,
        vagasNaoPreenchidas: plano.vagasTotais - alocados.length
      },
      avisos: avisos
    };
  }

  function calcularTamanhosTurmas(n, config) {
    var q = Math.max(1, inteiro(config.quantidadeTurmas, 1));
    var metodo = config.metodoTurmas || 'proporcional';
    var avisos = [];
    var tamanhos;
    if (metodo === 'personalizada') {
      var base = (config.tamanhosTurmas || []).slice(0, q);
      while (base.length < q) base.push(0);
      var soma = somaArray(base);
      if (soma !== n) {
        if (soma > 0) {
          tamanhos = distribuirProporcional(n, base, 'maiorResto');
          avisos.push('Os tamanhos personalizados somavam ' + soma + ' e foram ajustados para ' + n + ' convocados.');
        } else {
          tamanhos = distribuirProporcional(n, base.map(function () { return 1; }), 'maiorResto');
          avisos.push('Tamanhos personalizados inválidos; a turma foi dividida igualmente.');
        }
      } else {
        tamanhos = base;
      }
    } else if (metodo === 'igualitaria') {
      tamanhos = distribuirProporcional(n, new Array(q).fill(1), 'baixo');
    } else {
      var pesos = config.pesosTurmas && config.pesosTurmas.length === q ? config.pesosTurmas : new Array(q).fill(1);
      tamanhos = distribuirProporcional(n, pesos, 'maiorResto');
    }
    // garante exatamente n posições
    var dif = n - somaArray(tamanhos);
    var pos = 0;
    while (dif > 0) { tamanhos[pos % tamanhos.length]++; dif--; pos++; }
    while (dif < 0) {
      var achou = false;
      for (var i = tamanhos.length - 1; i >= 0; i--) {
        if (tamanhos[i] > 0) { tamanhos[i]--; dif++; achou = true; break; }
      }
      if (!achou) break;
    }
    return { tamanhos: tamanhos, avisos: avisos };
  }

  function resumoTurma(candidatos) {
    var r = { total: candidatos.length, AD: 0, NEG: 0, PCD: 0, mulheres: 0, MULHER: 0, GERAL: 0, REMANESCENTE: 0 };
    candidatos.forEach(function (c) {
      r[c.modalidade] = (r[c.modalidade] || 0) + 1;
      r[c.submodalidade] = (r[c.submodalidade] || 0) + 1;
      if (c.sexo === 'F') r.mulheres++;
    });
    return r;
  }

  /**
   * Divide os convocados em turmas.
   * - proporcional: tamanhos iguais (ou pesos) e composição equilibrada por modalidade.
   * - igualitaria: tamanhos iguais, blocos sequenciais.
   * - personalizada: tamanhos informados; equilibra se `equilibrarModalidades`.
   */
  function dividirTurmas(alocados, config) {
    var n = (alocados || []).length;
    var cfg = normalizarConfig(config);
    var calc = calcularTamanhosTurmas(n, cfg);
    var tamanhos = calc.tamanhos;
    var avisos = calc.avisos.slice();
    var q = tamanhos.length;

    var turmas = tamanhos.map(function (t, i) {
      return {
        numero: i + 1,
        rotulo: 'Turma ' + (i + 1),
        tamanho: t,
        candidatos: [],
        resumo: { total: 0, AD: 0, NEG: 0, PCD: 0, mulheres: 0, MULHER: 0, GERAL: 0, REMANESCENTE: 0 }
      };
    });

    var equilibrar = cfg.metodoTurmas === 'proporcional' || cfg.equilibrarModalidades === true;
    if (equilibrar) {
      // Agrupa por modalidade + natureza da vaga para espalhar cada grupo.
      var grupos = {};
      alocados.forEach(function (a) {
        var key = a.modalidade + '|' + a.submodalidade;
        (grupos[key] = grupos[key] || []).push(a);
      });
      var chaves = Object.keys(grupos).sort(function (a, b) {
        return (grupos[b].length - grupos[a].length) || a.localeCompare(b);
      });
      var contagens = turmas.map(function () { return {}; });
      chaves.forEach(function (key) {
        grupos[key].forEach(function (a) {
          var melhor = null;
          var melhorScore = Infinity;
          for (var i = 0; i < turmas.length; i++) {
            if (turmas[i].candidatos.length >= turmas[i].tamanho) continue;
            var usado = contagens[i][key] || 0;
            var score = usado / Math.max(1, turmas[i].tamanho);
            if (score < melhorScore - 1e-12 ||
                (Math.abs(score - melhorScore) < 1e-12 && melhor && turmas[i].candidatos.length < melhor.candidatos.length)) {
              melhor = turmas[i];
              melhorScore = score;
            }
          }
          if (!melhor) {
            // fallback: qualquer turma com capacidade
            for (var j = 0; j < turmas.length; j++) {
              if (turmas[j].candidatos.length < turmas[j].tamanho) { melhor = turmas[j]; break; }
            }
          }
          if (!melhor) return;
          var idx = turmas.indexOf(melhor);
          melhor.candidatos.push(a);
          contagens[idx][key] = (contagens[idx][key] || 0) + 1;
        });
      });
      // Se sobrou alguém por alguma inconsistência, completa as capacidades.
      var restantes = alocados.filter(function (a) {
        return !turmas.some(function (t) { return t.candidatos.indexOf(a) >= 0; });
      });
      restantes.forEach(function (a) {
        for (var i = 0; i < turmas.length; i++) {
          if (turmas[i].candidatos.length < turmas[i].tamanho) { turmas[i].candidatos.push(a); break; }
        }
      });
    } else {
      var pos = 0;
      turmas.forEach(function (t) {
        t.candidatos = alocados.slice(pos, pos + t.tamanho);
        pos += t.tamanho;
      });
    }

    // Ordena dentro da turma pela classificação geral e atualiza os campos do candidato.
    turmas.forEach(function (t) {
      t.candidatos.sort(function (a, b) { return (a.classGeral - b.classGeral) || (a.ordem - b.ordem); });
      t.candidatos.forEach(function (a) {
        a.turma = t.numero;
        a.turmaRotulo = t.rotulo;
      });
      t.resumo = resumoTurma(t.candidatos);
    });

    // Validação de integridade: ninguém duplicado, ninguém perdido.
    var vistos = {};
    var duplicados = 0;
    turmas.forEach(function (t) {
      t.candidatos.forEach(function (a) {
        if (vistos[String(a.pedido)]) duplicados++;
        vistos[String(a.pedido)] = true;
      });
    });
    if (duplicados > 0) avisos.push('ATENÇÃO: foram detectadas ' + duplicados + ' duplicidades na divisão de turmas.');
    if (Object.keys(vistos).length !== n) avisos.push('ATENÇÃO: a soma dos candidatos nas turmas difere do total de convocados.');
    if (q > n) avisos.push('Há mais turmas (' + q + ') do que convocados (' + n + '); algumas turmas ficarão vazias.');

    return { turmas: turmas, tamanhos: tamanhos, metodo: cfg.metodoTurmas, equilibrado: equilibrar, avisos: avisos };
  }

  /**
   * Executa uma convocação completa (plano + alocação + turmas).
   * `estado`: { jaAlocados, sexoPorPedido, ... }.
   */
  function executarConvocacao(candidatos, config, estado) {
    estado = estado || {};
    var validacao = validarConfig(config);
    if (!validacao.ok) {
      var err = new Error(validacao.erros.join(' '));
      err.erros = validacao.erros;
      throw err;
    }
    var cfg = validacao.config;
    var plano = calcularPlanoVagas(cfg);
    var alocacao = alocar(candidatos, plano, {
      jaAlocados: estado.jaAlocados || [],
      sexoPorPedido: estado.sexoPorPedido || {},
      prioridadeDupla: cfg.prioridadeDupla,
      criterioClassificacao: cfg.criterioClassificacao,
      excluirDesistentes: cfg.excluirDesistentes,
      permitirRemanescente: estado.permitirRemanescente !== false
    });
    var divisao = dividirTurmas(alocacao.alocados, cfg);

    var avisos = plano.avisos.concat(alocacao.avisos, divisao.avisos);
    var porTurma = {};
    divisao.turmas.forEach(function (t) { porTurma[t.numero] = t.resumo; });

    return {
      versao: VERSAO,
      config: cfg,
      plano: plano,
      alocados: alocacao.alocados,
      naoAlocados: alocacao.naoAlocados,
      desistentes: alocacao.desistentes,
      turmas: divisao.turmas,
      resumo: Object.assign({}, alocacao.resumo, {
        porTurma: porTurma,
        reservaMulheresTotal: plano.reservaMulheresTotal,
        porSegmento: plano.segments.map(function (s) {
          return {
            id: s.id, nome: s.nome, vagas: s.vagas, mulheres: s.vagasMulheres,
            gerais: s.vagasGerais, geraisEfetivas: s.vagasGeraisEfetivas != null ? s.vagasGeraisEfetivas : s.vagasGerais,
            preenchidas: s.preenchidas, mulheresPreenchidas: s.mulheresPreenchidas,
            naoPreenchidas: s.vagasNaoPreenchidas
          };
        })
      }),
      avisos: avisos
    };
  }

  /**
   * Convocação 1 do MODO A: preserva a T1 oficial, sem realocar ninguém.
   * `opcoes.planoOficial` = { AD, NEG, PCD, total }.
   */
  function criarConvocacaoT1(candidatos, opcoes) {
    opcoes = opcoes || {};
    var planoOficial = opcoes.planoOficial || { AD: 0, NEG: 0, PCD: 0, total: 0 };
    var sexo = opcoes.sexoPorPedido || {};
    var t1 = (candidatos || []).filter(function (c) { return !!c.t1Oficial; })
      .sort(function (a, b) { return a.t1Oficial.ordem - b.t1Oficial.ordem; });

    var alocados = t1.map(function (c, i) {
      var vaga = String(c.t1Oficial.vaga || '');
      var seg = /NEG/.test(vaga) ? 'NEG' : /PCD/i.test(vaga) ? 'PCD' : 'AD';
      var pos = String(c.t1Oficial.posModalidade || '');
      var partes = pos.split('/');
      var indice = parseInt(partes[0], 10) || (i + 1);
      var total = parseInt(partes[1], 10) || planoOficial[seg] || 0;
      var blocoSeg = /NEG/.test(String(c.t1Oficial.bloco || '')) ? 'NEG' : /PCD/i.test(String(c.t1Oficial.bloco || '')) ? 'PCD' : 'AD';
      var just = 'T1 oficial preservada (ato de nomeação já publicado). Publicado no bloco ' + c.t1Oficial.bloco + '; ocupa ' + textoVaga(seg, indice, total) + '.';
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
        turma: 1,
        turmaRotulo: 'T1 oficial',
        sexo: sexo[String(c.pedido)] === 'F' ? 'F' : (sexo[String(c.pedido)] === 'M' ? 'M' : null),
        ordemAlocacao: i + 1,
        justificativa: just
      };
    });

    var porModalidade = { AD: 0, NEG: 0, PCD: 0 };
    var mulheres = 0;
    alocados.forEach(function (a) {
      porModalidade[a.modalidade]++;
      if (a.sexo === 'F') mulheres++;
    });

    var segments = ORDEM_MODALIDADES.map(function (id) {
      var m = MODALIDADES[id];
      var total = planoOficial[id] || 0;
      var usadas = porModalidade[id] || 0;
      return {
        id: id, nome: m.nome, curto: m.curto, cor: m.cor,
        percentual: planoOficial.total ? (total / planoOficial.total * 100) : 0,
        vagas: total,
        vagasMulheres: 0,
        vagasGerais: total,
        preenchidas: usadas,
        mulheresPreenchidas: 0,
        vagasNaoPreenchidas: total - usadas
      };
    });

    var turma = {
      numero: 1,
      rotulo: 'T1 oficial',
      tamanho: alocados.length,
      candidatos: alocados.slice().sort(function (a, b) { return (a.classGeral - b.classGeral) || (a.ordem - b.ordem); }),
      resumo: resumoTurma(alocados)
    };

    return {
      versao: VERSAO,
      tipo: 'T1_OFICIAL',
      config: {
        cidade: opcoes.cidade || null,
        modo: 'T1',
        vagasTotais: planoOficial.total || alocados.length,
        quantidadeTurmas: 1,
        metodoTurmas: 'personalizada',
        tamanhosTurmas: [alocados.length]
      },
      plano: {
        vagasTotais: planoOficial.total || alocados.length,
        percentuais: {
          ampla: planoOficial.total ? planoOficial.AD / planoOficial.total * 100 : 0,
          negros: planoOficial.total ? planoOficial.NEG / planoOficial.total * 100 : 0,
          pcd: planoOficial.total ? planoOficial.PCD / planoOficial.total * 100 : 0,
          mulheres: 25
        },
        segments: segments,
        reservaMulheresTotal: 0,
        origemSegmentos: 'oficial',
        avisos: [
          'T1 oficial preservada integralmente. A composição por sexo não consta dos dados oficiais; a reserva de mulheres não é reavaliada nesta convocação.',
          'A modalidade efetiva de cada nome é a indicada na coluna "VAGA (modalidade)" da T1 oficial, não o bloco de publicação.'
        ]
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
        mulheres: mulheres,
        remanescentes: 0,
        vagasNaoPreenchidas: 0,
        reservaMulheresTotal: 0,
        porSegmento: segments.map(function (s) {
          return { id: s.id, nome: s.nome, vagas: s.vagas, mulheres: 0, gerais: s.vagas, preenchidas: s.preenchidas, mulheresPreenchidas: 0, naoPreenchidas: s.vagasNaoPreenchidas };
        }),
        porTurma: { 1: turma.resumo }
      },
      avisos: [
        'T1 oficial preservada integralmente. A composição por sexo não consta dos dados oficiais; a reserva de mulheres não é reavaliada nesta convocação.',
        'A modalidade efetiva de cada nome é a indicada na coluna "VAGA (modalidade)" da T1 oficial, não o bloco de publicação.'
      ]
    };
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
    var mulheres = 0;
    var totalVagas = 0;
    (cenario.convocacoes || []).forEach(function (c) {
      if (c.tipo === 'T1_OFICIAL') totalVagas += (c.alocados || []).length;
      else totalVagas += (c.plano && c.plano.vagasTotais) || (c.config && c.config.vagasTotais) || 0;
    });
    Object.keys(mapa).forEach(function (k) {
      var a = mapa[k];
      porModalidade[a.modalidade] = (porModalidade[a.modalidade] || 0) + 1;
      if (a.sexo === 'F') mulheres++;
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
      mulheres: mulheres,
      totalCandidatos: totalCandidatos,
      totalDesistentes: totalDesistentes,
      cadastroReserva: Math.max(0, totalCandidatos - totalDesistentes - totalConvocados),
      convocacoes: (cenario.convocacoes || []).length
    };
  }

  /**
   * Compara 2+ cenários. O primeiro é a referência; os demais são comparados a ele.
   */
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
            PCD: resumos[i].porModalidade.PCD - resumos[0].porModalidade.PCD,
            mulheres: resumos[i].mulheres - resumos[0].mulheres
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

  /**
   * Cria a estrutura de um cenário persistível.
   * `opcoes` = { id, nome, cidade, modo, config, marcacoesSexo, totalCandidatos, totalDesistentes }
   */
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
      marcacoesSexo: opcoes.marcacoesSexo ? copiar(opcoes.marcacoesSexo) : {},
      totalCandidatos: inteiro(opcoes.totalCandidatos, 0),
      totalDesistentes: inteiro(opcoes.totalDesistentes, 0),
      convocacoes: []
    };
  }

  /**
   * Guarda uma convocação no cenário em formato compacto.
   * As listas de não convocados e os vínculos turma->candidatos são reconstruídos
   * na leitura, para reduzir o tamanho no localStorage.
   */
  function adicionarConvocacao(cenario, resultado, meta) {
    if (!cenario || !resultado) throw new Error('Cenário ou resultado inválido.');
    cenario.convocacoes = cenario.convocacoes || [];
    meta = meta || {};
    var numero = meta.numero || (cenario.convocacoes.length + 1);
    var conv = {
      numero: numero,
      nome: meta.nome || (resultado.tipo === 'T1_OFICIAL' ? 'T1 oficial' : 'Convocação ' + numero),
      tipo: resultado.tipo || 'SIMULADA',
      criadoEm: meta.criadoEm || new Date().toISOString(),
      config: copiar(resultado.config || {}),
      plano: copiar(resultado.plano || {}),
      resumo: copiar(resultado.resumo || {}),
      alocados: copiar(resultado.alocados || []),
      turmas: (resultado.turmas || []).map(function (t) {
        return {
          numero: t.numero,
          rotulo: t.rotulo,
          tamanho: t.tamanho,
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
    cenario.convocacoes = (cenario.convocacoes || []).map(reidratarConvocacao);
    return cenario;
  }

  function removerUltimaConvocacao(cenario) {
    if (!cenario || !cenario.convocacoes || !cenario.convocacoes.length) return null;
    var removida = cenario.convocacoes.pop();
    cenario.atualizadoEm = new Date().toISOString();
    return removida;
  }

  function serializarCenario(cenario) {
    return JSON.stringify(cenario);
  }

  function desserializarCenario(json) {
    var obj = typeof json === 'string' ? JSON.parse(json) : json;
    if (!obj || !obj.id) throw new Error('Cenário inválido.');
    obj.convocacoes = obj.convocacoes || [];
    obj.marcacoesSexo = obj.marcacoesSexo || {};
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

  /**
   * Vagas oficiais ainda não ofertadas, por segmento.
   * A T1 oficial consome as vagas efetivamente publicadas (coluna VAGA);
   * as demais convocações consomem as vagas do próprio plano.
   */
  function vagasRestantes(vagasOficiais, convocacoes) {
    var usadas = { AD: 0, NEG: 0, PCD: 0 };
    (convocacoes || []).forEach(function (conv) {
      if (conv.tipo === 'T1_OFICIAL') {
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
      AD: Math.max(0, (vagasOficiais.AD || 0) - usadas.AD),
      NEG: Math.max(0, (vagasOficiais.NEG || 0) - usadas.NEG),
      PCD: Math.max(0, (vagasOficiais.PCD || 0) - usadas.PCD)
    };
    res.total = res.AD + res.NEG + res.PCD;
    return res;
  }

  return {
    VERSAO: VERSAO,
    MODALIDADES: MODALIDADES,
    ORDEM_MODALIDADES: ORDEM_MODALIDADES,
    ARREDONDAMENTOS: ARREDONDAMENTOS,
    BASES_MULHERES: BASES_MULHERES,
    CRITERIOS: CRITERIOS,
    METODOS_TURMAS: METODOS_TURMAS,
    numero: numero,
    inteiro: inteiro,
    distribuirProporcional: distribuirProporcional,
    distribuirSegmentos: distribuirSegmentos,
    distribuirComCap: distribuirComCap,
    validarPercentuais: validarPercentuais,
    normalizarConfig: normalizarConfig,
    validarConfig: validarConfig,
    calcularPlanoVagas: calcularPlanoVagas,
    ordenarCandidatos: ordenarCandidatos,
    alocar: alocar,
    dividirTurmas: dividirTurmas,
    executarConvocacao: executarConvocacao,
    criarConvocacaoT1: criarConvocacaoT1,
    agregarAlocados: agregarAlocados,
    resumoCenario: resumoCenario,
    compararCenarios: compararCenarios,
    hashString: hashString,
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
