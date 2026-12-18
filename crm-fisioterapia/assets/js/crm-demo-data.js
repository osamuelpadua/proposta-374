/* Cenário inteiramente fictício. Datas são geradas no início de cada demonstração. */
(function (global) {
  'use strict';
  function criarCenario(reference) {
    var base = new Date(reference || Date.now()), config = global.CRM_CONFIG;
    function date(days, hour, minutes) {
      var d = new Date(base); d.setDate(d.getDate() + days); d.setHours(hour == null ? 12 : hour, minutes || 0, 0, 0); return d.toISOString();
    }
    var people = ['Ana Martins','Bruno Oliveira','Camila Santos','Diego Ribeiro','Eduardo Monteiro','Fernanda Lima','Gabriela Costa','Henrique Duarte','Isabela Rocha','João Mendes','Karina Alves','Lucas Gomes','Mariana Azevedo','Marcelo Barros','Olívia Ferreira','Pedro Nunes','Renata Melo','Rodrigo Teixeira','Tatiana Cardoso','Thiago Andrade','Vanessa Borges','Vinícius Almeida','Amanda Freitas','Carlos Moreira','Carolina Lopes','Daniel Castro','Eduarda Pinto','Felipe Reis','Giovana Tavares','Gustavo Correia','Jéssica Vieira','Leonardo Campos','Luana Batista','Marcos Farias','Priscila Dias','Ricardo Xavier'];
    // Queixas alinhadas à ordem de CRM_CONFIG.produtos.
    var queixas = [
      'Torceu o tornozelo há 3 semanas e ainda sente dor ao caminhar.',
      'Quer fortalecer o core e prevenir as dores nas costas.',
      'Trabalha sentado o dia todo e sente tensão no pescoço e nos ombros.',
      'Corre há 2 anos e sente dor no joelho depois dos treinos longos.',
      'Dor lombar há 3 meses, que piora ao ficar muito tempo em pé.',
      'Pós-operatório de reconstrução do LCA, liberado pelo ortopedista para começar a fisioterapia.',
      'Indicação da ginecologista para fortalecer o assoalho pélvico após o parto.',
      'Tensão muscular nas costas que não melhora só com alongamento.'
    ];
    var objetivos = ['Voltar a caminhar sem dor.','Ganhar força e prevenir lesões.','Melhorar a postura no dia a dia.','Voltar a correr sem dor.','Trabalhar e dormir sem dor nas costas.','Recuperar o movimento do joelho com segurança.','Recuperar o controle e a confiança.','Aliviar a dor e soltar a musculatura.'];
    var profiles = [
      { id:'demo-user-1', nome:'Marina Costa', email:'marina@clinica-movimento.example', papel:'admin', ativo:true },
      { id:'demo-user-2', nome:'Paula Souza', email:'paula@clinica-movimento.example', papel:'vendedora', ativo:true },
      { id:'demo-user-3', nome:'Rafael Alves', email:'rafael@clinica-movimento.example', papel:'vendedora', ativo:true }
    ];
    var leads = people.map(function (nome, i) {
      var stage = config.etapas[Math.floor(i/6)].id, pi = i % config.produtos.length, product = config.produtos[pi];
      var days = i >= 33 ? -70 : -(2 + i % 20);
      var lead = {
        id:'demo-lead-'+(i+1), nome:nome, whatsapp:'550090000'+String(i+1).padStart(4,'0'), email:'contato'+(i+1)+'@example.test',
        origem:config.origens[i%config.origens.length], campanha:config.campanhas[i%config.campanhas.length], paginaOrigem:config.paginas[i%config.paginas.length],
        produtoInteresse:product, etapa:stage, status:i>=30?'cliente':i%9===4?'sem_resposta':'ativo', prioridade:['alta','media','baixa'][i%3],
        dataEntrada:date(days-8), ultimaInteracao:date(days), proximoFollowup:i>=30?null:i%4===0?date(-1,10):i%4===1?date(0,16):i%4===2?date(2,11):null,
        observacoes:'Cadastro fictício para apresentação. Prefere atendimento no período da tarde.', contextoConversa:'Chegou por '+config.origens[i%config.origens.length]+'. '+queixas[pi],
        proximaAbordagem:['Entender a queixa e explicar como funciona a avaliação.','Retomar a conversa e oferecer dois horários.','Confirmar a avaliação e pedir para trazer os exames.','Acompanhar a decisão sobre o plano de tratamento.'][i%4],
        valorProposta:i>=24?680+(i%6)*240:null, valorFechado:i>=30?680+(i%6)*240:null, produtoVendido:i>=30?product:null,
        dataProposta:i>=24?date(days):null, dataFechamento:i>=30?date(days):null,
        dataAgendamento:i>=18&&i<24?date([-2,-1,0,0,1,3][i-18], [10,14,10,16,11,15][i-18]):null,
        agendou:i>=18&&i<24, compareceu:i===18?true:i===19?false:null, tipoFollowup:config.tiposFollowup[i%5].id,
        followupsRealizados:i%4, googleEventId:i>=18&&i<24?'demo-event-'+i:null, whatsappPreferencias:{bloqueado:false,pausar_automacoes:false},
        respostasFormulario:{objetivo:objetivos[pi],invest:i%2?'Tenho convênio e quero saber sobre reembolso.':'Quero entender quantas sessões vou precisar.'},
        historico:[{id:'demo-hist-'+i+'a', tipo:'entrada', descricao:'Lead recebido por '+config.origens[i%config.origens.length]+'.', autor:'Sistema', data:date(days-8)},
          {id:'demo-hist-'+i+'b',tipo:'contato',descricao:'Primeiro atendimento: interesse em '+product+'.',autor:profiles[i%3].nome,data:date(days)}].reverse()
      };
      return lead;
    });
    // Casos curados para contemplar todas as filas, independentemente da ordem de prioridade.
    leads[12].status='ativo'; leads[12].ultimaInteracao=date(-8); leads[12].proximoFollowup=null;
    leads[24].status='ativo'; leads[24].proximoFollowup=date(2,14);
    leads[30].ultimaInteracao=date(-3); leads[31].ultimaInteracao=date(-8); leads[32].ultimaInteracao=date(-12);
    [9,17,28].forEach(function(i){leads[i].status='perdido';leads[i].proximoFollowup=null;leads[i].observacoes='Preferiu adiar o tratamento por enquanto. Exemplo fictício.';});
    [0,6].forEach(function(i,j){leads[i].ultimaInteracao=new Date(base.getTime()-(j+1)*3600000).toISOString();});
    leads.forEach(function(l){l.historico[0].data=l.ultimaInteracao;});
    var templates = [
      ['Boas-vindas','outras','Olá, {{primeiro_nome}}! Aqui é da {{nome_clinica}}. Vi seu interesse em {{procedimento}}. Onde é a dor e há quanto tempo ela incomoda?'],
      ['Confirmação de avaliação','confirmacao','Olá, {{primeiro_nome}}! Sua avaliação fisioterapêutica está marcada para {{data_avaliacao}}, às {{hora_avaliacao}}. Traga seus exames e venha com roupa confortável. Podemos confirmar sua presença?'],
      ['Acompanhamento do plano','proposta','Oi, {{primeiro_nome}}! Ficou alguma dúvida sobre o plano de {{procedimento}}? Estou à disposição para ajudar.'],
      ['Retomar tratamento','reativacao','Olá, {{primeiro_nome}}! Como você está? Que tal uma reavaliação na {{nome_clinica}} para acompanhar sua evolução?'],
      ['Após a avaliação','pos_avaliacao','Foi um prazer atender você, {{primeiro_nome}}! Faça os exercícios orientados e conte com a nossa equipe para os próximos passos.']
    ].map(function (t,i) {return {id:'demo-template-'+(i+1),conexao_id:'demo-connection',nome:t[0],categoria:t[1],texto:t[2],ativo:true,versao:1};});
    var rules = ['primeiro_contato','confirmacao','avaliacao','falta','pos_avaliacao','proposta','reativacao'].map(function (tipo,i) {
      return {id:'demo-rule-'+i,conexao_id:'demo-connection',tipo:tipo,ativo:i<3,template_id:templates[i%5].id,dias:i===6?45:i<2?0:1,horario:'09:00:00',segundo_lembrete:i===2,segundo_horario:'08:00:00',opcoes:{},versao:1};
    });
    var media = {
      'demo-image':{id:'demo-image',nome:'convite-avaliacao.svg',tipo:'image',mime:'image/svg+xml',tamanho:1200,estado:'disponivel',path:'assets/demo/cuidados.svg',expira_em:date(365)},
      'demo-audio':{id:'demo-audio',nome:'audio-demonstrativo.wav',tipo:'audio',mime:'audio/wav',tamanho:96044,duracao:3,estado:'disponivel',path:'assets/demo/audio.wav',expira_em:date(365)},
      'demo-document':{id:'demo-document',nome:'proposta-demonstrativa.pdf',tipo:'document',mime:'application/pdf',tamanho:1000,estado:'disponivel',path:'assets/demo/proposta.pdf',expira_em:date(365)}
    };
    var conversations=[], timelines={}, schedules=[];
    [0,1,6,7,12,13,18,20,22,24,26,30].forEach(function (li,j) {
      var l=leads[li], first=l.nome.split(' ')[0], staff=profiles[j%3], cid='demo-conversation-'+(j+1);
      var chatBase=new Date(l.ultimaInteracao).getTime();
      var subject=l.produtoInteresse;
      var scripts=[
        ['Olá! Vi o anúncio de '+subject+' e gostaria de saber mais.','Olá, '+first+'! Que bom falar com você, aqui é da Clínica Movimento. Me conta: o que está incomodando?','Estou com dor há algumas semanas e queria entender como funciona o tratamento.','Começamos com uma avaliação fisioterapêutica para entender a causa da dor e montar o plano de sessões. Você prefere manhã ou tarde?','À tarde seria ótimo. Vocês têm horário esta semana?','Temos sim! Posso te passar os horários disponíveis.'],
        ['Bom dia! Gostaria de agendar uma avaliação.','Bom dia, '+first+'! Podemos ajudar. Seu interesse é em '+subject+'?','Isso! Meu médico indicou fisioterapia e já tenho os exames.','Perfeito. Traga os exames e o pedido médico na avaliação, assim a fisioterapeuta analisa tudo com calma.','Pode ser amanhã à tarde?','Vou conferir a agenda e separar duas opções para você.'],
        ['Olá! Recebi o plano de tratamento e fiquei com uma dúvida.','Oi, '+first+'! Pode perguntar, estou aqui para ajudar.','Consigo pedir reembolso das sessões pelo convênio?','Sim! Emitimos nota fiscal e relatório da avaliação para você solicitar o reembolso ao seu plano de saúde.','Ótimo, valeu pela explicação! Quero conversar sobre os próximos passos.','Vamos combinar um horário para revisar o plano com a fisioterapeuta?']
      ][j%3];
      var items=scripts.map(function (text,k) {
        var when=new Date(chatBase-(scripts.length-k)*300000).toISOString();
        return {id:cid+'-message-'+k,tipo:'mensagem',data:when,dado:{id:cid+'-message-'+k,conversa_id:cid,conexao_id:'demo-connection',tipo:'text',texto:text,direcao:k%2?'saida':'entrada',estado:k%2?'lida':'recebida',autor_nome:k%2?staff.nome:l.nome,lida_em:when,midia:null,metadados:{}}};
      });
      if(j===0||j===7||j===9) {
        var mid=j===0?'demo-image':j===7?'demo-audio':'demo-document';
        items.push({id:cid+'-attachment',tipo:'mensagem',data:new Date(chatBase-60000).toISOString(),dado:{id:cid+'-attachment',conversa_id:cid,conexao_id:'demo-connection',tipo:media[mid].tipo,direcao:'saida',estado:'lida',texto:j===0?'Separei este convite para a sua avaliação.':j===9?'Segue um plano de tratamento ilustrativo para conversarmos.':'',autor_nome:staff.nome,midia:media[mid],metadados:{}}});
      }
      if(j===2||j===8) items.push({id:cid+'-note',tipo:'atividade',data:new Date(chatBase-60000).toISOString(),dado:{tipo:'nota',texto:'Prefere horário depois do expediente. Pedir para trazer a ressonância na avaliação.',autor_nome:staff.nome}});
      items.sort(function(a,b){return b.data.localeCompare(a.data);});
      var awaiting=j%3===0;
      if(awaiting) items.unshift({id:cid+'-unread',tipo:'mensagem',data:new Date(chatBase).toISOString(),dado:{id:cid+'-unread',conversa_id:cid,conexao_id:'demo-connection',tipo:'text',texto:'Consegue me confirmar os horários, por favor?',direcao:'entrada',estado:'recebida',autor_nome:l.nome,lida_em:null,metadados:{}}});
      conversations.push({id:cid,conexao_id:'demo-connection',lead_id:l.id,nome_contato:l.nome,telefone:l.whatsapp,estado:awaiting?'aguardando_equipe':'aguardando_lead',responsavel_id:j===0?null:staff.id,versao:1,ultima_mensagem:items[0].dado.texto||'Anexo',ultima_mensagem_em:items[0].data,nao_lidas:awaiting?1:0});
      timelines[cid]=items;
      if(j===7||j===9) schedules.push({id:'demo-schedule-'+j,conexao_id:'demo-connection',conversa_id:cid,texto:'Olá, '+first+'! Passando para confirmar sua próxima sessão.',enviar_em:date(1,10),motivo:'Confirmar próxima sessão',responsavel_id:staff.id,estado:'agendada',versao:1});
    });
    return {versao:1,criadoEm:base.toISOString(),leads:leads,etapas:JSON.parse(JSON.stringify(config.etapas)),prefs:{},perfis:profiles,
      conexao:{id:'demo-connection',nome:'Clínica Movimento',numero:'(00) 90000-0000',ambiente:'producao',ativo:true,envios_habilitados:true,estado:'conectado',retencao_dias:30,janela:{dias:[1,2,3,4,5],inicio:'09:00',fim:'18:00'},ultimo_worker:base.toISOString()},
      conta:{configurada:true,verificada:true,api_url:'https://integracao.example',atualizado_em:base.toISOString()},
      google:{temChave:true,ativo:true,calendarioId:'agenda@clinica-movimento.example',calendarioNome:'Avaliações · Clínica Movimento',contaDoSistema:'demo@clinica-movimento.example'},
      conversas:conversations,timelines:timelines,modelos:templates,regras:rules,agendadas:schedules,midias:media,solicitacoes:{}};
  }
  global.crmDemoData={criarCenario:criarCenario};
})(typeof window!=='undefined'?window:globalThis);
