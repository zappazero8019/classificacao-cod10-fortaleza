/*
 * Simulador SEAS — leitor dos dados oficiais já publicados no index.html.
 *
 * O leitor é estritamente somente-leitura: ele recebe o HTML (ou os painéis do
 * documento) e devolve estruturas JavaScript. Nenhuma tabela oficial é alterada.
 *
 * Funciona no navegador (window.SimuladorSEAS.DadosOficiais) e no Node
 * (require('./dados-oficiais.js')), sem dependências externas.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    root.SimuladorSEAS = root.SimuladorSEAS || {};
    root.SimuladorSEAS.DadosOficiais = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ENTIDADES = {
    nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
    mdash: '—', ndash: '–', middot: '·', hellip: '…',
    ordm: 'º', ord: 'ª', deg: '°', sup2: '²', sup3: '³',
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
    aacute_: 'á', agrave: 'à', ecirc: 'ê', ocirc: 'ô', acirc: 'â',
    atilde: 'ã', otilde: 'õ', ccedil: 'ç', uuml: 'ü',
    Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
    Acirc: 'Â', Ecirc: 'Ê', Ocirc: 'Ô', Atilde: 'Ã', Otilde: 'Õ', Ccedil: 'Ç',
    lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
    times: '×', divide: '÷', frac12: '½', frac14: '¼', frac34: '¾',
    plusmn: '±', micro: 'µ', para: '¶', sect: '§', copy: '©', reg: '®'
  };

  function decodificar(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(parseInt(n, 10)); })
      .replace(/&([a-z][a-z0-9]*);/gi, function (m, nome) {
        return Object.prototype.hasOwnProperty.call(ENTIDADES, nome) ? ENTIDADES[nome] : m;
      });
  }

  function limparHtml(html) {
    return decodificar(String(html || '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function inteiro(valor) {
    var m = String(valor == null ? '' : valor).match(/-?\d+/);
    return m ? parseInt(m[0], 10) : null;
  }

  function numeroNota(valor) {
    var n = parseFloat(String(valor == null ? '' : valor).replace(/\./g, '').replace(',', '.'));
    if (!isFinite(n)) n = parseFloat(String(valor == null ? '' : valor).replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function extrairTabelas(html) {
    var tabelas = [];
    var re = /<table\b([^>]*)>([\s\S]*?)<\/table>/gi;
    var m;
    while ((m = re.exec(html))) {
      var attrs = m[1] || '';
      var nomeM = attrs.match(/data-nome\s*=\s*"([^"]*)"/i) || attrs.match(/data-nome\s*=\s*'([^']*)'/i);
      tabelas.push({
        nome: nomeM ? decodificar(nomeM[1]).replace(/\s+/g, ' ').trim() : '',
        attrs: attrs,
        html: m[2] || ''
      });
    }
    return tabelas;
  }

  function extrairLinhas(htmlTabela) {
    var linhas = [];
    var reTr = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    var m;
    while ((m = reTr.exec(htmlTabela))) {
      var celulas = [];
      var reCel = /<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      var c;
      while ((c = reCel.exec(m[1]))) {
        celulas.push({
          tag: c[1].toLowerCase(),
          texto: limparHtml(c[2])
        });
      }
      if (celulas.length) linhas.push(celulas);
    }
    return linhas;
  }

  function somenteDados(linhas) {
    return linhas.filter(function (l) {
      return l.length && l.every(function (c) { return c.tag === 'td'; });
    }).map(function (l) {
      return l.map(function (c) { return c.texto; });
    });
  }

  function encontrarTabela(tabelas, teste) {
    for (var i = 0; i < tabelas.length; i++) if (teste(tabelas[i].nome)) return tabelas[i];
    return null;
  }

  function normalizarModalidade(texto) {
    var t = String(texto || '').toUpperCase();
    if (/PCD/.test(t)) return 'PCD';
    if (/NEGRO/.test(t)) return 'NEG';
    return 'AD';
  }

  function analisarVaga(texto) {
    var t = String(texto || '');
    var seg = normalizarModalidade(t);
    var posM = t.match(/(\d+)\s*\/\s*(\d+)/);
    return {
      segmento: seg,
      indice: posM ? parseInt(posM[1], 10) : null,
      total: posM ? parseInt(posM[2], 10) : null,
      texto: t.replace(/\s+/g, ' ').trim()
    };
  }

  var NOMES_CIDADES = {
    fortaleza: 'Fortaleza',
    juazeiro: 'Juazeiro do Norte',
    sobral: 'Sobral'
  };

  var VAGAS_PADRAO = {
    fortaleza: { AD: 510, NEG: 136, PCD: 34 },
    juazeiro: { AD: 107, NEG: 28, PCD: 7 },
    sobral: { AD: 107, NEG: 28, PCD: 7 }
  };

  function extrairVagasDoTexto(texto, cidade) {
    var t = String(texto || '');
    var m = t.match(/(\d[\d\.]*)\s*AMPLA\s*\/\s*(\d[\d\.]*)\s*NEGRO\s*\/\s*(\d[\d\.]*)\s*PcD/i);
    if (m) {
      return {
        AD: parseInt(m[1].replace(/\./g, ''), 10),
        NEG: parseInt(m[2].replace(/\./g, ''), 10),
        PCD: parseInt(m[3].replace(/\./g, ''), 10),
        origem: 'texto oficial'
      };
    }
    var padrao = VAGAS_PADRAO[cidade] || { AD: 0, NEG: 0, PCD: 0 };
    return { AD: padrao.AD, NEG: padrao.NEG, PCD: padrao.PCD, origem: 'padrão do projeto' };
  }

  function extrairCidade(id, htmlPainel) {
    var tabelas = extrairTabelas(htmlPainel);
    var tGeral = encontrarTabela(tabelas, function (n) { return /classifica[çc][ãa]o geral/i.test(n); });
    var tT1 = encontrarTabela(tabelas, function (n) { return /turma 1 oficial/i.test(n); });
    var tCR = encontrarTabela(tabelas, function (n) { return /cadastro de reserva/i.test(n); });

    if (!tGeral) throw new Error('Tabela de classificação geral não encontrada para ' + id + '.');

    var linhasGeral = somenteDados(extrairLinhas(tGeral.html));
    var candidatos = [];
    var porPedido = {};

    linhasGeral.forEach(function (r, i) {
      if (r.length < 11) return;
      var pedido = String(r[2]).trim();
      if (!pedido) return;
      var segmento = r[6] || '';
      var c = {
        cidade: id,
        ordem: inteiro(r[0]) != null ? inteiro(r[0]) : (i + 1),
        classGeral: inteiro(r[1]),
        pedido: pedido,
        nome: r[3],
        nota: numeroNota(r[4]),
        modalidadeOficial: r[5],
        segmento: segmento,
        eNegro: /negro/i.test(segmento),
        ePcD: /pcd/i.test(segmento),
        posModalidadeOficial: r[7],
        t1Publicado: /sim/i.test(r[8] || ''),
        t2Publicado: /sim/i.test(r[9] || ''),
        status: r[10],
        desistente: /desistente/i.test(r[10] || ''),
        t1Oficial: null
      };
      candidatos.push(c);
      porPedido[pedido] = c;
    });

    var t1Linhas = tT1 ? somenteDados(extrairLinhas(tT1.html)) : [];
    var t1 = [];
    t1Linhas.forEach(function (r) {
      if (r.length < 11) return;
      var pedido = String(r[3]).trim();
      var vaga = analisarVaga(r[8]);
      var item = {
        ordem: inteiro(r[0]),
        bloco: String(r[1] || '').toUpperCase(),
        classNoBloco: inteiro(r[2]),
        pedido: pedido,
        nome: r[4],
        nota: numeroNota(r[5]),
        classGeral: inteiro(r[6]),
        segmento: r[7],
        vaga: vaga.segmento,
        vagaTexto: vaga.texto,
        posModalidade: r[9],
        vagaIndice: vaga.indice,
        vagaTotal: vaga.total,
        status: r[10]
      };
      t1.push(item);
      if (porPedido[pedido]) porPedido[pedido].t1Oficial = item;
    });

    t1.sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); });

    var crLinhas = tCR ? somenteDados(extrairLinhas(tCR.html)) : [];
    var cr = crLinhas.filter(function (r) { return r.length >= 9; }).map(function (r) {
      return {
        ordemCR: r[0],
        classGeral: inteiro(r[1]),
        pedido: String(r[2]).trim(),
        nome: r[3],
        nota: numeroNota(r[4]),
        modalidadeVaga: r[5],
        segmento: r[6],
        posModalidade: r[7],
        status: r[8]
      };
    });

    var sub = htmlPainel.match(/<div class="sub">([\s\S]*?)<\/div>/i);
    var textoSub = sub ? limparHtml(sub[1]) : '';
    var vagas = extrairVagasDoTexto(textoSub, id);
    var totalVagas = vagas.AD + vagas.NEG + vagas.PCD;

    var porBloco = { AD: 0, NEG: 0, PCD: 0 };
    var porVaga = { AD: 0, NEG: 0, PCD: 0 };
    var divergenciasBloco = [];
    t1.forEach(function (item) {
      porBloco[item.bloco === 'NEGRO' ? 'NEG' : item.bloco === 'PCD' ? 'PCD' : 'AD']++;
      porVaga[item.vaga]++;
      var blocoNorm = item.bloco === 'NEGRO' ? 'NEG' : item.bloco === 'PCD' ? 'PCD' : 'AD';
      if (blocoNorm !== item.vaga) {
        divergenciasBloco.push({
          pedido: item.pedido,
          nome: item.nome,
          bloco: item.bloco,
          vaga: item.vaga,
          vagaTexto: item.vagaTexto,
          classGeral: item.classGeral
        });
      }
    });

    var desistentes = candidatos.filter(function (c) { return c.desistente; });
    var pedidos = {};
    var duplicados = [];
    candidatos.forEach(function (c) {
      if (pedidos[c.pedido]) duplicados.push(c.pedido);
      pedidos[c.pedido] = true;
    });
    var t1SemGeral = t1.filter(function (x) { return !porPedido[x.pedido]; }).map(function (x) { return x.pedido; });
    var semT1Detalhe = candidatos.filter(function (c) { return c.t1Publicado && !c.t1Oficial; }).map(function (c) { return c.pedido; });
    var totalT2 = candidatos.filter(function (c) { return c.t2Publicado; }).length;
    var crEsperado = candidatos.length - desistentes.length - t1.length - totalT2;

    var integridade = {
      totalCandidatos: candidatos.length,
      totalT1: t1.length,
      totalT2: totalT2,
      totalDesistentes: desistentes.length,
      totalCR: cr.length,
      crEsperado: crEsperado,
      totalVagas: totalVagas,
      somaVagas: vagas.AD + vagas.NEG + vagas.PCD,
      pedidosDuplicados: duplicados,
      t1SemClassificacaoGeral: t1SemGeral,
      t1SemDetalhe: semT1Detalhe,
      t1PorBlocoPublicado: porBloco,
      t1PorVagaEfetiva: porVaga,
      divergenciasBlocoVaga: divergenciasBloco,
      ok: duplicados.length === 0 && t1SemGeral.length === 0 && semT1Detalhe.length === 0 &&
        cr.length === crEsperado && totalVagas > 0 &&
        (porVaga.AD + porVaga.NEG + porVaga.PCD) === t1.length
    };

    return {
      id: id,
      nome: NOMES_CIDADES[id] || id,
      totalCandidatos: candidatos.length,
      totalVagas: totalVagas,
      vagas: { AD: vagas.AD, NEG: vagas.NEG, PCD: vagas.PCD },
      vagasOrigem: vagas.origem,
      candidatos: candidatos,
      porPedido: porPedido,
      t1: t1,
      cr: cr,
      desistentes: desistentes,
      integridade: integridade,
      textoResumo: textoSub
    };
  }

  function extrair(html) {
    var fonte = String(html || '');
    var dados = {};
    var re = /<div class="painel" id="painel-([^"]+)"([^>]*)>/gi;
    var marcas = [];
    var m;
    while ((m = re.exec(fonte))) marcas.push({ id: m[1], inicio: m.index });
    marcas.forEach(function (marca, i) {
      // Apenas cidades oficiais possuem tabela de classificação; ignora painéis auxiliares
      if (!/^(fortaleza|juazeiro|sobral)$/.test(marca.id)) return;
      var fim = i + 1 < marcas.length ? marcas[i + 1].inicio : fonte.length;
      dados[marca.id] = extrairCidade(marca.id, fonte.slice(marca.inicio, fim));
    });
    return dados;
  }

  function extrairDoDocumento(doc) {
    var paineis = doc.querySelectorAll('.painel');
    var html = '';
    for (var i = 0; i < paineis.length; i++) html += paineis[i].outerHTML + '\n';
    return extrair(html);
  }

  return {
    decodificar: decodificar,
    limparHtml: limparHtml,
    extrairTabelas: extrairTabelas,
    extrairLinhas: extrairLinhas,
    extrairCidade: extrairCidade,
    extrair: extrair,
    extrairDoDocumento: extrairDoDocumento,
    NOMES_CIDADES: NOMES_CIDADES,
    VAGAS_PADRAO: VAGAS_PADRAO
  };
});
