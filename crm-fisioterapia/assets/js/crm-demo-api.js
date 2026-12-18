/* Única fonte de dados do protótipo. Sem SDK, credenciais ou serviços remotos. */
(function (global) {
  'use strict';
  var KEY='clinica-movimento-demo-v1', LOGIN='clinica-movimento-demo-login';
  var listeners=[], chatListeners=[], noticeListeners=[], state, signedIn=false;
  function copy(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
  function uid() { return global.crypto.randomUUID(); }
  function now() { return new Date().toISOString(); }
  try { state=JSON.parse(global.sessionStorage.getItem(KEY)); signedIn=global.sessionStorage.getItem(LOGIN)==='1'; } catch (_) {}
  if(!state || state.versao!==1 || !Array.isArray(state.leads)) state=global.crmDemoData.criarCenario();
  function save() {
    try { global.sessionStorage.setItem(KEY,JSON.stringify(state)); }
    catch (_) { if(global.crmUI) global.crmUI.toast('O navegador não permitiu salvar a sessão. A demonstração continua nesta página.'); }
  }
  save();
  function subscribe(list,fn,status) {
    list.push(fn); if(status) queueMicrotask(function(){ if(list.includes(fn)) status('SUBSCRIBED'); });
    return function(){var i=list.indexOf(fn); if(i>=0) list.splice(i,1);};
  }
  function chatEvent(table, row, eventType) {
    var event={table:table,eventType:eventType||'UPDATE',new:copy(row)};
    queueMicrotask(function(){chatListeners.slice().forEach(function(fn){fn(event);});noticeListeners.slice().forEach(function(fn){fn(event);});});
  }
  function leadById(id) { return state.leads.find(function(l){return l.id===id;}); }
  function convoById(id) { var c=state.conversas.find(function(c){return c.id===id;}); if(!c) {var e=new Error('Conversa não encontrada.'); e.code='PGRST116'; throw e;} return c; }
  function snakeLead(l) {
    if(!l) return null;
    var result=copy(l); Object.keys(l).forEach(function(k){result[k.replace(/[A-Z]/g,function(c){return '_'+c.toLowerCase();})]=copy(l[k]);}); return result;
  }
  function conversation(c) {
    return Object.assign(copy(c), {lead:snakeLead(leadById(c.lead_id)),responsavel:copy(state.perfis.find(function(p){return p.id===c.responsavel_id;})||null)});
  }
  function history(id, data) {
    var l=leadById(id); if(!l) return null;
    var h={id:uid(),data:now(),tipo:data.tipo||'contato',descricao:data.descricao,autor:data.autor||state.perfis[0].nome};
    (l.historico||(l.historico=[])).unshift(h); return h;
  }
  function leadEvent(l) { listeners.slice().forEach(function(fn){fn('leads','UPDATE',copy(l));}); }
  function touchChat(c) { c.versao++; save(); chatEvent('whatsapp_conversas',c); }
  function timeline(id) { return (state.timelines[id]||[]).map(function(item){var v=copy(item); if(v.dado.midia) v.dado.midia=copy(state.midias[v.dado.midia.id]); return v;}).sort(function(a,b){return b.data.localeCompare(a.data)||b.id.localeCompare(a.id);}); }
  function afterCursor(items,cursor,limit) { return items.filter(function(i){return !cursor || i.data<cursor.data || i.data===cursor.data&&i.id<cursor.id;}).slice(0,limit); }
  function templatePreview(b,c) {
    var t=state.modelos.find(function(t){return t.id===b.template_id;}), l=c&&leadById(c.lead_id);
    if(!t || !l) throw new Error('Selecione um modelo e um lead.');
    var values=Object.assign({nome:l.nome,primeiro_nome:l.nome.split(' ')[0],procedimento:l.produtoInteresse,nome_clinica:state.prefs.clinica||'Clínica Movimento',data_avaliacao:l.dataAgendamento?new Date(l.dataAgendamento).toLocaleDateString('pt-BR'):'amanhã',hora_avaliacao:l.dataAgendamento?new Date(l.dataAgendamento).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'14:00',valor_proposta:new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(l.valorProposta||1500)},b.variaveis||{});
    return {texto:t.texto.replace(/\{\{\s*(\w+)\s*\}\}/g,function(_,k){return values[k]||'';}),snapshot:{valores:values}};
  }
  async function acao(action,b) {
    b=b||{};
    var cached=b.solicitacao_id&&state.solicitacoes[action+':'+b.solicitacao_id]; if(cached) return copy(cached);
    var c=b.conversa_id?convoById(b.conversa_id):null, result={}, l, t;
    switch(action) {
      case 'estado': return copy({conexoes:[state.conexao],perfis:state.perfis,usuario:state.perfis[0],conta:state.conta});
      case 'iniciar_conversa':
        l=leadById(b.lead_id); if(!l) throw new Error('Lead não encontrado.');
        c=state.conversas.find(function(x){return x.lead_id===l.id;});
        if(!c) { c={id:uid(),conexao_id:state.conexao.id,lead_id:l.id,nome_contato:l.nome,telefone:l.whatsapp,estado:'sem_mensagens',responsavel_id:state.perfis[0].id,versao:1,ultima_mensagem:'',ultima_mensagem_em:now(),nao_lidas:0}; state.conversas.unshift(c); state.timelines[c.id]=[]; }
        result=conversation(c); break;
      case 'marcar_lidas':
        var changed=false;
        (state.timelines[c.id]||[]).forEach(function(i){if(i.tipo==='mensagem'&&i.dado.direcao==='entrada'&&!i.dado.lida_em&&i.data<=b.ate){i.dado.lida_em=now(); changed=true;}});
        c.nao_lidas=(state.timelines[c.id]||[]).filter(function(i){return i.tipo==='mensagem'&&i.dado.direcao==='entrada'&&!i.dado.lida_em;}).length;
        if(changed) touchChat(c); return {};
      case 'assumir_conversa': c.responsavel_id=state.perfis[0].id; break;
      case 'alterar_responsavel': c.responsavel_id=b.responsavel_id; break;
      case 'liberar_conversa': c.responsavel_id=null; break;
      case 'enviar': case 'adicionar_nota':
        l=leadById(c.lead_id);
        if(action==='enviar'&&(!state.conexao.envios_habilitados||state.conexao.estado!=='conectado'||l&&l.whatsappPreferencias&&l.whatsappPreferencias.bloqueado)) throw new Error('Envios pausados para esta conversa.');
        var mid=b.midia_id&&state.midias[b.midia_id], id=uid(), stamp=now(), note=action==='adicionar_nota';
        var text=b.texto||'';
        var original=b.resposta_a_id&&(state.timelines[c.id]||[]).find(function(i){return i.id===b.resposta_a_id;});
        var item={id:id,tipo:note?'atividade':'mensagem',data:stamp,dado:{id:id,conversa_id:c.id,conexao_id:c.conexao_id,tipo:note?'nota':mid?mid.tipo:'text',texto:text,direcao:'saida',estado:'enviada',autor_nome:state.perfis[0].nome,autor_id:state.perfis[0].id,midia:mid||null,metadados:original?{resposta:{id:original.id,texto:original.dado.texto,autor_nome:original.dado.autor_nome,tipo:original.dado.tipo}}:{}}};
        (state.timelines[c.id]||(state.timelines[c.id]=[])).unshift(item);
        if(!note) {c.estado='aguardando_lead';c.ultima_mensagem=text||(mid?'Anexo':'');c.ultima_mensagem_em=stamp;}
        if(l) {l.ultimaInteracao=stamp;history(l.id,{tipo:note?'nota':'contato',descricao:note?text:'Mensagem demonstrativa: '+(text||'Anexo')});leadEvent(l);}
        result={id:id,estado:'enviada',solicitacao_id:b.solicitacao_id}; break;
      case 'previsualizar_template': return templatePreview(b,c);
      case 'previsualizar_horario': return {enviar_em:b.enviar_em,alterado:false};
      case 'agendar':
        result=Object.assign(copy(b),{id:uid(),estado:'agendada',versao:1});state.agendadas.push(result);break;
      case 'editar_agendamento': case 'cancelar_agendamento':
        t=state.agendadas.find(function(x){return x.id===b.id;});if(!t) throw new Error('Agendamento não encontrado.');
        Object.assign(t,action==='cancelar_agendamento'?{estado:'cancelada'}:copy(b),{versao:t.versao+1});result=t;break;
      case 'criar_lead':
        l=global.crmStore.criarLead({nome:b.nome,whatsapp:c.telefone,origem:'WhatsApp direto'}); c.lead_id=l.id;break;
      case 'vincular_lead':
        l=leadById(b.lead_id);if(!l) throw new Error('Lead não encontrado.');c.lead_id=l.id;c.telefone=l.whatsapp;c.nome_contato=l.nome;break;
      case 'preparar_upload':
        var sample=b.tipo==='image'?'demo-image':b.tipo==='audio'||b.tipo==='ptt'?'demo-audio':'demo-document';
        result=Object.assign(copy(state.midias[sample]),{id:uid(),estado:'upload'});state.midias[result.id]=result;break;
      case 'recuperar_midia': result=state.midias[b.midia_id]; if(result) {result.estado='disponivel';result.expira_em=new Date(Date.now()+365*86400000).toISOString();} break;
      case 'salvar_template':
        t=state.modelos.find(function(x){return x.id===b.id;});
        if(t) Object.assign(t,copy(b),{versao:t.versao+1}); else {t=Object.assign(copy(b),{id:uid(),versao:1});state.modelos.push(t);} result=t; break;
      case 'desativar_template': t=state.modelos.find(function(x){return x.id===b.id;}); if(t){t.ativo=false;t.versao++;}break;
      case 'salvar_regras':
        t=state.regras.find(function(x){return x.tipo===b.tipo;});if(!t) throw new Error('Regra não encontrada.');
        if(b.ativo&&!b.template_id) throw new Error('Escolha um modelo antes de ativar.');
        Object.assign(t,copy(b),{versao:t.versao+1});if(b.modelos_por_origem)t.opcoes={modelos_por_origem:copy(b.modelos_por_origem)};result=t;break;
      case 'configuracao_operacional': state.conexao.janela=copy(b.janela);result=state.conexao;break;
      case 'configurar_conta': state.conta={configurada:true,verificada:true,api_url:'https://integracao.example',atualizado_em:now()};result=state.conta;break;
      case 'remover_conta': state.conta={configurada:false,verificada:false};result=state.conta;break;
      case 'criar_instancia': state.conexao.ativo=true;state.conexao.estado='conectando';result=state.conexao;break;
      case 'conectar': state.conexao.estado='conectando';result={estado:'connecting',paircode:'DEMO · CM',webhook:true};break;
      case 'consultar_conexao': state.conexao.estado='conectado';state.conexao.ativo=true;state.conexao.envios_habilitados=true;result={estado:'connected',numero:state.conexao.numero,webhook:true};break;
      case 'desconectar': state.conexao.estado='desconectado';result={estado:'desconectado'};break;
      case 'limpar_conversas': result={conversas:state.conversas.length};state.conversas=[];state.timelines={};state.agendadas=[];break;
      default: throw new Error('Esta ação não está disponível na demonstração: '+action);
    }
    if(b.solicitacao_id) state.solicitacoes[action+':'+b.solicitacao_id]=copy(result);
    if(c) touchChat(c); else {save();chatEvent('whatsapp_conexoes',state.conexao);}
    return copy(result);
  }
  var W={
    acao:acao,
    listar:async function(conn,f,cursor) {
      f=f||{};var rows=state.conversas.map(conversation).filter(function(c){
        var term=(f.busca||'').toLocaleLowerCase('pt-BR');
        return (!term||(c.lead&&c.lead.nome||c.nome_contato).toLocaleLowerCase('pt-BR').includes(term)||c.telefone.includes(term))&&(!f.estado||c.estado===f.estado)&&(!f.responsavel||c.responsavel_id===f.responsavel||f.responsavel==='sem_responsavel'&&!c.responsavel_id)&&(!f.etapa||c.lead&&c.lead.etapa===f.etapa)&&(!f.nao_lidas||c.nao_lidas>0)&&(!f.followup||c.lead&&c.lead.proximo_followup&&new Date(c.lead.proximo_followup)<=new Date());
      });
      rows.sort(function(a,b){return f.ordem==='espera'?a.ultima_mensagem_em.localeCompare(b.ultima_mensagem_em):b.ultima_mensagem_em.localeCompare(a.ultima_mensagem_em);});
      if(cursor){var i=rows.findIndex(function(c){return c.id===cursor.id;});if(i>=0)rows=rows.slice(i+1);}return copy(rows.slice(0,50));
    },
    conversa:async function(id){return conversation(convoById(id));},
    timeline:async function(id,cursor){return afterCursor(timeline(id),cursor,60);},
    contarNaoLidas:async function(){return state.conversas.filter(function(c){return c.nao_lidas>0;}).length;},
    buscarMensagens:async function(id,term,cursor){return afterCursor(timeline(id).filter(function(i){return i.tipo==='mensagem'&&(i.dado.texto||'').toLocaleLowerCase('pt-BR').includes(term.toLocaleLowerCase('pt-BR'));}),cursor,40);},
    localizarMensagem:async function(id){return {itens:timeline(id),anteriores:false,posteriores:false};},
    modelos:async function(){return copy(state.modelos);},regras:async function(){return copy(state.regras);},
    agendadas:async function(id){return copy(state.agendadas.filter(function(a){return a.conversa_id===id&&['agendada','processando','falhou'].includes(a.estado);}).sort(function(a,b){return a.enviar_em.localeCompare(b.enviar_em);}));},
    upload:async function(id){var m=state.midias[id];if(!m)throw new Error('Anexo não encontrado.');m.estado='disponivel';save();return copy(m);},
    midia:async function(id){var m=state.midias[id];if(!m)throw new Error('Anexo não encontrado.');var r=await fetch(m.path);if(!r.ok)throw new Error('Não foi possível abrir a amostra.');return r.blob();},
    escutar:function(conn,fn,status){return subscribe(chatListeners,fn,status);},
    escutarMensagens:function(fn,status){return subscribe(noticeListeners,fn,status);}
  };
  var api={
    whatsapp:W,
    sessaoAtual:async function(){return signedIn?{user:copy(state.perfis[0])}:null;},
    perfilAtual:async function(){return copy(state.perfis[0]);},
    entrar:async function(){signedIn=true;try{global.sessionStorage.setItem(LOGIN,'1');}catch(_){}return copy(state.perfis[0]);},
    sair:async function(){signedIn=false;try{global.sessionStorage.removeItem(LOGIN);}catch(_){}},
    trocarSenha:async function(){return true;},
    carregarTudo:async function(){return copy({leads:state.leads,etapas:state.etapas,prefs:state.prefs});},
    recarregarLead:async function(id){return copy(leadById(id));},
    carregarInteracoes:async function(id){return copy(leadById(id)?.historico||[]);},
    carregarTodasInteracoes:async function(){return Object.fromEntries(state.leads.map(function(l){return [l.id,copy(l.historico||[])];}));},
    registrarInteracao:async function(id,data){var h=history(id,data);save();return copy(h);},
    criarLead:async function(l){var item=copy(l);item.historico=item.historico||[];state.leads.unshift(item);history(l.id,{tipo:'entrada',descricao:'Lead criado na demonstração.'});save();return copy(item);},
    atualizarLead:async function(id,patch){var l=leadById(id);if(!l)throw new Error('Lead não encontrado.');Object.assign(l,copy(patch));state.conversas.filter(function(c){return c.lead_id===id;}).forEach(function(c){c.nome_contato=l.nome;c.telefone=l.whatsapp;});save();chatEvent('leads',l);return copy(l);},
    excluirLeads:async function(ids){state.leads=state.leads.filter(function(l){return !ids.includes(l.id);});state.conversas.forEach(function(c){if(ids.includes(c.lead_id))c.lead_id=null;});save();chatEvent('leads',{});return ids.length;},
    salvarPrefs:async function(p){state.prefs=copy(p);save();},
    salvarEtapas:async function(e){state.etapas=copy(e);save();},
    excluirEtapa:async function(id){state.etapas=state.etapas.filter(function(e){return e.id!==id;});save();},
    moverLeadsDeEtapa:async function(from,to){state.leads.forEach(function(l){if(l.etapa===from)l.etapa=to;});save();},
    escutar:function(fn){return subscribe(listeners,fn);},
    google:async function(b){
      if(b.acao==='estado')return copy(state.google);
      if(b.acao==='testar')return {calendario:'Avaliações · Clínica Movimento'};
      if(b.acao==='configurar'){Object.assign(state.google,{ativo:b.ativo,calendarioId:b.ativo?'agenda@clinica-movimento.example':'',calendarioNome:b.calendarioNome||'Avaliações · Clínica Movimento'});save();return copy(state.google);}
      return {googleEventId:b.acao==='cancelar'?null:b.googleEventId||'demo-event-'+uid()};
    },
    reiniciar:function(){state=global.crmDemoData.criarCenario();save();global.location.hash='painel';global.location.reload();}
  };
  global.crmDemoApi=api;
})(typeof window!=='undefined'?window:globalThis);
