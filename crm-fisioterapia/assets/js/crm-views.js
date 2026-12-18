
(function (global) {
  'use strict';

  var UI = global.crmUI;
  var L = global.crmLogic;
  var S;

  function store() { S = S || global.crmStore; return S; }
  function cfg() { return global.CRM_CONFIG; }

  function opcoes(lista, selecionado, rotuloVazio) {
    var html = '<option value="">' + UI.esc(rotuloVazio || 'Todos') + '</option>';
    lista.forEach(function (item) {
      var valor = typeof item === 'string' ? item : item.id;
      var nome = typeof item === 'string' ? item : item.nome;
      html += '<option value="' + UI.esc(valor) + '"' +
        (String(selecionado) === String(valor) ? ' selected' : '') + '>' +
        UI.esc(nome) + '</option>';
    });
    return html;
  }

  function opcoesSimples(lista, selecionado) {
    return lista.map(function (item) {
      return '<option value="' + UI.esc(item.id) + '"' +
        (String(selecionado) === String(item.id) ? ' selected' : '') + '>' +
        UI.esc(item.nome) + '</option>';
    }).join('');
  }

  function selo(texto, tipo) {
    return '<span class="selo selo-' + (tipo || 'neutro') + '">' + UI.esc(texto) + '</span>';
  }

  function nomeStatus(id) {
    var achado = cfg().status.filter(function (s) { return s.id === id; })[0];
    return achado ? achado.nome : id;
  }

  function seloStatus(status) {
    var mapa = {
      ativo: ['Ativo', 'neutro'],
      sem_resposta: ['Sem resposta', 'alerta'],
      perdido: ['Perdido', 'perdido'],
      cliente: ['Cliente', 'sucesso']
    };
    var m = mapa[status] || [status, 'neutro'];
    return selo(m[0], m[1]);
  }

  function barraFiltros(filtros, contagem, total) {
    var ativo = L.temFiltroAtivo(filtros);
    var comDatas = filtros.periodo === 'personalizado';

    return '' +
    '<div class="filtros">' +
      '<div class="campo-busca">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
          '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input type="search" id="fBusca" placeholder="Buscar por nome ou WhatsApp" ' +
          'aria-label="Buscar lead" value="' + UI.esc(filtros.busca) + '" autocomplete="off">' +
      '</div>' +
      '<select id="fPeriodo" class="f-select" aria-label="Filtrar por período">' +
        opcoesSimples(L.PERIODOS, filtros.periodo) + '</select>' +
      (comDatas
        ? '<span class="faixa-datas">' +
            '<input type="date" id="fDe" class="f-data" aria-label="Data inicial" ' +
              'value="' + UI.esc(filtros.de) + '" max="' + UI.fmtDataInput(new Date()) + '">' +
            '<span class="faixa-ate">até</span>' +
            '<input type="date" id="fAte" class="f-data" aria-label="Data final" ' +
              'value="' + UI.esc(filtros.ate) + '" max="' + UI.fmtDataInput(new Date()) + '">' +
          '</span>'
        : '') +
      '<select id="fEtapa" class="f-select" aria-label="Filtrar por etapa">' +
        opcoes(store().getEtapas(), filtros.etapa, 'Todas as etapas') + '</select>' +
      '<select id="fStatus" class="f-select" aria-label="Filtrar por status">' +
        opcoes(cfg().status, filtros.status, 'Todos os status') + '</select>' +
      '<select id="fProduto" class="f-select" aria-label="Filtrar por tratamento">' +
        opcoes(cfg().produtos, filtros.produto, 'Todos os tratamentos') + '</select>' +
      (ativo ? '<button type="button" class="btn-txt limpar" id="fLimpar">Limpar</button>' : '') +
      '<span class="filtros-contagem">' + contagem +
        (total !== undefined && total !== contagem ? ' <em>de ' + total + '</em>' : '') +
        ' lead' + (contagem === 1 ? '' : 's') + '</span>' +
    '</div>';
  }

  function barraPeriodo(filtros, contagem, discreta) {
    var comDatas = filtros.periodo === 'personalizado';

    return '' +
    '<div class="filtros filtros-curta' + (discreta ? ' filtros-discreta' : '') + '">' +
      '<span class="filtros-rotulo">Período</span>' +
      '<select id="fPeriodo" class="f-select" aria-label="Filtrar por período">' +
        opcoesSimples(L.PERIODOS, filtros.periodo) + '</select>' +
      (comDatas
        ? '<span class="faixa-datas">' +
            '<input type="date" id="fDe" class="f-data" aria-label="Data inicial" ' +
              'value="' + UI.esc(filtros.de) + '" max="' + UI.fmtDataInput(new Date()) + '">' +
            '<span class="faixa-ate">até</span>' +
            '<input type="date" id="fAte" class="f-data" aria-label="Data final" ' +
              'value="' + UI.esc(filtros.ate) + '" max="' + UI.fmtDataInput(new Date()) + '">' +
          '</span>'
        : '') +
      '<span class="filtros-contagem">' + contagem +
        ' lead' + (contagem === 1 ? '' : 's') + ' no recorte</span>' +
    '</div>';
  }

  function cardLead(lead) {
    var parado = L.diasParado(lead);
    var pendente = L.followupPendente(lead);
    var atrasado = L.followupAtrasado(lead);
    var etapa = store().getEtapa(lead.etapa);

    var classes = ['card-lead', 'prio-' + lead.prioridade];
    if (lead.status === 'perdido') classes.push('e-perdido');
    if (atrasado) classes.push('e-atrasado');

    return '' +
    '<article class="' + classes.join(' ') + '" draggable="true" data-lead="' + UI.esc(lead.id) + '" ' +
      'tabindex="0" role="button" aria-label="Abrir ' + UI.esc(lead.nome) + '">' +
      '<div class="card-topo">' +
        UI.avatar(lead.nome) +
        '<div class="card-id">' +
          '<h4>' + UI.esc(lead.nome) + '</h4>' +
          '<span class="card-wa">' +
            (lead.whatsapp ? UI.esc(formatarTelefone(lead.whatsapp)) : 'sem WhatsApp') + '</span>' +
        '</div>' +
        (lead.prioridade === 'alta' ? '<span class="ponto-prio" title="Prioridade alta"></span>' : '') +
      '</div>' +

      '<p class="card-produto">' + UI.esc(lead.produtoInteresse || '—') + '</p>' +

      '<div class="card-meta">' +
        '<span class="tag-origem">' + UI.esc(lead.origem) + '</span>' +
        (lead.valorProposta && !L.fechou(lead)
          ? '<span class="tag-valor">' + UI.moeda(lead.valorProposta) + '</span>' : '') +
        (lead.valorFechado ? '<span class="tag-valor ok">' + UI.moeda(lead.valorFechado) + '</span>' : '') +
      '</div>' +

      '<footer class="card-pe">' +
        '<span class="card-tempo' + (parado > (etapa ? etapa.slaFollowup : 3) ? ' quente' : '') + '" ' +
          'title="Última interação">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' +
          UI.relativoCurto(lead.ultimaInteracao) +
        '</span>' +
        (pendente
          ? '<span class="card-fup' + (atrasado ? ' atrasado' : '') + '">' +
              (atrasado ? 'atrasado' : 'follow-up hoje') + '</span>'
          : '') +
      '</footer>' +
    '</article>';
  }

  function formatarTelefone(digitos) {
    var d = String(digitos || '').replace(/\D/g, '');
    if (d.indexOf('55') === 0 && d.length >= 12) d = d.slice(2);
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return digitos;
  }

  function iconeWhats() {
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18a8 8 0 01-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1112 20zm4.4-5.8c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.5 6.5 0 01-3.2-2.8c-.1-.2 0-.4.1-.5l.4-.5c.1-.2.1-.3 0-.5l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2c0 1.3.9 2.5 1.1 2.7a10 10 0 003.8 3.3c1.4.6 1.9.6 2.6.5.4 0 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1 0-.1-.2-.2-.4-.3z"/></svg>';
  }

  function vazio(texto) {
    return '<div class="estado-vazio"><p>' + UI.esc(texto) + '</p></div>';
  }

  function mensagemSugerida(lead) {
    return 'Oi, ' + String(lead.nome || '').split(' ')[0] + '! Aqui é da ' + global.CRM_CONFIG.clinica + '. ';
  }

  function pipeline(leads, filtros, modo, total, urgentes, editavel) {
    
    var visiveis = filtros.status
      ? leads
      : leads.filter(function (l) { return l.status !== 'perdido'; });

    return '' +
    '<header class="view-head">' +
      '<div>' +
        '<h1 class="view-titulo">Pipeline</h1>' +
        '<p class="view-sub">' +
          visiveis.length + ' lead' + (visiveis.length === 1 ? '' : 's') +
          (filtros.status ? ' com status ' + UI.esc(nomeStatus(filtros.status)) : ' em andamento') +
          (urgentes > 0
            ? ' · <button type="button" class="link-atencao" data-ir="followups">' +
              urgentes + ' precisa' + (urgentes === 1 ? '' : 'm') + ' de atenção</button>'
            : ' · tudo em dia') +
        '</p>' +
      '</div>' +
      '<div class="alternador" role="group" aria-label="Formato de exibição">' +
        '<button type="button" class="alt' + (modo !== 'lista' ? ' ativo' : '') + '" data-modo="kanban" ' +
          'aria-pressed="' + (modo !== 'lista') + '">Quadro</button>' +
        '<button type="button" class="alt' + (modo === 'lista' ? ' ativo' : '') + '" data-modo="lista" ' +
          'aria-pressed="' + (modo === 'lista') + '">Lista</button>' +
      '</div>' +
    '</header>' +
    barraFiltros(filtros, visiveis.length, total) +
    (modo === 'lista' ? tabelaLeads(visiveis, null) : kanban(visiveis, store().getEtapas(), editavel));
  }

  function kanban(leads, etapas, editavel) {
    return '<div class="kanban">' + etapas.map(function (e) {
      var doGrupo = leads.filter(function (l) { return l.etapa === e.id; });

      return '' +
      '<section class="col" data-etapa="' + UI.esc(e.id) + '">' +
        '<header class="col-topo" style="--cor-etapa:' + e.cor + '"' +
          (editavel ? ' draggable="true" title="Arraste para mudar a ordem"' : '') + '>' +
          '<span class="col-bolha"></span>' +
          '<h2>' + UI.esc(e.nome) + '</h2>' +
          '<span class="col-qtd">' + doGrupo.length + '</span>' +
        '</header>' +
        '<div class="col-corpo" data-drop="' + UI.esc(e.id) + '">' +
          (doGrupo.length
            ? doGrupo.map(cardLead).join('')
            : '<p class="col-vazia">Arraste um lead para cá.</p>') +
        '</div>' +
      '</section>';
    }).join('') +
    (editavel
      ? '<button type="button" class="col-nova" data-cfg="novaEtapaPipeline">+ Nova etapa</button>'
      : '') +
    '</div>';
  }

  function followups(leads) {
    var filas = L.filasFollowup(leads);
    var total = filas.reduce(function (s, f) { return s + f.leads.length; }, 0);

    return '' +
    '<header class="view-head">' +
      '<div>' +
        '<h1 class="view-titulo">Follow-ups</h1>' +
        '<p class="view-sub">' + total + ' lead' + (total === 1 ? '' : 's') +
          ' esperando ação. Cada um aparece numa fila só, pra ninguém fazer o mesmo ' +
          'contato duas vezes.</p>' +
      '</div>' +
    '</header>' +

    (total === 0
      ? vazio('Nada pendente. Toda a base está em dia.')
      : filas.map(function (f) {
          if (!f.leads.length) return '';
          return '' +
          '<section class="fila urg-' + f.urgencia + '">' +
            '<header class="fila-topo">' +
              '<h2>' + UI.esc(f.nome) + '<span class="fila-qtd">' + f.leads.length + '</span></h2>' +
              '<p>' + UI.esc(f.descricao) + '</p>' +
            '</header>' +
            '<ul class="fila-lista">' + f.leads.map(function (l) {
              var etapa = store().getEtapa(l.etapa);
              return '' +
              '<li class="fila-item">' +
                UI.avatar(l.nome) +
                '<div class="fi-corpo">' +
                  '<div class="fi-linha1">' +
                    '<button type="button" class="fi-nome" data-abrir="' + UI.esc(l.id) + '">' +
                      UI.esc(l.nome) + '</button>' +
                    '<span class="fi-etapa"><span class="pino" style="background:' +
                      (etapa ? etapa.cor : '#999') + '"></span>' +
                      UI.esc(etapa ? etapa.nome : '—') + '</span>' +
                  '</div>' +
                  '<p class="fi-motivo">' + UI.esc(f.motivo(l)) + '</p>' +
                  (l.proximaAbordagem
                    ? '<p class="fi-acao"><span>Próxima ação</span>' + UI.esc(l.proximaAbordagem) + '</p>'
                    : '') +
                '</div>' +
                '<div class="fi-lado">' +
                  '<div class="fi-botoes">' +
                    (l.whatsapp
                      ? '<a class="btn-mini" href="' + UI.linkWhatsapp(l, mensagemSugerida(l)) + '" ' +
                        'target="_blank" rel="noopener" data-stop="1">WhatsApp</a>'
                      : '') +
                    '<button type="button" class="btn-mini" data-followup="' + UI.esc(l.id) + '">Reagendar</button>' +
                    '<button type="button" class="btn-mini ok" data-concluir="' + UI.esc(l.id) + '">Feito</button>' +
                  '</div>' +
                '</div>' +
              '</li>';
            }).join('') + '</ul>' +
          '</section>';
        }).join(''));
  }

  function leadsView(leads, filtros, total, ordenacao, selecao) {
    return '' +
    '<header class="view-head">' +
      '<div>' +
        '<h1 class="view-titulo">Leads</h1>' +
        '<p class="view-sub">Todos os contatos, inclusive os perdidos e os que já viraram clientes.</p>' +
      '</div>' +
      '<button type="button" class="btn-linha" id="btnExportar">Exportar CSV</button>' +
    '</header>' +
    barraFiltros(filtros, leads.length, total) +
    barraSelecao(selecao) +
    tabelaLeads(leads, ordenacao, selecao || {});
  }

  function barraSelecao(selecao) {
    if (!selecao) return '';
    var n = Object.keys(selecao).length;

    return '' +
    '<div class="selbar" id="selBarra" role="region" aria-label="Ações da seleção"' +
      (n ? '' : ' hidden') + '>' +
      '<p class="selbar-n" aria-live="polite">' +
        '<strong id="selN">' + n + '</strong> ' +
        '<span id="selRotulo">' + (n === 1 ? 'lead selecionado' : 'leads selecionados') + '</span>' +
      '</p>' +
      '<div class="selbar-acoes">' +
        '<button type="button" class="btn-txt limpar" id="selLimpar">Limpar</button>' +
        '<button type="button" class="btn-mini" id="selExportar">Exportar CSV</button>' +
        '<button type="button" class="btn-mini perigo" id="selExcluir">' +
          ICONE_LIXEIRA + 'Excluir</button>' +
      '</div>' +
    '</div>';
  }

  var COLUNAS = [
    ['nome', 'Lead'],
    ['produtoInteresse', 'Tratamento'],
    ['etapa', 'Etapa'],
    ['ultimaInteracao', 'Últ. interação'],
    ['proximoFollowup', 'Follow-up'],
    ['status', 'Status']
  ];

  var ICONE_LIXEIRA =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

  function tabelaLeads(leads, ordenacao, selecao) {
    if (!leads.length) return vazio('Nenhum lead corresponde a estes filtros.');

    var marcavel = !!selecao;
    var marcados = selecao || {};
    var todosMarcados = marcavel && leads.every(function (l) { return marcados[l.id]; });

    return '' +
    '<div class="tabela-wrap">' +
      '<table class="tabela' + (marcavel ? ' tem-selecao' : '') + '">' +
        '<thead><tr>' +
        (marcavel
          ? '<th class="th-marca"><span class="marca" data-stop="1">' +
              '<input type="checkbox" id="selTodos"' + (todosMarcados ? ' checked' : '') +
              ' aria-label="Selecionar todos os leads da lista"></span></th>'
          : '') +
        COLUNAS.map(function (c) {
          if (!ordenacao) return '<th>' + c[1] + '</th>';
          var atual = ordenacao.campo === c[0];
          return '<th data-ord="' + c[0] + '" tabindex="0" role="button"' +
            ' aria-sort="' + (atual ? (ordenacao.asc ? 'ascending' : 'descending') : 'none') + '"' +
            (atual ? ' class="ord-ativa"' : '') + '>' + c[1] +
            '<span class="ord-seta" aria-hidden="true">' +
              (atual ? (ordenacao.asc ? '↑' : '↓') : '') + '</span></th>';
        }).join('') +
          '<th class="th-acoes"><span class="sr">Ações</span></th>' +
        '</tr></thead>' +
        '<tbody>' + leads.map(function (l) {
          var etapa = store().getEtapa(l.etapa);
          var marcado = marcavel && !!marcados[l.id];
          return '<tr data-lead="' + UI.esc(l.id) + '"' + (marcado ? ' class="marcada"' : '') + '>' +
            (marcavel
              ? '<td class="td-marca"><span class="marca" data-stop="1">' +
                  '<input type="checkbox" data-marcar="' + UI.esc(l.id) + '"' +
                  (marcado ? ' checked' : '') + ' aria-label="Selecionar ' +
                  UI.esc(l.nome) + '"></span></td>'
              : '') +
            '<td class="td-lead">' + UI.avatar(l.nome) +
              '<span><strong>' + UI.esc(l.nome) + '</strong>' +
              '<em>' + UI.esc(l.whatsapp ? formatarTelefone(l.whatsapp) : '—') + '</em></span></td>' +
            '<td class="td-produto">' + UI.esc(l.produtoInteresse || '—') + '</td>' +
            '<td><span class="pino" style="background:' + (etapa ? etapa.cor : '#999') + '"></span>' +
              UI.esc(etapa ? etapa.nome : l.etapa) + '</td>' +
            '<td class="' + (L.diasParado(l) > 7 ? 'td-quente' : '') + '">' +
              UI.relativo(l.ultimaInteracao) + '</td>' +
            '<td class="' + (L.followupAtrasado(l) ? 'td-quente' : '') + '">' +
              (l.proximoFollowup ? UI.relativo(l.proximoFollowup) : '—') + '</td>' +
            '<td>' + seloStatus(l.status) + '</td>' +
            '<td class="td-acoes">' +
              (l.whatsapp
                ? '<a class="ico" href="' + UI.linkWhatsapp(l, mensagemSugerida(l)) + '" target="_blank" ' +
                  'rel="noopener" title="Abrir WhatsApp" aria-label="Abrir WhatsApp de ' + UI.esc(l.nome) +
                  '" data-stop="1">' + iconeWhats() + '</a>'
                : '') +
              '<button type="button" class="ico" data-abrir="' + UI.esc(l.id) + '" ' +
                'title="Abrir detalhes" aria-label="Abrir detalhes de ' + UI.esc(l.nome) + '">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
                '<path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
              
              (marcavel
                ? '<button type="button" class="ico ico-perigo" data-excluir="' + UI.esc(l.id) + '" ' +
                  'title="Excluir lead" aria-label="Excluir ' + UI.esc(l.nome) + '">' +
                  ICONE_LIXEIRA + '</button>'
                : '') +
            '</td>' +
          '</tr>';
        }).join('') + '</tbody>' +
      '</table>' +
    '</div>';
  }

  global.crmViews = {
    pipeline: pipeline,
    followups: followups,
    leadsView: leadsView,
    cardLead: cardLead,
    tabelaLeads: tabelaLeads,
    barraFiltros: barraFiltros,
    barraPeriodo: barraPeriodo,
    nomeStatus: nomeStatus,
    formatarTelefone: formatarTelefone,
    seloStatus: seloStatus,
    mensagemSugerida: mensagemSugerida,
    opcoes: opcoes,
    opcoesSimples: opcoesSimples,
    iconeWhats: iconeWhats,
    vazio: vazio
  };

})(typeof window !== 'undefined' ? window : globalThis);
