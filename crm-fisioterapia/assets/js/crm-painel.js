
(function (global) {
  'use strict';

  var UI = global.crmUI;
  var L = global.crmLogic;
  var S;

  function store() { S = S || global.crmStore; return S; }
  function views() { return global.crmViews; }

  function cartao(op) {
    var clicavel = !!op.ir;
    var tag = clicavel ? 'button' : 'div';
    return '' +
    '<' + tag + ' class="pn-cartao' + (op.tom ? ' t-' + op.tom : '') + '"' +
      (clicavel ? ' type="button" data-ir="' + UI.esc(op.ir) + '"' : '') + '>' +
      '<span class="pn-rotulo">' + UI.esc(op.rotulo) + '</span>' +
      '<strong class="pn-valor">' + UI.esc(op.valor) + '</strong>' +
      '<span class="pn-legenda">' + op.legenda + '</span>' +
    '</' + tag + '>';
  }

  function barras(itens) {
    var maior = itens.reduce(function (m, i) { return Math.max(m, i.valor); }, 0);

    return '<ul class="pn-barras">' + itens.map(function (i) {
      var pct = maior ? Math.round((i.valor / maior) * 100) : 0;
      return '' +
      '<li class="pn-barra-item">' +
        '<span class="pn-barra-nome">' +
          (i.cor ? '<span class="pino" style="background:' + UI.esc(i.cor) + '"></span>' : '') +
          UI.esc(i.nome) + '</span>' +
        '<span class="pn-barra-trilho">' +
          '<span class="pn-barra-preenche" style="width:' + Math.max(pct, i.valor ? 4 : 0) + '%' +
            (i.cor ? ';background:' + UI.esc(i.cor) : '') + '"></span>' +
        '</span>' +
        '<span class="pn-barra-valor">' + i.valor + '</span>' +
      '</li>';
    }).join('') + '</ul>';
  }

  function bloco(titulo, explicacao, corpo, rodape, tom) {
    return '' +
    '<section class="pn-bloco' + (tom ? ' t-' + tom : '') + '">' +
      '<header class="pn-bloco-topo">' +
        '<h2>' + UI.esc(titulo) + '</h2>' +
        '<p>' + explicacao + '</p>' +
      '</header>' +
      '<div class="pn-bloco-corpo">' + corpo + '</div>' +
      (rodape ? '<footer class="pn-bloco-pe">' + rodape + '</footer>' : '') +
    '</section>';
  }

  function tituloSecao(texto, apoio) {
    return '' +
    '<div class="pn-secao">' +
      '<h2 class="pn-secao-titulo">' + UI.esc(texto) + '</h2>' +
      '<p class="pn-secao-apoio">' + apoio + '</p>' +
    '</div>';
  }

  function cartoesDeAcao(r) {
    return '' +
    '<div class="pn-cartoes">' +
      cartao({
        rotulo: 'Atrasados',
        valor: r.atrasados,
        tom: r.atrasados > 0 ? 'alerta' : 'ok',
        ir: 'followups',
        legenda: r.atrasados > 0
          ? 'o retorno já venceu'
          : 'nenhum retorno vencido'
      }) +
      cartao({
        rotulo: 'Para hoje',
        valor: r.paraHoje,
        ir: 'followups',
        legenda: r.paraHoje > 0 ? 'combinados para hoje' : 'nada marcado para hoje'
      }) +
      cartao({
        rotulo: 'Pararam de responder',
        valor: r.semResposta,
        ir: 'followups',
        legenda: r.semResposta > 0
          ? 'precisam de outra abordagem'
          : 'todo mundo respondendo'
      }) +
      cartao({
        rotulo: 'Sem retorno marcado',
        valor: r.semFollowup,
        tom: r.semFollowup > 0 ? 'atencao' : 'ok',
        ir: 'pipeline',
        legenda: r.semFollowup > 0
          ? 'lead vivo e sem próximo passo'
          : 'todos com data combinada'
      }) +
    '</div>';
  }

  function blocoFilas(filas, total) {
    var comGente = filas.filter(function (f) { return f.leads.length; });

    if (!comGente.length) {
      return bloco('O que fazer agora',
        'As filas de contato da equipe.',
        views().vazio('Nada pendente. Toda a base está em dia.'));
    }

    var corDaUrgencia = { alta: '#b87c28', media: '#3f7d68', baixa: '#84968d' };

    return bloco('O que fazer agora',
      'Cada lead aparece em <strong>uma fila só</strong>, a mais urgente dele, pra ' +
      'ninguém fazer o mesmo contato duas vezes. Por isso um atrasado que também parou ' +
      'de responder conta aqui só em "Sem resposta".',
      barras(comGente.map(function (f) {
        return { nome: f.nome, valor: f.leads.length, cor: corDaUrgencia[f.urgencia] };
      })) +
      '<p class="pn-frase">São <strong>' + total + ' lead' + (total === 1 ? '' : 's') +
        '</strong> esperando algum tipo de contato. As filas de cima são as urgentes.</p>',
      '<button type="button" class="btn-txt" data-ir="followups">Abrir a lista de follow-ups</button>');
  }

  function blocoEspera(filas) {
    var urgentes = [];
    filas.forEach(function (f) {
      if (f.urgencia !== 'alta') return;
      f.leads.forEach(function (l) {
        urgentes.push({ lead: l, motivo: f.motivo(l), fila: f.nome });
      });
    });

    urgentes.sort(function (a, b) {
      return (L.diasParado(b.lead) || 0) - (L.diasParado(a.lead) || 0);
    });

    var topo = urgentes.slice(0, 5);

    return bloco('Comece por estes',
      'Os que estão esperando há mais tempo entre os urgentes.',
      topo.length
        ? '<ul class="pn-espera">' + topo.map(function (item) {
            var l = item.lead;
            var etapa = store().getEtapa(l.etapa);
            var dias = L.diasParado(l);
            return '' +
            '<li class="pn-espera-item">' +
              UI.avatar(l.nome) +
              '<div class="pn-espera-corpo">' +
                '<button type="button" class="pn-espera-nome" data-abrir="' + UI.esc(l.id) + '">' +
                  UI.esc(l.nome) + '</button>' +
                '<span class="pn-espera-meta">' +
                  '<span class="pino" style="background:' + (etapa ? etapa.cor : '#999') + '"></span>' +
                  UI.esc(etapa ? etapa.nome : '—') + ' · ' + UI.esc(item.motivo) + '</span>' +
              '</div>' +
              '<span class="pn-espera-dias" title="Dias sem interação">' +
                (dias === null ? '—' : dias + 'd') + '</span>' +
              (l.whatsapp
                ? '<a class="btn-mini" href="' + UI.linkWhatsapp(l, views().mensagemSugerida(l)) +
                  '" target="_blank" rel="noopener" data-stop="1">WhatsApp</a>'
                : '') +
            '</li>';
          }).join('') + '</ul>'
        : views().vazio('Nenhum contato urgente na fila.'),
      topo.length
        ? '<button type="button" class="btn-txt" data-ir="followups">Ver todos</button>'
        : '');
  }

  function blocoFunil(r) {
    var itens = store().getEtapas().map(function (e) {
      return { nome: e.nome, valor: r.porEtapa[e.id] || 0, cor: e.cor };
    });

    return bloco('Onde os leads pararam',
      'Quantos leads do período estão em cada etapa. Uma etapa muito cheia é onde ' +
      'a conversa está travando.',
      barras(itens),
      '<button type="button" class="btn-txt" data-ir="pipeline">Abrir o pipeline</button>');
  }

  function blocoOrigens(r) {
    var itens = Object.keys(r.porOrigem).map(function (o) {
      return { nome: o, valor: r.porOrigem[o] };
    }).sort(function (a, b) { return b.valor - a.valor; }).slice(0, 6);

    return bloco('De onde eles vieram',
      'Qual canal trouxe gente no período. Ajuda a decidir onde colocar o próximo ' +
      'real de anúncio.',
      itens.length ? barras(itens) : views().vazio('Nenhum lead no período.'));
  }

  function blocoResultado(r) {
    return bloco('Resultado do período',
      'O que já entrou, o que ainda está em jogo e como as conversas terminaram.',
      '<div class="pn-numeros">' +
        '<div class="pn-numero">' +
          '<span>Fechado</span><strong>' + UI.moeda(r.valorFechado) + '</strong>' +
          '<em>' + r.clientes + ' venda' + (r.clientes === 1 ? '' : 's') + '</em></div>' +
        '<div class="pn-numero">' +
          '<span>Em proposta aberta</span><strong>' + UI.moeda(r.valorProposta) + '</strong>' +
          '<em>ainda sem resposta final</em></div>' +
        '<div class="pn-numero">' +
          '<span>Ticket médio</span>' +
          '<strong>' + (r.clientes ? UI.moeda(r.ticketMedio) : '—') + '</strong>' +
          '<em>por cliente fechado</em></div>' +
        '<div class="pn-numero">' +
          '<span>Conversão</span>' +
          '<strong>' + (r.decididos ? r.conversao + '%' : '—') + '</strong>' +
          '<em>de quem já decidiu</em></div>' +
      '</div>' +
      '<p class="pn-frase">' + (r.decididos
        ? 'No período, <strong>' + r.clientes + '</strong> fechou' +
          (r.clientes === 1 ? '' : 'ram') + ', <strong>' + r.perdidos +
          '</strong> foi' + (r.perdidos === 1 ? '' : 'ram') + ' perdido' +
          (r.perdidos === 1 ? '' : 's') + ' e <strong>' + r.emAndamento +
          '</strong> ainda está' + (r.emAndamento === 1 ? '' : 'ão') + ' em conversa.'
        : '<strong>' + r.emAndamento + '</strong> lead' + (r.emAndamento === 1 ? '' : 's') +
          ' em conversa e ninguém decidiu ainda neste período.') + '</p>');
  }

  function painel(leads, todos, filtros) {
    var agora = L.resumo(todos);
    var doPeriodo = L.resumo(leads);
    var filas = L.filasFollowup(todos);
    var esperando = filas.reduce(function (s, f) { return s + f.leads.length; }, 0);

    return '' +
    '<header class="view-head">' +
      '<div>' +
        '<h1 class="view-titulo">Painel</h1>' +
        '<p class="view-sub">' + frase(agora) + '</p>' +
      '</div>' +
    '</header>' +

    cartoesDeAcao(agora) +

    views().barraPeriodo(filtros, doPeriodo.total, true) +
    blocoResultado(doPeriodo) +
    '<div class="pn-grade">' + blocoFunil(doPeriodo) + blocoOrigens(doPeriodo) + '</div>' +

    tituloSecao('Quem está esperando',
      'A fila de contato, sobre a base inteira — não muda com o período acima.') +
    '<div class="pn-grade">' + blocoFilas(filas, esperando) + blocoEspera(filas) + '</div>';
  }

  function frase(r) {
    if (r.atrasados > 0) {
      return '<strong>' + r.atrasados + ' lead' + (r.atrasados === 1 ? '' : 's') +
        '</strong> com retorno atrasado' + (r.paraHoje > 0
          ? ' e <strong>' + r.paraHoje + '</strong> combinado' +
            (r.paraHoje === 1 ? '' : 's') + ' para hoje.'
          : '.') + ' Comece por aqui.';
    }
    if (r.paraHoje > 0) {
      return 'Nada atrasado. <strong>' + r.paraHoje + ' contato' +
        (r.paraHoje === 1 ? '' : 's') + '</strong> combinado' +
        (r.paraHoje === 1 ? '' : 's') + ' para hoje.';
    }
    if (r.urgentes > 0) {
      return 'Nenhum retorno vencido, mas <strong>' + r.urgentes + ' lead' +
        (r.urgentes === 1 ? '' : 's') + '</strong> ainda espera' +
        (r.urgentes === 1 ? '' : 'm') + ' contato.';
    }
    return 'Nada pendente hoje. Toda a base está em dia.';
  }

  global.crmPainel = { painel: painel };

})(typeof window !== 'undefined' ? window : globalThis);
