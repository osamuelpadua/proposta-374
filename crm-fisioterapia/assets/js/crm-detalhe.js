
(function (global) {
  'use strict';

  var UI = global.crmUI;
  var L = global.crmLogic;
  var V;

  function views() { V = V || global.crmViews; return V; }
  function store() { return global.crmStore; }
  function cfg() { return global.CRM_CONFIG; }

  function temHora(campo) {
    var lista = (cfg() && cfg().camposComHora) || [];
    return lista.indexOf(campo) !== -1;
  }

  function campoData(campo, prefixo, valorIso, semPadrao) {
    var comHora = temHora(campo);

    var padrao = null;
    if (!valorIso && !semPadrao) {
      padrao = comHora
        ? UI.combinarDataHora(UI.fmtDataInput(UI.somarDias(new Date(), 1)), '09:00')
        : new Date().toISOString();
    }
    var valor = valorIso || padrao;

    var data = '<input type="date" data-' + prefixo + '="' + campo + '" ' +
      'value="' + UI.fmtDataInput(valor) + '">';
    if (!comHora) return data;

    return '<span class="campo-datahora" data-par="' + campo + '">' + data +
      '<input type="time" step="900" data-' + prefixo + '-hora="' + campo + '" ' +
        'value="' + (UI.fmtHoraInput(valor) || '09:00') + '" aria-label="Hora">' +
    '</span>';
  }

  function reguaJornada(lead) {
    var etapas = store().getEtapas();
    var atual = store().indiceEtapa(lead.etapa);

    return '<ol class="jornada">' + etapas.map(function (e, i) {
      var estado = i < atual ? 'feita' : (i === atual ? 'atual' : 'futura');
      return '' +
      '<li class="jr-passo jr-' + estado + '" style="--cor-etapa:' + e.cor + '">' +
        '<span class="jr-bolha">' + (i < atual ? '✓' : '') + '</span>' +
        '<span class="jr-nome">' + UI.esc(e.nome) + '</span>' +
      '</li>';
    }).join('') + '</ol>';
  }

  function blocoAvaliacao(lead) {
    var sit = L.situacaoAvaliacao(lead);
    var tem = !!lead.dataAgendamento;

    var rotulos = {
      futura: 'Marcada', hoje: 'É hoje', aConfirmar: 'Confirmar presença',
      compareceu: 'Compareceu', faltou: 'Faltou'
    };
    var tons = {
      futura: '', hoje: 'selo-alerta', aConfirmar: 'selo-alerta',
      compareceu: 'selo-sucesso', faltou: 'selo-perdido'
    };

    function botaoPresenca(valor, rotulo, ativo) {
      return '<button type="button" class="pr-op' + (ativo ? ' ativa' : '') + '" ' +
        'data-presenca="' + UI.esc(lead.id) + ':' + valor + '"' +
        (ativo ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' +
        rotulo + '</button>';
    }

    return '' +
    '<div class="dr-bloco">' +
      '<h3 class="dr-rotulo">Avaliação' +
        (tem && rotulos[sit] ? ' <span class="selo ' + tons[sit] + '">' + rotulos[sit] + '</span>' : '') +
      '</h3>' +
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Quando</span>' +
          campoData('dataAgendamento', 'editar', lead.dataAgendamento, !tem) + '</label>' +
      '</div>' +
      (tem
        ? '<div class="dr-presenca">' +
            '<span class="dr-presenca-tit">A pessoa veio?' +
              (lead.compareceu === null || lead.compareceu === undefined
                ? ' <em>ainda sem resposta</em>' : '') +
            '</span>' +
            
            '<div class="pr-grupo" role="group" aria-label="Presença na avaliação">' +
              botaoPresenca('veio', 'Veio', lead.compareceu === true) +
              botaoPresenca('faltou', 'Faltou', lead.compareceu === false) +
            '</div>' +
            '<button type="button" class="btn-txt perigo dr-cancelar" ' +
              'data-cancelar-avaliacao="' + UI.esc(lead.id) + '">Cancelar a avaliação</button>' +
          '</div>'
        : '<p class="cfg-nota">Sem avaliação marcada. Preencha a data para agendar.</p>') +
    '</div>';
  }

  var ICONE_LIXEIRA_DR =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

  function drawer(lead, abaAtiva) {
    var aba = abaAtiva || 'info';
    var etapa = store().getEtapa(lead.etapa);
    var etapas = store().getEtapas();
    var idx = store().indiceEtapa(lead.etapa);
    var parado = L.diasParado(lead);

    return '' +
    '<header class="dr-topo">' +
      '<div class="dr-id">' +
        UI.avatar(lead.nome, 'g') +
        '<div>' +
          '<h2>' + UI.esc(lead.nome) + '</h2>' +
          '<p class="dr-sub">' +
            (lead.whatsapp ? UI.esc(views().formatarTelefone(lead.whatsapp)) : 'sem WhatsApp') +
            ' · entrou ' + UI.relativo(lead.dataEntrada) +
          '</p>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="dr-x" data-fechar-drawer aria-label="Fechar painel">×</button>' +
    '</header>' +

    '<div class="dr-rolagem">' +

    '<div class="dr-selos">' +
      views().seloStatus(lead.status) +
      '<span class="selo selo-etapa" style="--cor-etapa:' + (etapa ? etapa.cor : '#999') + '">' +
        UI.esc(etapa ? etapa.nome : '—') + '</span>' +
      '<span class="selo selo-prio prio-' + lead.prioridade + '">Prioridade ' +
        UI.esc(lead.prioridade) + '</span>' +
      (parado !== null
        ? '<span class="selo' + (parado > 7 ? ' selo-alerta' : ' selo-neutro') + '">' +
            'parado há ' + parado + ' dia' + (parado === 1 ? '' : 's') + '</span>'
        : '') +
    '</div>' +

    '<section class="dr-jornada">' +
      '<h3 class="dr-rotulo">Jornada</h3>' +
      reguaJornada(lead) +
    '</section>' +

    '<div class="dr-acoes">' +
      (lead.whatsapp
        ? '<a class="btn-cheio" href="' + UI.linkWhatsapp(lead, views().mensagemSugerida(lead)) + '" ' +
          '>' + views().iconeWhats() + ' Abrir conversa</a>'
        : '<button type="button" class="btn-cheio" disabled title="Este lead não tem WhatsApp cadastrado">' +
          'Sem WhatsApp</button>') +
      '<button type="button" class="btn-linha" data-acao="avancar"' +
        (idx >= etapas.length - 1 ? ' disabled' : '') + '>Avançar etapa</button>' +
      '<button type="button" class="btn-linha" data-acao="voltar"' +
        (idx <= 0 ? ' disabled' : '') + '>Voltar</button>' +
      '<button type="button" class="btn-linha" data-acao="followup">Agendar follow-up</button>' +
      (lead.proximoFollowup
        ? '<button type="button" class="btn-linha ok" data-acao="concluir">Follow-up feito</button>'
        : '') +
      (lead.status !== 'perdido'
        ? '<button type="button" class="btn-txt perigo" data-acao="perder">Marcar como perdido</button>'
        : '<button type="button" class="btn-txt" data-acao="reativar">Reativar lead</button>') +
      
      '<button type="button" class="btn-txt perigo dr-excluir" data-acao="excluir">' +
        ICONE_LIXEIRA_DR + 'Excluir lead</button>' +
    '</div>' +

    '<nav class="dr-abas">' +
      ['info', 'historico', 'notas'].map(function (id) {
        var nomes = { info: 'Informações', historico: 'Histórico', notas: 'Observações' };
        return '<button type="button" class="dr-aba' + (aba === id ? ' ativa' : '') +
          '" data-aba="' + id + '">' + nomes[id] +
          
          (id === 'historico' && lead.historico
            ? '<span class="aba-qtd">' + lead.historico.length + '</span>' : '') +
          '</button>';
      }).join('') +
    '</nav>' +

    '<div class="dr-conteudo">' +
      (aba === 'info' ? abaInfo(lead)
        : aba === 'historico' ? abaHistorico(lead)
        : abaNotas(lead)) +
    '</div>' +

    '</div>';   
  }

  function abaInfo(lead) {
    var c = cfg();

    function campoTexto(rotulo, campo, valor, tipo) {
      return '<label class="dr-campo"><span>' + UI.esc(rotulo) + '</span>' +
        '<input type="' + (tipo || 'text') + '" value="' + UI.esc(valor || '') + '" data-editar="' + campo + '">' +
        '</label>';
    }
    function campoSelect(rotulo, campo, lista, valor) {
      return '<label class="dr-campo"><span>' + UI.esc(rotulo) + '</span>' +
        '<select data-editar="' + campo + '">' + views().opcoes(lista, valor, '—') + '</select>' +
        '</label>';
    }

    var respostas = lead.respostasFormulario || {};
    var temRespostas = Object.keys(respostas).some(function (k) { return respostas[k]; });

    return '' +
    '<div class="dr-grade">' +
      campoTexto('Nome', 'nome', lead.nome) +
      campoTexto('WhatsApp', 'whatsapp', views().formatarTelefone(lead.whatsapp), 'tel') +
      campoTexto('E-mail', 'email', lead.email, 'email') +
      campoSelect('Origem', 'origem', c.origens, lead.origem) +
      campoSelect('Campanha', 'campanha', c.campanhas, lead.campanha) +
      campoSelect('Página de origem', 'paginaOrigem', c.paginas, lead.paginaOrigem) +
      campoSelect('Tratamento de interesse', 'produtoInteresse', c.produtos, lead.produtoInteresse) +
      campoSelect('Prioridade', 'prioridade', c.prioridades, lead.prioridade) +
      campoSelect('Status', 'status', c.status, lead.status) +
    '</div>' +

    blocoAvaliacao(lead) +

    '<div class="dr-bloco">' +
      '<h3 class="dr-rotulo">Valores</h3>' +
      '<div class="dr-grade">' +
        campoTexto('Valor da proposta (R$)', 'valorProposta', lead.valorProposta, 'number') +
        campoTexto('Valor fechado (R$)', 'valorFechado', lead.valorFechado, 'number') +
      '</div>' +
    '</div>' +

    (temRespostas
      ? '<div class="dr-bloco">' +
          '<h3 class="dr-rotulo">Respostas do formulário</h3>' +
          '<dl class="dr-respostas">' +
            (respostas.local ? '<dt>Consegue vir à clínica</dt><dd>' + UI.esc(respostas.local) + '</dd>' : '') +
            (respostas.invest ? '<dt>Investimento</dt><dd>' + UI.esc(respostas.invest) + '</dd>' : '') +
            (respostas.agenda ? '<dt>Agenda</dt><dd>' + UI.esc(respostas.agenda) + '</dd>' : '') +
          '</dl>' +
        '</div>'
      : '') +

    '<div class="dr-bloco dr-rodape-info">' +
      '<span>Entrada: <strong>' + UI.fmtDataHora(lead.dataEntrada) + '</strong></span>' +
      '<span>Última interação: <strong>' + UI.fmtDataHora(lead.ultimaInteracao) + '</strong></span>' +
      '<span>Próximo follow-up: <strong>' +
        (lead.proximoFollowup ? UI.fmtDataCompleta(lead.proximoFollowup) + ' (' + UI.relativo(lead.proximoFollowup) + ')' : 'não agendado') +
        '</strong></span>' +
      '<span>Follow-ups realizados: <strong>' + (lead.followupsRealizados || 0) + '</strong></span>' +
    '</div>';
  }

  var ICONES_HISTORICO = {
    entrada: '◆', formulario: '▤', contato: '→', resposta: '←',
    material: '▶', agendamento: '◷', proposta: '$', fechamento: '★',
    etapa: '⇢', status: '●', interacao: '·',
    'followup-agendado': '◔', 'followup-feito': '✓', perdido: '×', edicao: '✎'
  };

  function abaHistorico(lead) {
    
    if (!lead.historico) return views().vazio('Carregando o histórico…');

    var eventos = lead.historico.slice();
    if (!eventos.length) return views().vazio('Nada registrado ainda.');

    return '<ol class="timeline">' + eventos.map(function (ev) {
      return '' +
      '<li class="tl-item tl-' + UI.esc(ev.tipo) + '">' +
        '<span class="tl-marca">' + (ICONES_HISTORICO[ev.tipo] || '·') + '</span>' +
        '<div class="tl-corpo">' +
          '<p class="tl-desc">' + UI.esc(ev.descricao) + '</p>' +
          '<p class="tl-meta">' + UI.fmtDataHora(ev.data) +
            '</p>' +
        '</div>' +
      '</li>';
    }).join('') + '</ol>' +
    '<div class="tl-adicionar">' +
      '<input type="text" id="drNovaInteracao" placeholder="Registrar uma interação…" maxlength="180">' +
      '<button type="button" class="btn-linha" data-acao="registrar">Registrar</button>' +
    '</div>';
  }

  function abaNotas(lead) {
    var sugestao = cfg().sugestoesMensagem[lead.etapa] || '';

    return '' +
    '<div class="dr-bloco">' +
      '<h3 class="dr-rotulo">Contexto da última conversa</h3>' +
      '<p class="dr-ajuda">O que essa pessoa contou, com as palavras dela. É daqui que sai a próxima mensagem.</p>' +
      '<textarea class="dr-area" data-nota="contextoConversa" rows="4" ' +
        'placeholder="Ex: dor no joelho ao subir escada, operou o LCA há 2 meses, quer voltar ao futebol.">' +
        UI.esc(lead.contextoConversa) + '</textarea>' +
    '</div>' +

    '<div class="dr-bloco">' +
      '<h3 class="dr-rotulo">Próxima abordagem</h3>' +
      '<p class="dr-ajuda">O que precisa ser feito no próximo contato.</p>' +
      '<textarea class="dr-area" data-nota="proximaAbordagem" rows="3" ' +
        'placeholder="Ex: enviar vídeo de exercício e oferecer dois horários de avaliação.">' +
        UI.esc(lead.proximaAbordagem) + '</textarea>' +
      (sugestao
        ? '<p class="dr-sugestao"><span>Sugestão para esta etapa</span>' + UI.esc(sugestao) + '</p>'
        : '') +
    '</div>' +

    '<div class="dr-bloco">' +
      '<h3 class="dr-rotulo">Observações internas</h3>' +
      '<textarea class="dr-area" data-nota="observacoes" rows="4" ' +
        'placeholder="Anotações da equipe.">' + UI.esc(lead.observacoes) + '</textarea>' +
    '</div>' +

    '<div class="painel-pe">' +
      '<button type="button" class="btn-cheio" data-acao="salvarNotas">Salvar anotações</button>' +
    '</div>';
  }

  function modalNovoLead() {
    var c = cfg();
    return '' +
    '<header class="md-topo">' +
      '<h2>Novo lead</h2>' +
      '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button>' +
    '</header>' +
    '<div class="md-corpo">' +
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Nome *</span>' +
          '<input type="text" id="nlNome" autocomplete="off" placeholder="Nome da pessoa"></label>' +
        '<label class="dr-campo"><span>WhatsApp *</span>' +
          '<input type="tel" id="nlWhats" placeholder="(11) 98765-4321"></label>' +
        '<label class="dr-campo"><span>E-mail</span>' +
          '<input type="email" id="nlEmail" placeholder="opcional"></label>' +
        '<label class="dr-campo"><span>Origem</span>' +
          '<select id="nlOrigem">' + views().opcoes(c.origens, 'WhatsApp direto', '—') + '</select></label>' +
        '<label class="dr-campo"><span>Tratamento de interesse</span>' +
          '<select id="nlProduto">' + views().opcoes(c.produtos, '', '—') + '</select></label>' +
        '<label class="dr-campo"><span>Prioridade</span>' +
          '<select id="nlPrio">' + views().opcoes(c.prioridades, 'media', '—') + '</select></label>' +
      '</div>' +
      '<p class="md-erro" id="nlErro" hidden>Preencha ao menos o nome e o WhatsApp.</p>' +
    '</div>' +
    '<footer class="md-pe">' +
      '<button type="button" class="btn-txt" data-fechar-modal>Cancelar</button>' +
      '<button type="button" class="btn-cheio" id="nlSalvar">Criar lead</button>' +
    '</footer>';
  }

  function modalRequisitos(lead, etapaDestino, pendentes) {
    var etapa = store().getEtapa(etapaDestino);
    var c = cfg();

    return '' +
    '<header class="md-topo">' +
      '<h2>Mover para "' + UI.esc(etapa.nome) + '"</h2>' +
      '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button>' +
    '</header>' +
    '<div class="md-corpo">' +
      '<p class="md-intro">' + UI.esc(lead.nome) + ' está indo para <strong>' + UI.esc(etapa.nome) +
        '</strong>. Preenche as informações abaixo pra manter o registro igual pra todo ' +
        'mundo da equipe.</p>' +
      '<div class="dr-grade">' + pendentes.map(function (r) {
        var campo;
        if (r.tipo === 'select') {
          var lista = r.opcoesDe === 'produtos' ? c.produtos : (r.opcoes || []);
          var padrao = r.opcoesDe === 'produtos' ? lead.produtoInteresse : '';
          campo = '<select data-req="' + r.campo + '">' + views().opcoes(lista, padrao, '—') + '</select>';
        } else if (r.tipo === 'date') {
          campo = campoData(r.campo, 'req');
        } else if (r.tipo === 'number') {
          var sugerido = r.campo === 'valorFechado' ? (lead.valorProposta || '') : '';
          campo = '<input type="number" min="0" step="50" data-req="' + r.campo + '" value="' + UI.esc(sugerido) + '" placeholder="0">';
        } else {
          campo = '<input type="text" data-req="' + r.campo + '">';
        }
        return '<label class="dr-campo"><span>' + UI.esc(r.label) + ' *</span>' + campo + '</label>';
      }).join('') + '</div>' +
      '<p class="md-erro" id="reqErro" hidden>Preencha todos os campos para continuar.</p>' +
    '</div>' +
    '<footer class="md-pe">' +
      '<button type="button" class="btn-txt" data-fechar-modal>Cancelar</button>' +
      '<button type="button" class="btn-cheio" id="reqConfirmar">Confirmar e mover</button>' +
    '</footer>';
  }

  var HORARIOS_RAPIDOS = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

  function modalAgendamento(lead) {
    var tem = !!lead.dataAgendamento;
    var amanha = UI.somarDias(new Date(), 1);
    var valor = lead.dataAgendamento ||
      UI.combinarDataHora(UI.fmtDataInput(amanha), '09:00');

    return '' +
    '<header class="md-topo">' +
      '<h2>' + (tem ? 'Remarcar avaliação' : 'Marcar avaliação') + '</h2>' +
      '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button>' +
    '</header>' +
    '<div class="md-corpo">' +
      '<p class="md-intro">Avaliação presencial de <strong>' + UI.esc(lead.nome) + '</strong>' +
        (tem ? ', hoje marcada para <strong>' + UI.fmtDataHora(lead.dataAgendamento) + '</strong>' : '') +
        '.</p>' +
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Dia</span>' +
          '<input type="date" id="agData" value="' + UI.fmtDataInput(valor) + '"></label>' +
        '<label class="dr-campo"><span>Hora</span>' +
          '<input type="time" id="agHora" step="900" value="' +
            (UI.fmtHoraInput(valor) || '09:00') + '"></label>' +
      '</div>' +
      '<div class="ag-rapidos">' +
        HORARIOS_RAPIDOS.map(function (h) {
          return '<button type="button" class="btn-mini" data-hora="' + h + '">' + h + '</button>';
        }).join('') +
      '</div>' +
      '<p class="md-erro" id="agErro" hidden>Escolha o dia da avaliação.</p>' +
      (tem
        ? '<div class="ag-cancelar-linha">' +
            '<button type="button" class="btn-txt perigo" id="agCancelar">Cancelar a avaliação</button>' +
          '</div>'
        : '') +
    '</div>' +
    '<footer class="md-pe">' +
      '<button type="button" class="btn-txt" data-fechar-modal>Fechar</button>' +
      '<button type="button" class="btn-cheio" id="agSalvar">' +
        (tem ? 'Remarcar' : 'Marcar avaliação') + '</button>' +
    '</footer>';
  }

  function modalFollowup(lead) {
    var c = cfg();
    var amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    var sugestao = c.sugestoesMensagem[lead.etapa] || '';

    return '' +
    '<header class="md-topo">' +
      '<h2>Follow-up · ' + UI.esc(lead.nome) + '</h2>' +
      '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button>' +
    '</header>' +
    '<div class="md-corpo">' +
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Quando</span>' +
          '<input type="date" id="fuData" value="' +
            UI.fmtDataInput(lead.proximoFollowup || amanha) + '"></label>' +
        '<label class="dr-campo"><span>Como fazer o contato</span><select id="fuTipo">' +
          c.tiposFollowup.map(function (t) {
            return '<option value="' + t.id + '"' + (lead.tipoFollowup === t.id ? ' selected' : '') + '>' +
              UI.esc(t.nome) + '</option>';
          }).join('') + '</select></label>' +
      '</div>' +

      '<label class="dr-campo"><span>O que fazer nesse contato</span>' +
        '<textarea id="fuAbordagem" class="dr-area" rows="3" placeholder="' +
          UI.esc(sugestao) + '">' + UI.esc(lead.proximaAbordagem) + '</textarea></label>' +
      (sugestao ? '<p class="dr-sugestao"><span>Sugestão para esta etapa</span>' + UI.esc(sugestao) + '</p>' : '') +

      '<div class="md-info">' +
        '<span>Follow-ups já feitos com este lead: <strong>' + (lead.followupsRealizados || 0) + '</strong></span>' +
        '<span>Sem interação há <strong>' + L.diasParado(lead) + ' dias</strong></span>' +
      '</div>' +
    '</div>' +
    '<footer class="md-pe">' +
      '<button type="button" class="btn-txt" data-fechar-modal>Cancelar</button>' +
      '<button type="button" class="btn-cheio" id="fuSalvar">Agendar follow-up</button>' +
    '</footer>';
  }

  function modalConfirmar(titulo, texto, rotuloOk, perigoso) {
    return '' +
    '<header class="md-topo">' +
      '<h2>' + UI.esc(titulo) + '</h2>' +
      '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button>' +
    '</header>' +
    '<div class="md-corpo"><p class="md-intro">' + texto + '</p>' +
      '<label class="dr-campo" id="mcMotivoBox" hidden><span>Motivo (opcional)</span>' +
        '<input type="text" id="mcMotivo" placeholder="Ex: fechou com concorrente"></label>' +
    '</div>' +
    '<footer class="md-pe">' +
      '<button type="button" class="btn-txt" data-fechar-modal>Cancelar</button>' +
      '<button type="button" class="btn-cheio' + (perigoso ? ' perigo' : '') + '" id="mcConfirmar">' +
        UI.esc(rotuloOk) + '</button>' +
    '</footer>';
  }

  var EXCLUIR_MOSTRAR_ATE = 8;

  var ICONE_ALERTA =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" aria-hidden="true">' +
    '<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>';

  function modalExcluirLeads(leads) {
    var n = leads.length;
    var um = n === 1;
    var visiveis = leads.slice(0, EXCLUIR_MOSTRAR_ATE);
    var resto = n - visiveis.length;
    var rotulo = um ? 'Excluir lead' : 'Excluir ' + n + ' leads';

    return '' +
    '<header class="md-topo">' +
      '<h2>' + rotulo + '</h2>' +
      '<button type="button" class="md-x" data-fechar-modal aria-label="Fechar">×</button>' +
    '</header>' +
    '<div class="md-corpo">' +
      '<p class="md-alerta">' + ICONE_ALERTA +
        '<span><strong>Isto não tem desfazer.</strong> ' +
        (um ? 'O lead sai da base' : 'Os leads saem da base') +
        ' com todo o histórico de interações.</span></p>' +

      '<ul class="md-lista">' +
        visiveis.map(function (l) {
          return '<li>' + UI.avatar(l.nome) +
            '<span><strong>' + UI.esc(l.nome) + '</strong>' +
            '<em>' + UI.esc(l.whatsapp
              ? views().formatarTelefone(l.whatsapp)
              : 'sem WhatsApp') + '</em></span></li>';
        }).join('') +
      '</ul>' +
      (resto > 0
        ? '<p class="md-resto">e mais ' + resto + (resto === 1 ? ' lead' : ' leads') + '</p>'
        : '') +

      '<p class="md-dica">Se a pessoa só não fechou, mudar o status para ' +
        '<strong>Perdido</strong> tira do funil e preserva o registro.</p>' +
    '</div>' +
    '<footer class="md-pe">' +
      '<button type="button" class="btn-txt" data-fechar-modal>Cancelar</button>' +
      '<button type="button" class="btn-cheio perigo" id="mxConfirmar">' + rotulo + '</button>' +
    '</footer>';
  }

  global.crmDetalhe = {
    drawer: drawer,
    reguaJornada: reguaJornada,
    modalNovoLead: modalNovoLead,
    modalRequisitos: modalRequisitos,
    modalFollowup: modalFollowup,
    modalConfirmar: modalConfirmar,
    modalAgendamento: modalAgendamento,
    modalExcluirLeads: modalExcluirLeads
  };

})(typeof window !== 'undefined' ? window : globalThis);
