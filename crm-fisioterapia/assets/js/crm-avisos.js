/* Sino de avisos: tudo o que pede atenção, num lugar só.

   Três grupos, do mais urgente para o menos:
   - Precisa de atenção: algo do sistema não está funcionando (WhatsApp
     desconectado, mensagem que não saiu, envio automático parado).
   - Os leads: follow-ups, agenda de hoje, horários sem registro,
     conversas não lidas.
   - Falta configurar: o que ainda não foi feito para o CRM render tudo.

   Nada aqui é gravado no banco: cada aviso é calculado a partir do que o
   CRM já sabe, então some sozinho quando a coisa é resolvida. O número do
   sino conta só o que a pessoa ainda não viu (guardado no navegador);
   um problema que continua deixa um ponto no sino. */
(function (global) {
  'use strict';

  var UI = global.crmUI, S = global.crmStore, L = global.crmLogic;
  var esc = UI.esc;

  /* As palavras deste CRM. */
  var T = {
    pessoa: 'paciente',
    pessoas: 'pacientes',
    secao: 'Seus pacientes',
    compromisso: 'avaliação sem registro',
    compromissos: 'avaliações sem registro',
    proposta: 'proposta esperando retorno',
    propostas: 'propostas esperando retorno',
    perguntaProposta: 'Pergunte o que acharam da proposta',
    lugar: 'da clínica',
    usoDoEndereco: 'Ele entra nas mensagens de confirmação da avaliação.',
    agenda: 'as avaliações'
  };

  var ctx = null;            /* { perfil, irPara } */
  var dados = {
    wa: null,                /* resposta da ação `estado` do WhatsApp */
    google: null,            /* estado da Agenda do Google (só admin) */
    falhas: 0,               /* mensagens que não saíram nos últimos 3 dias */
    naoLidas: 0
  };
  var vistos = {};           /* id do aviso -> ids (ou quantidade) já vistos */
  var painel = null, aberto = false, ligado = false;
  var timerRelogio = null, timerRede = null, redesenhar = null, ultimaTela = '';

  var MIN = 60000;
  var ENVIO_PARADO_MIN = 30;  /* o worker bate o ponto a cada 10 min */

  var ICONES = {
    alerta: 'M12 4l9 16H3L12 4zM12 10v4M12 17.5v.01',
    whatsapp: 'M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-3.9-1L4 20z',
    envio: 'M4 12l16-8-6 16-3-6-7-2z',
    relogio: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 2',
    agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    conversa: 'M4 4h16v12H9l-5 4V4zM8 8h8M8 12h5',
    silencio: 'M4 4h16v12H9l-5 4V4zM9 9l6 4M15 9l-6 4',
    loja: 'M3 10l1.5-5h15L21 10M4 10v10h16V10M9 20v-5h6v5M3 10h18',
    chave: 'M15 7a3 3 0 11-6 0 3 3 0 016 0zM12 10v11M12 15h3M12 18h2',
    ok: 'M5 12.5l4.5 4.5L19 7.5'
  };
  function icone(nome) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONES[nome] + '"/></svg>';
  }

  function eAdmin() { return !!(ctx && ctx.perfil && ctx.perfil.papel === 'admin'); }
  function meuId() { return ctx && ctx.perfil && ctx.perfil.id; }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function primeiro(nome) { return String(nome || '').trim().split(/\s+/)[0]; }

  /* "Maria, João e mais 2" */
  function nomes(leads) {
    var lista = leads.slice(0, 2).map(function (l) { return primeiro(l.nome); });
    var resto = leads.length - lista.length;
    if (resto > 0) return lista.join(', ') + ' e mais ' + resto;
    return lista.length === 2 ? lista[0] + ' e ' + lista[1] : lista[0] || '';
  }

  function conectado(c) {
    var e = String(c && c.estado || '').toLowerCase();
    return e === 'conectado' || e === 'connected';
  }
  /* O CRM usa um número só: a primeira conexão de produção não arquivada
     (onde há dono por número, a da equipe, sem dono). */
  function conexao() {
    var vivas = ((dados.wa && dados.wa.conexoes) || []).filter(function (c) {
      return !c.arquivada_em && c.ambiente === 'producao';
    });
    return vivas.find(function (c) { return !c.dono_id; }) || vivas[0] || null;
  }

  /* ---------- os avisos ----------
     Cada um: id, grupo, nivel ('alerta' | 'acao' | 'info'), icone, titulo,
     texto, visto (a lista de ids ou a quantidade: volta a contar como novo
     quando entra alguém, não quando a pessoa resolve um) e uma ação
     opcional { rotulo, fazer }. */
  function calcular() {
    var lista = [];
    var add = function (a) { lista.push(a); };

    /* ===== Precisa de atenção ===== */
    var conn = conexao();
    var conta = dados.wa && dados.wa.conta, meta = dados.wa && dados.wa.meta;
    /* Só o admin recebe o resumo da conta: para os outros fica null. */
    var contaPronta = (meta && meta.configurada) || (conta ? !!conta.configurada : null);

    if (dados.wa && !conn && !eAdmin()) {
      add({
        id: 'wa-conta', grupo: 'atencao', nivel: 'info', icone: 'chave',
        titulo: 'O WhatsApp ainda não foi conectado ao CRM',
        texto: 'Avise quem cuida do sistema. Até lá, as conversas não aparecem aqui.'
      });
    } else if (dados.wa && !conn && contaPronta === false) {
      add({
        id: 'wa-conta', grupo: 'atencao', nivel: 'alerta', icone: 'chave',
        titulo: 'O WhatsApp ainda não está configurado',
        texto: 'Configure e conecte o número para receber e responder as conversas pelo CRM.',
        acao: { rotulo: 'Configurar', fazer: function () { ir('config', '#waConfig'); } }
      });
    } else if (dados.wa && !conectado(conn)) {
      add({
        id: 'wa-conexao', grupo: 'atencao', nivel: 'alerta', icone: 'whatsapp',
        titulo: 'O WhatsApp está desconectado',
        texto: 'As mensagens não chegam ao CRM e nada é enviado até conectar de novo.' +
          (eAdmin() ? '' : ' Avise quem cuida do sistema.'),
        acao: eAdmin() ? { rotulo: 'Conectar', fazer: function () { ir('config', '#waConfig'); } } : null
      });
    }

    if (dados.falhas > 0) {
      add({
        id: 'falhas', grupo: 'atencao', nivel: 'alerta', icone: 'envio',
        visto: dados.falhas,
        titulo: plural(dados.falhas, 'mensagem não foi enviada', 'mensagens não foram enviadas'),
        texto: 'Nos últimos 3 dias. Abra a conversa para conferir e mandar de novo.',
        acao: { rotulo: 'Ver conversas', fazer: function () { ir('conversas'); } }
      });
    }

    /* Envio automático parado: número conectado, envios ligados e o
       worker sem bater o ponto há mais de meia hora. Sem provedor
       de verdade não há worker. */
    if (conn && conectado(conn) && conn.ativo && conn.envios_habilitados && conn.ultimo_worker && !global.crmDemoApi &&
        Date.now() - Date.parse(conn.ultimo_worker) > ENVIO_PARADO_MIN * MIN) {
      add({
        id: 'envio-parado', grupo: 'atencao', nivel: 'alerta', icone: 'relogio',
        titulo: 'As mensagens automáticas podem estar paradas',
        texto: 'O envio automático não dá sinal desde ' + UI.fmtDataHora(conn.ultimo_worker) +
          '. Lembretes e mensagens agendadas podem não estar saindo.' + (eAdmin() ? '' : ' Avise quem cuida do sistema.'),
        acao: eAdmin() ? { rotulo: 'Ver WhatsApp', fazer: function () { ir('config', '#waConfig'); } } : null
      });
    }

    /* ===== Os leads =====
       Onde cada lead tem responsável, a pessoa vê os dela e os que estão
       sem ninguém; o admin vê todos. */
    var id = meuId();
    var meus = S.getLeads().filter(function (l) {
      return eAdmin() || !l.responsavelId || l.responsavelId === id;
    });
    var ids = function (leads) { return leads.map(function (l) { return l.id; }); };

    if (dados.naoLidas > 0) {
      add({
        id: 'nao-lidas', grupo: 'clientes', nivel: 'acao', icone: 'conversa',
        visto: dados.naoLidas,
        titulo: plural(dados.naoLidas, 'conversa com mensagem não lida', 'conversas com mensagens não lidas'),
        texto: 'Responda pelo CRM para tudo ficar no histórico.',
        acao: { rotulo: 'Abrir Conversas', fazer: function () { ir('conversas'); } }
      });
    }

    var filas = {};
    L.filasFollowup(meus).forEach(function (f) { filas[f.id] = f.leads; });
    [
      ['atrasados', 'alerta', 'relogio', 'follow-up atrasado', 'follow-ups atrasados', 'Passou o dia combinado de chamar'],
      ['hoje', 'acao', 'relogio', 'follow-up para hoje', 'follow-ups para hoje', 'Chame hoje'],
      ['semResposta', 'acao', 'silencio', T.pessoa + ' parou de responder', T.pessoas + ' pararam de responder', 'Vale uma nova tentativa com'],
      ['proposta', 'acao', 'envio', T.proposta, T.propostas, T.perguntaProposta]
    ].forEach(function (d) {
      var leads = filas[d[0]] || [];
      if (!leads.length) return;
      add({
        id: 'fu-' + d[0], grupo: 'clientes', nivel: d[1], icone: d[2],
        visto: ids(leads),
        titulo: plural(leads.length, d[3], d[4]),
        texto: d[5] + ': ' + nomes(leads) + '.',
        acao: { rotulo: 'Ver follow-ups', fazer: function () { ir('followups'); } }
      });
    });

    var deHoje = meus.filter(function (l) { return L.situacaoAvaliacao(l) === 'hoje'; })
      .sort(function (a, b) { return Date.parse(a.dataAgendamento) - Date.parse(b.dataAgendamento); });
    if (deHoje.length) {
      add({
        id: 'agenda-hoje', grupo: 'clientes', nivel: 'acao', icone: 'agenda',
        visto: deHoje.map(function (l) { return l.id + '@' + l.dataAgendamento; }),
        titulo: plural(deHoje.length, 'compromisso hoje', 'compromissos hoje'),
        texto: deHoje.slice(0, 3).map(function (l) {
          return UI.fmtHora(l.dataAgendamento) + ' ' + primeiro(l.nome);
        }).join(' · ') + (deHoje.length > 3 ? ' e mais ' + (deHoje.length - 3) : ''),
        acao: { rotulo: 'Ver agenda', fazer: function () { ir('agenda'); } }
      });
    }

    var aConfirmar = meus.filter(function (l) { return L.situacaoAvaliacao(l) === 'aConfirmar'; });
    if (aConfirmar.length) {
      add({
        id: 'a-confirmar', grupo: 'clientes', nivel: 'acao', icone: 'agenda',
        visto: ids(aConfirmar),
        titulo: plural(aConfirmar.length, T.compromisso, T.compromissos),
        texto: 'Já passou o horário de ' + nomes(aConfirmar) + '. Marque se a pessoa compareceu ou faltou.',
        acao: { rotulo: 'Ver agenda', fazer: function () { ir('agenda'); } }
      });
    }

    /* ===== Falta configurar ===== */
    if (eAdmin()) {
      var endereco = (global.CRM_CONFIG || {}).endereco;
      if (typeof endereco === 'string' && !endereco.trim()) {
        add({
          id: 'cfg-endereco', grupo: 'config', nivel: 'info', icone: 'loja',
          titulo: 'Falta o endereço ' + T.lugar,
          texto: T.usoDoEndereco,
          acao: { rotulo: 'Preencher', fazer: function () { ir('config', '[data-secao="clinica"]'); } }
        });
      }

      var g = dados.google;
      if (g && !g.erro && !(g.temChave && g.calendarioId && g.ativo)) {
        add({
          id: 'cfg-google', grupo: 'config', nivel: 'info', icone: 'agenda',
          titulo: 'A Agenda do Google não está conectada',
          texto: g.temChave
            ? 'Conecte uma agenda para ver ' + T.agenda + ' também no Google Agenda.'
            : 'Falta a credencial do Google. Quem instalou o sistema faz isso uma vez.',
          acao: { rotulo: 'Ver', fazer: function () { ir('config', '[data-secao="google"]'); } }
        });
      }

    }

    return lista;
  }

  /* ---------- ações ---------- */
  function ir(tela, alvo) {
    fecharPainel();
    if (ctx.irPara) ctx.irPara(tela);
    if (!alvo) return;
    var tentativas = 0;
    (function procurar() {
      var el = document.querySelector(alvo);
      if (!el && tentativas++ < 12) { setTimeout(procurar, 150); return; }
      if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    })();
  }

  /* ---------- o que já foi visto ---------- */
  function chave() { return 'demo-fisio-crm-avisos-vistos-' + (meuId() || 'anonimo'); }
  function lerVistos() {
    try { vistos = JSON.parse(localStorage.getItem(chave()) || '{}') || {}; } catch (e) { vistos = {}; }
  }
  function marcarVistos(lista) {
    vistos = {};
    lista.forEach(function (a) { vistos[a.id] = a.visto || 1; });
    guardarVistos();
  }
  function guardarVistos() {
    try { localStorage.setItem(chave(), JSON.stringify(vistos)); } catch (e) { /* modo privado */ }
  }
  function novo(a) {
    var v = vistos[a.id];
    if (!v) return true;
    if (Array.isArray(a.visto)) {
      return !Array.isArray(v) || a.visto.some(function (x) { return v.indexOf(x) < 0; });
    }
    return (a.visto || 1) > v;
  }
  /* O que foi resolvido sai da lista do visto: se voltar, conta de novo. */
  function esquecerResolvidos(lista) {
    var mudou = false, atuais = {};
    lista.forEach(function (a) { atuais[a.id] = a; });
    Object.keys(vistos).forEach(function (id) {
      var a = atuais[id], v = vistos[id];
      if (Array.isArray(v)) {
        var fica = a && Array.isArray(a.visto) ? v.filter(function (x) { return a.visto.indexOf(x) >= 0; }) : [];
        if (fica.length === v.length) return;
        if (fica.length) vistos[id] = fica; else delete vistos[id];
        mudou = true;
      } else if (!a && dados.wa && /^(wa-|envio-)/.test(id)) {
        delete vistos[id];
        mudou = true;
      }
    });
    if (mudou) guardarVistos();
  }
  function baixarVisto(id, n) {
    if (!vistos[id] || vistos[id] <= n) return;
    if (n) vistos[id] = n; else delete vistos[id];
    guardarVistos();
  }

  /* ---------- sino ---------- */
  function atualizar() {
    var lista = calcular();
    esquecerResolvidos(lista);
    var botao = document.getElementById('btnAvisos');
    if (botao) {
      var novos = lista.filter(function (a) { return a.nivel !== 'info' && novo(a); }).length;
      var alerta = lista.some(function (a) { return a.nivel === 'alerta'; });
      var badge = botao.querySelector('.hd-avisos-num');
      badge.textContent = novos > 9 ? '9+' : String(novos);
      badge.hidden = !novos;
      botao.classList.toggle('tem-alerta', alerta && !novos);
      botao.setAttribute('aria-label', 'Avisos' + (novos ? ': ' + plural(novos, 'novo', 'novos') : '') +
        (alerta ? ', há algo precisando de atenção' : ''));
      botao.title = lista.length ? plural(lista.length, 'aviso', 'avisos') : 'Nenhum aviso';
    }
    if (aberto) desenharPainel(lista);
    return lista;
  }
  function agendarAtualizacao() {
    clearTimeout(redesenhar);
    redesenhar = setTimeout(atualizar, 250);
  }

  /* ---------- painel ---------- */
  var GRUPOS = [
    ['atencao', 'Precisa de atenção'],
    ['clientes', T.secao],
    ['config', 'Falta configurar']
  ];

  function desenharPainel(lista) {
    var corpo;
    if (!lista.length) {
      corpo = '<div class="av-vazio">' + icone('ok') +
        '<strong>Tudo em dia</strong><p>Nenhum aviso agora. Quando algo precisar de você, aparece aqui.</p></div>';
    } else {
      corpo = GRUPOS.map(function (g) {
        var itens = lista.filter(function (a) { return a.grupo === g[0]; });
        if (!itens.length) return '';
        return '<section class="av-grupo">' +
          '<h3 class="av-grupo-tit">' + g[1] + '</h3>' +
          '<ul class="av-lista">' + itens.map(function (a) {
            return '<li class="av-item av-' + a.nivel + (novo(a) && a.nivel !== 'info' ? ' av-novo' : '') + '">' +
              '<span class="av-ico">' + icone(a.icone) + '</span>' +
              '<div class="av-textos">' +
                '<strong>' + esc(a.titulo) + '</strong>' +
                (a.texto ? '<p>' + esc(a.texto) + '</p>' : '') +
                (a.acao ? '<button type="button" class="btn-linha av-botao" data-aviso="' + esc(a.id) + '">' +
                  esc(a.acao.rotulo) + '</button>' : '') +
              '</div>' +
            '</li>';
          }).join('') + '</ul></section>';
      }).join('');
    }
    painel.innerHTML =
      '<header class="av-topo">' +
        '<h2 id="avTitulo">Avisos</h2>' +
        '<button type="button" class="ico av-fechar" data-av-fechar aria-label="Fechar avisos">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
          '<path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '</header>' +
      '<div class="av-corpo">' + corpo + '</div>';
    painel._lista = lista;
  }

  function abrirPainel() {
    if (!painel) {
      painel = document.createElement('div');
      painel.className = 'av-painel';
      painel.id = 'avPainel';
      painel.setAttribute('role', 'dialog');
      painel.setAttribute('aria-labelledby', 'avTitulo');
      painel.addEventListener('click', function (e) {
        if (e.target.closest('[data-av-fechar]')) { fecharPainel(); return; }
        var b = e.target.closest('[data-aviso]');
        if (!b) return;
        var a = (painel._lista || []).find(function (x) { return x.id === b.dataset.aviso; });
        if (a && a.acao) a.acao.fazer();
      });
      document.body.appendChild(painel);
    }
    aberto = true;
    var lista = calcular();
    desenharPainel(lista);
    painel.hidden = false;
    var botao = document.getElementById('btnAvisos');
    if (botao) botao.setAttribute('aria-expanded', 'true');
    /* Abrir é ver: o número zera, o destaque de "novo" fica até fechar. */
    marcarVistos(lista);
    atualizarSinoSemPainel();
    var foco = painel.querySelector('.av-botao') || painel.querySelector('.av-fechar');
    if (foco) foco.focus({ preventScroll: true });
    atualizarRede();
  }
  function atualizarSinoSemPainel() {
    var a = aberto; aberto = false; atualizar(); aberto = a;
  }
  function fecharPainel() {
    if (!painel || !aberto) return;
    aberto = false;
    painel.hidden = true;
    var botao = document.getElementById('btnAvisos');
    if (botao) { botao.setAttribute('aria-expanded', 'false'); }
  }

  /* ---------- dados que vêm da rede ---------- */
  function atualizarRede() {
    var W = S.whatsapp || {}, SB = global.crmSupabase || global.crmDemoApi;
    var tarefas = [];
    if (W.acao) {
      tarefas.push(W.acao('estado').then(function (info) { dados.wa = info || null; })
        .catch(function () { /* sem rede: fica o último */ }));
    }
    if (W.falhasDeEnvio) {
      var desde = new Date(Date.now() - 3 * 24 * 60 * MIN).toISOString();
      tarefas.push(W.falhasDeEnvio(desde).then(function (n) { dados.falhas = n || 0; baixarVisto('falhas', dados.falhas); })
        .catch(function () { /* idem */ }));
    }
    /* A agenda do Google muda raramente: uma consulta por sessão basta. */
    if (eAdmin() && !dados.google && SB && SB.google) {
      tarefas.push(SB.google({ acao: 'estado' }).then(function (r) { dados.google = r || null; })
        .catch(function (e) { dados.google = { erro: e && e.message }; }));
    }
    return Promise.all(tarefas).then(atualizar);
  }

  /* ---------- ligação com o app ---------- */
  function ligarEventos() {
    if (ligado) return;
    ligado = true;
    document.addEventListener('click', function (e) {
      if (e.target.closest('#btnAvisos')) {
        if (aberto) fecharPainel(); else abrirPainel();
        return;
      }
      /* Clique fora fecha. */
      if (aberto && painel && !painel.contains(e.target)) fecharPainel();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && aberto) {
        fecharPainel();
        var b = document.getElementById('btnAvisos');
        if (b) b.focus();
      }
    });
    document.addEventListener('crm:nao-lidas', function (e) {
      /* null = ainda não contou */
      if (e.detail === null || e.detail === undefined) return;
      dados.naoLidas = Number(e.detail) || 0;
      baixarVisto('nao-lidas', dados.naoLidas);
      agendarAtualizacao();
    });
    /* Saiu das Configurações: pode ter conectado o WhatsApp ou a agenda. */
    global.addEventListener('hashchange', function () {
      var tela = (global.location.hash || '').split('?')[0];
      if (ultimaTela === '#config' && tela !== ultimaTela) { dados.google = null; atualizarRede(); }
      ultimaTela = tela;
      agendarAtualizacao();
    });
    if (S.subscribe) S.subscribe(agendarAtualizacao);
  }

  function iniciar(opcoes) {
    ctx = opcoes || {};
    ultimaTela = (global.location.hash || '').split('?')[0];
    lerVistos();
    ligarEventos();
    atualizar();
    atualizarRede();
    /* O tempo muda os avisos sozinho (o follow-up de hoje vira atrasado). */
    clearInterval(timerRelogio);
    timerRelogio = setInterval(atualizar, MIN);
    clearInterval(timerRede);
    timerRede = setInterval(atualizarRede, 5 * MIN);
  }

  function parar() {
    clearInterval(timerRelogio);
    clearInterval(timerRede);
    fecharPainel();
  }

  global.crmAvisos = { iniciar: iniciar, parar: parar, abrir: abrirPainel, avisos: calcular };
})(typeof window !== 'undefined' ? window : globalThis);
