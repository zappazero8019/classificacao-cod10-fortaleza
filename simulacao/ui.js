/*
 * Simulador SEAS — interface da aba Simulação.
 *
 * Toda a interação acontece dentro de #painel-simulacao. As tabelas oficiais
 * (.painel) são apenas lidas pelo módulo dados-oficiais.js e nunca alteradas.
 */
(function () {
  'use strict';

  var D = window.SimuladorSEAS && window.SimuladorSEAS.DadosOficiais;
  var E = window.SimuladorSEAS && window.SimuladorSEAS.Engine;
  if (!D || !E) return;

  var CHAVE_CENARIOS = 'SEAS_SIM_CENARIOS_V1';
  var CHAVE_ATIVO = 'SEAS_SIM_ATIVO_V1';

  var App = {
    dados: null,
    cenario: null,
    cenarios: [],
    aba: 'config',
    convSelecionada: 'acumulado',
    comparacao: null,
    comparar: [],
    auditoriaBusca: '',
    marcasBusca: '',
    mensagem: null,
    timerSalvar: null,
    timerToast: null,
    inicializado: false
  };

  var MODOS = {
    A: 'Modo A — preserva a T1 oficial como primeira convocação',
    B: 'Modo B — simula desde o início pela classificação geral'
  };
  var METODOS = {
    proporcional: 'Proporcional (equilibra modalidades)',
    igualitaria: 'Igualitária (blocos sequenciais)',
    personalizada: 'Personalizada (tamanhos informados)'
  };
  var ARREDONDAMENTOS = {
    comercial: 'Comercial — item 72.1 (0,5 sobe)',
    baixo: 'Para baixo',
    cima: 'Para cima',
    maiorResto: 'Maior resto (Hamilton)'
  };
  var BASES = {
    segmento: '25% dentro de cada segmento (item 12)',
    total: '25% do total, rateado entre segmentos (item 5)'
  };
  var CRITERIOS = {
    oficial: 'Ordem oficial da classificação geral',
    simulacao_nota_pedido: 'Simulação: nota decrescente e pedido',
    simulacao_nota_nome: 'Simulação: nota decrescente e nome'
  };
  var PRIORIDADES = {
    NEG: 'Negro antes de PcD',
    PCD: 'PcD antes de Negro'
  };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(n) {
    var v = Number(n);
    if (!isFinite(v)) return '—';
    return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function pct(n) {
    var v = Number(n);
    if (!isFinite(v)) return '—';
    return v.toFixed(2).replace('.', ',') + '%';
  }

  function norm(s) {
    var t = String(s == null ? '' : s);
    if (t.normalize) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return t.toUpperCase();
  }

  function agora() { return new Date().toISOString(); }

  function alerta(tipo, titulo, itens) {
    var cls = tipo === 'erro' ? 'erro' : tipo === 'ok' ? 'ok' : tipo === 'info' ? 'info' : 'aviso';
    var corpo;
    if (Array.isArray(itens)) {
      corpo = '<ul>' + itens.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    } else {
      corpo = '<div>' + esc(itens || '') + '</div>';
    }
    return '<div class="sim-alerta ' + cls + '"><b>' + esc(titulo) + '</b>' + corpo + '</div>';
  }

  function kpi(rotulo, valor, obs, pequeno) {
    return '<div class="sim-kpi"><div class="rot">' + esc(rotulo) + '</div>' +
      '<div class="val' + (pequeno ? ' pequeno' : '') + '">' + esc(valor) + '</div>' +
      (obs ? '<div class="obs">' + esc(obs) + '</div>' : '') + '</div>';
  }

  function badgeModalidade(seg) {
    var cls = seg === 'AD' ? 'ad' : seg === 'NEG' ? 'neg' : seg === 'PCD' ? 'pcd' : 'geral';
    var nome = seg === 'AD' ? 'Ampla' : seg === 'NEG' ? 'Negros' : seg === 'PCD' ? 'PcD' : seg;
    return '<span class="sim-badge ' + cls + '">' + esc(nome) + '</span>';
  }

  function badgeSub(sub) {
    var cls = sub === 'MULHER' ? 'mulher' : sub === 'REMANESCENTE' ? 'rem' : sub === 'OFICIAL' ? 'oficial' : 'geral';
    var nome = sub === 'MULHER' ? 'Mulher' : sub === 'REMANESCENTE' ? 'Remanescente' : sub === 'OFICIAL' ? 'Oficial' : 'Geral';
    return '<span class="sim-badge ' + cls + '">' + esc(nome) + '</span>';
  }

  function campoNumero(rotulo, campo, valor, opts) {
    opts = opts || {};
    return '<div class="sim-campo"><label>' + esc(rotulo) + '</label>' +
      '<input type="number" data-campo="' + esc(campo) + '" value="' + esc(valor) + '"' +
      (opts.min != null ? ' min="' + opts.min + '"' : '') +
      (opts.max != null ? ' max="' + opts.max + '"' : '') +
      (opts.step != null ? ' step="' + opts.step + '"' : '') + '>' +
      (opts.dica ? '<div class="dica">' + esc(opts.dica) + '</div>' : '') + '</div>';
  }

  function campoTexto(rotulo, campo, valor, opts) {
    opts = opts || {};
    return '<div class="sim-campo"><label>' + esc(rotulo) + '</label>' +
      '<input type="' + (opts.tipo || 'text') + '" data-campo="' + esc(campo) + '" value="' + esc(valor) + '"' +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') + '>' +
      (opts.dica ? '<div class="dica">' + esc(opts.dica) + '</div>' : '') + '</div>';
  }

  function campoSelect(rotulo, campo, valor, opcoes) {
    var html = '<div class="sim-campo"><label>' + esc(rotulo) + '</label>' +
      '<select data-campo="' + esc(campo) + '">';
    Object.keys(opcoes).forEach(function (k) {
      html += '<option value="' + esc(k) + '"' + (String(valor) === String(k) ? ' selected' : '') + '>' +
        esc(opcoes[k]) + '</option>';
    });
    return html + '</select></div>';
  }

  function garantirDados() {
    if (!App.dados) {
      App.dados = D.extrairDoDocumento(document);
    }
    return App.dados;
  }

  function cidadeAtual() {
    return garantirDados()[App.cenario.cidade];
  }

  function configPadrao(d, modo) {
    return {
      cidade: d.id,
      modo: modo || 'B',
      vagasTotais: d.totalVagas,
      percentuais: { ampla: 75, negros: 20, pcd: 5, mulheres: 25 },
      arredondamento: 'comercial',
      baseReservaMulheres: 'segmento',
      prioridadeDupla: 'NEG',
      criterioClassificacao: 'oficial',
      quantidadeTurmas: 4,
      metodoTurmas: 'proporcional',
      equilibrarModalidades: true,
      excluirDesistentes: true,
      vagasPorSegmento: null,
      tamanhosTurmas: null,
      pesosTurmas: null,
      observacao: ''
    };
  }

  function criarNovoCenario(cidade, modo, nome) {
    var d = garantirDados()[cidade];
    return E.novoCenario({
      nome: nome || ('Cenário ' + (App.cenarios.length + 1)),
      cidade: cidade,
      modo: modo || 'B',
      config: configPadrao(d, modo),
      totalCandidatos: d.totalCandidatos,
      totalDesistentes: d.desistentes.length
    });
  }

  function carregarPersistidos() {
    App.cenarios = [];
    App.cenario = null;
    try {
      var bruto = window.localStorage.getItem(CHAVE_CENARIOS);
      var arr = bruto ? JSON.parse(bruto) : [];
      if (Array.isArray(arr)) {
        App.cenarios = arr.map(function (x) {
          try { return E.desserializarCenario(x); } catch (e) { return null; }
        }).filter(Boolean);
      }
      var ativo = window.localStorage.getItem(CHAVE_ATIVO);
      var achado = App.cenarios.filter(function (c) { return c.id === ativo; })[0];
      if (achado) App.cenario = E.reidratarCenario(JSON.parse(JSON.stringify(achado)));
    } catch (e) {
      App.cenarios = [];
      App.cenario = null;
    }
    if (!App.cenario) {
      App.cenario = criarNovoCenario('fortaleza', 'B', 'Cenário 1');
      persistirAtivo(true);
    }
  }

  function compactarParaSalvar(cenario) {
    var copia = JSON.parse(JSON.stringify(cenario));
    (copia.convocacoes || []).forEach(function (conv) {
      (conv.turmas || []).forEach(function (t) { delete t.candidatos; });
    });
    return copia;
  }

  function persistirAtivo(silencioso) {
    if (!App.cenario) return;
    App.cenario.atualizadoEm = agora();
    var copia = compactarParaSalvar(App.cenario);
    var achou = -1;
    for (var i = 0; i < App.cenarios.length; i++) {
      if (App.cenarios[i].id === copia.id) { achou = i; break; }
    }
    if (achou >= 0) App.cenarios[achou] = copia;
    else App.cenarios.push(copia);
    try {
      window.localStorage.setItem(CHAVE_CENARIOS, JSON.stringify(App.cenarios));
      window.localStorage.setItem(CHAVE_ATIVO, copia.id);
    } catch (e) {
      if (!silencioso) {
        toast('Não foi possível salvar no navegador (limite de armazenamento). O cenário continua na memória desta aba.', 'erro');
      }
    }
  }

  function sincronizarSexoT1() {
    var c = App.cenario;
    if (!c) return;
    var marc = c.marcacoesSexo || {};
    (c.convocacoes || []).forEach(function (conv) {
      if (conv.tipo !== 'T1_OFICIAL') return;
      (conv.alocados || []).forEach(function (a) {
        a.sexo = marc[String(a.pedido)] === 'F' ? 'F' : (marc[String(a.pedido)] === 'M' ? 'M' : null);
      });
      if (conv.resumo) {
        conv.resumo.mulheres = (conv.alocados || []).filter(function (a) { return a.sexo === 'F'; }).length;
      }
      (conv.turmas || []).forEach(function (t) {
        if (!t.resumo) return;
        t.resumo.mulheres = (t.candidatos || []).filter(function (a) { return a.sexo === 'F'; }).length;
      });
    });
  }

  function marcarAlterado() {
    if (App.timerSalvar) clearTimeout(App.timerSalvar);
    App.timerSalvar = setTimeout(function () { persistirAtivo(true); }, 500);
  }

  function toast(texto, tipo) {
    App.mensagem = { texto: texto, tipo: tipo || 'info', quando: agora() };
    renderStatus();
    var t = document.getElementById('sim-toast');
    if (!t) return;
    t.className = 'sim-toast on ' + (tipo || '');
    t.textContent = texto;
    if (App.timerToast) clearTimeout(App.timerToast);
    App.timerToast = setTimeout(function () { t.classList.remove('on'); }, 5500);
  }

  function renderStatus() {
    var box = document.getElementById('sim-status');
    if (!box || !App.cenario) return;
    var d = cidadeAtual();
    var msg = App.mensagem
      ? '<div class="sim-alerta ' + (App.mensagem.tipo === 'erro' ? 'erro' : App.mensagem.tipo === 'ok' ? 'ok' : 'info') + '" style="margin:0">' +
        esc(App.mensagem.texto) + '</div>'
      : '';
    box.innerHTML = '<div class="sim-inline" style="justify-content:space-between;align-items:flex-start">' +
      '<div><span class="sim-badge ' + (App.cenario.modo === 'A' ? 'oficial' : 'ok') + '">' + esc(MODOS[App.cenario.modo].split(' — ')[0]) + '</span> ' +
      '<b>' + esc(App.cenario.nome) + '</b> <span class="sim-mini">· ' + esc(d.nome) +
      ' · ' + App.cenario.convocacoes.length + ' convocação(ões) · ' + fmt(d.totalCandidatos) + ' candidatos</span></div>' +
      '<div class="sim-mini">' + esc(App.cenario.atualizadoEm ? 'salvo localmente' : '') + '</div></div>' + msg;
  }

  function shellHTML() {
    var c = App.cenario;
    var d = cidadeAtual();
    var cidades = Object.keys(garantirDados()).map(function (id) {
      var dd = garantirDados()[id];
      return '<option value="' + esc(id) + '"' + (id === c.cidade ? ' selected' : '') + '>' + esc(dd.nome) + '</option>';
    }).join('');
    return '<div class="sim-top">' +
      '<div class="sim-titulo"><h2>Simulação de classificações e convocações</h2>' +
      '<div class="sim-sub">Cenários independentes sobre a classificação oficial de ' + esc(d.nome) +
      '. As tabelas oficiais não são alteradas. Cada convocação usa apenas quem ainda não foi convocado.</div></div>' +
      '<div class="sim-acoes">' +
      '<label class="sim-mini">Cidade <select id="sim-cidade" style="font:inherit;padding:5px 7px;border:1px solid #b9c8d8;border-radius:4px">' + cidades + '</select></label>' +
      '<input type="text" id="sim-nome" value="' + esc(c.nome) + '" aria-label="Nome do cenário" title="Nome do cenário">' +
      '<button type="button" class="sim-btn" data-acao="salvar">Salvar</button>' +
      '<button type="button" class="sim-btn" data-acao="novo">Novo</button>' +
      '<button type="button" class="sim-btn" data-acao="duplicar">Duplicar</button>' +
      '<button type="button" class="sim-btn perigo" data-acao="excluir">Excluir</button>' +
      '</div></div>' +
      '<div class="sim-nav">' +
      navBtn('config', 'Configuração') + navBtn('convocacao', 'Convocações') +
      navBtn('resultados', 'Resultados') + navBtn('cenarios', 'Cenários') +
      navBtn('auditoria', 'Auditoria') +
      '</div>' +
      '<div id="sim-status"></div>' +
      '<section class="sim-secao" data-secao="config">' + renderConfigSecao() + '</section>' +
      '<section class="sim-secao" data-secao="convocacao">' + renderConvocacaoSecao() + '</section>' +
      '<section class="sim-secao" data-secao="resultados">' + renderResultadosSecao() + '</section>' +
      '<section class="sim-secao" data-secao="cenarios">' + renderCenariosSecao() + '</section>' +
      '<section class="sim-secao" data-secao="auditoria">' + renderAuditoriaSecao() + '</section>' +
      '<div class="sim-toast" id="sim-toast"></div>';
  }

  function navBtn(aba, rotulo) {
    return '<button type="button" data-aba="' + esc(aba) + '"' +
      (App.aba === aba ? ' class="ativo"' : '') + '>' + esc(rotulo) + '</button>';
  }

  function render() {
    var panel = document.getElementById('painel-simulacao');
    if (!panel || !App.cenario) return;
    panel.innerHTML = shellHTML();
    aplicarAba();
    atualizarPreviewConfig();
    renderMarcacoesLista();
    renderStatus();
  }

  function aplicarAba() {
    var panel = document.getElementById('painel-simulacao');
    if (!panel) return;
    panel.querySelectorAll('.sim-nav [data-aba]').forEach(function (b) {
      b.classList.toggle('ativo', b.getAttribute('data-aba') === App.aba);
    });
    panel.querySelectorAll('.sim-secao').forEach(function (s) {
      s.classList.toggle('ativo', s.getAttribute('data-secao') === App.aba);
    });
    if (App.aba === 'cenarios') persistirAtivo(true);
  }

  function renderConfigSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    var v = c.config;
    var p = v.percentuais;
    var usaSeg = !!v.vagasPorSegmento;
    var seg = v.vagasPorSegmento || { AD: 0, NEG: 0, PCD: 0 };
    var rest = c.modo === 'A' && c.convocacoes.length ? E.vagasRestantes(d.vagas, c.convocacoes) : null;
    var sugestao = '';
    if (rest && rest.total > 0) {
      sugestao = '<div class="sim-alerta info"><b>Vagas oficiais restantes após as convocações já criadas:</b> ' +
        'Ampla ' + fmt(rest.AD) + ' · Negros ' + fmt(rest.NEG) + ' · PcD ' + fmt(rest.PCD) +
        ' · total ' + fmt(rest.total) + '. ' +
        '<button type="button" class="sim-btn pequeno" data-acao="usar-restantes">Usar essas vagas</button></div>';
    }

    return '<div class="sim-card destaque">' +
      '<h3>1. Modo do cenário</h3>' +
      '<p><b>Modo A</b> mantém a T1 oficial exatamente como publicada e simula as convocações seguintes com quem ainda não foi convocado. ' +
      '<b>Modo B</b> ignora a divisão T1/T2 e simula a alocação desde o início, usando a ordem oficial da classificação geral.</p>' +
      '<div class="sim-grid">' +
      '<label class="sim-check"><input type="radio" name="sim-modo" data-campo="modo" value="A"' + (c.modo === 'A' ? ' checked' : '') + '>' +
      '<span><b>Modo A</b><br><span class="sim-mini">T1 oficial preservada; próximas convocações usam as vagas restantes.</span></span></label>' +
      '<label class="sim-check"><input type="radio" name="sim-modo" data-campo="modo" value="B"' + (c.modo === 'B' ? ' checked' : '') + '>' +
      '<span><b>Modo B</b><br><span class="sim-mini">Simula desde o início, inclusive a primeira convocação.</span></span></label>' +
      '</div></div>' +

      '<div class="sim-card">' +
      '<h3>2. Vagas, segmentos e arredondamento</h3>' +
      '<div class="sim-grid">' +
      campoNumero('Vagas totais desta convocação', 'vagasTotais', v.vagasTotais, { min: 1, dica: 'No Modo A, após a T1, o padrão são as vagas oficiais restantes.' }) +
      campoNumero('Quantidade de turmas', 'quantidadeTurmas', v.quantidadeTurmas, { min: 1, max: 99 }) +
      campoSelect('Distribuição das turmas', 'metodoTurmas', v.metodoTurmas, METODOS) +
      campoSelect('Arredondamento', 'arredondamento', v.arredondamento, ARREDONDAMENTOS) +
      '</div>' +
      '<div class="sim-grid" style="margin-top:10px">' +
      campoNumero('Ampla (%)', 'percentuais.ampla', p.ampla, { min: 0, max: 100, step: 0.01 }) +
      campoNumero('Negros (%)', 'percentuais.negros', p.negros, { min: 0, max: 100, step: 0.01 }) +
      campoNumero('PcD (%)', 'percentuais.pcd', p.pcd, { min: 0, max: 100, step: 0.01 }) +
      campoNumero('Mulheres (%)', 'percentuais.mulheres', p.mulheres, { min: 0, max: 100, step: 0.01, dica: 'Aplicado dentro de cada segmento (item 12) ou sobre o total (item 5).' }) +
      '</div>' +
      '<div class="sim-grid" style="margin-top:10px">' +
      campoSelect('Base da reserva de mulheres', 'baseReservaMulheres', v.baseReservaMulheres, BASES) +
      campoSelect('Prioridade em dupla elegibilidade', 'prioridadeDupla', v.prioridadeDupla, PRIORIDADES) +
      campoSelect('Critério de classificação', 'criterioClassificacao', v.criterioClassificacao, CRITERIOS) +
      '</div>' +
      '<div class="sim-grid" style="margin-top:10px">' +
      '<label class="sim-check"><input type="checkbox" data-campo="excluirDesistentes"' + (v.excluirDesistentes ? ' checked' : '') + '> Excluir desistentes do pool de convocação</label>' +
      '<label class="sim-check"><input type="checkbox" data-campo="equilibrarModalidades"' + (v.equilibrarModalidades ? ' checked' : '') + '> Equilibrar modalidades entre as turmas</label>' +
      '<label class="sim-check"><input type="checkbox" data-campo="usarVagasPorSegmento"' + (usaSeg ? ' checked' : '') + '> Definir vagas por segmento manualmente</label>' +
      '</div>' +
      '<div class="sim-grid" id="sim-seg-campos"' + (usaSeg ? '' : ' hidden') + '>' +
      campoNumero('Vagas ampla', 'vagasPorSegmento.AD', seg.AD, { min: 0 }) +
      campoNumero('Vagas negros', 'vagasPorSegmento.NEG', seg.NEG, { min: 0 }) +
      campoNumero('Vagas PcD', 'vagasPorSegmento.PCD', seg.PCD, { min: 0 }) +
      '</div>' +
      '<div class="sim-grid" id="sim-tamanhos-campos"' + (v.metodoTurmas === 'personalizada' ? '' : ' hidden') + '>' +
      campoTexto('Tamanhos das turmas', 'tamanhosTurmas', (v.tamanhosTurmas || []).join(', '), { placeholder: 'ex.: 100, 100, 100', dica: 'Separe por vírgula. Se a soma diferir do total, os tamanhos são ajustados proporcionalmente.' }) +
      '</div>' +
      '<div class="sim-grid" id="sim-pesos-campos"' + (v.metodoTurmas === 'proporcional' ? '' : ' hidden') + '>' +
      campoTexto('Pesos das turmas (opcional)', 'pesosTurmas', (v.pesosTurmas || []).join(', '), { placeholder: 'ex.: 1, 1, 2', dica: 'Sem pesos, as turmas têm tamanhos iguais e composição equilibrada.' }) +
      '</div>' +
      '<div class="sim-campo" style="margin-top:10px"><label>Observação do cenário</label>' +
      '<textarea data-campo="observacao" placeholder="Anotações livres deste cenário">' + esc(v.observacao || '') + '</textarea></div>' +
      sugestao +
      '<div id="sim-preview" style="margin-top:10px"></div>' +
      '</div>' +

      '<div class="sim-card">' +
      '<h3>3. Reserva de mulheres — marcação manual</h3>' +
      alerta('aviso', 'Limitação dos dados oficiais', [
        'As tabelas oficiais do projeto não informam sexo/gênero. Sem marcação, as vagas reservadas a mulheres não podem ser preenchidas e revertem ao pool do próprio segmento.',
        'A marcação é feita apenas neste cenário e não altera os dados oficiais.',
        'A reserva de mulheres é uma subcota dentro de cada segmento (ampla, negros e PcD), não uma quarta modalidade.'
      ]) +
      '<div class="sim-grid">' +
      '<div class="sim-campo"><label>Buscar candidato(a)</label>' +
      '<input type="search" id="sim-marcas-busca" value="' + esc(App.marcasBusca) + '" placeholder="nome, pedido ou classificação">' +
      '<div class="dica">A lista mostra até 60 resultados. Use os botões F/M para marcar.</div></div>' +
      '<div class="sim-campo"><label>Lançar em lote (pedidos marcados como mulher)</label>' +
      '<textarea id="sim-marcas-lote" placeholder="ex.: 15236, 11440, 331"></textarea>' +
      '<div class="sim-inline"><button type="button" class="sim-btn" data-acao="aplicar-lote">Aplicar lote</button>' +
      '<button type="button" class="sim-btn" data-acao="marcar-busca-f">Marcar busca como F</button>' +
      '<button type="button" class="sim-btn" data-acao="marcar-busca-m">Marcar busca como M</button>' +
      '<button type="button" class="sim-btn perigo" data-acao="limpar-marcas">Limpar marcações</button></div></div>' +
      '</div>' +
      '<div id="sim-marcacoes-resumo" style="margin:8px 0"></div>' +
      '<div id="sim-marcacoes-lista"></div>' +
      '</div>';
  }

  function renderMarcacoesLista() {
    var lista = document.getElementById('sim-marcacoes-lista');
    var resumo = document.getElementById('sim-marcacoes-resumo');
    if (!lista || !resumo || !App.cenario) return;
    var d = cidadeAtual();
    var marcados = App.cenario.marcacoesSexo || {};
    var fem = 0, masc = 0;
    Object.keys(marcados).forEach(function (p) {
      if (marcados[p] === 'F') fem++;
      else if (marcados[p] === 'M') masc++;
    });
    resumo.innerHTML = '<span class="sim-tag">Marcadas como mulher: ' + fmt(fem) + '</span>' +
      '<span class="sim-tag">Marcados como homem: ' + fmt(masc) + '</span>' +
      '<span class="sim-tag">Sem marcação: ' + fmt(d.totalCandidatos - fem - masc) + '</span>';

    var termo = App.marcasBusca;
    var t = norm(termo);
    var candidatos = d.candidatos.filter(function (c) {
      if (!t) return true;
      return norm(c.nome).indexOf(t) >= 0 || c.pedido.indexOf(termo) >= 0 || String(c.classGeral) === termo;
    }).slice(0, 60);

    var html = '<div class="sim-lista">';
    if (!candidatos.length) {
      html += '<div class="sim-vazio">Nenhum candidato encontrado.</div>';
    } else {
      candidatos.forEach(function (c) {
        var marca = marcados[c.pedido];
        html += '<div class="sim-linha">' +
          '<div class="quem"><b>' + esc(c.nome) + '</b><span>Pedido ' + esc(c.pedido) +
          ' · ' + esc(c.classGeral) + 'º geral · ' + esc(c.segmento) +
          ' · T1: ' + (c.t1Oficial ? esc(c.t1Oficial.vagaTexto) : 'não') + '</span></div>' +
          '<div class="acoes">' +
          (marca ? '<span class="sim-badge ' + (marca === 'F' ? 'mulher' : 'geral') + '">' + (marca === 'F' ? 'F' : 'M') + '</span>' : '') +
          '<button type="button" class="sim-btn pequeno' + (marca === 'F' ? ' primario' : '') + '" data-acao="marcar" data-pedido="' + esc(c.pedido) + '" data-sexo="F">F</button>' +
          '<button type="button" class="sim-btn pequeno' + (marca === 'M' ? ' primario' : '') + '" data-acao="marcar" data-pedido="' + esc(c.pedido) + '" data-sexo="M">M</button>' +
          (marca ? '<button type="button" class="sim-btn pequeno perigo" data-acao="marcar" data-pedido="' + esc(c.pedido) + '" data-sexo="">limpar</button>' : '') +
          '</div></div>';
      });
    }
    html += '</div>';
    if (!termo) {
      html += '<div class="sim-mini" style="margin-top:4px">Mostrando os primeiros candidatos da classificação. Digite para buscar por nome, pedido ou classificação.</div>';
    }
    lista.innerHTML = html;
  }

  function atualizarPreviewConfig() {
    var box = document.getElementById('sim-preview');
    var box2 = document.getElementById('sim-preview-conv');
    if (!App.cenario) return;
    var v = App.cenario.config;
    var val = E.validarConfig(v);
    var html = '';
    var curto = '';
    if (!val.ok && E.inteiro(v.vagasTotais, 0) === 0) {
      html = alerta('info', 'Sem vagas configuradas',
        'As convocações já criadas consumiram as vagas oficiais deste cenário. Para simular uma nova convocação, informe a quantidade de vagas no campo acima.');
      curto = html;
    } else if (!val.ok) {
      html = alerta('erro', 'Configuração inválida', val.erros);
      curto = alerta('erro', 'Configuração inválida', val.erros);
    } else {
      try {
        var plano = E.calcularPlanoVagas(val.config);
        html = '<div class="sim-kpis">' +
          kpi('Ampla', fmt(plano.segments[0].vagas), pct(plano.segments[0].percentual) + ' das vagas') +
          kpi('Negros', fmt(plano.segments[1].vagas), pct(plano.segments[1].percentual) + ' das vagas') +
          kpi('PcD', fmt(plano.segments[2].vagas), pct(plano.segments[2].percentual) + ' das vagas') +
          kpi('Mulheres', fmt(plano.reservaMulheresTotal), 'subcota interna aos segmentos') +
          '</div>' +
          '<div class="sim-mini">Turmas: ' + esc(val.config.quantidadeTurmas) + ' · ' + esc(METODOS[val.config.metodoTurmas]) +
          ' · arredondamento ' + esc(ARREDONDAMENTOS[val.config.arredondamento]) + '</div>';
        if (val.avisos.length) html += alerta('aviso', 'Avisos', val.avisos);
        curto = '<div class="sim-alerta info"><b>Plano desta convocação:</b> ' +
          'Ampla ' + fmt(plano.segments[0].vagas) + ' · Negros ' + fmt(plano.segments[1].vagas) +
          ' · PcD ' + fmt(plano.segments[2].vagas) + ' · mulheres ' + fmt(plano.reservaMulheresTotal) +
          ' · ' + fmt(val.config.quantidadeTurmas) + ' turma(s).</div>';
      } catch (e) {
        html = alerta('erro', 'Não foi possível calcular o plano', e.message);
        curto = html;
      }
    }
    if (box) box.innerHTML = html;
    if (box2) box2.innerHTML = curto;
  }

  function contarJa(cenario) {
    var vistos = {};
    var n = 0;
    (cenario.convocacoes || []).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) {
        if (!vistos[a.pedido]) { vistos[a.pedido] = true; n++; }
      });
    });
    return n;
  }

  function composicaoT2(d) {
    var r = { AD: 0, NEG: 0, PCD: 0, total: 0 };
    (d.candidatos || []).forEach(function (c) {
      if (!c.t2Publicado) return;
      var t = String(c.modalidadeOficial || '').toUpperCase();
      if (/PCD/.test(t)) r.PCD++;
      else if (/NEGRO/.test(t)) r.NEG++;
      else r.AD++;
      r.total++;
    });
    return r;
  }

  function restantesApos(cenario, numero) {
    var alocados = {};
    (cenario.convocacoes || []).slice(0, numero).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) { alocados[a.pedido] = true; });
    });
    return cidadeAtual().candidatos.filter(function (c) {
      return !c.desistente && !alocados[c.pedido];
    });
  }

  function futuroApos(cenario, numero) {
    var mapa = {};
    (cenario.convocacoes || []).slice(numero).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) {
        if (!mapa[a.pedido]) {
          mapa[a.pedido] = { convocacao: conv.numero, turma: a.turmaRotulo, modalidade: a.modalidade };
        }
      });
    });
    return mapa;
  }

  function renderConvocacaoSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    var html = '';

    if (c.modo === 'A' && c.convocacoes.length === 0) {
      var ef = d.integridade.t1PorVagaEfetiva;
      html += '<div class="sim-card destaque"><h3>Primeira convocação — T1 oficial preservada</h3>' +
        '<p>O Modo A não recalcula a T1. Ela entra no cenário exatamente como publicada, com a modalidade efetiva de cada nome ' +
        '(coluna <b>VAGA (modalidade)</b>), e não consome novamente as vagas reservadas dos candidatos negros aprovados dentro da ampla (item 74).</p>' +
        '<div class="sim-kpis">' +
        kpi('Nomeados na T1', fmt(d.t1.length), 'lista oficial') +
        kpi('Ampla', fmt(ef.AD), 'vaga efetiva') +
        kpi('Negros', fmt(ef.NEG), 'vaga efetiva') +
        kpi('PcD', fmt(ef.PCD), 'vaga efetiva') +
        kpi('Vagas oficiais', fmt(d.totalVagas), 'Ampla ' + fmt(d.vagas.AD) + ' / Negros ' + fmt(d.vagas.NEG) + ' / PcD ' + fmt(d.vagas.PCD)) +
        '</div>' +
        '<button type="button" class="sim-btn primario" data-acao="criar-t1">Criar convocação 1 (T1 oficial)</button>' +
        '<div class="sim-mini" style="margin-top:6px">A T1 oficial é somente leitura. As convocações seguintes são simuladas com os candidatos restantes.</div>' +
        '</div>';
    }

    var prox = c.convocacoes.length + 1;
    var ja = contarJa(c);
    var disponiveis = d.totalCandidatos - d.desistentes.length - ja;
    var rest = c.modo === 'A' && c.convocacoes.length ? E.vagasRestantes(d.vagas, c.convocacoes) : null;
    var compT2 = composicaoT2(d);

    html += '<div class="sim-card"><h3>Próxima convocação — nº ' + fmt(prox) + '</h3>' +
      '<p>' + (c.modo === 'A'
        ? 'Após a T1, cada nova convocação usa as vagas que você definir e apenas candidatos ainda não convocados. O padrão são as vagas oficiais restantes.'
        : 'No Modo B a primeira convocação usa o total de vagas configurado. Depois dela, informe quantas vagas a próxima convocação deve oferecer.') + '</p>' +
      '<div class="sim-kpis">' +
      kpi('Vagas configuradas', fmt(c.config.vagasTotais), 'nesta convocação') +
      kpi('Já convocados', fmt(ja), 'no cenário') +
      kpi('Disponíveis', fmt(disponiveis), 'excluindo desistentes') +
      (rest ? kpi('Restantes oficiais', fmt(rest.total), 'Ampla ' + fmt(rest.AD) + ' / Negros ' + fmt(rest.NEG) + ' / PcD ' + fmt(rest.PCD)) : '') +
      '</div>' +
      '<div id="sim-preview-conv"></div>' +
      '<div class="sim-inline" style="margin-top:10px">' +
      '<button type="button" class="sim-btn primario" data-acao="executar">Executar convocação ' + fmt(prox) + '</button>' +
      (rest && rest.total > 0 ? '<button type="button" class="sim-btn" data-acao="usar-restantes">Usar vagas restantes oficiais</button>' : '') +
      (c.modo === 'A' && c.convocacoes.length === 1 && compT2.total > 0
        ? '<button type="button" class="sim-btn" data-acao="usar-t2">Usar composição da T2 oficial (' + fmt(compT2.total) + ')</button>'
        : '') +
      '<button type="button" class="sim-btn" data-acao="ir-config">Ajustar na configuração</button>' +
      '</div>' +
      '<div class="sim-mini" style="margin-top:6px">A convocação só é gravada se a configuração for válida. Candidatos já convocados e desistentes são excluídos automaticamente.</div>' +
      '</div>';

    html += renderHistorico(c);
    return html;
  }

  function renderHistorico(c) {
    if (!c.convocacoes.length) {
      return '<div class="sim-card"><h3>Histórico de convocações</h3><div class="sim-vazio">Nenhuma convocação criada neste cenário.</div></div>';
    }
    var html = '<div class="sim-card"><h3>Histórico de convocações</h3>';
    c.convocacoes.forEach(function (conv, i) {
      var r = conv.resumo || {};
      var pm = r.porModalidade || {};
      var ultima = i === c.convocacoes.length - 1;
      html += '<div style="border:1px solid #d8e1eb;border-radius:5px;padding:9px 11px;margin:8px 0;background:#fbfdff">' +
        '<div class="sim-inline" style="justify-content:space-between">' +
        '<div><b>' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</b> ' +
        '<span class="sim-badge ' + (conv.tipo === 'T1_OFICIAL' ? 'oficial' : 'ok') + '">' +
        (conv.tipo === 'T1_OFICIAL' ? 'T1 oficial' : 'simulada') + '</span></div>' +
        '<div class="sim-inline">' +
        '<button type="button" class="sim-btn pequeno" data-acao="ver-conv" data-conv="' + conv.numero + '">Ver resultados</button>' +
        (ultima ? '<button type="button" class="sim-btn pequeno perigo" data-acao="remover-ultima">Remover última</button>' : '') +
        '</div></div>' +
        '<div class="sim-mini" style="margin-top:5px">Vagas ' + fmt(r.totalVagas || 0) +
        ' · Convocados ' + fmt(r.totalConvocados || 0) +
        ' · Ampla ' + fmt(pm.AD || 0) + ' · Negros ' + fmt(pm.NEG || 0) + ' · PcD ' + fmt(pm.PCD || 0) +
        ' · Mulheres ' + fmt(r.mulheres || 0) +
        ' · Turmas ' + fmt((conv.turmas || []).length) +
        ' · ' + esc(METODOS[(conv.config || {}).metodoTurmas] || '') + '</div>' +
        (conv.avisos && conv.avisos.length
          ? '<div class="sim-mini" style="color:#8a6d00;margin-top:3px">' + conv.avisos.length + ' aviso(s) registrado(s).</div>'
          : '') +
        '</div>';
    });
    return html + '</div>';
  }

  function parseLista(texto) {
    var arr = String(texto == null ? '' : texto).split(/[,;\s]+/).filter(Boolean).map(Number)
      .filter(function (n) { return isFinite(n); });
    return arr.length ? arr : null;
  }

  function setPath(obj, caminho, valor) {
    var partes = caminho.split('.');
    var o = obj;
    for (var i = 0; i < partes.length - 1; i++) {
      if (!o[partes[i]] || typeof o[partes[i]] !== 'object') o[partes[i]] = {};
      o = o[partes[i]];
    }
    o[partes[partes.length - 1]] = valor;
  }

  function aplicarCampo(input, silencioso) {
    var campo = input.getAttribute('data-campo');
    if (!campo || !App.cenario) return;
    var cfg = App.cenario.config;
    if (campo === 'usarVagasPorSegmento') return;
    if (campo.indexOf('vagasPorSegmento.') === 0 && !cfg.vagasPorSegmento) return;
    var valor;
    if (campo === 'modo') {
      if (!input.checked) return;
      valor = input.value;
    } else if (input.type === 'checkbox') {
      valor = input.checked;
    } else if (campo === 'tamanhosTurmas' || campo === 'pesosTurmas') {
      valor = parseLista(input.value);
    } else if (campo === 'vagasTotais' || campo === 'quantidadeTurmas' || campo.indexOf('vagasPorSegmento.') === 0) {
      valor = E.inteiro(input.value, 0);
    } else if (campo.indexOf('percentuais.') === 0) {
      valor = E.numero(input.value, 0);
    } else {
      valor = input.value;
    }
    setPath(cfg, campo, valor);
    if (!silencioso) {
      marcarAlterado();
      atualizarPreviewConfig();
    }
  }

  function sincronizarFormulario() {
    var panel = document.getElementById('painel-simulacao');
    if (!panel) return;
    panel.querySelectorAll('[data-campo]').forEach(function (input) {
      aplicarCampo(input, true);
    });
  }

  function executarConvocacao() {
    sincronizarFormulario();
    var c = App.cenario;
    var d = cidadeAtual();
    if (c.modo === 'A' && c.convocacoes.length === 0) {
      criarT1();
      return;
    }
    var val = E.validarConfig(c.config);
    if (!val.ok) {
      App.aba = 'config';
      render();
      toast('Corrija a configuração antes de executar: ' + val.erros[0], 'erro');
      return;
    }
    var ja = [];
    c.convocacoes.forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) { ja.push(a.pedido); });
    });
    try {
      var r = E.executarConvocacao(d.candidatos, val.config, {
        jaAlocados: ja,
        sexoPorPedido: c.marcacoesSexo || {},
        prioridadeDupla: val.config.prioridadeDupla,
        criterioClassificacao: val.config.criterioClassificacao,
        excluirDesistentes: val.config.excluirDesistentes
      });
      var numero = c.convocacoes.length + 1;
      E.adicionarConvocacao(c, r, { numero: numero, nome: 'Convocação ' + numero });
      c.config = val.config;
      if (c.modo === 'A') {
        var rest = E.vagasRestantes(d.vagas, c.convocacoes);
        c.config.vagasTotais = rest.total;
        c.config.vagasPorSegmento = rest.total > 0 ? { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD } : null;
      } else {
        c.config.vagasTotais = 0;
        c.config.vagasPorSegmento = null;
      }
      c.atualizadoEm = agora();
      persistirAtivo();
      App.convSelecionada = numero;
      App.aba = 'resultados';
      render();
      toast('Convocação ' + numero + ' executada: ' + fmt(r.alocados.length) + ' convocados.', 'ok');
    } catch (e) {
      toast('Erro ao executar: ' + e.message, 'erro');
    }
  }

  function criarT1() {
    var c = App.cenario;
    var d = cidadeAtual();
    if (c.convocacoes.length > 0) {
      toast('A T1 oficial só pode ser a primeira convocação do Modo A.', 'erro');
      return;
    }
    try {
      var t1 = E.criarConvocacaoT1(d.candidatos, {
        cidade: c.cidade,
        planoOficial: { AD: d.vagas.AD, NEG: d.vagas.NEG, PCD: d.vagas.PCD, total: d.totalVagas },
        sexoPorPedido: c.marcacoesSexo || {}
      });
      E.adicionarConvocacao(c, t1, { numero: 1, nome: 'T1 oficial' });
      var rest = E.vagasRestantes(d.vagas, c.convocacoes);
      c.config.vagasTotais = rest.total;
      c.config.vagasPorSegmento = rest.total > 0 ? { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD } : null;
      c.atualizadoEm = agora();
      persistirAtivo();
      App.convSelecionada = 1;
      App.aba = 'resultados';
      render();
      toast('T1 oficial preservada: ' + fmt(t1.alocados.length) + ' nomeados.', 'ok');
    } catch (e) {
      toast('Erro ao criar a T1: ' + e.message, 'erro');
    }
  }

  function removerUltima() {
    var c = App.cenario;
    var d = cidadeAtual();
    if (!c.convocacoes.length) return;
    if (!window.confirm('Remover a última convocação deste cenário? Os resultados e turmas dela serão apagados.')) return;
    E.removerUltimaConvocacao(c);
    if (c.modo === 'A') {
      if (!c.convocacoes.length) {
        c.config.vagasTotais = d.totalVagas;
        c.config.vagasPorSegmento = null;
      } else {
        var rest = E.vagasRestantes(d.vagas, c.convocacoes);
        c.config.vagasTotais = rest.total;
        c.config.vagasPorSegmento = rest.total > 0 ? { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD } : null;
      }
    } else {
      c.config.vagasTotais = c.convocacoes.length ? 0 : d.totalVagas;
      c.config.vagasPorSegmento = null;
    }
    App.convSelecionada = c.convocacoes.length ? c.convocacoes.length : 'acumulado';
    persistirAtivo();
    render();
    toast('Última convocação removida.', 'ok');
  }

  function usarRestantes() {
    var c = App.cenario;
    var d = cidadeAtual();
    var rest = E.vagasRestantes(d.vagas, c.convocacoes);
    if (rest.total <= 0) {
      toast('Não há vagas oficiais restantes após as convocações atuais.', 'erro');
      return;
    }
    c.config.vagasTotais = rest.total;
    c.config.vagasPorSegmento = { AD: rest.AD, NEG: rest.NEG, PCD: rest.PCD };
    marcarAlterado();
    render();
    toast('Vagas restantes aplicadas: ' + fmt(rest.total) + '.', 'ok');
  }

  function usarT2() {
    var c = App.cenario;
    var d = cidadeAtual();
    var comp = composicaoT2(d);
    if (!comp.total) {
      toast('Não há T2 oficial identificada nesta cidade.', 'erro');
      return;
    }
    c.config.vagasTotais = comp.total;
    c.config.vagasPorSegmento = { AD: comp.AD, NEG: comp.NEG, PCD: comp.PCD };
    marcarAlterado();
    render();
    toast('Composição da T2 oficial aplicada: ' + fmt(comp.total) + ' vagas.', 'ok');
  }

  function renderResultadosSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    if (!c.convocacoes.length) {
      return '<div class="sim-card"><h3>Resultados</h3><div class="sim-vazio">Ainda não há convocações neste cenário.</div>' +
        '<button type="button" class="sim-btn primario" data-acao="ir-convocacao">Ir para Convocações</button></div>';
    }

    var sel = App.convSelecionada;
    if (sel !== 'acumulado') {
      var n = Number(sel);
      if (!isFinite(n) || !c.convocacoes[n - 1]) sel = 'acumulado';
    }
    App.convSelecionada = sel;

    var seletor = '<div class="sim-card"><h3>Resultados</h3><div class="sim-inline">' +
      '<button type="button" class="sim-btn' + (sel === 'acumulado' ? ' primario' : '') + '" data-acao="ver-conv" data-conv="acumulado">Acumulado</button>';
    c.convocacoes.forEach(function (conv) {
      seletor += '<button type="button" class="sim-btn' + (String(sel) === String(conv.numero) ? ' primario' : '') +
        '" data-acao="ver-conv" data-conv="' + conv.numero + '">' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</button>';
    });
    seletor += '</div></div>';

    var html = seletor;
    var conv = null;
    var alocados;
    var resumo;
    var plano = null;
    var turmas = null;
    var avisos = [];
    var numero = 0;
    var contexto = 'acumulado';

    if (sel === 'acumulado') {
      var mapa = E.agregarAlocados(c);
      alocados = Object.keys(mapa).map(function (k) { return mapa[k]; })
        .sort(function (a, b) { return (a.classGeral - b.classGeral) || (a.ordem - b.ordem); });
      resumo = E.resumoCenario(c);
      numero = c.convocacoes.length;
      var vistos = {};
      c.convocacoes.forEach(function (cv) {
        (cv.avisos || []).forEach(function (a) {
          if (!vistos[a]) { vistos[a] = true; avisos.push(a); }
        });
      });
    } else {
      conv = c.convocacoes[Number(sel) - 1];
      E.reidratarConvocacao(conv);
      alocados = (conv.alocados || []).slice().sort(function (a, b) {
        return (a.classGeral - b.classGeral) || (a.ordem - b.ordem);
      });
      resumo = conv.resumo || {};
      plano = conv.plano || null;
      turmas = conv.turmas || [];
      avisos = conv.avisos || [];
      numero = conv.numero;
      contexto = 'conv';
    }

    var restantes = restantesApos(c, numero);
    var reservaMulheres = 0;
    if (sel === 'acumulado') {
      c.convocacoes.forEach(function (cv) { reservaMulheres += (cv.resumo && cv.resumo.reservaMulheresTotal) || 0; });
    } else {
      reservaMulheres = (resumo && resumo.reservaMulheresTotal) || 0;
    }

    html += '<div class="sim-kpis">' +
      kpi('Vagas ofertadas', fmt(resumo.totalVagas || 0), sel === 'acumulado' ? 'soma das convocações' : 'nesta convocação') +
      kpi('Convocados', fmt(alocados.length), 'sem duplicidade') +
      kpi('Restantes', fmt(restantes.length), 'para próximas convocações') +
      kpi('Desistentes', fmt(d.desistentes.length), 'excluídos') +
      kpi('Mulheres', fmt(resumo.mulheres || 0), 'convocadas marcadas') +
      kpi('Reserva mulheres', fmt(reservaMulheres), 'subcota interna') +
      kpi('CR oficial', fmt(d.cr.length), 'seção 8') +
      '</div>';

    if (sel === 'acumulado') {
      html += renderConvocacoesResumo(c);
      html += renderTurmasAcumulado(c);
    } else {
      if (plano) html += renderPlano(plano);
      if (turmas && turmas.length) html += renderTurmas(turmas);
    }

    html += renderNominal(alocados, contexto);
    html += renderRestantes(restantes, contexto, numero);
    html += renderDesistentes(d);

    if (avisos.length) {
      html += '<div class="sim-card"><h3>Avisos e justificativas automáticas</h3>' +
        alerta('aviso', 'Registros da convocação', avisos.slice(0, 60)) +
        (avisos.length > 60 ? '<div class="sim-mini">Mostrando 60 de ' + avisos.length + ' avisos.</div>' : '') +
        '</div>';
    }

    return html;
  }

  function renderConvocacoesResumo(c) {
    var html = '<div class="sim-card"><h3>Resumo por convocação</h3><div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Convocação</th><th class="n">Vagas</th><th class="n">Convocados</th><th class="n">Ampla</th>' +
      '<th class="n">Negros</th><th class="n">PcD</th><th class="n">Mulheres</th><th class="n">Turmas</th></tr></thead><tbody>';
    c.convocacoes.forEach(function (conv) {
      var r = conv.resumo || {};
      var pm = r.porModalidade || {};
      html += '<tr><td>' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</td>' +
        '<td class="n">' + fmt(r.totalVagas || 0) + '</td>' +
        '<td class="n">' + fmt(r.totalConvocados || 0) + '</td>' +
        '<td class="n">' + fmt(pm.AD || 0) + '</td>' +
        '<td class="n">' + fmt(pm.NEG || 0) + '</td>' +
        '<td class="n">' + fmt(pm.PCD || 0) + '</td>' +
        '<td class="n">' + fmt(r.mulheres || 0) + '</td>' +
        '<td class="n">' + fmt((conv.turmas || []).length) + '</td></tr>';
    });
    return html + '</tbody></table></div></div>';
  }

  function renderPlano(plano) {
    if (!plano || !plano.segments) return '';
    var html = '<div class="sim-card"><h3>Plano de vagas por segmento</h3>' +
      '<div class="sim-mini">Origem: ' + esc(plano.origemSegmentos === 'personalizada' ? 'vagas informadas manualmente' : 'percentuais do edital/configuração') +
      ' · arredondamento ' + esc(ARREDONDAMENTOS[plano.arredondamento] || plano.arredondamento || '—') + '</div>' +
      '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Segmento</th><th class="n">Vagas</th><th class="n">Mulheres</th><th class="n">Gerais</th>' +
      '<th class="n">Preenchidas</th><th class="n">Mulheres preenchidas</th><th class="n">Não preenchidas</th>' +
      '</tr></thead><tbody>';
    plano.segments.forEach(function (s) {
      html += '<tr><td>' + badgeModalidade(s.id) + '</td>' +
        '<td class="n">' + fmt(s.vagas) + '</td>' +
        '<td class="n">' + fmt(s.vagasMulheres) + '</td>' +
        '<td class="n">' + fmt(s.vagasGerais) + '</td>' +
        '<td class="n">' + fmt(s.preenchidas) + '</td>' +
        '<td class="n">' + fmt(s.mulheresPreenchidas) + '</td>' +
        '<td class="n">' + fmt(s.vagasNaoPreenchidas) + '</td></tr>';
    });
    var tot = plano.segments.reduce(function (a, s) {
      return {
        vagas: a.vagas + s.vagas, mulheres: a.mulheres + s.vagasMulheres, gerais: a.gerais + s.vagasGerais,
        preenchidas: a.preenchidas + s.preenchidas, mulheresPreenchidas: a.mulheresPreenchidas + s.mulheresPreenchidas,
        nao: a.nao + s.vagasNaoPreenchidas
      };
    }, { vagas: 0, mulheres: 0, gerais: 0, preenchidas: 0, mulheresPreenchidas: 0, nao: 0 });
    html += '<tr><td><b>Total</b></td><td class="n"><b>' + fmt(tot.vagas) + '</b></td><td class="n"><b>' + fmt(tot.mulheres) +
      '</b></td><td class="n"><b>' + fmt(tot.gerais) + '</b></td><td class="n"><b>' + fmt(tot.preenchidas) +
      '</b></td><td class="n"><b>' + fmt(tot.mulheresPreenchidas) + '</b></td><td class="n"><b>' + fmt(tot.nao) + '</b></td></tr>';
    return html + '</tbody></table></div></div>';
  }

  function renderTurmas(turmas) {
    var html = '<div class="sim-card"><h3>Turmas desta convocação</h3><div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Turma</th><th class="n">Total</th><th class="n">Ampla</th><th class="n">Negros</th><th class="n">PcD</th>' +
      '<th class="n">Mulheres</th><th class="n">Vaga mulher</th><th class="n">Vaga geral</th><th class="n">Remanescente</th>' +
      '</tr></thead><tbody>';
    turmas.forEach(function (t) {
      var r = t.resumo || {};
      html += '<tr><td><b>' + esc(t.rotulo || ('Turma ' + t.numero)) + '</b></td>' +
        '<td class="n">' + fmt(t.candidatos ? t.candidatos.length : t.tamanho) + '</td>' +
        '<td class="n">' + fmt(r.AD || 0) + '</td>' +
        '<td class="n">' + fmt(r.NEG || 0) + '</td>' +
        '<td class="n">' + fmt(r.PCD || 0) + '</td>' +
        '<td class="n">' + fmt(r.mulheres || 0) + '</td>' +
        '<td class="n">' + fmt(r.MULHER || 0) + '</td>' +
        '<td class="n">' + fmt(r.GERAL || 0) + '</td>' +
        '<td class="n">' + fmt(r.REMANESCENTE || 0) + '</td></tr>';
    });
    return html + '</tbody></table></div></div>';
  }

  function renderTurmasAcumulado(c) {
    var html = '<div class="sim-card"><h3>Turmas por convocação</h3><div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Convocação</th><th>Turma</th><th class="n">Total</th><th class="n">Ampla</th><th class="n">Negros</th>' +
      '<th class="n">PcD</th><th class="n">Mulheres</th><th class="n">Vaga mulher</th><th class="n">Vaga geral</th><th class="n">Remanescente</th>' +
      '</tr></thead><tbody>';
    var linhas = 0;
    c.convocacoes.forEach(function (conv) {
      (conv.turmas || []).forEach(function (t) {
        var r = t.resumo || {};
        linhas++;
        html += '<tr><td>' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</td>' +
          '<td>' + esc(t.rotulo || ('Turma ' + t.numero)) + '</td>' +
          '<td class="n">' + fmt(t.tamanho) + '</td>' +
          '<td class="n">' + fmt(r.AD || 0) + '</td>' +
          '<td class="n">' + fmt(r.NEG || 0) + '</td>' +
          '<td class="n">' + fmt(r.PCD || 0) + '</td>' +
          '<td class="n">' + fmt(r.mulheres || 0) + '</td>' +
          '<td class="n">' + fmt(r.MULHER || 0) + '</td>' +
          '<td class="n">' + fmt(r.GERAL || 0) + '</td>' +
          '<td class="n">' + fmt(r.REMANESCENTE || 0) + '</td></tr>';
      });
    });
    if (!linhas) html += '<tr><td colspan="10" class="sim-vazio">Nenhuma turma registrada.</td></tr>';
    return html + '</tbody></table></div></div>';
  }

  function renderNominal(alocados, contexto) {
    var acumulado = contexto === 'acumulado';
    var turmas = {};
    alocados.forEach(function (a) {
      var chave = acumulado ? (a.convocacaoNumero + '-' + a.turma) : String(a.turma);
      turmas[chave] = acumulado ? ((a.convocacaoNome || '') + ' · ' + (a.turmaRotulo || ('Turma ' + a.turma))) : (a.turmaRotulo || ('Turma ' + a.turma));
    });
    var optsTurma = '<option value="">Todas</option>' + Object.keys(turmas).sort().map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(turmas[k]) + '</option>';
    }).join('');

    var html = '<div class="sim-card"><h3>Lista nominal dos convocados</h3>' +
      '<div class="sim-grid estreito">' +
      '<div class="sim-campo"><label>Buscar</label><input type="search" id="sim-filtro-nominal" placeholder="nome, pedido ou classificação"></div>' +
      '<div class="sim-campo"><label>Modalidade</label><select id="sim-filtro-mod"><option value="">Todas</option>' +
      '<option value="AD">Ampla</option><option value="NEG">Negros</option><option value="PCD">PcD</option></select></div>' +
      '<div class="sim-campo"><label>Turma</label><select id="sim-filtro-turma">' + optsTurma + '</select></div>' +
      '</div><div class="sim-mini" id="sim-cont-nominal" style="margin:5px 0"></div>' +
      '<div class="sim-scroll"><table class="sim-tabela" id="sim-tabela-nominal"><thead><tr>' +
      (acumulado ? '<th>Convocação</th>' : '') +
      '<th class="n">Class. geral</th><th>Pedido</th><th>Nome</th><th class="n">Nota</th>' +
      '<th>Modalidade</th><th>Vaga</th><th>Turma</th><th>Justificativa</th>' +
      '</tr></thead><tbody>';

    alocados.forEach(function (a) {
      var chaveTurma = acumulado ? (a.convocacaoNumero + '-' + a.turma) : String(a.turma);
      var busca = norm(a.nome + ' ' + a.pedido + ' ' + a.classGeral + ' ' + (a.convocacaoNome || '') + ' ' + (a.turmaRotulo || ''));
      html += '<tr data-busca="' + esc(busca) + '" data-mod="' + esc(a.modalidade) + '" data-turma="' + esc(chaveTurma) + '">' +
        (acumulado ? '<td>' + esc(a.convocacaoNome || '') + '</td>' : '') +
        '<td class="n">' + fmt(a.classGeral) + '</td>' +
        '<td>' + esc(a.pedido) + '</td>' +
        '<td class="nome">' + esc(a.nome) + '</td>' +
        '<td class="n">' + esc(a.nota) + '</td>' +
        '<td>' + badgeModalidade(a.modalidade) + '</td>' +
        '<td>' + esc(a.vagaTexto) + ' ' + badgeSub(a.submodalidade) + '</td>' +
        '<td>' + esc(a.turmaRotulo || ('Turma ' + a.turma)) + '</td>' +
        '<td class="just"><details><summary>ver</summary><div>' + esc(a.justificativa || '') + '</div></details></td>' +
        '</tr>';
    });
    if (!alocados.length) {
      html += '<tr><td colspan="' + (acumulado ? 9 : 8) + '" class="sim-vazio">Nenhum convocado.</td></tr>';
    }
    return html + '</tbody></table></div></div>';
  }

  function renderRestantes(restantes, contexto, numero) {
    var futuro = contexto === 'acumulado' ? {} : futuroApos(App.cenario, numero);
    var html = '<div class="sim-card"><h3>Candidatos restantes e Cadastro de Reserva</h3>' +
      '<p class="sim-mini">Restantes após ' + (contexto === 'acumulado' ? 'todas as convocações simuladas' : ('a convocação ' + numero)) +
      ': <b>' + fmt(restantes.length) + '</b>. O CR oficial tem <b>' + fmt(cidadeAtual().cr.length) +
      '</b> candidatos na seção 8. O CR simulado é recalculado a cada convocação.</p>' +
      '<div class="sim-inline" style="margin:6px 0">' +
      '<input type="search" id="sim-filtro-restantes" placeholder="Buscar restante por nome, pedido ou classificação" style="font:inherit;padding:6px 9px;border:1px solid #b9c8d8;border-radius:4px;min-width:280px">' +
      '<button type="button" class="sim-btn" data-acao="ir-cr">Abrir CR oficial</button>' +
      '<span class="sim-mini" id="sim-cont-restantes"></span></div>' +
      '<div class="sim-scroll"><table class="sim-tabela" id="sim-tabela-restantes"><thead><tr>' +
      '<th class="n">Class. geral</th><th>Pedido</th><th>Nome</th><th class="n">Nota</th>' +
      '<th>Segmento</th><th>Status oficial</th><th>Situação na simulação</th>' +
      '</tr></thead><tbody>';
    restantes.forEach(function (c) {
      var busca = norm(c.nome + ' ' + c.pedido + ' ' + c.classGeral);
      var situacao;
      if (futuro[c.pedido]) {
        situacao = 'Convocado posteriormente na convocação ' + futuro[c.pedido].convocacao +
          ' (' + futuro[c.pedido].turma + ', ' + futuro[c.pedido].modalidade + ').';
      } else {
        situacao = contexto === 'acumulado' ? 'Não convocado em nenhuma convocação simulada.' :
          ('Não convocado até a convocação ' + numero + '.');
      }
      html += '<tr data-busca="' + esc(busca) + '"><td class="n">' + fmt(c.classGeral) + '</td>' +
        '<td>' + esc(c.pedido) + '</td><td class="nome">' + esc(c.nome) + '</td>' +
        '<td class="n">' + esc(c.nota) + '</td><td>' + esc(c.segmento) + '</td>' +
        '<td>' + esc(c.status) + '</td><td>' + esc(situacao) + '</td></tr>';
    });
    if (!restantes.length) {
      html += '<tr><td colspan="7" class="sim-vazio">Nenhum candidato restante.</td></tr>';
    }
    return html + '</tbody></table></div></div>';
  }

  function renderDesistentes(d) {
    if (!d.desistentes.length) return '';
    var html = '<div class="sim-card"><details><summary><b>Desistentes (' + fmt(d.desistentes.length) +
      ')</b> — não concorrem mais</summary><div class="sim-scroll" style="margin-top:6px">' +
      '<table class="sim-tabela"><thead><tr><th class="n">Class. geral</th><th>Pedido</th><th>Nome</th>' +
      '<th>Segmento</th><th>Status oficial</th></tr></thead><tbody>';
    d.desistentes.forEach(function (c) {
      html += '<tr><td class="n">' + fmt(c.classGeral) + '</td><td>' + esc(c.pedido) + '</td>' +
        '<td class="nome">' + esc(c.nome) + '</td><td>' + esc(c.segmento) + '</td><td>' + esc(c.status) + '</td></tr>';
    });
    return html + '</tbody></table></div></details></div>';
  }

  function aplicarFiltroNominal() {
    var q = document.getElementById('sim-filtro-nominal');
    var m = document.getElementById('sim-filtro-mod');
    var t = document.getElementById('sim-filtro-turma');
    var tabela = document.getElementById('sim-tabela-nominal');
    var cont = document.getElementById('sim-cont-nominal');
    if (!tabela) return;
    var termo = norm(q ? q.value : '');
    var mod = m ? m.value : '';
    var turma = t ? t.value : '';
    var vis = 0;
    tabela.querySelectorAll('tbody tr[data-busca]').forEach(function (tr) {
      var ok = (!termo || tr.getAttribute('data-busca').indexOf(termo) >= 0) &&
        (!mod || tr.getAttribute('data-mod') === mod) &&
        (!turma || tr.getAttribute('data-turma') === turma);
      tr.classList.toggle('sim-oculto', !ok);
      if (ok) vis++;
    });
    if (cont) cont.textContent = fmt(vis) + ' de ' + fmt(tabela.querySelectorAll('tbody tr[data-busca]').length) + ' convocados visíveis';
  }

  function aplicarFiltroRestantes() {
    var q = document.getElementById('sim-filtro-restantes');
    var tabela = document.getElementById('sim-tabela-restantes');
    var cont = document.getElementById('sim-cont-restantes');
    if (!tabela) return;
    var termo = norm(q ? q.value : '');
    var vis = 0;
    tabela.querySelectorAll('tbody tr[data-busca]').forEach(function (tr) {
      var ok = !termo || tr.getAttribute('data-busca').indexOf(termo) >= 0;
      tr.classList.toggle('sim-oculto', !ok);
      if (ok) vis++;
    });
    if (cont) cont.textContent = fmt(vis) + ' de ' + fmt(tabela.querySelectorAll('tbody tr[data-busca]').length) + ' restantes visíveis';
  }

  function sinal(n) {
    var v = Number(n) || 0;
    return (v > 0 ? '+' : '') + fmt(v);
  }

  function renderCenariosSecao() {
    persistirAtivo(true);
    var html = '<div class="sim-card destaque"><h3>Cenários salvos neste navegador</h3>' +
      '<p class="sim-mini">Salve quantos cenários quiser, abra, duplique, exclua e compare. O armazenamento é local (localStorage) e não envia dados para servidor.</p>' +
      '<div class="sim-inline"><button type="button" class="sim-btn primario" data-acao="comparar">Comparar selecionados</button>' +
      '<span class="sim-mini">Marque 2 ou mais cenários na lista abaixo.</span></div></div>';

    if (!App.cenarios.length) {
      return html + '<div class="sim-card"><div class="sim-vazio">Nenhum cenário salvo.</div></div>';
    }

    html += '<div class="sim-card"><h3>Lista de cenários</h3>';
    App.cenarios.forEach(function (cen) {
      var r = E.resumoCenario(cen);
      var ativo = App.cenario && cen.id === App.cenario.id;
      var marcado = App.comparar.indexOf(cen.id) >= 0;
      html += '<div style="border:1px solid ' + (ativo ? '#1f4e78' : '#d8e1eb') + ';border-radius:5px;padding:9px 11px;margin:8px 0;background:' + (ativo ? '#f2f7fd' : '#fff') + '">' +
        '<div class="sim-inline" style="justify-content:space-between">' +
        '<div><label class="sim-check"><input type="checkbox" data-comparar-id="' + esc(cen.id) + '"' + (marcado ? ' checked' : '') + '> ' +
        '<span><b>' + esc(cen.nome) + '</b>' + (ativo ? ' <span class="sim-badge oficial">ativo</span>' : '') + '</span></label>' +
        '<div class="sim-mini">' + esc((garantirDados()[cen.cidade] || {}).nome || cen.cidade) + ' · ' +
        esc(MODOS[cen.modo] ? MODOS[cen.modo].split(' — ')[0] : cen.modo) + ' · ' +
        fmt(r.convocacoes) + ' convocação(ões) · atualizado ' + esc((cen.atualizadoEm || '').slice(0, 10)) + '</div></div>' +
        '<div class="sim-inline">' +
        '<button type="button" class="sim-btn pequeno" data-acao="abrir-cenario" data-id="' + esc(cen.id) + '">Abrir</button>' +
        '<button type="button" class="sim-btn pequeno" data-acao="duplicar-cenario" data-id="' + esc(cen.id) + '">Duplicar</button>' +
        '<button type="button" class="sim-btn pequeno perigo" data-acao="excluir-cenario" data-id="' + esc(cen.id) + '">Excluir</button>' +
        '</div></div>' +
        '<div class="sim-mini" style="margin-top:5px">Vagas ' + fmt(r.totalVagas) + ' · Convocados ' + fmt(r.totalConvocados) +
        ' · Ampla ' + fmt(r.porModalidade.AD) + ' · Negros ' + fmt(r.porModalidade.NEG) + ' · PcD ' + fmt(r.porModalidade.PCD) +
        ' · Mulheres ' + fmt(r.mulheres) + ' · CR simulado ' + fmt(r.cadastroReserva) + '</div>' +
        '</div>';
    });
    html += '</div>';

    if (App.comparacao) html += renderComparacao(App.comparacao);
    return html;
  }

  function renderComparacao(comp) {
    var resumos = comp.resumos || [];
    if (!resumos.length) return '';
    var html = '<div class="sim-card sim-comparacao"><h3>Comparação de cenários</h3>' +
      '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Cenário</th><th>Cidade</th><th>Modo</th><th class="n">Vagas</th><th class="n">Convocados</th>' +
      '<th class="n">Ampla</th><th class="n">Negros</th><th class="n">PcD</th><th class="n">Mulheres</th><th class="n">CR simulado</th>' +
      '</tr></thead><tbody>';
    resumos.forEach(function (r) {
      html += '<tr><td><b>' + esc(r.nome) + '</b></td><td>' + esc((garantirDados()[r.cidade] || {}).nome || r.cidade) + '</td>' +
        '<td>' + esc(MODOS[r.modo] ? MODOS[r.modo].split(' — ')[0] : r.modo) + '</td>' +
        '<td class="n">' + fmt(r.totalVagas) + '</td><td class="n">' + fmt(r.totalConvocados) + '</td>' +
        '<td class="n">' + fmt(r.porModalidade.AD) + '</td><td class="n">' + fmt(r.porModalidade.NEG) + '</td>' +
        '<td class="n">' + fmt(r.porModalidade.PCD) + '</td><td class="n">' + fmt(r.mulheres) + '</td>' +
        '<td class="n">' + fmt(r.cadastroReserva) + '</td></tr>';
    });
    html += '</tbody></table></div>';

    (comp.comparacoes || []).forEach(function (cp) {
      var d = cp.diferencas || {};
      html += '<h4 style="margin-top:16px">' + esc(cp.comparado.nome) + ' em relação a ' + esc(cp.referencia.nome) + '</h4>' +
        '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
        '<th>Indicador</th><th class="n">Diferença</th></tr></thead><tbody>' +
        '<tr><td>Vagas ofertadas</td><td class="n ' + (d.vagas > 0 ? 'sim-pos' : d.vagas < 0 ? 'sim-neg' : '') + '">' + sinal(d.vagas) + '</td></tr>' +
        '<tr><td>Convocados</td><td class="n ' + (d.convocados > 0 ? 'sim-pos' : d.convocados < 0 ? 'sim-neg' : '') + '">' + sinal(d.convocados) + '</td></tr>' +
        '<tr><td>Cadastro de reserva simulado</td><td class="n ' + (d.cadastroReserva > 0 ? 'sim-pos' : d.cadastroReserva < 0 ? 'sim-neg' : '') + '">' + sinal(d.cadastroReserva) + '</td></tr>' +
        '<tr><td>Ampla</td><td class="n ' + (d.AD > 0 ? 'sim-pos' : d.AD < 0 ? 'sim-neg' : '') + '">' + sinal(d.AD) + '</td></tr>' +
        '<tr><td>Negros</td><td class="n ' + (d.NEG > 0 ? 'sim-pos' : d.NEG < 0 ? 'sim-neg' : '') + '">' + sinal(d.NEG) + '</td></tr>' +
        '<tr><td>PcD</td><td class="n ' + (d.PCD > 0 ? 'sim-pos' : d.PCD < 0 ? 'sim-neg' : '') + '">' + sinal(d.PCD) + '</td></tr>' +
        '<tr><td>Mulheres</td><td class="n ' + (d.mulheres > 0 ? 'sim-pos' : d.mulheres < 0 ? 'sim-neg' : '') + '">' + sinal(d.mulheres) + '</td></tr>' +
        '</tbody></table></div>';

      html += listaComparacao('Entraram no cenário comparado', cp.entraram, function (x) {
        return [x.pedido, x.nome, x.modalidade, x.turma, x.classGeral + 'º'];
      }, ['Pedido', 'Nome', 'Modalidade', 'Turma', 'Class. geral']);
      html += listaComparacao('Sairam do cenário comparado', cp.sairam, function (x) {
        return [x.pedido, x.nome, x.modalidade, x.turma, x.classGeral + 'º'];
      }, ['Pedido', 'Nome', 'Modalidade', 'Turma', 'Class. geral']);
      html += listaComparacao('Mudaram de turma', cp.mudaramTurma, function (x) {
        return [x.pedido, x.nome, x.de, x.para, x.modalidade];
      }, ['Pedido', 'Nome', 'De', 'Para', 'Modalidade']);
      html += listaComparacao('Mudaram de modalidade', cp.mudaramModalidade, function (x) {
        return [x.pedido, x.nome, x.de, x.para, x.turma];
      }, ['Pedido', 'Nome', 'De', 'Para', 'Turma']);
    });

    if (comp.avisos && comp.avisos.length) html += alerta('aviso', 'Observações da comparação', comp.avisos);
    return html + '</div>';
  }

  function listaComparacao(titulo, itens, colunasFn, cabecalhos) {
    itens = itens || [];
    if (!itens.length) {
      return '<div class="sim-mini" style="margin-top:8px"><b>' + esc(titulo) + ':</b> nenhuma diferença.</div>';
    }
    var html = '<h4 style="margin-top:12px">' + esc(titulo) + ' (' + fmt(itens.length) + ')</h4>' +
      '<div class="sim-scroll" style="max-height:300px"><table class="sim-tabela"><thead><tr>' +
      cabecalhos.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
    itens.slice(0, 100).forEach(function (item) {
      html += '<tr>' + colunasFn(item).map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>';
    });
    html += '</tbody></table></div>';
    if (itens.length > 100) html += '<div class="sim-mini">Mostrando 100 de ' + fmt(itens.length) + ' registros.</div>';
    return html;
  }

  function buscarCandidatos(termo) {
    var d = cidadeAtual();
    var t = String(termo || '').trim();
    if (!t) return [];
    var nt = norm(t);
    var exato = d.porPedido[t];
    var lista = d.candidatos.filter(function (c) {
      return norm(c.nome).indexOf(nt) >= 0 || c.pedido.indexOf(t) >= 0 || String(c.classGeral) === t;
    });
    if (exato) {
      lista = [exato].concat(lista.filter(function (c) { return c.pedido !== exato.pedido; }));
    }
    return lista.slice(0, 25);
  }

  function renderAuditoriaSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    var html = '<div class="sim-card destaque"><h3>Auditoria por candidato</h3>' +
      '<p class="sim-mini">Busque por nome, pedido ou classificação geral. A trilha mostra a T1 oficial e todas as convocações simuladas, com modalidade, vaga, turma e justificativa.</p>' +
      '<div class="sim-inline"><input type="search" id="sim-audit-busca" value="' + esc(App.auditoriaBusca) +
      '" placeholder="nome, pedido ou classificação" style="font:inherit;padding:6px 9px;border:1px solid #b9c8d8;border-radius:4px;min-width:320px">' +
      '<button type="button" class="sim-btn primario" data-acao="auditar">Buscar</button>' +
      '<button type="button" class="sim-btn" data-acao="limpar-auditoria">Limpar</button></div></div>';

    if (App.auditoriaBusca) {
      var achados = buscarCandidatos(App.auditoriaBusca);
      if (!achados.length) {
        html += '<div class="sim-card"><div class="sim-vazio">Nenhum candidato encontrado para "' + esc(App.auditoriaBusca) + '".</div></div>';
      } else {
        html += '<div class="sim-card"><h3>Resultados da busca (' + fmt(achados.length) + ')</h3>';
        achados.forEach(function (cand) { html += renderCandidatoAuditoria(cand); });
        html += '</div>';
      }
    }

    html += renderAuditoriaCenario(c, d);
    return html;
  }

  function renderCandidatoAuditoria(cand) {
    var c = App.cenario;
    var marcacao = (c.marcacoesSexo || {})[cand.pedido] || '';
    var alocacoes = [];
    (c.convocacoes || []).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) {
        if (a.pedido === cand.pedido) alocacoes.push({ conv: conv, a: a });
      });
    });
    var html = '<div class="sim-detalhe-cand"><h4>' + esc(cand.nome) + ' <span class="sim-mini">pedido ' + esc(cand.pedido) + '</span></h4>' +
      '<div class="sim-mini">' + esc(cand.classGeral) + 'º geral · nota ' + esc(cand.nota) + ' · segmento ' + esc(cand.segmento) +
      (cand.eNegro ? ' · negro' : '') + (cand.ePcD ? ' · PcD' : '') +
      ' · sexo no cenário: ' + (marcacao === 'F' ? 'mulher' : marcacao === 'M' ? 'homem' : 'não marcado') +
      ' · status oficial: ' + esc(cand.status) + '</div>';

    if (cand.t1Oficial) {
      html += '<div class="sim-alerta info" style="margin-top:7px"><b>T1 oficial:</b> bloco ' + esc(cand.t1Oficial.bloco) +
        ', vaga ' + esc(cand.t1Oficial.vagaTexto) + ', posição ' + esc(cand.t1Oficial.posModalidade) +
        ', classificação no bloco ' + esc(cand.t1Oficial.classNoBloco) + 'º.</div>';
    } else {
      html += '<div class="sim-mini" style="margin-top:5px">Não consta da T1 oficial.</div>';
    }

    html += '<div class="sim-timeline">';
    if (!c.convocacoes.length) {
      html += '<div class="sim-vazio">Nenhuma convocação simulada.</div>';
    }
    c.convocacoes.forEach(function (conv) {
      var achado = alocacoes.filter(function (x) { return x.conv.numero === conv.numero; })[0];
      if (achado) {
        var a = achado.a;
        html += '<div class="item"><b>' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</b> ' +
          badgeModalidade(a.modalidade) + ' ' + badgeSub(a.submodalidade) +
          '<div class="sim-mini">Vaga ' + esc(a.vagaTexto) + ' · ' + esc(a.turmaRotulo || ('Turma ' + a.turma)) +
          ' · justificativa: ' + esc(a.justificativa || '') + '</div></div>';
      } else {
        html += '<div class="item nao"><b>' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</b>' +
          '<div class="sim-mini">Não convocado nesta convocação.</div></div>';
      }
    });
    html += '</div>';

    if (!alocacoes.length) {
      html += alerta('info', 'Nunca convocado nas simulações', 'O candidato não ocupa vaga em nenhuma convocação deste cenário. ' +
        'Status oficial: ' + cand.status + '.');
    }
    return html + '</div>';
  }

  function renderAuditoriaCenario(c, d) {
    var html = '<div class="sim-card"><h3>Trilha do cenário</h3>' +
      '<div class="sim-mini">Cidade ' + esc(d.nome) + ' · modo ' + esc(c.modo) + ' · ' +
      fmt(c.convocacoes.length) + ' convocação(ões) · ' + fmt(d.totalCandidatos) + ' candidatos · ' +
      fmt(d.desistentes.length) + ' desistentes.</div>' +
      '<div class="sim-scroll" style="margin-top:6px"><table class="sim-tabela"><thead><tr>' +
      '<th>Convocação</th><th>Tipo</th><th class="n">Vagas</th><th class="n">Convocados</th>' +
      '<th>Configuração</th><th class="n">Avisos</th></tr></thead><tbody>';
    c.convocacoes.forEach(function (conv) {
      var cfg = conv.config || {};
      var r = conv.resumo || {};
      html += '<tr><td>' + esc(conv.nome || ('Convocação ' + conv.numero)) + '</td>' +
        '<td>' + esc(conv.tipo === 'T1_OFICIAL' ? 'T1 oficial' : 'simulada') + '</td>' +
        '<td class="n">' + fmt(r.totalVagas || 0) + '</td>' +
        '<td class="n">' + fmt(r.totalConvocados || 0) + '</td>' +
        '<td class="sim-mini">' + esc(METODOS[cfg.metodoTurmas] || '') + ' · ' +
        esc(ARREDONDAMENTOS[cfg.arredondamento] || '') + ' · mulheres ' + esc((cfg.percentuais || {}).mulheres || 0) + '% · ' +
        esc(BASES[cfg.baseReservaMulheres] || '') + '</td>' +
        '<td class="n">' + fmt((conv.avisos || []).length) + '</td></tr>';
    });
    if (!c.convocacoes.length) html += '<tr><td colspan="6" class="sim-vazio">Nenhuma convocação.</td></tr>';
    html += '</tbody></table></div>';

    html += '<h4>Regras e referências</h4><ul class="sim-mini" style="line-height:1.7">' +
      '<li><b>Item 12:</b> 25% das vagas de cada segmento (ampla, negros e PcD) reservadas a mulheres. A reserva é subcota interna, não quarta modalidade.</li>' +
      '<li><b>Item 61:</b> 5% das vagas para PcD. <b>Item 72:</b> 20% para negros. <b>Item 72.1:</b> arredondamento comercial.</li>' +
      '<li><b>Itens 70 e 73:</b> candidato PcD concorre à ampla e à reserva; a lista especial não consome vaga por si só.</li>' +
      '<li><b>Item 74:</b> negro aprovado dentro das vagas de ampla não é computado na reserva de negros.</li>' +
      '<li><b>Item 144:</b> negro concorre concomitantemente à ampla e à reserva.</li>' +
      '<li><b>Itens 71 e 76:</b> vagas de PcD/negros não ocupadas revertem para a ampla.</li>' +
      '<li><b>Item 155:</b> ordem de desempate já aplicada na classificação oficial; a simulação usa essa ordem por padrão.</li>' +
      '</ul>' +
      '<div class="sim-mini">Limitações: o edital não define o rateio de sobras da reserva de mulheres; adotou-se a reversão ao pool do próprio segmento. ' +
      'O edital não detalha a alternância do item 77 dentro de cada ato; a simulação publica blocos por segmento, como a T1 oficial. ' +
      'A reserva de mulheres depende de marcação manual porque os dados oficiais não trazem sexo.</div>' +
      '</div>';
    return html;
  }

  function executarAcao(acao, alvo) {
    var c = App.cenario;
    if (!c) return;
    switch (acao) {
      case 'salvar':
        sincronizarFormulario();
        persistirAtivo();
        renderStatus();
        toast('Cenário salvo neste navegador.', 'ok');
        break;
      case 'novo':
        App.cenario = criarNovoCenario(c.cidade, c.modo, 'Cenário ' + (App.cenarios.length + 1));
        App.convSelecionada = 'acumulado';
        App.comparacao = null;
        App.aba = 'config';
        persistirAtivo();
        render();
        toast('Novo cenário criado.', 'ok');
        break;
      case 'duplicar':
        sincronizarFormulario();
        App.cenario = E.clonarCenario(c, c.nome + ' (cópia)');
        App.convSelecionada = 'acumulado';
        App.comparacao = null;
        App.aba = 'config';
        persistirAtivo();
        render();
        toast('Cenário duplicado.', 'ok');
        break;
      case 'excluir':
        if (!window.confirm('Excluir o cenário "' + c.nome + '"? Esta ação não pode ser desfeita.')) return;
        App.cenarios = App.cenarios.filter(function (x) { return x.id !== c.id; });
        var cidade = c.cidade;
        var modo = c.modo;
        App.cenario = criarNovoCenario(cidade, modo, 'Cenário ' + (App.cenarios.length + 1));
        App.convSelecionada = 'acumulado';
        App.comparacao = null;
        App.aba = 'config';
        persistirAtivo();
        render();
        toast('Cenário excluído.', 'ok');
        break;
      case 'criar-t1':
        criarT1();
        break;
      case 'executar':
        executarConvocacao();
        break;
      case 'remover-ultima':
        removerUltima();
        break;
      case 'usar-restantes':
        usarRestantes();
        break;
      case 'usar-t2':
        usarT2();
        break;
      case 'ver-conv':
        var v = alvo.getAttribute('data-conv');
        App.convSelecionada = v === 'acumulado' ? 'acumulado' : Number(v);
        App.aba = 'resultados';
        render();
        break;
      case 'ir-convocacao':
        App.aba = 'convocacao';
        aplicarAba();
        break;
      case 'ir-config':
        App.aba = 'config';
        aplicarAba();
        break;
      case 'marcar':
        var pedido = alvo.getAttribute('data-pedido');
        var sexo = alvo.getAttribute('data-sexo');
        if (sexo) c.marcacoesSexo[pedido] = sexo;
        else delete c.marcacoesSexo[pedido];
        sincronizarSexoT1();
        marcarAlterado();
        renderMarcacoesLista();
        break;
      case 'marcar-busca-f':
        marcarBusca('F');
        break;
      case 'marcar-busca-m':
        marcarBusca('M');
        break;
      case 'limpar-marcas':
        if (!window.confirm('Limpar todas as marcações de sexo deste cenário?')) return;
        c.marcacoesSexo = {};
        sincronizarSexoT1();
        marcarAlterado();
        renderMarcacoesLista();
        toast('Marcações limpas.', 'ok');
        break;
      case 'aplicar-lote':
        aplicarLote();
        break;
      case 'comparar':
        compararCenariosUI();
        break;
      case 'abrir-cenario':
        abrirCenario(alvo.getAttribute('data-id'));
        break;
      case 'duplicar-cenario':
        duplicarCenario(alvo.getAttribute('data-id'));
        break;
      case 'excluir-cenario':
        excluirCenario(alvo.getAttribute('data-id'));
        break;
      case 'auditar':
        var busca = document.getElementById('sim-audit-busca');
        App.auditoriaBusca = busca ? busca.value : '';
        App.aba = 'auditoria';
        render();
        break;
      case 'limpar-auditoria':
        App.auditoriaBusca = '';
        App.aba = 'auditoria';
        render();
        break;
      case 'ir-cr':
        abrirModoOficial('cr-' + c.cidade, c.cidade);
        break;
      case 'ir-oficial':
        abrirModoOficial(alvo.getAttribute('data-anchor') || null);
        break;
      default:
        break;
    }
  }

  function onClick(ev) {
    var b = ev.target.closest('[data-acao]');
    if (b) {
      ev.preventDefault();
      executarAcao(b.getAttribute('data-acao'), b);
      return;
    }
    var aba = ev.target.closest('[data-aba]');
    if (aba) {
      ev.preventDefault();
      App.aba = aba.getAttribute('data-aba');
      aplicarAba();
    }
  }

  function onInput(ev) {
    var t = ev.target;
    if (t.id === 'sim-nome') {
      App.cenario.nome = t.value;
      marcarAlterado();
      renderStatus();
      return;
    }
    if (t.id === 'sim-marcas-busca') {
      App.marcasBusca = t.value;
      renderMarcacoesLista();
      return;
    }
    if (t.id === 'sim-filtro-nominal') { aplicarFiltroNominal(); return; }
    if (t.id === 'sim-filtro-restantes') { aplicarFiltroRestantes(); return; }
    if (t.id === 'sim-audit-busca') return;
    var campo = t.getAttribute('data-campo');
    if (!campo) return;
    if (campo === 'modo' || campo === 'usarVagasPorSegmento') return;
    aplicarCampo(t, false);
  }

  function onChange(ev) {
    var t = ev.target;
    if (t.id === 'sim-cidade') { trocarCidade(t.value); return; }
    var campo = t.getAttribute('data-campo');
    if (campo === 'modo') { trocarModo(t.value); return; }
    if (campo === 'usarVagasPorSegmento') {
      if (t.checked) {
        var plano = null;
        try { plano = E.calcularPlanoVagas(App.cenario.config); } catch (e) { plano = null; }
        var d = cidadeAtual();
        App.cenario.config.vagasPorSegmento = plano
          ? { AD: plano.segments[0].vagas, NEG: plano.segments[1].vagas, PCD: plano.segments[2].vagas }
          : { AD: d.vagas.AD, NEG: d.vagas.NEG, PCD: d.vagas.PCD };
      } else {
        App.cenario.config.vagasPorSegmento = null;
      }
      marcarAlterado();
      render();
      return;
    }
    if (campo === 'metodoTurmas') {
      aplicarCampo(t, true);
      marcarAlterado();
      render();
      return;
    }
    if (campo) { aplicarCampo(t, false); return; }
    if (t.hasAttribute('data-comparar-id')) {
      var id = t.getAttribute('data-comparar-id');
      if (t.checked) {
        if (App.comparar.indexOf(id) < 0) App.comparar.push(id);
      } else {
        App.comparar = App.comparar.filter(function (x) { return x !== id; });
      }
      return;
    }
    if (t.id === 'sim-filtro-mod' || t.id === 'sim-filtro-turma') {
      aplicarFiltroNominal();
    }
  }

  function onKeyDown(ev) {
    if (ev.key !== 'Enter') return;
    var t = ev.target;
    if (t.id === 'sim-audit-busca') {
      ev.preventDefault();
      App.auditoriaBusca = t.value;
      App.aba = 'auditoria';
      render();
    } else if (t.id === 'sim-marcas-busca') {
      ev.preventDefault();
      App.marcasBusca = t.value;
      renderMarcacoesLista();
    } else if (t.id === 'sim-nome') {
      ev.preventDefault();
      persistirAtivo();
      toast('Nome salvo.', 'ok');
    }
  }

  function trocarModo(novo) {
    var c = App.cenario;
    if (novo === c.modo) return;
    if (c.convocacoes.length && !window.confirm('Trocar o modo remove todas as convocações deste cenário. Continuar?')) {
      render();
      return;
    }
    var d = cidadeAtual();
    c.modo = novo;
    c.convocacoes = [];
    c.config = E.normalizarConfig(Object.assign({}, c.config, {
      modo: novo,
      vagasTotais: d.totalVagas,
      vagasPorSegmento: null
    }));
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    persistirAtivo();
    render();
    toast('Modo ' + novo + ' aplicado. Convocações reiniciadas.', 'ok');
  }

  function trocarCidade(id) {
    var c = App.cenario;
    if (id === c.cidade) return;
    if ((c.convocacoes.length || Object.keys(c.marcacoesSexo || {}).length) &&
        !window.confirm('Trocar a cidade remove as convocações e as marcações de sexo deste cenário. Continuar?')) {
      render();
      return;
    }
    var d = garantirDados()[id];
    c.cidade = id;
    c.convocacoes = [];
    c.marcacoesSexo = {};
    c.totalCandidatos = d.totalCandidatos;
    c.totalDesistentes = d.desistentes.length;
    c.config = configPadrao(d, c.modo);
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    persistirAtivo();
    render();
    toast('Cidade alterada para ' + d.nome + '.', 'ok');
  }

  function marcarBusca(sexo) {
    var input = document.getElementById('sim-marcas-busca');
    App.marcasBusca = input ? input.value : App.marcasBusca;
    var t = norm(App.marcasBusca);
    var d = cidadeAtual();
    var alvo = d.candidatos.filter(function (c) {
      if (!t) return true;
      return norm(c.nome).indexOf(t) >= 0 || c.pedido.indexOf(App.marcasBusca) >= 0 || String(c.classGeral) === App.marcasBusca;
    });
    if (!alvo.length) {
      toast('Nenhum candidato corresponde à busca.', 'erro');
      return;
    }
    if (alvo.length > 100 && !window.confirm('Marcar ' + alvo.length + ' candidatos como ' + (sexo === 'F' ? 'mulheres' : 'homens') + '? Continuar.')) return;
    alvo.forEach(function (c) { App.cenario.marcacoesSexo[c.pedido] = sexo; });
    sincronizarSexoT1();
    marcarAlterado();
    renderMarcacoesLista();
    toast(alvo.length + ' candidato(s) marcados como ' + (sexo === 'F' ? 'mulher' : 'homem') + '.', 'ok');
  }

  function aplicarLote() {
    var area = document.getElementById('sim-marcas-lote');
    if (!area) return;
    var ids = String(area.value || '').match(/\d+/g) || [];
    var d = cidadeAtual();
    var n = 0;
    ids.forEach(function (p) {
      if (d.porPedido[p]) {
        App.cenario.marcacoesSexo[p] = 'F';
        n++;
      }
    });
    area.value = '';
    sincronizarSexoT1();
    marcarAlterado();
    renderMarcacoesLista();
    toast(n + ' pedido(s) marcados como mulher.', n ? 'ok' : 'erro');
  }

  function compararCenariosUI() {
    persistirAtivo(true);
    var selecionados = App.comparar.map(function (id) {
      return App.cenarios.filter(function (c) { return c.id === id; })[0];
    }).filter(Boolean);
    if (selecionados.length < 2) {
      toast('Selecione pelo menos dois cenários para comparar.', 'erro');
      return;
    }
    App.comparacao = E.compararCenarios(selecionados);
    App.aba = 'cenarios';
    render();
  }

  function abrirCenario(id) {
    var cen = App.cenarios.filter(function (c) { return c.id === id; })[0];
    if (!cen) { toast('Cenário não encontrado.', 'erro'); return; }
    App.cenario = E.reidratarCenario(JSON.parse(JSON.stringify(cen)));
    App.cenario.config = E.normalizarConfig(App.cenario.config || {});
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    App.aba = 'config';
    try { window.localStorage.setItem(CHAVE_ATIVO, id); } catch (e) {}
    render();
    toast('Cenário aberto: ' + App.cenario.nome, 'ok');
  }

  function duplicarCenario(id) {
    var cen = App.cenarios.filter(function (c) { return c.id === id; })[0];
    if (!cen) { toast('Cenário não encontrado.', 'erro'); return; }
    var clone = E.clonarCenario(cen, cen.nome + ' (cópia)');
    App.cenario = clone;
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    App.aba = 'config';
    persistirAtivo();
    render();
    toast('Cenário duplicado.', 'ok');
  }

  function excluirCenario(id) {
    var cen = App.cenarios.filter(function (c) { return c.id === id; })[0];
    if (!cen) return;
    if (!window.confirm('Excluir o cenário "' + cen.nome + '"?')) return;
    App.cenarios = App.cenarios.filter(function (c) { return c.id !== id; });
    App.comparar = App.comparar.filter(function (x) { return x !== id; });
    if (App.cenario && App.cenario.id === id) {
      App.cenario = criarNovoCenario(cen.cidade, cen.modo, 'Cenário ' + (App.cenarios.length + 1));
      App.convSelecionada = 'acumulado';
      App.comparacao = null;
      App.aba = 'config';
    }
    persistirAtivo();
    render();
    toast('Cenário excluído.', 'ok');
  }

  function abrirModoSimulacao() {
    garantirDados();
    if (!App.cenario) carregarPersistidos();
    var cidbar = document.querySelector('.cidbar');
    if (cidbar) cidbar.hidden = true;
    document.querySelectorAll('.painel').forEach(function (p) { p.hidden = true; });
    var panel = document.getElementById('painel-simulacao');
    if (panel) panel.hidden = false;
    document.querySelectorAll('.modo').forEach(function (b) {
      var ativo = b.getAttribute('data-modo') === 'simulacao';
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-selected', ativo ? 'true' : 'false');
    });
    render();
    ligarEventos();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function abrirModoOficial(anchor, cidadeId) {
    var cid = cidadeId || (App.cenario ? App.cenario.cidade : 'fortaleza');
    var btn = document.querySelector('.cid[data-cid="' + cid + '"]');
    if (btn && !btn.classList.contains('ativo')) btn.click();
    var ativo = document.querySelector('.cid.ativo');
    var id = ativo ? ativo.getAttribute('data-cid') : cid;
    var cidbar = document.querySelector('.cidbar');
    if (cidbar) cidbar.hidden = false;
    document.querySelectorAll('.painel').forEach(function (p) {
      p.hidden = p.id !== 'painel-' + id;
    });
    var panel = document.getElementById('painel-simulacao');
    if (panel) panel.hidden = true;
    document.querySelectorAll('.modo').forEach(function (b) {
      var ativo = b.getAttribute('data-modo') === 'oficial';
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-selected', ativo ? 'true' : 'false');
    });
    window.dispatchEvent(new Event('resize'));
    if (anchor) {
      setTimeout(function () {
        var el = document.getElementById(anchor);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 140);
    }
  }

  function ligarEventos() {
    var panel = document.getElementById('painel-simulacao');
    if (!panel || panel.getAttribute('data-ligado') === '1') return;
    panel.setAttribute('data-ligado', '1');
    panel.addEventListener('click', onClick);
    panel.addEventListener('input', onInput);
    panel.addEventListener('change', onChange);
    panel.addEventListener('keydown', onKeyDown);
  }

  function init() {
    var modobar = document.querySelector('.modobar');
    if (modobar) {
      modobar.addEventListener('click', function (ev) {
        var b = ev.target.closest('.modo');
        if (!b) return;
        ev.preventDefault();
        if (b.getAttribute('data-modo') === 'simulacao') abrirModoSimulacao();
        else abrirModoOficial();
      });
    }
    ligarEventos();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
