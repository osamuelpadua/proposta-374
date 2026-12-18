
(function (global) {
  'use strict';

  var UI = global.crmUI;

  var PERIODO_PERSONALIZADO = 'personalizado';

  var PERIODOS = [
    { id: 'tudo', nome: 'Todo o período' },
    { id: 'hoje', nome: 'Hoje' },
    { id: '7d', nome: 'Últimos 7 dias' },
    { id: '30d', nome: 'Últimos 30 dias' },
    { id: 'mes', nome: 'Este mês' },
    { id: 'mesPassado', nome: 'Mês passado' },
    { id: PERIODO_PERSONALIZADO, nome: 'Escolher datas…' }
  ];

  function intervaloPeriodo(filtros) {
    var f = typeof filtros === 'string' ? { periodo: filtros } : (filtros || {});
    var hoje = UI.inicioDoDia(new Date());
    var fim = new Date(hoje); fim.setHours(23, 59, 59, 999);
    var inicio;

    switch (f.periodo) {
      case 'hoje':
        return { inicio: hoje, fim: fim };
      case '7d':
        inicio = new Date(hoje); inicio.setDate(inicio.getDate() - 6);
        return { inicio: inicio, fim: fim };
      case '30d':
        inicio = new Date(hoje); inicio.setDate(inicio.getDate() - 29);
        return { inicio: inicio, fim: fim };
      case 'mes':
        inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
        return { inicio: inicio, fim: fim };
      case 'mesPassado':
        inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        return {
          inicio: inicio,
          fim: new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59, 999)
        };

      case PERIODO_PERSONALIZADO: {
        if (!f.de && !f.ate) return null;
        var de = f.de ? new Date(f.de + 'T00:00:00') : null;
        var ate = f.ate ? new Date(f.ate + 'T23:59:59.999') : null;
        if (de && isNaN(de.getTime())) de = null;
        if (ate && isNaN(ate.getTime())) ate = null;
        if (!de && !ate) return null;
        
        if (de && ate && de > ate) { var t = de; de = ate; ate = t; }
        return {
          inicio: de || new Date(-8640000000000000),
          fim: ate || new Date(8640000000000000)
        };
      }

      default:
        return null;
    }
  }

  function dentroDoPeriodo(valor, filtros) {
    var faixa = intervaloPeriodo(filtros);
    if (!faixa) return true;
    var d = UI.paraData(valor);
    if (!d) return false;
    return d >= faixa.inicio && d <= faixa.fim;
  }

  function etapaFinalId() {
    var lista = global.crmStore.getEtapas();
    return lista.length ? lista[lista.length - 1].id : null;
  }

  function fechou(lead) {
    return lead.status === 'cliente' || lead.etapa === etapaFinalId();
  }

  function diasParado(lead) {
    return UI.diasEntre(lead.ultimaInteracao);
  }

  function followupPendente(lead) {
    if (lead.status === 'perdido') return false;
    if (!lead.proximoFollowup) return false;
    return UI.diasEntre(lead.proximoFollowup) >= 0;
  }

  function followupAtrasado(lead) {
    if (lead.status === 'perdido') return false;
    if (!lead.proximoFollowup) return false;
    return UI.diasEntre(lead.proximoFollowup) > 0;
  }

  function followupHoje(lead) {
    if (lead.status === 'perdido') return false;
    if (!lead.proximoFollowup) return false;
    return UI.diasEntre(lead.proximoFollowup) === 0;
  }

  function estagnado(lead) {
    if (lead.status === 'perdido' || lead.status === 'cliente') return false;
    var etapa = global.crmStore.getEtapa(lead.etapa);
    if (!etapa || !etapa.slaFollowup) return false;
    var parado = diasParado(lead);
    return parado !== null && parado > etapa.slaFollowup;
  }

  var FILTROS_VAZIOS = {
    periodo: 'tudo',
    de: '',
    ate: '',
    etapa: '',
    status: '',
    produto: '',
    busca: ''
  };

  function filtrosVazios() {
    return JSON.parse(JSON.stringify(FILTROS_VAZIOS));
  }

  function temFiltroAtivo(f) {
    var base = filtrosVazios();
    return Object.keys(base).some(function (k) { return f[k] !== base[k]; });
  }

  function casaFiltrosBasicos(lead, f) {
    var filtros = f || filtrosVazios();
    if (filtros.etapa && lead.etapa !== filtros.etapa) return false;
    if (filtros.status && lead.status !== filtros.status) return false;
    if (filtros.produto && lead.produtoInteresse !== filtros.produto) return false;

    var busca = String(filtros.busca || '').trim().toLowerCase();
    if (busca) {
      var alvo = (lead.nome + ' ' + lead.whatsapp + ' ' + lead.email + ' ' +
                  lead.produtoInteresse + ' ' + lead.origem).toLowerCase();
      if (alvo.indexOf(busca) === -1) return false;
    }
    return true;
  }

  function filtrar(leads, f) {
    var filtros = f || filtrosVazios();
    return leads.filter(function (l) {
      if (!dentroDoPeriodo(l.dataEntrada, filtros)) return false;
      return casaFiltrosBasicos(l, filtros);
    });
  }

  function situacaoAvaliacao(lead) {
    if (!lead || !lead.dataAgendamento) return 'sem';

    var quando = UI.paraData(lead.dataAgendamento);
    if (!quando) return 'sem';

    if (lead.compareceu === true) return 'compareceu';

    var passou = quando.getTime() < Date.now();
    if (!passou) return UI.mesmoDia(quando, new Date()) ? 'hoje' : 'futura';

    if (lead.compareceu === false) return 'faltou';

    return 'aConfirmar';
  }

  function avaliacoesNoIntervalo(leads, inicio, fim, filtros, situacao) {
    var de = inicio ? UI.inicioDoDia(inicio).getTime() : -Infinity;
    var ate = fim ? UI.inicioDoDia(fim).getTime() + 86400000 - 1 : Infinity;

    return leads.reduce(function (acc, l) {
      if (!l.dataAgendamento) return acc;
      var quando = UI.paraData(l.dataAgendamento);
      if (!quando) return acc;

      var t = quando.getTime();
      if (t < de || t > ate) return acc;
      if (!casaFiltrosBasicos(l, filtros)) return acc;

      if (situacao && situacao !== 'todos') {
        var sit = situacaoAvaliacao(l);
        if (situacao === 'futuras') {
          if (sit !== 'futura' && sit !== 'hoje') return acc;
        } else if (sit !== situacao) return acc;
      }

      acc.push({ lead: l, quando: quando });
      return acc;
    }, []).sort(function (a, b) { return a.quando - b.quando; });
  }

  function avaliacoesDoDia(leads, data, filtros, situacao) {
    return avaliacoesNoIntervalo(leads, data, data, filtros, situacao);
  }

  function contarAvaliacoesHoje(leads) {
    var hoje = new Date();
    return avaliacoesNoIntervalo(leads, hoje, hoje, null, null).length;
  }

  function contarAvaliacoesAConfirmar(leads) {
    return leads.filter(function (l) {
      return situacaoAvaliacao(l) === 'aConfirmar';
    }).length;
  }

  var FILAS = [
    {
      
      id: 'semResposta',
      nome: 'Sem resposta',
      descricao: 'Pararam de responder no meio da conversa.',
      urgencia: 'alta',
      teste: function (l) { return l.status === 'sem_resposta'; },
      motivo: function (l) {
        return 'Sem responder há ' + diasParado(l) + ' dias';
      }
    },
    {
      id: 'atrasados',
      nome: 'Atrasados',
      descricao: 'Deveriam ter recebido contato e não receberam.',
      urgencia: 'alta',
      teste: followupAtrasado,
      motivo: function (l) {
        return 'Follow-up venceu ' + UI.relativo(l.proximoFollowup);
      }
    },
    {
      id: 'hoje',
      nome: 'Para hoje',
      descricao: 'O follow-up vence hoje.',
      urgencia: 'alta',
      teste: followupHoje,
      motivo: function () { return 'Follow-up programado para hoje'; }
    },
    {
      id: 'proposta',
      nome: 'Proposta enviada',
      descricao: 'Receberam o orçamento e ainda não decidiram.',
      urgencia: 'alta',
      teste: function (l) {
        return l.etapa === 'proposta' && !fechou(l) && l.status !== 'perdido';
      },
      motivo: function (l) {
        return 'Proposta de ' + UI.moeda(l.valorProposta) + ' enviada ' +
          UI.relativo(l.dataProposta || l.ultimaInteracao);
      }
    },
    {
      id: 'estagnados',
      nome: 'Parados sem follow-up',
      descricao: 'Passaram do tempo recomendado da etapa e ninguém marcou retorno.',
      urgencia: 'media',
      teste: function (l) { return estagnado(l) && !l.proximoFollowup; },
      motivo: function (l) {
        var etapa = global.crmStore.getEtapa(l.etapa);
        return 'Parado há ' + diasParado(l) + ' dias em "' + (etapa ? etapa.nome : '—') + '"';
      }
    },
    {
      id: 'posVenda',
      nome: 'Pós-venda',
      descricao: 'Já compraram e estão na janela de acompanhamento.',
      urgencia: 'baixa',
      teste: function (l) {
        var dias = diasParado(l);
        return l.status === 'cliente' && dias !== null &&
          dias <= (global.CRM_CONFIG.diasReativacao || 45);
      },
      motivo: function (l) {
        return 'Fechou ' + UI.relativo(l.dataFechamento) + ' · oportunidade de novo pacote';
      }
    },
    {
      id: 'reativacao',
      nome: 'Reativação',
      descricao: 'Clientes e leads antigos que podem voltar com uma nova oferta.',
      urgencia: 'baixa',
      teste: function (l) {
        var dias = diasParado(l);
        if (dias === null) return false;
        var corte = global.CRM_CONFIG.diasReativacao || 45;
        return (l.status === 'cliente' && dias > corte) ||
               (l.status === 'perdido' && dias > corte);
      },
      motivo: function (l) {
        return 'Sem contato há ' + diasParado(l) + ' dias';
      }
    }
  ];

  function filasFollowup(leads) {
    var usados = {};
    return FILAS.map(function (fila) {
      var itens = leads.filter(function (l) {
        if (usados[l.id]) return false;
        if (!fila.teste(l)) return false;
        usados[l.id] = true;
        return true;
      }).sort(function (a, b) {
        
        return (diasParado(b) || 0) - (diasParado(a) || 0);
      });

      return {
        id: fila.id,
        nome: fila.nome,
        descricao: fila.descricao,
        urgencia: fila.urgencia,
        motivo: fila.motivo,
        leads: itens
      };
    });
  }

  function contarUrgentes(leads) {
    return filasFollowup(leads)
      .filter(function (f) { return f.urgencia === 'alta'; })
      .reduce(function (s, f) { return s + f.leads.length; }, 0);
  }

  function agrupar(leads, chave) {
    var mapa = {};
    leads.forEach(function (l) {
      var k = chave(l) || '—';
      mapa[k] = (mapa[k] || 0) + 1;
    });
    return mapa;
  }

  function resumo(leads) {
    var emAndamento = 0, clientes = 0, perdidos = 0, semResposta = 0;
    var valorFechado = 0, valorProposta = 0, novosHoje = 0;
    var atrasados = 0, paraHoje = 0, semFollowup = 0;

    leads.forEach(function (l) {
      if (l.status === 'cliente') {
        clientes++;
        valorFechado += Number(l.valorFechado) || 0;
      } else if (l.status === 'perdido') {
        perdidos++;
      } else {
        emAndamento++;
        if (l.status === 'sem_resposta') semResposta++;
        
        if (!l.proximoFollowup) semFollowup++;
        valorProposta += Number(l.valorProposta) || 0;
      }
      if (followupAtrasado(l)) atrasados++;
      else if (followupHoje(l)) paraHoje++;
      if (UI.diasEntre(l.dataEntrada) === 0) novosHoje++;
    });

    var decididos = clientes + perdidos;

    return {
      total: leads.length,
      emAndamento: emAndamento,
      semResposta: semResposta,
      clientes: clientes,
      perdidos: perdidos,
      novosHoje: novosHoje,
      atrasados: atrasados,
      paraHoje: paraHoje,
      semFollowup: semFollowup,
      urgentes: contarUrgentes(leads),
      valorFechado: valorFechado,
      valorProposta: valorProposta,
      ticketMedio: clientes ? Math.round(valorFechado / clientes) : 0,
      decididos: decididos,
      
      conversao: decididos ? Math.round((clientes / decididos) * 100) : 0,
      porEtapa: agrupar(leads, function (l) { return l.etapa; }),
      porOrigem: agrupar(leads, function (l) { return l.origem; })
    };
  }

  function paraCSV(leads) {
    var colunas = [
      ['Nome', function (l) { return l.nome; }],
      ['WhatsApp', function (l) { return l.whatsapp; }],
      ['E-mail', function (l) { return l.email; }],
      ['Origem', function (l) { return l.origem; }],
      ['Campanha', function (l) { return l.campanha; }],
      ['Tratamento de interesse', function (l) { return l.produtoInteresse; }],
      ['Etapa', function (l) {
        var e = global.crmStore.getEtapa(l.etapa);
        return e ? e.nome : l.etapa;
      }],
      ['Status', function (l) { return l.status; }],
      ['Entrada', function (l) { return UI.fmtDataCompleta(l.dataEntrada); }],
      ['Última interação', function (l) { return UI.fmtDataCompleta(l.ultimaInteracao); }],
      ['Dias parado', function (l) { return diasParado(l); }],
      ['Próximo follow-up', function (l) { return l.proximoFollowup ? UI.fmtDataCompleta(l.proximoFollowup) : ''; }],
      ['Valor proposta', function (l) { return l.valorProposta || ''; }],
      ['Valor fechado', function (l) { return l.valorFechado || ''; }]
    ];

    function campo(v) {
      var s = v === null || v === undefined ? '' : String(v);
      return '"' + s.replace(/"/g, '""') + '"';
    }

    var linhas = [colunas.map(function (c) { return campo(c[0]); }).join(';')];
    leads.forEach(function (l) {
      linhas.push(colunas.map(function (c) { return campo(c[1](l)); }).join(';'));
    });
    
    return '﻿' + linhas.join('\r\n');
  }

  global.crmLogic = {
    PERIODOS: PERIODOS,
    filtrosVazios: filtrosVazios,
    temFiltroAtivo: temFiltroAtivo,
    filtrar: filtrar,
    casaFiltrosBasicos: casaFiltrosBasicos,

    situacaoAvaliacao: situacaoAvaliacao,
    avaliacoesNoIntervalo: avaliacoesNoIntervalo,
    avaliacoesDoDia: avaliacoesDoDia,
    contarAvaliacoesHoje: contarAvaliacoesHoje,
    contarAvaliacoesAConfirmar: contarAvaliacoesAConfirmar,

    filasFollowup: filasFollowup,
    contarUrgentes: contarUrgentes,
    resumo: resumo,
    paraCSV: paraCSV,
    fechou: fechou,
    diasParado: diasParado,
    followupPendente: followupPendente,
    followupAtrasado: followupAtrasado,
    followupHoje: followupHoje,
    estagnado: estagnado,
    etapaFinalId: etapaFinalId
  };

})(typeof window !== 'undefined' ? window : globalThis);
