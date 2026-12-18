
(function (global) {
  'use strict';

  var UI = global.crmUI;
  var L = global.crmLogic;

  function store() { return global.crmStore; }
  function cfg() { return global.CRM_CONFIG; }
  function views() { return global.crmViews; }

  var MAX_CHIPS = 3;

  var SITUACOES = [
    { id: 'todos', nome: 'Todas as situações' },
    { id: 'aConfirmar', nome: 'Esperando confirmação' },
    { id: 'futuras', nome: 'Ainda vão acontecer' },
    { id: 'compareceu', nome: 'Compareceram' },
    { id: 'faltou', nome: 'Faltaram' }
  ];

  var MODOS = [
    { id: 'mes', nome: 'Mês' },
    { id: 'semana', nome: 'Semana' },
    { id: 'lista', nome: 'Lista' }
  ];

  function gradeDoMes(ancora) {
    var primeiro = new Date(ancora.getFullYear(), ancora.getMonth(), 1);
    var inicio = UI.inicioDaSemana(primeiro);
    var dias = [];
    for (var i = 0; i < 42; i++) dias.push(UI.somarDias(inicio, i));
    return dias;
  }

  function gradeDaSemana(ancora) {
    var inicio = UI.inicioDaSemana(ancora);
    var dias = [];
    for (var i = 0; i < 7; i++) dias.push(UI.somarDias(inicio, i));
    return dias;
  }

  function agruparPorDia(itens) {
    var mapa = {};
    itens.forEach(function (item) {
      var chave = UI.fmtDataInput(item.quando);
      (mapa[chave] = mapa[chave] || []).push(item);
    });
    return mapa;
  }

  function corDaEtapa(lead) {
    var e = store().getEtapa(lead.etapa);
    return (e && e.cor) || '#999';   
  }

  var ROTULOS = {
    futura: '', hoje: 'hoje', aConfirmar: 'confirmar presença',
    compareceu: 'compareceu', faltou: 'faltou'
  };
  
  var ROTULOS_CURTOS = { aConfirmar: 'confirmar' };
  var TONS = {
    futura: '', hoje: 'selo-alerta', aConfirmar: 'selo-alerta',
    compareceu: 'selo-sucesso', faltou: 'selo-perdido'
  };

  function classesDoItem(item) {
    var sit = L.situacaoAvaliacao(item.lead);
    var c = ['sit-' + sit];
    if (item.lead.status === 'perdido') c.push('e-perdido');
    return c.join(' ');
  }

  function chip(item) {
    return '' +
    '<button type="button" class="ag-chip ' + classesDoItem(item) + '" ' +
      'data-abrir="' + UI.esc(item.lead.id) + '" data-agitem="' + UI.esc(item.lead.id) + '" ' +
      'draggable="true" style="--cor-etapa:' + UI.esc(corDaEtapa(item.lead)) + '" ' +
      'title="' + UI.esc(item.lead.nome) + ' · ' + UI.fmtHora(item.quando) + '">' +
      '<span class="ag-hora">' + UI.fmtHora(item.quando) + '</span>' +
      '<span class="ag-nome">' + UI.esc(item.lead.nome) + '</span>' +
    '</button>';
  }

  function ponto(item) {
    return '<span class="ag-ponto" style="background:' + UI.esc(corDaEtapa(item.lead)) + '" ' +
      'aria-hidden="true"></span>';
  }

  function cartao(item, comData, compacto) {
    var lead = item.lead;
    var sit = L.situacaoAvaliacao(lead);
    var etapa = store().getEtapa(lead.etapa);

    var acoes =
      '<div class="ag-cartao-acoes">' +
        (lead.whatsapp
          ? '<a class="ico" data-stop="1" target="_blank" rel="noopener" ' +
            'href="' + UI.linkWhatsapp(lead) + '" ' +
            'aria-label="WhatsApp de ' + UI.esc(lead.nome) + '">' + views().iconeWhats() + '</a>'
          : '') +
        '<button type="button" class="ico" data-agendar="' + UI.esc(lead.id) + '" ' +
          'aria-label="Reagendar" title="Reagendar ou cancelar">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M12 14v3M10.5 15.5h3"/></svg>' +
        '</button>' +
      '</div>';

    var rotulo = (compacto && ROTULOS_CURTOS[sit]) || ROTULOS[sit];
    var selos =
      (rotulo ? '<span class="selo ' + TONS[sit] + '">' + rotulo + '</span>' : '') +
      
      (lead.googleEventId
        ? '<span class="selo selo-google" title="Espelhada no Google Calendar">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9.5 15l1.8 1.8 3.4-3.6"/></svg>' +
          (compacto ? '' : 'no Google') + '</span>'
        : '') +
      
      (!compacto && etapa
        ? '<span class="selo selo-etapa" style="--cor-etapa:' + UI.esc(etapa.cor) + '">' +
          UI.esc(etapa.nome) + '</span>'
        : '');

    return '' +
    '<article class="ag-cartao' + (compacto ? ' compacto' : '') + ' ' + classesDoItem(item) + '" ' +
      'data-agitem="' + UI.esc(lead.id) + '" draggable="true" ' +
      'style="--cor-etapa:' + UI.esc(corDaEtapa(lead)) + '" ' +
      'title="' + UI.esc(lead.nome) + (etapa ? ' · ' + UI.esc(etapa.nome) : '') + '">' +
      '<div class="ag-cartao-quando">' +
        '<strong>' + UI.fmtHora(item.quando) + '</strong>' +
        (comData ? '<span>' + UI.esc(UI.fmtData(item.quando)) + '</span>' : '') +
      '</div>' +
      '<div class="ag-cartao-corpo">' +
        '<button type="button" class="ag-cartao-nome" data-abrir="' + UI.esc(lead.id) + '">' +
          UI.esc(lead.nome) + '</button>' +
        (selos ? '<div class="ag-cartao-meta">' + selos + '</div>' : '') +
        (!compacto && lead.produtoInteresse
          ? '<p class="ag-cartao-produto">' + UI.esc(lead.produtoInteresse) + '</p>' : '') +
      '</div>' +
      acoes +
      (sit === 'aConfirmar' ? presencaRapida(lead) : '') +
    '</article>';
  }

  function presencaRapida(lead) {
    return '<div class="ag-presenca">' +
      '<span>A pessoa veio?</span>' +
      '<button type="button" class="btn-mini" data-presenca="' + UI.esc(lead.id) + ':veio">Veio</button>' +
      '<button type="button" class="btn-mini" data-presenca="' + UI.esc(lead.id) + ':faltou">Faltou</button>' +
    '</div>';
  }

  function barra(estado, filtros, contagem) {
    return '' +
    '<div class="ag-barra">' +
      '<div class="ag-nav">' +
        '<button type="button" class="ico" data-agnav="anterior" aria-label="Período anterior">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' +
        '<button type="button" class="ico" data-agnav="proximo" aria-label="Próximo período">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>' +
        '<button type="button" class="btn-txt" data-agnav="hoje">Hoje</button>' +
      '</div>' +
      '<strong class="ag-periodo">' + UI.esc(titulodoPeriodo(estado)) + '</strong>' +
      '<div class="ag-filtros">' +
        '<label class="campo-busca">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
            '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
          '<input type="search" id="fBusca" placeholder="Buscar pessoa" ' +
            'value="' + UI.esc(filtros.busca) + '" aria-label="Buscar na agenda">' +
        '</label>' +
        '<select id="fEtapa" class="f-select" aria-label="Etapa">' +
          views().opcoes(store().getEtapas(), filtros.etapa, 'Todas as etapas') + '</select>' +
        '<select id="agSituacao" class="f-select" aria-label="Situação">' +
          views().opcoesSimples(SITUACOES, estado.situacao) + '</select>' +
        (L.temFiltroAtivo(filtros) || estado.situacao !== 'todos'
          ? '<button type="button" class="btn-txt" id="agLimpar">Limpar</button>' : '') +
      '</div>' +
      '<span class="filtros-contagem">' + contagem +
        (contagem === 1 ? ' avaliação' : ' avaliações') + '</span>' +
    '</div>';
  }

  function titulodoPeriodo(estado) {
    var a = estado.ancora;
    if (estado.modo === 'mes') {
      return UI.nomeMes(a, true) + ' de ' + a.getFullYear();
    }
    if (estado.modo === 'semana') {
      var dias = gradeDaSemana(a);
      var ini = dias[0], fim = dias[6];
      if (ini.getMonth() === fim.getMonth()) {
        return ini.getDate() + ' a ' + fim.getDate() + ' de ' + UI.nomeMes(ini, true);
      }
      return ini.getDate() + ' ' + UI.nomeMes(ini) + ' — ' + fim.getDate() + ' ' + UI.nomeMes(fim);
    }
    if (estado.situacao === 'aConfirmar') return 'Avaliações sem registro';
    if (estado.situacao === 'compareceu' || estado.situacao === 'faltou') return 'Últimos 90 dias';
    return 'Próximos 30 dias';
  }

  function vistaMes(estado, porDia) {
    var dias = gradeDoMes(estado.ancora);
    var hoje = new Date();
    var mesAtual = estado.ancora.getMonth();
    var diaAberto = estado.dia ? UI.fmtDataInput(estado.dia) : null;

    var cabecalho = gradeDaSemana(estado.ancora).map(function (d) {
      return '<div class="ag-dow">' + UI.esc(UI.nomeDiaSemana(d)) + '</div>';
    }).join('');

    var celulas = dias.map(function (d) {
      var chave = UI.fmtDataInput(d);
      var itens = porDia[chave] || [];
      var dow = d.getDay();

      var classes = ['ag-dia'];
      if (d.getMonth() !== mesAtual) classes.push('fora-mes');
      if (dow === 0 || dow === 6) classes.push('fim-de-semana');
      if (UI.mesmoDia(d, hoje)) classes.push('hoje');
      else if (d < UI.inicioDoDia(hoje)) classes.push('passado');
      if (chave === diaAberto) classes.push('selecionado');

      var visiveis = itens.slice(0, MAX_CHIPS);
      var sobra = itens.length - visiveis.length;

      return '' +
      '<div class="' + classes.join(' ') + '" data-agdia="' + chave + '" data-ag-drop="' + chave + '">' +
        '<span class="ag-dia-num">' + d.getDate() + '</span>' +
        '<div class="ag-compromissos">' + visiveis.map(chip).join('') +
          (sobra > 0 ? '<span class="ag-mais">+' + sobra + '</span>' : '') +
        '</div>' +
        '<div class="ag-pontos">' + itens.slice(0, 4).map(ponto).join('') + '</div>' +
      '</div>';
    }).join('');

    return '<div class="ag-grade">' + cabecalho + celulas + '</div>';
  }

  function vistaSemana(estado, porDia) {
    var hoje = new Date();

    return '<div class="ag-semana">' + gradeDaSemana(estado.ancora).map(function (d) {
      var chave = UI.fmtDataInput(d);
      var itens = porDia[chave] || [];
      var classes = ['ag-col'];
      if (UI.mesmoDia(d, hoje)) classes.push('hoje');
      else if (d < UI.inicioDoDia(hoje)) classes.push('passado');
      if (d.getDay() === 0 || d.getDay() === 6) classes.push('fim-de-semana');

      return '' +
      '<section class="' + classes.join(' ') + '" data-ag-drop="' + chave + '">' +
        '<header class="ag-col-topo">' +
          '<span class="ag-col-dow">' + UI.esc(UI.nomeDiaSemana(d)) + '</span>' +
          '<span class="ag-col-num">' + d.getDate() + '</span>' +
        '</header>' +
        '<div class="ag-col-corpo">' +
          (itens.length
            ? itens.map(function (i) { return cartao(i, false, true); }).join('')
            : '<p class="ag-col-vazio">—</p>') +
        '</div>' +
      '</section>';
    }).join('') + '</div>';
  }

  function vistaLista(estado, itens) {
    if (!itens.length) return '';
    var porDia = agruparPorDia(itens);

    return '<div class="ag-lista">' + Object.keys(porDia).sort().map(function (chave) {
      var doDia = porDia[chave];
      var d = doDia[0].quando;
      var ehHoje = UI.mesmoDia(d, new Date());

      return '' +
      '<section class="ag-grupo' + (ehHoje ? ' hoje' : '') + '">' +
        '<h3 class="ag-grupo-tit">' +
          '<span class="ag-grupo-dia">' + d.getDate() + '</span>' +
          '<span>' + UI.esc(UI.nomeDiaSemana(d, true)) + ', ' + UI.esc(UI.nomeMes(d, true)) + '</span>' +
          (ehHoje ? '<span class="selo selo-alerta">hoje</span>' : '') +
        '</h3>' +
        '<div class="ag-grupo-itens">' +
          doDia.map(function (i) { return cartao(i, false); }).join('') +
        '</div>' +
      '</section>';
    }).join('') + '</div>';
  }

  function painelDoDia(estado, itens) {
    var d = estado.dia;
    return '' +
    '<section class="ag-dia-painel">' +
      '<header class="ag-dia-topo">' +
        '<h3>' + UI.esc(UI.nomeDiaSemana(d, true)) + ', ' + d.getDate() +
          ' de ' + UI.esc(UI.nomeMes(d, true)) + '</h3>' +
        '<button type="button" class="md-x" data-agdia="" aria-label="Fechar o dia">×</button>' +
      '</header>' +
      '<div class="ag-dia-corpo">' +
        (itens.length
          ? itens.map(function (i) { return cartao(i, false); }).join('')
          : '<p class="ag-col-vazio">Nenhuma avaliação neste dia.</p>') +
      '</div>' +
    '</section>';
  }

  function tela(leads, estado, filtros) {
    var intervalo = intervaloDoModo(estado);
    var itens = L.avaliacoesNoIntervalo(leads, intervalo.inicio, intervalo.fim,
      filtros, estado.situacao);
    var porDia = agruparPorDia(itens);

    var aConfirmar = L.contarAvaliacoesAConfirmar(leads);
    var hoje = L.contarAvaliacoesHoje(leads);

    var corpo;
    if (estado.modo === 'semana') corpo = vistaSemana(estado, porDia);
    else if (estado.modo === 'lista') corpo = vistaLista(estado, itens);
    else corpo = vistaMes(estado, porDia);

    if (!itens.length && estado.modo === 'lista') {
      corpo = views().vazio(temRecorte(filtros, estado)
        ? 'Nenhuma avaliação nos próximos 30 dias com esses filtros.'
        : 'Nenhuma avaliação marcada para os próximos 30 dias.');
    }

    return '' +
    '<header class="view-head">' +
      '<div>' +
        '<h1 class="view-titulo">Agenda</h1>' +
        '<p class="view-sub">' + frase(hoje, aConfirmar) + '</p>' +
      '</div>' +
      '<div class="alternador" role="group" aria-label="Formato do calendário">' +
        MODOS.map(function (m) {
          return '<button type="button" class="alt' + (estado.modo === m.id ? ' ativo' : '') + '" ' +
            'data-agmodo="' + m.id + '">' + m.nome + '</button>';
        }).join('') +
      '</div>' +
    '</header>' +

    (aConfirmar > 0 && estado.situacao !== 'aConfirmar' ? faixaAConfirmar(aConfirmar) : '') +
    barra(estado, filtros, itens.length) +
    corpo +
    (estado.modo === 'mes' && estado.dia
      ? painelDoDia(estado, L.avaliacoesDoDia(leads, estado.dia, filtros, estado.situacao))
      : '');
  }

  function intervaloDoModo(estado) {
    if (estado.modo === 'semana') {
      var dias = gradeDaSemana(estado.ancora);
      return { inicio: dias[0], fim: dias[6] };
    }
    if (estado.modo === 'lista') {
      
      if (estado.situacao === 'aConfirmar' || estado.situacao === 'faltou' ||
          estado.situacao === 'compareceu') {
        return { inicio: UI.somarDias(estado.ancora, -90), fim: estado.ancora };
      }
      return { inicio: estado.ancora, fim: UI.somarDias(estado.ancora, 30) };
    }
    var grade = gradeDoMes(estado.ancora);
    return { inicio: grade[0], fim: grade[41] };
  }

  function temRecorte(filtros, estado) {
    return L.temFiltroAtivo(filtros) || estado.situacao !== 'todos';
  }

  function frase(hoje, aConfirmar) {
    var partes = [];
    partes.push(hoje === 0 ? 'Nenhuma avaliação hoje.'
      : '<strong>' + hoje + (hoje === 1 ? ' avaliação hoje' : ' avaliações hoje') + '.</strong>');
    if (aConfirmar > 0) {
      partes.push(aConfirmar === 1
        ? '1 já passou e ninguém marcou se a pessoa veio.'
        : aConfirmar + ' já passaram e ninguém marcou se as pessoas vieram.');
    }
    return partes.join(' ');
  }

  function faixaAConfirmar(n) {
    return '' +
    '<div class="ag-faixa">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
        'stroke-linecap="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>' +
      '<span><strong>' + n + (n === 1 ? ' avaliação' : ' avaliações') + '</strong> ' +
        (n === 1 ? 'já passou' : 'já passaram') + ' sem registro de presença.</span>' +
      '<button type="button" class="btn-txt" data-agsituacao="aConfirmar">Ver ' +
        (n === 1 ? 'qual' : 'quais') + '</button>' +
    '</div>';
  }

  global.crmAgenda = { tela: tela };

})(typeof window !== 'undefined' ? window : globalThis);
