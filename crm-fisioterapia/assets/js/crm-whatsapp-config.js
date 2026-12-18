(function (global) {
  'use strict';
  
  var W = global.crmStore.whatsapp,
    U = global.crmUI,
    E = U.esc,
    C = global.crmConversas,
    conn = null,
    account = null,
    templates = [],
    rules = [],
    root = null,
    generation = 0,
    templatesError = '',
    rulesError = '';
  function busy(text) { return '<span class="wa-spinner" aria-hidden="true"></span><span>' + E(text) + '</span>'; }
  function expired(e) { return e.status === 401 || ['SEM_SESSAO', 'PGRST301', 'PGRST303'].includes(e.code); }
  function sessionNotice() {
    feedback('Sua sessão expirou. Entre novamente para continuar.', true);
    root.querySelector('#wacFeedback')?.insertAdjacentHTML('beforeend', button('login', 'Entrar novamente'));
  }
  function feedback(text, failed) {
    var box = root && root.querySelector('#wacFeedback');
    if (box) { box.innerHTML = '<span' + (failed ? ' class="wa-inline-error"' : '') + '>' + E(text) + '</span>'; }
  }
  function button(action, text, extra) {
    return '<button type="button" class="wa-button' + (['disconnect', 'account-remove', 'clear-chats'].includes(action) ? ' wa-danger' : '') + '" data-wac="' + action + '" ' + (extra || '') +
      '>' + text + '</button>';
  }
  function secao(id, titulo, descricao, corpo) {
    return '<section class="cfg-secao wa-config" data-secao="' + id + '"><header class="cfg-topo"><h2>' + E(titulo) +
      '</h2><p>' + descricao + '</p></header><div class="cfg-corpo">' + corpo + '</div></section>';
  }
  async function call(action, data) {
    return W.acao(action, Object.assign({ conexao_id: conn.id }, data));
  }
  async function mount() {
    var target = document.getElementById('waConfig');
    if (!target) return;
    root = target;
    var token = ++generation;
    root.onclick = click;
    root.onchange = function (e) { if (e.target.dataset && e.target.dataset.ruleToggle) toggleRule(e.target); };
    if (!target.querySelector('#wacFeedback')) {
      target.innerHTML = secao('whatsapp', 'WhatsApp', 'Integração demonstrativa · nenhum envio real.',
        '<div class="wa-config-feedback" id="wacFeedback" role="status">' + busy('Carregando…') + '</div>');
    }
    target.setAttribute('aria-busy', 'true');
    try {
      var info = await W.acao('estado');
      if (!target.isConnected || token !== generation) return;
      account = info.conta;
      var live = info.conexoes.filter(function (c) { return !c.arquivada_em; });
      conn = live.find(function (c) { return c.ativo; }) || live[live.length - 1] || null;
      templates = []; rules = []; templatesError = ''; rulesError = '';
      if (conn) {
        var data = await Promise.allSettled([W.modelos(conn.id), W.regras(conn.id)]);
        if (!target.isConnected || token !== generation) return;
        templates = data[0].status === 'fulfilled' ? data[0].value : [];
        templatesError = data[0].status === 'rejected' ? data[0].reason.message : '';
        rules = data[1].status === 'fulfilled' ? data[1].value : [];
        rulesError = data[1].status === 'rejected' ? data[1].reason.message : '';
        render();
        if (data.some(function (r) { return r.status === 'rejected' && expired(r.reason); })) sessionNotice();
      } else {
        render();
      }
    } catch (e) {
      if (!target.isConnected || token !== generation) return;
      feedback(e.message, true);
      if (expired(e)) sessionNotice();
      else target.querySelector('#wacFeedback').insertAdjacentHTML('beforeend', button('retry', 'Tentar novamente'));
    } finally {
      if (token === generation) target.setAttribute('aria-busy', 'false');
    }
  }
  
  function accountDialog() {
    C.showDialog(
      account.configurada ? 'Alterar token da UAZAPI' : 'Adicionar token da UAZAPI',
      '<label>Servidor<input name="api_url" type="url" value="' +
        E(account.api_url || 'https://integracao.example') +
        '" required></label><label>Token de administrador<input name="admin_token" type="password" autocomplete="off" required placeholder="token demonstrativo"></label><p class="wa-muted">Simulação local. Use um texto fictício; nenhuma credencial é guardada.</p>',
      async function (f) {
        await W.acao('configurar_conta', {
          api_url: f.get('api_url'),
          admin_token: f.get('admin_token'),
        });
        U.toast('Token guardado.', 'ok');
        await mount();
      },
      'Salvar',
    );
  }
  
  async function startConnect(target) {
    target.disabled = true;
    target.innerHTML = busy('Preparando…');
    var criada = await W.acao('criar_instancia', {
      solicitacao_id: crypto.randomUUID(),
      ambiente: 'producao',
      nome: 'WhatsApp da clínica',
      
    });
    if (criada && criada.id) conn = criada;
    connectDialog();
  }
  
  var QR_LIMITE = 5;
  
  function conectado(estado) {
    var e = String(estado || '').toLowerCase();
    return e === 'conectado' || e === 'connected';
  }
  function estadoHumano(estado, viuCodigo) {
    var e = String(estado || '').toLowerCase();
    if (conectado(e)) return 'Conectado.';
    if (e === 'connecting' || e === 'conectando' || viuCodigo) {
      return 'Simulando a conexão…';
    }
    return 'Aguardando o código do WhatsApp…';
  }
  
  function connectDialog() {
    var connectionId = conn.id;
    var panel = C.showPanel(
      'Conectar o WhatsApp',
      '<p class="wa-muted">Conexão simulada. O código é ilustrativo; não use seu celular.</p><div class="wa-qr" id="wacQrBox"><p class="wa-muted">Gerando o código…</p></div><p class="wa-muted" id="wacQrState" role="status" aria-live="polite">Aguardando o código do WhatsApp…</p><div class="wa-config-tools">' +
        button('qr-new', 'Gerar outro código') + '</div>',
    );
    var alive = true, timer = null, vazias = 0, viuCodigo = false, semWebhook = false, pending = false;
    panel.addEventListener('close', function () {
      alive = false;
      if (timer) clearTimeout(timer);
      mount();
    });
    function el(id) {
      return panel.querySelector('#' + id);
    }
    function paint(status) {
      var box = el('wacQrBox'), state = el('wacQrState');
      if (!box || !state) return;
      if (conectado(status.estado)) {
        box.innerHTML = '<p class="wa-qr-ok">Conectado' +
          (status.numero ? ' · ' + E(status.numero) : '') + '</p>';
        
        state.textContent = semWebhook
          ? 'Conectado, mas o recebimento automático não foi instalado. Avise quem cuida do sistema.'
          : 'Pronto. Fechando…';
        var tools = panel.querySelector('.wa-config-tools');
        if (tools) tools.hidden = true;
        // Com o aviso de webhook a janela fica aberta: é ele que precisa ser lido.
        if (!semWebhook) {
          setTimeout(function () {
            if (!alive) return;
            panel.close();
            U.toast('WhatsApp conectado' + (status.numero ? ' · ' + status.numero : '') + '.', 'ok');
          }, 1500);
        }
        return;
      }
      if (status.qrcode && /^data:image\/[a-z+]+;base64,/i.test(status.qrcode)) {
        var img = box.querySelector('img') || document.createElement('img');
        img.src = status.qrcode;
        img.alt = 'QR Code para conectar o WhatsApp';
        if (!img.isConnected) {
          box.innerHTML = '';
          box.appendChild(img);
        }
        vazias = 0;
        viuCodigo = true;
      } else if (status.paircode) {
        box.innerHTML = '<p class="wa-paircode">' + E(status.paircode) + '</p>';
        vazias = 0;
        viuCodigo = true;
      } else if (status.qrcode) {
        
        box.innerHTML =
          '<p class="wa-muted">O código chegou num formato que esta tela não consegue mostrar. Avise quem cuida do sistema.</p>';
        state.textContent = '';
        return;
      } else {
        vazias += 1;
        if (viuCodigo) {
          
          if (vazias >= 2) {
            box.innerHTML =
              '<p class="wa-muted">O código expirou. Use <strong>Gerar outro código</strong>.</p>';
          }
        } else if (vazias >= QR_LIMITE) {
          
          box.innerHTML =
            '<p class="wa-muted">O código não chegou. Feche esta janela e clique em <strong>Conectar WhatsApp</strong> de novo.</p>';
          state.textContent = '';
          if (timer) clearTimeout(timer);
          timer = null;
          alive = false;
          return;
        }
      }
      state.textContent = estadoHumano(status.estado, viuCodigo);
    }
    async function tick(regenerate) {
      if (!alive || pending) return;
      pending = true;
      var regenerateButton = panel.querySelector('[data-wac="qr-new"]');
      regenerateButton.disabled = true;
      if (regenerate) { el('wacQrBox').innerHTML = '<div class="wa-loading">' + busy('Gerando o código…') + '</div>'; }
      try {
        var status = await W.acao(regenerate ? 'conectar' : 'consultar_conexao', { conexao_id: connectionId });
        if (!alive) return;
        if (regenerate) semWebhook = status.webhook === false;
        paint(status);
        if (!alive || conectado(status.estado)) return;
      } catch (err) {
        if (!alive) return;
        if (expired(err)) {
          alive = false;
          sessionNotice();
          el('wacQrBox').innerHTML = '<p class="wa-inline-error">Sua sessão expirou.</p>' + button('login', 'Entrar novamente');
          el('wacQrState').textContent = 'As consultas foram interrompidas. Entre novamente para continuar.';
          return;
        }
        var state = el('wacQrState');
        if (state) state.textContent = err.message;
        if (!viuCodigo) el('wacQrBox').innerHTML = '<p class="wa-inline-error">Não foi possível obter o código. Tente gerar novamente.</p>';
      } finally {
        pending = false;
        if (regenerateButton.isConnected) regenerateButton.disabled = !alive;
      }
      timer = setTimeout(function () {
        tick(false);
      }, 4000);
    }
    panel.onclick = function (e) {
      if (e.target.closest('[data-wac="login"]')) { C.closeDialog(); document.dispatchEvent(new CustomEvent('crm:reautenticar')); return; }
      if (!e.target.closest('[data-wac="qr-new"]')) return;
      if (pending) return;
      if (timer) clearTimeout(timer);
      var box = el('wacQrBox');
      if (box) box.innerHTML = '<p class="wa-muted">Gerando o código…</p>';
      alive = true;
      vazias = 0;
      viuCodigo = false;
      tick(true);
    };
    tick(true);
  }
  
  var DIAS = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']];
  function hoursSection() {
    var w = conn.janela || { dias: [1, 2, 3, 4, 5], inicio: '09:00', fim: '18:00' };
    return secao('horario', 'Horário de funcionamento',
      'Mensagens automáticas só são enviadas nestes dias e horários. Pela tela de Conversas, a equipe envia e recebe normalmente a qualquer hora.',
      '<fieldset class="wa-hours-days"><legend class="sr-only">Dias de funcionamento</legend>' +
      DIAS.map(function (d) {
        return '<label class="wa-check"><input type="checkbox" name="wacDia" value="' + d[0] + '"' +
          (w.dias.indexOf(d[0]) !== -1 ? ' checked' : '') + '> ' + d[1] + '</label>';
      }).join('') +
      '</fieldset><div class="wa-form-row"><label>Abre às<input id="wacAbre" type="time" value="' + E(w.inicio) +
      '" required></label><label>Fecha às<input id="wacFecha" type="time" value="' + E(w.fim) +
      '" required></label></div><div class="wa-config-tools">' + button('hours-save', 'Salvar horário') + '</div>');
  }
  async function saveHours() {
    var dias = Array.prototype.map.call(root.querySelectorAll('[name="wacDia"]:checked'), function (x) {
      return Number(x.value);
    });
    var inicio = root.querySelector('#wacAbre').value, fim = root.querySelector('#wacFecha').value;
    if (!dias.length) return U.toast('Marque pelo menos um dia de funcionamento.', 'erro');
    if (!inicio || !fim || inicio >= fim) return U.toast('O horário de fechar precisa ser depois do de abrir.', 'erro');
    await call('configuracao_operacional', { janela: { dias: dias, inicio: inicio, fim: fim } });
    U.toast('Horário de funcionamento salvo.', 'ok');
    await mount();
  }
  function whatsappSection() {
    var temToken = !!(account && account.configurada);
    var connected = !!conn && conectado(conn.estado);
    var quando = temToken && account.atualizado_em
      ? 'Cadastrado em ' + new Date(account.atualizado_em).toLocaleDateString('pt-BR')
      : 'Cadastrado';
    return secao('whatsapp', 'WhatsApp', 'Integração demonstrativa · nenhum envio real.',
      '<div class="wa-config-feedback" id="wacFeedback" role="status"></div>' +
      '<div class="wa-linha"><div><strong>Token da UAZAPI</strong><small>' +
        (temToken ? E(quando) : 'Nenhum token cadastrado') + '</small></div><div class="wa-config-tools">' +
        (temToken
          ? button('account', 'Alterar token') + button('account-remove', 'Remover token')
          : button('account', 'Adicionar token')) +
      '</div></div>' +
      '<div class="wa-linha"><div><strong>Número da clínica</strong><small>' +
        (connected
          ? '<span class="wa-connection-badge is-connected"><i aria-hidden="true"></i>Conectado' +
            (conn.numero ? ' · ' + E(conn.numero) : '') + '</span>'
          : temToken ? 'Nenhum número conectado' : 'Adicione o token da UAZAPI para conectar') +
        '</small></div><div class="wa-config-tools">' +
        (connected
          ? button('disconnect', 'Desconectar')
          : button('connect', 'Conectar WhatsApp', temToken ? '' : 'disabled')) +
      '</div></div>' +
      (conn
        ? '<div class="wa-linha"><div><strong>Conversas no CRM</strong><small>Ao conectar, entram as ' +
          '5 conversas mais recentes do celular e tudo o que chegar depois.</small></div>' +
          '<div class="wa-config-tools">' + button('clear-chats', 'Limpar conversas') + '</div></div>'
        : ''));
  }
  function templatesSection() {
    return secao('modelos', 'Modelos de mensagem',
      'Textos prontos para a equipe usar em Conversas. Alterar um modelo não muda mensagens já agendadas.',
      '<div class="wa-config-tools">' + button('new-template', 'Criar modelo') + '</div>' +
      templates.map(function (t) {
        return '<div class="wa-template-row"><div><strong>' + E(t.nome) + '</strong><small>' +
          E(t.categoria) + ' · ' + (t.ativo ? 'Ativo' : 'Inativo') +
          '</small></div><div>' + button('edit-template', 'Editar', 'data-id="' + t.id + '"') +
          (t.ativo ? button('disable-template', 'Desativar', 'data-id="' + t.id + '"') : '') +
          '</div></div>';
      }).join('') +
      (templatesError
        ? '<p class="wa-inline-error">' + E(templatesError) + '</p>' + button('retry', 'Carregar modelos')
        : !templates.length ? '<p class="wa-muted">Nenhum modelo criado ainda.</p>' : ''));
  }
  function render() {
    if (!root || !root.isConnected) return;
    root.innerHTML = whatsappSection() +
      (conn ? hoursSection() + templatesSection() + rulesSection() : '');
  }
  async function click(e) {
    var target = e.target.closest('[data-wac]');
    if (!target) return;
    if (target.disabled) return;
    var action = target.dataset.wac;
    var original = target.innerHTML;
    try {
      if (action === 'retry') return await mount();
      if (action === 'login') { document.dispatchEvent(new CustomEvent('crm:reautenticar')); return; }
      if (action === 'connect') return await startConnect(target);
      if (action === 'hours-save') return await saveHours();
      if (action === 'account') return accountDialog();
      if (action === 'account-remove') {
        return C.showDialog(
          'Remover token da UAZAPI',
          '<p class="wa-muted">O WhatsApp conectado continua funcionando. Para conectar um número depois, será preciso adicionar um token de novo.</p>',
          async function () {
            await W.acao('remover_conta');
            await mount();
          },
          'Remover',
        );
      }
      if (action === 'clear-chats') {
        return C.showDialog(
          'Limpar conversas',
          '<p class="wa-muted">Apaga do CRM todas as conversas, mensagens, notas e mensagens agendadas do WhatsApp. Os leads continuam como estão, e no celular nada muda. Não tem como desfazer.</p>',
          async function () {
            var r = await call('limpar_conversas');
            U.toast(r.conversas + ' conversa' + (r.conversas === 1 ? '' : 's') + ' apagada' + (r.conversas === 1 ? '' : 's') + '.', 'ok');
            await mount();
          },
          'Limpar conversas',
        );
      }
      if (action === 'disconnect') {
        return C.showDialog(
          'Desconectar WhatsApp',
          '<p>' + E(conn.numero || 'WhatsApp da clínica') + '</p><p class="wa-muted">O número sai do CRM e a instância é apagada na UAZAPI. As conversas continuam no CRM. Para voltar a usar, é só conectar de novo pelo QR Code.</p>',
          async function () {
            await call('desconectar');
            U.toast('WhatsApp desconectado.', 'ok');
            await mount();
          },
          'Desconectar',
        );
      }
      if (action === 'new-template' || action === 'edit-template') {
        return templateDialog(templates.find(function (t) {
          return t.id === target.dataset.id;
        }));
      }
      if (action === 'disable-template') {
        var t = templates.find(function (x) {
          return x.id === target.dataset.id;
        });
        return C.showDialog(
          'Desativar modelo',
          '<p>' + E(t.nome) +
            '</p><p class="wa-muted">Mensagens já agendadas com este modelo continuam valendo.</p>',
          async function () {
            await call('desativar_template', { id: t.id, versao: t.versao });
            await mount();
          },
          'Desativar',
        );
      }
      if (action === 'rule') {
        return ruleDialog(rules.find(function (r) {
          return r.id === target.dataset.id;
        }));
      }
    } catch (err) {
      U.toast(err.message, 'erro');
      feedback(err.message, true);
      if (expired(err)) sessionNotice();
    } finally {
      if (target.isConnected) { target.disabled = false; target.innerHTML = original; }
    }
  }
  
  var VARIAVEIS = [
    ['primeiro_nome', 'Primeiro nome'], ['nome', 'Nome completo'], ['procedimento', 'Tratamento'],
    ['data_avaliacao', 'Data da avaliação'], ['hora_avaliacao', 'Hora da avaliação'],
    ['valor_proposta', 'Valor da proposta'], ['nome_clinica', 'Nome da clínica'],
  ];
  var CATEGORIAS = [
    ['lembrete', 'Lembrete'], ['confirmacao', 'Confirmação'], ['proposta', 'Proposta'],
    ['reativacao', 'Reativação'], ['pos_avaliacao', 'Pós-avaliação'], ['falta', 'Falta'], ['outras', 'Outras'],
  ];
  function insertVariable(field, key) {
    var text = '{{' + key + '}}', start = field.selectionStart, end = field.selectionEnd;
    field.setRangeText(text, start, end, 'end');
    field.focus();
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function templateDialog(t) {
    var request = crypto.randomUUID();
    var d = C.showDialog(
      t ? 'Editar modelo' : 'Criar modelo',
      '<label>Nome<input name="nome" value="' + E(t ? t.nome : '') +
        '" minlength="2" maxlength="120" required></label><label>Categoria<select name="categoria">' +
        CATEGORIAS.map(function (x) {
          return '<option value="' + x[0] + '"' + (t && t.categoria === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
        }).join('') +
        '</select></label><label>Mensagem<textarea name="texto" rows="6" required>' +
        E(t ? t.texto : 'Olá, {{primeiro_nome}}!') +
        '</textarea></label><div class="wa-vars" role="group" aria-label="Inserir informação do lead"><span class="wa-muted">Clique para inserir no texto:</span>' +
        VARIAVEIS.map(function (v) {
          return '<button type="button" class="wa-var" data-var="' + v[0] + '" title="Vira o dado do lead ao enviar">' + v[1] + '</button>';
        }).join('') +
        '</div><label class="wa-check"><input name="ativo" type="checkbox"' +
        (!t || t.ativo ? ' checked' : '') + '> Modelo ativo</label>',
      async function (f) {
        await call('salvar_template', {
          id: t && t.id,
          versao: t && t.versao,
          solicitacao_id: request,
          nome: f.get('nome'),
          categoria: f.get('categoria'),
          texto: f.get('texto'),
          ativo: f.has('ativo'),
        });
        await mount();
      },
    );
    d.querySelector('.wa-vars').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-var]');
      if (chip) insertVariable(d.querySelector('[name="texto"]'), chip.dataset.var);
    });
  }
  
  var REGRAS = {
    primeiro_contato: { nome: 'Primeiro contato', prazo: 'nenhum', quando: function () { return 'Assim que o lead se cadastra, a qualquer hora'; } },
    confirmacao: { nome: 'Confirmação ao agendar', prazo: 'nenhum', quando: function () { return 'Assim que a avaliação é marcada'; } },
    avaliacao: { nome: 'Lembrete de avaliação', prazo: 'antes', quando: function (r) { return r.dias + ' dia(s) antes, às ' + r.horario.slice(0, 5); } },
    falta: { nome: 'Falta na avaliação', prazo: 'depois', quando: function (r) { return depois(r) + ' de registrar a falta'; } },
    pos_avaliacao: { nome: 'Agradecimento pós-avaliação', prazo: 'depois', quando: function (r) { return depois(r) + ' de registrar a presença'; } },
    proposta: { nome: 'Follow-up após proposta', prazo: 'depois', quando: function (r) { return depois(r) + ' da proposta'; } },
    reativacao: { nome: 'Reativação de lead parado', prazo: 'parado', quando: function (r) { return 'Após ' + r.dias + ' dias sem interação, às ' + r.horario.slice(0, 5); } },
  };
  var ORDEM = ['primeiro_contato', 'confirmacao', 'avaliacao', 'falta', 'pos_avaliacao', 'proposta', 'reativacao'];
  function depois(r) {
    return (r.dias === 0 ? 'No mesmo dia' : r.dias + ' dia(s) depois') + ', às ' + r.horario.slice(0, 5) + ',';
  }
  function templateName(id) {
    var t = templates.find(function (x) { return x.id === id; });
    return t ? 'Modelo: ' + t.nome : 'Sem modelo escolhido';
  }
  function rulesSection() {
    var ordered = rules.slice().sort(function (a, b) { return ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo); });
    return secao('automacoes', 'Automações',
      'Mensagens enviadas sozinhas, dentro do horário de funcionamento (o primeiro contato sai a qualquer hora). Ligar uma automação vale para os próximos eventos, nunca para trás. Se o lead responder, a automação pendente é cancelada.',
      ordered.map(function (r) {
        var meta = REGRAS[r.tipo] || { nome: r.tipo, quando: function () { return ''; } };
        return '<div class="wa-template-row wa-rule-row"><div><strong>' + E(meta.nome) + '</strong><small>' +
          E(meta.quando(r)) + ' · ' + E(templateName(r.template_id)) + '</small></div><div class="wa-rule-actions">' +
          '<label class="wa-switch" title="' + (r.ativo ? 'Desligar' : 'Ligar') + '"><input type="checkbox" data-rule-toggle="' + r.id + '"' +
          (r.ativo ? ' checked' : '') + '><span class="wa-switch-track" aria-hidden="true"></span><span class="sr-only">' +
          E(meta.nome) + ' ligada</span></label>' +
          button('rule', 'Configurar', 'data-id="' + r.id + '"') + '</div></div>';
      }).join('') +
      (rulesError
        ? '<p class="wa-inline-error">' + E(rulesError) + '</p>' + button('retry', 'Carregar automações')
        : !rules.length ? '<p class="wa-muted">Nenhuma automação disponível.</p>' : ''));
  }
  function ruleBody(r, patch) {
    return Object.assign({
      tipo: r.tipo,
      versao: r.versao,
      template_id: r.template_id,
      dias: r.dias,
      horario: r.horario.slice(0, 5),
      segundo_lembrete: r.segundo_lembrete,
      segundo_horario: (r.segundo_horario || '09:00').slice(0, 5),
      ativo: r.ativo,
    }, patch);
  }
  
  async function toggleRule(input) {
    var r = rules.find(function (x) { return x.id === input.dataset.ruleToggle; });
    if (!r) return;
    input.disabled = true;
    try {
      await call('salvar_regras', ruleBody(r, { ativo: input.checked }));
      U.toast((REGRAS[r.tipo] || {}).nome + (input.checked ? ' ligada.' : ' desligada.'), 'ok');
      await mount();
    } catch (err) {
      input.checked = !input.checked;
      input.disabled = false;
      U.toast(err.message, 'erro');
      if (expired(err)) sessionNotice();
    }
  }
  function leadOrigins(r) {
    var seen = {};
    ((global.crmStore.getEstado && global.crmStore.getEstado().leads) || []).forEach(function (l) {
      if (l.origem) seen[l.origem] = true;
    });
    Object.keys((r.opcoes && r.opcoes.modelos_por_origem) || {}).forEach(function (o) { seen[o] = true; });
    return Object.keys(seen).sort();
  }
  function templateOptions(selected, empty) {
    return '<option value="">' + E(empty) + '</option>' + templates.filter(function (t) { return t.ativo; }).map(function (t) {
      return '<option value="' + t.id + '"' + (t.id === selected ? ' selected' : '') + '>' + E(t.nome) + '</option>';
    }).join('');
  }
  function ruleDialog(r) {
    var meta = REGRAS[r.tipo] || { nome: r.tipo, prazo: 'depois' };
    var prazo = meta.prazo;
    var origens = r.tipo === 'primeiro_contato' ? leadOrigins(r) : [];
    var porOrigem = (r.opcoes && r.opcoes.modelos_por_origem) || {};
    C.showDialog(
      meta.nome,
      '<label>' + (origens.length ? 'Modelo padrão' : 'Modelo') + '<select name="template">' +
        templateOptions(r.template_id, 'Selecione') + '</select></label>' +
        (origens.length
          ? '<p class="wa-muted">Por origem do lead: a mensagem fala do jeito que ele chegou (página, indicação…). Sem escolha, vale o modelo padrão.</p>' +
            origens.map(function (o, i) {
              return '<label>' + E(o) + '<input type="hidden" name="origem_' + i + '" value="' + E(o) + '"><select name="modelo_' + i + '">' +
                templateOptions(porOrigem[o], 'Usar o modelo padrão') + '</select></label>';
            }).join('')
          : '') +
        (prazo === 'nenhum'
          ? '<input type="hidden" name="dias" value="0"><input type="hidden" name="horario" value="' + r.horario.slice(0, 5) + '">'
          : '<div class="wa-form-row"><label>' +
            (prazo === 'antes' ? 'Dias antes' : prazo === 'parado' ? 'Dias sem interação' : 'Dias depois (0 = mesmo dia)') +
            '<input name="dias" type="number" min="' + (prazo === 'parado' ? 7 : 0) + '" max="365" required value="' + r.dias +
            '"></label><label>Horário<input name="horario" type="time" required value="' + r.horario.slice(0, 5) + '"></label></div>') +
        (r.tipo === 'avaliacao'
          ? '<label class="wa-check"><input name="segundo" type="checkbox"' + (r.segundo_lembrete ? ' checked' : '') +
            '> Segundo lembrete no dia da avaliação</label><label>Horário do segundo lembrete<input name="segundo_horario" type="time" value="' +
            (r.segundo_horario || '09:00').slice(0, 5) + '"></label>'
          : '') +
        '<label class="wa-check"><input name="ativo" type="checkbox"' + (r.ativo ? ' checked' : '') +
        '> Ligada</label><label class="wa-check"><input name="cancelar" type="checkbox"> Ao desligar, cancelar as mensagens que ainda não saíram</label>',
      async function (f) {
        var mapa = {};
        origens.forEach(function (o, i) { if (f.get('modelo_' + i)) mapa[f.get('origem_' + i)] = f.get('modelo_' + i); });
        await call('salvar_regras', ruleBody(r, {
          template_id: f.get('template') || null,
          dias: Number(f.get('dias')),
          horario: f.get('horario'),
          segundo_lembrete: f.has('segundo'),
          segundo_horario: f.get('segundo_horario') || (r.segundo_horario || '09:00').slice(0, 5),
          ativo: f.has('ativo'),
          cancelar_pendentes: f.has('cancelar'),
          modelos_por_origem: r.tipo === 'primeiro_contato' ? mapa : undefined,
        }));
        await mount();
      },
    );
  }
  global.crmWhatsappConfig = { mount: mount };
})(window);
