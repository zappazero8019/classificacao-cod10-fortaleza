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
    filtros: { modalidade: '', turma: '', busca: '' },
    mensagem: null,
    timerSalvar: null,
    timerToast: null,
    inicializado: false
  };

  var MODOS = {
    A: 'Modo A — mantém a T1 oficial e simula a partir da T2',
    B: 'Modo B — simula desde a primeira turma pela classificação geral'
  };

  // Opções individuais por turma (a partir da T2). A opção "percentual"
  // preserva exatamente o comportamento já publicado.
  var FORMAS_TURMA = {
    percentual: 'Opção A — distribuição percentual atual',
    total: 'Opção B — informar quantidade total de convocados'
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

  function kpi(rotulo, valor, obs) {
    return '<div class="sim-kpi"><div class="rot">' + esc(rotulo) + '</div>' +
      '<div class="val">' + esc(valor) + '</div>' +
      (obs ? '<div class="obs">' + esc(obs) + '</div>' : '') + '</div>';
  }

  function badgeModalidade(seg) {
    var cls = seg === 'AD' ? 'ad' : seg === 'NEG' ? 'neg' : seg === 'PCD' ? 'pcd' : 'geral';
    var nome = seg === 'AD' ? 'Ampla' : seg === 'NEG' ? 'Negros' : seg === 'PCD' ? 'PcD' : seg;
    return '<span class="sim-badge ' + cls + '">' + esc(nome) + '</span>';
  }

  function badgeSub(sub) {
    var cls = sub === 'REMANESCENTE' ? 'rem' : sub === 'OFICIAL' ? 'oficial' : 'geral';
    var nome = sub === 'REMANESCENTE' ? 'Remanescente' : sub === 'OFICIAL' ? 'Oficial' : 'Geral';
    return '<span class="sim-badge ' + cls + '">' + esc(nome) + '</span>';
  }

  function campoNumero(rotulo, campo, valor, opts) {
    opts = opts || {};
    return '<div class="sim-campo"><label>' + esc(rotulo) + '</label>' +
      '<input type="number"' + (opts.disabled ? '' : ' data-campo="' + esc(campo) + '"') +
      ' value="' + esc(valor) + '"' + (opts.disabled ? ' disabled' : '') +
      (opts.min != null ? ' min="' + opts.min + '"' : '') +
      (opts.max != null ? ' max="' + opts.max + '"' : '') +
      (opts.step != null ? ' step="' + opts.step + '"' : '') + '>' +
      (opts.dica ? '<div class="dica">' + esc(opts.dica) + '</div>' : '') + '</div>';
  }

  function campoTexto(rotulo, campo, valor, opts) {
    opts = opts || {};
    return '<div class="sim-campo"><label>' + esc(rotulo) + '</label>' +
      '<input type="text" data-campo="' + esc(campo) + '" value="' + esc(valor) + '"' +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') + '>' +
      (opts.dica ? '<div class="dica">' + esc(opts.dica) + '</div>' : '') + '</div>';
  }

  function campoSelect(rotulo, campo, valor, opcoes, dica) {
    var html = '<div class="sim-campo"><label>' + esc(rotulo) + '</label>' +
      '<select data-campo="' + esc(campo) + '">';
    Object.keys(opcoes).forEach(function (k) {
      html += '<option value="' + esc(k) + '"' + (String(valor) === String(k) ? ' selected' : '') + '>' +
        esc(opcoes[k]) + '</option>';
    });
    return html + '</select>' + (dica ? '<div class="dica">' + esc(dica) + '</div>' : '') + '</div>';
  }

  function garantirDados() {
    if (!App.dados) App.dados = D.extrairDoDocumento(document);
    return App.dados;
  }

  function cidadeAtual() {
    return garantirDados()[App.cenario.cidade];
  }

  function contarT1(d) {
    var r = { AD: 0, NEG: 0, PCD: 0, total: 0 };
    (d.t1 || []).forEach(function (x) {
      var vaga = String(x.vaga || '');
      var seg = /NEG/.test(vaga) ? 'NEG' : /PCD/i.test(vaga) ? 'PCD' : 'AD';
      r[seg]++;
      r.total++;
    });
    return r;
  }

  function limitesDisponiveis(d, modo) {
    if (modo !== 'A') return {
      AD: d.vagas.AD, NEG: d.vagas.NEG, PCD: d.vagas.PCD, total: d.totalVagas, oficial: d.vagas
    };
    var t1 = (App.cenario && App.cenario.convocacoes || []).filter(function (c) {
      return c.tipo === 'T1_OFICIAL';
    })[0];
    if (t1) {
      var rest = E.vagasRestantes(d.vagas, [t1]);
      rest.oficial = d.vagas;
      return rest;
    }
    var t = contarT1(d);
    return {
      AD: Math.max(0, d.vagas.AD - t.AD),
      NEG: Math.max(0, d.vagas.NEG - t.NEG),
      PCD: Math.max(0, d.vagas.PCD - t.PCD),
      total: Math.max(0, d.totalVagas - t.total),
      oficial: d.vagas
    };
  }

  function configPadrao(d, modo) {
    var m = modo || 'B';
    var cfg = {
      cidade: d.id,
      modo: m,
      quantidadeTurmas: 1,
      quantidadeAmpla: limitesDisponiveis(d, m).AD,
      totalVagas: d.totalVagas,
      percentuais: { ampla: 75, negros: 20, pcd: 5 },
      observacao: ''
    };
    // Cenários NOVOS no Modo B passam a ter T1 explícita (oficial por padrão).
    // Cenários antigos salvos sem `t1` não recebem o campo: `limparLegado`
    // apenas normaliza o que já existe, preservando o comportamento legado.
    if (m === 'B') cfg.t1 = { usarOficial: true, total: 0 };
    return E.normalizarConfig(cfg);
  }

  /** Convocação da T1 usada pela prévia e pela geração no Modo B configurado. */
  function convocacaoT1(cfg, d) {
    var estado = E.estadoT1(cfg);
    if (estado.estado === 'oficial') {
      return E.criarConvocacaoT1(d.candidatos, {
        cidade: d.id, planoOficial: d.vagas
      });
    }
    if (estado.estado === 'manual') {
      return E.criarConvocacaoT1Manual(d.candidatos, cfg, {
        cidade: d.id,
        total: estado.total,
        vagasOficiais: d.vagas
      });
    }
    return null;
  }

  /** Base das turmas seguintes: saldo REAL por modalidade após a T1. */
  function baseAposT1(cfg, d) {
    var estado = E.estadoT1(cfg);
    if (cfg.modo !== 'B' || estado.estado === 'legado') return null;
    var t1 = convocacaoT1(cfg, d);
    var saldo = E.vagasRestantes(d.vagas, [t1]);
    return {
      estado: estado,
      t1: t1,
      saldo: saldo,
      base: E.planoPorSaldoReal(cfg, saldo, estado)
    };
  }

  function limparLegado(cenario) {
    if (!cenario) return cenario;
    // Cenários da versão anterior são reiniciados com as regras atuais.
    if (!/^2\./.test(String(cenario.versao || ''))) {
      cenario.convocacoes = [];
      var d = garantirDados()[cenario.cidade] || garantirDados().fortaleza;
      cenario.config = configPadrao(d, cenario.modo);
    }
    cenario.config = E.normalizarConfig(cenario.config || {});
    // Cenários antigos do Modo B não tinham `config.t1`. Ao carregá-los, a
    // interface passa a mostrar a T1 oficial marcada; o motor e os testes
    // legados (que chamam a API diretamente sem `t1`) permanecem inalterados.
    if (cenario.config.modo === 'B' && !cenario.config.t1) {
      cenario.config.t1 = { usarOficial: true, total: 0 };
    }
    cenario.cadastroReserva = E.normalizarVagasCR(cenario.cadastroReserva);
    return cenario;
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
          try { return limparLegado(E.desserializarCenario(x)); } catch (e) { return null; }
        }).filter(Boolean);
      }
      var ativo = window.localStorage.getItem(CHAVE_ATIVO);
      var achado = App.cenarios.filter(function (c) { return c.id === ativo; })[0];
      if (achado) App.cenario = E.reidratarCenario(JSON.parse(JSON.stringify(achado)));
    } catch (e) {
      App.cenarios = [];
      App.cenario = null;
    }
    if (!App.cenario || !garantirDados()[App.cenario.cidade]) {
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
      ? '<div class="sim-alerta ' + (App.mensagem.tipo === 'erro' ? 'erro' : App.mensagem.tipo === 'ok' ? 'ok' : 'info') +
        '" style="margin:0">' + esc(App.mensagem.texto) + '</div>'
      : '';
    box.innerHTML = '<div class="sim-inline" style="justify-content:space-between;align-items:flex-start">' +
      '<div><span class="sim-badge ' + (App.cenario.modo === 'A' ? 'oficial' : 'ok') + '">' +
      esc(MODOS[App.cenario.modo].split(' — ')[0]) + '</span> <b>' + esc(App.cenario.nome) + '</b> ' +
      '<span class="sim-mini">· ' + esc(d.nome) + ' · ' + App.cenario.convocacoes.length + ' convocação(ões) · ' +
      fmt(d.totalCandidatos) + ' candidatos</span></div>' +
      '<div class="sim-mini">salvo localmente</div></div>' + msg;
  }

  function shellHTML() {
    var c = App.cenario;
    var d = cidadeAtual();
    var cidades = Object.keys(garantirDados()).map(function (id) {
      var dd = garantirDados()[id];
      return '<option value="' + esc(id) + '"' + (id === c.cidade ? ' selected' : '') + '>' +
        esc(dd.nome) + '</option>';
    }).join('');
    return '<div class="sim-top">' +
      '<div class="sim-titulo"><h2>Simulação de convocações</h2>' +
      '<div class="sim-sub">Cenários independentes sobre a classificação oficial de ' + esc(d.nome) +
      '. As tabelas oficiais não são alteradas e cada candidato é convocado no máximo uma vez.</div></div>' +
      '<div class="sim-acoes">' +
      '<label class="sim-mini">Cidade <select id="sim-cidade" style="font:inherit;padding:5px 7px;border:1px solid #b9c8d8;border-radius:4px">' +
      cidades + '</select></label>' +
      '<input type="text" id="sim-nome" value="' + esc(c.nome) + '" aria-label="Nome do cenário" title="Nome do cenário">' +
      '<button type="button" class="sim-btn" data-acao="salvar">Salvar</button>' +
      '<button type="button" class="sim-btn" data-acao="novo">Novo</button>' +
      '<button type="button" class="sim-btn" data-acao="duplicar">Duplicar</button>' +
      '<button type="button" class="sim-btn perigo" data-acao="excluir">Excluir</button>' +
      '</div></div>' +
      '<div class="sim-nav">' +
      navBtn('config', 'Configuração') + navBtn('criterio', 'Critério de convocação') +
      navBtn('resultados', 'Resultados por turma') +
      navBtn('saldos', 'Saldos') + navBtn('cenarios', 'Cenários') + navBtn('auditoria', 'Auditoria') +
      '</div>' +
      '<div id="sim-status"></div>' +
      '<section class="sim-secao" data-secao="config">' + renderConfigSecao() + '</section>' +
      '<section class="sim-secao" data-secao="criterio">' + renderExplicacaoConvocacaoSecao() + '</section>' +
      '<section class="sim-secao" data-secao="resultados">' + renderResultadosSecao() + '</section>' +
      '<section class="sim-secao" data-secao="saldos">' + renderSaldosSecao() + '</section>' +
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
    aplicarFiltroNominal();
    atualizarPreviewConfig();
    atualizarPreviewCR();
    atualizarExplicacaoConvocacao();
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

  function renderExplicacaoConvocacaoSecao() {
    var html = '<div class="sim-card destaque"><h3>Como funciona o critério de convocação?</h3>' +
      '<p class="sim-sub">Esta é a metodologia desta simulação. A proporção aproximada de referência ' +
      '(75% / 20% / 5%) é uma premissa metodológica de projeção, baseada na distribuição dos blocos publicados ' +
      'na T1 oficial de Fortaleza. Ela não garante que a Administração adotará obrigatoriamente ' +
      'essa distribuição nas próximas convocações; os percentuais efetivamente usados vêm da configuração atual do cenário.</p>' +
      '<h4>1. Proporção de referência por segmento</h4>' +
      '<p class="sim-inline"><span class="sim-badge ad">AD — Ampla Concorrência — 75%</span>' +
      '<span class="sim-badge neg">NEG — Candidatos Negros — 20%</span>' +
      '<span class="sim-badge pcd">PCD — Pessoas com Deficiência — 5%</span></p>' +
      '<p class="sim-sub">A T1 oficial serve como referência histórica dessa premissa. A proporção não deve ser confundida com a distribuição efetiva das vagas da T1: a convocação publicada é preservada conforme a vaga indicada, e o bloco de publicação não define, por si só, a modalidade efetiva.</p>' +
      '<p class="sim-sub">Composição da T1 oficial por bloco publicado: AD 283 (75,47%), NEG 75 (20,00%) e PCD 17 (4,53%); total 375 (100%).</p>' +
      '<p class="sim-sub">Esses números são os blocos publicados, não as vagas efetivamente consumidas: a modalidade efetiva depende da vaga ocupada. Eles fundamentam a premissa aproximada de 75% / 20% / 5%, sem comprovar que a Administração repetirá essa distribuição.</p>' +
      '<h4>2. Aplicação da proporção às turmas</h4>' +
      '<p>A proporção de referência pode orientar a repartição planejada das turmas intermediárias e da T1 manual, conforme o modo de operação e a configuração escolhida. Quando a turma é destinada a completar os saldos restantes, prevalecem os quantitativos efetivamente disponíveis por modalidade. Nas turmas intermediárias e nos rateios com total informado, NEG e PCD usam arredondamento comercial e a ampla absorve o resíduo, fechando exatamente o total planejado:</p>' +
      '<div class="sim-scroll" style="max-height:none"><table class="sim-tabela"><thead><tr>' +
      '<th>Total da turma</th><th class="n">Ampla</th><th class="n">Negros</th><th class="n">PCD</th>' +
      '</tr></thead><tbody>' +
      '<tr><td>40</td><td class="n">30</td><td class="n">8</td><td class="n">2</td></tr>' +
      '<tr><td>75</td><td class="n">56</td><td class="n">15</td><td class="n">4</td></tr>' +
      '<tr><td>100</td><td class="n">75</td><td class="n">20</td><td class="n">5</td></tr>' +
      '<tr><td>150</td><td class="n">112</td><td class="n">30</td><td class="n">8</td></tr>' +
      '</tbody></table></div>' +
      '<p class="sim-sub">Quando a última turma é configurada para completar vagas restantes, ou quando o cenário já parte de uma T1 configurada no Modo B, as turmas seguintes herdam os saldos efetivos por modalidade e podem não seguir a proporção de referência.</p>' +
      '<p class="sim-sub" id="sim-criterio-config-atual"></p>' +
      '<h4>3. Segmento de pertencimento e modalidade efetiva</h4>' +
      '<ol>' +
      '<li><b>Composição por segmento de pertencimento:</b> identidade e elegibilidade declaradas na classificação oficial.</li>' +
      '<li><b>Vagas efetivamente ocupadas:</b> modalidade AD, NEG ou PCD da vaga realmente preenchida.</li>' +
      '</ol>' +
      '<p>Um candidato negro com nota suficiente para a ampla continua pertencendo ao segmento negro na análise de composição. Ao ocupar vaga de ampla, porém, não consome vaga reservada NEG e sua vaga efetiva é contabilizada como AD. Portanto, a quantidade de candidatos negros em uma lista não é a quantidade de vagas da reserva NEG. O mesmo princípio se aplica, no que couber, a candidatos PcD convocados pela ampla.</p>' +
      '<h4>4. Como a classificação é considerada</h4>' +
      '<ol>' +
      '<li>Os candidatos são analisados pela classificação geral, da maior para a menor nota, respeitando os critérios de desempate.</li>' +
      '<li>A alocação observa a classificação, a elegibilidade e a modalidade efetiva da vaga.</li>' +
      '<li>Candidatos negros e PcD com classificação suficiente para aprovação pela ampla são convocados pela ampla, sem consumir vaga reservada.</li>' +
      '<li>As vagas reservadas são destinadas aos próximos candidatos elegíveis de cada modalidade.</li>' +
      '<li>Quando falta candidato em uma modalidade, o sistema aplica as regras de remanejamento já existentes e informa as vagas não preenchidas.</li>' +
      '</ol>' +
      '<h4>5. Percentuais e arredondamento</h4>' +
      '<ul>' +
      '<li>Os percentuais efetivamente usados vêm da configuração atual do cenário; 75% / 20% / 5% é a premissa de referência.</li>' +
      '<li>Nas distribuições proporcionais do Modo B, nos rateios entre turmas e na CR-1, NEG e PCD usam arredondamento comercial. No Modo A, NEG e PCD partem dos respectivos saldos reais após a T1 oficial.</li>' +
      '<li>No Modo B livre e na CR-1, a ampla fica com o resíduo e a soma das três modalidades é exatamente o total de vagas. No Modo B legado, a ampla informada serve de referência para calcular NEG e PCD. No Modo A, a ampla respeita o saldo disponível após a T1 oficial.</li>' +
      '<li>Quando a última turma completa saldos ou quando há T1 configurada no Modo B, prevalecem os saldos efetivos por modalidade, sem reaplicar automaticamente a proporção de referência.</li>' +
      '<li>A convocação extra CR-1 reutiliza os percentuais configurados no cenário e não possui percentuais independentes, sem recalcular T1, T2 ou T3.</li>' +
      '</ul>' +
      '<h4>6. Modo A e Modo B</h4>' +
      '<ul>' +
      '<li><b>Modo A:</b> mantém a alocação histórica por turma, preservando a T1 oficial.</li>' +
      '<li><b>Modo B:</b> faz a alocação global e divide os candidatos entre as turmas, preservando a continuidade da classificação.</li>' +
      '<li>A configuração da T1 no Modo B pode preservar a T1 oficial ou informar uma T1 manual. A premissa percentual não altera essas opções nem as regras de alocação.</li>' +
      '</ul>' +
      '<h4>7. Participação das candidatas</h4>' +
      '<p>O modelo não estabelece uma quarta reserva percentual independente. Os dados oficiais utilizados não permitem identificar esse recorte quantitativamente, e o simulador não infere essa informação pelo nome dos candidatos. Isso é uma limitação dos dados e uma premissa metodológica da simulação, não uma afirmação de regra legal universal.</p>' +
      '<h4>8. Distribuição individual por turma (a partir da T2)</h4>' +
      '<ul>' +
      '<li><b>Opção A:</b> mantém exatamente a distribuição percentual já usada para aquela turma.</li>' +
      '<li><b>Opção B:</b> você informa apenas o total de convocados da turma; ampla, negros e PcD são repartidos pelos percentuais com arredondamento comercial, respeitando os saldos disponíveis.</li>' +
      '<li><b>Última turma — completar vagas restantes:</b> herda o saldo real de cada modalidade sem ultrapassá-lo. A opção só se aplica à última turma; em outra posição é ignorada e informada em aviso.</li>' +
      '<li>Quando o total informado não cabe nos saldos ou não há candidato elegível suficiente, a diferença entre planejado, ofertado e efetivamente convocado é informada nos resultados, por modalidade.</li>' +
      '<li>São hipóteses de simulação, não regra oficial do edital: não alteram T1, CR-1, classificação, desempate, elegibilidade, remanejamento, já convocados ou desistentes.</li>' +
      '</ul>' +
      alerta('info', 'Convocação extra CR-1',
        'A CR-1 é adicional: reutiliza os percentuais configurados no cenário, sem percentuais independentes, e não altera as convocações imediatas.') +
      '</div>';
    return html;
  }

  function atualizarExplicacaoConvocacao() {
    var box = document.getElementById('sim-criterio-config-atual');
    if (!box || !App.cenario) return;
    var cfg = E.normalizarConfig(App.cenario.config);
    box.textContent = 'Configuração atual deste cenário: AD ' + pct(cfg.percentuais.ampla) +
      ' · NEG ' + pct(cfg.percentuais.negros) + ' · PCD ' + pct(cfg.percentuais.pcd) +
      '. Se você alterou os percentuais, estes são os valores efetivamente usados.';
  }

  /** Números das turmas que podem ser configuradas individualmente (a partir da T2). */
  function turmasConfiguraveis(cfg) {
    var primeiro = cfg.modo === 'A' ? 2 : 1;
    var nums = [];
    for (var n = 2; n < primeiro + cfg.quantidadeTurmas && n <= 99; n++) nums.push(n);
    return nums;
  }

  /** Ajustes individuais ativos, inclusive total zero (que será invalidado na geração). */
  function temAjustesTurmas(cfg) {
    var t = (cfg && cfg.turmas) || {};
    return Object.keys(t).some(function (chave) {
      var numero = parseInt(chave, 10) || 0;
      var x = t[chave];
      return numero >= 2 && !!x && (x.forma === 'total' || !!x.finalizar);
    });
  }

  /** Controles individuais por turma, reutilizando os helpers e classes existentes. */
  function renderTurmasLista(cfg) {
    var nums = turmasConfiguraveis(cfg);
    if (!nums.length) {
      return alerta('info', 'Sem turmas para configurar',
        cfg.modo === 'B' && E.estadoT1(cfg).estado !== 'legado'
          ? 'A T1 já tem configuração própria; informe ao menos 2 turmas para ajustar a T2 em diante.'
          : 'No Modo B a T1 é simulada pela classificação geral; configure ao menos 2 turmas para ajustar a T2 em diante.');
    }
    var ultimo = nums[nums.length - 1];
    var html = '';
    nums.forEach(function (n) {
      var t = (cfg.turmas && cfg.turmas[String(n)]) || { forma: 'percentual', total: 0, finalizar: false };
      html += '<h4>Turma T' + n + '</h4><div class="sim-grid estreito">' +
        campoSelect('Distribuição', 'turmas.' + n + '.forma', t.forma, FORMAS_TURMA, FORMAS_TURMA[t.forma]) +
        (t.forma === 'total'
          ? campoNumero('Total de convocados', 'turmas.' + n + '.total', t.total,
            { min: 1, max: 100000, dica: 'Total informado para esta turma; ampla, negros e PcD saem dos percentuais. Informe um valor maior que zero; zero não é permitido.' })
          : '') +
        '<label class="sim-check"><input type="checkbox" data-campo="turmas.' + n + '.finalizar"' +
        (t.finalizar ? ' checked' : '') + '> Última turma — completar vagas restantes</label>' +
        (t.finalizar && n !== ultimo
          ? alerta('aviso', 'Opção ignorada',
            ['A opção só se aplica à última turma (T' + ultimo + '); em T' + n + ' será ignorada.'])
          : '') +
        '</div>';
    });
    return html;
  }

  function renderTurmasSecao(cfg) {
    return '<div class="sim-card" id="sim-turmas-card"><h3>Distribuição por turma — a partir da T2</h3>' +
      '<p class="sim-sub">Cada turma pode manter a distribuição percentual atual (Opção A) ou informar apenas ' +
      'o total de convocados (Opção B), repartido pelos percentuais com o mesmo arredondamento comercial. ' +
      'A opção de última turma completa os saldos reais de ampla, negros e PcD, sem ultrapassá-los. ' +
      'Se houver diferença entre o planejado e o efetivo, ela é informada após gerar.</p>' +
      '<div id="sim-turmas-lista">' + renderTurmasLista(cfg) + '</div>' +
      '<div id="sim-preview-turmas"></div></div>';
  }

  /** Recria os controles por turma após alterar a quantidade de turmas ou a forma. */
  function atualizarListaTurmas() {
    var lista = document.getElementById('sim-turmas-lista');
    if (!lista || !App.cenario) return;
    lista.innerHTML = renderTurmasLista(E.normalizarConfig(App.cenario.config));
  }

  /** Card da T1 no Modo B. No Modo A a T1 oficial permanece obrigatória. */
  function renderT1Secao(cfg, d) {
    if (cfg.modo !== 'B') return '';
    var estado = E.estadoT1(cfg);
    var oficial = estado.estado === 'oficial';
    var legado = estado.estado === 'legado';
    var limite = E.inteiro(cfg.totalVagas, 0) || E.inteiro(d.totalVagas, 0);
    var html = '<div class="sim-card" id="sim-t1-card"><h3>Primeira turma (T1) — Modo B</h3>' +
      '<p class="sim-sub">A T1 pode preservar a convocação oficial ou ser simulada com um total informado. ' +
      'Em ambos os casos ela é alocada primeiro; T2 em diante partem do saldo efetivo e nenhum convocado é repetido.</p>' +
      '<label class="sim-check"><input type="checkbox" data-campo="t1.usarOficial"' +
      (oficial ? ' checked' : '') + '> Usar T1 oficial</label>';
    if (oficial) {
      html += '<div class="sim-grid" style="margin-top:10px">' +
        campoNumero('Total de convocados da T1 (oficial)', 't1.total', contarT1(d).total, {
          disabled: true,
          dica: 'Quantitativo publicado da T1. Não é recalculado nem editável enquanto esta opção estiver marcada.'
        }) + '</div>';
      html += alerta('ok', 'T1 oficial preservada', [
        'Os ' + fmt(contarT1(d).total) + ' convocados oficiais e sua distribuição por modalidade não são recalculados.',
        'Se houver total manual armazenado, ele é ignorado enquanto esta opção estiver marcada.'
      ]);
    } else {
      html += '<div class="sim-grid" style="margin-top:10px">' +
        campoNumero('Total de convocados da T1', 't1.total', estado.total,
          { min: 1, max: limite, dica: 'O total é repartido pelos percentuais acima com arredondamento comercial; a ampla absorve o resíduo. Informe um valor maior que zero.' }) +
        '</div>';
      if (legado) {
        html += alerta('info', 'Modo legado preservado', [
          'Este cenário foi salvo sem configuração de T1. Nada muda até você marcar a opção ou informar o total manual.'
        ]);
      }
    }
    return html + '</div>';
  }

  function renderConfigSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    var cfg = c.config;
    var cr = c.cadastroReserva || E.normalizarVagasCR();
    var limites = limitesDisponiveis(d, c.modo);
    var t1 = contarT1(d);
    var dicaTurmas = c.modo === 'A'
      ? 'No Modo A são turmas adicionais à T1 oficial: 1 = T2; 2 = T2 e T3; 3 = T2, T3 e T4.'
      : 'No Modo B a contagem começa na T1 simulada: 1 = T1; 2 = T1 e T2; 3 = T1, T2 e T3.';
    var html = '<div class="sim-card destaque"><h3>Configuração da simulação</h3>' +
      '<p class="sim-sub">A ORDEM É SEMPRE A DA CLASSIFICAÇÃO GERAL OFICIAL (maior nota para menor nota). ' +
      (c.modo === 'A'
        ? 'No Modo A, negros e PcD usam o saldo real de cada modalidade após a T1 oficial; os percentuais repartem as turmas intermediárias e a última fecha os saldos.'
        : 'No Modo B livre, você informa o total de vagas do concurso; os percentuais distribuem ampla, negros e PcD com arredondamento comercial e soma exata.') +
      ' A partir da T2, cada turma pode manter essa distribuição ou informar um total próprio, conforme o card abaixo.</p>' +
      '<div class="sim-grid">' +
      campoSelect('Modo', 'modo', c.modo, MODOS, MODOS[c.modo]) +
      campoNumero('Turmas simuladas', 'quantidadeTurmas', cfg.quantidadeTurmas,
        { min: 1, max: 99, dica: dicaTurmas }) +
      (c.modo === 'B'
        ? campoNumero('Total de vagas do concurso', 'totalVagas', cfg.totalVagas,
          { min: 0, max: 100000, dica: 'Total hipotético; pode diferir das ' + fmt(d.totalVagas) + ' vagas do edital. Use 0 para o modo legado pela ampla.' }) +
          (cfg.totalVagas > 0 ? '' : campoNumero('Convocados da AMPLA (legado)', 'quantidadeAmpla', cfg.quantidadeAmpla,
            { min: 0, dica: 'Modo legado: negros e PcD derivados da ampla.' }))
        : campoNumero('Convocados da AMPLA', 'quantidadeAmpla', cfg.quantidadeAmpla,
          { min: 0, max: limites.AD, dica: 'Limite disponível: ' + fmt(limites.AD) + ' vagas de ampla.' })) +
      campoNumero('Ampla (%)', 'percentuais.ampla', cfg.percentuais.ampla,
        { min: 0, max: 100, step: '0.01', dica: 'Padrão: 75%.' }) +
      campoNumero('Negros (%)', 'percentuais.negros', cfg.percentuais.negros,
        { min: 0, max: 100, step: '0.01', dica: 'Padrão: 20%.' }) +
      campoNumero('PcD (%)', 'percentuais.pcd', cfg.percentuais.pcd,
        { min: 0, max: 100, step: '0.01', dica: 'Padrão: 5%.' }) +
      campoTexto('Observação (opcional)', 'observacao', cfg.observacao || '') +
      '</div><div id="sim-preview"></div>' +
      '<div class="sim-inline" style="margin-top:10px">' +
      '<button type="button" class="sim-btn primario" data-acao="gerar">Gerar simulação</button>' +
      '<button type="button" class="sim-btn" data-acao="limpar">Limpar convocações</button>' +
      '<button type="button" class="sim-btn" data-acao="ir-criterio">Entender o critério</button>' +
      '</div></div>';

    html += renderT1Secao(E.normalizarConfig(cfg), d);
    html += renderTurmasSecao(E.normalizarConfig(cfg));

    html += '<div class="sim-card" id="sim-cr-card"><h3>Nova convocação — Cadastro de Reserva</h3>' +
      '<p class="sim-sub">Convocação adicional <b>CR-1</b>. Informe as vagas solicitadas por modalidade; o total é calculado automaticamente. ' +
      'A distribuição usa obrigatoriamente os percentuais da configuração atual do cenário (' +
      pct(cfg.percentuais.ampla) + ' / ' + pct(cfg.percentuais.negros) + ' / ' + pct(cfg.percentuais.pcd) +
      '), com o mesmo arredondamento comercial. T1, T2 e T3 não são recalculadas.</p>' +
      '<div class="sim-grid">' +
      campoNumero('Ampla — AD', 'cadastroReserva.AD', cr.AD, { min: 0, max: 100000, dica: 'Vagas de ampla solicitadas na CR.' }) +
      campoNumero('Negros — NEG', 'cadastroReserva.NEG', cr.NEG, { min: 0, max: 100000, dica: 'Vagas reservadas a negros solicitadas na CR.' }) +
      campoNumero('PcD — PCD', 'cadastroReserva.PCD', cr.PCD, { min: 0, max: 100000, dica: 'Vagas reservadas a PcD solicitadas na CR.' }) +
      '</div><div id="sim-cr-total" class="sim-mini"></div><div id="sim-cr-preview"></div>' +
      '<div class="sim-inline" style="margin-top:10px">' +
      '<button type="button" class="sim-btn primario" data-acao="gerar-cr">Adicionar CR-1</button>' +
      '<button type="button" class="sim-btn" data-acao="remover-cr">Remover CR-1</button>' +
      '</div></div>';

    html += '<div class="sim-card"><h3>Base oficial — ' + esc(d.nome) + '</h3>' +
      '<div class="sim-kpis">' +
      kpi('Vagas do edital', fmt(d.totalVagas), fmt(d.vagas.AD) + ' ampla / ' + fmt(d.vagas.NEG) + ' negros / ' + fmt(d.vagas.PCD) + ' PcD') +
      kpi('T1 oficial', fmt(t1.total), 'preservada integralmente') +
      kpi('Disponível na geração', fmt(c.modo === 'B' && cfg.totalVagas > 0 ? cfg.totalVagas : limites.total),
        c.modo === 'A' ? 'após a T1 oficial' : (cfg.totalVagas > 0 ? 'total informado (modo livre)' : 'desde a primeira turma')) +
      kpi('Candidatos', fmt(d.totalCandidatos), fmt(d.desistentes.length) + ' desistentes') +
      '</div>' +
      alerta('info', 'Regras aplicadas',
        'Ao gerar, as convocações anteriores são recalculadas com a configuração atual. ' +
        (c.modo === 'A'
          ? 'O limite oficial é respeitado e a última turma fecha o saldo real de cada modalidade.'
          : 'O total informado define as vagas; os percentuais e o arredondamento comercial garantem soma exata.') +
        ' As opções individuais por turma não alteram a classificação, o desempate, a elegibilidade, o remanejamento nem os já convocados/desistentes. ' +
        'Nenhum candidato é convocado duas vezes.') +
      '</div>';
    return html;
  }

  /** Prévia das cotas por turma usando exatamente o planejamento do motor. */
  function atualizarPreviewTurmas(cfg, base, opcoes) {
    var box = document.getElementById('sim-preview-turmas');
    if (!box) return;
    if (!base) { box.innerHTML = ''; return; }
    opcoes = opcoes || {};
    var primeiro = opcoes.primeiro != null ? opcoes.primeiro : (cfg.modo === 'A' ? 2 : 1);
    var divisao;
    try {
      divisao = E.planejarTurmas(cfg, base, primeiro, {
        quantidade: opcoes.quantidade,
        planejamento: opcoes.planejamento
      });
    } catch (e) {
      box.innerHTML = alerta('erro', 'Prévia por turma', e && e.message ? e.message : 'Não foi possível calcular as turmas.');
      return;
    }
    var html = '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Turma</th><th>Origem das cotas</th><th class="n">Planejado</th><th class="n">Ofertado</th>' +
      '<th class="n">AD</th><th class="n">NEG</th><th class="n">PCD</th></tr></thead><tbody>';
    divisao.turmas.forEach(function (t) {
      var origem = E.origemTurma(t, cfg);
      if (opcoes.planejamento === 'por-saldo' && t.forma === 'percentual') {
        origem = base.origem || 'saldo real por modalidade após a T1 + percentuais';
      }
      html += '<tr><td><b>T' + t.numero + '</b></td><td>' + esc(origem || '—') + '</td>' +
        '<td class="n">' + fmt(t.planejado) + '</td><td class="n">' + fmt(t.total) + '</td>' +
        '<td class="n">' + fmt(t.vagas.AD) + '</td><td class="n">' + fmt(t.vagas.NEG) + '</td>' +
        '<td class="n">' + fmt(t.vagas.PCD) + '</td></tr>';
    });
    html += '</tbody></table></div>';
    if (divisao.avisos.length) html += alerta('aviso', 'Ajustes no planejamento das turmas', divisao.avisos);
    box.innerHTML = html;
  }

  function atualizarPreviewConfig() {
    var box = document.getElementById('sim-preview');
    if (!box || !App.cenario) return;
    var d = cidadeAtual();
    var cfg = E.normalizarConfig(App.cenario.config);
    var limites = limitesDisponiveis(d, App.cenario.modo);
    var validacao = E.validarConfig(cfg, { vagasOficiais: d.vagas });
    if (!validacao.ok) {
      box.innerHTML = alerta('erro', 'Configuração inválida', validacao.erros);
      atualizarPreviewTurmas(cfg, null);
      return;
    }
    var estado = E.estadoT1(cfg);
    var t1Info = null;
    var livre = cfg.modo === 'B' && cfg.totalVagas > 0;
    var base;
    var opcoesTurmas = null;
    if (cfg.modo === 'B' && estado.estado !== 'legado') {
      try {
        t1Info = baseAposT1(cfg, d);
      } catch (e) {
        box.innerHTML = alerta('erro', 'Prévia da T1', e && e.message ? e.message : 'Não foi possível calcular a T1.');
        atualizarPreviewTurmas(cfg, null);
        return;
      }
      base = t1Info.base;
      opcoesTurmas = {
        primeiro: 2,
        quantidade: Math.max(0, cfg.quantidadeTurmas - 1),
        planejamento: 'por-saldo'
      };
    } else if (cfg.modo === 'A') {
      base = E.calcularPlanoPorSaldo(cfg, { vagasDisponiveis: limites });
    } else if (livre) {
      base = E.calcularVagasPorModalidade(cfg);
    } else {
      base = E.calcularVagasPorModalidade(cfg, { vagasDisponiveis: limites });
    }
    var porSaldo = !!t1Info || cfg.modo === 'A';
    var detalheNEG = porSaldo
      ? ' · Negros: ' + fmt(base.NEG) + ' (saldo real)'
      : ' · Negros: ' + fmt(base.NEG) + ' (' + pct(base.percentuais.negros) + ' do total)';
    var detalhePCD = porSaldo
      ? ' · PcD: ' + fmt(base.PCD) + ' (saldo real)'
      : ' · PcD: ' + fmt(base.PCD) + ' (' + pct(base.percentuais.pcd) + ' do total)';
    var inicio;
    if (t1Info) {
      var planejadoT1 = estado.estado === 'oficial'
        ? E.inteiro(t1Info.t1.resumo && t1Info.t1.resumo.totalVagasPlano, E.inteiro(t1Info.t1.resumo && t1Info.t1.resumo.totalConvocados, 0))
        : E.inteiro(estado.total, 0);
      inicio = 'T1 ' + (estado.estado === 'oficial' ? 'oficial' : 'manual') + ': ' +
        fmt(E.inteiro(t1Info.t1.resumo && t1Info.t1.resumo.totalConvocados, 0)) + ' efetivo(s) de ' +
        fmt(planejadoT1) + ' planejado(s) · Saldo real pós-T1: AD ' + fmt(base.AD) +
        ' / NEG ' + fmt(base.NEG) + ' / PCD ' + fmt(base.PCD);
    } else {
      inicio = livre
        ? 'Total informado: ' + fmt(cfg.totalVagas)
        : (cfg.modo === 'A' ? 'Ampla informada: ' : 'Ampla informada (legado): ') + fmt(base.AD);
    }
    var texto = inicio + ' · Ampla: ' + fmt(base.AD) + detalheNEG + detalhePCD +
      ' · Total das modalidades: ' + fmt(base.total) +
      (base.avisos.length ? ' · ' + base.avisos.join(' ') : '');
    box.innerHTML = alerta('ok', 'Plano calculado', texto);
    atualizarPreviewTurmas(cfg, base, opcoesTurmas);
  }

  function atualizarPreviewCR() {
    var totalBox = document.getElementById('sim-cr-total');
    var box = document.getElementById('sim-cr-preview');
    if (!totalBox || !box || !App.cenario) return;
    var cr = E.normalizarVagasCR(App.cenario.cadastroReserva);
    var cfg = E.normalizarConfig(App.cenario.config);
    var total = cr.AD + cr.NEG + cr.PCD;
    totalBox.innerHTML = '<b>Total solicitado: ' + fmt(total) + '</b>';
    if (!total) {
      box.innerHTML = alerta('info', 'CR-1', 'Informe ao menos uma vaga para calcular a distribuição.');
      return;
    }
    var partes = E.distribuirSegmentos(total, cfg.percentuais, 'comercial');
    var texto = 'Com os percentuais da configuração (' + pct(cfg.percentuais.ampla) + ' / ' +
      pct(cfg.percentuais.negros) + ' / ' + pct(cfg.percentuais.pcd) + '), a CR ficará com AD ' + fmt(partes[0]) +
      ' · NEG ' + fmt(partes[1]) + ' · PCD ' + fmt(partes[2]) + ' (soma exata: ' + fmt(total) + ').';
    if (partes[0] !== cr.AD || partes[1] !== cr.NEG || partes[2] !== cr.PCD) {
      texto += ' Os valores informados serão ajustados a essa distribuição para preservar os percentuais.';
    }
    box.innerHTML = alerta('ok', 'Distribuição da CR-1', texto);
  }

  function renderResultadosSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    if (!c.convocacoes.length) {
      return '<div class="sim-card">' + alerta('info', 'Nenhuma simulação gerada',
        'Ajuste a configuração e clique em “Gerar simulação”.') +
        '<button type="button" class="sim-btn" data-acao="ir-config">Ir para configuração</button></div>';
    }
    var acum = E.controleAcumulado({
      vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: c.convocacoes
    });
    var duplicados = encontrarDuplicados(c);
    var convCR = (c.convocacoes || []).filter(function (conv) { return conv.tipo === 'CR'; });
    var temCR = convCR.length > 0;
    var html = '<div class="sim-card"><h3>Visão consolidada</h3><div class="sim-kpis">' +
      kpi('Convocados', fmt(acum.totais.t1 + acum.totais.simuladas + acum.totais.cr),
        c.modo === 'A' ? 'T1 oficial + simuladas + CR' : 'todas as turmas + CR') +
      kpi('Simuladas', fmt(acum.totais.simuladas),
        (c.convocacoes.length - convCR.length) + ' convocação(ões) imediata(s)') +
      (temCR ? kpi('CR-1', fmt(acum.totais.cr), 'convocação adicional') : '') +
      kpi('Saldo de vagas', fmt(acum.totais.saldo), 'limite oficial por modalidade') +
      kpi('Duplicidades', fmt(duplicados.length), duplicados.length ? 'revisar resultados' : 'nenhuma') +
      '</div>' + (duplicados.length
        ? alerta('erro', 'Duplicidades detectadas', 'Pedidos repetidos: ' + duplicados.join(', '))
        : '') + renderControle(acum) + '</div>';

    // Com CR, o recálculo de posições é limitado à própria CR: T1/T2/T3
    // permanecem com os textos já gerados, consultáveis independentemente.
    var posicoes = E.aplicarPosicoesPorSegmento(c, {
      vagasOficiais: d.vagas, candidatos: d.candidatos, preservarConvocacoes: temCR
    });
    html += '<div class="sim-card"><h3>Histórico e turmas</h3>' + renderHistorico(c) + '</div>';
    if (temCR) html += renderSecaoCR(convCR[0], posicoes);
    html += renderConvocados(c, posicoes);
    html += '<div class="sim-card"><h3>Não convocados</h3>' + renderNaoConvocados(c, d) + '</div>';
    html += '<div class="sim-card"><h3>Desistentes</h3>' + renderDesistentes(d) + '</div>';
    return html;
  }

  function encontrarDuplicados(c) {
    var vistos = {};
    var duplicados = [];
    (c.convocacoes || []).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) {
        var p = String(a.pedido);
        if (vistos[p] && duplicados.indexOf(p) < 0) duplicados.push(p);
        vistos[p] = true;
      });
    });
    return duplicados;
  }

  function renderSecaoCR(conv, posicoes) {
    var r = conv.resumo || {};
    var solicitadas = r.solicitadas || conv.solicitadas || { AD: 0, NEG: 0, PCD: 0 };
    var totalSolicitado = solicitadas.AD + solicitadas.NEG + solicitadas.PCD;
    var alocados = (conv.alocados || []).slice().sort(function (a, b) {
      return (a.classGeral - b.classGeral) || (a.ordem - b.ordem);
    });
    var html = '<div class="sim-card" id="sim-cr-resultado"><h3>Convocação adicional — CR-1</h3>' +
      '<p class="sim-sub">Resultado separado. Somente candidatos não convocados nas vagas imediatas entram nesta ' +
      'convocação; T1, T2 e T3 não são reprocessadas nem alteradas.</p>' +
      '<div class="sim-kpis">' +
      kpi('Solicitadas', fmt(totalSolicitado), 'AD ' + fmt(solicitadas.AD) + ' · NEG ' + fmt(solicitadas.NEG) + ' · PCD ' + fmt(solicitadas.PCD)) +
      kpi('Convocadas', fmt(r.totalConvocados != null ? r.totalConvocados : alocados.length), 'turma CR-1') +
      kpi('Preenchidas', fmt(r.preenchidas != null ? r.preenchidas : alocados.length), 'por modalidade') +
      kpi('Não preenchidas', fmt(r.naoPreenchidas || 0), 'saldo não ofertado') +
      kpi('Total', fmt(alocados.length), 'convocados na CR-1') +
      '</div>' +
      '<div class="sim-scroll"><table class="sim-tabela"><thead><tr><th>Modalidade</th>' +
      '<th class="n">Solicitadas</th><th class="n">Convocadas</th><th class="n">Preenchidas</th>' +
      '<th class="n">Não preenchidas</th><th class="n">Remanejadas</th></tr></thead><tbody>';
    (r.porSegmento || []).forEach(function (s) {
      html += '<tr><td>' + badgeModalidade(s.id) + '</td><td class="n">' + fmt(s.solicitadas) +
        '</td><td class="n">' + fmt(s.convocadas) + '</td><td class="n">' + fmt(s.preenchidas) +
        '</td><td class="n">' + fmt(s.naoPreenchidas != null ? s.naoPreenchidas : s.vagasNaoPreenchidas) +
        '</td><td class="n">' + fmt(s.remanejadas || 0) + '</td></tr>';
    });
    html += '</tbody></table></div>';
    var justificativas = (r.justificativas || []).concat(conv.avisos || []).filter(function (texto, i, lista) {
      return lista.indexOf(texto) === i;
    });
    if (justificativas.length) {
      html += alerta('info', 'Justificativas e remanejamentos', justificativas);
    }
    html += '<h4>Convocados na CR-1</h4>' +
      '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th class="n">Pedido</th><th>Nome</th><th class="n">Classificação geral</th>' +
      '<th>Modalidade</th><th>Submodalidade</th><th class="n">Pos. modalidade</th>' +
      '<th>Turma</th><th>Auditoria</th></tr></thead><tbody>';
    alocados.forEach(function (a) {
      html += '<tr><td class="n">' + esc(a.pedido) + '</td><td class="nome">' + esc(a.nome) + '</td>' +
        '<td class="n">' + fmt(a.classGeral) + '</td><td>' + badgeModalidade(a.modalidade) + '</td>' +
        '<td>' + badgeSub(a.submodalidade) + '</td><td class="n">' +
        esc(posicaoModalidadeTexto(a, posicoes)) + '</td><td>' +
        esc(a.turmaRotulo || 'CR-1') + '</td><td><details><summary>Ver motivo</summary><div>' +
        esc(a.justificativa || '—') + '</div></details></td></tr>';
    });
    if (!alocados.length) {
      html += '<tr><td colspan="8" class="sim-vazio">Nenhum candidato convocado na CR-1.</td></tr>';
    }
    return html + '</tbody></table></div></div>';
  }

  function renderControle(acum) {
    var html = '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th>Modalidade</th><th class="n">Total previsto</th><th class="n">T1</th>' +
      '<th class="n">Simuladas</th><th class="n">Saldo restante</th><th class="n">Disponíveis</th>' +
      '</tr></thead><tbody>';
    acum.porModalidade.forEach(function (m) {
      html += '<tr><td>' + badgeModalidade(m.id) + '</td><td class="n">' + fmt(m.previsto) +
        '</td><td class="n">' + fmt(m.t1) + '</td><td class="n">' + fmt(m.simuladas) +
        '</td><td class="n">' + fmt(m.saldo) + '</td><td class="n">' + fmt(m.disponiveis) + '</td></tr>';
    });
    var t = acum.totais;
    html += '<tr><td><b>Total</b></td><td class="n"><b>' + fmt(t.previsto) + '</b></td><td class="n"><b>' +
      fmt(t.t1) + '</b></td><td class="n"><b>' + fmt(t.simuladas) + '</b></td><td class="n"><b>' +
      fmt(t.saldo) + '</b></td><td class="n">—</td></tr>';
    return html + '</tbody></table></div>';
  }

  /** Linha resumida com planejado, ofertado, efetivo e vagas não preenchidas. */
  function resumoPlanejamentoHtml(conv) {
    var p = conv && conv.planejamento;
    if (!p) return '';
    var v = p.porModalidade || {};
    var r = conv.resumo || {};
    var forma = p.forma === 'total' ? 'Opção B (total informado)'
      : (p.finalizar ? 'Última turma (saldos restantes)'
        : (p.forma === 'restante' || p.encerramento ? 'Encerramento automático (caminho legado)' : 'Opção A (percentual)'));
    var html = '<div class="sim-mini">' + esc(forma) +
      ' · planejado ' + fmt(p.planejado) +
      (Number(p.ofertado) !== Number(p.planejado) ? ' · ofertado ' + fmt(p.ofertado) : '') +
      ' · cotas AD ' + fmt(v.AD || 0) + '/NEG ' + fmt(v.NEG || 0) + '/PCD ' + fmt(v.PCD || 0) +
      ' · efetivo ' + fmt(p.efetivo);
    var faltas = (r.porSegmento || []).filter(function (s) { return Number(s.naoPreenchidas) > 0; })
      .map(function (s) { return s.id + ' ' + fmt(s.naoPreenchidas); });
    if (faltas.length) html += ' · não preenchidas: ' + esc(faltas.join(', '));
    var naoConvocados = Math.max(0, Number(p.ofertado || 0) - Number(p.efetivo || 0));
    if (naoConvocados > 0) html += ' · não convocados: ' + fmt(naoConvocados);
    html += '</div>';
    // Avisos da própria turma, já persistidos na convocação: planejado vs.
    // ofertado/efetivo, remanejamento, saldos e opção ignorada. O prefixo
    // T<n>: evita repetir avisos gerais da simulação em todas as linhas.
    var prefixo = 'T' + (p.numero || '') + ':';
    var vistosAviso = {};
    var avisos = (conv.avisos || []).filter(function (x) {
      if (typeof x !== 'string' || x.indexOf(prefixo) !== 0 || vistosAviso[x]) return false;
      vistosAviso[x] = true;
      return true;
    });
    if (avisos.length) {
      html += '<div class="sim-mini">Avisos: ' + esc(avisos.join(' | ')) + '</div>';
    }
    return html;
  }

  function renderHistorico(c) {
    var html = '<div class="sim-lista">';
    c.convocacoes.forEach(function (conv, i) {
      var r = conv.resumo && conv.resumo.porModalidade || {};
      var oficial = conv.tipo === 'T1_OFICIAL';
      var t1Manual = conv.tipo === 'T1_MANUAL';
      var ehCR = conv.tipo === 'CR';
      // Apenas a opção efetivamente selecionada recebe destaque; o modo
      // acumulado tem seu próprio botão no final da lista.
      var ativo = typeof App.convSelecionada === 'number'
        ? App.convSelecionada === i
        : String(App.convSelecionada) === String(i);
      html += '<div class="sim-linha"><div class="quem"><b>' +
        '<button type="button" class="sim-btn pequeno' + (ativo ? ' primario' : '') +
        '" data-acao="ver-conv" data-conv="' + i + '">' + esc(conv.rotulo || conv.nome || ('T' + (i + 1))) +
        '</button> ' + esc(conv.nome || conv.rotulo) + ' ' +
        '<span class="sim-badge ' + (oficial || t1Manual ? 'oficial' : ehCR ? 'rem' : 'ok') + '">' +
        (oficial ? 'Oficial' : t1Manual ? 'T1 manual' : ehCR ? 'CR-1' : 'Simulada') + '</span>' +
        '</b><span>' + fmt((conv.alocados || []).length) + ' convocados · ' +
        fmt(r.AD || 0) + ' ampla / ' + fmt(r.NEG || 0) + ' negros / ' + fmt(r.PCD || 0) + ' PcD</span>' +
        resumoPlanejamentoHtml(conv) + '</div></div>';
    });
    html += '<div class="sim-linha"><div class="quem"><b>' +
      '<button type="button" class="sim-btn pequeno' + (App.convSelecionada === 'imediatas' ? ' primario' : '') +
      '" data-acao="ver-conv" data-conv="imediatas">Imediatas (sem CR)</button></b>' +
      '<span>T1/T2/T3 consultáveis sem a convocação adicional.</span></div></div>';
    html += '<div class="sim-linha"><div class="quem"><b>' +
      '<button type="button" class="sim-btn pequeno' + (App.convSelecionada === 'acumulado' ? ' primario' : '') +
      '" data-acao="ver-conv" data-conv="acumulado">Todas as turmas (acumulado)</button></b></div></div>';
    return html + '</div>';
  }

  function listaSelecionada(c) {
    function ordenar(lista) {
      return lista.slice().sort(function (a, b) {
        return (a.classGeral - b.classGeral) || (a.ordem - b.ordem);
      });
    }
    if (App.convSelecionada === 'acumulado') {
      var mapa = E.agregarAlocados(c);
      return ordenar(Object.keys(mapa).map(function (k) { return mapa[k]; }));
    }
    if (App.convSelecionada === 'imediatas') {
      var imediatas = [];
      (c.convocacoes || []).forEach(function (conv) {
        if (conv.tipo !== 'CR') imediatas = imediatas.concat(conv.alocados || []);
      });
      return ordenar(imediatas);
    }
    var idx = Number(App.convSelecionada);
    var conv = c.convocacoes[idx];
    return conv ? (conv.alocados || []).slice().sort(function (a, b) {
      return (a.classGeral - b.classGeral) || (a.ordem - b.ordem);
    }) : [];
  }

  function posicaoModalidadeTexto(pessoa, info) {
    if (pessoa && pessoa.posicaoSegmentoTexto) return pessoa.posicaoSegmentoTexto;
    var seg = pessoa.modalidade || E.segmentoDaModalidade(pessoa);
    return E.textoPosicaoSegmento(seg, pessoa.pedido, info);
  }

  function situacaoTexto(pessoa) {
    if (!pessoa) return '—';
    return pessoa.situacaoModalidade || E.situacaoModalidade(pessoa);
  }

  function posicaoNegraTexto(pessoa, info) {
    if (!pessoa || !pessoa.eNegro) return '—';
    if (pessoa.posicaoNegraTexto) return pessoa.posicaoNegraTexto;
    return E.textoPosicaoNegra(pessoa.pedido, info);
  }

  function renderConvocados(c, posicoes) {
    var lista = listaSelecionada(c);
    var turmas = [];
    lista.forEach(function (a) {
      var t = a.turmaRotulo || a.turma || '—';
      if (turmas.indexOf(t) < 0) turmas.push(t);
    });
    var rotulo = App.convSelecionada === 'acumulado'
      ? 'Todas as turmas'
      : App.convSelecionada === 'imediatas'
        ? 'Imediatas (sem CR)'
        : (c.convocacoes[Number(App.convSelecionada)] || {}).nome || 'Turma';
    var html = '<div class="sim-card"><h3>Convocados — ' + esc(rotulo) + '</h3>' +
      '<p class="sim-sub">Negro dentro das vagas de ampla é convocado pela ampla e continua identificado como negro, sem consumir vaga reservada (itens 74 e 144). A coluna Pos. modalidade é a posição na modalidade efetiva.</p>' +
      '<div class="sim-inline" style="margin-bottom:6px">' +
      '<label class="sim-mini">Modalidade <select id="sim-filtro-mod" style="font:inherit;padding:4px 7px;border:1px solid #b9c8d8;border-radius:4px">' +
      '<option value="">Todas</option><option value="AD"' + (App.filtros.modalidade === 'AD' ? ' selected' : '') + '>Ampla</option>' +
      '<option value="NEG"' + (App.filtros.modalidade === 'NEG' ? ' selected' : '') + '>Negros (inclui os aprovados pela ampla)</option>' +
      '<option value="PCD"' + (App.filtros.modalidade === 'PCD' ? ' selected' : '') + '>PcD</option></select></label>' +
      '<label class="sim-mini">Turma <select id="sim-filtro-turma" style="font:inherit;padding:4px 7px;border:1px solid #b9c8d8;border-radius:4px">' +
      '<option value="">Todas</option>' + turmas.map(function (t) {
        return '<option value="' + esc(t) + '"' + (App.filtros.turma === t ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="sim-mini">Busca <input type="search" id="sim-filtro-busca" value="' + esc(App.filtros.busca) +
      '" placeholder="Nome ou pedido" style="font:inherit;padding:4px 7px;border:1px solid #b9c8d8;border-radius:4px"></label>' +
      '<span class="sim-mini" id="sim-contador-convocados" aria-live="polite">Total de convocados: 0</span>' +
      '</div><div class="sim-scroll"><table class="sim-tabela" id="sim-tabela-convocados"><thead><tr>' +
      '<th class="n">Class. geral</th><th class="n">Pos. modalidade</th><th>Pedido</th><th>Nome</th><th class="n">Nota</th>' +
      '<th>Modalidade</th><th>Situação</th><th>Turma</th><th>Origem</th><th>Auditoria</th></tr></thead><tbody>';
    lista.forEach(function (a) {
      var busca = norm(a.nome) + ' ' + String(a.pedido) + ' ' + String(a.classGeral);
      html += '<tr data-modalidade="' + esc(a.modalidade) + '" data-turma="' + esc(a.turmaRotulo || a.turma || '') +
        '" data-e-negro="' + (a.eNegro ? '1' : '0') + '" data-pedido="' + esc(a.pedido) +
        '" data-busca="' + esc(busca) + '">' +
        '<td class="n">' + fmt(a.classGeral) + '</td>' +
        '<td class="n" data-posicao-modalidade="' + esc(posicaoModalidadeTexto(a, posicoes)) + '">' +
        esc(posicaoModalidadeTexto(a, posicoes)) + '</td>' +
        '<td>' + esc(a.pedido) + '</td>' +
        '<td class="nome">' + esc(a.nome) + '</td><td class="n">' + esc(a.nota) + '</td>' +
        '<td>' + badgeModalidade(a.modalidade) + '</td>' +
        '<td>' + esc(situacaoTexto(a)) + (a.eNegro
          ? '<div class="sim-mini">Posição entre negros: ' + esc(posicaoNegraTexto(a, posicoes)) + '</div>' : '') + '</td>' +
        '<td>' + esc(a.turmaRotulo || ('T' + a.turma)) + '</td>' +
        '<td>' + badgeSub(a.submodalidade) + '</td>' +
        '<td><details><summary>Ver motivo</summary><div>' + esc(a.justificativa || '—') + '</div></details></td></tr>';
    });
    if (!lista.length) html += '<tr><td colspan="10" class="sim-vazio">Nenhum convocado nesta seleção.</td></tr>';
    return html + '</tbody></table></div></div>';
  }

  function motivoNaoConvocado(c, pedido) {
    var convocacoes = c.convocacoes || [];
    for (var i = convocacoes.length - 1; i >= 0; i--) {
      var achado = (convocacoes[i].naoAlocados || []).filter(function (x) {
        return String(x.pedido) === String(pedido);
      })[0];
      if (achado) return achado.motivo;
    }
    return 'Não alcançou vaga nas turmas simuladas deste cenário.';
  }

  function renderNaoConvocados(c, d) {
    var convocados = {};
    (c.convocacoes || []).forEach(function (conv) {
      (conv.alocados || []).forEach(function (a) { convocados[String(a.pedido)] = true; });
    });
    var restantes = d.candidatos.filter(function (x) {
      return !convocados[String(x.pedido)] && !x.desistente;
    });
    var html = '<p class="sim-mini">' + fmt(restantes.length) +
      ' candidatos não convocados neste cenário (desistentes não concorrem).</p>' +
      '<div class="sim-scroll"><table class="sim-tabela" id="sim-tabela-nao"><thead><tr>' +
      '<th class="n">Class. geral</th><th>Pedido</th><th>Nome</th><th class="n">Nota</th>' +
      '<th>Segmento</th><th>Motivo</th></tr></thead><tbody>';
    restantes.forEach(function (x) {
      var busca = norm(x.nome) + ' ' + String(x.pedido) + ' ' + String(x.classGeral);
      html += '<tr data-busca="' + esc(busca) + '"><td class="n">' + fmt(x.classGeral) + '</td>' +
        '<td>' + esc(x.pedido) + '</td><td class="nome">' + esc(x.nome) + '</td>' +
        '<td class="n">' + esc(x.nota) + '</td><td>' + esc(x.segmento || '—') + '</td>' +
        '<td class="just">' + esc(motivoNaoConvocado(c, x.pedido)) + '</td></tr>';
    });
    if (!restantes.length) html += '<tr><td colspan="6" class="sim-vazio">Nenhum candidato restante.</td></tr>';
    return html + '</tbody></table></div>';
  }

  function renderDesistentes(d) {
    if (!d.desistentes.length) return '<p class="sim-mini">Nenhum desistente nos dados oficiais.</p>';
    return '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      '<th class="n">Class. geral</th><th>Pedido</th><th>Nome</th><th>Segmento</th><th>Status oficial</th>' +
      '</tr></thead><tbody>' + d.desistentes.map(function (x) {
        return '<tr><td class="n">' + fmt(x.classGeral) + '</td><td>' + esc(x.pedido) + '</td><td>' +
          esc(x.nome) + '</td><td>' + esc(x.segmento || '—') + '</td><td>' + esc(x.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function renderSaldosSecao() {
    var c = App.cenario;
    var d = cidadeAtual();
    var limites = limitesDisponiveis(d, c.modo);
    var acum = E.controleAcumulado({
      vagasOficiais: d.vagas, candidatos: d.candidatos, convocacoes: c.convocacoes
    });
    var restantes = E.vagasRestantes(d.vagas, c.convocacoes);
    var html = '<div class="sim-card"><h3>Saldo de vagas por modalidade</h3>' +
      '<p class="sim-sub">Saldo = total previsto no edital − convocados na T1 (quando aplicável) − convocados nas turmas simuladas. ' +
      'A CR-1 é adicional e não reduz esse saldo. O limite oficial de cada modalidade é respeitado; arredondamentos nunca criam vagas extras. ' +
      'Negro convocado pela ampla não é descontado da reserva de negros (itens 74 e 144).</p>' +
      '<div class="sim-kpis">' +
      kpi('Disponível para gerar', fmt(limites.total), 'limite da configuração atual') +
      kpi('Saldo oficial', fmt(restantes.total), fmt(restantes.AD) + ' ampla / ' + fmt(restantes.NEG) + ' negros / ' + fmt(restantes.PCD) + ' PcD') +
      kpi('Saldo acumulado', fmt(acum.totais.saldo), 'após todas as convocações') +
      '</div>' + renderControle(acum) + '</div>';

    html += '<div class="sim-card"><h3>Acumulado por turma</h3>';
    if (!acum.porTurma.length) html += '<p class="sim-mini">Nenhuma turma simulada.</p>';
    else {
      html += '<div class="sim-scroll"><table class="sim-tabela"><thead><tr><th>Turma</th><th class="n">Ampla</th>' +
        '<th class="n">Negros</th><th class="n">PcD</th><th class="n">Total acumulado</th></tr></thead><tbody>';
      acum.porTurma.forEach(function (t) {
        html += '<tr><td>' + esc(t.rotulo) + '</td><td class="n">' + fmt(t.AD) + '</td><td class="n">' +
          fmt(t.NEG) + '</td><td class="n">' + fmt(t.PCD) + '</td><td class="n"><b>' + fmt(t.total) + '</b></td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    if (acum.porCR.length) {
      html += '<div class="sim-card"><h3>Convocação adicional — CR-1</h3>' +
        '<p class="sim-mini">Fora do saldo oficial; soma apenas as convocações extras.</p>' +
        '<div class="sim-scroll"><table class="sim-tabela"><thead><tr><th>Turma</th><th class="n">Ampla</th>' +
        '<th class="n">Negros</th><th class="n">PcD</th><th class="n">Total</th></tr></thead><tbody>';
      acum.porCR.forEach(function (t) {
        html += '<tr><td>' + esc(t.rotulo) + '</td><td class="n">' + fmt(t.AD) + '</td><td class="n">' +
          fmt(t.NEG) + '</td><td class="n">' + fmt(t.PCD) + '</td><td class="n"><b>' + fmt(t.total) +
          '</b></td></tr>';
      });
      html += '</tbody></table></div></div>';
    }
    return html;
  }

  function renderCenariosSecao() {
    var html = '<div class="sim-card"><h3>Cenários salvos</h3>' +
      '<p class="sim-mini">Selecione dois ou mais cenários para comparar. Armazenamento local, sem envio a servidor.</p>' +
      '<div class="sim-inline" style="margin-bottom:6px"><button type="button" class="sim-btn primario" data-acao="comparar">Comparar selecionados</button></div>' +
      '<div class="sim-scroll"><table class="sim-tabela"><thead><tr><th>Comparar</th><th>Nome</th><th>Cidade</th>' +
      '<th>Modo</th><th class="n">Convocações</th><th>Atualizado</th><th>Ações</th></tr></thead><tbody>';
    App.cenarios.forEach(function (cen) {
      var ativo = cen.id === App.cenario.id;
      html += '<tr><td><input type="checkbox" data-comparar-id="' + esc(cen.id) + '"' +
        (App.comparar.indexOf(cen.id) >= 0 ? ' checked' : '') + '></td>' +
        '<td class="nome">' + esc(cen.nome) + (ativo ? ' <span class="sim-badge ok">ativo</span>' : '') + '</td>' +
        '<td>' + esc((garantirDados()[cen.cidade] || {}).nome || cen.cidade) + '</td>' +
        '<td>' + esc(cen.modo) + '</td><td class="n">' + (cen.convocacoes || []).length + '</td>' +
        '<td class="sim-mini">' + esc(cen.atualizadoEm ? String(cen.atualizadoEm).slice(0, 19).replace('T', ' ') : '—') + '</td>' +
        '<td><div class="sim-inline">' +
        '<button type="button" class="sim-btn pequeno" data-acao="abrir-cenario" data-id="' + esc(cen.id) + '">Abrir</button>' +
        '<button type="button" class="sim-btn pequeno" data-acao="duplicar-cenario" data-id="' + esc(cen.id) + '">Duplicar</button>' +
        '<button type="button" class="sim-btn pequeno perigo" data-acao="excluir-cenario" data-id="' + esc(cen.id) + '">Excluir</button>' +
        '</div></td></tr>';
    });
    html += '</tbody></table></div></div>';
    if (App.comparacao) html += renderComparacao(App.comparacao);
    return html;
  }

  function renderComparacao(comp) {
    var html = '<div class="sim-card sim-comparacao"><h3>Comparação de cenários</h3>';
    html += '<div class="sim-scroll"><table class="sim-tabela"><thead><tr><th>Cenário</th><th>Cidade</th>' +
      '<th>Modo</th><th class="n">Vagas</th><th class="n">Convocados</th><th class="n">Ampla</th>' +
      '<th class="n">Negros</th><th class="n">PcD</th><th class="n">CR</th></tr></thead><tbody>';
    comp.resumos.forEach(function (r) {
      html += '<tr><td class="nome">' + esc(r.nome) + '</td><td>' + esc(r.cidade) + '</td><td>' + esc(r.modo) +
        '</td><td class="n">' + fmt(r.totalVagas) + '</td><td class="n">' + fmt(r.totalConvocados) +
        '</td><td class="n">' + fmt(r.porModalidade.AD) + '</td><td class="n">' + fmt(r.porModalidade.NEG) +
        '</td><td class="n">' + fmt(r.porModalidade.PCD) + '</td><td class="n">' + fmt(r.cadastroReserva) + '</td></tr>';
    });
    html += '</tbody></table></div>';
    (comp.comparacoes || []).forEach(function (cp) {
      html += '<h4>' + esc(cp.referencia.nome) + ' → ' + esc(cp.comparado.nome) + '</h4>';
      html += '<p class="sim-mini">Diferenças: ' + fmt(cp.diferencas.convocados) + ' convocados, ' +
        fmt(cp.diferencas.AD) + ' ampla, ' + fmt(cp.diferencas.NEG) + ' negros, ' + fmt(cp.diferencas.PCD) + ' PcD.</p>';
      html += listaComparacao('Entraram', cp.entraram, function (x) {
        return [x.pedido, x.nome, x.modalidade, x.turma];
      }, ['Pedido', 'Nome', 'Modalidade', 'Turma']);
      html += listaComparacao('Sairam', cp.sairam, function (x) {
        return [x.pedido, x.nome, x.modalidade, x.turma];
      }, ['Pedido', 'Nome', 'Modalidade', 'Turma']);
      html += listaComparacao('Mudaram de turma', cp.mudaramTurma, function (x) {
        return [x.pedido, x.nome, x.de, x.para];
      }, ['Pedido', 'Nome', 'De', 'Para']);
      html += listaComparacao('Mudaram de modalidade', cp.mudaramModalidade, function (x) {
        return [x.pedido, x.nome, x.de, x.para];
      }, ['Pedido', 'Nome', 'De', 'Para']);
    });
    if (comp.avisos.length) html += alerta('info', 'Avisos', comp.avisos);
    return html + '</div>';
  }

  function listaComparacao(titulo, itens, colunasFn, cabecalhos) {
    if (!itens || !itens.length) return '';
    var html = '<h4>' + esc(titulo) + ' (' + itens.length + ')</h4>' +
      '<div class="sim-scroll"><table class="sim-tabela"><thead><tr>' +
      cabecalhos.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>';
    itens.slice(0, 100).forEach(function (item) {
      html += '<tr>' + colunasFn(item).map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>';
    });
    return html + '</tbody></table></div>';
  }

  function renderAuditoriaSecao() {
    var html = '<div class="sim-card"><h3>Auditoria individual</h3>' +
      '<p class="sim-sub">Informe nome, pedido ou classificação geral para entender por que o candidato foi ou não convocado em cada turma.</p>' +
      '<div class="sim-inline"><input type="search" id="sim-audit-busca" value="' + esc(App.auditoriaBusca) +
      '" placeholder="Nome, pedido ou classificação geral" style="min-width:280px;font:inherit;padding:6px 8px;border:1px solid #b9c8d8;border-radius:4px">' +
      '<button type="button" class="sim-btn primario" data-acao="auditar">Auditar</button>' +
      '<button type="button" class="sim-btn" data-acao="limpar-auditoria">Limpar</button></div>';
    if (!App.auditoriaBusca) {
      html += alerta('info', 'Como usar', 'A auditoria usa os motivos registrados pelo motor na geração das turmas, sem recriar regras.');
      return html + '</div>';
    }
    var achados = buscarCandidatos(App.auditoriaBusca);
    if (!achados.length) {
      html += alerta('erro', 'Nenhum candidato encontrado', 'Revise o termo informado.');
      return html + '</div>';
    }
    var d = cidadeAtual();
    // A auditoria não muta o cenário: os convocados usam os textos já salvos
    // (inclusive nas imediatas) e os não convocados usam os denominadores das
    // turmas imediatas, sem incluir a vaga adicional da CR.
    var cenarioImediato = {
      convocacoes: (App.cenario.convocacoes || []).filter(function (conv) {
        return conv && conv.tipo !== 'CR';
      }),
      config: App.cenario.config
    };
    var posicoes = E.posicoesPorSegmento(cenarioImediato, d.candidatos, {
      vagasOficiais: d.vagas,
      config: App.cenario.config
    });
    achados.slice(0, 10).forEach(function (cand) {
      html += renderCandidatoAuditoria(cand, posicoes);
    });
    if (achados.length > 10) {
      html += '<p class="sim-mini">Mostrando os 10 primeiros de ' + fmt(achados.length) + ' resultados.</p>';
    }
    return html + '</div>';
  }

  function buscarCandidatos(termo) {
    var d = cidadeAtual();
    var t = norm(termo);
    if (!t) return [];
    var exato = d.candidatos.filter(function (c) {
      return String(c.pedido) === termo || String(c.classGeral) === termo;
    })[0];
    var lista = d.candidatos.filter(function (c) {
      return norm(c.nome).indexOf(t) >= 0 || String(c.pedido).indexOf(termo) >= 0 ||
        String(c.classGeral) === termo;
    });
    return exato ? [exato].concat(lista.filter(function (c) { return c.pedido !== exato.pedido; })) : lista;
  }

  function renderCandidatoAuditoria(cand, posicoes) {
    var c = App.cenario;
    var seg = E.segmentoDaModalidade(cand);
    var posTxt = posicaoModalidadeTexto({
      pedido: cand.pedido,
      modalidade: seg
    }, posicoes);
    var efetivo = null;
    (c.convocacoes || []).forEach(function (conv) {
      if (efetivo) return;
      efetivo = (conv.alocados || []).filter(function (x) {
        return String(x.pedido) === String(cand.pedido);
      })[0] || null;
    });
    var html = '<div class="sim-detalhe-cand"><h4>' + esc(cand.nome) + ' — classificação geral ' +
      fmt(cand.classGeral) + 'º</h4>' +
      '<div class="sim-mini">Pedido ' + esc(cand.pedido) + ' · nota ' + esc(cand.nota) +
      ' · segmento ' + esc(cand.segmento || '—') +
      (cand.eNegro ? ' · posição na modalidade negra ' + esc(posicaoNegraTexto(cand, posicoes)) : '') +
      ' · modalidade efetiva ' + esc(efetivo ? (efetivo.modalidadeNome || efetivo.modalidade) : '—') +
      ' · situação ' + esc(efetivo ? situacaoTexto(efetivo) : '—') +
      ' · consumiu vaga reservada: ' + esc(efetivo ? (efetivo.consumiuVagaReservada ? 'sim' : 'não') : 'não se aplica') +
      ' · ' + esc(cand.status || '') + '</div>';
    var linhas = 0;
    (c.convocacoes || []).forEach(function (conv) {
      var rotulo = conv.rotulo || conv.nome || 'Turma';
      var a = (conv.alocados || []).filter(function (x) { return String(x.pedido) === String(cand.pedido); })[0];
      if (a) {
        linhas++;
        html += '<div class="sim-timeline"><div class="item"><b>' + esc(rotulo) + '</b>: convocado em ' +
          badgeModalidade(a.modalidade) + ' · ' + esc(situacaoTexto(a)) +
          ' · posição na modalidade efetiva ' + esc(posicaoModalidadeTexto(a, posicoes)) +
          (a.eNegro ? ' · posição entre negros ' + esc(posicaoNegraTexto(a, posicoes)) : '') +
          ' · consumiu vaga reservada: ' + esc(a.consumiuVagaReservada ? 'sim' : 'não') +
          ' · ' + esc(a.turmaRotulo || rotulo) +
          '<div class="just">' + esc(a.justificativa || '—') + '</div></div></div>';
        return;
      }
      var n = (conv.naoAlocados || []).filter(function (x) { return String(x.pedido) === String(cand.pedido); })[0];
      if (n) {
        linhas++;
        html += '<div class="sim-timeline"><div class="item nao"><b>' + esc(rotulo) + '</b>: não convocado · posição ' +
          esc(posTxt) + '<div class="just">' + esc(n.motivo || '—') + '</div></div></div>';
      }
    });
    if (!linhas) {
      html += '<p class="sim-mini">O candidato não aparece nas turmas geradas neste cenário.</p>';
    }
    return html + '</div>';
  }

  function setPath(obj, caminho, valor) {
    var partes = String(caminho).split('.');
    var alvo = obj;
    for (var i = 0; i < partes.length - 1; i++) {
      if (!alvo[partes[i]] || typeof alvo[partes[i]] !== 'object') alvo[partes[i]] = {};
      alvo = alvo[partes[i]];
    }
    alvo[partes[partes.length - 1]] = valor;
  }

  function aplicarCampo(input, sincronizando) {
    var campo = input.getAttribute('data-campo');
    if (!campo || campo === 'modo') return;
    // Cenário legado: nenhum campo `t1.*` pode ser gravado apenas porque o
    // formulário foi sincronizado na geração. Só uma interação real cria `t1`.
    if (sincronizando && campo.indexOf('t1.') === 0 && !App.cenario.config.t1) return;
    var valor = input.type === 'checkbox' ? input.checked
      : input.type === 'number' ? parseFloat(String(input.value).replace(',', '.')) : input.value;
    if (input.type === 'number' && !isFinite(valor)) valor = 0;
    if (campo.indexOf('cadastroReserva.') === 0) {
      var segmento = campo.split('.')[1];
      if (segmento) {
        App.cenario.cadastroReserva = App.cenario.cadastroReserva || E.normalizarVagasCR();
        App.cenario.cadastroReserva[segmento] = Math.max(0, Math.round(valor));
      }
    } else {
      setPath(App.cenario.config, campo, valor);
    }
    marcarAlterado();
  }

  function sincronizarFormulario() {
    var panel = document.getElementById('painel-simulacao');
    if (!panel) return;
    panel.querySelectorAll('[data-campo]').forEach(function (input) {
      if (input.getAttribute('data-campo') !== 'modo') aplicarCampo(input, true);
    });
  }

  function gerar() {
    sincronizarFormulario();
    var c = App.cenario;
    var d = cidadeAtual();
    var cfg = E.normalizarConfig(c.config);
    var validacao = E.validarConfig(cfg);
    if (!validacao.ok) {
      toast(validacao.erros.join(' '), 'erro');
      return;
    }
    // No modo legado pela ampla, o limite oficial só é conhecido aqui; a
    // criação da T1 manual também o valida e informa erro claro se excedido.
    var crRemovida = E.removerConvocacaoCR(c);
    c.convocacoes = [];
    var estado = E.estadoT1(cfg);
    if (cfg.modo === 'A' || (cfg.modo === 'B' && estado.estado === 'oficial')) {
      var t1Oficial = E.criarConvocacaoT1(d.candidatos, { cidade: d.id, planoOficial: d.vagas });
      E.adicionarConvocacao(c, t1Oficial, {
        numero: 1,
        nome: 'T1 oficial',
        rotulo: 'T1 oficial'
      });
    } else if (cfg.modo === 'B' && estado.estado === 'manual') {
      var t1Manual = convocacaoT1(cfg, d);
      E.adicionarConvocacao(c, t1Manual, { numero: 1, nome: 'T1 manual' });
    }
    var t1Conv = c.convocacoes.filter(function (conv) {
      return conv.tipo === 'T1_OFICIAL' || conv.tipo === 'T1_MANUAL';
    })[0] || null;
    var resultado;
    try {
      resultado = E.gerarSimulacao(d.candidatos, cfg, {
        t1: t1Conv,
        vagasOficiais: d.vagas
      });
    } catch (e) {
      // Não deixa o cenário pela metade se a T1 configurada for inconsistente.
      c.convocacoes = crRemovida.concat(c.convocacoes);
      toast(e && e.message ? e.message : 'Não foi possível gerar a simulação.', 'erro');
      return;
    }
    resultado.convocacoes.forEach(function (conv) {
      E.adicionarConvocacao(c, conv, { nome: conv.rotulo });
    });
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    App.aba = 'resultados';
    persistirAtivo();
    render();
    toast('Simulação gerada: ' + c.convocacoes.length + ' convocação(ões), incluindo a T1 quando configurada.' +
      (crRemovida.length ? ' CR-1 removida; adicione-a novamente se desejar.' : ''), 'ok');
  }

  function gerarCR() {
    sincronizarFormulario();
    var c = App.cenario;
    var d = cidadeAtual();
    var cfg = E.normalizarConfig(c.config);
    var validacao = E.validarConfig(cfg, { vagasOficiais: d.vagas });
    if (!validacao.ok) {
      toast(validacao.erros.join(' '), 'erro');
      return;
    }
    var cr = E.normalizarVagasCR(c.cadastroReserva);
    if (cr.AD + cr.NEG + cr.PCD <= 0) {
      toast('Informe ao menos uma vaga de AD, NEG ou PCD para a CR-1.', 'erro');
      return;
    }
    var jaExiste = (c.convocacoes || []).some(function (conv) { return conv.tipo === 'CR'; });
    if (jaExiste && !window.confirm('Substituir a CR-1 existente? As convocações imediatas serão preservadas.')) return;
    E.removerConvocacaoCR(c);

    var resultado;
    try {
      resultado = E.gerarConvocacaoCR(d.candidatos, cfg, {
        cenario: c,
        vagas: cr,
        vagasOficiais: d.vagas
      });
    } catch (e) {
      toast(e && e.message ? e.message : 'Não foi possível gerar a CR-1.', 'erro');
      return;
    }
    var conv = E.adicionarConvocacao(c, resultado, { nome: 'CR-1' });
    // A CR é acréscimo: mostre o acumulado por padrão, sem esconder T1/T2/T3.
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    App.aba = 'resultados';
    persistirAtivo();
    render();
    toast('CR-1 adicionada: ' + (conv.alocados || []).length + ' convocado(s). T1/T2/T3 preservadas.', 'ok');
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
        App.cenario = criarNovoCenario(c.cidade, c.modo, 'Cenário ' + (App.cenarios.length + 1));
        App.convSelecionada = 'acumulado';
        App.comparacao = null;
        App.aba = 'config';
        persistirAtivo();
        render();
        toast('Cenário excluído.', 'ok');
        break;
      case 'gerar':
        gerar();
        break;
      case 'gerar-cr':
        gerarCR();
        break;
      case 'remover-cr':
        var removidas = E.removerConvocacaoCR(c);
        if (!removidas.length) {
          toast('Não há CR-1 para remover.', 'info');
          break;
        }
        if (App.convSelecionada === c.convocacoes.length ||
            (typeof App.convSelecionada === 'number' && !c.convocacoes[App.convSelecionada])) {
          App.convSelecionada = 'acumulado';
        }
        persistirAtivo();
        render();
        toast('CR-1 removida; convocações imediatas preservadas.', 'ok');
        break;
      case 'limpar':
        if (c.convocacoes.length && !window.confirm('Remover todas as convocações deste cenário?')) return;
        c.convocacoes = [];
        App.convSelecionada = 'acumulado';
        App.comparacao = null;
        App.aba = 'config';
        persistirAtivo();
        render();
        toast('Convocações removidas.', 'ok');
        break;
      case 'ver-conv':
        var raw = alvo.getAttribute('data-conv');
        App.convSelecionada = raw === 'acumulado' || raw === 'imediatas' ? raw : Number(raw);
        App.aba = 'resultados';
        render();
        break;
      case 'ir-config':
        App.aba = 'config';
        aplicarAba();
        break;
      case 'ir-criterio':
        App.aba = 'criterio';
        aplicarAba();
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
      case 'ir-oficial':
        abrirModoOficial();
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
    if (t.id === 'sim-filtro-busca') { App.filtros.busca = t.value; aplicarFiltroNominal(); return; }
    var campo = t.getAttribute('data-campo');
    if (!campo) return;
    aplicarCampo(t);
    if (campo === 'quantidadeTurmas') {
      E.removerTurmasExcluidas(App.cenario.config);
      atualizarListaTurmas();
    }
    atualizarPreviewConfig();
    atualizarPreviewCR();
    atualizarExplicacaoConvocacao();
    renderStatus();
  }

  function onChange(ev) {
    var t = ev.target;
    if (t.id === 'sim-cidade') { trocarCidade(t.value); return; }
    var campo = t.getAttribute('data-campo');
    if (campo === 'modo') { trocarModo(t.value); return; }
    if (campo) {
      aplicarCampo(t);
      if (campo === 't1.usarOficial') { render(); return; }
      if (campo === 'quantidadeTurmas') E.removerTurmasExcluidas(App.cenario.config);
      if (campo === 'quantidadeTurmas' || /^turmas\.\d+\.forma$/.test(campo)) atualizarListaTurmas();
      atualizarPreviewConfig();
      atualizarPreviewCR();
      atualizarExplicacaoConvocacao();
      renderStatus();
      return;
    }
    if (t.getAttribute('data-comparar-id')) {
      var id = t.getAttribute('data-comparar-id');
      if (t.checked) {
        if (App.comparar.indexOf(id) < 0) App.comparar.push(id);
      } else {
        App.comparar = App.comparar.filter(function (x) { return x !== id; });
      }
      return;
    }
    if (t.id === 'sim-filtro-mod' || t.id === 'sim-filtro-turma') {
      App.filtros.modalidade = (document.getElementById('sim-filtro-mod') || {}).value || '';
      App.filtros.turma = (document.getElementById('sim-filtro-turma') || {}).value || '';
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
    } else if (t.id === 'sim-nome') {
      ev.preventDefault();
      persistirAtivo();
      toast('Nome salvo.', 'ok');
    }
  }

  function aplicarFiltroNominal() {
    var tabela = document.getElementById('sim-tabela-convocados');
    if (!tabela) return;
    // A tabela é recriada ao trocar de visão: sincronize o estado com o que o
    // navegador realmente selecionou. Se a turma filtrada não existir na nova
    // visão (ex.: CR-1 em "Imediatas"), o seletor volta para "Todas".
    var selMod = document.getElementById('sim-filtro-mod');
    var selTurma = document.getElementById('sim-filtro-turma');
    if (selMod) App.filtros.modalidade = selMod.value || '';
    if (selTurma) App.filtros.turma = selTurma.value || '';
    var busca = norm(App.filtros.busca);
    var pedidos = {};
    var visiveis = 0;
    tabela.querySelectorAll('tbody tr[data-busca]').forEach(function (tr) {
      var okMod = !App.filtros.modalidade ||
        tr.getAttribute('data-modalidade') === App.filtros.modalidade ||
        (App.filtros.modalidade === 'NEG' && tr.getAttribute('data-e-negro') === '1');
      var okTurma = !App.filtros.turma || tr.getAttribute('data-turma') === App.filtros.turma;
      var okBusca = !busca || tr.getAttribute('data-busca').indexOf(busca) >= 0;
      var visivel = okMod && okTurma && okBusca;
      tr.classList.toggle('sim-oculto', !visivel);
      if (visivel) {
        // Conta candidatos, não linhas: a visão acumulada já deduplica, mas a
        // contagem também protege visões que possam repetir um mesmo pedido.
        var pedido = tr.getAttribute('data-pedido') || (tr.children[2] || {}).textContent || '';
        var chave = String(pedido).trim();
        if (!pedidos[chave]) {
          pedidos[chave] = true;
          visiveis++;
        }
      }
    });
    var contador = document.getElementById('sim-contador-convocados');
    if (contador) contador.textContent = 'Total de convocados: ' + fmt(visiveis);
  }

  /** Confirmação antes de descartar ajustes e/ou resultados ao trocar contexto. */
  function confirmarDescarte(acao, c) {
    var comConvocacoes = (c.convocacoes || []).length > 0;
    // A T1 oficial é o padrão dos cenários novos; só a configuração manual é
    // tratada como ajuste a ser confirmado na troca de modo ou cidade.
    var comT1Manual = !!(c.config && c.config.t1 && !c.config.t1.usarOficial);
    var comAjustes = temAjustesTurmas(c.config) || comT1Manual;
    if (!comConvocacoes && !comAjustes) return true;
    var frases = [];
    if (comAjustes) {
      frases.push(comConvocacoes
        ? 'As configurações individuais de turmas e as convocações geradas serão descartadas.'
        : 'As configurações individuais de turmas deste cenário serão descartadas.');
      if (comT1Manual) frases.push('A configuração manual da T1 deste cenário será descartada.');
    } else {
      frases.push('Todas as convocações deste cenário serão removidas.');
    }
    if (comConvocacoes && comAjustes) {
      frases.push('A troca poderá substituir configurações e resultados; nada será transportado automaticamente.');
    }
    return window.confirm(acao + ' ' + frases.join(' ') + ' Continuar?');
  }

  function trocarModo(novo) {
    var c = App.cenario;
    if (novo === c.modo) return;
    if (!confirmarDescarte('Trocar o modo', c)) {
      render();
      return;
    }
    var d = cidadeAtual();
    c.modo = novo;
    c.convocacoes = [];
    c.config = configPadrao(d, novo);
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    persistirAtivo();
    render();
    toast('Modo ' + novo + ' aplicado. Convocações reiniciadas.', 'ok');
  }

  function trocarCidade(id) {
    var c = App.cenario;
    if (id === c.cidade) return;
    if (!confirmarDescarte('Trocar a cidade', c)) {
      render();
      return;
    }
    var d = garantirDados()[id];
    if (!d) return;
    c.cidade = id;
    c.convocacoes = [];
    c.totalCandidatos = d.totalCandidatos;
    c.totalDesistentes = d.desistentes.length;
    c.config = configPadrao(d, c.modo);
    App.convSelecionada = 'acumulado';
    App.comparacao = null;
    persistirAtivo();
    render();
    toast('Cidade alterada para ' + d.nome + '.', 'ok');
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
    App.cenario = E.clonarCenario(cen, cen.nome + ' (cópia)');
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
      var ativoModo = b.getAttribute('data-modo') === 'oficial';
      b.classList.toggle('ativo', ativoModo);
      b.setAttribute('aria-selected', ativoModo ? 'true' : 'false');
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
