
(function (global) {
  'use strict';

  var UI = global.crmUI;
  var S;

  function store() { S = S || global.crmStore; return S; }
  function cfg() { return global.CRM_CONFIG; }
  function views() { return global.crmViews; }

  function secao(id, titulo, descricao, corpo, rodape) {
    return '' +
    '<section class="cfg-secao" data-secao="' + UI.esc(id) + '">' +
      '<header class="cfg-topo">' +
        '<h2>' + UI.esc(titulo) + '</h2>' +
        '<p>' + descricao + '</p>' +
      '</header>' +
      '<div class="cfg-corpo">' + corpo + '</div>' +
      (rodape ? '<footer class="cfg-pe">' + rodape + '</footer>' : '') +
    '</section>';
  }

  function pe(aviso, acaoPadrao, rotuloPadrao, acaoSalvar, rotuloSalvar) {
    return '' +
      (aviso ? '<span class="cfg-aviso">' + aviso + '</span>' : '') +
      (acaoPadrao
        ? '<button type="button" class="btn-txt" data-cfg="' + acaoPadrao + '">' +
          UI.esc(rotuloPadrao || 'Voltar ao padrão') + '</button>'
        : '') +
      '<button type="button" class="btn-cheio" data-cfg="' + acaoSalvar + '">' +
        UI.esc(rotuloSalvar || 'Salvar') + '</button>';
  }

  function secaoClinica() {
    var c = cfg();
    return secao('clinica', 'Clínica',
      'Aparece no topo do CRM. O número é o da clínica, não o de cada lead.',
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Nome</span>' +
          '<input type="text" id="cfgClinica" value="' + UI.esc(c.clinica) + '" ' +
            'placeholder="Nome da clínica"></label>' +
        '<label class="dr-campo"><span>Unidade</span>' +
          '<input type="text" id="cfgUnidade" value="' + UI.esc(c.unidade) + '" ' +
            'placeholder="Cidade · UF"></label>' +
        '<label class="dr-campo"><span>WhatsApp da clínica</span>' +
          '<input type="tel" id="cfgWhats" value="' +
            UI.esc(views().formatarTelefone(c.waNumber)) + '" ' +
            'placeholder="(00) 90000-0000"></label>' +
      '</div>',
      pe('', 'restaurarClinica', 'Voltar ao padrão', 'salvarClinica'));
  }

  function secaoOperacao() {
    var c = cfg();
    
    var telas = [
      { id: 'painel', nome: 'Painel' },
      { id: 'pipeline', nome: 'Pipeline' },
      { id: 'agenda', nome: 'Agenda' },
      { id: 'followups', nome: 'Follow-ups' },
      { id: 'leads', nome: 'Leads' }
    ];

    return secao('operacao', 'Operação',
      'Duas decisões que mudam o dia a dia: quando um cliente antigo volta a pedir ' +
      'contato e qual tela abre quando alguém entra.',
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Dias até virar reativação</span>' +
          '<input type="number" id="cfgReativacao" min="7" max="365" step="1" value="' +
            UI.esc(c.diasReativacao) + '"></label>' +
        '<label class="dr-campo"><span>Tela inicial</span>' +
          '<select id="cfgTelaInicial">' +
            views().opcoesSimples(telas, c.telaInicial || 'pipeline') + '</select></label>' +
      '</div>' +
      '<p class="cfg-nota">Hoje, um cliente sem contato há mais de <strong>' +
        UI.esc(c.diasReativacao) + ' dias</strong> entra sozinho na fila de reativação ' +
        'em Follow-ups.</p>',
      pe('', 'restaurarOperacao', 'Voltar ao padrão', 'salvarOperacao'));
  }

  function secaoAparencia(tema) {
    var icones = {
      sistema: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
      claro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
      escuro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M20.5 14.6A8.2 8.2 0 019.4 3.5 8.5 8.5 0 1020.5 14.6z"/></svg>'
    };
    var opcoes = [
      { id: 'sistema', nome: 'Sistema' },
      { id: 'claro', nome: 'Claro' },
      { id: 'escuro', nome: 'Escuro' }
    ];
    var atual = tema || 'sistema';

    return secao('aparencia', 'Aparência',
      'Vale só neste navegador. A equipe continua podendo usar o tema que preferir.',
      '<div class="cfg-temas" role="group" aria-label="Tema do CRM">' +
        opcoes.map(function (op) {
          var ativo = op.id === atual;
          return '<button type="button" class="cfg-tema' + (ativo ? ' ativo' : '') + '" ' +
            'data-cfg="tema" data-tema-opcao="' + UI.esc(op.id) + '" ' +
            'aria-pressed="' + (ativo ? 'true' : 'false') + '">' +
              icones[op.id] + '<span>' + UI.esc(op.nome) + '</span></button>';
        }).join('') +
      '</div>',
      '');
  }

  var ICONE_ARRASTAR =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/>' +
      '<circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/>' +
      '<circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/>' +
    '</svg>';

  var ICONE_LIXEIRA =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

  function travasDaEtapa(etapa) {
    var catalogo = cfg().camposTravaveis || [];
    var marcados = (etapa.requisitos || []).map(function (r) { return r.campo; });

    return '<div class="cfg-travas">' +
      '<span class="cfg-travas-tit">Exige ao entrar</span>' +
      '<div class="cfg-travas-lista">' +
        catalogo.map(function (c) {
          var on = marcados.indexOf(c.campo) !== -1;
          return '<label class="cfg-trava' + (on ? ' ativa' : '') + '">' +
            '<input type="checkbox" data-trava="' + UI.esc(c.campo) + '"' +
              (on ? ' checked' : '') + '>' +
            '<span>' + UI.esc(c.label) + '</span>' +
          '</label>';
        }).join('') +
      '</div>' +
    '</div>';
  }

  function secaoEtapas() {
    var etapas = store().getEtapas();
    var ultima = etapas.length - 1;

    var corpo =
      '<div class="cfg-etapas" id="cfgEtapas">' +
        etapas.map(function (e, i) {
          var qtd = store().contarLeadsNaEtapa(e.id);
          var selo = i === 0 ? 'Entrada'
                   : i === ultima ? 'Fecha a venda' : '';

          return '' +
          '<div class="cfg-etapa-bloco" data-etapa="' + UI.esc(e.id) + '">' +
            '<div class="cfg-etapa">' +
              '<button type="button" class="cfg-pegar" data-pegar ' +
                'aria-label="Arrastar para reordenar" title="Arraste para reordenar">' +
                ICONE_ARRASTAR + '</button>' +
              '<input type="color" class="cfg-cor" data-campo="cor" ' +
                'value="' + UI.esc(e.cor || '#3f7d68') + '" aria-label="Cor da etapa" ' +
                'title="Cor da etapa no quadro">' +
              '<input type="text" class="cfg-in" data-campo="nome" ' +
                'value="' + UI.esc(e.nome) + '" aria-label="Nome da etapa">' +
              '<input type="number" class="cfg-in cfg-prazo" data-campo="slaFollowup" ' +
                'min="1" max="365" step="1" value="' + UI.esc(e.slaFollowup || 3) + '" ' +
                'aria-label="Prazo em dias" title="Prazo em dias">' +
              '<button type="button" class="cfg-excluir" data-cfg="excluirEtapa" ' +
                'data-id="' + UI.esc(e.id) + '" aria-label="Excluir a etapa ' +
                UI.esc(e.nome) + '" title="Excluir etapa">' + ICONE_LIXEIRA + '</button>' +
            '</div>' +
            '<div class="cfg-etapa-meta">' +
              (selo ? '<span class="cfg-selo">' + selo + '</span>' : '') +
              '<span class="cfg-qtd">' + qtd + ' lead' + (qtd === 1 ? '' : 's') + '</span>' +
            '</div>' +
            travasDaEtapa(e) +
          '</div>';
        }).join('') +
      '</div>' +
      '<button type="button" class="btn-linha cfg-add" data-cfg="adicionarEtapa">' +
        '+ Adicionar etapa</button>';

    return secao('etapas', 'Etapas do funil',
      'O prazo é quantos dias um lead pode ficar parado na etapa antes de virar follow-up ' +
      'pendente. Arraste pelo ícone à esquerda para mudar a ordem — a primeira etapa é onde ' +
      'todo lead novo entra, e a última marca o lead como cliente.',
      corpo,
      pe('', 'restaurarEtapas', 'Voltar ao padrão', 'salvarEtapas'));
  }

  function secaoProdutos() {
    var lista = cfg().produtos || [];
    return secao('produtos', 'Tratamentos e pacotes',
      'Um por linha. É a lista que aparece no cadastro do lead, no filtro e na hora ' +
      'de registrar o tratamento contratado.',
      '<textarea class="dr-area cfg-area" id="cfgProdutos" rows="' +
        Math.max(6, lista.length + 1) + '" ' +
        'aria-label="Tratamentos, um por linha">' + UI.esc(lista.join('\n')) + '</textarea>',
      pe('<strong>' + lista.length + '</strong> na lista · leads antigos guardam o tratamento ' +
        'que tinham quando foram cadastrados',
        'restaurarProdutos', 'Voltar ao padrão', 'salvarProdutos'));
  }

  function secaoDados() {
    
    var qtd = store().getLeads().length;

    return secao('dados', 'Dados',
      'Baixe uma cópia dos leads para usar fora do sistema.',
      '<div class="cfg-numeros">' +
        '<div class="cfg-numero"><strong>' + qtd + '</strong><span>lead' +
          (qtd === 1 ? '' : 's') + ' na base' + '</span></div>' +
      '</div>' +
      '<div class="cfg-botoes">' +
        '<button type="button" class="btn-linha" data-cfg="exportarBackup">' +
          'Baixar uma cópia (.json)</button>' +
      '</div>');
  }

  function secaoGoogle(estado) {
    var e = estado || {};
    
    var falhou = !!e.erro;
    var pronto = !falhou && !!e.temChave;
    var conectada = pronto && e.calendarioId && e.ativo;
    var nome = e.calendarioNome || e.calendarioId || '';

    var status = conectada
      ? '<span class="selo selo-sucesso">conectada</span>'
      : falhou
        
        ? '<span class="selo selo-neutro">não verificada</span>'
        : '<span class="selo selo-neutro">não conectada</span>';

    var corpo = '';
    var acoes = [];

    function blocoConta() {
      if (!e.contaDoSistema) return '';
      return '<p class="cfg-nota">Para conectar, compartilhe a agenda do Google com esta ' +
        'conta, dando permissão para <strong>fazer alterações nos eventos</strong>:</p>' +
        '<div class="cfg-copiavel">' +
          '<code id="cfgGoogleConta">' + UI.esc(e.contaDoSistema) + '</code>' +
          '<button type="button" class="btn-linha" data-cfg="copiarContaGoogle">Copiar</button>' +
        '</div>';
    }

    if (falhou) {
      corpo += '<p class="cfg-nota">Não consegui verificar a agenda agora. ' +
        'Costuma ser passageiro — tente de novo em instantes.</p>';
      acoes.push(['recarregarGoogle', 'Tentar de novo', 'principal']);

    } else if (!pronto) {
      
      corpo += '<p class="cfg-nota">A ligação com o Google ainda não foi feita. ' +
        'Quem instalou o sistema faz isso uma vez — depois é só conectar a agenda aqui.</p>';

    } else if (conectada) {
      corpo += '<p class="cfg-linha-forte">As avaliações estão indo para ' +
        '<strong>' + UI.esc(nome) + '</strong>.</p>';
      acoes.push(['trocarAgendaGoogle', 'Trocar de agenda', '']);
      acoes.push(['desconectarGoogle', 'Desconectar', '']);

    } else {
      corpo += '<p class="cfg-nota">Nenhuma agenda conectada ainda.</p>' + blocoConta();
      acoes.push(['conectarGoogle', 'Conectar uma agenda', 'principal']);
    }

    corpo += '<p class="cfg-nota" id="cfgGoogleAviso" hidden></p>';

    if (acoes.length) {
      corpo += '<div class="cfg-botoes" style="margin-top:12px">' +
        acoes.map(function (a) {
          return '<button type="button" class="' +
            (a[2] === 'principal' ? 'btn-cheio' : 'btn-linha') +
            '" data-cfg="' + a[0] + '">' + UI.esc(a[1]) + '</button>';
        }).join('') +
      '</div>';
    }

    return secao('google', 'Agenda do Google · demonstração',
      status + ' As avaliações marcadas aqui aparecem também na agenda do Google ' +
      'da clínica, para a equipe ver os horários pelo celular. O sentido é só de ida: ' +
      'o que você alterar no Google <strong>não</strong> volta para o CRM.',
      corpo, '');
  }

  function secaoSenha() {
    return secao('senha', 'Minha senha',
      'Simulação: a senha digitada não é armazenada nem altera o acesso.',
      '<div class="dr-grade">' +
        '<label class="dr-campo"><span>Nova senha</span>' +
          '<input type="password" id="cfgSenha1" autocomplete="new-password" ' +
            'placeholder="Mínimo de 8 caracteres"></label>' +
        '<label class="dr-campo"><span>Repita a nova senha</span>' +
          '<input type="password" id="cfgSenha2" autocomplete="new-password" ' +
            'placeholder="Digite de novo"></label>' +
      '</div>' +
      '<p class="cfg-nota" id="cfgSenhaAviso" hidden></p>',
      pe('', '', '', 'trocarSenha', 'Trocar minha senha'));
  }

  function tela(perfil, google, tema) {
    var ehAdmin = perfil && perfil.papel === 'admin';

    return '' +
    '<header class="view-head">' +
      '<div>' +
        '<h1 class="view-titulo">Configurações</h1>' +
        '<p class="view-sub">O básico da operação e da sua experiência no CRM.</p>' +
      '</div>' +
    '</header>' +
    '<div class="cfg">' +
      secaoClinica() +
      secaoOperacao() +
      secaoAparencia(tema) +
      secaoEtapas() +
      secaoProdutos() +
      (ehAdmin ? secaoGoogle(google) : '') +
      
      (ehAdmin ? '<div id="waConfig" class="wa-config-grupo"></div>' : '') +
      secao('demonstracao', 'Demonstração', 'Dados fictícios salvos apenas nesta aba. Reiniciar restaura o cenário inicial com as datas de hoje.', '<button type="button" class="btn-linha" data-demo-reset>Reiniciar demonstração</button>') +
      secaoDados() +
      secaoSenha() +
    '</div>';
  }

  global.crmConfigView = { tela: tela };

})(typeof window !== 'undefined' ? window : globalThis);
