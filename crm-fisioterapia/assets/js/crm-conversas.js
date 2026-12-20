
(function (global) {
  'use strict';
  var S = global.crmStore, W = S.whatsapp, UI = global.crmUI, esc = UI.esc;
  var state = {
    root: null,
    connections: [],
    connection: null,
    profiles: [],
    user: null,
    list: [],
    selected: null,
    items: [],
    templates: [],
    scheduled: [],
    filters: {},
    drafts: {},
    urls: {},
    rates: {},
    loading: false,
    listPages: 1,
    listMore: false,
    listBusy: false,
    listError: '',
    timelineBusy: false,
    timelineMore: false,
    timelineError: '',
    scheduledBusy: false,
    scheduledError: '',
    authExpired: false,
    connectionError: '',
    historyWindow: false,
    locating: false,
    search: { termo: '', rows: [], busy: false, more: false, error: '' },
  };
  var unsubscribe = null,
    poll = null,
    refreshTimer = null,
    searchTimer = null,
    readTimer = null,
    listSequence = 0,
    timelineSequence = 0,
    mountSequence = 0,
    sequence = 0,
    dialog = null,
    recording = null,
    observer = null,
    contextFocus = null;
  var messageSearchTimer = null, messageSearchSequence = 0, searchFocus = null;
  var paths = {
    back: 'M19 12H5m7-7-7 7 7 7',
    refresh: 'M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-2l2 3M4 16l2 3a7 7 0 0 0 12-2',
    attach: 'm8 12 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l8-8',
    record: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8',
    send: 'm3 3 19 9-19 9 4-9-4-9Zm4 9h15',
    context: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3',
    filters: 'M4 6h16M7 12h10M10 18h4',
    close: 'm6 6 12 12M6 18 18 6',
    'search-messages': 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    reply: 'm9 5-7 7 7 7M2 12h11a8 8 0 0 1 8 8',
    check: 'm5 12 4 4L19 6',
    checks: 'm2 12 4 4L16 6m-5 10 3 3L24 9',
    clock: 'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  };
  function icon(key) {
    return paths[key] ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + paths[key] + '"/></svg>' : '';
  }
  function el(s) {
    return state.root && state.root.querySelector(s);
  }
  function id() {
    return crypto.randomUUID();
  }
  function button(action, text, extra) {
    return '<button type="button" class="wa-button' + (action==='back'?' wa-back':'') + '" data-wa="' + action + '" ' + (extra || '') +
      '>' + icon(action) + '<span>' + text + '</span></button>';
  }
  function busy(text) {
    return '<span class="wa-spinner" aria-hidden="true"></span><span>' + esc(text) + '</span>';
  }
  function connectionLabel(c) {
    var value = String(c && c.estado || '').toLowerCase();
    return ({ connected: 'Conectado', conectado: 'Conectado', connecting: 'Conectando', conectando: 'Conectando', disconnected: 'Desconectado', desconectado: 'Desconectado' })[value] || 'Estado ainda não confirmado';
  }
  function durationLabel(seconds) {
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  function textHTML(text) {
    return String(text || '').split(/(https?:\/\/[^\s<>]+)/gi).map(function (part) {
      if (!/^https?:\/\//i.test(part)) return esc(part);
      var url = part.replace(/[.,;!?)]+$/, ''), suffix = part.slice(url.length);
      return '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(url) + '</a>' + esc(suffix);
    }).join('');
  }
  function dayKey(d) {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date(d));
  }
  function dayLabel(d) {
    var now = new Date(), yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return dayKey(d) === dayKey(now) ? 'Hoje' : dayKey(d) === dayKey(yesterday) ? 'Ontem' : new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', year: 'numeric' });
  }
  function date(d) {
    return d
      ? new Date(d).toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
      : '—';
  }
  function relative(d) {
    if (!d) return '';
    var m = Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 60000));
    return m < 1
      ? 'agora'
      : m < 60
      ? 'há ' + m + ' min'
      : m < 1440
      ? 'há ' + Math.floor(m / 60) + 'h'
      : 'há ' + Math.floor(m / 1440) + ' dias';
  }
  function name(c) {
    return c.lead && c.lead.nome || c.nome_contato || c.telefone || 'Contato não cadastrado';
  }
  function profile(pid) {
    var p = state.profiles.find(function (x) {
      return x.id === pid;
    });
    return p ? p.nome : 'Sem responsável';
  }
  function status(c) {
    return c.estado === 'aguardando_equipe'
      ? 'Aguardando equipe'
      : c.estado === 'aguardando_lead'
      ? 'Aguardando lead'
      : 'Sem mensagens';
  }
  function stage(c) {
    var e = S.getEtapa(c.lead && c.lead.etapa);
    return e ? e.nome : 'Contato não cadastrado';
  }
  function error(e) {
    if (e.status === 401 || e.code === 'SEM_SESSAO' || e.code === 'PGRST301' || e.code === 'PGRST303') {
      state.authExpired = true;
      stopRecording(true);
      if (el('.wa-session')) el('.wa-session').hidden = false;
      renderComposer();
    }
    UI.toast(e.message || 'Não foi possível concluir.', 'erro');
  }
  function draft() {
    var key = state.selected && state.selected.id;
    return key
      ? (state.drafts[key] || (state.drafts[key] = { texto: '', mode: 'mensagem', request: id(), revision: 0 }))
      : {};
  }
  async function action(acao, data) {
    return W.acao(
      acao,
      Object.assign({
        conversa_id: state.selected && state.selected.id,
        conexao_id: state.connection && state.connection.id,
      }, data),
    );
  }
  function shell() {
    return '<section class="wa-shell" aria-label="Conversas"><div class="wa-session" role="alert" hidden>Sua sessão expirou. O rascunho permanece nesta aba. ' + button('login', 'Entrar novamente') + '</div><aside class="wa-inbox"><header class="wa-list-head"><div><span class="wa-eyebrow">ATENDIMENTO</span><h1>Conversas</h1></div>' +
      button('refresh', '', 'aria-label="Atualizar conversas" title="Atualizar conversas"') +
      '</header><div class="wa-connection"></div><div class="wa-search"><label class="sr-only" for="waSearch">Buscar nome ou telefone</label><input id="waSearch" type="search" placeholder="Buscar nome ou telefone" autocomplete="off">' + button('filters', 'Filtros', 'aria-expanded="false" aria-controls="waFilters"') + '</div><div class="wa-filters" id="waFilters" hidden><div class="wa-filter-row"><select id="waState" aria-label="Filtrar estado"><option value="">Todos os estados</option><option value="aguardando_equipe">Aguardando equipe</option><option value="aguardando_lead">Aguardando lead</option></select><select id="waOwner" aria-label="Filtrar responsável"><option value="">Toda a equipe</option></select></div><select id="waStage" aria-label="Filtrar etapa"><option value="">Todas as etapas</option>' +
      S.getEtapas().map(function (e) {
        return '<option value="' + esc(e.id) + '">' + esc(e.nome) + '</option>';
      }).join('') +
      '</select><div class="wa-filter-row"><label><input id="waUnread" type="checkbox"> Não lidas</label><label><input id="waFollowup" type="checkbox"> Follow-up pendente</label></div><select id="waOrder" aria-label="Ordenar conversas"><option value="">Atividade mais recente</option><option value="espera">Maior tempo aguardando equipe</option></select>' + button('clear-filters', 'Limpar filtros') + '</div><div class="wa-quick-filters" role="group" aria-label="Filtros rápidos">' + [['todas','Todas'],['nao_lidas','Não lidas'],['minhas','Minhas'],['aguardando','Aguardando equipe']].map(function (f) { return button('quick-filter', f[1], 'data-filter="' + f[0] + '" aria-pressed="' + (f[0] === 'todas') + '"'); }).join('') + '</div><div class="wa-list-feedback" role="status"></div><div class="wa-list" aria-label="Lista de conversas"><div class="wa-loading">' + busy('Carregando conversas…') + '</div></div><div class="wa-list-footer"><span class="wa-sync" role="status">Conectando ao CRM…</span>' +
      button('more-list', 'Carregar mais', 'hidden') +
      '</div></aside><section class="wa-thread"><div class="wa-empty"><span class="wa-empty-mark">CM</span><h2>Escolha uma conversa</h2><p>Acompanhe o atendimento e defina o próximo passo de cada contato.</p></div></section><div class="wa-context-backdrop" data-wa="context-close" hidden></div><aside class="wa-context" role="dialog" aria-modal="true" aria-labelledby="waContextTitle" hidden></aside><aside class="wa-message-search" role="dialog" aria-modal="true" aria-labelledby="waMessageSearchTitle" hidden></aside></section>';
  }
  function renderConnection() {
    var box = el('.wa-connection'), c = state.connection;
    if (!box || !c) return;
    var select = box.querySelector('select');
    if (!select) {
      box.innerHTML = '<select id="waConnection" aria-label="Conexão"></select><div class="wa-connection-state" role="status"></div>';
      select = box.querySelector('select');
    }
    var options = state.connections.map(function (item) { return '<option value="' + esc(item.id) + '">' + esc(item.arquivada_em ? 'Número antigo' + (item.numero ? ' · ' + item.numero : '') : item.nome) + '</option>'; }).join('');
    if (select.dataset.options !== options) { select.innerHTML = options; select.dataset.options = options; }
    select.value = c.id;
    select.hidden = state.connections.length === 1;
    var connected = connectionLabel(c) === 'Conectado';
    box.querySelector('.wa-connection-state').innerHTML = '<span class="wa-connection-badge' + (connected ? ' is-connected' : '') + '"><i aria-hidden="true"></i>WhatsApp · ' + esc(connectionLabel(c)) + '</span><span>' + (!c.ativo || !c.envios_habilitados ? 'Envios pausados' : 'Envios liberados') + '</span>' + (state.connectionError ? '<span class="wa-inline-error">Estado sem atualização</span>' : '');
  }
  function restoreFilters() {
    var map = { waSearch: 'busca', waOrder: 'ordem', waState: 'estado', waOwner: 'responsavel', waStage: 'etapa', waUnread: 'nao_lidas', waFollowup: 'followup' };
    Object.keys(map).forEach(function (key) {
      var field = el('#' + key);
      if (!field) return;
      if (field.type === 'checkbox') field.checked = !!state.filters[map[key]];
      else field.value = state.filters[map[key]] || '';
    });
    renderFilterCount();
  }
  function renderFilterCount() {
    var target = el('[data-wa="filters"]');
    var count = Object.keys(state.filters).filter(function (key) { return key !== 'busca' && state.filters[key]; }).length;
    if (target) target.querySelector('span').textContent = 'Filtros' + (count ? ' (' + count + ')' : '');
    var quick = !state.filters.nao_lidas && !state.filters.responsavel && !state.filters.estado ? 'todas'
      : state.filters.nao_lidas && !state.filters.responsavel && !state.filters.estado ? 'nao_lidas'
      : !state.filters.nao_lidas && state.filters.responsavel === state.user?.id && !state.filters.estado ? 'minhas'
      : !state.filters.nao_lidas && !state.filters.responsavel && state.filters.estado === 'aguardando_equipe' ? 'aguardando' : '';
    if (state.root) state.root.querySelectorAll('[data-wa="quick-filter"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filter === quick)); });
  }
  function resize() {
    if (!state.root) return;
    var shell = el('.wa-shell');
    if (!shell) return;
    shell.classList.toggle('wa-compact', shell.clientWidth < 720);
    var viewport = global.visualViewport;
    var available = (viewport ? viewport.height + viewport.offsetTop : global.innerHeight) - shell.getBoundingClientRect().top - 12;
    shell.style.height = Math.max(180, available) + 'px';
    resizeEditor();
  }
  function resizeEditor() {
    var editor = el('#waText');
    if (!editor) return;
    var compact = el('.wa-shell').clientWidth < 420, note = draft().mode === 'nota';
    editor.placeholder = note ? compact ? 'Nota interna…' : 'Escreva uma nota para a equipe…' : compact ? 'Mensagem…' : 'Escreva uma mensagem…';
    editor.style.height = 'auto';
    editor.style.height = Math.min(120, editor.scrollHeight) + 'px';
  }
  
  function conversationGone(e) { return e && (e.code === 'PGRST116' || e.status === 406); }
  function closeGoneConversation() {
    stopRecording(false);
    closeContext(false);
    closeMessageSearch(false);
    timelineSequence++; state.locating = false; state.historyWindow = false;
    state.selected = null;
    state.selecting = null;
    el('.wa-shell').classList.remove('wa-open');
    el('.wa-thread').innerHTML = '<div class="wa-empty"><span class="wa-empty-mark">G</span><h2>Escolha uma conversa</h2><p>Acompanhe o atendimento e defina o próximo passo de cada contato.</p></div>';
    renderList();
  }
  function fallbackContact(){
    var lead=state.pendingLead&&S.getLead(state.pendingLead.id),box=el('.wa-thread');
    if(!lead||!box)return;
    var number=String(lead.whatsapp||'').replace(/\D/g,'');
    if(number.length===10||number.length===11)number='55'+number;
    if(!number)return;
    box.innerHTML='<div class="wa-empty"><h2>'+esc(lead.nome)+'</h2><p>Conecte o WhatsApp demonstrativo nas configurações para continuar.</p><a class="wa-button" href="#config">Configurações</a></div>';
    el('.wa-shell').classList.add('wa-open');
  }
  async function mount(root) {
    if (state.root === root && root.querySelector('.wa-shell') && state.connection && state.ready) {
      return refresh();
    }
    unmount();
    var generation = ++mountSequence;
    state.root = root;
    state.ready = false;
    state.authExpired = false;
    state.listBusy = false;
    state.loading = false;
    root.innerHTML = shell();
    observer = new ResizeObserver(resize);
    observer.observe(root);
    if (global.visualViewport) global.visualViewport.addEventListener('resize', resize);
    if (global.visualViewport) global.visualViewport.addEventListener('scroll', resize);
    global.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', readVisible);
    resize();
    root.addEventListener('click', click);
    root.addEventListener('input', input);
    root.addEventListener('change', change);
    root.addEventListener('keydown', keydown);
    try {
      var info = await W.acao('estado');
      if (generation !== mountSequence || state.root !== root) return;
      // Um número só: conexão arquivada não tem mais histórico próprio, ele foi para a atual.
      state.connections = info.conexoes.filter(function (c) { return !c.arquivada_em; });
      state.profiles = info.perfis;
      if (state.user && state.user.id !== info.usuario.id) {
        Object.values(state.drafts).forEach(disposeDraft);
        state.drafts = {};
        state.selected = null;
        state.list = [];
        state.filters = {};
      }
      state.user = info.usuario;
      state.connection = state.connections.find(function (c) {
        return c.id === state.connectionOverride;
      }) || state.connections.find(function (c) {
        return c.ativo;
      }) || state.connections.filter(function (c) {
        return !c.arquivada_em;
      }).pop() || state.connections[0];
      if (!state.connection) {
        el('.wa-list').innerHTML = '<div class="wa-empty"><h2>WhatsApp ainda não conectado</h2><p>' + (state.user.papel === 'admin' ? 'Configure o WhatsApp para começar o atendimento.</p><a href="#config">Abrir configurações</a>' : 'Peça ao administrador para conectar o WhatsApp.</p>') + '</div>';
        el('.wa-sync').textContent = 'Integração desativada';
        fallbackContact();
        return;
      }
      renderConnection();
      el('#waOwner').innerHTML = '<option value="">Toda a equipe</option><option value="' +
        state.user.id + '">Minhas conversas</option><option value="sem">Sem responsável</option>' +
        state.profiles.map(function (p) {
          return '<option value="' + p.id + '">' + esc(p.nome) + '</option>';
        }).join('');
      restoreFilters();
      state.templateError = '';
      var templates = await W.modelos(state.connection.id).catch(function (e) {
        if (generation !== mountSequence) return [];
        state.templateError = e.message;
        error(e);
        return [];
      });
      if (generation !== mountSequence) return;
      state.templates = templates;
      state.ready = true;
      connectRealtime();
      await loadList();
      if (generation !== mountSequence || !state.root) return;
      if (state.pendingConversation) {
        var pendingConversation = state.pendingConversation;
        state.pendingConversation = null;
        await openConversation(pendingConversation.id, pendingConversation.connection);
      } else if (state.selected && state.selected.conexao_id === state.connection.id) {
        await select(state.selected.id);
      }
      if (state.pendingLead) {
        var pending = state.pendingLead;
        state.pendingLead = null;
        await startLead(pending.id, pending.text);
      }
    } catch (e) {
      if (generation !== mountSequence) return;
      error(e);
      if (el('.wa-sync')) el('.wa-sync').textContent = 'Integração indisponível';
      if (el('.wa-list')) {
        el('.wa-list').innerHTML = '<div class="wa-empty"><p>' + esc(e.message) + '</p>' +
          button('refresh', 'Tentar novamente') + '</div>';
      }
      fallbackContact();
    }
  }
  function connectRealtime() {
    if (unsubscribe) unsubscribe();
    if (poll) clearInterval(poll);
    var generation = mountSequence;
    unsubscribe = W.escutar(state.connection.id, function () {
      if (!state.root || generation !== mountSequence) return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refresh, 220);
    }, function (s) {
      if (!state.root || generation !== mountSequence) return;
      state.realtime = s === 'SUBSCRIBED';
      if (el('.wa-sync')) {
        el('.wa-sync').textContent = s === 'SUBSCRIBED'
          ? 'Atualizado em tempo real'
          : 'Reconectando · atualização periódica ativa';
      }
      if (s === 'SUBSCRIBED') refresh();
    });
    poll = setInterval(function () {
      if (document.visibilityState === 'visible') refresh();
    }, 20000);
  }
  function unmount(options) {
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    clearInterval(poll);
    clearTimeout(refreshTimer);
    clearTimeout(searchTimer);
    clearTimeout(readTimer);
    closeMessageSearch(false);
    messageSearchSequence++;
    if (observer) observer.disconnect();
    observer = null;
    global.removeEventListener('resize', resize);
    if (global.visualViewport) global.visualViewport.removeEventListener('resize', resize);
    if (global.visualViewport) global.visualViewport.removeEventListener('scroll', resize);
    document.removeEventListener('visibilitychange', readVisible);
    closeContext(false);
    if (state.root) {
      if (el('.wa-list')) state.listScroll = el('.wa-list').scrollTop;
      state.root.removeEventListener('click', click);
      state.root.removeEventListener('input', input);
      state.root.removeEventListener('change', change);
      state.root.removeEventListener('keydown', keydown);
    }
    state.root = null;
    sequence++;
    mountSequence++;
    listSequence++;
    timelineSequence++;
    if (recording) stopRecording(!!(options && options.logout));
    if (options && options.logout) {
      Object.values(state.drafts).forEach(disposeDraft);
      state.drafts = {};
      state.selected = null;
      state.connection = null;
      state.list = [];
      state.items = [];
      state.filters = {};
      state.pendingConversation = null;
    }
    if (state.root) state.root.querySelectorAll('audio.wa-player').forEach(function (a) { a.pause(); });
    Object.keys(state.urls).forEach(function (k) {
      URL.revokeObjectURL(state.urls[k]);
    });
    state.urls = {};
    closeDialog();
  }
  /* `quiet`: checagem automática. Busca igual, mas sem aviso de carregando nem
     botão apagado; a tela só muda se os dados mudarem. Um carregamento pedido
     pela pessoa que ainda esteja em curso mantém o aviso. */
  async function loadList(more, quiet) {
    if (!state.connection) return;
    if (more && state.listBusy && !state.listQuiet) return;
    quiet = !!quiet && !(state.listBusy && !state.listQuiet);
    var conn = state.connection.id, token = ++listSequence, filters = Object.assign({}, state.filters);
    var pages = more ? state.listPages + 1 : state.listPages, cursor = null, list = [], rows = [], loaded = 0;
    state.listBusy = true;
    state.listQuiet = quiet;
    if (!quiet) state.listError = '';
    listFeedback();
    try {
      for (var page = 0; page < pages; page++) {
        rows = await W.listar(conn, filters, cursor);
        if (token !== listSequence || !state.root || state.connection.id !== conn) return;
        list = list.concat(rows.filter(function (row) { return !list.some(function (x) { return x.id === row.id; }); }));
        loaded++;
        if (rows.length < 40) break;
        var last = rows[rows.length - 1];
        cursor = { data: last.ultima_mensagem_em || last.criado_em, id: last.id };
      }
      state.list = list;
      state.listPages = loaded;
      state.listMore = rows.length === 40;
      state.listError = '';
      renderList();
    } catch (e) {
      if (token !== listSequence || !state.root) return;
      state.listError = e.message || 'Não foi possível carregar as conversas.';
      if (!state.list.length) renderList();
      error(e);
    } finally {
      if (token === listSequence && state.root) { state.listBusy = false; listFeedback(); }
    }
  }
  function listFeedback() {
    var box = el('.wa-list-feedback'), more = el('[data-wa="more-list"]'), loading = state.listBusy && !state.listQuiet;
    stableHTML(box, state.listError ? '<span class="wa-inline-error">' + esc(state.listError) + '</span>' + button('retry-list', 'Tentar novamente') : loading ? busy('Atualizando conversas…') : '');
    if (el('.wa-list')) el('.wa-list').setAttribute('aria-busy', String(loading));
    if (more) { more.hidden = !state.listMore; more.disabled = loading; }
  }
  function renderList() {
    var box = el('.wa-list');
    if (!box) return;
    var top = box.querySelector('.wa-contact') ? box.scrollTop : state.listScroll || 0;
    if (!state.list.length) {
      var filtered = Object.values(state.filters).some(Boolean);
      var empty = state.listError ? '' : '<div class="wa-empty"><h2>' + (filtered ? 'Nenhuma conversa encontrada' : 'Nenhuma conversa ainda') + '</h2><p>' + (filtered ? 'Tente outro nome, telefone ou ajuste os filtros.' : 'Comece pelo botão de WhatsApp no cadastro de um lead.') + '</p>' + (filtered ? button('clear-filters', 'Limpar filtros') : '') + '</div>';
      if (box.innerHTML !== empty) box.innerHTML = empty;
      return;
    }
    box.querySelectorAll('.wa-empty,.wa-loading').forEach(function (node) { node.remove(); });
    var keep = new Set();
    state.list.forEach(function (c, index) {
      var node = Array.from(box.children).find(function (child) { return child.dataset.id === c.id; });
      if (!node) { node = document.createElement('button'); node.type = 'button'; node.dataset.wa = 'select'; node.dataset.id = c.id; }
      keep.add(node);
      var selected = !!(state.selected && state.selected.id === c.id);
      node.className = 'wa-contact' + (selected ? ' selected' : '') + (c.nao_lidas ? ' has-unread' : '');
      node.setAttribute('aria-pressed', String(selected));
      var html = UI.avatar(name(c)) + '<span class="wa-contact-copy"><span class="wa-contact-top"><strong>' +
          esc(name(c)) + '</strong><time datetime="' + esc(c.ultima_mensagem_em || '') + '" title="' + esc(date(c.ultima_mensagem_em)) + '">' + esc(relative(c.ultima_mensagem_em)) +
          '</time></span><span class="wa-preview">' +
          esc(c.ultima_mensagem || 'Inicie o atendimento') + '</span><span class="wa-contact-bottom"><span class="wa-status ' + esc(c.estado || '') +
          '">' + esc(status(c)) + '</span>' +
          (c.nao_lidas ? '<b class="wa-unread" aria-label="' + Number(c.nao_lidas) + ' mensagens não lidas">' + c.nao_lidas + '</b>' : '') +
          '<span class="wa-owner-name" title="' + esc(profile(c.responsavel_id)) + '">' + esc(profile(c.responsavel_id)) +
          (c.lead && c.lead.proximo_followup && new Date(c.lead.proximo_followup) <= new Date()
            ? ' · Follow-up pendente'
            : '') +
          '</span></span></span>';
      if (node.dataset.html !== html) { node.innerHTML = html; node.dataset.html = html; }
      if (box.children[index] !== node) box.insertBefore(node, box.children[index] || null);
    });
    Array.from(box.children).forEach(function (node) { if (!keep.has(node)) node.remove(); });
    box.scrollTop = top;
  }
  async function select(cid) {
    if (state.selected && state.selected.id === cid && el('#waText')) {
      el('.wa-shell').classList.add('wa-open');
      readVisible();
      return;
    }
    stopRecording(false);
    closeContext(false);
    closeMessageSearch(false);
    state.historyWindow = false;
    state.locating = false;
    state.liveTimeline = null;
    state.windowRetry = null;
    timelineSequence++;
    var seq = ++sequence;
    state.selecting = cid;
    state.items = [];
    state.scheduled = [];
    state.scheduledError = '';
    state.scheduledBusy = true;
    state.timelineError = '';
    state.timelineMore = false;
    state.timelineBusy = false;
    el('.wa-shell').classList.add('wa-open');
    el('.wa-thread').innerHTML = '<div class="wa-thread-loading">' + button('back', 'Voltar à lista') + '<div class="wa-loading" role="status">' + busy('Carregando conversa…') + '</div></div>';
    try {
      var c = await W.conversa(cid);
      if (seq !== sequence || !state.root) return;
      state.selected = c;
      state.selecting = null;
      el('.wa-shell').classList.add('wa-open');
      el('.wa-thread').innerHTML =
        '<header class="wa-thread-head"></header><div class="wa-history-feedback" role="status"></div><div class="wa-window-navigation" hidden></div><div class="wa-timeline" tabindex="0" aria-label="Histórico da conversa"></div><div class="wa-new-messages" hidden>' + button('latest', 'Novas mensagens ↓') + '</div><form class="wa-compose"><div class="wa-compose-body"><div class="wa-compose-tools">' +
        button('mode-message', 'Mensagem', 'aria-pressed="true"') +
        button('mode-note', 'Nota interna', 'aria-pressed="false"') +
        '<select id="waTemplate" aria-label="Usar modelo de mensagem"><option value="">Usar modelo…</option>' +
        state.templates.filter(function (t) {
          return t.ativo;
        }).map(function (t) {
          return '<option value="' + t.id + '">' + esc(t.nome) + '</option>';
        }).join('') +
        '</select>' + button('schedule', 'Agendar', 'title="Agendar mensagem"') + '</div><div class="wa-reply-preview" hidden></div><div class="wa-recording"></div><div class="wa-attachment"></div><div class="wa-compose-feedback" role="status"></div></div><div class="wa-compose-footer">' +
        button('attach', '', 'aria-label="Anexar arquivo" title="Anexar arquivo"') + '<label class="sr-only" for="waText">Mensagem ou nota interna</label><textarea id="waText" rows="1" maxlength="10000" aria-describedby="waComposeHint" placeholder="Escreva uma mensagem…"></textarea>' + button('record', '', 'aria-label="Gravar voz" title="Gravar voz"') +
        '<input id="waFile" type="file" hidden><button class="wa-button wa-primary" type="button" data-wa="send">' + icon('send') + '<span>Enviar</span></button></div><small id="waComposeHint" class="wa-compose-hint">Enter envia · Shift + Enter quebra linha</small></form>';
      var d = draft();
      el('#waText').value = d.texto;
      el('.wa-timeline').addEventListener('scroll', timelineScroll);
      el('.wa-compose').addEventListener('submit', function (event) { event.preventDefault(); });
      renderComposer();
      renderTemplateOptions();
      renderHeader();
      renderContext();
      renderList();
      await Promise.all([loadTimeline(false), loadScheduled()]);
    } catch (e) {
      if (seq !== sequence || !state.root) return;
      if (conversationGone(e)) return closeGoneConversation();
      state.selecting = null;
      el('.wa-thread').innerHTML = '<div class="wa-empty">' + button('back', 'Voltar à lista') + '<h2>Não foi possível abrir a conversa</h2><p>' + esc(e.message) + '</p>' + button('select', 'Tentar novamente', 'data-id="' + esc(cid) + '"') + '</div>';
      error(e);
    }
  }
  function renderHeader() {
    var c = state.selected;
    if (!c || !el('.wa-thread-head')) return;
    var html = button('back', '', 'aria-label="Voltar à lista"') + '<button type="button" class="wa-contact-heading" data-wa="contact-details" aria-label="Ver detalhes de ' + esc(name(c)) + '" aria-haspopup="dialog">' + UI.avatar(name(c)) +
      '<div class="wa-title"><h2>' + esc(name(c)) + '</h2><span class="wa-status ' +
      esc(c.estado || '') + '">' + esc(status(c)) + '</span> <small>' +
      esc(relative(c.ultima_mensagem_em)) +
      '</small></div></button><div class="wa-head-actions"><span>Responsável: <strong>' +
      esc(profile(c.responsavel_id)) + '</strong></span>' +
      (!c.responsavel_id
        ? button('claim', 'Assumir conversa', 'aria-label="Assumir conversa"')
        : c.responsavel_id === state.user.id || state.user.papel === 'admin'
        ? button('owner', 'Alterar responsável', 'aria-label="Alterar responsável"')
        : '') +
      button('search-messages', '', 'aria-label="Buscar na conversa" title="Buscar na conversa" aria-haspopup="dialog"') +
      button('context', '', 'aria-label="Mostrar contexto do lead" title="Detalhes do lead" aria-haspopup="dialog"') + '</div><div class="wa-next-inline"><span>Próxima ação</span> ' + esc(c.lead && c.lead.proxima_abordagem || (c.estado === 'aguardando_equipe' ? 'Responder ao lead' : c.lead && c.lead.proximo_followup ? 'Retomar em ' + date(c.lead.proximo_followup) : 'Definir o próximo contato')) + '</div>';
    stableHTML(el('.wa-thread-head'), html);
  }
  function stableHTML(box, html) {
    if (!box || box.dataset.html === html) return;
    var active = box.contains(document.activeElement) && document.activeElement.dataset.wa;
    box.innerHTML = html;
    box.dataset.html = html;
    if (active) { var target = box.querySelector('[data-wa="' + active + '"]'); if (target) target.focus({ preventScroll: true }); }
  }
  function closeContext(restore) {
    var box = el('.wa-context');
    if (!box || box.hidden) return;
    box.hidden = true;
    el('.wa-context-backdrop').hidden = true;
    el('.wa-inbox').inert = false;
    el('.wa-thread').inert = false;
    if (restore !== false) (contextFocus?.isConnected ? contextFocus : el('.wa-head-actions [data-wa="context"]'))?.focus();
    contextFocus = null;
    if (restore !== false) readVisible();
  }
  function openContext() {
    closeMessageSearch(false);
    var box = el('.wa-context');
    if (!box) return;
    contextFocus = ['context','contact-details'].includes(document.activeElement?.dataset.wa) ? document.activeElement : el('.wa-head-actions [data-wa="context"]');
    box.hidden = false;
    el('.wa-context-backdrop').hidden = false;
    el('.wa-inbox').inert = true;
    el('.wa-thread').inert = true;
    box.querySelector('[data-wa="context-close"]').focus();
  }
  function closeMessageSearch(restore) {
    clearTimeout(messageSearchTimer);
    messageSearchSequence++;
    var box = el('.wa-message-search');
    if (!box || box.hidden) return;
    box.hidden = true;
    el('.wa-context-backdrop').hidden = true;
    el('.wa-context-backdrop').dataset.wa = 'context-close';
    el('.wa-inbox').inert = false;
    el('.wa-thread').inert = false;
    if (restore !== false) (searchFocus?.isConnected ? searchFocus : el('[data-wa="search-messages"]'))?.focus();
    searchFocus = null;
  }
  function openMessageSearch() {
    closeContext(false);
    var box = el('.wa-message-search');
    searchFocus = el('[data-wa="search-messages"]');
    state.search = { termo: '', rows: [], busy: false, more: false, error: '' };
    box.hidden = false;
    box.innerHTML = '<header><h2 id="waMessageSearchTitle">Buscar na conversa</h2>' + button('search-close', '×', 'aria-label="Fechar busca"') + '</header><label class="sr-only" for="waMessageSearch">Buscar mensagens</label><input type="search" id="waMessageSearch" placeholder="Buscar mensagens" maxlength="200" autocomplete="off"><p class="wa-muted">Mensagens e legendas salvas no CRM.</p><div class="wa-message-search-feedback" role="status"></div><div class="wa-search-results"></div>' + button('search-more', 'Carregar mais resultados', 'hidden');
    el('.wa-context-backdrop').dataset.wa = 'search-close';
    el('.wa-context-backdrop').hidden = false;
    el('.wa-inbox').inert = true;
    el('.wa-thread').inert = true;
    renderMessageSearch();
    el('#waMessageSearch').focus();
  }
  function highlighted(text, term) {
    var value = String(text || ''), at = value.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());
    if (at < 0) return esc(value.slice(0, 160));
    var start = Math.max(0, at - 45), end = Math.min(value.length, at + term.length + 90);
    return (start ? '…' : '') + esc(value.slice(start, at)) + '<mark>' + esc(value.slice(at, at + term.length)) + '</mark>' + esc(value.slice(at + term.length, end)) + (end < value.length ? '…' : '');
  }
  function renderMessageSearch() {
    var s = state.search, feedback = el('.wa-message-search-feedback');
    if (!feedback) return;
    var focused = document.activeElement, restore = el('.wa-message-search').contains(focused);
    feedback.innerHTML = s.busy ? busy('Buscando mensagens…') : s.error ? '<span class="wa-inline-error">' + esc(s.error) + '</span>' + button('search-retry', 'Tentar novamente') : s.termo.trim().length < 2 ? 'Digite pelo menos 2 caracteres.' : s.rows.length ? s.rows.length + (s.more ? '+' : '') + ' mensagens encontradas' : 'Nenhuma mensagem encontrada.';
    el('.wa-search-results').innerHTML = s.rows.map(function (row) {
      return '<button type="button" class="wa-search-result" data-wa="search-result" data-id="' + esc(row.id) + '"><strong>' + esc(row.dado.autor_nome || 'Contato') + '</strong><time>' + date(row.data) + '</time><p>' + highlighted(row.dado.texto, s.termo.trim()) + '</p></button>';
    }).join('');
    var more = el('[data-wa="search-more"]');
    more.hidden = !s.more; more.disabled = s.busy;
    if (restore && (!focused.isConnected || focused.disabled || !focused.getClientRects().length)) el('#waMessageSearch').focus({ preventScroll: true });
  }
  async function searchMessages(more) {
    var s = state.search, cid = state.selected?.id, token = ++messageSearchSequence;
    if (!cid || s.termo.trim().length < 2) { renderMessageSearch(); return; }
    var last = more && s.rows[s.rows.length - 1];
    s.busy = true; s.error = ''; s.retryMore = more;
    renderMessageSearch();
    try {
      var rows = await W.buscarMensagens(cid, s.termo.trim(), last ? { data: last.data, id: last.id } : null);
      if (token !== messageSearchSequence || cid !== state.selected?.id || !state.root) return;
      s.rows = more ? s.rows.concat(rows.filter(function (r) { return !s.rows.some(function (x) { return x.id === r.id; }); })) : rows;
      s.more = rows.length === 40;
    } catch (e) {
      if (token !== messageSearchSequence || !state.root) return;
      s.error = e.message || 'Não foi possível buscar mensagens.';
      error(e);
    } finally {
      if (token === messageSearchSequence && state.root) { s.busy = false; renderMessageSearch(); }
    }
  }
  async function loadHistoryWindow(mid, direction) {
    var cid = state.selected?.id, seq = sequence, token = ++timelineSequence, viewport = el('.wa-timeline');
    if (!cid || !viewport) return;
    var edge = direction === 'antes' ? state.items[state.items.length - 1] : state.items[0];
    var cursor = direction && edge ? { data: edge.data, id: edge.id } : null;
    state.locating = true; state.timelineBusy = true; state.timelineQuiet = false; state.timelineError = '';
    state.windowRetry = { id: mid, direction: direction };
    historyFeedback(direction === 'antes');
    try {
      var result = await W.localizarMensagem(cid, mid, cursor, direction || 'centro');
      if (!state.root || seq !== sequence || token !== timelineSequence) return;
      if (!result.itens.length && !direction) throw new Error('A mensagem original está indisponível.');
      if (!state.historyWindow) state.liveTimeline = { items: state.items, more: state.timelineMore };
      var scroll = viewport.scrollTop, height = viewport.scrollHeight;
      state.historyWindow = true;
      state.items = direction ? state.items.concat(result.itens.filter(function (r) { return !state.items.some(function (x) { return x.id === r.id && x.tipo === r.tipo; }); })) : result.itens;
      state.items.sort(function (a, b) { return new Date(b.data) - new Date(a.data) || b.id.localeCompare(a.id); });
      if (direction !== 'depois') state.timelineMore = result.anteriores;
      if (direction !== 'antes') state.windowNewer = result.posteriores;
      renderTimeline(direction === 'antes', state.timelineMore);
      renderWindowNavigation();
      state.windowRetry = null;
      if (direction) viewport.scrollTop = direction === 'antes' ? scroll + viewport.scrollHeight - height : scroll;
      else {
        closeMessageSearch(false);
        var target = el('[data-key="mensagem-' + mid + '"]');
        if (target) {
          target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true });
          target.scrollIntoView({ block: 'center' });
          target.classList.add('wa-located');
          setTimeout(function () { target.classList.remove('wa-located'); }, 2200);
        }
      }
    } catch (e) {
      if (!state.root || seq !== sequence || token !== timelineSequence) return;
      state.timelineError = e.message || 'Não foi possível localizar a mensagem.';
      error(e);
    } finally {
      if (state.root && seq === sequence && token === timelineSequence) {
        state.locating = false; state.timelineBusy = false; historyFeedback();
      }
    }
  }
  function renderWindowNavigation() {
    var box = el('.wa-window-navigation');
    if (!box) return;
    box.hidden = !state.historyWindow;
    box.innerHTML = state.historyWindow ? '<span>Lendo histórico anterior</span>' + (state.windowNewer ? button('newer', 'Mais recentes') : '') + button('latest', 'Voltar às últimas mensagens') : '';
  }
  async function returnToLatest() {
    if (state.historyWindow || state.locating) {
      var cid = state.selected.id, seq = sequence;
      var previous = { items: state.items, more: state.timelineMore, newer: state.windowNewer };
      timelineSequence++; state.locating = true; state.timelineBusy = false; state.historyWindow = false;
      state.items = state.liveTimeline?.items || []; state.timelineMore = !!state.liveTimeline?.more;
      await loadTimeline(false);
      if (!state.root || seq !== sequence || state.selected?.id !== cid) return;
      state.locating = false;
      if (state.timelineError) {
        state.items = previous.items; state.timelineMore = previous.more; state.windowNewer = previous.newer;
        state.historyWindow = true; state.windowRetry = { latest: true }; renderWindowNavigation(); return;
      }
      state.liveTimeline = null; state.windowRetry = null;
      renderWindowNavigation(); historyFeedback();
    }
    var viewport = el('.wa-timeline');
    if (viewport) { viewport.scrollTop = viewport.scrollHeight; el('.wa-new-messages').hidden = true; readVisible(); }
  }
  function canReply(m) {
    return !!m.provedor_id && ['recebida','enviada','entregue','lida'].includes(m.estado) && !m.metadados?.apagada;
  }
  function replyPreview(r) {
    return r.texto || ({ image: 'Imagem', audio: 'Áudio', ptt: 'Mensagem de voz', video: 'Vídeo', document: 'Documento', sticker: 'Figurinha' }[r.tipo] || 'Mensagem');
  }
  function quoteHTML(m) {
    var r = m.resposta || (m.metadados?.resposta ? Object.assign({ disponivel: true }, m.metadados.resposta) : m.metadados?.quoted ? { disponivel: false } : null);
    if (!r) return '';
    if (!r.disponivel || !r.id) return '<div class="wa-quote wa-muted">Mensagem original indisponível</div>';
    return '<button type="button" class="wa-quote" data-wa="quoted-message" data-id="' + esc(r.id) + '" aria-label="Ver mensagem citada"><strong>' + esc(r.autor_nome || 'Contato') + '</strong><span>' + esc(replyPreview(r)) + '</span></button>';
  }
  function chooseReply(mid) {
    var row = state.items.find(function (r) { return r.tipo === 'mensagem' && r.id === mid; }), d = draft();
    if (!row || !canReply(row.dado) || composeBlocked(d)) return;
    d.reply = { id: row.id, autor_nome: row.dado.autor_nome, texto: (row.dado.texto || '').slice(0, 300), tipo: row.dado.tipo };
    d.mode = 'mensagem'; d.revision++; d.request = id();
    state.root.querySelectorAll('.wa-message-menu[open]').forEach(function (menu) { menu.open = false; });
    renderComposer(); el('#waText').focus();
  }
  function composeBlocked(d) {
    return !!(d.sending || d.finishingRecording || state.authExpired || (d.mode !== 'nota' && d.attachment && ['uploading', 'preparing', 'error'].includes(d.attachment.status)) || recording && recording.draft === d || d.attempt && d.attempt.status === 'unknown');
  }
  function renderComposer() {
    var d = draft(), note = d.mode === 'nota';
    var form = el('.wa-compose');
    if (!form) return;
    form.classList.toggle('wa-note-mode', note);
    var sendButton = el('[data-wa="send"]'), activeRecord = recording && recording.draft === d;
    var paused = !note && state.connection && (!state.connection.ativo || !state.connection.envios_habilitados || state.selected.lead && state.selected.lead.whatsapp_preferencias && state.selected.lead.whatsapp_preferencias.bloqueado);
    sendButton.innerHTML = d.sending ? busy(d.attempt && d.attempt.checking ? 'Verificando…' : note ? 'Salvando…' : 'Enviando…') : icon('send') + '<span>' + (d.attempt && d.attempt.status === 'failed' ? 'Revisar e reenviar' : note ? 'Adicionar nota' : 'Enviar') + '</span>';
    sendButton.disabled = composeBlocked(d) || paused || (!d.texto.trim() && (note || !d.media));
    el('[data-wa="mode-note"]').setAttribute('aria-pressed', String(note));
    el('[data-wa="mode-message"]').setAttribute('aria-pressed', String(!note));
    el('.wa-compose-hint').textContent = note
      ? 'Somente a equipe pode ver esta nota.'
      : 'Enter envia · Shift + Enter quebra linha';
    ['attach', 'record', 'schedule'].forEach(function (x) {
      el('[data-wa="' + x + '"]').hidden = note;
      el('[data-wa="' + x + '"]').disabled = composeBlocked(d) || (x === 'schedule' && paused);
    });
    ['mode-note', 'mode-message'].forEach(function (x) { el('[data-wa="' + x + '"]').disabled = !!(d.sending || activeRecord || d.attempt && d.attempt.status === 'unknown'); });
    el('#waTemplate').hidden = note;
    el('#waTemplate').disabled = !!(d.sending || activeRecord || d.attempt && d.attempt.status === 'unknown');
    el('#waText').disabled = !!activeRecord || state.authExpired;
    var replyBox = el('.wa-reply-preview');
    if (replyBox) {
      replyBox.hidden = note || !d.reply;
      stableHTML(replyBox, !note && d.reply ? '<div><strong>Respondendo a ' + esc(d.reply.autor_nome || 'Contato') + '</strong><span>' + esc(replyPreview(d.reply)) + '</span><small id="waReplyScheduleHint">Cancele a citação para agendar esta mensagem.</small></div>' + button('cancel-reply', '×', 'aria-label="Cancelar resposta citada"' + (composeBlocked(d) ? ' disabled' : '')) : '');
    }
    var scheduleButton = el('.wa-compose [data-wa="schedule"]');
    scheduleButton.disabled = scheduleButton.disabled || !!d.reply;
    scheduleButton.title = d.reply ? 'Cancele a citação para agendar esta mensagem.' : 'Agendar mensagem';
    if (d.reply && !note) scheduleButton.setAttribute('aria-describedby', 'waReplyScheduleHint');
    else scheduleButton.removeAttribute('aria-describedby');
    resizeEditor();
    var feedback = el('.wa-compose-feedback');
    feedback.innerHTML = d.attempt && d.attempt.status === 'unknown'
      ? '<span class="wa-inline-error">A resposta do envio não chegou. Verifique antes de enviar novamente.</span>' + button('check-send', 'Verificar envio')
      : d.finishingRecording ? busy('Preparando áudio…') : d.feedback ? '<span class="' + (d.feedbackError ? 'wa-inline-error' : 'wa-muted') + '">' + esc(d.feedback) + '</span>'
      : paused ? '<span>Envios pausados' + (state.selected.lead && state.selected.lead.whatsapp_preferencias && state.selected.lead.whatsapp_preferencias.bloqueado ? ' para este contato.' : ' nesta conexão.') + ' Notas internas continuam disponíveis.</span>' : '';
    if (state.templateError && !note) feedback.innerHTML += '<span>Modelos indisponíveis. </span>' + button('retry-templates', 'Carregar modelos');
    if (d.sending && d.attempt && d.attempt.media) feedback.innerHTML = busy(d.attempt.media.tipo === 'ptt' || d.attempt.media.tipo === 'audio' ? 'Enviando áudio…' : 'Enviando anexo…');
    var recordBox = el('.wa-recording');
    var recordHTML = activeRecord ? '<div class="wa-rec-status" role="status">' + (recording.status === 'permission' ? busy('Aguardando permissão do microfone…') : '<i class="wa-rec-dot" aria-hidden="true"></i><strong>Microfone ativo</strong><canvas class="wa-rec-wave" aria-hidden="true"></canvas><time class="wa-rec-time">' + durationLabel(Math.min(300, (Date.now() - recording.started) / 1000)) + '</time><span class="wa-muted">/ 05:00</span>') + '</div><div class="wa-rec-actions">' + button('cancel-record', 'Cancelar') + (recording.status === 'recording' ? button('finish-record', 'Concluir gravação') : '') + '</div>' : '';
    stableHTML(recordBox, recordHTML);
    recordBox.hidden = !activeRecord;
    renderAttachment(d, note);
  }
  function renderAttachment(d, note) {
    var box = el('.wa-attachment'), a = d.attachment;
    if (!box) return;
    box.hidden = note || !a;
    if (!a) { box.innerHTML = ''; delete box.dataset.attachment; return; }
    if (box.dataset.attachment !== a.key) {
      box.dataset.attachment = a.key;
      var preview = a.type === 'image' ? '<img class="wa-attachment-preview" alt="Prévia do anexo" src="' + esc(a.url) + '">' : ['audio', 'ptt', 'video'].includes(a.type) ? '<' + (a.type === 'video' ? 'video' : 'audio') + ' class="wa-attachment-preview" controls preload="metadata" src="' + esc(a.url) + '"></' + (a.type === 'video' ? 'video' : 'audio') + '>' : '<span class="wa-file-icon" aria-hidden="true">' + icon('attach') + '</span>';
      box.innerHTML = '<div class="wa-attachment-content">' + preview + '<div><strong>' + esc(a.file.name || 'Mensagem de voz') + '</strong><small>' + fileSize(a) + '</small></div></div><div class="wa-attachment-status" role="status"></div><div class="wa-attachment-actions"></div>';
    }
    box.querySelector('.wa-attachment-status').innerHTML = a.status === 'preparing' ? busy(a.type === 'ptt' ? 'Preparando áudio…' : 'Preparando imagem…') : a.status === 'uploading' ? busy('Carregando anexo…') : a.status === 'error' ? '<span class="wa-inline-error">' + esc(a.error) + '</span>' : '<span>Pronto para enviar · arquivo temporário</span>';
    stableHTML(box.querySelector('.wa-attachment-actions'), (a.status === 'error' ? button('retry-upload', 'Tentar novamente') : '') + button('remove-attachment', 'Remover', d.sending || d.attempt && d.attempt.status === 'unknown' ? 'disabled' : ''));
  }
  async function loadTimeline(older, quiet) {
    if (!state.selected || state.selecting) return;
    if (state.historyWindow) {
      if (older) return loadHistoryWindow(null, 'antes');
      return;
    }
    if (state.timelineBusy && state.timelineConversation === state.selected.id && !(older && state.timelineQuiet)) return;
    var cid = state.selected.id,
      seq = sequence,
      token = ++timelineSequence,
      last = older && state.items[state.items.length - 1];
    state.timelineConversation = cid;
    state.timelineBusy = true;
    state.timelineQuiet = !!quiet;
    if (!quiet) state.timelineError = '';
    historyFeedback(older);
    try {
    var rows = await W.timeline(cid, last ? { data: last.data, id: last.id } : null);
    if (seq !== sequence || token !== timelineSequence || !state.root) return;
    var old = state.items;
    state.items = older
      ? old.concat(rows.filter(function (x) {
        return !old.some(function (y) {
          return x.id === y.id && x.tipo === y.tipo;
        });
      }))
      : rows.concat(old.filter(function (x) {
        return !rows.some(function (y) {
          return x.id === y.id && x.tipo === y.tipo;
        }) && rows.length && new Date(x.data) < new Date(rows[rows.length - 1].data);
      }));
    state.timelineError = '';
    if (older || old.length <= 60) state.timelineMore = rows.length === 60;
    renderTimeline(older, state.timelineMore);
    readVisible();
    } catch (e) {
      if (seq !== sequence || token !== timelineSequence || !state.root) return;
      state.timelineError = e.message || 'Não foi possível carregar o histórico.';
      state.timelineRetryOlder = older;
      error(e);
    } finally {
      if (token === timelineSequence && seq === sequence && state.root) {
        state.timelineBusy = false;
        historyFeedback(older);
      }
    }
  }
  function historyFeedback(older) {
    var box = el('.wa-history-feedback'), timeline = el('.wa-timeline'), more = el('[data-wa="older"]'), loading = state.timelineBusy && !state.timelineQuiet;
    stableHTML(box, state.timelineError ? '<span class="wa-inline-error">' + esc(state.timelineError) + '</span>' + button('retry-history', 'Tentar novamente') : state.locating ? busy('Localizando mensagens…') : loading && !state.items.length ? busy('Carregando histórico…') : '');
    if (timeline) timeline.setAttribute('aria-busy', String(loading));
    if (more) { more.disabled = loading; more.textContent = loading && older ? 'Carregando mensagens…' : 'Carregar histórico anterior'; }
  }
  function timelineScroll() {
    var viewport = el('.wa-timeline');
    if (viewport && viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 80) {
      if (el('.wa-new-messages') && !state.historyWindow) el('.wa-new-messages').hidden = true;
      clearTimeout(readTimer);
      readTimer = setTimeout(readVisible, 120);
    }
  }
  function isReading(cid) {
    var viewport = el('.wa-timeline'), c = state.selected;
    return !!(viewport && c && c.id === cid && !state.authExpired && !state.selecting && !state.historyWindow && !state.locating &&
      document.visibilityState === 'visible' && viewport.getClientRects().length &&
      viewport.clientHeight > 0 && !el('.wa-thread').inert &&
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 80);
  }
  async function readVisible() {
    var c = state.selected;
    if (!c || !isReading(c.id)) return;
    var received = state.items.filter(function (x) { return x.tipo === 'mensagem' && x.dado.direcao === 'entrada' && !x.dado.lida_em; });
    if (!received.length || state.readPending === c.id) return;
    var until = received[0].data;
    state.readPending = c.id;
    try {
      await W.acao('marcar_lidas', { conversa_id: c.id, conexao_id: c.conexao_id, ate: until });
      received.forEach(function (row) { row.dado.lida_em = new Date().toISOString(); });
      document.dispatchEvent(new CustomEvent('crm:conversas-lidas'));
      if (state.root) {
        var contact = state.list.find(function (row) { return row.id === c.id; });
        if (contact && (!contact.ultima_mensagem_em || new Date(contact.ultima_mensagem_em) <= new Date(until))) contact.nao_lidas = 0;
        renderList();
      }
    } catch (e) { if (state.root) error(e); }
    finally { if (state.readPending === c.id) state.readPending = null; }
  }
  function renderTimeline(older, hasMore) {
    var box = el('.wa-timeline');
    if (!box) return;
    var bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 100,
      previousHeight = box.scrollHeight,
      top = box.scrollTop;
    var initial=!box.querySelector('[data-key]');
    var list = state.items.slice().reverse();
    var existingKeys = new Set(Array.from(box.querySelectorAll('[data-key]')).map(function (node) { return node.dataset.key; }));
    var more = box.querySelector('[data-wa="older"]');
    if (!more) {
      more = document.createElement('button');
      more.type = 'button';
      more.className = 'wa-button wa-older';
      more.dataset.wa = 'older';
      more.textContent = 'Carregar histórico anterior';
      box.prepend(more);
    }
    if (older !== undefined) more.hidden = !hasMore;
    var ordered = [more], previousItem = null, lastDay = null;
    box.querySelectorAll('.wa-history-empty').forEach(function (node) { node.remove(); });
    list.forEach(function (item) {
      var day = dayKey(item.data);
      if (day !== lastDay) {
        var separator = box.querySelector('[data-day="' + day + '"]');
        if (!separator) { separator = document.createElement('div'); separator.className = 'wa-day'; separator.dataset.day = day; }
        separator.textContent = dayLabel(item.data);
        ordered.push(separator);
        lastDay = day;
      }
      var key = item.tipo + '-' + item.id;
      var node = box.querySelector('[data-key="' + key + '"]');
      var html = itemHTML(item);
      if (!node) {
        node = document.createElement('article');
        node.dataset.key = key;
        box.appendChild(node);
      }
      if (node.dataset.signature !== html) {
        var player=node.querySelector('.wa-player');
        var mediaId=node.querySelector('[data-media]')?.dataset.media;
        node.innerHTML = html;
        if(player&&mediaId&&node.querySelector('[data-media="'+mediaId+'"]')&&item.dado.midia?.estado==='disponivel'&&new Date(item.dado.midia.expira_em)>new Date()){node.querySelector('[data-media="'+mediaId+'"]').appendChild(player);paintVoice(mediaId);}
        else if(player&&player.pause)player.pause();
        node.dataset.signature = html;
      }
      node.className = 'wa-item ' +
        (item.tipo === 'mensagem'
          ? 'wa-' + item.dado.direcao
          : item.dado.tipo === 'nota'
          ? 'wa-note'
          : 'wa-event');
      var grouped = previousItem && previousItem.tipo === 'mensagem' && item.tipo === 'mensagem' && previousItem.dado.direcao === item.dado.direcao && (previousItem.dado.autor_id || previousItem.dado.autor_nome) === (item.dado.autor_id || item.dado.autor_nome) && dayKey(previousItem.data) === day && new Date(item.data) - new Date(previousItem.data) < 300000;
      node.classList.toggle('wa-grouped', !!grouped);
      ordered.push(node);
      previousItem = item;
    });
    // Ordem estável, sem destruir elementos de áudio/vídeo já carregados.
    ordered.forEach(function (node, index) {
      if (box.children[index] !== node) box.insertBefore(node, box.children[index] || null);
    });
    Array.from(box.children).forEach(function (node) { if (!ordered.includes(node)) node.remove(); });
    if (!list.length) box.insertAdjacentHTML('beforeend', '<div class="wa-history-empty wa-empty"><h2>Comece a conversa</h2><p>Escreva uma mensagem ou registre uma nota interna.</p></div>');
    if (older) box.scrollTop = top + (box.scrollHeight - previousHeight);
    else if ((bottom || initial) && !state.historyWindow) box.scrollTop = box.scrollHeight;
    else if (list.some(function (item) { return item.tipo === 'mensagem' && !existingKeys.has(item.tipo + '-' + item.id); }) && el('.wa-new-messages')) el('.wa-new-messages').hidden = false;
  }
  function itemHTML(item) {
    var m = item.dado;
    if (item.tipo === 'comercial') {
      return '<p>' + esc(m.descricao) + '</p><small>' + esc(m.autor_nome) + ' · ' +
        date(item.data) + '</small>';
    }
    if (item.tipo === 'atividade') {
      return '<strong>' +
        esc(m.tipo === 'nota' ? 'Nota interna — ' + m.autor_nome : 'Atendimento') + '</strong><p>' +
        esc(m.texto) + '</p><small>' + date(item.data) + '</small>';
    }
    var labels = {
      pendente: 'Na fila',
      processando: 'Enviando…',
      incerta: 'Aguardando confirmação · não repita',
      enviada: 'Enviada',
      entregue: 'Entregue',
      lida: 'Lida',
      falhou: 'Falhou',
      cancelada: 'Cancelada',
      recebida: 'Recebida',
    };
    var file = m.midia, media = '';
    if (file) {
      var expired = file.expira_em && new Date(file.expira_em) <= new Date();
      var available = file.estado === 'disponivel' && !expired;
      var caption = file.tipo === 'audio' || file.tipo === 'ptt'
        ? 'Áudio' +
          (file.duracao
            ? ' · ' + Math.floor(file.duracao / 60) + ':' +
              String(Math.floor(file.duracao % 60)).padStart(2, '0')
            : '')
        : file.nome ||
          ({
            image: 'Imagem',
            video: 'Vídeo',
            document: 'Documento',
            sticker: 'Figurinha',
          }[file.tipo] || 'Arquivo');
      if (file.tipo === 'audio' || file.tipo === 'ptt') {
        media = voiceHTML(file, available, available ? ''
          : expired || file.estado === 'expirada' ? 'Arquivo expirado · toque no play para recuperar'
          : file.estado === 'indisponivel' ? 'Mídia indisponível no provedor · toque no play para tentar de novo'
          : '');
      } else media = '<div class="wa-media" data-media="' + file.id + '"><strong>' + esc(caption) +
        '</strong><small>' + (available
          ? 'Disponível até ' + date(file.expira_em)
          : expired || file.estado === 'expirada'
          ? 'Arquivo expirado'
          : file.estado === 'indisponivel'
          ? 'Mídia indisponível no provedor'
          : 'Arquivo ainda não carregado') +
        '</small>' + button(
          available ? 'open-media' : 'recover-media',
          available
            ? 'Abrir arquivo'
            : expired || file.estado === 'indisponivel'
            ? 'Tentar recuperar'
            : 'Carregar arquivo',
          'data-id="' + file.id + '"',
        ) + '</div>';
    }
    var deliveryIcon = ['pendente','processando'].includes(m.estado) ? icon('clock') : m.estado === 'enviada' ? icon('check') : ['entregue','lida'].includes(m.estado) ? icon('checks') : '';
    return '<div class="wa-message' + (m.estado === 'falhou' ? ' wa-message-failed' : m.estado === 'incerta' ? ' wa-message-uncertain' : '') + '">' +
      (canReply(m) ? '<details class="wa-message-menu"><summary aria-label="Ações da mensagem" title="Ações da mensagem">⌄</summary>' + button('reply', 'Responder', 'data-id="' + esc(item.id) + '"') + '</details>' : '') +
      '<strong class="wa-message-author">' + esc(m.autor_nome || (m.direcao === 'entrada' ? name(state.selected) : 'Equipe')) +
      '</strong>' + quoteHTML(m) + (m.texto ? '<p>' + textHTML(m.texto) + '</p>' : '') + media + '<small class="wa-message-meta"><time datetime="' + esc(item.data) + '" title="' + date(item.data) + '">' +
      new Date(item.data).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) + '</time> <span class="wa-delivery wa-delivery-' + esc(m.estado) + '" title="' + esc(labels[m.estado] || m.estado) + '">' + deliveryIcon + '<span' + (deliveryIcon || m.estado === 'recebida' ? ' class="sr-only"' : '') + '>' + esc(labels[m.estado] || m.estado) + '</span></span></small>' +
      (m.erro_codigo ? '<small class="wa-inline-error">' + esc(sendError(m.erro_codigo)) + '</small>' : '') +
      (m.estado === 'falhou' && m.direcao === 'saida' && m.origem !== 'automatica' && !m.contexto?.agendamento_id ? button('review-send', 'Revisar e reenviar', 'data-id="' + esc(item.id) + '"') : '') + '</div>';
  }
  function sendError(code) {
    if (code === 'RESPOSTA_INVALIDA') return 'A mensagem original está indisponível. Cancele a citação ou escolha outra mensagem para responder.';
    return ({ ANEXO_EXPIRADO: 'O anexo expirou. Selecione o arquivo novamente.', MIDIA_EXPIRADA: 'O anexo expirou. Selecione o arquivo novamente.', ANEXO_AUSENTE: 'O arquivo não está disponível. Anexe novamente.', ENVIOS_PAUSADOS: 'Os envios estão pausados nesta conexão.', CONTATO_BLOQUEADO: 'Os envios estão bloqueados para este contato.', TELEFONE_ALTERADO: 'Revise o telefone e o vínculo deste contato.', DESTINATARIO_BLOQUEADO: 'Este número não está liberado para testes.', TRANSMISSAO_INCERTA: 'Aguardando confirmação do WhatsApp. Não repita o envio.' })[code] || 'Não foi possível concluir o envio. Revise a conexão e tente novamente.';
  }
  async function loadScheduled(quiet) {
    var c = state.selected;
    if (!c) return;
    var seq = sequence;
    if (!quiet) {
      state.scheduledBusy = true;
      state.scheduledError = '';
      renderContext();
    }
    try {
      var rows = await W.agendadas(c.id);
      if (seq !== sequence || !state.root) return;
      state.scheduled = rows;
      state.scheduledError = '';
    } catch (e) {
      if (seq !== sequence || !state.root) return;
      state.scheduledError = e.message;
      error(e);
    } finally {
      if (seq === sequence && state.root) { state.scheduledBusy = false; renderContext(); }
    }
  }
  function renderContext() {
    var c = state.selected, box = el('.wa-context');
    if (!c || !box) return;
    var l = c.lead;
    var html = '<header><span class="wa-eyebrow">JORNADA COMERCIAL</span>' +
      button('context-close', '×', 'aria-label="Fechar contexto"') + '</header><h2 id="waContextTitle">' +
      esc(name(c)) + '</h2><p class="wa-muted">' + esc(c.telefone || 'Número ainda não identificado') + (l ? ' · Prioridade ' + esc(l.prioridade || 'normal') : '') + '</p>' + (l
        ? '<span class="wa-context-stage">' + esc(stage(c)) +
          '</span><dl><dt>Tratamento</dt><dd>' + esc(l.produto_interesse || 'Não informado') +
          '</dd><dt>Avaliação</dt><dd>' + date(l.data_agendamento) + (l.data_agendamento
            ? (l.compareceu === true
              ? ' · Compareceu'
              : l.compareceu === false
              ? ' · Faltou'
              : ' · Presença pendente')
            : '') +
          '</dd><dt>Proposta</dt><dd>' +
          esc(l.valor_proposta != null ? UI.moeda(l.valor_proposta) : 'Não registrada') +
          '</dd><dt>Follow-up</dt><dd>' + date(l.proximo_followup) +
          '</dd><dt>Responsável</dt><dd>' + esc(profile(c.responsavel_id)) +
          '</dd></dl><div class="wa-next"><span>PRÓXIMA AÇÃO</span><p>' +
          esc(
            l.proxima_abordagem || (c.estado === 'aguardando_equipe'
              ? 'Responder ao lead'
              : l.proximo_followup
              ? 'Retomar o contato em ' + date(l.proximo_followup)
              : 'Definir o próximo contato'),
          ) + '</p></div><div class="wa-context-actions"><button class="wa-button" data-abrir="' +
          l.id + '">Abrir lead / Pipeline</button><button class="wa-button" data-agendar="' + l.id +
          '">' + (l.data_agendamento ? 'Remarcar avaliação' : 'Marcar avaliação') + '</button>' +
          button('commercial-followup', 'Definir follow-up') +
          button('schedule', 'Agendar mensagem') +
          (l.compareceu === false ? button('reschedule-template', 'Mensagem para remarcar') : '') +
          button('preferences', 'Preferências de envio') + '</div>'
        : '<p>Este contato ainda não está vinculado a um lead.</p><div class="wa-context-actions">' +
          button('create-lead', 'Criar lead') + button('link-lead', 'Vincular a um lead') +
          '</div>') +
      '<section class="wa-scheduled"><h3>Mensagens agendadas</h3><div role="status">' + (state.scheduledError ? '<span class="wa-inline-error">' + esc(state.scheduledError) + '</span>' + button('retry-scheduled', 'Tentar novamente') : state.scheduledBusy && !state.scheduled.length ? busy('Carregando agendamentos…') : '') + '</div>' +
      ((state.scheduled || []).map(function (a) {
        return '<div class="wa-scheduled-card"><strong>' + esc(a.motivo) + '</strong><small>' +
          date(a.enviar_em) + ' · ' + esc(a.estado) + '</small><p>' + esc(a.texto) + '</p><small>' +
          esc(profile(a.responsavel_id)) +
          (a.erro_codigo ? ' · ' + esc(a.erro_codigo.replace(/_/g, ' ').toLowerCase()) : '') +
          '</small>' + (a.estado === 'agendada'
            ? button('edit-schedule', 'Editar', 'data-id="' + a.id + '"') +
              button('cancel-schedule', 'Cancelar', 'data-id="' + a.id + '"')
            : a.estado==='falhou'&&!a.mensagem_id?button('edit-schedule','Revisar e reatribuir','data-id="'+a.id+'"'):'') +
          '</div>';
      }).join('') || (!state.scheduledBusy && !state.scheduledError ? '<p class="wa-muted">Nenhuma mensagem pendente.</p>' : '')) + '</section>';
    stableHTML(box, html);
  }
  // `manual` é o botão Atualizar; todo o resto roda em silêncio.
  async function refresh(manual) {
    if (!state.root || !state.connection || state.loading || state.authExpired) return;
    state.loading = true;
    var generation = mountSequence;
    var refreshButton = manual === true ? el('[data-wa="refresh"]') : null;
    if (refreshButton) { refreshButton.disabled = true; refreshButton.setAttribute('aria-busy', 'true'); }
    try {
      var info = await W.acao('estado');
      if (generation !== mountSequence || !state.root) return;
      state.connections = info.conexoes.filter(function (c) { return !c.arquivada_em; });
      state.profiles = info.perfis;
      state.connection = info.conexoes.find(function (c) { return c.id === state.connection.id; }) || state.connection;
      state.connectionError = '';
      renderConnection();
      await loadList(false, manual !== true);
      if (generation !== mountSequence || !state.root) return;
      if (state.selected && !state.selecting) {
        var cid = state.selected.id, seq = sequence;
        var c;
        try { c = await W.conversa(cid); } catch (e) {
          if (seq === sequence && conversationGone(e)) return closeGoneConversation();
          throw e;
        }
        if (seq !== sequence) return;
        state.selected = c;
        renderHeader();
        renderContext();
        renderComposer();
        try {
          var templates = await W.modelos(state.connection.id);
          if (seq !== sequence || generation !== mountSequence) return;
          state.templates = templates;
          state.templateError = '';
          renderTemplateOptions();
        } catch (e) {
          if (seq !== sequence || generation !== mountSequence) return;
          state.templateError = e.message;
          if (e.status === 401 || e.code === 'SEM_SESSAO') error(e);
        }
        renderComposer();
        await loadTimeline(false, manual !== true);
        await loadScheduled(manual !== true);
      }
      if (el('.wa-sync')) el('.wa-sync').textContent = state.listError || state.timelineError || state.scheduledError ? 'Atualização parcial · tente novamente' : state.realtime ? 'Atualizado em tempo real' : 'Atualização periódica ativa';
    } catch (e) {
      if (generation !== mountSequence || !state.root) return;
      state.connectionError = e.message;
      renderConnection();
      if (e.code === 'CONVERSA_AUSENTE' || e.code === 'PGRST116') {
        stopRecording(true);
        closeMessageSearch(false);
        timelineSequence++; state.locating = false; state.historyWindow = false;
        state.selected = null;
        el('.wa-thread').innerHTML = '<div class="wa-empty"><h2>Conversa indisponível</h2><p>O contato pode ter sido excluído. Escolha outra conversa.</p>' + button('back', 'Voltar à lista') + '</div>';
        closeContext(false);
      } else if (el('.wa-sync')) el('.wa-sync').textContent = 'Sem atualização · tente novamente';
      if (e.status === 401 || e.code === 'SEM_SESSAO') error(e);
    } finally {
      if (generation === mountSequence) state.loading = false;
      if (refreshButton && refreshButton.isConnected) { refreshButton.disabled = false; refreshButton.removeAttribute('aria-busy'); }
    }
  }
  function input(e) {
    if (e.target.id === 'waMessageSearch') {
      messageSearchSequence++; clearTimeout(messageSearchTimer);
      state.search = { termo: e.target.value, rows: [], busy: false, more: false, error: '' };
      renderMessageSearch();
      messageSearchTimer = setTimeout(function () { searchMessages(false); }, 250);
      return;
    }
    if (e.target.dataset && e.target.dataset.voice) return voiceSeek(e.target);
    if (e.target.id === 'waText') {
      draft().texto = e.target.value;
      draft().request = id();
      draft().revision++;
      renderComposer();
    }
    if (e.target.id === 'waSearch') {
      state.filters.busca = e.target.value;
      state.listPages = 1;
      listSequence++;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        loadList().catch(error);
      }, 250);
    }
  }
  async function change(e) {
    try {
      var target = e.target;
      if (target.id === 'waConnection') {
        state.connection = state.connections.find(function (c) {
          return c.id === target.value;
        });
        state.selected = null;
        var root = state.root;
        unmount();
        state.connectionOverride = target.value;
        await mount(root);
        return;
      }
      if (target.id === 'waTemplate' && target.value) {
        await useTemplate(target.value);
        return;
      }
      if (target.id === 'waFile' && target.files[0]) {
        var file = target.files[0];
        target.value = '';
        await uploadFile(file);
        return;
      }
      var map = {
        waOrder: 'ordem',
        waState: 'estado',
        waOwner: 'responsavel',
        waStage: 'etapa',
        waUnread: 'nao_lidas',
        waFollowup: 'followup',
      };
      if (map[target.id]) {
        state.filters[map[target.id]] = target.type === 'checkbox' ? target.checked : target.value;
        state.listPages = 1;
        renderFilterCount();
        await loadList();
      }
    } catch (e) {
      error(e);
    }
  }
  function keydown(e) {
    var context = el('.wa-context:not([hidden]), .wa-message-search:not([hidden])');
    if (context && !context.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); if (context.classList.contains('wa-message-search')) closeMessageSearch(); else closeContext(); return; }
      if (e.key === 'Tab') {
        var focusable = Array.from(context.querySelectorAll('button,a,input,select,textarea,[tabindex="0"]')).filter(function (node) { return !node.disabled && node.getClientRects().length; });
        var first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    if (e.key === 'Escape') {
      var menu = e.target.closest('.wa-message-menu[open]');
      if (menu) { menu.open = false; menu.querySelector('summary').focus(); }
    }
    if (e.target.id === 'waText' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send().catch(error);
    }
  }
  async function click(e) {
    var target = e.target.closest('[data-wa]');
    if (!target) return;
    var a = target.dataset.wa;
    if (target.disabled) return;
    try {
      if (a === 'search-messages') return openMessageSearch();
      if (a === 'search-close') return closeMessageSearch();
      if (a === 'search-more') return await searchMessages(true);
      if (a === 'search-retry') return await searchMessages(state.search.retryMore);
      if (a === 'search-result' || a === 'quoted-message') return await loadHistoryWindow(target.dataset.id);
      if (a === 'newer') return await loadHistoryWindow(null, 'depois');
      if (a === 'reply') return chooseReply(target.dataset.id);
      if (a === 'cancel-reply') {
        var d = draft(); if (composeBlocked(d)) return;
        d.reply = null; d.revision++; d.request = id(); renderComposer(); el('#waText').focus(); return;
      }
      if (a === 'quick-filter') {
        delete state.filters.nao_lidas; delete state.filters.responsavel; delete state.filters.estado;
        if (target.dataset.filter === 'nao_lidas') state.filters.nao_lidas = true;
        if (target.dataset.filter === 'minhas') state.filters.responsavel = state.user.id;
        if (target.dataset.filter === 'aguardando') state.filters.estado = 'aguardando_equipe';
        if (target.dataset.filter !== 'aguardando' && state.filters.ordem === 'espera') delete state.filters.ordem;
        state.listPages = 1; restoreFilters(); return await loadList();
      }
      if (a === 'select') return await select(target.dataset.id);
      if (a === 'refresh') return state.connection && state.ready ? await refresh(true) : await mount(state.root);
      if (a === 'more-list') return await loadList(true);
      if (a === 'retry-list') return await loadList();
      if (a === 'retry-history') return state.windowRetry?.latest ? await returnToLatest() : state.windowRetry ? await loadHistoryWindow(state.windowRetry.id, state.windowRetry.direction) : await loadTimeline(state.timelineRetryOlder);
      if (a === 'retry-scheduled') return await loadScheduled();
      if (a === 'retry-templates') {
        target.disabled = true;
        try { state.templates = await W.modelos(state.connection.id); state.templateError = ''; renderTemplateOptions(); } finally { renderComposer(); }
        return;
      }
      if (a === 'filters') { el('#waFilters').hidden = !el('#waFilters').hidden; target.setAttribute('aria-expanded', String(!el('#waFilters').hidden)); return; }
      if (a === 'clear-filters') { clearTimeout(searchTimer); state.filters = {}; state.listPages = 1; restoreFilters(); await loadList(); return; }
      if (a === 'latest') return await returnToLatest();
      if (a === 'login') { document.dispatchEvent(new CustomEvent('crm:reautenticar')); return; }
      if (a === 'older') return await loadTimeline(true);
      if (a === 'back') {
        stopRecording(false);
        closeContext(false);
        closeMessageSearch(false);
        el('.wa-shell').classList.remove('wa-open');
        return;
      }
      if (a === 'context' || a === 'contact-details' || a === 'context-close') {
        if (a !== 'context-close') openContext(); else closeContext();
        return;
      }
      if (a === 'mode-message' || a === 'mode-note') {
        draft().mode = a === 'mode-note' ? 'nota' : 'mensagem';
        draft().request = id();
        draft().revision++;
        renderComposer();
        return;
      }
      if (a === 'send') return await send();
      if (a === 'check-send') return await send(true);
      if (a === 'review-send') return reviewSend(target.dataset.id);
      if (a === 'claim') {
        target.disabled = true;
        target.innerHTML = busy('Assumindo…');
        await action('assumir_conversa', { solicitacao_id: id(), versao: state.selected.versao });
        UI.toast('Conversa atribuída a você.', 'ok');
        return await refresh();
      }
      if (a === 'owner') return ownerDialog();
      if (a === 'schedule') return scheduleDialog();
      if (a === 'edit-schedule') {
        return scheduleDialog(state.scheduled.find(function (x) {
          return x.id === target.dataset.id;
        }));
      }
      if (a === 'cancel-schedule') {
        return cancelDialog(state.scheduled.find(function (x) {
          return x.id === target.dataset.id;
        }));
      }
      if (a === 'attach') {
        return showDialog('Anexar exemplo', '<p class="wa-muted">Escolha um material fictício para apresentar o envio de anexos.</p><label>Arquivo<select name="sample"><option value="demo-image">Convite de avaliação · imagem</option><option value="demo-document">Proposta demonstrativa · PDF</option><option value="demo-audio">Áudio de exemplo</option></select></label>', async function (f) {
          var sample = f.get('sample'), blob = await W.midia(sample);
          var kind = sample === 'demo-image' ? 'image' : sample === 'demo-audio' ? 'audio' : 'document';
          await uploadFile(new File([blob], sample === 'demo-image' ? 'convite.svg' : sample === 'demo-audio' ? 'audio.wav' : 'proposta.pdf', { type: blob.type }), kind, kind === 'audio' ? 3 : undefined);
        }, 'Usar anexo');
      }
      if (a === 'remove-attachment') {
        disposeAttachment(draft());
        draft().media = null;
        draft().request = id();
        draft().revision++;
        renderComposer();
        return;
      }
      if (a === 'record') return await startRecording();
      if (a === 'cancel-record') return stopRecording(true);
      if (a === 'finish-record') return stopRecording(false);
      if (a === 'retry-upload') return await retryUpload(draft(), state.selected);
      if (a === 'voice-play') return await voicePlay(target);
      if (a === 'voice-rate') return voiceRate(target.dataset.id);
      if (a === 'open-media' || a === 'recover-media') {
        return await openMedia(target.dataset.id, a === 'recover-media', target);
      }
      if (a === 'create-lead' || a === 'link-lead') return leadDialog(a === 'create-lead');
      if (a === 'commercial-followup') return followupDialog();
      if (a === 'preferences') return preferencesDialog();
      if (a === 'reschedule-template') {
        var template = state.templates.find(function (t) {
          return t.ativo && t.categoria === 'falta';
        });
        if (template) return await useTemplate(template.id);
        UI.toast('Selecione um modelo ou escreva a mensagem para remarcar.', 'ok');
        el('#waText').focus();
      }
    } catch (e) {
      error(e);
    } finally {
      if (a === 'claim' && target.isConnected) { target.disabled = false; target.textContent = 'Assumir conversa'; }
    }
  }
  function renderTemplateOptions() {
    var select = el('#waTemplate');
    if (!select) return;
    var html = '<option value="">' + (state.templates.some(function (t) { return t.ativo; }) ? 'Usar modelo…' : 'Nenhum modelo disponível') + '</option>' + state.templates.filter(function (t) { return t.ativo; }).map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.nome) + '</option>'; }).join('');
    if (select.dataset.options !== html) { select.innerHTML = html; select.dataset.options = html; }
  }
  function clearAttemptContent(d, attempt) {
    if (d.revision === attempt.revision) {
      d.texto = '';
      d.template = null;
      if (state.selected && state.selected.id === attempt.conversation.id && el('#waText')) el('#waText').value = '';
    }
    if (attempt.attachment && d.attachment === attempt.attachment) disposeAttachment(d);
    if (attempt.media && d.media && d.media.id === attempt.media.id) d.media = null;
    if (attempt.reply && d.reply === attempt.reply) d.reply = null;
    d.request = id();
  }
  async function send(check) {
    var c = state.selected, d = draft();
    if (!c || d.sending || state.authExpired || recording && recording.draft === d) return;
    if (!check && composeBlocked(d)) return;
    var text = el('#waText').value;
    if (!check && !text.trim() && (d.mode === 'nota' || !d.media)) return;
    if (!check && d.mode !== 'nota' && (!state.connection.ativo || !state.connection.envios_habilitados)) return;
    var attempt = check ? d.attempt : {
      request: d.attempt && d.attempt.status === 'failed' ? id() : d.request,
      conversation: c, texto: text, mode: d.mode, media: d.mode === 'nota' ? null : d.media,
      attachment: d.mode === 'nota' ? null : d.attachment, template: d.template,
      reply: d.mode === 'nota' ? null : d.reply,
      revision: d.revision,
    };
    if (!attempt) return;
    d.attempt = attempt;
    attempt.checking = !!check;
    attempt.status = 'sending';
    d.sending = true;
    d.feedback = '';
    renderComposer();
    try {
      var result = await W.acao(
        attempt.mode === 'nota' ? 'adicionar_nota' : 'enviar',
        Object.assign(
          { conversa_id: attempt.conversation.id, conexao_id: attempt.conversation.conexao_id, solicitacao_id: attempt.request, texto: attempt.texto, midia_id: attempt.media && attempt.media.id, resposta_a_id: attempt.reply?.id || null },
          attempt.mode === 'nota' ? {} : attempt.template || {},
        ),
      );
      if (d.disposed) return;
      if (result && (result.estado === 'falhou' || result.estado === 'cancelada')) {
        attempt.status = 'failed';
        d.feedback = result.estado === 'cancelada' ? 'O envio foi cancelado. Revise antes de enviar novamente.' : sendError(result.erro_codigo);
        d.feedbackError = true;
      } else {
        clearAttemptContent(d, attempt);
        d.attempt = null;
        d.feedbackError = false;
        d.feedback = attempt.mode === 'nota' ? 'Nota adicionada. Somente a equipe pode vê-la.' : result && result.estado === 'incerta' ? 'Aguardando confirmação do WhatsApp. Não repita o envio.' : result && ['pendente', 'processando'].includes(result.estado) ? 'Mensagem registrada. Acompanhe a confirmação no histórico.' : 'Mensagem enviada.';
      }
      if (state.root && state.selected && state.selected.id === c.id) await refresh();
    } catch (e) {
      // Uma resposta perdida não autoriza criar outra intenção. A verificação
      // repete o mesmo identificador e conteúdo, que o backend deduplica.
      if (d.disposed) return;
      attempt.status = e.status && e.status >= 400 && e.status < 500 && !check ? 'failed' : 'unknown';
      d.feedback = e.message;
      d.feedbackError = true;
      error(e);
    } finally {
      d.sending = false;
      if (state.root && state.selected && state.selected.id === c.id) renderComposer();
    }
  }
  function reviewSend(mid) {
    var item = state.items.find(function (x) { return x.tipo === 'mensagem' && x.id === mid; });
    if (!item || item.dado.estado !== 'falhou') return;
    var c = state.selected, m = item.dado;
    showDialog('Revisar mensagem', '<p class="wa-muted">Confira o conteúdo. A mensagem só será enviada quando você confirmar no compositor.</p><label>Mensagem<textarea name="texto" rows="4">' + esc(m.texto || '') + '</textarea></label>' + (m.midia ? '<p>Para reenviar o anexo, selecione o arquivo novamente.</p>' : ''), function (f) {
      if (!state.selected || state.selected.id !== c.id) throw new Error('Abra a conversa original antes de revisar.');
      var d = draft();
      if (composeBlocked(d)) throw new Error('Conclua ou verifique a operação em andamento primeiro.');
      // A revisão não substitui silenciosamente um novo rascunho.
      if (d.texto.trim() && d.texto !== m.texto || d.attachment) throw new Error('Há um rascunho nesta conversa. Envie ou limpe-o antes de revisar esta mensagem.');
      d.texto = String(f.get('texto'));
      d.reply = m.metadados?.resposta || null;
      d.mode = 'mensagem'; d.request = id(); d.revision++; d.attempt = null; d.template = null;
      el('#waText').value = d.texto;
      renderComposer();
    }, 'Usar no compositor');
  }
  function showDialog(title, html, submit, label) {
    closeDialog();
    var opener = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.className = 'wa-dialog';
    var titleId = 'wa-dialog-' + id();
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = '<form><header><h2 id="' + titleId + '">' + esc(title) +
      '</h2><button type="button" data-close aria-label="Fechar">×</button></header>' + html +
      '<p class="wa-dialog-error" role="alert"></p><footer><button type="button" class="wa-button" data-close>Cancelar</button><button type="submit" class="wa-button wa-primary">' +
      esc(label || 'Salvar') + '</button></footer></form>';
    document.body.appendChild(dialog);
    var local = dialog;
    local.querySelectorAll('[data-close]').forEach(function (b) {
      b.onclick = closeDialog;
    });
    local.addEventListener('close', function () {
      local.remove();
      if (dialog === local) dialog = null;
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    });
    local.querySelector('form').onsubmit = async function (e) {
      e.preventDefault();
      var btn = local.querySelector('[type="submit"]');
      if (btn.disabled) return;
      btn.disabled = true;
      btn.innerHTML = busy('Salvando…');
      local.querySelector('[role="alert"]').textContent = '';
      try {
        await submit(new FormData(e.target), local);
        if (dialog === local) closeDialog();
        await refresh();
      } catch (failure) {
        local.querySelector('[role="alert"]').textContent = failure.message;
        if (failure.status === 401 || failure.code === 'SEM_SESSAO') {
          error(failure);
          var login = document.createElement('button');
          login.type = 'button'; login.className = 'wa-button'; login.textContent = 'Entrar novamente';
          login.onclick = function () { closeDialog(); document.dispatchEvent(new CustomEvent('crm:reautenticar')); };
          local.querySelector('[role="alert"]').appendChild(login);
        }
        btn.disabled = false;
        btn.textContent = label || 'Salvar';
      }
    };
    local.showModal();
    return local;
  }
  
  function showPanel(title, html) {
    closeDialog();
    var opener = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.className = 'wa-dialog';
    var titleId = 'wa-dialog-' + id();
    dialog.setAttribute('aria-labelledby', titleId);
    dialog.innerHTML = '<div><header><h2 id="' + titleId + '">' + esc(title) +
      '</h2><button type="button" data-close aria-label="Fechar">×</button></header>' + html +
      '<footer><button type="button" class="wa-button" data-close>Fechar</button></footer></div>';
    document.body.appendChild(dialog);
    var local = dialog;
    local.querySelectorAll('[data-close]').forEach(function (b) {
      b.onclick = closeDialog;
    });
    local.addEventListener('close', function () {
      local.remove();
      if (dialog === local) dialog = null;
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    });
    local.showModal();
    return local;
  }
  function closeDialog() {
    if (dialog) {
      var old = dialog;
      dialog = null;
      old.close();
      old.remove();
    }
  }
  function selectProfiles(current) {
    return state.profiles.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === current ? ' selected' : '') + '>' +
        esc(p.nome) + '</option>';
    }).join('');
  }
  function ownerDialog() {
    var request = id();
    showDialog(
      'Responsável pela conversa',
      '<label>Responsável<select name="responsavel"><option value="">Sem responsável</option>' +
        selectProfiles(state.selected.responsavel_id) + '</select></label>',
      function (f) {
        return action(f.get('responsavel') ? 'alterar_responsavel' : 'liberar_conversa', {
          responsavel_id: f.get('responsavel') || null,
          versao: state.selected.versao,
          solicitacao_id: request,
        });
      },
    );
  }
  async function useTemplate(tid) {
    var t = state.templates.find(function (x) {
      return x.id === tid;
    });
    if (!t) return;
    var c = state.selected, seq = sequence;
    var select = el('#waTemplate');
    if (select) select.disabled = true;
    var vars = Array.from(
      new Set((t.texto.match(/\{\{\s*\w+\s*\}\}/g) || []).map(function (x) {
        return x.replace(/[{}\s]/g, '');
      })),
    );
    var values = {};
    try {
      var initial = await action('previsualizar_template', {
        conversa_id: c.id,
        template_id: t.id,
        template_versao: t.versao,
      });
      values = initial.snapshot.valores;
    } catch (e) {
      if (e.code !== 'VARIAVEL_AUSENTE') throw e;
    } finally {
      if (select && select.isConnected) { select.disabled = false; select.value = ''; }
    }
    if (seq !== sequence || !state.root) return;
    showDialog(
      'Usar modelo · ' + t.nome,
      '<p class="wa-muted">Confira os dados e a mensagem antes de enviar.</p>' +
        vars.map(function (v) {
          return '<label>' + esc(v) + '<input name="' + v + '" value="' + esc(values[v] || '') +
            '" required></label>';
        }).join('') + '<label>Texto do modelo<textarea readonly rows="4">' + esc(t.texto) +
        '</textarea></label>',
      async function (f) {
        var variables = Object.fromEntries(f.entries());
        var p = await action('previsualizar_template', {
          conversa_id: c.id,
          template_id: t.id,
          template_versao: t.versao,
          variaveis: variables,
        });
        if (seq !== sequence || !state.root) return;
        draft().texto = p.texto;
        draft().template = { template_id: t.id, template_versao: t.versao, variaveis: variables };
        draft().mode = 'mensagem';
        draft().request = id();
        draft().revision++;
        el('#waText').value = p.texto;
        renderComposer();
      },
      'Usar esta mensagem',
    );
  }
  function scheduleDialog(existing) {
    if (!existing && draft().reply) { UI.toast('Cancele a citação para agendar esta mensagem.', 'erro'); return; }
    if (!existing && composeBlocked(draft())) { UI.toast('Conclua a preparação ou verifique o envio antes de agendar.', 'erro'); return; }
    if (!state.selected.lead_id) {
      UI.toast('Vincule um lead antes de agendar.', 'erro');
      return;
    }
    var c = state.selected, d = draft(),
      when = existing && existing.enviar_em
        ? new Date(existing.enviar_em)
        : new Date(Date.now() + 86400000);
    var parts = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Sao_Paulo',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(when).split(' ');
    var request = id();
    var content = { conversation: c, revision: d.revision, attachment: d.attachment, media: d.media };
    showDialog(
      existing ? 'Editar agendamento' : 'Agendar mensagem',
      '<p class="wa-muted">Horários de São Paulo. O texto abaixo é a versão final que será enviada.</p><label>Mensagem<textarea name="texto" rows="5" required>' +
        esc(existing ? existing.texto : d.texto) +
        '</textarea></label><div class="wa-form-row"><label>Data<input name="data" type="date" required value="' +
        parts[0] + '"></label><label>Horário<input name="hora" type="time" required value="' +
        parts[1] + '"></label></div><label>Motivo<input name="motivo" required value="' +
        esc(existing ? existing.motivo : '') +
        '"></label><label>Responsável<select name="responsavel">' +
        selectProfiles(
          existing ? existing.responsavel_id : state.selected.responsavel_id || state.user.id,
        ) + '</select></label>' +
        (d.media && !existing ? '<p>Anexo temporário: ' + esc(d.media.nome) + '</p>' : ''),
      async function (f,modal) {
        var data = {
          conversa_id: c.id,
          conexao_id: c.conexao_id,
          solicitacao_id: request,
          texto: f.get('texto'),
          enviar_em: new Date(f.get('data') + 'T' + f.get('hora') + ':00-03:00').toISOString(),
          motivo: f.get('motivo'),
          responsavel_id: f.get('responsavel'),
        };
        var preview=await action('previsualizar_horario',{conversa_id:c.id,conexao_id:c.conexao_id,enviar_em:data.enviar_em});
        if (!modal.isConnected || d.disposed) return;
        if(preview.alterado){
          var adjusted=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(preview.enviar_em)).split(' ');
          modal.querySelector('[name="data"]').value=adjusted[0];
          modal.querySelector('[name="hora"]').value=adjusted[1];
          throw new Error('O horário foi ajustado para '+date(preview.enviar_em)+', dentro da janela de atendimento. Revise e confirme novamente.');
        }
        if (existing) {
          data.id = existing.id;
          data.versao = existing.versao;
          await action('editar_agendamento', data);
        } else {
          Object.assign(data, d.template || {}, { midia_id: content.media && content.media.id });
          await action('agendar', data);
          if (d.disposed) return;
          clearAttemptContent(d, content);
          paintDraft(d, c);
        }
      },
      existing ? 'Salvar alteração' : 'Confirmar agendamento',
    );
  }
  function cancelDialog(a) {
    showDialog(
      'Cancelar mensagem agendada',
      '<p>' + esc(a.motivo) + ' · ' + date(a.enviar_em) + '</p><p>' + esc(a.texto) + '</p>',
      function () {
        return action('cancelar_agendamento', { id: a.id, versao: a.versao, solicitacao_id: id() });
      },
      'Cancelar agendamento',
    );
  }
  function leadDialog(create) {
    var c = state.selected, request = id();
    var choices = (S.getEstado().leads || []).filter(function (l) {
      return !!l.teste === (state.connection.ambiente === 'teste');
    });
    showDialog(
      create ? 'Criar lead' : 'Vincular lead',
      create
        ? '<label>Nome<input name="nome" required minlength="2" value="' + esc(c.nome_contato) +
          '"></label><p>' + esc(c.telefone || 'Identifique o telefone primeiro') + '</p>'
        : '<label>Lead<select name="lead">' + choices.map(function (l) {
          return '<option value="' + l.id + '">' + esc(l.nome) + ' · ' + esc(l.whatsapp) +
            '</option>';
        }).join('') +
          '</select></label><p class="wa-muted">O telefone deve corresponder exatamente ao contato.</p>',
      async function (f) {
        await action(create ? 'criar_lead' : 'vincular_lead', {
          solicitacao_id: request,
          versao: c.versao,
          nome: f.get('nome'),
          lead_id: f.get('lead'),
        });
        await S.recarregar();
      },
    );
  }
  function followupDialog() {
    var l = state.selected.lead;
    showDialog(
      'Próximo follow-up',
      '<label>Data e horário<input name="quando" type="datetime-local" required></label><label>Próxima ação<input name="acao" value="' +
        esc(l.proxima_abordagem || '') + '"></label>',
      function (f) {
        var when = new Date(f.get('quando') + ':00-03:00').toISOString();
        S.atualizarLead(l.id, { proximoFollowup: when, proximaAbordagem: f.get('acao') }, {
          tipo: 'followup',
          descricao: 'Follow-up agendado para ' + date(when),
        });
      },
    );
  }
  function preferencesDialog() {
    var l = state.selected.lead, p = l.whatsapp_preferencias || {};
    showDialog(
      'Preferências deste lead',
      '<label class="wa-check"><input name="bloqueado" type="checkbox"' +
        (p.bloqueado ? ' checked' : '') +
        '> Bloquear envios de WhatsApp</label><label class="wa-check"><input name="pausar" type="checkbox"' +
        (p.pausar_automacoes ? ' checked' : '') +
        '> Pausar automações</label><p class="wa-muted">As mensagens pendentes serão revalidadas antes de enviar.</p>',
      function (f) {
        S.atualizarLead(l.id, {
          whatsappPreferencias: Object.assign({}, p, {
            bloqueado: f.has('bloqueado'),
            pausar_automacoes: f.has('pausar'),
          }),
        }, { tipo: 'edicao', descricao: 'Preferências de WhatsApp atualizadas' });
      },
    );
  }
  async function uploadFile(file, type, duration, originalConversation, originalDraft) {
    if (!file.size) throw new Error('Este arquivo está vazio. Selecione outro arquivo.');
    // Foto é preparada antes do upload; o limite de 3 MB vale para o resultado.
    var photo = !type && global.crmImagem && global.crmImagem.aceita(file);
    if (photo && file.size > global.crmImagem.MAX_ENTRADA) throw new Error('A foto pode ter até 20 MB.');
    if (!photo && file.size > 3 * 1024 * 1024) throw new Error('O limite por arquivo é 3 MB.');
    var c = originalConversation || state.selected, d = originalDraft || draft();
    if (!c || d.sending || d.attempt && d.attempt.status === 'unknown') return;
    var kind = type ||
      (/^image\//.test(file.type)
        ? 'image'
        : /^audio\//.test(file.type)
        ? 'audio'
        : /^video\//.test(file.type)
        ? 'video'
        : 'document');
    disposeAttachment(d);
    d.media = null;
    d.attachment = { key: id(), file: file, raw: photo ? file : null, type: kind, duration: duration, url: URL.createObjectURL(file), request: id(), status: photo ? 'preparing' : 'uploading' };
    d.revision++;
    await retryUpload(d, c);
  }
  // Tamanho só depois da preparação: é o que de fato será enviado.
  function fileSize(a) {
    var size = a.raw ? '' : a.file.size / 1024 / 1024 >= 1 ? (a.file.size / 1024 / 1024).toFixed(1) + ' MiB' : Math.ceil(a.file.size / 1024) + ' KiB';
    return size + (a.duration ? (size ? ' · ' : '') + durationLabel(a.duration) : '');
  }
  function disposeAttachment(d) {
    if (d.attachment) {
      d.attachment.cancelled = true;
      if (d.attachment.url) URL.revokeObjectURL(d.attachment.url);
      d.attachment = null;
    }
    d.media = null;
  }
  function disposeDraft(d) {
    disposeAttachment(d);
    d.disposed = true;
  }
  function paintDraft(d, c) {
    if (!d.disposed && state.root && state.selected && state.selected.id === c.id) renderComposer();
  }
  async function retryUpload(d, c) {
    var a = d.attachment;
    if (!a || a.running || a.cancelled || d.disposed) return;
    a.running = true;
    a.error = '';
    try {
      
      if (a.raw) {
        a.status = 'preparing';
        paintDraft(d, c);
        var encoded = a.type === 'ptt' ? await global.crmVoice.encode(a.raw, a.duration) : await global.crmImagem.preparar(a.raw);
        if (a.cancelled || d.disposed || d.attachment !== a) return;
        a.file = encoded;
        a.raw = null;
        URL.revokeObjectURL(a.url);
        a.url = URL.createObjectURL(encoded);
        a.key = id();
      }
      a.status = 'uploading';
      paintDraft(d, c);
      if (!a.uploadId) {
        var prepared = await W.acao('preparar_upload', {
          conversa_id: c.id, conexao_id: c.conexao_id, solicitacao_id: a.request,
          nome: a.file.name, tipo: a.type, mime: a.file.type || 'application/octet-stream', tamanho: a.file.size, duracao: a.duration,
        });
        a.uploadId = prepared.id;
      }
      if (a.cancelled || d.disposed || d.attachment !== a) return;
      var media = await W.upload(a.uploadId, a.file);
      if (a.cancelled || d.disposed || d.attachment !== a) return;
      d.media = media;
      d.request = id();
      d.revision++;
      a.status = 'ready';
    } catch (e) {
      if (a.cancelled || d.disposed || d.attachment !== a) return;
      a.status = 'error';
      a.error = e.message || 'Não foi possível preparar o anexo. Tente novamente.';
      if (e.code === 'UPLOAD_EXPIRADO') { a.uploadId = null; a.request = id(); }
      if (e.status === 401 || e.code === 'SEM_SESSAO') error(e);
    } finally {
      a.running = false;
      if (!a.cancelled) paintDraft(d, c);
    }
  }
  
  var RATES = [1, 1.5, 2];
  function voiceHTML(file, available, note) {
    var mid = esc(file.id);
    return '<div class="wa-media wa-voice-box" data-media="' + mid + '" data-duration="' + (Number(file.duracao) || 0) + '"><div class="wa-voice">' +
      '<button type="button" class="wa-voice-play" data-wa="voice-play" data-id="' + mid + '"' + (available ? '' : ' data-recover="1"') + ' aria-label="Reproduzir áudio">' + playIcon(false) + '</button>' +
      '<input type="range" class="wa-voice-bar" data-voice="' + mid + '" min="0" max="1000" step="1" value="0" aria-label="Posição do áudio">' +
      '<span class="wa-voice-time">' + clock(Number(file.duracao) || 0) + '</span>' +
      '<button type="button" class="wa-voice-rate" data-wa="voice-rate" data-id="' + mid + '" aria-label="Velocidade de reprodução">' + rateLabel(file.id) + '</button>' +
      '</div>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</div>';
  }
  function playIcon(playing) {
    return playing
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>';
  }
  function clock(seconds) {
    var s = Math.max(0, Math.floor(seconds || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function rateLabel(mid) {
    return String(state.rates[mid] || 1).replace('.', ',') + 'x';
  }
  function paintVoice(mid) {
    var box = el('[data-media="' + mid + '"]');
    if (!box || !box.classList.contains('wa-voice-box')) return;
    var audio = box.querySelector('audio.wa-player'),
      play = box.querySelector('.wa-voice-play'),
      bar = box.querySelector('.wa-voice-bar'),
      time = box.querySelector('.wa-voice-time'),
      rate = box.querySelector('.wa-voice-rate');
    var playing = !!audio && !audio.paused && !audio.ended;
    if (play && !play.disabled) {
      play.innerHTML = playIcon(playing);
      play.setAttribute('aria-label', playing ? 'Pausar áudio' : 'Reproduzir áudio');
    }
    var total = audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Number(box.dataset.duration) || 0;
    if (audio && total) {
      if (bar && document.activeElement !== bar) bar.value = String(Math.round(Math.min(1, audio.currentTime / total) * 1000));
      if (time) time.textContent = clock(audio.currentTime > 0 && !audio.ended ? audio.currentTime : total);
    }
    if (rate) rate.textContent = rateLabel(mid);
    box.classList.toggle('is-playing', playing);
  }
  async function voicePlay(target) {
    var mid = target.dataset.id, box = el('[data-media="' + mid + '"]');
    var audio = box && box.querySelector('audio.wa-player');
    if (audio) {
      if (audio.paused || audio.ended) await audio.play(); else audio.pause();
      return;
    }
    await openMedia(mid, !!target.dataset.recover, target, true);
  }
  function voiceRate(mid) {
    var next = RATES[(RATES.indexOf(state.rates[mid] || 1) + 1) % RATES.length];
    state.rates[mid] = next;
    var audio = el('[data-media="' + mid + '"] audio.wa-player');
    if (audio) audio.playbackRate = next;
    paintVoice(mid);
  }
  function voiceSeek(bar) {
    var mid = bar.dataset.voice, box = el('[data-media="' + mid + '"]');
    var audio = box && box.querySelector('audio.wa-player');
    if (!audio) return;
    var total = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Number(box.dataset.duration) || 0;
    if (total) audio.currentTime = Number(bar.value) / 1000 * total;
    paintVoice(mid);
  }
  function wireVoice(audio, mid) {
    audio.playbackRate = state.rates[mid] || 1;
    ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata', 'durationchange'].forEach(function (ev) {
      audio.addEventListener(ev, function () { paintVoice(mid); });
    });
    // Um áudio por vez, como no WhatsApp.
    audio.addEventListener('play', function () {
      if (!state.root) return;
      state.root.querySelectorAll('audio.wa-player').forEach(function (other) { if (other !== audio) other.pause(); });
    });
  }
  async function openMedia(mid, recover, target, autoplay) {
    var c = state.selected, seq = sequence;
    var box = el('[data-media="' + mid + '"]');
    target.disabled = true;
    target.innerHTML = busy(recover ? 'Recuperando…' : 'Carregando…');
    if (box) box.querySelectorAll('.wa-media-error').forEach(function (node) { node.remove(); });
    try {
      if (recover) {
        await action('recuperar_midia', { conversa_id: c.id, midia_id: mid });
        await refresh();
      }
      var blob = await W.midia(mid);
      if (seq !== sequence || !state.root) return;
      var url = URL.createObjectURL(blob);
      if (state.urls[mid]) URL.revokeObjectURL(state.urls[mid]);
      state.urls[mid] = url;
      box = el('[data-media="' + mid + '"]');
      if (!box) return;
      var old = box.querySelector('.wa-player');
      if (old) old.remove();
      var player;
      if (blob.type.startsWith('image/')) {
        player = document.createElement('img');
        player.alt = 'Anexo da conversa';
      } else if (box.classList.contains('wa-voice-box')) {
        player = document.createElement('audio');
        player.preload = 'metadata';
        wireVoice(player, mid);
      } else if (blob.type.startsWith('audio/') || blob.type.startsWith('video/')) {
        player = document.createElement(blob.type.startsWith('audio/') ? 'audio' : 'video');
        player.controls = true;
        player.preload = 'metadata';
      } else {
        player = document.createElement('a');
        player.textContent = 'Baixar arquivo';
        player.href = url;
        player.download = box.querySelector('strong').textContent;
      }
      player.className = 'wa-player';
      if (player.tagName !== 'A') player.src = url;
      box.appendChild(player);
      
      if (player.tagName === 'IMG') {
        player.title = 'Abrir em tamanho real';
        player.addEventListener('load', function () { player.scrollIntoView({ block: 'nearest' }); });
        player.addEventListener('click', function () { global.open(player.src, '_blank', 'noopener'); });
        target.hidden = true;
      } else if (player.tagName === 'A') {
        // Documento: abre ou baixa na hora, e o link fica para baixar de novo.
        player.click();
      } else if (player.tagName === 'VIDEO') {
        player.addEventListener('loadedmetadata', function () { player.scrollIntoView({ block: 'nearest' }); });
      }
      if (autoplay && player.tagName === 'AUDIO') await player.play().catch(function () {});
      paintVoice(mid);
    } catch (e) {
      if (seq === sequence && state.root) {
        box = el('[data-media="' + mid + '"]');
        if (box) box.insertAdjacentHTML('beforeend', '<p class="wa-media-error wa-inline-error" role="alert">' + esc(e.message || 'Não foi possível abrir o arquivo. Tente novamente.') + '</p>');
        if (e.status === 401 || e.code === 'SEM_SESSAO') error(e);
      }
    } finally {
      if (target.isConnected) {
        target.disabled = false;
        if (target.classList.contains('wa-voice-play')) paintVoice(mid);
        else target.textContent = recover ? 'Tentar recuperar' : 'Abrir arquivo';
      }
    }
  }
  async function startRecording() {
    var d = draft(), c = state.selected;
    if (!c || composeBlocked(d)) return;
    var blob = await W.midia('demo-audio');
    disposeAttachment(d);
    d.attachment = { key: id(), file: new File([blob], 'audio-demonstrativo.wav', { type: 'audio/wav' }), type: 'audio', duration: 3, url: URL.createObjectURL(blob), request: id(), status: 'ready' };
    d.revision++;
    d.feedback = 'Áudio de exemplo. Ouça a prévia e confirme o envio simulado.';
    paintDraft(d, c);
    await retryUpload(d, c);
  }
  function startWave(session, stream) {
    var Audio = global.AudioContext || global.webkitAudioContext;
    if (!Audio) return;
    try {
      var ctx = new Audio(), analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      var samples = new Uint8Array(analyser.fftSize), levels = [], last = 0;
      session.wave = { ctx: ctx };
      var frame = function (now) {
        if (!session.wave) return;
        if (now - last > 70) {
          last = now;
          analyser.getByteTimeDomainData(samples);
          var sum = 0;
          for (var i = 0; i < samples.length; i++) { var v = (samples[i] - 128) / 128; sum += v * v; }
          // Raiz do RMS: voz baixa ainda mexe a barra, grito não estoura.
          levels.push(Math.min(1, Math.sqrt(Math.sqrt(sum / samples.length)) * 1.6));
          if (levels.length > 400) levels.shift();
          drawWave(levels);
        }
        session.wave.raf = requestAnimationFrame(frame);
      };
      session.wave.raf = requestAnimationFrame(frame);
    } catch (e) { session.wave = null; }
  }
  function drawWave(levels) {
    var canvas = el('.wa-rec-wave');
    if (!canvas) return;
    var ratio = global.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
    var g = canvas.getContext('2d');
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = getComputedStyle(canvas).color;
    var bar = 3, gap = 2, x = w - bar;
    for (var i = levels.length - 1; i >= 0 && x >= 0; i--, x -= bar + gap) {
      var size = Math.max(3, levels[i] * h);
      g.fillRect(x, (h - size) / 2, bar, size);
    }
  }
  function releaseRecording(session) {
    if (session.wave) {
      cancelAnimationFrame(session.wave.raf);
      session.wave.ctx.close().catch(function () {});
      session.wave = null;
    }
    clearInterval(session.clock);
    clearTimeout(session.limit);
    if (session.stream) session.stream.getTracks().forEach(function (track) { track.stop(); });
    session.stream = null;
  }
  function stopRecording(cancel) {
    var session = recording;
    if (!session) return;
    session.cancelled = !!cancel || session.status === 'permission';
    session.draft.finishingRecording = !session.cancelled;
    session.ended = Date.now();
    if (session.recorder && session.recorder.state !== 'inactive') session.recorder.stop();
    releaseRecording(session);
    recording = null;
    if (cancel) { session.draft.feedback = 'Gravação cancelada.'; session.draft.feedbackError = false; }
    paintDraft(session.draft, session.conversation);
  }
  async function openConversation(cid, connection) {
    if (!state.root || !state.ready || !state.connection) {
      state.pendingConversation = { id: cid, connection: connection };
      return;
    }
    if (connection && state.connection.id !== connection) {
      if (!state.connections.some(function (c) { return c.id === connection; })) {
        throw new Error('Esta conversa não está mais disponível nesta conexão.');
      }
      state.connectionOverride = connection;
      state.pendingConversation = { id: cid, connection: connection };
      var root = state.root;
      unmount();
      return mount(root);
    }
    await select(cid);
  }
  async function startLead(lid, text) {
    if (!state.root || !state.connection || !state.ready) {
      state.pendingLead = { id: lid, text: text };
      fallbackContact();
      if (global.location.hash.split('?')[0] !== '#conversas') global.location.hash = 'conversas?lead=' + encodeURIComponent(lid) + (text ? '&texto=' + encodeURIComponent(text) : '');
      return;
    }
    var c = await action('iniciar_conversa', { lead_id: lid });
    await select(c.id);
    if (!state.root || !state.selected || state.selected.id !== c.id) return;
    if (text) {
      draft().texto = text;
      draft().revision++;
      draft().request = id();
      el('#waText').value = text;
      renderComposer();
    }
    await loadList();
  }
  global.crmConversas = {
    mount: mount,
    unmount: unmount,
    refresh: refresh,
    startLead: startLead,
    openConversation: openConversation,
    isReading: isReading,
    showDialog: showDialog,
    showPanel: showPanel,
    closeDialog: closeDialog,
    connectionLabel: connectionLabel,
  };
  global.addEventListener('pagehide', function () { unmount({ logout: true }); });
})(window);
