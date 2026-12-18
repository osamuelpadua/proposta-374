
(function (global) {
  'use strict';

  var ETAPA_INICIAL_PADRAO = 'novo';

  var SB = null;              
  var estado = null;
  var ouvintes = [];
  var iniciado = false;
  var desligarRealtime = null;
  var usuarioAtual = { id: null, nome: 'Equipe' };

  function estadoVazio() {
    return {
      versao: 2,
      criadoEm: new Date().toISOString(),
      leads: [],
      etapas: null,        
      prefs: null          
    };
  }

  function emitir(evento, dado) {
    ouvintes.forEach(function (fn) {
      try { fn(evento, dado); } catch (e) { console.error('[crmStore] ouvinte falhou:', e); }
    });
  }

  function falhou(contexto, e, leadId) {
    console.error('[crmStore] ' + contexto + ':', e);
    emitir('erro', { contexto: contexto, mensagem: (e && e.message) || String(e) });
    if (leadId) {
      SB.recarregarLead(leadId).then(function (lead) {
        if (lead) substituirLead(lead);
        else removerLeadDaMemoria(leadId);
        emitir('lead:atualizado', lead);
      }).catch(function () {  });
    }
  }

  function novoId() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function agora() {
    return new Date().toISOString();
  }

  var LOTE_EXCLUSAO = 100;

  function emBlocos(lista, tamanho, tarefa) {
    var blocos = [];
    for (var i = 0; i < lista.length; i += tamanho) {
      blocos.push(lista.slice(i, i + tamanho));
    }
    return blocos.reduce(function (fila, bloco) {
      return fila.then(function () { return tarefa(bloco); });
    }, Promise.resolve());
  }

  function config() {
    return global.CRM_CONFIG || null;
  }

  function etapas() {
    if (estado && estado.etapas) return estado.etapas;
    var c = config();
    return c ? c.etapas : [];
  }

  var CHAVES_PREFS = ['clinica', 'unidade', 'waNumber', 'diasReativacao', 'produtos', 'telaInicial'];
  var padroes = null;

  var etapasFabrica = null;

  function copiar(v) {
    return Array.isArray(v) ? v.slice() : v;
  }

  function semValor(v) {
    return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
  }

  function guardarPadroes() {
    var c = config();
    if (!c || padroes) return;
    padroes = {};
    CHAVES_PREFS.forEach(function (k) { padroes[k] = copiar(c[k]); });
  }

  function aplicarPrefs() {
    var c = config();
    if (!c) return;
    guardarPadroes();
    var p = (estado && estado.prefs) || {};
    CHAVES_PREFS.forEach(function (k) {
      c[k] = semValor(p[k]) ? copiar(padroes[k]) : copiar(p[k]);
    });
  }

  function aplicarEtapas() {
    var c = config();
    if (!c) return;
    if (!etapasFabrica) etapasFabrica = JSON.parse(JSON.stringify(c.etapas || []));
    if (estado && estado.etapas && estado.etapas.length) c.etapas = estado.etapas;
  }

  function etapaPorId(id) {
    var lista = etapas();
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === id) return lista[i];
    }
    return null;
  }

  function indiceEtapa(id) {
    var lista = etapas();
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === id) return i;
    }
    return -1;
  }

  function etapaInicial() {
    var lista = etapas();
    return lista.length ? lista[0].id : ETAPA_INICIAL_PADRAO;
  }

  function normalizarWhatsapp(valor) {
    var digitos = String(valor || '').replace(/\D/g, '');
    if (!digitos) return '';
    
    if (digitos.length >= 12 && digitos.indexOf('55') === 0) return digitos;
    if (digitos.length === 10 || digitos.length === 11) return '55' + digitos;
    return digitos;
  }

  function registrarHistorico(lead, tipo, descricao, autor) {
    var entrada = {
      id: novoId(),
      tipo: tipo,
      descricao: descricao,
      data: agora(),
      autor: autor || usuarioAtual.nome
    };
    
    if (lead.historico) lead.historico.unshift(entrada);

    SB.registrarInteracao(lead.id, {
      tipo: tipo,
      descricao: descricao,
      autor: entrada.autor,
      autorId: usuarioAtual.id
    }).then(function (salva) {
      
      entrada.id = salva.id;
    }).catch(function (e) {
      falhou('registrando no histórico', e, lead.id);
    });

    return entrada;
  }

  function montarLead(dados) {
    var d = dados || {};
    var quando = d.dataEntrada || agora();
    return {
      id: d.id || novoId(),
      nome: d.nome || 'Sem nome',
      whatsapp: normalizarWhatsapp(d.whatsapp),
      email: d.email || '',
      origem: d.origem || 'WhatsApp direto',
      campanha: d.campanha || '—',
      paginaOrigem: d.paginaOrigem || 'Contato direto',
      produtoInteresse: d.produtoInteresse || '',
      respostasFormulario: d.respostasFormulario || {},
      etapa: d.etapa || etapaInicial(),
      dataEntrada: quando,
      ultimaInteracao: d.ultimaInteracao || quando,
      proximoFollowup: d.proximoFollowup || null,
      status: d.status || 'ativo',
      prioridade: d.prioridade || 'media',
      observacoes: d.observacoes || '',
      contextoConversa: d.contextoConversa || '',
      proximaAbordagem: d.proximaAbordagem || '',
      valorProposta: d.valorProposta || null,
      valorFechado: d.valorFechado || null,
      produtoVendido: d.produtoVendido || null,
      dataProposta: d.dataProposta || null,
      dataFechamento: d.dataFechamento || null,
      dataAgendamento: d.dataAgendamento || null,
      agendou: !!d.agendou,
      
      compareceu: d.compareceu === undefined ? null : d.compareceu,
      followupsRealizados: d.followupsRealizados || 0,
      tipoFollowup: d.tipoFollowup || 'mensagem',
      
      googleEventId: d.googleEventId || null,
      historico: d.historico || []
    };
  }

  function substituirLead(lead) {
    for (var i = 0; i < estado.leads.length; i++) {
      if (estado.leads[i].id === lead.id) {
        
        lead.historico = lead.historico || estado.leads[i].historico;
        estado.leads[i] = lead;
        return lead;
      }
    }
    estado.leads.unshift(lead);
    return lead;
  }

  function removerLeadDaMemoria(id) {
    estado.leads = estado.leads.filter(function (l) { return l.id !== id; });
  }

  function espelharNoGoogle(lead) {
    if (lead.teste) return;
    if (!SB || !SB.google) return;

    var cancelando = !lead.dataAgendamento;

    if (cancelando && !lead.googleEventId) return;

    var payload = cancelando
      ? { acao: 'cancelar', googleEventId: lead.googleEventId }
      : {
          acao: 'salvar',
          leadId: lead.id,
          googleEventId: lead.googleEventId || null,
          quando: lead.dataAgendamento,
          titulo: 'Avaliação · ' + lead.nome,
          descricao: descricaoDoEvento(lead),
          linkCrm: global.location ? global.location.origin + '/#agenda' : ''
        };

    SB.google(payload).then(function (r) {
      var novoIdEvento = cancelando ? null : (r && r.googleEventId) || null;
      if (novoIdEvento === lead.googleEventId) return;

      lead.googleEventId = novoIdEvento;
      salvarLead(lead, ['googleEventId']);
      emitir('lead:atualizado', lead);
    }).catch(function (e) {
      
      falhou('espelhando no Google Calendar', e);
    });
  }

  function descricaoDoEvento(lead) {
    var linhas = [];
    if (lead.produtoInteresse) linhas.push('Tratamento: ' + lead.produtoInteresse);
    if (lead.whatsapp) linhas.push('WhatsApp: ' + lead.whatsapp);
    var etapa = etapaPorId(lead.etapa);
    if (etapa) linhas.push('Etapa: ' + etapa.nome);
    linhas.push('');
    linhas.push('Registro demonstrativo da Clínica Movimento.');
    return linhas.join('\n');
  }

  function salvarLead(lead, campos) {
    var patch = {};
    campos.forEach(function (c) { patch[c] = lead[c]; });
    SB.atualizarLead(lead.id, patch).catch(function (e) {
      falhou('salvando o lead', e, lead.id);
    });
  }

  var CAMPOS_BASE = ['etapa', 'status', 'ultimaInteracao', 'proximoFollowup'];

  var crmStore = {

    init: async function (opcoes) {
      SB = global.crmDemoApi;
      if (!SB) throw new Error('crmDemoApi nao carregou.');

      var quem = (opcoes && opcoes.usuario) || null;
      if (quem) usuarioAtual = { id: quem.id || null, nome: quem.nome || 'Equipe', papel: quem.papel };

      var dados = await SB.carregarTudo();

      estado = estadoVazio();
      estado.leads = dados.leads;
      estado.etapas = dados.etapas && dados.etapas.length ? dados.etapas : null;
      estado.prefs = dados.prefs;

      aplicarEtapas();
      aplicarPrefs();

      iniciado = true;
      ligarRealtime();
      emitir('init', estado);
      return estado;
    },

    recarregar: async function () {
      if (!SB) return estado;
      var dados = await SB.carregarTudo();
      estado.leads = dados.leads;
      estado.etapas = dados.etapas && dados.etapas.length ? dados.etapas : null;
      estado.prefs = dados.prefs;
      aplicarEtapas();
      aplicarPrefs();
      emitir('recarregado', estado);
      return estado;
    },

    carregarHistorico: function (id, forcar) {
      var lead = crmStore.getLead(id);
      if (!lead) return Promise.resolve(null);
      if (lead.historico && !forcar) return Promise.resolve(lead.historico);

      return SB.carregarInteracoes(id).then(function (lista) {
        
        var atual = crmStore.getLead(id);
        if (!atual) return null;
        atual.historico = lista;
        emitir('lead:historico', atual);
        return lista;
      }).catch(function (e) {
        falhou('carregando o histórico', e);
        return null;
      });
    },

    garantir: function () {
      if (!estado) estado = estadoVazio();
      return estado;
    },

    encerrar: function () {
      if (desligarRealtime) { desligarRealtime(); desligarRealtime = null; }
      estado = null;
      iniciado = false;
    },

    subscribe: function (fn) {
      ouvintes.push(fn);
      return function () {
        ouvintes = ouvintes.filter(function (o) { return o !== fn; });
      };
    },

    getEstado: function () { return estado; },

    getEtapas: function () { return etapas(); },

    getEtapa: etapaPorId,

    indiceEtapa: indiceEtapa,

    getLeads: function () {
      crmStore.garantir();
      return estado.leads.filter(function (l) { return !l.teste && !l.exclusaoSolicitadaEm; });
    },

    getLead: function (id) {
      crmStore.garantir();
      for (var i = 0; i < estado.leads.length; i++) {
        if (estado.leads[i].id === id) return estado.leads[i];
      }
      return null;
    },

    getUsuario: function () { return usuarioAtual; },

    criarLead: function (dados) {
      crmStore.garantir();
      var lead = montarLead(dados);
      estado.leads.unshift(lead);
      emitir('lead:criado', lead);

      SB.criarLead(lead).then(function () {
        return SB.recarregarLead(lead.id);
      }).then(function (salvo) {
        if (salvo) { substituirLead(salvo); emitir('lead:atualizado', salvo); }
      }).catch(function (e) {
        removerLeadDaMemoria(lead.id);
        emitir('lead:excluido', lead.id);
        falhou('criando o lead', e);
      });

      return lead;
    },

    atualizarLead: function (id, patch, historico) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      var campos = Object.keys(patch || {});
      campos.forEach(function (k) { lead[k] = patch[k]; });
      if (historico) {
        registrarHistorico(lead, historico.tipo || 'edicao', historico.descricao, historico.autor);
        lead.ultimaInteracao = agora();
        campos.push('ultimaInteracao');
      }
      salvarLead(lead, campos);
      emitir('lead:atualizado', lead);
      return lead;
    },

    excluirLead: function (id) {
      return crmStore.excluirLeads([id]);
    },

    excluirLeads: async function (ids) {
      crmStore.garantir();

      var alvos = (ids || []).map(function (id) {
        return crmStore.getLead(id);
      }).filter(function (l) { return !!l; });
      if (!alvos.length) return 0;

      var listaIds = alvos.map(function (l) { return l.id; });
      try {
        await emBlocos(listaIds, LOTE_EXCLUSAO, function (bloco) { return SB.excluirLeads(bloco); });
      } catch (e) {
        await crmStore.recarregar();
        throw e;
      }
      alvos.forEach(function (lead) { removerLeadDaMemoria(lead.id); });
      emitir('leads:excluidos', listaIds);
      return alvos.length;
    },

    moverEtapa: function (id, etapaDestino, dados, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      var origem = etapaPorId(lead.etapa);
      var destino = etapaPorId(etapaDestino);
      if (!destino) return null;
      if (lead.etapa === etapaDestino) return lead;

      var idxOrigem = indiceEtapa(lead.etapa);
      var campos = CAMPOS_BASE.slice();

      Object.keys(dados || {}).forEach(function (k) {
        lead[k] = dados[k];
        campos.push(k);
      });

      lead.etapa = etapaDestino;
      lead.ultimaInteracao = agora();

      var idxDestino = indiceEtapa(etapaDestino);
      var idxFinal = etapas().length - 1;
      if (idxDestino === idxFinal) {
        lead.status = 'cliente';
        if (!lead.dataFechamento) { lead.dataFechamento = agora(); campos.push('dataFechamento'); }
      } else if (lead.status === 'cliente') {
        lead.status = 'ativo';
      }
      
      if (lead.status === 'sem_resposta' && idxDestino > idxOrigem) {
        lead.status = 'ativo';
      }
      
      if (dados && 'dataAgendamento' in dados) {
        lead.agendou = !!lead.dataAgendamento;
        campos.push('agendou');
      }

      registrarHistorico(lead, 'etapa',
        (idxDestino > idxOrigem ? 'Avançou de "' : 'Voltou de "') +
        (origem ? origem.nome : '—') + '" para "' + destino.nome + '"',
        autor);

      if (destino.slaFollowup) {
        var prox = new Date();
        prox.setDate(prox.getDate() + destino.slaFollowup);
        prox.setHours(9, 0, 0, 0);
        lead.proximoFollowup = prox.toISOString();
      }

      salvarLead(lead, campos);
      emitir('lead:movido', lead);
      return lead;
    },

    requisitosPendentes: function (lead, etapaDestino) {
      var destino = etapaPorId(etapaDestino);
      if (!destino || !destino.requisitos) return [];
      return destino.requisitos.filter(function (r) {
        if (!r.obrigatorio) return false;
        var v = lead[r.campo];
        return v === null || v === undefined || v === '';
      });
    },

    agendarAvaliacao: function (id, iso, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;

      var antes = lead.dataAgendamento;
      lead.dataAgendamento = iso || null;

      lead.agendou = !!iso;

      if (!iso) lead.compareceu = null;

      registrarHistorico(lead,
        iso ? 'agendamento' : 'agendamento-cancelado',
        iso
          ? (antes ? 'Avaliação remarcada para ' : 'Avaliação marcada para ') + global.crmUI.fmtDataHora(iso)
          : 'Avaliação cancelada',
        autor);

      lead.ultimaInteracao = agora();
      salvarLead(lead, ['dataAgendamento', 'agendou', 'compareceu', 'ultimaInteracao']);
      emitir('lead:atualizado', lead);

      espelharNoGoogle(lead);

      return lead;
    },

    esquecerEventosDoGoogle: function () {
      crmStore.garantir();
      var pendentes = estado.leads.filter(function (l) { return l.googleEventId; });
      if (!pendentes.length) return Promise.resolve(0);

      return Promise.all(pendentes.map(function (lead) {
        lead.googleEventId = null;
        return SB.atualizarLead(lead.id, { googleEventId: null });
      })).then(function () {
        pendentes.forEach(function (lead) { emitir('lead:atualizado', lead); });
        return pendentes.length;
      });
    },

    espelharAvaliacao: function (id) {
      var lead = crmStore.getLead(id);
      if (!lead || !lead.dataAgendamento) return null;
      espelharNoGoogle(lead);
      return lead;
    },

    registrarPresenca: function (id, valor, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      lead.compareceu = valor === null ? null : !!valor;

      var texto = valor === null ? 'Presença em aberto'
        : valor ? 'Compareceu à avaliação' : 'Não compareceu à avaliação';
      registrarHistorico(lead, 'presenca', texto, autor);

      lead.ultimaInteracao = agora();
      salvarLead(lead, ['compareceu', 'ultimaInteracao']);
      emitir('lead:atualizado', lead);
      return lead;
    },

    agendarFollowup: function (id, dadosFollowup, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      lead.proximoFollowup = dadosFollowup.data || null;
      lead.tipoFollowup = dadosFollowup.tipo || lead.tipoFollowup;
      if (dadosFollowup.proximaAbordagem !== undefined) {
        lead.proximaAbordagem = dadosFollowup.proximaAbordagem;
      }
      registrarHistorico(lead, 'followup-agendado',
        'Follow-up agendado' + (dadosFollowup.rotulo ? ' · ' + dadosFollowup.rotulo : ''), autor);
      salvarLead(lead, ['proximoFollowup', 'tipoFollowup', 'proximaAbordagem']);
      emitir('lead:followup', lead);
      return lead;
    },

    concluirFollowup: function (id, observacao, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      lead.followupsRealizados = (lead.followupsRealizados || 0) + 1;
      lead.ultimaInteracao = agora();
      lead.proximoFollowup = null;
      registrarHistorico(lead, 'followup-feito',
        observacao || 'Follow-up realizado', autor);
      salvarLead(lead, ['followupsRealizados', 'ultimaInteracao', 'proximoFollowup']);
      emitir('lead:followup', lead);
      return lead;
    },

    definirStatus: function (id, status, motivo, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      lead.status = status;
      lead.ultimaInteracao = agora();
      var nomes = { ativo: 'Ativo', sem_resposta: 'Sem resposta', perdido: 'Perdido', cliente: 'Cliente' };
      registrarHistorico(lead, 'status',
        'Status alterado para "' + (nomes[status] || status) + '"' + (motivo ? ' · ' + motivo : ''), autor);
      salvarLead(lead, ['status', 'ultimaInteracao']);
      emitir('lead:atualizado', lead);
      return lead;
    },

    registrarInteracao: function (id, descricao, autor) {
      var lead = crmStore.getLead(id);
      if (!lead) return null;
      lead.ultimaInteracao = agora();
      registrarHistorico(lead, 'interacao', descricao, autor);
      salvarLead(lead, ['ultimaInteracao']);
      emitir('lead:atualizado', lead);
      return lead;
    },

    salvarEtapas: function (novasEtapas) {
      crmStore.garantir();
      estado.etapas = novasEtapas;
      aplicarEtapas();
      emitir('config:etapas', novasEtapas);
      SB.salvarEtapas(novasEtapas).catch(function (e) {
        falhou('salvando as etapas', e);
      });
      return novasEtapas;
    },

    contarLeadsNaEtapa: function (id) {
      crmStore.garantir();
      return estado.leads.filter(function (l) { return l.etapa === id; }).length;
    },

    criarEtapa: function (dados) {
      crmStore.garantir();
      var lista = etapas().slice();
      var existentes = lista.map(function (e) { return e.id; });

      var base = String(dados.nome || 'etapa').toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'etapa';
      var id = base, n = 2;
      while (existentes.indexOf(id) !== -1) { id = base + '-' + n; n++; }

      var nova = {
        id: id,
        nome: dados.nome || 'Nova etapa',
        descricao: dados.descricao || '',
        cor: dados.cor || '#3f7d68',
        slaFollowup: dados.slaFollowup || 3,
        requisitos: dados.requisitos || []
      };
      lista.push(nova);
      crmStore.salvarEtapas(lista);
      return nova;
    },

    excluirEtapa: async function (id, destinoId) {
      crmStore.garantir();
      var lista = etapas();
      if (lista.length <= 2) throw new Error('O funil precisa de pelo menos duas etapas.');
      if (!lista.some(function (e) { return e.id === id; })) throw new Error('Etapa não encontrada.');

      var naEtapa = crmStore.contarLeadsNaEtapa(id);
      if (naEtapa > 0) {
        if (!destinoId || destinoId === id) throw new Error('Escolha para onde mover os leads.');
        await SB.moverLeadsDeEtapa(id, destinoId);
        estado.leads.forEach(function (l) { if (l.etapa === id) l.etapa = destinoId; });
      }

      await SB.excluirEtapa(id);

      estado.etapas = lista.filter(function (e) { return e.id !== id; });
      aplicarEtapas();
      emitir('config:etapas', estado.etapas);
      return { movidos: naEtapa };
    },

    restaurarEtapasPadrao: function () {
      crmStore.garantir();
      var padrao = JSON.parse(JSON.stringify(etapasFabrica || []));
      if (!padrao.length) return etapas();
      estado.etapas = padrao;
      aplicarEtapas();
      emitir('config:etapas', padrao);
      SB.salvarEtapas(padrao).catch(function (e) {
        falhou('restaurando as etapas', e);
      });
      return padrao;
    },

    getPrefs: function () {
      crmStore.garantir();
      return estado.prefs ? JSON.parse(JSON.stringify(estado.prefs)) : {};
    },

    salvarPrefs: function (patch) {
      crmStore.garantir();
      estado.prefs = estado.prefs || {};
      Object.keys(patch || {}).forEach(function (k) {
        if (semValor(patch[k])) delete estado.prefs[k];
        else estado.prefs[k] = patch[k];
      });
      aplicarPrefs();
      emitir('config:prefs', estado.prefs);
      SB.salvarPrefs(estado.prefs).catch(function (e) {
        falhou('salvando as preferências', e);
      });
      return estado.prefs;
    },

    exportarEstado: function () {
      crmStore.garantir();
      var copia = JSON.parse(JSON.stringify(estado));
      copia.leads = copia.leads.filter(function (l) { return !l.teste && !l.exclusaoSolicitadaEm; });
      return copia;
    },

    exportarEstadoCompleto: async function () {
      crmStore.garantir();
      var copia = JSON.parse(JSON.stringify(estado));
      copia.leads = copia.leads.filter(function (l) { return !l.teste; });
      var porLead = await SB.carregarTodasInteracoes();
      copia.leads.forEach(function (lead) {
        lead.historico = porLead[lead.id] || [];
      });
      return copia;
    },

    capturarDaLanding: function (payload) {
      try {
        var p = payload || {};
        var respostas = p.respostas || {};

        var prioridade = 'media';
        if (respostas.invest && respostas.invest.indexOf('Pronta pra investir') === 0) prioridade = 'alta';
        if (respostas.invest && respostas.invest.indexOf('APENAS') === 0) prioridade = 'baixa';

        return (global.crmDemoApi).capturarLead({
          nome: p.nome,
          whatsapp: normalizarWhatsapp(p.whatsapp),
          origem: p.origem || 'Tráfego pago · Meta',
          campanha: p.campanha || '—',
          paginaOrigem: p.paginaOrigem || 'LP Dor nas Costas',
          produtoInteresse: p.produtoInteresse || 'Tratamento de Dor Lombar',
          respostasFormulario: respostas,
          prioridade: prioridade,
          proximaAbordagem: 'Primeiro contato. Lead acabou de chegar pelo formulário.'
        }).catch(function (e) {
          console.warn('[crmStore] falha ao capturar o lead do formulario:', e);
          return null;
        });
      } catch (e) {
        console.warn('[crmStore] falha ao capturar o lead do formulario:', e);
        return Promise.resolve(null);
      }
    },

    normalizarWhatsapp: normalizarWhatsapp
  };

  function ligarRealtime() {
    if (desligarRealtime) desligarRealtime();
    desligarRealtime = SB.escutar(function (tabela, evento, dado) {
      if (!estado) return;

      if (tabela === 'leads') {
        if (evento === 'DELETE') {
          removerLeadDaMemoria(dado.id);
          emitir('lead:excluido', dado.id);
        } else {
          substituirLead(dado);
          emitir('lead:atualizado', dado);
        }
        return;
      }

      if (tabela === 'interacoes') {
        var lead = crmStore.getLead(dado.leadId);
        if (!lead) return;
        
        if (!lead.historico) return;
        var jaTem = lead.historico.some(function (h) { return h.id === dado.interacao.id; });
        if (jaTem) return;
        lead.historico.unshift(dado.interacao);
        emitir('lead:atualizado', lead);
      }
    });
  }

  global.crmStore = crmStore;

})(typeof window !== 'undefined' ? window : globalThis);
