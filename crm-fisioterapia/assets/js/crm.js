
(function (global) {
  'use strict';

  var SB = null;   

  var S, V, D, L, UI, C, P, A;
  var TEMA_CHAVE = 'clinica-movimento-demo-tema';
  var EMAIL_CHAVE = 'clinica-movimento-demo-email';
  var temaMedia = global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null;

  function temaValido(tema) {
    return tema === 'claro' || tema === 'escuro' || tema === 'sistema';
  }

  function temaPreferido() {
    try {
      var salvo = global.localStorage && global.localStorage.getItem(TEMA_CHAVE);
      return temaValido(salvo) ? salvo : 'sistema';
    } catch (e) {
      return 'sistema';
    }
  }

  function temaEscuro(tema) {
    return tema === 'escuro' || (tema === 'sistema' && temaMedia && temaMedia.matches);
  }

  function aplicarTema(tema) {
    var preferido = temaValido(tema) ? tema : 'sistema';
    if (temaEscuro(preferido)) document.documentElement.setAttribute('data-tema', 'escuro');
    else document.documentElement.removeAttribute('data-tema');
    marcarTema(preferido);
  }

  /* O tema muda por três caminhos: atalho do menu, Configurações e o
     próprio computador. Os dois controles são acertados aqui. */
  function marcarTema(preferido) {
    var atalho = $('#btnTema');
    if (atalho) atalho.setAttribute('aria-checked', temaEscuro(preferido) ? 'true' : 'false');
    $$('.cfg-tema').forEach(function (botao) {
      var ativo = botao.dataset.temaOpcao === preferido;
      botao.classList.toggle('ativo', ativo);
      botao.setAttribute('aria-pressed', ativo ? 'true' : 'false');
    });
  }

  function salvarTema(tema) {
    var preferido = temaValido(tema) ? tema : 'sistema';
    app.tema = preferido;
    try {
      if (global.localStorage) global.localStorage.setItem(TEMA_CHAVE, preferido);
    } catch (e) {}
    aplicarTema(preferido);
    return preferido;
  }

  function emailLembrado() {
    try {
      return (global.localStorage && global.localStorage.getItem(EMAIL_CHAVE)) || '';
    } catch (e) {
      return '';
    }
  }

  function salvarEmailLembrado(email, lembrar) {
    try {
      if (!global.localStorage) return;
      if (lembrar && email) global.localStorage.setItem(EMAIL_CHAVE, email);
      else global.localStorage.removeItem(EMAIL_CHAVE);
    } catch (e) {}
  }

  var app = {
    view: 'painel',
    modo: 'kanban',          

    googleEstado: null,   

    agenda: {
      modo: 'mes',           
      ancora: null,          
      dia: null,             
      situacao: 'todos'
    },

    filtros: null,
    leadAberto: null,
    abaDrawer: 'info',
    ordenacao: { campo: 'ultimaInteracao', asc: false },
    tema: temaPreferido(),

    selecao: {},

    usuario: 'Equipe',
    email: ''
  };

  var NAV = [
    { id: 'painel', nome: 'Painel', icone: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z' },
    { id: 'conversas', nome: 'Conversas', icone: 'M4 4h16v12H9l-5 4V4zM8 8h8M8 12h5' },
    { id: 'pipeline', nome: 'Pipeline', icone: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z' },
    { id: 'agenda', nome: 'Agenda', icone: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4' },
    { id: 'followups', nome: 'Follow-ups', icone: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 2' },
    { id: 'leads', nome: 'Leads', icone: 'M4 6h16M4 12h16M4 18h10' }
  ];

  function rotaValida(rota) {
    return rota === 'config' || NAV.some(function (n) { return n.id === rota; });
  }

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  var els = {};
  var focoAnterior = null;   

  function iniciar() {
    app.tema = temaPreferido();
    aplicarTema(app.tema);

    S = global.crmStore; V = global.crmViews; D = global.crmDetalhe;
    L = global.crmLogic; UI = global.crmUI; C = global.crmConfigView;
    P = global.crmPainel; A = global.crmAgenda;

    els.acesso = $('#crmAcesso');
    els.app = $('#crmApp');
    els.main = $('#crmMain');
    els.side = $('#crmSide');
    els.drawerOv = $('#crmDrawerOv');
    els.drawer = $('#crmDrawer');
    els.modalOv = $('#crmModalOv');
    els.modal = $('#crmModal');

    app.filtros = L.filtrosVazios();
    app.agenda.ancora = UI.inicioDoDia(new Date());
    SB = global.crmDemoApi;

    ligarFormularioAcesso();
    SB.sessaoAtual().then(function (sessao) {
      if (!sessao) { mostrarAcesso(); return; }
      return SB.perfilAtual().then(function (perfil) {
        if (!perfil) { return SB.sair().then(mostrarAcesso); }
        entrarComo(perfil);
      });
    }).catch(function (e) {
      console.error('[crm] falha ao restaurar a sessao:', e);
      mostrarAcesso();
    });
  }

  function entrarComo(perfil) {
    app.usuario = perfil.nome;
    app.email = perfil.email;
    app.perfil = perfil;
    abrirApp();
  }

  function mostrarAcesso() {
    if (global.crmNotificacoes) global.crmNotificacoes.stop();
    els.acesso.hidden = false;
    els.app.hidden = true;
    var campoEmail = $('#acEmail');
    var campoSenha = $('#acSenha');
    var lembrar = $('#acLembrar');
    var emailSalvo = emailLembrado();

    if (campoEmail && emailSalvo && !campoEmail.value) campoEmail.value = emailSalvo;
    if (lembrar) lembrar.checked = !!emailSalvo;
    if (emailSalvo && campoSenha) campoSenha.focus();
    else if (campoEmail) campoEmail.focus();
  }

  function ligarFormularioAcesso() {
    var form = $('#acForm');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var botao = form.querySelector('button[type="submit"]');
      var erro = $('#acErro');
      var email = $('#acEmail').value.trim();
      var lembrar = $('#acLembrar');

      if (erro) erro.hidden = true;
      if (botao) { botao.disabled = true; botao.dataset.textoOriginal = botao.textContent; botao.textContent = 'Entrando…'; }

      SB.entrar(email, $('#acSenha').value)
        .then(function (perfil) {
          salvarEmailLembrado(email, lembrar && lembrar.checked);
          entrarComo(perfil);
        })
        .catch(function (e) {
          if (erro) {
            
            erro.textContent = /acesso ao CRM/.test(e.message)
              ? 'Esta conta não tem acesso ao CRM. Fale com o administrador.'
              : 'E-mail ou senha incorretos.';
            erro.hidden = false;
          }
          $('#acSenha').value = '';
          $('#acSenha').focus();
        })
        .then(function () {
          if (botao) { botao.disabled = false; botao.textContent = botao.dataset.textoOriginal || 'Entrar'; }
        });
    });
  }

  function sair() {
    if (global.crmNotificacoes) global.crmNotificacoes.stop();
    if (global.crmAvisos) global.crmAvisos.parar();
    if (global.crmConversas) global.crmConversas.unmount({ logout: true });
    S.encerrar();
    SB.sair().then(function () { global.location.reload(); });
  }

  function abrirApp() {
    els.acesso.hidden = true;
    els.app.hidden = false;

    S.init({ usuario: { id: app.perfil && app.perfil.id, nome: app.usuario, papel: app.perfil && app.perfil.papel } })
      .then(desenharApp)
      .catch(function (e) {
        console.error('[crm] falha ao carregar os dados:', e);
        els.main.innerHTML =
          '<div class="vazio"><strong>Não consegui carregar os dados.</strong>' +
          '<p>Verifique a conexão e recarregue a página.</p></div>';
      });
  }

  function desenharApp() {
    montarNav();
    montarHeader();
    ligarEventosGlobais();
    if (global.crmNotificacoes) global.crmNotificacoes.start();

    var rota = (global.location.hash || '').replace('#', '').split('?')[0];
    var inicial = global.CRM_CONFIG.telaInicial;
    app.view = rotaValida(rota) ? rota
      : (NAV.some(function (n) { return n.id === inicial; }) ? inicial : 'painel');

    render();
    if (global.crmAvisos) global.crmAvisos.iniciar({ perfil: app.perfil, irPara: irPara });
    if (rota==='conversas' && global.location.hash.indexOf('?lead=')!==-1) {
      var params=new URLSearchParams(global.location.hash.split('?')[1]);
      global.crmConversas.startLead(params.get('lead'),params.get('texto')||'').catch(function(e){UI.toast(e.message,'erro');});
    }
  }

  function montarNav() {
    els.side.innerHTML =
      '<nav class="nav" aria-label="Seções do CRM">' + NAV.map(function (n) {
        return '<a class="nav-item" href="#' + n.id + '" data-nav="' + n.id + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + n.icone + '"/></svg>' +
          '<span>' + n.nome + '</span>' +
          '<em class="nav-badge" data-badge="' + n.id + '" hidden></em>' +
        '</a>';
      }).join('') + '</nav>' +
      '<div class="side-rodape">' +
        '<button type="button" class="nav-item nav-tema" id="btnTema" role="switch" ' +
          'aria-checked="' + (temaEscuro(app.tema) ? 'true' : 'false') + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M20.5 14.6A8.2 8.2 0 019.4 3.5 8.5 8.5 0 1020.5 14.6z"/></svg>' +
          '<span>Modo escuro</span>' +
          '<i class="nav-chave" aria-hidden="true"></i>' +
        '</button>' +
        '<a class="nav-item nav-config" href="#config" data-nav="config">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="3.2"/>' +
            '<path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 ' +
              '1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 ' +
              '2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 ' +
              '0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 ' +
              '1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 ' +
              '112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 ' +
              '1.6 0 00-1.5 1z"/></svg>' +
          '<span>Configurações</span>' +
        '</a>' +
        '<div class="side-usuario">' +
          UI.avatar(app.usuario) +
          '<div class="su-textos">' +
            '<strong>' + UI.esc(app.usuario) + '</strong>' +
            '<span>' + UI.esc(app.email) + '</span>' +
          '</div>' +
          '<button type="button" class="ico" id="btnSair" title="Sair" aria-label="Sair">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
              'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M15 17l5-5-5-5M20 12H9M12 3H5v18h7"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>';
  }

  function atualizarNav() {
    $$('[data-nav]').forEach(function (a) {
      var ativo = a.dataset.nav === app.view;
      a.classList.toggle('ativo', ativo);
      if (ativo) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    var leads = S.getLeads();

    var urgentes = L.contarUrgentes(leads);
    var badge = $('[data-badge="followups"]');
    if (badge) {
      badge.textContent = urgentes;
      badge.hidden = urgentes === 0;
      badge.setAttribute('aria-label', urgentes + ' leads precisam de atenção');
    }

    var hoje = L.contarAvaliacoesHoje(leads);
    var badgeAgenda = $('[data-badge="agenda"]');
    if (badgeAgenda) {
      badgeAgenda.textContent = hoje;
      badgeAgenda.hidden = hoje === 0;
      badgeAgenda.setAttribute('aria-label',
        hoje === 1 ? '1 avaliação hoje' : hoje + ' avaliações hoje');
    }
  }

  function montarHeader() {
    $('#hdClinica').textContent = global.CRM_CONFIG.clinica;
    $('#hdUnidade').textContent = global.CRM_CONFIG.unidade;
    var av = $('#hdAvatar');
    if (av) {
      av.outerHTML = UI.avatar(app.usuario).replace('class="avatar"',
        'class="avatar" id="hdAvatar" title="' + UI.esc(app.usuario + ' · ' + app.email) + '"');
    }
  }

  function leadsFiltrados() {
    return L.filtrar(S.getLeads(), app.filtros);
  }

  function ordenar(lista) {
    var campo = app.ordenacao.campo;
    var asc = app.ordenacao.asc ? 1 : -1;
    return lista.slice().sort(function (a, b) {
      var va = a[campo], vb = b[campo];
      if (campo === 'etapa') { va = S.indiceEtapa(va); vb = S.indiceEtapa(vb); }
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === 'string') return va.localeCompare(vb, 'pt-BR') * asc;
      return (va > vb ? 1 : va < vb ? -1 : 0) * asc;
    });
  }

  function render(opcoes) {
    opcoes = opcoes || {};
    if (app.view === 'conversas') {
      document.body.dataset.tela = 'conversas';
      document.body.dataset.quadro = 'nao';
      atualizarNav();
      global.crmConversas.mount(els.main);
      return;
    }
    if (global.crmConversas) global.crmConversas.unmount();
    var scrollAtual = els.main ? els.main.scrollTop : 0;
    var todos = S.getLeads();
    var filtrados = leadsFiltrados();
    var html;

    switch (app.view) {
      
      case 'painel':
        html = P.painel(L.filtrar(todos, {
          periodo: app.filtros.periodo, de: app.filtros.de, ate: app.filtros.ate
        }), todos, app.filtros);
        break;
      
      case 'agenda':
        html = A.tela(todos, app.agenda, app.filtros);
        break;
      case 'followups':
        html = V.followups(todos);
        break;
      case 'leads': {
        var visiveis = ordenar(filtrados);
        podarSelecao(visiveis);
        html = V.leadsView(visiveis, app.filtros, todos.length, app.ordenacao, app.selecao);
        break;
      }
      case 'config':
        html = C.tela(app.perfil, app.googleEstado, app.tema);
        break;
      default:
        html = V.pipeline(filtrados, app.filtros, app.modo, todos.length, L.contarUrgentes(todos),
          !!(app.perfil && app.perfil.papel === 'admin'));
    }

    els.main.innerHTML = html;
    
    document.body.dataset.tela = app.view;
    document.body.dataset.quadro =
      (app.view === 'pipeline' && app.modo === 'kanban') ? 'sim' : 'nao';
    atualizarNav();
    if (app.view === 'pipeline' && app.modo === 'kanban') ligarArrastar();
    if (app.view === 'config') { ligarArrastarEtapas(); carregarEstadoGoogle(); if (global.crmWhatsappConfig) global.crmWhatsappConfig.mount(); }
    if (app.view === 'agenda') ligarArrastarAgenda();
    els.main.scrollTop = opcoes.preservarScroll ? scrollAtual : 0;
    
    if (app.view === 'leads') pintarSelecao();
  }

  function irPara(view) {
    
    if (view !== 'leads') app.selecao = {};
    app.view = view;
    global.location.hash = view;
    render();
    document.body.classList.remove('menu-aberto');
  }

  function abrirLead(id, aba) {
    var lead = S.getLead(id);
    if (!lead) return;
    focoAnterior = document.activeElement;
    app.leadAberto = id;
    app.abaDrawer = aba || 'info';
    els.drawer.innerHTML = D.drawer(lead, app.abaDrawer);
    els.drawerOv.classList.add('aberto');
    document.body.classList.add('travado');
    var fechar = $('[data-fechar-drawer]', els.drawer);
    if (fechar) fechar.focus();

    S.carregarHistorico(id).then(function () {
      if (app.leadAberto === id) redesenharDrawer();
    });
  }

  function redesenharDrawer() {
    if (!app.leadAberto) return;
    var lead = S.getLead(app.leadAberto);
    if (!lead) return fecharDrawer();
    els.drawer.innerHTML = D.drawer(lead, app.abaDrawer);
  }

  function fecharDrawer() {
    app.leadAberto = null;
    els.drawerOv.classList.remove('aberto');
    document.body.classList.remove('travado');
    devolverFoco();
  }

  function devolverFoco() {
    if (focoAnterior && document.contains(focoAnterior)) {
      try { focoAnterior.focus(); } catch (e) {}
    }
    focoAnterior = null;
  }

  function abrirModal(html) {
    if (!els.drawerOv.classList.contains('aberto')) focoAnterior = document.activeElement;
    els.modal.innerHTML = html;
    els.modalOv.classList.add('aberto');
    document.body.classList.add('travado');
    var foco = els.modal.querySelector('input, select, textarea, button');
    if (foco) foco.focus();
  }

  function fecharModal() {
    els.modalOv.classList.remove('aberto');
    els.modal.innerHTML = '';
    if (!app.leadAberto) {
      document.body.classList.remove('travado');
      devolverFoco();
    }
  }

  function dataDoPar(campo, prefixo) {
    if (!campo.value) return null;
    var nome = campo.dataset[prefixo];
    var par = campo.closest('[data-par]');
    var hora = par ? par.querySelector('[data-' + prefixo + '-hora="' + nome + '"]') : null;
    if (!hora) return new Date(campo.value + 'T12:00:00').toISOString();
    return UI.combinarDataHora(campo.value, hora.value);
  }

  function tentarMover(id, etapaDestino) {
    var lead = S.getLead(id);
    if (!lead || lead.etapa === etapaDestino) return;

    var avancando = S.indiceEtapa(etapaDestino) > S.indiceEtapa(lead.etapa);
    var pendentes = avancando ? S.requisitosPendentes(lead, etapaDestino) : [];

    if (pendentes.length) {
      abrirModal(D.modalRequisitos(lead, etapaDestino, pendentes));
      $('#reqConfirmar').addEventListener('click', function () {
        var dados = {};
        var faltou = false;
        $$('[data-req]', els.modal).forEach(function (campo) {
          var valor = campo.value;
          if (!valor) { faltou = true; return; }
          dados[campo.dataset.req] = campo.type === 'number' ? Number(valor)
            : campo.type === 'date' ? dataDoPar(campo, 'req')
            : valor;
        });
        if (faltou) { $('#reqErro').hidden = false; return; }

        S.moverEtapa(id, etapaDestino, dados, app.usuario);
        fecharModal();
        concluirMovimento(lead, etapaDestino);
      });
      return;
    }

    S.moverEtapa(id, etapaDestino, null, app.usuario);
    concluirMovimento(lead, etapaDestino);
  }

  function concluirMovimento(lead, etapaDestino) {
    UI.toast(lead.nome + ' → ' + S.getEtapa(etapaDestino).nome, 'ok');
    render();
    redesenharDrawer();
  }

  var arrastando = null;

  function ligarArrastar() {
    $$('.card-lead').forEach(function (card) {
      card.addEventListener('dragstart', function (e) {
        arrastando = card.dataset.lead;
        card.classList.add('arrastando');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', arrastando); } catch (err) {}
      });
      card.addEventListener('dragend', function () {
        card.classList.remove('arrastando');
        arrastando = null;
        $$('.col-corpo').forEach(function (c) { c.classList.remove('sobre'); });
      });
    });

    $$('.col-corpo').forEach(function (col) {
      col.addEventListener('dragover', function (e) {
        if (arrastandoCol) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        col.classList.add('sobre');
      });
      col.addEventListener('dragleave', function (e) {
        if (!col.contains(e.relatedTarget)) col.classList.remove('sobre');
      });
      col.addEventListener('drop', function (e) {
        e.preventDefault();
        col.classList.remove('sobre');
        if (arrastandoCol) return;
        var id = arrastando || e.dataTransfer.getData('text/plain');
        if (id) tentarMover(id, col.dataset.drop);
      });
    });
    ligarArrastarColunas();
  }

  var arrastandoCol = null;

  function ligarArrastarColunas() {
    var quadro = $('.kanban');
    if (!quadro) return;
    $$('.col-topo[draggable="true"]', quadro).forEach(function (topo) {
      var col = topo.closest('.col');
      topo.addEventListener('dragstart', function (e) {
        arrastandoCol = col;
        col.classList.add('arrastando');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', ''); } catch (err) {}
      });
      topo.addEventListener('dragend', function () {
        col.classList.remove('arrastando');
        arrastandoCol = null;
        salvarOrdemColunas();
      });
    });
    quadro.addEventListener('dragover', function (e) {
      if (!arrastandoCol) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      var alvo = e.target.closest && e.target.closest('.col');
      if (!alvo || alvo === arrastandoCol) return;
      
      var caixa = alvo.getBoundingClientRect();
      var antes = (e.clientX - caixa.left) < (caixa.width / 2);
      quadro.insertBefore(arrastandoCol, antes ? alvo : alvo.nextSibling);
    });
    quadro.addEventListener('drop', function (e) { if (arrastandoCol) e.preventDefault(); });
  }

  function salvarOrdemColunas() {
    var ordem = $$('.kanban .col').map(function (c) { return c.dataset.etapa; });
    var etapas = S.getEtapas();
    if (ordem.join() === etapas.map(function (e) { return e.id; }).join()) return;
    var porId = {};
    etapas.forEach(function (e) { porId[e.id] = e; });
    S.salvarEtapas(ordem.map(function (id) { return porId[id]; }).filter(Boolean));
    UI.toast('Ordem das etapas atualizada', 'ok');
    render({ preservarScroll: true });
  }

  function novaEtapaPipeline() {
    abrirModal('' +
      '<header class="md-topo"><h2>Nova etapa</h2>' +
        '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button></header>' +
      '<form class="md-corpo" id="neForm">' +
        '<label class="dr-campo"><span>Nome da etapa</span>' +
          '<input type="text" id="neNome" maxlength="60" required placeholder="Ex: Pós-venda"></label>' +
        '<p class="md-intro">Ela entra no fim do quadro. Dá para arrastá-la para outra posição.</p>' +
      '</form>' +
      '<footer class="md-pe">' +
        '<button type="button" class="btn-txt" data-fechar-modal>Cancelar</button>' +
        '<button type="submit" form="neForm" class="btn-cheio">Criar etapa</button>' +
      '</footer>');
    $('#neForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var nome = $('#neNome').value.trim();
      if (!nome) return;
      S.criarEtapa({ nome: nome, slaFollowup: 3, cor: '#3f7d68' });
      fecharModal();
      UI.toast('Etapa criada', 'ok');
      render({ preservarScroll: true });
      var quadro = $('.kanban');
      if (quadro) quadro.scrollLeft = quadro.scrollWidth;
    });
  }

  var arrastandoAgenda = null;

  function ligarArrastarAgenda() {
    $$('[data-agitem]').forEach(function (el) {
      el.addEventListener('dragstart', function (e) {
        arrastandoAgenda = el.dataset.agitem;
        el.classList.add('arrastando');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', arrastandoAgenda); } catch (err) {}
      });
      el.addEventListener('dragend', function () {
        el.classList.remove('arrastando');
        arrastandoAgenda = null;
        $$('[data-ag-drop]').forEach(function (d) { d.classList.remove('sobre'); });
      });
    });

    $$('[data-ag-drop]').forEach(function (alvo) {
      alvo.addEventListener('dragover', function (e) {
        if (!arrastandoAgenda) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        alvo.classList.add('sobre');
      });
      alvo.addEventListener('dragleave', function (e) {
        if (!alvo.contains(e.relatedTarget)) alvo.classList.remove('sobre');
      });
      alvo.addEventListener('drop', function (e) {
        e.preventDefault();
        alvo.classList.remove('sobre');
        var id = arrastandoAgenda || e.dataTransfer.getData('text/plain');
        if (id) reagendarPorArraste(id, alvo.dataset.agDrop);
      });
    });
  }

  function reagendarPorArraste(id, chaveDia) {
    var lead = S.getLead(id);
    
    if (!lead || !chaveDia) return;

    var atual = UI.paraData(lead.dataAgendamento);
    var hora = UI.fmtHoraInput(atual) || '09:00';
    var novo = UI.combinarDataHora(chaveDia, hora);
    if (!novo) return;
    if (atual && UI.fmtDataInput(atual) === chaveDia) return;   

    S.agendarAvaliacao(id, novo, app.usuario);
    UI.toast(lead.nome + ' → ' + UI.fmtDataHora(novo), 'ok');
    render();
    redesenharDrawer();
  }

  function ligarArrastarEtapas() {
    var lista = $('#cfgEtapas');
    if (!lista) return;
    var bloco = null;

    $$('[data-pegar]', lista).forEach(function (pegador) {
      var meu = pegador.closest('.cfg-etapa-bloco');
      
      ['mousedown', 'touchstart'].forEach(function (ev) {
        pegador.addEventListener(ev, function () { meu.draggable = true; });
      });
      ['mouseup', 'touchend', 'touchcancel'].forEach(function (ev) {
        pegador.addEventListener(ev, function () { meu.draggable = false; });
      });
    });

    $$('.cfg-etapa-bloco', lista).forEach(function (el) {
      el.addEventListener('dragstart', function (e) {
        bloco = el;
        el.classList.add('arrastando');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', el.dataset.etapa); } catch (err) {}
      });

      el.addEventListener('dragend', function () {
        el.classList.remove('arrastando');
        el.draggable = false;
        bloco = null;
        $$('.cfg-etapa-bloco', lista).forEach(function (b) { b.classList.remove('alvo'); });
        atualizarSelosEtapas();
      });
    });

    lista.addEventListener('dragover', function (e) {
      if (!bloco) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      var alvo = e.target.closest && e.target.closest('.cfg-etapa-bloco');
      if (!alvo || alvo === bloco) return;

      var caixa = alvo.getBoundingClientRect();
      var antes = (e.clientY - caixa.top) < (caixa.height / 2);
      lista.insertBefore(bloco, antes ? alvo : alvo.nextSibling);
    });

    lista.addEventListener('drop', function (e) { e.preventDefault(); });
  }

  function atualizarSelosEtapas() {
    var blocos = $$('#cfgEtapas .cfg-etapa-bloco');
    blocos.forEach(function (b, i) {
      var selo = $('.cfg-selo', b);
      var texto = i === 0 ? 'Entrada' : (i === blocos.length - 1 ? 'Fecha a venda' : '');
      if (texto && !selo) {
        var meta = $('.cfg-etapa-meta', b);
        if (meta) meta.insertAdjacentHTML('afterbegin', '<span class="cfg-selo">' + texto + '</span>');
      } else if (texto && selo) {
        selo.textContent = texto;
      } else if (!texto && selo) {
        selo.remove();
      }
    });
  }

  var MAPA_FILTROS = {
    fBusca: 'busca', fPeriodo: 'periodo', fEtapa: 'etapa', fStatus: 'status',
    fProduto: 'produto', fDe: 'de', fAte: 'ate'
  };

  function aplicarFiltro(elemento) {
    var chave = MAPA_FILTROS[elemento.id];
    if (!chave) return;
    app.filtros[chave] = elemento.value;

    if (chave === 'periodo' && elemento.value !== 'personalizado') {
      app.filtros.de = '';
      app.filtros.ate = '';
    }

    var focoId = document.activeElement ? document.activeElement.id : null;
    var posicao = focoId === 'fBusca' ? document.activeElement.selectionStart : null;

    render();

    if (focoId && $('#' + focoId)) {
      var novo = $('#' + focoId);
      novo.focus();
      if (posicao !== null && novo.setSelectionRange) novo.setSelectionRange(posicao, posicao);
    }
  }

  var aplicarBusca = null;

  var eventosGlobaisLigados = false;
  function ligarEventosGlobais() {
    if (eventosGlobaisLigados) return;
    eventosGlobaisLigados = true;
    document.addEventListener('crm:abrir-conversa', function (event) {
      if (els.app.hidden) return;
      fecharDrawer();
      fecharModal();
      global.crmConversas.openConversation(event.detail.id, event.detail.conexao)
        .catch(function (err) { UI.toast(err.message, 'erro'); });
      if (app.view !== 'conversas') irPara('conversas');
    });
    document.addEventListener('crm:reautenticar', function () {
      if (global.crmConversas) global.crmConversas.unmount();
      S.encerrar();
      fecharDrawer();
      fecharModal();
      mostrarAcesso();
      $('#acSenha').value = '';
      $('#acErro').textContent = 'Sua sessão expirou. Entre novamente para continuar.';
      $('#acErro').hidden = false;
    });
    aplicarBusca = UI.debounce(aplicarFiltro, 220);
    if (temaMedia) {
      var aoMudarTemaSistema = function () {
        if (app.tema === 'sistema') aplicarTema(app.tema);
      };
      if (temaMedia.addEventListener) temaMedia.addEventListener('change', aoMudarTemaSistema);
      else if (temaMedia.addListener) temaMedia.addListener(aoMudarTemaSistema);
    }

    global.addEventListener('hashchange', function () {
      if (els.app.hidden) return;
      var partes = (global.location.hash || '').replace('#', '').split('?');
      var rota = partes[0];
      if (rotaValida(rota) && rota !== app.view) {
        app.view = rota;
        render();
      }
      if (rota === 'conversas' && partes[1]) {
        var params = new URLSearchParams(partes[1]);
        if (params.get('lead')) global.crmConversas.startLead(params.get('lead'), params.get('texto') || '').catch(function (err) { UI.toast(err.message, 'erro'); });
      }
    });

    $('#btnAtualizar').addEventListener('click', function () {
      
      var antes = S.getLeads().length;
      S.recarregar();
      render({ preservarScroll: true });
      var novos = S.getLeads().length - antes;
      UI.toast(novos > 0
        ? novos + (novos === 1 ? ' lead novo chegou' : ' leads novos chegaram')
        : 'Painel atualizado', 'ok');
    });

    S.subscribe(function (evento, dado) {
      if (evento === 'erro') {
        UI.toast('Não consegui salvar: ' + dado.mensagem, 'erro');
        return;
      }
      render({ preservarScroll: true });
      if (app.leadAberto) redesenharDrawer();
    });
    $('#btnNovoLead').addEventListener('click', abrirNovoLead);
    $('#btnMenu').addEventListener('click', function () {
      document.body.classList.toggle('menu-aberto');
    });
    $('#menuVeu').addEventListener('click', function () {
      document.body.classList.remove('menu-aberto');
    });

    $('#hdBusca').addEventListener('input', UI.debounce(function (e) {
      app.filtros.busca = e.target.value;
      if (app.view === 'followups') { app.view = 'leads'; global.location.hash = 'leads'; }
      render({ preservarScroll: true });
      $('#hdBusca').focus();
    }, 260));

    els.side.addEventListener('click', function (e) {
      if (e.target.closest('#btnSair')) return sair();
      if (e.target.closest('#btnTema')) {
        salvarTema(temaEscuro(app.tema) ? 'claro' : 'escuro');
        return;
      }
      if (e.target.closest('[data-nav]')) document.body.classList.remove('menu-aberto');
    });

    els.main.addEventListener('click', aoClicarEmMarcar);
    els.main.addEventListener('click', aoClicarNoConteudo);
    document.addEventListener('click', function (e) {
      var link=e.target.closest('a[href*="#conversas?lead="]');
      if (!link) return;
      e.preventDefault();
      fecharDrawer();
      var destino = link.getAttribute('href').split('#')[1];
      if (global.location.hash.slice(1) === destino) {
        var params = new URLSearchParams(destino.split('?')[1]);
        global.crmConversas.startLead(params.get('lead'), params.get('texto') || '').catch(function (err) { UI.toast(err.message, 'erro'); });
      } else global.location.hash = destino;
    });
    els.main.addEventListener('change', function (e) {
      if (e.target.id === 'selTodos') return marcarTodos(e.target.checked);
      if (MAPA_FILTROS[e.target.id]) return aplicarFiltro(e.target);
      
      if (e.target.id === 'agSituacao') {
        app.agenda.situacao = e.target.value;
        return render();
      }
      
      if (e.target.dataset.trava !== undefined) {
        var pilula = e.target.closest('.cfg-trava');
        if (pilula) pilula.classList.toggle('ativa', e.target.checked);
      }
    });
    els.main.addEventListener('input', function (e) {
      if (e.target.id === 'fBusca') aplicarBusca(e.target);
    });
    
    els.main.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.card-lead');
      if (card) { e.preventDefault(); return abrirLead(card.dataset.lead); }
      var th = e.target.closest('th[data-ord]');
      if (th) { e.preventDefault(); return ordenarPor(th.dataset.ord); }
    });

    els.drawerOv.addEventListener('click', function (e) {
      if (e.target === els.drawerOv) fecharDrawer();
    });
    els.drawer.addEventListener('click', aoClicarNoDrawer);
    els.drawer.addEventListener('change', aoEditarLead);

    els.modalOv.addEventListener('click', function (e) {
      if (e.target === els.modalOv) fecharModal();
    });
    els.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-fechar-modal]')) fecharModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (els.modalOv.classList.contains('aberto')) fecharModal();
      else if (els.drawerOv.classList.contains('aberto')) fecharDrawer();
      else document.body.classList.remove('menu-aberto');
    });

    S.subscribe(function () { atualizarNav(); });
  }

  function ordenarPor(campo) {
    app.ordenacao = {
      campo: campo,
      asc: app.ordenacao.campo === campo ? !app.ordenacao.asc : true
    };
    render();
  }

  function aoClicarNoConteudo(e) {
    var alvo = e.target;
    if (alvo.closest('[data-stop]')) return;

    var irBotao = alvo.closest('[data-ir]');
    if (irBotao) return irPara(irBotao.dataset.ir);

    var abrir = alvo.closest('[data-abrir]');
    if (abrir) return abrirLead(abrir.dataset.abrir);

    var excluirUm = alvo.closest('[data-excluir]');
    if (excluirUm) return confirmarExclusao([excluirUm.dataset.excluir]);

    if (alvo.closest('#selLimpar')) return limparSelecao();
    if (alvo.closest('#selExportar')) return exportarSelecao();
    if (alvo.closest('#selExcluir')) return confirmarExclusao(idsSelecionados());

    var fup = alvo.closest('[data-followup]');
    if (fup) return abrirModalFollowup(fup.dataset.followup);

    var concluir = alvo.closest('[data-concluir]');
    if (concluir) {
      var lead = S.getLead(concluir.dataset.concluir);
      S.concluirFollowup(concluir.dataset.concluir, 'Follow-up realizado', app.usuario);
      UI.toast('Follow-up de ' + lead.nome + ' marcado como feito', 'ok');
      return render();
    }

    var carregaLead = alvo.closest('[data-lead]');
    if (carregaLead && !alvo.closest('button') && !alvo.closest('a')) {
      return abrirLead(carregaLead.dataset.lead);
    }

    var modo = alvo.closest('button[data-modo]');
    if (modo) { app.modo = modo.dataset.modo; return render(); }

    var agModo = alvo.closest('button[data-agmodo]');
    if (agModo) return trocarModoAgenda(agModo.dataset.agmodo);

    var agNav = alvo.closest('[data-agnav]');
    if (agNav) return navegarAgenda(agNav.dataset.agnav);

    var agDia = alvo.closest('[data-agdia]');
    if (agDia) return abrirDiaAgenda(agDia.dataset.agdia);

    var agSit = alvo.closest('[data-agsituacao]');
    if (agSit) {
      app.agenda.situacao = agSit.dataset.agsituacao;
      
      app.agenda.modo = 'lista';
      app.agenda.dia = null;
      return render();
    }

    var agAgendar = alvo.closest('[data-agendar]');
    if (agAgendar) return abrirModalAgendamento(agAgendar.dataset.agendar);

    var agPresenca = alvo.closest('[data-presenca]');
    if (agPresenca) return marcarPresenca(agPresenca.dataset.presenca);

    if (alvo.closest('#agLimpar')) {
      app.filtros = L.filtrosVazios();
      app.agenda.situacao = 'todos';
      return render();
    }

    if (alvo.closest('#fLimpar')) {
      app.filtros = L.filtrosVazios();
      return render();
    }

    var th = alvo.closest('th[data-ord]');
    if (th) return ordenarPor(th.dataset.ord);

    if (alvo.closest('#btnExportar')) return exportarCSV();

    var acaoCfg = alvo.closest('[data-cfg]');
    if (acaoCfg) return acaoConfig(acaoCfg.dataset.cfg, acaoCfg);
  }

  function valor(id) {
    var el = $('#' + id);
    return el ? el.value.trim() : '';
  }

  function acaoConfig(acao, elemento) {
    switch (acao) {
      case 'salvarClinica': {
        var nome = valor('cfgClinica');
        if (!nome) { $('#cfgClinica').focus(); return; }
        S.salvarPrefs({
          clinica: nome,
          unidade: valor('cfgUnidade'),
          waNumber: S.normalizarWhatsapp(valor('cfgWhats'))
        });
        montarHeader();
        UI.toast('Dados da clínica salvos', 'ok');
        return render({ preservarScroll: true });
      }

      case 'restaurarClinica':
        S.salvarPrefs({ clinica: null, unidade: null, waNumber: null });
        montarHeader();
        UI.toast('Dados da clínica voltaram ao padrão');
        return render({ preservarScroll: true });

      case 'salvarOperacao': {
        var dias = Number(valor('cfgReativacao'));
        if (!dias || dias < 7) { $('#cfgReativacao').focus(); return; }
        S.salvarPrefs({ diasReativacao: dias, telaInicial: valor('cfgTelaInicial') });
        UI.toast('Preferências de operação salvas', 'ok');
        return render({ preservarScroll: true });
      }

      case 'restaurarOperacao':
        S.salvarPrefs({ diasReativacao: null, telaInicial: null });
        UI.toast('Preferências de operação voltaram ao padrão');
        return render({ preservarScroll: true });

      case 'tema':
        salvarTema(elemento.dataset.temaOpcao);
        UI.toast('Tema aplicado neste navegador', 'ok');
        return;

      case 'salvarEtapas': {
        S.salvarEtapas(coletarEtapas());
        UI.toast('Etapas atualizadas', 'ok');
        return render({ preservarScroll: true });
      }

      case 'adicionarEtapa':
        return adicionarEtapa();

      case 'novaEtapaPipeline':
        return novaEtapaPipeline();

      case 'excluirEtapa':
        return excluirEtapa(elemento.dataset.id);

      case 'restaurarEtapas':
        S.restaurarEtapasPadrao();
        UI.toast('Etapas voltaram ao padrão');
        return render({ preservarScroll: true });

      case 'salvarProdutos': {
        var lista = valor('cfgProdutos').split('\n').map(function (linha) {
          return linha.trim();
        }).filter(function (linha) { return linha.length; });
        if (!lista.length) { $('#cfgProdutos').focus(); return; }
        S.salvarPrefs({ produtos: lista });
        UI.toast(lista.length + ' tratamentos salvos', 'ok');
        return render({ preservarScroll: true });
      }

      case 'restaurarProdutos':
        S.salvarPrefs({ produtos: null });
        UI.toast('Lista de tratamentos voltou ao padrão');
        return render({ preservarScroll: true });

      case 'exportarBackup':
        return exportarBackup(elemento);

      case 'trocarSenha':
        return trocarSenha();

      case 'copiarContaGoogle':
        return copiarContaGoogle();

      case 'recarregarGoogle':
        return recarregarEstadoGoogle();

      case 'conectarGoogle':
        return conectarGoogle();

      case 'trocarAgendaGoogle':
        return trocarAgendaGoogle();

      case 'desconectarGoogle':
        return desconectarGoogle();
    }
  }

  var buscandoGoogle = false;

  function carregarEstadoGoogle() {
    if (app.googleEstado || buscandoGoogle) return;
    if (!app.perfil || app.perfil.papel !== 'admin') return;

    buscandoGoogle = true;
    SB.google({ acao: 'estado' }).then(function (r) {
      app.googleEstado = r;
    }).catch(function (e) {
      console.warn('[crm] nao consegui ler o estado do Google:', e.message);
      app.googleEstado = { erro: e.message };
    }).then(function () {
      
      buscandoGoogle = false;
      if (app.view === 'config') render({ preservarScroll: true });
    });
  }

  function recarregarEstadoGoogle() {
    app.googleEstado = null;
    avisoGoogle('Conferindo…', true);
    carregarEstadoGoogle();
  }

  function avisoGoogle(texto, ok) {
    var el = $('#cfgGoogleAviso');
    if (!el) return;
    el.textContent = texto;
    el.hidden = false;
    el.classList.toggle('nota-ok', !!ok);
  }

  function traduzirErroGoogle(msg) {
    var m = String(msg || '');
    if (/not found|não encontrada|notFound/i.test(m)) {
      return 'Não encontrei essa agenda. Confira o ID e se ela foi ' +
        'compartilhada com o sistema.';
    }
    if (/forbidden|permission|insufficient/i.test(m)) {
      return 'A agenda existe, mas o sistema não tem permissão para alterá-la. ' +
        'No compartilhamento, escolha a permissão de fazer alterações nos eventos.';
    }
    if (/Nenhuma credencial|credencial guardada|client_email/i.test(m)) {
      return 'A ligação com o Google ainda não foi concluída por quem instalou o sistema.';
    }
    if (/invalid_grant/i.test(m)) {
      return 'A credencial do Google foi recusada. Quem instalou o sistema precisa renová-la.';
    }
    return m;
  }

  function pedirAgenda(trocando) {
    var estado = app.googleEstado || {};
    var atual = estado.calendarioId || '';

    abrirModal(D.modalConfirmar(
      trocando ? 'Trocar de agenda' : 'Conectar uma agenda',
      (trocando
        ? 'As próximas avaliações passam a ir para a agenda nova, e as que já ' +
          'estão marcadas são recriadas nela. O que está na agenda atual ' +
          'continua lá — nada é apagado.'
        : 'Antes de conectar, a agenda precisa estar compartilhada com o sistema.') +

      (estado.contaDoSistema
        ? '<p class="cfg-nota" style="margin-top:12px">Compartilhe a agenda com ' +
          '<strong>fazer alterações nos eventos</strong> para:</p>' +
          '<div class="cfg-copiavel"><code id="agdConta">' + UI.esc(estado.contaDoSistema) + '</code>' +
          '<button type="button" class="btn-linha" id="agdCopiar">Copiar</button></div>'
        : '') +

      '<label class="dr-campo" style="margin-top:14px"><span>ID da agenda</span>' +
        '<input type="text" id="agdCal" value="" ' +
          'placeholder="c1a2b3…f9@group.calendar.google.com"></label>' +
      '<p class="cfg-nota">No Google Agenda, abra as configurações da agenda e ' +
        'procure por <strong>Integrar agenda</strong> — o <strong>ID da agenda</strong> ' +
        'está ali, e termina em <em>@group.calendar.google.com</em>.</p>' +
      '<p class="cfg-nota" id="agdErro" hidden></p>',
      trocando ? 'Trocar' : 'Conectar', false));

    var campo = $('#agdCal');
    if (campo) campo.focus();

    var btCopiar = $('#agdCopiar');
    if (btCopiar) {
      btCopiar.addEventListener('click', function () {
        copiarTexto(estado.contaDoSistema, btCopiar);
      });
    }

    $('#mcConfirmar').addEventListener('click', function () {
      var id = campo ? campo.value.trim() : '';
      var erro = $('#agdErro');
      var botao = $('#mcConfirmar');

      if (!id) { campo.focus(); return; }

      botao.disabled = true;
      botao.textContent = 'Conferindo…';

      SB.google({ acao: 'testar', calendarioId: id }).then(function (r) {
        var trocouDeAgenda = atual && atual !== id;
        return SB.google({
          acao: 'configurar',
          calendarioId: id,
          calendarioNome: r.calendario || '',
          ativo: true
        }).then(function () {
          fecharModal();
          app.googleEstado = null;
          UI.toast('Conectado à agenda "' + (r.calendario || id) + '"', 'ok');

          return (trocouDeAgenda ? S.esquecerEventosDoGoogle() : Promise.resolve(0))
            .then(function () { render(); sincronizarGoogle(); });
        });
      }).catch(function (e) {
        botao.disabled = false;
        botao.textContent = trocando ? 'Trocar' : 'Conectar';
        if (erro) { erro.textContent = traduzirErroGoogle(e.message); erro.hidden = false; }
      });
    });
  }

  function copiarTexto(texto, botao) {
    var rotulo = botao ? botao.textContent : '';
    function avisar(msg) {
      if (!botao) return;
      botao.textContent = msg;
      global.setTimeout(function () { botao.textContent = rotulo; }, 1800);
    }
    if (global.navigator && global.navigator.clipboard) {
      global.navigator.clipboard.writeText(texto)
        .then(function () { avisar('Copiado'); })
        .catch(function () { selecionar(texto); avisar('Selecione e copie'); });
    } else {
      selecionar(texto);
      avisar('Selecione e copie');
    }
  }

  function selecionar(texto) {
    var alvo = null;
    $('code').forEach(function (c) { if (c.textContent === texto) alvo = c; });
    if (!alvo || !global.getSelection) return;
    var faixa = global.document.createRange();
    faixa.selectNodeContents(alvo);
    var sel = global.getSelection();
    sel.removeAllRanges();
    sel.addRange(faixa);
  }

  function copiarContaGoogle() {
    var estado = app.googleEstado || {};
    var botao = $('[data-cfg="copiarContaGoogle"]');
    if (estado.contaDoSistema) copiarTexto(estado.contaDoSistema, botao);
  }

  function conectarGoogle() { pedirAgenda(false); }

  function trocarAgendaGoogle() { pedirAgenda(true); }

  function desconectarGoogle() {
    var estado = app.googleEstado || {};
    var nome = estado.calendarioNome || 'a agenda';

    abrirModal(D.modalConfirmar('Desconectar a agenda',
      'As avaliações deixam de aparecer em <strong>' + UI.esc(nome) + '</strong>. ' +
      'As que já estão lá continuam — nada é apagado da agenda. ' +
      'Para voltar a usá-la depois, será preciso informar o ID dela de novo.',
      'Desconectar', true));

    $('#mcConfirmar').addEventListener('click', function () {
      var botao = $('#mcConfirmar');
      botao.disabled = true;
      
      SB.google({ acao: 'configurar', calendarioId: '', calendarioNome: '', ativo: false }).then(function () {
        fecharModal();
        app.googleEstado = null;
        UI.toast('Agenda desconectada', 'ok');
        render();
      }).catch(function (e) {
        botao.disabled = false;
        UI.toast(traduzirErroGoogle(e.message), 'erro');
      });
    });
  }

  function sincronizarGoogle() {
    var pendentes = S.getLeads().filter(function (l) {
      return l.dataAgendamento && !l.googleEventId;
    });

    if (!pendentes.length) {
      return avisoGoogle('Todas as avaliações já estão na agenda.', true);
    }

    var feitos = 0;

    function proximo(i) {
      if (i >= pendentes.length) {
        app.googleEstado = null;
        avisoGoogle(feitos + (feitos === 1 ? ' avaliação enviada.' : ' avaliações enviadas.'), true);
        return render();
      }
      avisoGoogle('Enviando ' + (i + 1) + ' de ' + pendentes.length + '…');

      S.espelharAvaliacao(pendentes[i].id);
      feitos++;
      global.setTimeout(function () { proximo(i + 1); }, 400);
    }
    proximo(0);
  }

  function coletarEtapas() {
    var catalogo = (global.CRM_CONFIG && global.CRM_CONFIG.camposTravaveis) || [];
    var atuais = {};
    S.getEtapas().forEach(function (e) { atuais[e.id] = e; });

    return $$('#cfgEtapas .cfg-etapa-bloco').map(function (bloco) {
      var id = bloco.dataset.etapa;
      var base = atuais[id] ? JSON.parse(JSON.stringify(atuais[id])) : { id: id };

      var nomeEtapa = $('[data-campo="nome"]', bloco).value.trim();
      var sla = Number($('[data-campo="slaFollowup"]', bloco).value);
      var cor = $('[data-campo="cor"]', bloco).value;

      if (nomeEtapa) base.nome = nomeEtapa;
      if (sla > 0) base.slaFollowup = sla;
      if (cor) base.cor = cor;

      base.requisitos = $$('[data-trava]', bloco)
        .filter(function (c) { return c.checked; })
        .map(function (c) {
          var def = null;
          catalogo.forEach(function (k) { if (k.campo === c.dataset.trava) def = k; });
          if (!def) return null;
          var req = { campo: def.campo, label: def.label, tipo: def.tipo, obrigatorio: true };
          if (def.opcoesDe) req.opcoesDe = def.opcoesDe;
          return req;
        })
        .filter(function (r) { return !!r; });

      return base;
    });
  }

  function adicionarEtapa() {
    var lista = coletarEtapas();
    S.salvarEtapas(lista);
    var nova = S.criarEtapa({ nome: 'Nova etapa', slaFollowup: 3, cor: '#3f7d68' });
    render();

    var campo = $('.cfg-etapa-bloco[data-etapa="' + nova.id + '"] [data-campo="nome"]');
    if (campo) { campo.focus(); campo.select(); campo.scrollIntoView({ block: 'center' }); }
  }

  function excluirEtapa(id) {
    var etapa = S.getEtapa(id);
    if (!etapa) return;

    var todas = S.getEtapas();
    if (todas.length <= 2) {
      return UI.toast('O funil precisa de pelo menos duas etapas', 'erro');
    }

    var qtd = S.contarLeadsNaEtapa(id);
    var destinos = todas.filter(function (e) { return e.id !== id; });

    var texto = qtd === 0
      ? 'A etapa <strong>' + UI.esc(etapa.nome) + '</strong> está vazia e será removida do quadro.'
      : 'A etapa <strong>' + UI.esc(etapa.nome) + '</strong> tem <strong>' + qtd + ' lead' +
        (qtd === 1 ? '' : 's') + '</strong>. Escolha para onde ' +
        (qtd === 1 ? 'ele vai' : 'eles vão') + ' antes de excluir:' +
        '<label class="dr-campo" style="margin-top:14px"><span>Mover para</span>' +
          '<select id="mcDestino">' +
            destinos.map(function (e) {
              return '<option value="' + UI.esc(e.id) + '">' + UI.esc(e.nome) + '</option>';
            }).join('') +
          '</select></label>';

    abrirModal(D.modalConfirmar('Excluir etapa', texto,
      qtd === 0 ? 'Excluir' : 'Mover e excluir', true));

    $('#mcConfirmar').addEventListener('click', function () {
      var destino = $('#mcDestino') ? $('#mcDestino').value : null;
      var botao = $('#mcConfirmar');
      botao.disabled = true;
      botao.textContent = 'Excluindo…';

      var pendentes = coletarEtapas().filter(function (e) { return e.id !== id; });

      S.excluirEtapa(id, destino).then(function (r) {
        S.salvarEtapas(pendentes);
        fecharModal();
        UI.toast(r.movidos > 0
          ? 'Etapa excluída · ' + r.movidos + ' lead' + (r.movidos === 1 ? '' : 's') + ' movido' +
            (r.movidos === 1 ? '' : 's')
          : 'Etapa excluída', 'ok');
        render();
      }).catch(function (e) {
        botao.disabled = false;
        botao.textContent = qtd === 0 ? 'Excluir' : 'Mover e excluir';
        UI.toast('Não consegui excluir: ' + e.message, 'erro');
      });
    });
  }

  function trocarSenha() {
    var s1 = $('#cfgSenha1'), s2 = $('#cfgSenha2'), aviso = $('#cfgSenhaAviso');

    function avisar(texto) {
      if (!aviso) return;
      aviso.textContent = texto;
      aviso.hidden = false;
    }

    if (!s1 || !s2) return;
    if (s1.value.length < 8) { avisar('A senha precisa ter pelo menos 8 caracteres.'); s1.focus(); return; }
    if (s1.value !== s2.value) { avisar('As duas senhas não são iguais.'); s2.focus(); return; }

    if (aviso) aviso.hidden = true;
    SB.trocarSenha(s1.value).then(function () {
      s1.value = ''; s2.value = '';
      avisar('Simulação concluída. Nenhuma senha foi armazenada.');
      UI.toast('Troca de senha demonstrada.', 'ok');
    }).catch(function (e) {
      avisar('Não consegui trocar a senha: ' + e.message);
    });
  }

  function exportarBackup(botao) {
    if (botao) { botao.disabled = true; botao.textContent = 'Preparando…'; }

    S.exportarEstadoCompleto().then(function (estado) {
      var dados = JSON.stringify(estado, null, 2);
      baixar(new Blob([dados], { type: 'application/json' }),
        'backup-crm-movimento-' + UI.fmtDataInput(new Date()) + '.json');
      UI.toast('Backup baixado', 'ok');
    }).catch(function (e) {
      UI.toast('Não consegui montar o backup: ' + e.message, 'erro');
    }).then(function () {
      if (botao) { botao.disabled = false; botao.textContent = 'Baixar uma cópia (.json)'; }
    });
  }

  function baixar(blob, nomeArquivo) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function aoClicarNoDrawer(e) {
    var alvo = e.target;
    if (alvo.closest('[data-fechar-drawer]')) return fecharDrawer();
    if (alvo.closest('[data-stop]')) return;

    var aba = alvo.closest('[data-aba]');
    if (aba) {
      app.abaDrawer = aba.dataset.aba;
      return redesenharDrawer();
    }

    var presenca = alvo.closest('[data-presenca]');
    if (presenca) return marcarPresenca(presenca.dataset.presenca);

    var cancelar = alvo.closest('[data-cancelar-avaliacao]');
    if (cancelar) return cancelarAvaliacao(cancelar.dataset.cancelarAvaliacao);

    var acao = alvo.closest('[data-acao]');
    if (!acao) return;
    var id = app.leadAberto;
    var lead = S.getLead(id);
    if (!lead) return;

    switch (acao.dataset.acao) {
      case 'avancar': {
        var etapas = S.getEtapas();
        var i = S.indiceEtapa(lead.etapa);
        if (i < etapas.length - 1) tentarMover(id, etapas[i + 1].id);
        break;
      }
      case 'voltar': {
        var lista = S.getEtapas();
        var j = S.indiceEtapa(lead.etapa);
        if (j > 0) tentarMover(id, lista[j - 1].id);
        break;
      }
      case 'followup':
        abrirModalFollowup(id);
        break;
      case 'concluir':
        S.concluirFollowup(id, 'Follow-up realizado', app.usuario);
        UI.toast('Follow-up marcado como feito', 'ok');
        render(); redesenharDrawer();
        break;
      case 'perder':
        abrirModal(D.modalConfirmar('Marcar como perdido',
          '<strong>' + UI.esc(lead.nome) + '</strong> sai do quadro, mas continua na lista de ' +
          'Leads e pode voltar na fila de reativação.', 'Marcar como perdido', true));
        $('#mcMotivoBox').hidden = false;
        $('#mcConfirmar').addEventListener('click', function () {
          S.definirStatus(id, 'perdido', $('#mcMotivo').value, app.usuario);
          fecharModal(); UI.toast(lead.nome + ' marcado como perdido');
          render(); redesenharDrawer();
        });
        break;
      case 'reativar':
        S.definirStatus(id, 'ativo', 'Reativado pela equipe', app.usuario);
        UI.toast(lead.nome + ' voltou para o quadro', 'ok');
        render(); redesenharDrawer();
        break;
      
      case 'excluir':
        confirmarExclusao([id]);
        break;
      case 'registrar': {
        var campo = $('#drNovaInteracao');
        var texto = campo.value.trim();
        if (!texto) { campo.focus(); return; }
        S.registrarInteracao(id, texto, app.usuario);
        UI.toast('Interação registrada', 'ok');
        render(); redesenharDrawer();
        break;
      }
      case 'salvarNotas': {
        var patch = {};
        $$('[data-nota]', els.drawer).forEach(function (area) {
          patch[area.dataset.nota] = area.value;
        });
        S.atualizarLead(id, patch, { tipo: 'edicao', descricao: 'Anotações atualizadas', autor: app.usuario });
        UI.toast('Anotações salvas', 'ok');
        render();
        break;
      }
    }
  }

  function trocarModoAgenda(modo) {
    app.agenda.modo = modo;
    app.agenda.dia = null;   

    if (modo === 'semana' && UI.mesmoMes(app.agenda.ancora, new Date())) {
      app.agenda.ancora = UI.inicioDoDia(new Date());
    }
    render();
  }

  function navegarAgenda(direcao) {
    var a = app.agenda;
    if (direcao === 'hoje') {
      a.ancora = UI.inicioDoDia(new Date());
      a.dia = a.modo === 'mes' ? UI.inicioDoDia(new Date()) : null;
      return render();
    }
    var sinal = direcao === 'anterior' ? -1 : 1;
    if (a.modo === 'mes') a.ancora = UI.somarMeses(a.ancora, sinal);
    else if (a.modo === 'semana') a.ancora = UI.somarDias(a.ancora, 7 * sinal);
    else a.ancora = UI.somarDias(a.ancora, 30 * sinal);
    a.dia = null;
    render();
  }

  function abrirDiaAgenda(chave) {
    var atual = app.agenda.dia ? UI.fmtDataInput(app.agenda.dia) : null;
    app.agenda.dia = (!chave || chave === atual)
      ? null
      : new Date(chave + 'T12:00:00');   
    render();
  }

  function abrirModalAgendamento(id) {
    var lead = S.getLead(id);
    if (!lead) return;
    abrirModal(D.modalAgendamento(lead));

    var campoData = $('#agData'), campoHora = $('#agHora'), erro = $('#agErro');

    els.modal.addEventListener('click', function (e) {
      var atalho = e.target.closest('[data-hora]');
      if (atalho && campoHora) campoHora.value = atalho.dataset.hora;
    });

    $('#agSalvar').addEventListener('click', function () {
      if (!campoData.value) { erro.hidden = false; campoData.focus(); return; }
      var iso = UI.combinarDataHora(campoData.value, campoHora.value);
      S.agendarAvaliacao(id, iso, app.usuario);
      fecharModal();

      var passou = UI.paraData(iso) < new Date();
      UI.toast(passou
        ? 'Marcada para ' + UI.fmtDataHora(iso) + ' — uma data que já passou'
        : 'Avaliação marcada para ' + UI.fmtDataHora(iso), passou ? 'erro' : 'ok');
      render();
      redesenharDrawer();
    });

    var botaoCancelar = $('#agCancelar');
    if (botaoCancelar) {
      botaoCancelar.addEventListener('click', function () {
        if (botaoCancelar.dataset.confirmando !== 'sim') {
          botaoCancelar.dataset.confirmando = 'sim';
          botaoCancelar.textContent = 'Confirmar cancelamento';
          botaoCancelar.classList.add('confirmando');
          return;
        }
        S.agendarAvaliacao(id, null, app.usuario);
        fecharModal();
        UI.toast('Avaliação cancelada', 'ok');
        render();
        redesenharDrawer();
      });
    }
  }

  var PRESENCA = { veio: true, faltou: false, limpar: null };

  function marcarPresenca(spec) {
    var corte = String(spec || '').lastIndexOf(':');
    if (corte < 1) return;
    var id = spec.slice(0, corte);
    var chave = spec.slice(corte + 1);
    if (!(chave in PRESENCA)) return;

    var lead = S.getLead(id);
    if (!lead) return;

    var valor = PRESENCA[chave];
    if (lead.compareceu === valor) valor = null;

    S.registrarPresenca(id, valor, app.usuario);
    UI.toast(valor === true ? 'Marcado que compareceu'
      : valor === false ? 'Marcado que faltou' : 'Presença voltou para "ainda não sei"', 'ok');
    render();
    redesenharDrawer();
  }

  function cancelarAvaliacao(id) {
    var lead = S.getLead(id);
    if (!lead) return;
    abrirModal(D.modalConfirmar('Cancelar a avaliação',
      'A avaliação de <strong>' + UI.esc(lead.nome) + '</strong>, marcada para ' +
      UI.fmtDataHora(lead.dataAgendamento) + ', sai da agenda. ' +
      'O lead continua na etapa em que está — mover é decisão sua.',
      'Cancelar a avaliação', true));

    $('#mcConfirmar').addEventListener('click', function () {
      S.agendarAvaliacao(id, null, app.usuario);
      fecharModal();
      UI.toast('Avaliação cancelada', 'ok');
      render();
      redesenharDrawer();
    });
  }

  function salvarCampoData(id, campo, iso) {
    if (campo === 'dataAgendamento') {
      S.agendarAvaliacao(id, iso, app.usuario);
      UI.toast(iso ? 'Avaliação marcada para ' + UI.fmtDataHora(iso) : 'Avaliação cancelada', 'ok');
    } else {
      var patch = {}; patch[campo] = iso;
      S.atualizarLead(id, patch, {
        tipo: 'edicao',
        descricao: 'Campo "' + campo + '" atualizado',
        autor: app.usuario
      });
      UI.toast('Alteração salva', 'ok');
    }
    render();
    redesenharDrawer();
  }

  function aoEditarLead(e) {
    var id = app.leadAberto;
    var lead = S.getLead(id);
    if (!lead) return;

    var campoPar = e.target.dataset.editarHora;
    if (campoPar) {
      var inputData = els.drawer.querySelector('[data-editar="' + campoPar + '"]');
      if (!inputData || !inputData.value) {
        
        if (inputData) inputData.focus();
        return;
      }
      return salvarCampoData(id, campoPar, UI.combinarDataHora(inputData.value, e.target.value));
    }

    var campo = e.target.dataset.editar;
    if (!campo) return;

    var valor;
    if (e.target.type === 'checkbox') valor = e.target.checked;
    else if (e.target.type === 'number') valor = e.target.value === '' ? null : Number(e.target.value);
    else if (e.target.type === 'date') return salvarCampoData(id, campo, dataDoPar(e.target, 'editar'));
    else valor = e.target.value;

    if (campo === 'whatsapp') valor = S.normalizarWhatsapp(valor);

    if (campo === 'status') {
      S.definirStatus(id, valor, 'Alterado no painel', app.usuario);
    } else {
      var patch = {}; patch[campo] = valor;
      S.atualizarLead(id, patch, {
        tipo: 'edicao',
        descricao: 'Campo "' + campo + '" atualizado',
        autor: app.usuario
      });
    }

    UI.toast('Alteração salva', 'ok');
    render();
    if (campo === 'status' || campo === 'nome' || campo === 'whatsapp') redesenharDrawer();
  }

  function abrirNovoLead() {
    abrirModal(D.modalNovoLead());
    $('#nlSalvar').addEventListener('click', function () {
      var nome = $('#nlNome').value.trim();
      var whats = $('#nlWhats').value.trim();
      if (nome.length < 2 || whats.replace(/\D/g, '').length < 10) {
        $('#nlErro').hidden = false;
        return;
      }
      var lead = S.criarLead({
        nome: nome,
        whatsapp: whats,
        email: $('#nlEmail').value.trim(),
        origem: $('#nlOrigem').value,
        produtoInteresse: $('#nlProduto').value,
        prioridade: $('#nlPrio').value || 'media',
        paginaOrigem: 'Contato direto',
        proximaAbordagem: 'Primeiro contato.'
      }, 'Lead cadastrado manualmente pela equipe');

      fecharModal();
      UI.toast(lead.nome + ' foi criado', 'ok');
      render();
      abrirLead(lead.id);
    });
  }

  function abrirModalFollowup(id) {
    var lead = S.getLead(id);
    if (!lead) return;
    abrirModal(D.modalFollowup(lead));

    $('#fuSalvar').addEventListener('click', function () {
      var data = $('#fuData').value;
      if (!data) { $('#fuData').focus(); return; }
      var tipoId = $('#fuTipo').value;
      var tipo = global.CRM_CONFIG.tiposFollowup.filter(function (t) { return t.id === tipoId; })[0];

      S.agendarFollowup(id, {
        data: new Date(data + 'T09:00:00').toISOString(),
        tipo: tipoId,
        rotulo: tipo ? tipo.nome : tipoId,
        proximaAbordagem: $('#fuAbordagem').value
      }, app.usuario);

      fecharModal();
      UI.toast('Follow-up de ' + lead.nome + ' agendado para ' + UI.fmtData(data), 'ok');
      render(); redesenharDrawer();
    });
  }

  var ultimaMarcada = null;

  function idsSelecionados() {
    return Object.keys(app.selecao);
  }

  function podarSelecao(visiveis) {
    var sobrevivem = {};
    visiveis.forEach(function (l) {
      if (app.selecao[l.id]) sobrevivem[l.id] = true;
    });
    app.selecao = sobrevivem;
    ultimaMarcada = null;
  }

  function caixasDeMarcar() {
    return Array.prototype.slice.call(els.main.querySelectorAll('input[data-marcar]'));
  }

  function pintarSelecao() {
    var barra = $('#selBarra');
    if (!barra) return;

    var n = idsSelecionados().length;
    barra.hidden = n === 0;
    $('#selN').textContent = n;
    $('#selRotulo').textContent = n === 1 ? 'lead selecionado' : 'leads selecionados';

    var caixas = caixasDeMarcar();
    var marcadas = 0;
    caixas.forEach(function (c) {
      var ligado = !!app.selecao[c.dataset.marcar];
      c.checked = ligado;
      var linha = c.closest('tr');
      if (linha) linha.classList.toggle('marcada', ligado);
      if (ligado) marcadas++;
    });

    var todos = $('#selTodos');
    if (todos) {
      todos.checked = caixas.length > 0 && marcadas === caixas.length;
      todos.indeterminate = marcadas > 0 && marcadas < caixas.length;
    }
  }

  function marcar(id, ligar) {
    if (ligar) app.selecao[id] = true;
    else delete app.selecao[id];
  }

  function aoClicarEmMarcar(e) {
    var caixa = e.target.closest('input[data-marcar]');
    if (!caixa) return;

    var caixas = caixasDeMarcar();
    var atual = caixas.indexOf(caixa);
    var ligar = caixa.checked;

    if (e.shiftKey && ultimaMarcada !== null && ultimaMarcada !== atual) {
      var ini = Math.min(ultimaMarcada, atual);
      var fim = Math.max(ultimaMarcada, atual);
      for (var i = ini; i <= fim; i++) marcar(caixas[i].dataset.marcar, ligar);
    } else {
      marcar(caixa.dataset.marcar, ligar);
    }

    ultimaMarcada = atual;
    pintarSelecao();
  }

  function marcarTodos(ligar) {
    caixasDeMarcar().forEach(function (c) { marcar(c.dataset.marcar, ligar); });
    ultimaMarcada = null;
    pintarSelecao();
  }

  function limparSelecao() {
    app.selecao = {};
    ultimaMarcada = null;
    pintarSelecao();
  }

  function confirmarExclusao(ids) {
    var leads = (ids || []).map(function (id) { return S.getLead(id); })
      .filter(function (l) { return !!l; });
    if (!leads.length) return;

    abrirModal(D.modalExcluirLeads(leads));

    $('#mxConfirmar').addEventListener('click', async function () {
      var alvos = leads.map(function (l) { return l.id; });
      var aberto = app.leadAberto && alvos.indexOf(app.leadAberto) !== -1;

      var button = $('#mxConfirmar');
      button.disabled = true;
      button.textContent = 'Excluindo…';
      var n;
      try { n = await S.excluirLeads(alvos); }
      catch (e) { fecharModal(); if (aberto) fecharDrawer(); UI.toast(e.message, 'erro'); return; }
      alvos.forEach(function (id) { delete app.selecao[id]; });

      fecharModal();
      
      if (aberto) fecharDrawer();

      UI.toast(n === 1 ? 'Lead excluído' : n + ' leads excluídos', 'ok');
    });
  }

  function baixarCSV(lista, nome) {
    var csv = L.paraCSV(lista);
    baixar(new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      nome + '-' + UI.fmtDataInput(new Date()) + '.csv');
    UI.toast(lista.length === 1
      ? '1 lead exportado'
      : lista.length + ' leads exportados', 'ok');
  }

  function exportarCSV() {
    baixarCSV(ordenar(leadsFiltrados()), 'leads-movimento');
  }

  function exportarSelecao() {
    var lista = ordenar(leadsFiltrados()).filter(function (l) {
      return app.selecao[l.id];
    });
    if (!lista.length) return;
    baixarCSV(lista, 'leads-movimento-selecao');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  global.crmApp = app;

})(typeof window !== 'undefined' ? window : globalThis);
