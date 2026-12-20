
(function (global) {
  'use strict';
  var W = global.crmStore.whatsapp;
  var unsubscribe = null, region = null, timer = null, current = null;
  var seen = new Set(), active = false, generation = 0;
  var unreadConversations = null, countTimer = null, countPoll = null;
  var countBusy = false, countAgain = false;

  function renderCount() {
    var badge = document.querySelector('[data-badge="conversas"]');
    if (!badge) return;
    var label = unreadConversations === 1 ? '1 conversa com mensagens não lidas' :
      (unreadConversations || 0) + ' conversas com mensagens não lidas';
    badge.textContent = unreadConversations === null ? '' : String(unreadConversations);
    badge.hidden = !unreadConversations;
    badge.setAttribute('aria-label', label);
    badge.title = label;
    document.dispatchEvent(new CustomEvent('crm:nao-lidas', { detail: unreadConversations }));
  }

  async function refreshCount() {
    clearTimeout(countTimer);
    countTimer = null;
    if (!active) return;
    if (countBusy) { countAgain = true; return; }
    countBusy = true;
    var version = generation;
    try {
      var total = await W.contarNaoLidas();
      if (active && version === generation && Number.isInteger(total) && total >= 0) {
        unreadConversations = total;
        renderCount();
      }
    } catch (e) {  }
    finally {
      if (version === generation) {
        countBusy = false;
        if (countAgain) { countAgain = false; scheduleCount(); }
      }
    }
  }

  function scheduleCount() {
    if (active && !countTimer) countTimer = setTimeout(refreshCount, 220);
  }

  function refreshVisibleCount() {
    if (document.visibilityState === 'visible') scheduleCount();
  }

  function dismiss() {
    clearTimeout(timer);
    current = null;
    if (region) region.replaceChildren();
  }

  function scheduleDismiss() {
    clearTimeout(timer);
    if (!current || region.matches(':hover') || region.contains(document.activeElement)) return;
    timer = setTimeout(dismiss, 7000);
  }

  function preview(message) {
    var text = String(message.texto || '').replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, 160) : ({
      audio: 'Mensagem de voz', image: 'Foto', video: 'Vídeo',
      document: 'Documento', sticker: 'Figurinha', location: 'Localização',
      contact: 'Contato compartilhado',
    })[message.tipo] || 'Nova mensagem';
  }

  function reading(id) {
    return global.crmConversas && global.crmConversas.isReading(id);
  }

  function receive(payload) {
    var message = payload && payload.new;
    if (!active || !payload || payload.eventType !== 'INSERT' ||
      payload.table !== 'whatsapp_mensagens' || !message || !message.id ||
      !message.conversa_id || message.direcao !== 'entrada' ||
      message.origem === 'importada' || message.lida_em || seen.has(message.id)) return;
    seen.add(message.id);
    if (seen.size > 500) seen.delete(seen.values().next().value);
    if (reading(message.conversa_id)) return;

    // Uma única prévia: mensagens em sequência atualizam o mesmo aviso.
    current = message;
    var card = document.createElement('div');
    card.className = 'wa-notification';
    card.innerHTML = '<span class="wa-notification-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12H9l-5 4V4zM8 8h8M8 12h5"/></svg></span>' +
      '<button type="button" class="wa-notification-open"><span class="wa-notification-label">Nova mensagem</span><strong></strong><span class="wa-notification-preview"></span><span class="wa-notification-action">Abrir conversa <span aria-hidden="true">→</span></span></button>' +
      '<button type="button" class="wa-notification-close" aria-label="Dispensar notificação"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button>';
    var title = card.querySelector('strong');
    title.textContent = message.autor_nome || 'Contato';
    card.querySelector('.wa-notification-preview').textContent = preview(message);
    card.querySelector('.wa-notification-open').addEventListener('click', function () {
      dismiss();
      document.dispatchEvent(new CustomEvent('crm:abrir-conversa', {
        detail: { id: message.conversa_id, conexao: message.conexao_id },
      }));
    });
    card.querySelector('.wa-notification-close').addEventListener('click', dismiss);
    // Preserva o foco no mesmo controle se uma segunda mensagem chegar.
    var focused = region.contains(document.activeElement) && document.activeElement.className;
    region.replaceChildren(card);
    if (focused) card.querySelector('.' + focused).focus({ preventScroll: true });
    scheduleDismiss();

    var version = generation;
    W.conversa(message.conversa_id).then(function (conversation) {
      if (!active || version !== generation || current !== message) return;
      title.textContent = conversation.lead && conversation.lead.nome ||
        conversation.nome_contato || conversation.telefone || message.autor_nome || 'Contato';
    }).catch(function () {  });
  }

  function start() {
    if (active) { renderCount(); return; }
    if (!region) {
      region = document.createElement('div');
      region.className = 'wa-notifications';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-atomic', 'true');
      document.body.appendChild(region);
      region.addEventListener('mouseenter', function () { clearTimeout(timer); });
      region.addEventListener('mouseleave', scheduleDismiss);
      region.addEventListener('focusin', function () { clearTimeout(timer); });
      region.addEventListener('focusout', function () { setTimeout(scheduleDismiss, 0); });
    }
    active = true;
    var version = ++generation;
    unsubscribe = W.escutarMensagens(function (payload) {
      if (!active || version !== generation) return;
      if (payload && (payload.table === 'whatsapp_conversas' || payload.table === 'whatsapp_conexoes')) scheduleCount();
      receive(payload);
    }, function (status) {
      if (active && version === generation && status === 'SUBSCRIBED') scheduleCount();
    });
    refreshCount();
    countPoll = setInterval(refreshVisibleCount, 30000);
    document.addEventListener('visibilitychange', refreshVisibleCount);
    document.addEventListener('crm:conversas-lidas', refreshCount);
    global.addEventListener('focus', refreshVisibleCount);
  }

  function stop() {
    active = false;
    generation++;
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    clearTimeout(countTimer);
    clearInterval(countPoll);
    countTimer = null;
    countPoll = null;
    countBusy = false;
    countAgain = false;
    unreadConversations = null;
    renderCount();
    document.removeEventListener('visibilitychange', refreshVisibleCount);
    document.removeEventListener('crm:conversas-lidas', refreshCount);
    global.removeEventListener('focus', refreshVisibleCount);
    seen.clear();
    dismiss();
  }

  global.crmNotificacoes = { start: start, stop: stop };
  global.addEventListener('pagehide', stop);
})(window);
