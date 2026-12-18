
(function (global) {
  'use strict';

  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  
  var DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var DIA_MS = 86400000;

  function esc(valor) {
    if (valor === null || valor === undefined) return '';
    return String(valor)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function paraData(valor) {
    if (!valor) return null;
    var d = valor instanceof Date ? valor : new Date(valor);
    return isNaN(d.getTime()) ? null : d;
  }

  function inicioDoDia(d) {
    var x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function fmtData(valor) {
    var d = paraData(valor);
    if (!d) return '—';
    return d.getDate() + ' ' + MESES[d.getMonth()];
  }

  function fmtDataCompleta(valor) {
    var d = paraData(valor);
    if (!d) return '—';
    return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear();
  }

  function fmtDataHora(valor) {
    var d = paraData(valor);
    if (!d) return '—';
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return fmtData(d) + ' · ' + hh + ':' + mm;
  }

  function fmtDataInput(valor) {
    var d = paraData(valor);
    if (!d) return '';
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function diasEntre(a, b) {
    var da = paraData(a), db = paraData(b || new Date());
    if (!da || !db) return null;
    return Math.round((inicioDoDia(db) - inicioDoDia(da)) / DIA_MS);
  }

  function relativo(valor) {
    var dias = diasEntre(valor);
    if (dias === null) return '—';
    if (dias === 0) return 'hoje';
    if (dias === 1) return 'ontem';
    if (dias === -1) return 'amanhã';
    if (dias > 1) return 'há ' + dias + ' dias';
    return 'em ' + Math.abs(dias) + ' dias';
  }

  function relativoCurto(valor) {
    var dias = diasEntre(valor);
    if (dias === null) return '—';
    if (dias === 0) return 'hoje';
    if (dias < 0) return 'em ' + Math.abs(dias) + 'd';
    return dias + 'd';
  }

  function fmtHora(valor) {
    var d = paraData(valor);
    if (!d) return '—';
    return String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0');
  }

  function fmtHoraInput(valor) {
    var d = paraData(valor);
    if (!d) return '';
    return String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0');
  }

  function combinarDataHora(dataStr, horaStr) {
    if (!dataStr) return null;
    var hora = /^\d{2}:\d{2}$/.test(horaStr || '') ? horaStr : '09:00';
    var d = new Date(dataStr + 'T' + hora + ':00');
    return isNaN(d.getTime()) ? null : d.toISOString();
  }

  function mesmoDia(a, b) {
    var da = paraData(a), db = paraData(b);
    if (!da || !db) return false;
    return da.getFullYear() === db.getFullYear() &&
      da.getMonth() === db.getMonth() &&
      da.getDate() === db.getDate();
  }

  function mesmoMes(a, b) {
    var da = paraData(a), db = paraData(b);
    if (!da || !db) return false;
    return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth();
  }

  function somarDias(data, n) {
    var d = new Date(paraData(data) || new Date());
    d.setDate(d.getDate() + n);
    return d;
  }

  function somarMeses(data, n) {
    var d = new Date(paraData(data) || new Date());
    var dia = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    var ultimoDia = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dia, ultimoDia));
    return d;
  }

  function inicioDaSemana(data) {
    var d = inicioDoDia(paraData(data) || new Date());
    var dow = d.getDay();                 
    var recuo = dow === 0 ? 6 : dow - 1;  
    d.setDate(d.getDate() - recuo);
    return d;
  }

  function nomeMes(data, longo) {
    var d = paraData(data);
    if (!d) return '';
    return (longo ? MESES_LONGOS : MESES)[d.getMonth()];
  }

  function nomeDiaSemana(data, longo) {
    var d = paraData(data);
    if (!d) return '';
    return (longo ? DIAS_LONGOS : DIAS_CURTOS)[d.getDay()];
  }

  function moeda(valor) {
    if (valor === null || valor === undefined || valor === '') return '—';
    var n = Number(valor);
    if (isNaN(n)) return '—';
    return 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function iniciais(nome) {
    var partes = String(nome || '?').trim().split(/\s+/);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  var TONS_AVATAR = [
    '#1f5443', '#2f6f59', '#3f7d68', '#2b6f78',
    '#4f7a3c', '#6b7030', '#3f6b80', '#4a5f58'
  ];
  function corAvatar(nome) {
    var soma = 0;
    var s = String(nome || '');
    for (var i = 0; i < s.length; i++) soma += s.charCodeAt(i);
    return TONS_AVATAR[soma % TONS_AVATAR.length];
  }

  function avatar(nome, tamanho) {
    var cls = tamanho === 'g' ? 'avatar avatar-g' : 'avatar';
    return '<span class="' + cls + '" style="background:' + corAvatar(nome) + '">' +
      esc(iniciais(nome)) + '</span>';
  }

  var toastTimer = null;
  function toast(mensagem, tipo) {
    var box = document.getElementById('crmToast');
    if (!box) return;
    box.textContent = mensagem;
    box.className = 'crm-toast visivel' + (tipo ? ' ' + tipo : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      box.className = 'crm-toast';
    }, 3200);
  }

  function debounce(fn, ms) {
    var t = null;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, ms || 200);
    };
  }

  function linkWhatsapp(lead, texto) {
    if (lead && lead.id) return '#conversas?lead=' + encodeURIComponent(lead.id) + (texto ? '&texto=' + encodeURIComponent(texto) : '');
    var numero = (lead && lead.whatsapp) || '';
    if (!numero) return null;
    var lead = global.crmStore.getLeads().find(function (item) { return item.whatsapp === numero; });
    return '#conversas' + (lead ? '?lead=' + encodeURIComponent(lead.id) + '&texto=' + encodeURIComponent(texto || '') : '');
  }

  global.crmUI = {
    esc: esc,
    fmtData: fmtData,
    fmtDataCompleta: fmtDataCompleta,
    fmtDataHora: fmtDataHora,
    fmtDataInput: fmtDataInput,
    diasEntre: diasEntre,
    relativo: relativo,
    relativoCurto: relativoCurto,
    moeda: moeda,
    iniciais: iniciais,
    corAvatar: corAvatar,
    avatar: avatar,
    toast: toast,
    debounce: debounce,
    linkWhatsapp: linkWhatsapp,
    paraData: paraData,
    inicioDoDia: inicioDoDia,

    fmtHora: fmtHora,
    fmtHoraInput: fmtHoraInput,
    combinarDataHora: combinarDataHora,
    mesmoDia: mesmoDia,
    mesmoMes: mesmoMes,
    somarDias: somarDias,
    somarMeses: somarMeses,
    inicioDaSemana: inicioDaSemana,
    nomeMes: nomeMes,
    nomeDiaSemana: nomeDiaSemana
  };

})(typeof window !== 'undefined' ? window : globalThis);
